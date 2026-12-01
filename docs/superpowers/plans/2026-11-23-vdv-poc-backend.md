# VdV PoC — Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Spring Boot REST API behind the VdV app: Google sign-in with approval and roles, activists, actions with one or two shifts, per-shift sign-ups (incl. WhatsApp paste matching), teams, and an idempotent "end action".

**Architecture:** Spring Boot 4.2.0 in `ot-sg-vdv-be/`, package `tech.goksi.vdv`, split by feature package (controller → `@Transactional` service → Spring Data repository; DTOs are records). PostgreSQL 16 schema owned by Flyway. Spring Security 7 resource server reads an HS256 JWT from the `vdv_session` cookie and reloads the user from the DB on every request. Packaged and deployed per ot-sg-deploy.

**Tech Stack:** Java 21, Spring Boot 4.2.0 (webmvc, validation, data-jpa, security, oauth2-resource-server, actuator, flyway), PostgreSQL 16, libphonenumber 9, JUnit 5 + AssertJ, Testcontainers 2.

**Spec:** `docs/superpowers/specs/2026-11-23-vdv-poc-spec.md`
**Contract (read first):** `docs/superpowers/plans/2026-11-23-vdv-poc-contract.md` — phase map (§C0), conventions and error format (§C2), login/authorization (§C3), every endpoint and DTO (§C4), env vars and deployment (§C5), decisions (§C6). This plan does not repeat them.

## Global Constraints

- Java **21**, Spring Boot **4.2.0** (keep the existing parent; D3), PostgreSQL **16**.
- Flyway owns the schema; `spring.jpa.hibernate.ddl-auto=validate`; `spring.jpa.open-in-view=false`.
- Spring Boot 4 idioms only: modular starters (`spring-boot-starter-webmvc`, `-webmvc-test`, `-security-test`, `-data-jpa-test`, `-flyway`), Jackson 3 (`tools.jackson.*`), `@MockitoBean` (not `@MockBean`), Security lambda DSL, `csrf(c -> c.spa())`.
- Testcontainers **2.x**: `org.testcontainers:testcontainers-postgresql`, class `org.testcontainers.postgresql.PostgreSQLContainer`, image `postgres:16-alpine`, wired with `@ServiceConnection`.
- English everywhere; the backend **never** returns UI text, only `ErrorCode` / `FieldErrorCode` values (§C2).
- Session cookie `vdv_session`: HttpOnly, `Secure` (property `app.session.cookie-secure`, default `true`), `SameSite=Lax`, `Path=/`, Max-Age **604800**. No sliding refresh.
- Phones stored as E.164; default region `RS`; foreign numbers accepted (D10).
- Env vars: only the six in §C5.
- Commands run in `ot-sg-vdv-be/` (`./mvnw` in Git Bash, `mvnw.cmd` in PowerShell) unless stated. Commit after each task with a Conventional Commit message ending with the repo's attribution trailer.

## Review Focus

1. **Phones typed the WhatsApp way** — `064/123-45-67`, `+381 64 123 4567`, `00381641234567`, `381641234567`, `(064) 1234567` must all become `+381641234567`, in the activist API and paste matching alike, so one person never becomes two. Pinned in BE-6 and BE-12.
2. **Double-tap on "end action"** (two concurrent finish requests) — exactly one +1 per (activist, shift in a team) — a double-shift activist gets +2, never +4 — and one set of participation rows; the second request gets 409 `ACTION_FINISHED`. Pinned in BE-15 (concurrency test).
3. **Suspended while a tab is open** — the very next request with the old cookie returns 401 `ACCOUNT_SUSPENDED` and clears the cookie. Pinned in BE-4.
4. **Soft-deleted activist in history** — deleting removes them from ACTIVE shifts and teams, but finished actions still list them (`deleted: true`) and their participation stays. Pinned in BE-11 and BE-15.
5. **Same person pasted twice** (as phone and as name, or Latin vs Cyrillic spelling) — appears once in `matched`. Pinned in BE-12.

---

## B1. Packages (`src/main/java/tech/goksi/vdv/`)

| Package | Contents |
|---|---|
| `common.error` | `ErrorCode`, `FieldErrorCode`, `ApiException`, `FieldErrorView`, `GlobalExceptionHandler`, `ProblemWriter` |
| `common.text` | `NameNormalizer` |
| `common.web` | `PageResponse<T>` |
| `config` | `AppProperties`, `SecurityConfig` |
| `auth` | `GoogleTokenVerifier`, `NimbusGoogleTokenVerifier`, `GoogleIdentity`, `SessionTokenService`, `SessionCookies`, `CookieBearerTokenResolver`, `AppUserAuthenticationConverter`, `AccountSuspendedException`, `AppUserPrincipal`, `AuthController`, `dto/*` |
| `user` | `AppUser`, `UserRole`, `UserStatus`, `AppUserRepository`, `LoginService`, `UserAdminService`, `UserController`, `dto/*` |
| `activist` | `Activist`, `ActivistType`, `Gender`, `ActivistRepository`, `ActivistSpecs`, `PhoneNormalizer`, `ActivistService`, `ActivistController`, `dto/*` |
| `action` | `Action`, `ActionStatus`, `Shift`, `ActionRepository`, `ShiftRepository`, `ActionGuard`, `ActionService`, `FinishActionService`, `Participation`, `ParticipationRepository`, `ActionController`, `ActionViewMapper`, `dto/*` |
| `signup` | `ShiftSignup`, `ShiftSignupRepository`, `SignupService`, `PasteLineParser`, `PasteLine`, `ImportPreviewService`, `SignupController`, `dto/*` |
| `team` | `Team`, `TeamMember`, `TeamRepository`, `TeamMemberRepository`, `TeamGenerator`, `TeamCandidate`, `TeamService`, `TeamController`, `dto/*` |
| `version` | `VersionController`, `VersionResponse` (from the scaffold) |

Entities never leave services. Validation annotations live on request records; business rules throw `ApiException`.

## B2. Database schema (Flyway, `src/main/resources/db/migration/`)

Conventions: `bigint generated always as identity` PKs; enums are `varchar` + `CHECK` (maps to `@Enumerated(STRING)`); `created_at`/`updated_at timestamptz NOT NULL DEFAULT now()`.

