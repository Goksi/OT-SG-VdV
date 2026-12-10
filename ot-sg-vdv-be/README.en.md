# OT-SG-VdV — backend

[Српски](README.md) | **English**

**Contents**

1. [Overview](#1-overview)
2. [Technologies](#2-technologies)
3. [Project structure](#3-project-structure)
4. [Running locally](#4-running-locally)
5. [Configuration](#5-configuration)
6. [Authentication, roles and security](#6-authentication-roles-and-security)
7. [Data model and migrations](#7-data-model-and-migrations)
8. [REST API](#8-rest-api)
9. [Business logic by module](#9-business-logic-by-module)
10. [Errors](#10-errors)
11. [Concurrency and locking](#11-concurrency-and-locking)
12. [Tests](#12-tests)
13. [Application version](#13-application-version)

---

## 1. Overview

The backend is a Spring Boot application that exposes a JSON REST API under `/api/**`. It is used exclusively by the
frontend (SPA) on the same domain: in production, Nginx Proxy Manager sends `/api/` requests to the backend and
everything else to the frontend container.

Main domains:

- **Users** (`app_user`): coordinators and administrators who sign in with a Google account.
- **Activists** (`activist`): campaign volunteers, with an accreditation status and an action count.
- **Actions** (`action`) with one or two **shifts** (`shift`), **sign-ups** for a shift (`shift_signup`) and
  **teams** (`team`, `team_member`).
- **Participations** (`participation`): the history of who was in which team when an action was finished.
- **Accreditation ordering** (`accreditation_order_draft`): a single shared ordering list.
- **Activist export** to xlsx and **export history** (`activist_export_log`).

## 2. Technologies

| Area | Technology |
|---|---|
| Language | Java 21 |
| Framework | Spring Boot 4.2.0 (Web MVC, Validation, Data JPA, Security, OAuth2 Resource Server, Actuator) |
| Database | PostgreSQL 16 |
| Migrations | Flyway (`flyway-database-postgresql`) |
| ORM | Hibernate (through Spring Data JPA), `ddl-auto=validate` |
| JSON | Jackson 3 (`tools.jackson.*`) |
| JWT | Nimbus JOSE (through Spring Security) |
| Phone numbers | Google libphonenumber 9.0.44 |
| Excel | Apache POI (`poi-ooxml`) 5.5.1 |
| Build | Maven (wrapper `mvnw`) |
| Tests | JUnit 5, Spring Boot Test, MockMvc, Testcontainers (PostgreSQL 16) |

## 3. Project structure

```
ot-sg-vdv-be/
├── Dockerfile                  two-stage build: JDK 21 → JRE 21
├── pom.xml                     dependencies, ${revision} = application version
├── mvnw, mvnw.cmd, .mvn/       Maven wrapper
└── src/
    ├── main/
    │   ├── java/tech/goksi/vdv/
    │   │   ├── OtSgVdvBeApplication.java
    │   │   ├── config/         AppProperties, SecurityConfig, ClockConfig, RandomConfig
    │   │   ├── auth/           Google sign-in, session JWT, cookie, CSRF
    │   │   ├── user/           AppUser, sign-in (LoginService), user administration
    │   │   ├── activist/       activists, search, phone normalization
    │   │   │   ├── export/     xlsx export and export history
    │   │   │   └── order/      shared accreditation ordering list
    │   │   ├── action/         actions, shifts, ActionGuard, finishing an action, participations
    │   │   ├── signup/         shift sign-ups, pasted list import
    │   │   ├── team/           teams, team generator, assignment
    │   │   ├── common/
    │   │   │   ├── error/      ErrorCode, ApiException, problem+json responses
    │   │   │   ├── text/       NameNormalizer (Cyrillic/Latin, no diacritics)
    │   │   │   └── web/        PageResponse
    │   │   └── version/        GET /api/version
    │   └── resources/
    │       ├── application.properties
    │       ├── application-local.properties
    │       ├── db/migration/   Flyway migrations V1–V8
    │       ├── export-template.xlsx
    │       └── banner.txt
    └── test/
        ├── java/tech/goksi/vdv/   *Test (unit) and *IT (integration) tests
        └── resources/application-test.properties
```

Every module follows the same layout: `*Controller` (HTTP), `*Service` (transactions and rules), `*Repository`
(Spring Data JPA), entities, and `dto/` with Java record types for requests and responses. Entities change state only
through their own methods (e.g. `AppUser.approve()`, `Action.markFinished()`), not through setters.

## 4. Running locally

Requirements: JDK 21 and Docker (for the database and the integration tests).

1. In the repository root, create `.env` from [`.env.example`](../.env.example) and fill in the values
   (`POSTGRES_*`, `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL`, `JWT_SECRET`).
2. Start only the database (it listens on `127.0.0.1:5432`):

   ```powershell
   docker compose -f docker-compose.dev.yml up -d
   ```

3. Run the backend from `ot-sg-vdv-be` with the `local` profile, which loads `.env` from the root:

   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local" "-Dspring-boot.run.arguments=--spring.config.import=optional:file:../.env[.properties]"
   ```

   The `vdv-backend` configuration in [`.claude/launch.json`](../.claude/launch.json) does the same.

The backend listens on `http://localhost:8080`. The frontend in development (`npm run dev`) proxies `/api` to that
address.

Notes:

- `application-local.properties` contains only `spring.config.import=optional:file:.env[.properties]`. The path is
  relative to the working directory, so when running from `ot-sg-vdv-be`, `../.env` is passed instead.
- The session cookie is `Secure` by default (`app.session.cookie-secure=true`). Most browsers accept it on
  `http://localhost` too. If your browser rejects it, set `APP_SESSION_COOKIE_SECURE=false` locally only.
- Hibernate does not create the schema: the schema is created exclusively by Flyway migrations on startup, and
  Hibernate only validates it (`ddl-auto=validate`).

## 5. Configuration

Everything is configured through environment variables (in production, `deploy/rpi/write-env.sh` writes them into
`.env` on the server).

| Variable | Property | Required | Description |
|---|---|---|---|
| `DB_HOST` | `spring.datasource.url` | no (`localhost`) | Database host. In Compose it is `ot-sg-vdv-db`. |
| `DB_PORT` | `spring.datasource.url` | no (`5432`) | Database port. |
| `POSTGRES_DB` | `spring.datasource.url` | no (`sg_vdv`) | Database name. |
| `POSTGRES_USER` | `spring.datasource.username` | no (`sg_vdv`) | Database user. |
| `POSTGRES_PASSWORD` | `spring.datasource.password` | yes | Database password. |
| `GOOGLE_CLIENT_ID` | `app.google.client-id` | yes | OAuth Client ID; checked against `aud` in the Google ID token. Without it, every sign-in returns `GOOGLE_TOKEN_INVALID`. |
| `APP_BOOTSTRAP_ADMIN_EMAIL` | `app.bootstrap-admin-email` | yes | Email that automatically becomes an active administrator on first sign-in. |
| `JWT_SECRET` | `app.jwt.secret` | yes | Secret for the HS256 session signature. **At least 32 bytes**, otherwise the application does not start (`IllegalStateException`). Generate with: `openssl rand -base64 48`. |
| `APP_SESSION_COOKIE_SECURE` | `app.session.cookie-secure` | no (`true`) | `Secure` attribute of the session cookie. |
| `APP_SESSION_TTL` | `app.session.ttl` | no (`7d`) | Session lifetime (JWT `exp` and the cookie's `Max-Age`). |
| `BUILD_NUMBER` | `application.version` | no (`develop`) | Version at build time (see [13](#13-application-version)). |

Other settings in [`application.properties`](src/main/resources/application.properties):

- `spring.jpa.open-in-view=false`: lazy relations are loaded only inside a service transaction.
- `management.endpoints.web.exposure.include=health` and `management.endpoint.health.probes.enabled=true`: only
  `/actuator/health` (and `/liveness`, `/readiness`) is exposed from Actuator. The Compose healthcheck calls it on
  `127.0.0.1`, and the proxy never forwards `/actuator`.

Beans in `config/`:

- `ClockConfig` provides `Clock.systemUTC()` (used by the export, export history and accreditation ordering, so it can
  be replaced in tests).
- `RandomConfig` provides `SecureRandom` as the `RandomGenerator` for the team generator.

## 6. Authentication, roles and security

### 6.1 Sign-in flow

```mermaid
sequenceDiagram
    participant B as Browser (SPA)
    participant G as Google Identity Services
    participant S as Backend
    B->>G: click on "Sign in with Google"
    G-->>B: credential (Google ID token)
    B->>S: POST /api/auth/google { credential }
    S->>G: signature check (JWKS)
    S->>S: LoginService.login: find/create AppUser
    S-->>B: MeResponse + Set-Cookie vdv_session (JWT) + XSRF-TOKEN
    B->>S: GET /api/auth/me (cookie)
    S-->>B: MeResponse
```

1. The SPA gets a Google ID token (`credential`) from Google Identity Services and sends it to
   `POST /api/auth/google`.
2. [`NimbusGoogleTokenVerifier`](src/main/java/tech/goksi/vdv/auth/NimbusGoogleTokenVerifier.java) checks the
   signature against Google's JWKS (`https://www.googleapis.com/oauth2/v3/certs`), the expiry, `iss`
   (`accounts.google.com` or `https://accounts.google.com`), `aud` (must contain `GOOGLE_CLIENT_ID`) and
   `email_verified=true`. Any failure is `401 GOOGLE_TOKEN_INVALID`.
3. [`LoginService`](src/main/java/tech/goksi/vdv/user/LoginService.java) looks the user up first by Google subject,
   then by email (case-insensitive). A new user is created as `COORDINATOR` / `PENDING`. For an existing user, the
   subject, email and name are refreshed (the email is not changed if another user already has it). If Google sends no
   name, the part of the email before `@` is used.
4. If the email matches `APP_BOOTSTRAP_ADMIN_EMAIL`, a user in the `PENDING` state becomes `ACTIVE` / `ADMINISTRATOR`.
   A user in any other state is not changed (e.g. a suspended user stays suspended).
5. A suspended user gets `403 ACCOUNT_SUSPENDED` and no session.
6. Otherwise the backend issues its own session JWT and returns it in the `vdv_session` cookie.

### 6.2 Session

[`SessionTokenService`](src/main/java/tech/goksi/vdv/auth/SessionTokenService.java):

- JWT signed with HS256 and `JWT_SECRET`, `iss=ot-sg-vdv`, `sub=<user id>`, `iat`, `exp = iat + 7 days`.
- There is no refresh: after 7 days the user signs in again.

[`SessionCookies`](src/main/java/tech/goksi/vdv/auth/SessionCookies.java): cookie `vdv_session`, `HttpOnly`,
`SameSite=Lax`, `Path=/`, `Secure` (by default), `Max-Age` equal to the session lifetime. Sign-out
(`POST /api/auth/logout`) returns the cookie with `Max-Age=0`. The server stores no sessions (`STATELESS`).

[`CookieBearerTokenResolver`](src/main/java/tech/goksi/vdv/auth/CookieBearerTokenResolver.java) reads the token
**only** from the cookie (the `Authorization` header is not used). On public endpoints the cookie is not read at all,
so a stale cookie can never block a new sign-in.

[`AppUserAuthenticationConverter`](src/main/java/tech/goksi/vdv/auth/AppUserAuthenticationConverter.java) reloads the
user from the database on **every** request, so a suspension takes effect immediately:

| User state | Authorities |
|---|---|
| `PENDING` | none (can only call `GET /api/auth/me` and sign out) |
| `ACTIVE` + `COORDINATOR` | `ROLE_COORDINATOR` |
| `ACTIVE` + `ADMINISTRATOR` | `ROLE_COORDINATOR`, `ROLE_ADMINISTRATOR` |
| `SUSPENDED` | the request is rejected with `401 ACCOUNT_SUSPENDED` and the cookie is cleared |

If the cookie sent is invalid (expired, bad signature, unknown user), the response is `401 UNAUTHENTICATED` and the
cookie is cleared.

### 6.3 CSRF

Because the browser sends the session cookie automatically, CSRF protection is enabled (`csrf.spa()`):

- Spring Security sets a readable `XSRF-TOKEN` cookie. It is generated on `GET /api/auth/me` and
  `POST /api/auth/google` (both controllers deliberately touch the `CsrfToken`).
- Every state-changing request (`POST`, `PUT`, `PATCH`, `DELETE`) must send the `X-XSRF-TOKEN` header with the same
  value. The frontend does this in `lib/api.ts`.
- The only exception is `POST /api/auth/google` (there is no token before sign-in).

That is why the `BearerTokenAuthenticationFilter` in
[`SecurityConfig`](src/main/java/tech/goksi/vdv/config/SecurityConfig.java) is wired manually rather than through
`http.oauth2ResourceServer()`: that DSL disables CSRF for every request carrying a bearer token, which is safe only for
the `Authorization` header, not for a cookie.

HTTP Basic, form login, the logout filter, the request cache and anonymous authentication are also disabled.

### 6.4 Access rules

| Path | Access |
|---|---|
| `POST /api/auth/google`, `GET /api/version`, `GET /actuator/health/**` | public |
| `GET /api/auth/me`, `POST /api/auth/logout` | any signed-in user (including `PENDING`) |
| `/api/activists/**`, `/api/actions/**`, `/api/shifts/**`, `/api/teams/**`, `/api/accreditation-orders/**` | `COORDINATOR` (and administrator) |
| `/api/users/**`, `/api/exports/**` | `ADMINISTRATOR` only |
| everything else | denied (`denyAll`) |

Missing sign-in is `401`, a missing role is `403 FORBIDDEN`. Both errors are written by
[`ProblemWriter`](src/main/java/tech/goksi/vdv/common/error/ProblemWriter.java) in the same `problem+json` format as
the rest of the API.

Note: `GET /api/activists/export` is under `/api/activists/**`, so any coordinator can export. The export history
(`/api/exports`) is for administrators only.

### 6.5 User lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: first sign-in
    PENDING --> ACTIVE: approve (becomes COORDINATOR)
    PENDING --> SUSPENDED: reject
    ACTIVE --> SUSPENDED: suspend (not for ADMINISTRATOR)
    SUSPENDED --> ACTIVE: reactivate
    ACTIVE --> ACTIVE: promote (COORDINATOR → ADMINISTRATOR)
```

The transitions are enforced by [`AppUser`](src/main/java/tech/goksi/vdv/user/AppUser.java). A disallowed transition
is `409 INVALID_USER_TRANSITION`, and suspending an administrator is `409 CANNOT_SUSPEND_ADMIN`. Rejection keeps the
row as `SUSPENDED`, so the user can be reactivated later. An administrator cannot be demoted to coordinator through the
API.

## 7. Data model and migrations

Migrations are in [`src/main/resources/db/migration`](src/main/resources/db/migration). Flyway runs them on every
application start. An existing migration is never changed: every schema change is a new `V<n>__description.sql`.

| Migration | Contents |
|---|---|
| `V1__app_user.sql` | `app_user`; unique `google_subject` and `lower(email)` |
| `V2__activist.sql` | `activist`; phone and `lower(email)` unique **only among live** (not deleted) activists; index for search by normalized name |
| `V3__action_shift.sql` | `action` (CHECK: `FINISHED` ⇔ `finished_at` set), `shift` (number 1 or 2, `next_team_number`) |
| `V4__signup_team.sql` | `shift_signup` (unique per shift and activist), `team` (unique number within a shift), `team_member` (one sign-up in at most one team) |
| `V5__participation.sql` | `participation`: participation per activist and shift (unique) |
| `V6__activist_accreditation.sql` | Columns `accreditation_made` / `accreditation_given` replaced by the `accreditation` column (`NOT_ORDERED`, `ORDERED`, `MADE`, `GIVEN`) |
| `V7__activist_export_log.sql` | `activist_export_log`; `user_id` becomes `NULL` if the user is deleted |
| `V8__accreditation_order_draft.sql` | `accreditation_order_draft`: one row per activist on the ordering list |

```mermaid
erDiagram
    app_user ||--o{ activist_export_log : "exported"
    action ||--|{ shift : "1–2 shifts"
    shift ||--o{ shift_signup : "sign-ups"
    activist ||--o{ shift_signup : ""
    shift ||--o{ team : "teams"
    team ||--o{ team_member : "members"
    shift_signup ||--o| team_member : "at most one team"
    activist ||--o{ participation : "history"
    action ||--o{ participation : ""
    activist ||--o| accreditation_order_draft : "on the list"
```

Important database rules:

- **Deleting an action** cascades to its shifts, sign-ups, teams and team members. A finished action cannot be deleted
  (the service checks this), so `participation` has no cascade.
- **Activists are never physically deleted**: `deleted_at` is set (soft delete). Phone and email uniqueness applies
  only to live activists, so a deleted number can be entered again.
- `search_first_name` and `search_last_name` are stored by the entity (`@PrePersist`/`@PreUpdate`) as the output of
  [`NameNormalizer`](src/main/java/tech/goksi/vdv/common/text/NameNormalizer.java). They are used for search, sorting
  and list import.
- `activist.action_count` changes only when an action is finished (the JPA column is
  `insertable = false, updatable = false`).

## 8. REST API

All responses are JSON. Dates are `yyyy-MM-dd`, timestamps ISO-8601 UTC. Paging is zero-based
(`PageResponse { items, page, size, totalElements, hasNext }`).

### 8.1 Authentication and version

| Method | Path | Body / parameters | Response |
|---|---|---|---|
| `POST` | `/api/auth/google` | `{ credential }` | `MeResponse`, sets `vdv_session` and `XSRF-TOKEN` |
| `GET` | `/api/auth/me` | | `MeResponse { id, email, displayName, role, status }` |
| `POST` | `/api/auth/logout` | | `204`, clears `vdv_session` |
| `GET` | `/api/version` | | `{ version }` |

### 8.2 Users (administrator only)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/users?status=` | List (optional filter `PENDING`/`ACTIVE`/`SUSPENDED`), `PENDING` first, then by email |
| `POST` | `/api/users/{id}/approve` | `PENDING` → `ACTIVE` coordinator |
| `POST` | `/api/users/{id}/reject` | `PENDING` → `SUSPENDED` |
| `POST` | `/api/users/{id}/promote` | active coordinator → administrator |
| `POST` | `/api/users/{id}/suspend` | `ACTIVE` → `SUSPENDED` (not for administrators) |
| `POST` | `/api/users/{id}/reactivate` | `SUSPENDED` → `ACTIVE` |

All return `UserResponse { id, email, displayName, role, status, createdAt }`.

### 8.3 Activists

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/activists` | Search and filters, paged (default 50, at most 100). Parameters: `q`, `type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined`, `page`, `size` |
| `GET` | `/api/activists/{id}` | `ActivistDetail` with participation history |
| `POST` | `/api/activists` | New activist (`201`) |
| `PUT` | `/api/activists/{id}` | Replaces all fields (not `actionCount`) |
| `DELETE` | `/api/activists/{id}` | Soft delete (`204`) |
| `GET` | `/api/activists/export?onlyWithActions=` | xlsx file |

`ActivistRequest` body: `firstName` (required, up to 100), `lastName` (required, up to 100), `email` (optional, a valid
email, up to 320), `phone` (required), `trainingCompleted`, `accreditation` (required), `whatsappJoined`, `type`
(`STUDENT`/`CITIZEN`), `facultyOrProfession` (optional, up to 200), `gender` (`MALE`/`FEMALE`). Strings are trimmed,
and empty optional strings become `null` before validation.

### 8.4 Accreditation ordering

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/accreditation-orders/draft` | Activists on the shared list (live and `NOT_ORDERED` only), by last name |
| `POST` | `/api/accreditation-orders/draft` | `{ activistIds }` (1–500): adds to the list, returns the new list |
| `DELETE` | `/api/accreditation-orders/draft/{activistId}` | Removes from the list (`204`, idempotent) |
| `POST` | `/api/accreditation-orders` | `{ activistIds }`: marks the copied activists as `ORDERED`, returns the remaining list |

List entry: `DraftEntry { activistId, firstName, lastName, facultyOrProfession, type }`.

### 8.5 Actions, shifts, sign-ups and teams

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/actions?status=ACTIVE\|FINISHED` | List (`ACTIVE` by default; active ones by date ascending, finished ones descending) |
| `GET` | `/api/actions/{id}` | `ActionDetail` |
| `POST` | `/api/actions` | `{ name, date, location, shiftCount }` (`201`) |
| `PUT` | `/api/actions/{id}` | Edit; going from 2 shifts down to 1 deletes shift 2 with its sign-ups and teams |
| `DELETE` | `/api/actions/{id}` | Deletes an active action (`204`) |
| `POST` | `/api/actions/{id}/finish` | Finishes the action |
| `POST` | `/api/shifts/{shiftId}/signups` | `{ activistIds }`: signs up for the shift |
| `POST` | `/api/shifts/{shiftId}/signups/import-preview` | `{ text }` (up to 20000 characters): matches a pasted list, writes nothing |
| `DELETE` | `/api/shifts/{shiftId}/signups/{activistId}` | Removes from the shift (and from the team) |
| `POST` | `/api/shifts/{shiftId}/teams/generate` | Automatic (re)generation of teams |
| `POST` | `/api/shifts/{shiftId}/teams` | New empty team |
| `PUT` | `/api/shifts/{shiftId}/assignments/{activistId}` | `{ teamId }`; `teamId: null` takes the activist out of a team |
| `PATCH` | `/api/teams/{teamId}` | `{ materialGiven?, buildingTagGiven? }`: only the fields sent |
| `DELETE` | `/api/teams/{teamId}` | Deletes an empty team |

All mutations of actions, shifts, sign-ups and teams return the whole `ActionDetail`:

```
ActionDetail { id, name, date, location, status, finishedAt,
               shifts: [ ShiftView { id, number,
                                     signups: [ActivistRef],
                                     teams: [ TeamView { id, number, materialGiven, buildingTagGiven,
                                                         members: [ActivistRef] } ] } ] }
ActivistRef  { id, firstName, lastName, phone, type, gender, accreditation, deleted }
```

Sign-ups and members are sorted by normalized last name, first name and `id`, and teams by number. This lets the
frontend replace the cached action with the response, without an extra `GET`.

`ActionSummary` in the list also has `shiftCount` and `signupCount` (the number of **distinct** activists signed up for
any shift).

### 8.6 Export history (administrator only)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/exports?page=&size=` | `PageResponse<ExportHistoryEntry>` (default 20, at most 100), newest first |

`ExportHistoryEntry { id, userDisplayName, exportedAt, onlyWithActions, succeeded }`; `userDisplayName` is `null` if
the user has been deleted.

## 9. Business logic by module

### 9.1 Activists (`activist`)

**Phone.** [`PhoneNormalizer`](src/main/java/tech/goksi/vdv/activist/PhoneNormalizer.java) converts the number to
E.164 (`+381641234567`). It accepts the usual notations (`064/123-45-67`, `00381…`, `381…`, `+…`), the default region
is Serbia, and valid foreign numbers are allowed. An invalid number is `400 VALIDATION_FAILED` with
`fieldErrors: [{ field: "phone", code: "PHONE_INVALID" }]`.

**Uniqueness.** Before writing, the service checks whether a live activist already has the same phone
(`409 PHONE_TAKEN`) or email (`409 EMAIL_TAKEN`). The write is flushed immediately, so a concurrent duplicate that gets
past the check is caught by the unique index and also returned as `PHONE_TAKEN` / `EMAIL_TAKEN`, not as `500`.

**Search** ([`ActivistSpecs`](src/main/java/tech/goksi/vdv/activist/ActivistSpecs.java)):

- The query is normalized with the same `NameNormalizer` (Cyrillic → Latin, no diacritics, lowercase), so `Ђорђе`,
  `Đorđe` and `djordje` give the same result.
- Each part of the query must be contained in a **different** word of the full name "first last", in any order.
  `marko mar` finds Marko Marković, not Marko Petrović. For more than 4 query parts, it only checks that each part is
  somewhere in the name.
- If the query has at least 3 digits, the phone is searched too: `064…` means `+38164…` (from the start), `00387…`
  means `+387…`, and other digits can be anywhere in the number.
- Filters (`type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined`) are combined with `AND`.
- The result is sorted by normalized last name, first name, `id`.

The **detail** contains the participation history: one entry for each finished action (newest first), with the
action's number of shifts and the team in each shift the activist was in.

**Deletion** (soft delete):

1. The active actions the activist is signed up for are locked (same lock order as when finishing an action).
2. `deleted_at` is set.
3. The activist is removed from the accreditation ordering list.
4. Their sign-ups (and team memberships) are deleted **only in active** actions. Finished actions still show them,
   marked `deleted: true`.

**Accreditation** has four states: `NOT_ORDERED`, `ORDERED`, `MADE`, `GIVEN` (with the activist). It is changed through
`PUT /api/activists/{id}` (the whole body), except for the `NOT_ORDERED → ORDERED` transition, which is done by
ordering (9.2). When the accreditation changes to anything other than `NOT_ORDERED`, the activist is removed from the
ordering list, so a later return to `NOT_ORDERED` does not put them back on the list.

### 9.2 Accreditation ordering (`activist/order`)

There is **one shared** list for all coordinators
([`AccreditationOrderService`](src/main/java/tech/goksi/vdv/activist/order/AccreditationOrderService.java)):

- **Adding**: all `id`s must be live activists (`404 ACTIVIST_NOT_FOUND`) in the `NOT_ORDERED` state
  (`409 ACCREDITATION_NOT_ORDERABLE`). Everything is checked before writing; if one item fails, nothing is added. The
  write is `INSERT … ON CONFLICT DO NOTHING`, so adding again is harmless. The activist rows are locked (by `id`) so
  that a concurrent accreditation change is serialized with the add.
- **Reading** returns only live activists who are still `NOT_ORDERED`; stale rows are not shown.
- **Ordering** (`POST /api/accreditation-orders`) receives exactly the `id`s the frontend copied. Those still live and
  `NOT_ORDERED` move to `ORDERED`, and all those sent are removed from the list. Unknown `id`s are ignored. Activists
  added to the list after copying stay for the next order.

### 9.3 Actions and shifts (`action`)

- An action has 1 or 2 shifts. Increasing the number of shifts adds shift 2; decreasing it deletes it (cascading to its
  sign-ups and teams).
- A finished action (`FINISHED`) is read-only: every mutation returns `409 ACTION_FINISHED`.
- [`ActionGuard`](src/main/java/tech/goksi/vdv/action/ActionGuard.java) is the only entry point for mutations: it locks
  the action row (`SELECT … FOR UPDATE`) and rejects finished actions. For a shift or team, it first finds the action
  `id` with a scalar query, locks the action, and only then loads the shift or team, so the entity reflects the state
  under the lock.
- [`ActionViewMapper`](src/main/java/tech/goksi/vdv/action/ActionViewMapper.java) is the only place that builds
  `ActionDetail`. It loads the sign-ups, teams and members of all shifts with one query each.

### 9.4 Shift sign-ups and list import (`signup`)

**Adding from a list**: all `id`s must be live activists (`404 ACTIVIST_NOT_FOUND` for the whole request). Those
already signed up are skipped.

**Removing** deletes the sign-up, and the team membership goes away by cascade. A non-existent sign-up is
`404 NOT_FOUND`.

**Pasted list import** (`import-preview`) writes nothing, but still goes through `ActionGuard` (a finished action
returns `409`).

1. [`PasteLineParser`](src/main/java/tech/goksi/vdv/signup/PasteLineParser.java) splits the text into lines, strips a
   list marker at the start (`1.`, `2)`, `-`, `–`, `•`, `*`) and skips empty lines. A line without letters and with at
   least 8 digits is a **phone**; everything else is a **name**. Repeats (same digits or same normalized name) keep
   only the first line.
2. [`ImportPreviewService`](src/main/java/tech/goksi/vdv/signup/ImportPreviewService.java) matches the lines against
   live activists:
   - phone: normalized to E.164 and looked up exactly;
   - one word: looked up by first name **or** last name;
   - several words (up to 6): every split into "first last" is tried, in both orders (e.g. "Ана Марија Петровић");
   - more than 6 words: immediately "not found".
3. The result has three groups:
   - `matched`: exactly one hit (an activist hit by several lines stays only with the first), with
     `alreadySignedUp`;
   - `ambiguous`: several hits, each candidate with `alreadySignedUp`;
   - `notFound`: no hits, with data for a pre-filled form (`kind: PHONE` and the normalized number, or `kind: NAME`
     and the first word as the first name, the rest as the last name).

Signing up the chosen activists after the preview goes through the regular `POST /api/shifts/{shiftId}/signups`.

### 9.5 Teams (`team`)

**Automatic generation** ([`TeamGenerator`](src/main/java/tech/goksi/vdv/team/TeamGenerator.java)):

1. Those signed up are split into four groups by type and gender (student/citizen × male/female), and each group is
   shuffled randomly (`SecureRandom`).
2. Pairs are formed in this order of priority:
   student M + citizen F, student F + citizen M, student M + citizen M, student F + citizen F,
   then within the same type: M + F, then same gender.
3. If an odd person is left over, they go into the team where they improve the mix the most (2 points for student +
   citizen, 1 for male + female). This creates at most one team of three.

[`TeamService.generate`](src/main/java/tech/goksi/vdv/team/TeamService.java) deletes all existing teams of the shift
(together with the material and keychain ticks), resets the team counter to 1 and creates new ones. If the new
arrangement would split people the same way as the previous one, it draws again (up to 10 times), so "Поново направи
тимове" (Remake teams) visibly changes the pairs whenever possible. The generator is deterministic for the same seed
(the input is sorted first), which the tests rely on.

**Manual changes**:

- a new empty team gets the next number from `shift.next_team_number` (numbers are not reused after deletion);
- moving (`assign`) requires the activist to be signed up for that shift (`400 NOT_SIGNED_UP`) and the team to belong
  to that shift (`400 TEAM_NOT_IN_SHIFT`); `teamId: null` takes the activist out of a team;
- only an empty team can be deleted (`409 TEAM_NOT_EMPTY`);
- `PATCH` changes only the ticks sent (`materialGiven`, `buildingTagGiven`).

The team name ("Тим 2" or "Смена 1 · Тим 2") is built by the frontend; the backend stores only the number.

### 9.6 Finishing an action

[`FinishActionService`](src/main/java/tech/goksi/vdv/action/FinishActionService.java), in a single transaction:

1. `ActionGuard.lockActive`: locks the action; a finished action gives `409 ACTION_FINISHED`, so finishing is
   idempotent, and a concurrent second call waits and then gets `409`.
2. Writes a `participation` for every **team member** (activist, shift, shift number, team number). Those signed up but
   not in a team get nothing.
3. Increases `action_count` by the number of participations written: an activist in a team in both shifts gets +2.
4. Sets `status = FINISHED` and `finished_at`.

Finishing cannot be undone through the API.

### 9.7 Activist export to xlsx (`activist/export`)

[`ActivistExportService`](src/main/java/tech/goksi/vdv/activist/export/ActivistExportService.java) and
[`ActivistExportWorkbook`](src/main/java/tech/goksi/vdv/activist/export/ActivistExportWorkbook.java):

- Starts from the template [`export-template.xlsx`](src/main/resources/export-template.xlsx).
- In cell `B1` it replaces `{user}` (the user's name) and `{time}` (the time in `Europe/Belgrade`,
  `dd.MM.yyyy. HH:mm`).
- Row 5 of the template (columns E–AD) contains the action dates as `dd.MM.yyyy`. Data starts in row 6: first name,
  last name, phone, email, then for each date the number of shifts the activist did that day (finished actions only).
  **The shift count for a date that is not in the template header is not written**: for new dates the template must be
  extended.
- All live activists are included, or only those with `actionCount > 0` (`onlyWithActions=true`), sorted by last name
  and first name.
- The row style is copied from the first data row; the table `Table_1` is resized to the exact number of rows, and
  surplus template rows are deleted.
- On write, Apache POI renames the table columns after the first data row, so the `table` part in the package is
  rewritten afterwards with the original column names.
- File name: `stari-grad-aktivisti-eksport-yyyy-MM-dd-HHmm.xlsx`.

Every export attempt, successful or not, is written to `activist_export_log`
([`ExportHistoryService`](src/main/java/tech/goksi/vdv/activist/export/ExportHistoryService.java)). If writing the log
also fails, that error is added as suppressed to the original one.

## 10. Errors

Every error is `application/problem+json` (RFC 9457) with an additional `code` field, and validation errors also have
`fieldErrors`:

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "The request is invalid.",
  "code": "VALIDATION_FAILED",
  "fieldErrors": [{ "field": "phone", "code": "PHONE_INVALID" }]
}
```

`detail` is in English and is meant only for logs. The frontend shows the user a text based on `code`.

| `code` | HTTP | Meaning |
|---|---|---|
| `INTERNAL` | 500 | Unexpected error (the message is not disclosed, the stack trace goes to the log) |
| `VALIDATION_FAILED` | 400 | Invalid request; details in `fieldErrors` |
| `NOT_FOUND` | 404 | The resource does not exist |
| `UNAUTHENTICATED` | 401 | Sign-in required |
| `ACCOUNT_SUSPENDED` | 403 on sign-in, 401 on a session | The account is suspended |
| `FORBIDDEN` | 403 | No permission |
| `GOOGLE_TOKEN_INVALID` | 401 | The Google ID token is not valid |
| `PHONE_TAKEN` | 409 | An activist with that number already exists |
| `EMAIL_TAKEN` | 409 | An activist with that email already exists |
| `ACTION_FINISHED` | 409 | The action is finished and read-only |
| `TEAM_NOT_EMPTY` | 409 | The team has members |
| `NOT_SIGNED_UP` | 400 | The activist is not signed up for the shift |
| `TEAM_NOT_IN_SHIFT` | 400 | The team does not belong to the shift |
| `ACTIVIST_NOT_FOUND` | 404 | One of the activists does not exist |
| `INVALID_USER_TRANSITION` | 409 | The user's state does not allow the change |
| `CANNOT_SUSPEND_ADMIN` | 409 | An administrator cannot be suspended |
| `ACCREDITATION_NOT_ORDERABLE` | 409 | Some activist is not in the `NOT_ORDERED` state |

`fieldErrors[].code`: `REQUIRED` (`@NotBlank`, `@NotNull`, `@NotEmpty`), `TOO_LONG` (`@Size`), `EMAIL_INVALID`
(`@Email`), `PHONE_INVALID`, `OUT_OF_RANGE` (anything else, e.g. `@Min`/`@Max`).

[`GlobalExceptionHandler`](src/main/java/tech/goksi/vdv/common/error/GlobalExceptionHandler.java) converts:
`ApiException` to its code; body and parameter validation errors to `VALIDATION_FAILED`; Spring MVC's own exceptions
to the closest code (`404` → `NOT_FOUND`, `400` → `VALIDATION_FAILED`, anything else → `INTERNAL` with the same HTTP
status); everything else to `500 INTERNAL`. A new business error is added as a new value in
[`ErrorCode`](src/main/java/tech/goksi/vdv/common/error/ErrorCode.java), and its text in `strings.errors` on the
frontend.

## 11. Concurrency and locking

Several coordinators work on the same action at the same time, so key operations are serialized by locking database
rows:

| Situation | Solution |
|---|---|
| Mutating an action/shift/team while finishing the same action | Everything goes through `ActionGuard` (`SELECT … FOR UPDATE` on `action`) |
| Finishing twice | The second call waits for the lock, sees `FINISHED` and gets `409`; `action_count` is increased exactly once |
| Changing 2 → 1 shifts while someone works on shift 2 | The shift/team is loaded only after locking; a deleted shift gives `404` |
| Deleting an activist while an action is being finished | The activist's active actions are locked first (ascending by `id`, same order as finishing) |
| Adding to the ordering list while the accreditation changes | Activist rows are locked by `id`; editing an activist first flushes the `UPDATE` (which takes the same lock), and only then deletes the row from the list |
| Entering the same phone/email concurrently | Partial unique indexes + translating the error to `PHONE_TAKEN` / `EMAIL_TAKEN` |
| Regenerating teams | The bulk delete of teams runs immediately, before the new ones are written, so that `UNIQUE(shift_id, number)` doesn't break |

These behaviours are covered by `FinishActionConcurrencyIT`, `AccreditationDraftConcurrencyIT` and `ActionGuardIT`.

## 12. Tests

```powershell
.\mvnw.cmd verify
```

`verify` runs all tests, same as CI. `.\mvnw.cmd test` runs only the Surefire part (classes `*Test` and `*Tests`).

- **Unit** tests (`*Test`, Surefire): logic without a database, e.g. `NameNormalizerTest`, `PhoneNormalizerTest`,
  `PasteLineParserTest`, `TeamGeneratorTest`, `SessionTokenServiceTest`, `AppUserTest`, `ProblemWriterTest`,
  `ActivistExportWorkbookTest`, `VersionControllerTest`. `GlobalExceptionHandlerTest` is a `@WebMvcTest` (MVC layer
  only, no database).
- **Integration** tests (`*IT`, Failsafe, `integration-test`/`verify` phase): the full Spring context and MockMvc
  against a real PostgreSQL 16 in Testcontainers. `OtSgVdvBeApplicationTests` (checks that the context starts) also
  uses Testcontainers, even though Surefire runs it. **Both runs need Docker running.**

Helper classes in `src/test/java/tech/goksi/vdv/support`:

- [`@IntegrationTest`](src/test/java/tech/goksi/vdv/support/IntegrationTest.java): `@SpringBootTest` +
  `@AutoConfigureMockMvc` + `TestcontainersConfig` + the `test` profile.
- [`TestcontainersConfig`](src/test/java/tech/goksi/vdv/support/TestcontainersConfig.java): one PostgreSQL container
  per JVM, connected through `@ServiceConnection`.
- [`TestSessions`](src/test/java/tech/goksi/vdv/support/TestSessions.java): creates users in a given state and a
  `vdv_session` cookie for them (without Google).

`application-test.properties` sets a test `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL` and `JWT_SECRET`.

Coverage by area:

| Area | Tests |
|---|---|
| Sign-in, session, access rules, CSRF | `AuthFlowIT`, `SecurityRulesIT`, `LoginServiceIT`, `LoginServiceTest`, `SessionTokenServiceTest` |
| Users | `UserAdminIT`, `AppUserTest` |
| Activists | `ActivistCrudIT`, `ActivistSearchIT`, `PhoneNormalizerTest`, `NameNormalizerTest`, `AccreditationMigrationIT` (migration V6 on a separate schema) |
| Actions and finishing | `ActionCrudIT`, `ActionGuardIT`, `FinishActionIT`, `FinishActionConcurrencyIT` |
| Sign-ups and import | `SignupIT`, `ImportPreviewIT`, `PasteLineParserTest` |
| Teams | `TeamIT`, `TeamGeneratorTest` |
| Accreditation ordering | `AccreditationDraftIT`, `AccreditationOrderIT`, `AccreditationDraftConcurrencyIT` |
| Export and history | `ActivistExportIT`, `ActivistExportQueriesIT`, `ActivistExportWorkbookTest`, `ActivistExportLogIT`, `ActivistExportLogFailureIT`, `ActivistExportFailureLogIT`, `ExportHistoryIT` |
| Errors | `GlobalExceptionHandlerTest` (with the test `ErrorProbeController`), `ProblemWriterTest` |

## 13. Application version

**Version.** The backend and frontend share one version, `BUILD_NUMBER`, which is set in CI (format
`<run number>-<sha7>`, e.g. `8-a877a6e`):

- `pom.xml` has `<revision>develop</revision>`; the `ci-build-number` profile is activated when `BUILD_NUMBER` is
  present in the environment and sets `revision` to that value;
- Maven resource filtering writes `@project.version@` into `application.version`;
- `GET /api/version` returns that value (`develop` for a local build).