**V1__app_user.sql** (BE-3)
```
app_user(id PK, google_subject varchar(255) NOT NULL UNIQUE, email varchar(320) NOT NULL, display_name varchar(200) NOT NULL,
         role varchar(20) NOT NULL DEFAULT 'COORDINATOR' CHECK (role IN ('COORDINATOR','ADMINISTRATOR')),
         status varchar(20) NOT NULL CHECK (status IN ('PENDING','ACTIVE','SUSPENDED')), created_at, updated_at)
UNIQUE INDEX app_user_email_lower_uq ON app_user (lower(email))
```
**V2__activist.sql** (BE-8)
```
activist(id PK, first_name varchar(100) NOT NULL, last_name varchar(100) NOT NULL, email varchar(320) NULL,
         phone varchar(20) NOT NULL, training_completed bool NOT NULL DEFAULT false, accreditation_made bool NOT NULL DEFAULT false,
         accreditation_given bool NOT NULL DEFAULT false, whatsapp_joined bool NOT NULL DEFAULT false,
         type varchar(10) NOT NULL CHECK (type IN ('STUDENT','CITIZEN')), faculty_or_profession varchar(200) NULL,
         gender varchar(10) NOT NULL CHECK (gender IN ('MALE','FEMALE')), action_count int NOT NULL DEFAULT 0 CHECK (action_count >= 0),
         search_first_name varchar(200) NOT NULL, search_last_name varchar(200) NOT NULL,   -- NameNormalizer output, set by the entity
         deleted_at timestamptz NULL, created_at, updated_at)
UNIQUE INDEX activist_phone_live_uq ON activist (phone) WHERE deleted_at IS NULL
UNIQUE INDEX activist_email_live_uq ON activist (lower(email)) WHERE deleted_at IS NULL AND email IS NOT NULL
INDEX activist_search_name_idx ON activist (search_last_name, search_first_name) WHERE deleted_at IS NULL
```
**V3__action_shift.sql** (BE-10)
```
action(id PK, name varchar(200) NOT NULL, action_date date NOT NULL, location varchar(300) NOT NULL,
       status varchar(10) NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE','FINISHED')), finished_at timestamptz NULL,
       created_at, updated_at, CHECK ((status = 'FINISHED') = (finished_at IS NOT NULL)))
INDEX action_status_date_idx ON action (status, action_date)
shift(id PK, action_id bigint NOT NULL REFERENCES action ON DELETE CASCADE, number smallint NOT NULL CHECK (number IN (1,2)),
      next_team_number int NOT NULL DEFAULT 1, UNIQUE (action_id, number))
```
**V4__signup_team.sql** (BE-11)
```
shift_signup(id PK, shift_id bigint NOT NULL REFERENCES shift ON DELETE CASCADE, activist_id bigint NOT NULL REFERENCES activist,
             created_at, UNIQUE (shift_id, activist_id))
INDEX shift_signup_activist_idx ON shift_signup (activist_id)
team(id PK, shift_id bigint NOT NULL REFERENCES shift ON DELETE CASCADE, number int NOT NULL,
     material_given bool NOT NULL DEFAULT false, building_tag_given bool NOT NULL DEFAULT false, UNIQUE (shift_id, number))
team_member(id PK, team_id bigint NOT NULL REFERENCES team ON DELETE CASCADE,
            signup_id bigint NOT NULL UNIQUE REFERENCES shift_signup ON DELETE CASCADE)   -- one team per sign-up ⇒ per shift
INDEX team_member_team_idx ON team_member (team_id)
```
**V5__participation.sql** (BE-15)
```
participation(id PK, activist_id bigint NOT NULL REFERENCES activist, action_id bigint NOT NULL REFERENCES action,
              shift_id bigint NOT NULL REFERENCES shift, shift_number smallint NOT NULL, team_number int NOT NULL,
              created_at, UNIQUE (activist_id, shift_id))
INDEX participation_activist_idx ON participation (activist_id)
```
Activists are never hard-deleted, so references to `activist` have no cascade. Deleting an ACTIVE action cascades shifts → sign-ups → teams → members. FINISHED actions cannot be deleted, so `participation → action` needs no cascade. The DB stores team **numbers** only; labels are a frontend concern.

## B3. Algorithms the implementer cannot infer

### B3.1 `PhoneNormalizer.normalize(String raw): Optional<String>`
1. `null`/blank → empty. Keep only digits and a leading `+`.
2. Starts with `00` → replace with `+`. Else if no `+`, starts with `381` and has ≥ 11 digits → prefix `+`.
3. `PhoneNumberUtil.parse(s, "RS")`; not `isValidNumber` → empty; else `format(E164)`.

### B3.2 `NameNormalizer.normalize(String): String`
Lowercase (`Locale.ROOT`); Cyrillic → Latin: а a, б b, в v, г g, д d, ђ dj, е e, ж z, з z, и i, ј j, к k, л l, љ lj, м m, н n, њ nj, о o, п p, р r, с s, т t, ћ c, у u, ф f, х h, ц c, ч c, џ dz, ш s; Latin č c, ć c, đ dj, š s, ž z; remove remaining combining marks (NFD + strip `\p{M}`); non-letters → space; collapse spaces; trim; `null` → `""`.

### B3.3 `PasteLineParser.parse(String text): List<PasteLine>`
`record PasteLine(String line, Kind kind, String value)`, `enum Kind {PHONE, NAME}`. Per line: trim; strip one leading list marker `^(\d{1,3}[.)]|[-–•*])\s+`; skip blank. No letters and ≥ 8 digits after removing `[\s+\-/()]` → `PHONE`; else `NAME`. Duplicates collapse, keeping the first: PHONE on digits-only, NAME on `NameNormalizer.normalize`. Different spellings of one phone (`0641…` vs `+381641…`) are collapsed by the one-entry-per-activist rule in B3.4.

### B3.4 `ImportPreviewService.preview(long shiftId, String text): ImportPreview`
- **PHONE:** normalize; invalid, or no live activist with it → `notFound` (`phone` = normalized, or the raw line if invalid). One hit → `matched`.
- **NAME:** `n = NameNormalizer.normalize(value)`, tokens = split.
  - 1 token → live activists with `search_first_name = t OR search_last_name = t`.
  - ≥ 2 tokens → for every split point `i` (1..k−1), the full names `tokens[0..i) + " " + tokens[i..)` **and** `tokens[i..) + " " + tokens[0..i)`; live activists whose `search_first_name || ' ' || search_last_name` is in that set.
  - 1 hit → `matched`; ≥ 2 → `ambiguous` (candidates sorted last, first, id); 0 → `notFound` with `firstName = first word`, `lastName = remaining words` (null for one word), original casing from the line.
- An activist matched by more than one line stays only at its first `matched` entry.
- `alreadySignedUp` = the activist already has a sign-up in this shift.

### B3.5 `TeamGenerator.generate(List<TeamCandidate> in, RandomGenerator random): List<List<Long>>`
`record TeamCandidate(long activistId, ActivistType type, Gender gender, String sortKey)`; `sortKey = search_last_name + " " + search_first_name`. Pure Java, no Spring.
1. Sort by `(sortKey, activistId)` (canonical order, so a given seed gives the same teams for any input order). Split into buckets `SM, SF, CM, CF` (type × gender), then shuffle each bucket with `random`.
2. `n = 0` → `[]`. `n = 1` → `[[a]]`.
3. Cross-type, mixed gender: pop pairs `(SM, CF)` while both non-empty; then `(SF, CM)`.
4. Cross-type, same gender: pop `(SM, CM)` while both non-empty; then `(SF, CF)`.
5. Only one type is left now: pop `(xM, xF)` while both non-empty; then `(xM, xM)` and `(xF, xF)` pairs.
6. If one person `p` remains (odd n): add `p` to the team where `score(team + p) − score(team)` is largest, ties → lowest index; `score = 2·[has STUDENT and CITIZEN] + [has MALE and FEMALE]`.
7. Output = teams in creation order; the caller numbers them 1..k.

This maximizes student+citizen pairs (`min(|S|, |C|)`) first, then male+female pairs among them.

### B3.6 Finishing and read-only
`FinishActionService.finish(long actionId)` in one `@Transactional`:
1. `actionRepository.findByIdForUpdate(id)` (`@Lock(PESSIMISTIC_WRITE)` → `SELECT … FOR UPDATE`); FINISHED → `ApiException(ACTION_FINISHED)`.
2. Native `INSERT INTO participation … SELECT` over `team_member ⨝ shift_signup ⨝ team ⨝ shift` for this action, `ON CONFLICT (activist_id, shift_id) DO NOTHING`.
3. `UPDATE activist a SET action_count = a.action_count + p.n FROM (SELECT activist_id, count(*) AS n FROM participation WHERE action_id = :id GROUP BY activist_id) p WHERE a.id = p.activist_id` — +1 per participation row, i.e. per shift in which the activist is in a team (double shift = +2; spec "Ending an action", contract D23).
4. Status FINISHED, `finished_at = now()`.

Idempotency = row lock + state check; the unique constraint is the backstop. **Read-only:** every mutating method on an action, shift, sign-up or team first calls `ActionGuard.lockActive…`, which takes the same row lock and throws `ACTION_FINISHED` — so a mutation and a finish on one action serialize.

## B4. Local backend setup

- `application.properties` = the ot-sg-deploy `code-snippets.md` block (db name `sg_vdv`) plus `app.session.cookie-secure=true`, `app.session.ttl=7d`.
- `application-local.properties`: `spring.config.import=optional:file:../.env[.properties]`, `app.session.cookie-secure=false`.
- `src/test/resources/application-test.properties`: `app.google.client-id=test-client`, `app.bootstrap-admin-email=boot@example.com`, `app.jwt.secret=` a 48-character test string.
- Run: §C5 steps 2–3. Tests: `./mvnw -B verify` (needs Docker).

---

# Implementation phases

## Phase 1 — Foundation

**Exit criteria:** `./mvnw -B verify` green on an empty schema; `/api/version` answers; every error leaves as problem JSON with a `code`; ot-sg-deploy files in place; "Backend CI / Java tests" green on the PR into `develop` (§C1a).

### BE-1: Deploy scaffold, backend CI pipeline and build baseline

**Files:**
- Create (scaffold): `docker-compose.yml`, `docker-compose.dev.yml`, `.env.example`, `.github/workflows/{backend,frontend,deploy}.yml`, `deploy/**`, `ot-sg-vdv-be/{Dockerfile,.dockerignore}`, `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/version/*`, `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/version/VersionControllerTest.java`, `ot-sg-vdv-fe/{Dockerfile,.dockerignore,nginx.conf}`, `ot-sg-vdv-fe/src/lib/app-version{,.test}.ts`
- Modify: `.gitattributes` (add `*.sh eol=lf`, keep `* text=auto`), `.gitignore` (add `.env`, `node_modules/`, `target/`, `dist/`), `pom.xml`, `src/main/resources/application.properties`, `src/test/java/tech/goksi/vdv/OtSgVdvBeApplicationTests.java`
- Create: `src/main/resources/application-local.properties`, `src/test/resources/application-test.properties`, `src/test/java/tech/goksi/vdv/support/{TestcontainersConfig,IntegrationTest}.java`, temporary `config/SecurityConfig.java` (permit all; replaced in BE-4)

**Interfaces:**
- Produces: `@IntegrationTest` = `@SpringBootTest @AutoConfigureMockMvc @Import(TestcontainersConfig.class) @ActiveProfiles("test")`; `TestcontainersConfig` with `@Bean @ServiceConnection PostgreSQLContainer postgres()` (`postgres:16-alpine`, one static container per JVM).

- [ ] **Step 1:** From the repo root run `bash ~/.claude/skills/ot-sg-deploy/scripts/scaffold.sh --app ot-sg-vdv --java-package tech.goksi.vdv --domain vdv.example.com --title "OT-SG-VdV" --check`, read the report, then run it without `--check`. Existing files must be reported as left alone.
- [ ] **Step 2:** Edit `pom.xml` per ot-sg-deploy `code-snippets.md`: parent stays `4.2.0`; `<version>${revision}</version>`, `java.version` **21**, `revision` `develop`, profile `ci-build-number`, `<finalName>OTSgVdv</finalName>` (the scaffold's default jar name). Enable resource filtering for `application.properties` so `@project.version@` resolves. Dependencies: `spring-boot-starter-webmvc`, `-validation`, `-data-jpa`, `-security`, `-oauth2-resource-server`, `-actuator`, `-flyway`, `org.flywaydb:flyway-database-postgresql`, `org.postgresql:postgresql` (runtime), `com.googlecode.libphonenumber:libphonenumber` 9.0.x; test: `spring-boot-starter-webmvc-test`, `-security-test`, `-data-jpa-test`, `spring-boot-testcontainers`, `org.testcontainers:testcontainers-postgresql`, `org.testcontainers:testcontainers-junit-jupiter`.
- [ ] **Step 3:** Write the property files from §B4.
- [ ] **Step 4:** `OtSgVdvBeApplicationTests` gets `@IntegrationTest` and `contextLoads()`; keep the scaffold's `VersionControllerTest`.
- [ ] **Step 5:** `./mvnw -B verify` → BUILD SUCCESS (Testcontainers starts `postgres:16-alpine`; Flyway runs with no migrations).
- [ ] **Step 6:** From the repo root: `bash deploy/rpi/write-env.test.sh` → "all tests passed"; `cp .env.example .env && docker compose config -q` → no output; `git update-index --chmod=+x deploy/rpi/*.sh`.
- [ ] **Step 7: CI pipelines match OT-Prostori.** From the repo root, for `backend.yml` and `frontend.yml`, run `sed 's/ot-sg-vdv/__APP__/g' .github/workflows/<file> | diff - ~/.claude/skills/ot-sg-deploy/assets/templates/.github/workflows/<file>`. Expected: no output. Any difference is drift (§C1a) and gets reverted.
- [ ] **Step 8: Backend CI command passes locally.** In `ot-sg-vdv-be/` run `mvn -B -ntp verify`, the exact CI command with plain Maven, not the wrapper. Expected: BUILD SUCCESS.
- [ ] **Step 9:** Commit `chore: scaffold OT-SG deploy standard, CI pipelines and backend build baseline`. Don't push yet: per §C1a, the first push of the PR must also contain FE-1. The "Java tests" check is verified in FE-1 Step 10.

### BE-2: Problem-detail error handling

**Files:** Create `common/error/{ErrorCode,FieldErrorCode,ApiException,FieldErrorView,GlobalExceptionHandler,ProblemWriter}.java`; Test `common/error/GlobalExceptionHandlerTest.java` + test-tree `ErrorProbeController`

**Interfaces:**
- Produces: `enum ErrorCode { …§C2…; HttpStatus status() }`; `enum FieldErrorCode {REQUIRED, TOO_LONG, EMAIL_INVALID, PHONE_INVALID, OUT_OF_RANGE}`; `ApiException(ErrorCode)`, `ApiException(ErrorCode, List<FieldErrorView>)`; `record FieldErrorView(String field, FieldErrorCode code)`; `ProblemWriter.write(HttpServletResponse, ErrorCode)` (used by the security handlers in BE-4).

- [ ] **Step 1: Failing tests** (`@WebMvcTest(ErrorProbeController.class)`, filters off):
  - `apiExceptionBecomesProblemWithCode`: probe throws `ApiException(PHONE_TAKEN)` → 409, `application/problem+json`, `$.code == "PHONE_TAKEN"`.
  - `beanValidationMapsToFieldCodes`: POST `{}` to a probe with `@NotBlank name`, `@Size(max=3) code`, `@Email email` → 400 `VALIDATION_FAILED`, field `name` → `REQUIRED`; `code:"abcd"` → `TOO_LONG`; `email:"x"` → `EMAIL_INVALID`.
  - `unreadableJsonIsValidationFailed`: body `{` → 400 `VALIDATION_FAILED`.
  - `unknownExceptionIs500WithoutDetailLeak`: probe throws `IllegalStateException("secret")` → 500 `INTERNAL`, `$.detail` does not contain `secret`.
- [ ] **Step 2:** `./mvnw test -Dtest=GlobalExceptionHandlerTest` → FAIL (classes missing).
- [ ] **Step 3:** Implement. Constraint → field code: `NotBlank|NotNull|NotEmpty → REQUIRED`, `Size → TOO_LONG`, `Email → EMAIL_INVALID`, `Min|Max|Pattern → OUT_OF_RANGE`.
- [ ] **Step 4:** Re-run → PASS. **Step 5:** Commit `feat(be): RFC 9457 error format with error codes`.

## Phase 2 — Auth & users

**Exit criteria:** Google login sets the session cookie; PENDING / ACTIVE / SUSPENDED behave per §C3; suspending a user kills their live session; admins can run all five user transitions.

### BE-3: Users table and login/bootstrap rules

**Files:** Create `db/migration/V1__app_user.sql`, `user/{AppUser,UserRole,UserStatus,AppUserRepository,LoginService}.java`, `auth/GoogleIdentity.java`, `config/AppProperties.java`; Tests `user/LoginServiceIT.java`, `user/LoginServiceTest.java`, `user/AppUserTest.java`

**Interfaces:**
- Consumes: `@IntegrationTest`, `ApiException`.
- Produces: `record GoogleIdentity(String subject, String email, String name)`; `LoginService.login(GoogleIdentity): AppUser` (`@Transactional`; lookup by subject, then by email ignoring case to attach the subject, else create); `AppUserRepository.findByGoogleSubject(String)`, `findByEmailIgnoreCase(String)`; `record AppProperties(Google google, String bootstrapAdminEmail, Jwt jwt, Session session)` with `Google(String clientId)`, `Jwt(String secret)`, `Session(boolean cookieSecure, Duration ttl)`; on `AppUser`: `approve()`, `reject()`, `promote()`, `suspend()`, `reactivate()`, which throw `ApiException(INVALID_USER_TRANSITION | CANNOT_SUSPEND_ADMIN)` on an illegal state.

- [ ] **Step 1: Failing tests.**
  - `LoginServiceIT` (bootstrap `boot@example.com`): `newUserIsPendingCoordinator`; `bootstrapEmailCreatesActiveAdmin` (identity email `Boot@Example.com`); `pendingBootstrapUserIsUpgradedOnLogin`; `suspendedBootstrapUserStaysSuspended`; `existingUserMatchedBySubjectUpdatesEmailAndName`.
  - `LoginServiceTest` (mocked repository, `bootstrapAdminEmail = ""`): `blankBootstrapEmailNeverMatches` → new identity is PENDING.
  - `AppUserTest`: approve only from PENDING → ACTIVE COORDINATOR; reject PENDING → SUSPENDED; promote only ACTIVE COORDINATOR; suspend ADMINISTRATOR → `CANNOT_SUSPEND_ADMIN`; suspend PENDING → `INVALID_USER_TRANSITION`; reactivate only SUSPENDED → ACTIVE (role kept).
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (`@EnableConfigurationProperties(AppProperties.class)`).
- [ ] **Step 4:** `./mvnw test -Dtest='LoginService*,AppUserTest'` → PASS. **Step 5:** Commit `feat(be): app users with bootstrap admin`.

### BE-4: Google sign-in, session cookie and security rules

**Files:**
- Create: `auth/{GoogleTokenVerifier,NimbusGoogleTokenVerifier,SessionTokenService,SessionCookies,CookieBearerTokenResolver,AppUserAuthenticationConverter,AccountSuspendedException,AppUserPrincipal,AuthController}.java`, `auth/dto/{GoogleLoginRequest,MeResponse}.java`
- Modify: `config/SecurityConfig.java` (replaces the BE-1 stub)
- Test: `auth/SessionTokenServiceTest.java`, `auth/AuthFlowIT.java`, `auth/SecurityRulesIT.java`, `support/TestSessions.java`, test-tree probe controllers `GET /api/activists/_probe` and `GET /api/users/_probe` (each returns 200)

**Interfaces:**
- Consumes: `LoginService.login`, `AppUserRepository`, `ProblemWriter`.
- Produces: `interface GoogleTokenVerifier { GoogleIdentity verify(String credential); }` (throws `ApiException(GOOGLE_TOKEN_INVALID)`); `SessionTokenService.issue(long userId): String`; `SessionCookies.create(String token): ResponseCookie`, `SessionCookies.clear(): ResponseCookie`; `record AppUserPrincipal(long id, UserRole role, UserStatus status)` used as `@AuthenticationPrincipal`; test helpers `TestSessions.cookieFor(AppUser): Cookie` and `activeCoordinator()`, `activeAdmin()`, `pending()`, `suspended()`, each persisting a user.

- [ ] **Step 1: Failing tests.**
  - `SessionTokenServiceTest`: `issuedTokenHasSubjectAndSevenDayExpiry`; `shortSecretFailsFast` (31-byte secret → `IllegalStateException` at construction).
  - `AuthFlowIT` (`@MockitoBean GoogleTokenVerifier`): `googleLoginSetsHttpOnlyCookieAndReturnsMe` (200; `Set-Cookie` has `vdv_session=`, `HttpOnly`, `SameSite=Lax`, `Max-Age=604800`, `Secure`; body `status == "PENDING"`); `invalidGoogleTokenIs401` (`GOOGLE_TOKEN_INVALID`, no cookie); `suspendedUserLoginIs403NoCookie` (`ACCOUNT_SUSPENDED`); `meRendersCsrfCookie` (`XSRF-TOKEN` set); `logoutClearsCookie` (204, `vdv_session=` with `Max-Age=0`).
  - `SecurityRulesIT` (writes use `.with(csrf())`):

    | Caller | `GET /api/auth/me` | `GET /api/activists/_probe` | `GET /api/users/_probe` |
    |---|---|---|---|
    | none | 401 `UNAUTHENTICATED` | 401 | 401 |
    | pending | 200 | 403 `FORBIDDEN` | 403 |
    | coordinator | 200 | 200 | 403 |
    | admin | 200 | 200 | 200 |
    | suspended (valid token) | 401 `ACCOUNT_SUSPENDED`, cookie cleared | 401 | 401 |

    plus `existingSessionStopsWorkingAfterSuspension` (coordinator gets 200; set SUSPENDED in the repository; same cookie → 401 `ACCOUNT_SUSPENDED`), `postWithoutCsrfIs403`, `unknownApiPathIsDenied` (`GET /api/nope` as admin → 403), `actuatorHealthIsPublic`, `versionIsPublic`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement per §C3. `NimbusGoogleTokenVerifier` builds its own JWKS decoder internally; it is **not** a `JwtDecoder` bean. The only `JwtDecoder` bean is `NimbusJwtDecoder.withSecretKey(HmacSHA256 key).macAlgorithm(HS256)` plus an issuer validator for `ot-sg-vdv`. `SecurityConfig`: stateless; `oauth2ResourceServer(o -> o.bearerTokenResolver(cookieResolver).jwt(j -> j.jwtAuthenticationConverter(converter)).authenticationEntryPoint(entryPoint))`; access-denied handler and entry point write via `ProblemWriter`; the entry point clears the cookie and uses `ACCOUNT_SUSPENDED` when the cause is `AccountSuspendedException`, else `UNAUTHENTICATED`; `csrf(c -> c.spa().ignoringRequestMatchers("/api/auth/google"))`; matcher table from §C3.
- [ ] **Step 4:** `./mvnw test -Dtest='SessionTokenServiceTest,AuthFlowIT,SecurityRulesIT'` → PASS. **Step 5:** Commit `feat(be): Google sign-in with HttpOnly JWT cookie and role rules`.

### BE-5: User management API

**Files:** Create `user/{UserAdminService,UserController}.java`, `user/dto/UserResponse.java`; Test `user/UserAdminIT.java`; Delete the `/api/users/_probe` test controller

**Interfaces:** Consumes the `AppUser` transitions. Produces the `/api/users/**` endpoints from §C4.2.

- [ ] **Step 1: Failing tests:** `listsPendingFirst`; `filterByStatus`; `approveMakesActiveCoordinator`; `rejectMakesSuspended`; `promoteCoordinator`; `promotePendingIs409Transition`; `suspendCoordinator`; `suspendAdminIs409CannotSuspendAdmin`; `reactivateSuspended`; `reactivatedRejectedUserIsActiveCoordinator`; `coordinatorCannotCallUserApi` (403); `unknownUserIs404`.
- [ ] **Step 2–4:** FAIL → implement → `./mvnw test -Dtest=UserAdminIT` PASS. Point the `SecurityRulesIT` rows at `GET /api/users` and delete the probe.
- [ ] **Step 5:** Commit `feat(be): admin user management endpoints`.

## Phase 3 — Activists

**Exit criteria:** activists can be created, edited, soft-deleted, searched (Cyrillic/Latin, phone) and filtered through the API; phone and email uniqueness hold on normalized values.

### BE-6: Phone normalizer

**Files:** Create `activist/PhoneNormalizer.java` (`@Component`); Test `activist/PhoneNormalizerTest.java`

**Interfaces:** Produces `Optional<String> normalize(String raw)` (§B3.1).

- [ ] **Step 1: Failing tests:** parameterized `normalizesSerbianMobile` — `0641234567`, `064 123 4567`, `064/123-45-67`, `(064) 1234567`, `+381 64 123 4567`, `+381641234567`, `00381641234567`, `381641234567` → `+381641234567`. `normalizesLandline`: `011 3234567` → `+381113234567`. `acceptsForeign`: `+387 61 123 456` → `+38761123456`; `+49 1512 3456789` → `+4915123456789`. `rejects`: `null`, `""`, `"   "`, `"123"`, `"064"`, `"abc"`, `"+381 1"`, `"0641234567890123"` → empty.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): phone normalization to E.164`.

### BE-7: Name normalizer

**Files:** Create `common/text/NameNormalizer.java` (static `normalize(String)`); Test `common/text/NameNormalizerTest.java`

- [ ] **Step 1: Failing tests:** `"Ђорђевић"` and `"Đorđević"` → `"djordjevic"`; `"  Marko   MARKOVIĆ "` → `"marko markovic"`; `"Љубица Његош"` → `"ljubica njegos"`; `"Џоновић"` → `"dzonovic"`; `"Ana-Marija"` → `"ana marija"`; `null` → `""`.
- [ ] **Step 2–4:** FAIL → implement (§B3.2) → PASS. **Step 5:** Commit `feat(be): script- and diacritic-insensitive name normalizer`.

### BE-8: Activist CRUD with uniqueness and soft delete

**Files:** Create `db/migration/V2__activist.sql`, `activist/{Activist,ActivistType,Gender,ActivistRepository,ActivistService,ActivistController}.java`, `activist/dto/{ActivistRequest,ActivistSummary,ActivistDetail,ParticipationView,ActivistRef}.java`; Test `activist/ActivistCrudIT.java`; Delete the `/api/activists/_probe` test controller

**Interfaces:**
- Consumes: `PhoneNormalizer`, `NameNormalizer`.
- Produces: `ActivistService.create(ActivistRequest): ActivistDetail`, `update(long, ActivistRequest)`, `get(long)`, `softDelete(long)`; `ActivistRepository.findLiveById(long)`, `findLiveByPhone(String)`; `Activist` fills `searchFirstName`/`searchLastName` in `@PrePersist`/`@PreUpdate`; `ActivistRef.of(Activist)`. `participations` stays `[]` until BE-15.

- [ ] **Step 1: Failing tests:** `createNormalizesPhone` (`064 123 4567` → `+381641234567`); `createRejectsInvalidPhone` (400, field `phone` → `PHONE_INVALID`); `missingRequiredFields` (firstName, lastName, phone, type, gender → `REQUIRED`); `duplicatePhoneAfterNormalizationIs409` (`0641234567` then `+381 64 123 4567` → `PHONE_TAKEN`); `duplicateEmailCaseInsensitiveIs409` (`EMAIL_TAKEN`); `emailOptional` (two activists without email OK); `blankFacultyBecomesNull`; `actionCountStaysZero` (create and update never change it); `updateKeepsOwnPhone`; `softDeleteHidesFromGet` (404 after delete); `phoneOfDeletedActivistCanBeReused`; `emailOfDeletedActivistCanBeReused`; `dbRaceOnPhoneMapsTo409` (a `DataIntegrityViolationException` on `activist_phone_live_uq` → `PHONE_TAKEN`).
- [ ] **Step 2–4:** FAIL → implement → `./mvnw test -Dtest=ActivistCrudIT` PASS. Point the `SecurityRulesIT` row at `GET /api/activists` and delete the probe.
- [ ] **Step 5:** Commit `feat(be): activist CRUD with normalized unique phone and soft delete`.

### BE-9: Activist search, filters and paging

**Files:** Create `activist/ActivistSpecs.java`, `activist/dto/ActivistFilter.java`, `common/web/PageResponse.java`; Modify `ActivistController`, `ActivistService`; Test `activist/ActivistSearchIT.java`

**Interfaces:** Produces `record ActivistFilter(String q, ActivistType type, Gender gender, Boolean trainingCompleted, Boolean accreditationMade, Boolean accreditationGiven, Boolean whatsappJoined)`; `ActivistService.search(ActivistFilter, int page, int size): PageResponse<ActivistSummary>`; `record PageResponse<T>(List<T> items, int page, int size, long totalElements, boolean hasNext)`.

Search rule: tokens of `NameNormalizer.normalize(q)` must each be contained in `search_first_name || ' ' || search_last_name` (AND), **or**, when `q` has ≥ 3 digits, `digits(q)` with one leading `0` stripped is contained in `phone`.

- [ ] **Step 1: Failing tests:** `searchCyrillicMatchesLatin` (`q=Ђорђ` finds `Đorđević`); `searchByTwoTokens` (`marko mar` finds Marko Marković, not Marko Petrović); `searchByLocalPhone` (`064123` finds `+381641234567`); `filtersCombine` (STUDENT + FEMALE + trainingCompleted=true → exact subset); `falseFilterMatchesFalse` (`whatsappJoined=false`); `excludesDeleted`; `sortedByLastFirstId`; `paging` (120 rows, size 50 → page index 2 has 20, `hasNext=false`); `sizeCappedAt100`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): activist search, filters and paging`.

## Phase 4 — PWA

No backend tasks: frontend-only phase (FE-12, installable PWA and `/pocetna`).

## Phase 5 — Actions & sign-ups

**Exit criteria:** actions with 1–2 shifts can be created, edited (incl. 2→1), deleted while active; activists can be signed up and removed per shift; the paste preview returns matched / ambiguous / not found as in §B3.4.

### BE-10: Actions and shifts

**Files:** Create `db/migration/V3__action_shift.sql`, `action/{Action,ActionStatus,Shift,ActionRepository,ShiftRepository,ActionGuard,ActionService,ActionController,ActionViewMapper}.java`, `action/dto/{ActionRequest,ActionSummary,ActionDetail,ShiftView,TeamView}.java`; Test `action/ActionCrudIT.java`

**Interfaces:**
- Produces: `ActionRepository.findByIdForUpdate(long): Optional<Action>` (`@Lock(PESSIMISTIC_WRITE)` + `@Query`); `ActionGuard.lockActive(long actionId): Action`, `lockActiveByShift(long shiftId): Shift`, `lockActiveByTeam(long teamId): Team` (`lockActiveByTeam` is added in BE-11 with the `Team` entity; all throw `NOT_FOUND` / `ACTION_FINISHED`); `ActionViewMapper.toDetail(Action): ActionDetail`, the only place that builds the nested view (sign-ups and teams are empty until BE-11); `ActionService.create`, `update`, `delete`, `get`, `list(ActionStatus)`.

- [ ] **Step 1: Failing tests:** `createStartsActiveWithNShifts` (shiftCount 2 → shifts 1, 2); `shiftCountMustBe1Or2` (0 and 3 → 400 `OUT_OF_RANGE`); `listActiveAscFinishedDesc`; `update1To2AddsShift`; `update2To1DeletesShift2`; `deleteActive` (204, then 404); `finishedActionIsReadOnly` (set FINISHED through the repository → `PUT` and `DELETE` → 409 `ACTION_FINISHED`); `unknownActionIs404`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): actions with one or two shifts`.

### BE-11: Shift sign-ups and soft-delete cleanup

**Files:** Create `db/migration/V4__signup_team.sql`, `signup/{ShiftSignup,ShiftSignupRepository,SignupService,SignupController}.java`, `signup/dto/AddSignupsRequest.java`, `team/{Team,TeamMember,TeamRepository,TeamMemberRepository}.java` (entities and repositories only); Modify `ActionViewMapper` (sign-ups + teams), `ActionGuard` (`lockActiveByTeam`), `ActivistService.softDelete`; Tests `signup/SignupIT.java`, extend `ActivistCrudIT`, `ActionCrudIT`

**Interfaces:**
- Consumes: `ActionGuard.lockActiveByShift`, `ActivistRepository.findLiveById`.
- Produces: `SignupService.add(long shiftId, List<Long> activistIds): ActionDetail`, `remove(long shiftId, long activistId): ActionDetail`; `ShiftSignupRepository.deleteActiveByActivistId(long)` (native: deletes sign-ups whose action is ACTIVE; memberships cascade).

- [ ] **Step 1: Failing tests:** `addMany` (both listed, sorted); `addIgnoresAlreadySignedUp`; `addDeletedActivistIs404ActivistNotFound`; `sameActivistInBothShifts`; `removeAlsoRemovesTeamMembership` (team created directly in the test stays, now empty); `addToFinishedIs409`; `removeFromFinishedIs409`. In `ActivistCrudIT`: `softDeleteRemovesFromActiveShiftsButNotFinished` (active sign-up gone; finished sign-up and team member kept; finished `ActionDetail` lists them with `deleted: true`). In `ActionCrudIT`: `update2To1DeletesShift2SignupsAndTeams`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): per-shift sign-ups`.

### BE-12: Paste-import preview

**Files:** Create `signup/{PasteLineParser,PasteLine,ImportPreviewService}.java`, `signup/dto/{ImportPreviewRequest,ImportPreview}.java`; Modify `SignupController`, `ActivistRepository` (name queries); Tests `signup/PasteLineParserTest.java`, `signup/ImportPreviewIT.java`

**Interfaces:** Produces `PasteLineParser.parse(String): List<PasteLine>` (§B3.3); `ImportPreviewService.preview(long shiftId, String text): ImportPreview` (§B3.4); `ActivistRepository.findLiveByFirstOrLast(String token)`, `findLiveByFullNames(Collection<String> fullNames)`. `ImportPreviewRequest.text` is `@NotNull @Size(max = 20000)`.

- [ ] **Step 1: Failing tests.**
  - Parser: `"1. Marko Marković"` → NAME `Marko Marković`; `"- 064 123 4567"` → PHONE; `"• Ана"` → NAME `Ана`; `"064 123 45"` (7 digits) → NAME; `"Marko 0641234567"` → NAME; blank lines skipped; `"0641234567\n064 123 4567"` → one PHONE; `"Marko\nmarko"` → one NAME.
  - Preview (activists: Марко Марковић `+381641234567`, Marko Petrović, Ana Ilić, Ana Jovanović; Ana Ilić already signed up): `phoneMatch` (`064/123-45-67` → Марко Марковић); `unknownPhoneIsNotFoundWithNormalizedPhone` (`065 999 8888` → PHONE, `+381659998888`); `invalidPhoneIsNotFound`; `latinNameMatchesCyrillic` (`Marko Markovic`); `reversedOrder` (`Markovic Marko`); `singleTokenAmbiguous` (`Ana` → 2 candidates, Ilić `alreadySignedUp: true`); `nameNotFoundSplitsName` (`Petar Petrović Njegoš` → firstName `Petar`, lastName `Petrović Njegoš`); `samePersonByPhoneAndNameAppearsOnce` (`0641234567` + `Marko Marković` → one matched entry); `alreadySignedUpFlagged`; `deletedActivistsNeverMatch`; `finishedShiftIs409`; `textOver20000Is400`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): paste-import preview with phone and name matching`.

## Phase 6 — Teams

**Exit criteria:** teams can be generated per §B3.5, regenerated, created empty, deleted when empty, rearranged, and flagged; every team endpoint refuses a finished action.

### BE-13: Team generator (pure)

**Files:** Create `team/{TeamGenerator,TeamCandidate}.java`; Test `team/TeamGeneratorTest.java`

**Interfaces:** Produces `static List<List<Long>> TeamGenerator.generate(List<TeamCandidate>)` (§B3.5).

- [ ] **Step 1: Failing tests** (helper `c(id, "SM"|"SF"|"CM"|"CF", sortKey)`):
  - `zeroPeople` → `[]`; `onePerson` → `[[1]]`; `twoMixed` (SM, CF) → `[[sm, cf]]`.
  - `allStudentsMixGender` (SM×2, SF×2) → 2 teams, each M+F.
  - `allMale` (SM×4) → 2 teams of 2. `allMaleOdd` (SM×5) → sorted sizes `[2, 3]`.
  - `threePeople` (SM, SF, CM) → one team of 3.
  - `typeMixBeatsGenderMix` (SM, SF, CM, CF) → `[[SM, CF], [SF, CM]]`.
  - `typeMixWhenGenderCannot` (SM, SM, CM, CM) → 2 teams, each S+C.
  - `unbalanced` (3 SM, 2 SF, 1 CF) → 3 teams of 2; exactly 1 has both types; all 3 have both genders.
  - `unbalancedOdd` (SM×4, CM×1) → sorted sizes `[2, 3]`; exactly 1 team contains the citizen.
  - `oddLeftoverJoinsBestTeam` (SM, CF, SF) → `[[SM, CF, SF]]`.
  - `deterministicRegardlessOfInputOrder` (shuffle 10× with a seeded `Random` → identical output).
  - `everyoneAssignedExactlyOnce` (seeded random mixes of 0..41 people → union equals input, no duplicates, all sizes 2 except at most one 3; n = 1 → one team of 1).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): deterministic team generator`.

### BE-14: Team endpoints

**Files:** Create `team/{TeamService,TeamController}.java`, `team/dto/{AssignRequest,TeamPatchRequest}.java`; Test `team/TeamIT.java`

**Interfaces:**
- Consumes: `TeamGenerator`, `ActionGuard`, `ActionViewMapper`.
- Produces: `TeamService.generate(long shiftId)`, `createEmpty(long shiftId)`, `delete(long teamId)`, `assign(long shiftId, long activistId, Long teamId)`, `patch(long teamId, TeamPatchRequest)`, all returning `ActionDetail`. `createEmpty` uses and increments `shift.next_team_number`; `generate` deletes the shift's teams, resets `next_team_number` to 1 and creates teams 1..k.

- [ ] **Step 1: Failing tests:** `generateCreatesTeamsFromSignups` (4 sign-ups → teams 1, 2 of 2); `regenerateReplacesTeamsAndFlags` (flags reset to false, numbers restart at 1); `createEmptyGetsNextNumber` (teams 1, 2 exist; delete empty team 1; create → number 3; team 2 keeps its number); `deleteNonEmptyIs409TeamNotEmpty`; `assignMovesBetweenTeams`; `assignNullUnassigns`; `assignNotSignedUpIs400NotSignedUp`; `assignTeamOfOtherShiftIs400TeamNotInShift`; `patchFlags` (only provided fields change); `everyTeamEndpointOnFinishedIs409` (parameterized over the five endpoints).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(be): team generation and manual team management`.

## Phase 7 — Finish action & history

**Exit criteria:** ending an action is atomic and idempotent; counts and participation follow the spec; every write on a finished action returns 409; activist detail shows history.

### BE-15: Finish action, participation and history

**Files:** Create `db/migration/V5__participation.sql`, `action/{FinishActionService,Participation,ParticipationRepository}.java`; Modify `ActionController` (finish endpoint), `ActivistService.get` (participations); Tests `action/FinishActionIT.java`, `action/FinishActionConcurrencyIT.java`

**Interfaces:** Produces `FinishActionService.finish(long actionId): ActionDetail` (§B3.6); `ParticipationRepository.findByActivistIdWithAction(long)`, grouped into `ParticipationView` (newest `action_date` first, shifts sorted by number).

- [ ] **Step 1: Failing tests** (fixture: action with 2 shifts; A in a team in both shifts (double shift); B in a team in shift 1; C signed up to shift 1 but in no team; D not signed up; E in a team in shift 1 and signed up but unassigned in shift 2):
  - `finishIncrementsPerShiftInTeam` → A +2, B +1, C +0, D +0, E +1.
  - `participationRowsPerShift` → A 2 rows, B 1, C 0, E 1, with `shift_number` and `team_number`.
  - `actionBecomesFinishedWithTimestamp`.
  - `secondFinishIs409AndDoesNotIncrement` → A still +2, B still +1.
  - `concurrentFinishIncrementsOnce` (`FinishActionConcurrencyIT`, **not** `@Transactional`: two threads released by a `CountDownLatch` call `finish` → exactly one succeeds, one gets `ApiException(ACTION_FINISHED)`; A +2 only (not +4); A has 2 participation rows).
  - `oneShiftActionIncrementsByOne` → a one-shift action: team member +1.
  - `activistDetailShowsHistory` → `GET /api/activists/{A}` participations `[{actionName, actionDate, shiftCount: 2, shifts: [{1, n}, {2, m}]}]`.
  - `historyKeepsDeletedActivist` → soft-delete B after finishing → action detail still shows B in their team with `deleted: true`.
  - `finishedReadOnlyMatrix` (parameterized: PUT action, DELETE action, add sign-up, remove sign-up, import-preview, generate, create team, assign, patch team, delete team → all 409 `ACTION_FINISHED`).
- [ ] **Step 2–4:** FAIL → implement → `./mvnw -B verify` (whole suite) PASS. **Step 5:** Commit `feat(be): idempotent end-action with participation history`.

## Phase 8 — Release

**Exit criteria:** the backend container builds, migrates and reports healthy in the full compose stack.

### BE-16: Container check

**Files:** Modify `README.md` (root: "Backend" section — run, test, profiles from §B4)

- [ ] **Step 1:** From the repo root: `bash deploy/rpi/write-env.test.sh` → "all tests passed"; `docker compose config -q` → silent.
- [ ] **Step 2:** `docker network create nginx-proxy` (once), then `BUILD_NUMBER=local-1 docker compose up -d --build --wait` → `ot-sg-vdv-db` and `ot-sg-vdv-backend` `(healthy)`; `docker exec ot-sg-vdv-backend curl -s 127.0.0.1:8080/api/version` → `{"version":"local-1"}`; `docker exec ot-sg-vdv-db psql -U sg_vdv -d sg_vdv -c "select version from flyway_schema_history"` lists 1–5.
- [ ] **Step 3:** `./mvnw -B verify` green (same as `backend.yml` CI).
- [ ] **Step 4:** Commit `docs: backend local development`.
