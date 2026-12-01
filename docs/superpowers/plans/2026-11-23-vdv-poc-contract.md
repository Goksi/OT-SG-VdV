# VdV (Од врата до врата) PoC — Shared Contract

This is the agreement between the two implementation plans. Both plans read it; neither repeats it.

- **Backend plan:** `docs/superpowers/plans/2026-11-23-vdv-poc-backend.md`
- **Frontend plan:** `docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md`
- **Spec:** `docs/superpowers/specs/2026-11-23-vdv-poc-spec.md` (refined by the Decisions Log in §C6, which wins on conflict)

A change to anything in this file (an endpoint, a DTO field, an error code) is made here first, then in both plans.

## C0. Phase map

Both plans use the same eight phases, so the two sides can move feature by feature together.

| Phase | Backend (`ot-sg-vdv-be/`) | Frontend (`ot-sg-vdv-fe/`) | Done when |
|---|---|---|---|
| **1 Foundation** | BE-1 scaffold, backend CI + build, BE-2 error format | FE-1 tooling + brand + frontend CI, FE-2 API client | Both PR checks ("Java tests", "Lint, test & build") green on the `feature/initial` → `develop` PR |
| **2 Auth & users** | BE-3 users/bootstrap, BE-4 Google login + security, BE-5 user admin API | FE-3 login/pending/shell, FE-4 Users page | Bootstrap admin can sign in, approve a second account, which then sees the app |
| **3 Activists** | BE-6 phone, BE-7 names, BE-8 CRUD, BE-9 search | FE-5 list, FE-6 form, FE-7 detail | Activists can be created, searched, filtered, edited and deleted from a phone |
| **4 PWA** | — (no backend tasks) | FE-12 PWA + install + `/pocetna` | App installs on a phone; `/pocetna` is served, not the SPA |
| **5 Actions & sign-ups** | BE-10 actions, BE-11 sign-ups, BE-12 paste preview | FE-8 actions list, FE-9 action detail, FE-10 paste import | A two-shift action can be filled by picking and by pasting a WhatsApp list |
| **6 Teams** | BE-13 generator, BE-14 team endpoints | FE-11 team board | Teams can be generated, rearranged (tap and drag) and flagged |
| **7 Finish** | BE-15 finish action + history | FE-14 finish-confirm wording (finish UI is FE-9, history FE-7) | Ending an action updates counts (+1 per shift in a team) and history |
| **8 Release** | BE-16 container check | FE-13 end-to-end + docs | Full stack runs in Docker; deploy checklist handed over |

**Dependencies:** a frontend phase's automated tests mock the API and need only this contract, so FE phase N can start as soon as FE phase N−1 is done. Its **manual verification step** needs backend phase N merged. FE-13 needs every backend phase done. The ot-sg-deploy scaffold is run by BE-1; FE-1 runs the same command, which is a no-op for files that already exist, so either side can start first.

## C1a. CI pipelines (same as OT-Prostori)

The test workflows are the ot-sg-deploy templates. These were diffed against OT-Prostori's `.github/workflows/` with the slug swapped, and they are identical. Copy them verbatim, with no extra jobs and no changed triggers.

| Workflow | Trigger | Job | Steps |
|---|---|---|---|
| `.github/workflows/backend.yml` "Backend CI" | `pull_request` → `develop`, paths `ot-sg-vdv-be/**`, `.github/workflows/backend.yml` | "Java tests", `ubuntu-latest`, working dir `ot-sg-vdv-be` | checkout@v5 → setup-java@v5 (temurin 21, maven cache on `ot-sg-vdv-be/pom.xml`) → `mvn -B -ntp verify` (Testcontainers on the runner's Docker) |
| `.github/workflows/frontend.yml` "Frontend CI" | `pull_request` → `develop`, paths `ot-sg-vdv-fe/**`, `.github/workflows/frontend.yml` | "Lint, test & build", `ubuntu-latest`, working dir `ot-sg-vdv-fe` | checkout@v5 → setup-node@v5 (Node 24, npm cache on `ot-sg-vdv-fe/package-lock.json`) → `npm ci` → `npm run lint` → `npm test --if-present` → `npm run build` |
| `.github/workflows/deploy.yml` "Deploy to Raspberry Pi" | `push` → `main` | version → arm64 build → deploy | per §C5; not a test pipeline, but scaffolded in the same step |

All three use `permissions: contents: read` (deploy adds `packages`), and each PR has its own concurrency group with `cancel-in-progress: true`.

**What the pipelines need from the code:**
- The backend builds with plain `mvn` (no wrapper) and passes `verify` on Docker-in-runner.
- The frontend has a committed `package-lock.json` and `lint`, `test`, `build` scripts.

**Ordering constraint:** BE-1's scaffold adds files under `ot-sg-vdv-fe/`, which triggers Frontend CI. The current Vite boilerplate can't pass it: there is no `package-lock.json`, and `App.tsx` imports `hero.png`, `react.svg` and `vite.svg`, none of which exist. So the first push of the `feature/initial` → `develop` PR must contain both BE-1 and FE-1.

## C1. Repository layout

```
OT-SG-VdV/
├── ot-sg-vdv-be/                 Spring Boot backend (package tech.goksi.vdv)
├── ot-sg-vdv-fe/                 React SPA (Vite boilerplate replaced)
├── docker-compose.yml            ot-sg-deploy scaffold, slug ot-sg-vdv
├── docker-compose.dev.yml        local Postgres on 127.0.0.1:5432
├── .env.example
├── .github/workflows/{backend,frontend,deploy}.yml
├── deploy/rpi/…  deploy/nginx-proxy-manager/…
└── docs/superpowers/{specs,plans}/
```

## C2. SPA ↔ backend conventions

- **Same origin everywhere:** production via Nginx Proxy Manager (`/api/` → backend, rest → frontend nginx); development via the Vite proxy (`/api` → `http://localhost:8080`). No CORS.
- **JSON REST under `/api`.** Dates `yyyy-MM-dd`; timestamps ISO-8601 UTC; ids are numbers (bigint); null fields are sent as `null`.
- **Errors:** RFC 9457 `application/problem+json`:
  ```json
  { "type": "about:blank", "title": "Conflict", "status": 409, "detail": "…english…",
    "code": "PHONE_TAKEN", "fieldErrors": [ { "field": "phone", "code": "PHONE_INVALID" } ] }
  ```
  - `code` values (`ErrorCode`): `INTERNAL` 500, `VALIDATION_FAILED` 400, `NOT_FOUND` 404, `UNAUTHENTICATED` 401, `ACCOUNT_SUSPENDED` 401/403, `FORBIDDEN` 403, `GOOGLE_TOKEN_INVALID` 401, `PHONE_TAKEN` 409, `EMAIL_TAKEN` 409, `ACTION_FINISHED` 409, `TEAM_NOT_EMPTY` 409, `NOT_SIGNED_UP` 400, `TEAM_NOT_IN_SHIFT` 400, `ACTIVIST_NOT_FOUND` 404, `INVALID_USER_TRANSITION` 409, `CANNOT_SUSPEND_ADMIN` 409.
  - Field codes (`FieldErrorCode`): `REQUIRED`, `TOO_LONG`, `EMAIL_INVALID`, `PHONE_INVALID`, `OUT_OF_RANGE`.
  - The backend never sends UI text. The frontend maps every code to Cyrillic in `strings.ts`, with fallback `errors.UNKNOWN` = "Дошло је до грешке. Покушајте поново."
- **CSRF:** the backend uses `csrf(c -> c.spa().ignoringRequestMatchers("/api/auth/google"))` and sets the readable cookie `XSRF-TOKEN`. The frontend sends it back as header `X-XSRF-TOKEN` on every non-GET request. The SPA's first call is `GET /api/auth/me`, which renders the token.
- **Mutation responses:** every action, shift, sign-up and team mutation returns the full `ActionDetail`, so the frontend replaces its cached copy without refetching.

## C3. Login, session and authorization

```
SPA LoginPage ──GIS button──▶ Google ──credential (ID token)──▶ SPA
SPA ──POST /api/auth/google {credential}──▶ backend
   verify Google ID token: JWKS https://www.googleapis.com/oauth2/v3/certs,
   iss ∈ {accounts.google.com, https://accounts.google.com}, aud == GOOGLE_CLIENT_ID, exp valid, email_verified == true
   find-or-create user (new → PENDING; bootstrap email → ACTIVE ADMINISTRATOR; PENDING bootstrap → upgraded)
   SUSPENDED → 403 ACCOUNT_SUSPENDED, no cookie
   else Set-Cookie: vdv_session=<HS256 JWT {iss:"ot-sg-vdv", sub:userId, iat, exp:+7d}>;
                    HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=604800      → 200 MeResponse
Every later request: cookie → JWT check → user reloaded from the DB:
   missing or SUSPENDED → 401 ACCOUNT_SUSPENDED (or UNAUTHENTICATED) and the cookie is cleared
   PENDING → may only call /api/auth/me and /api/auth/logout
   ACTIVE COORDINATOR → ROLE_COORDINATOR;  ACTIVE ADMINISTRATOR → ROLE_COORDINATOR + ROLE_ADMINISTRATOR
```

| Matcher | Rule |
|---|---|
| `POST /api/auth/google`, `GET /api/version`, `GET /actuator/health/**` | public |
| `GET /api/auth/me`, `POST /api/auth/logout` | any signed-in, non-suspended user (PENDING included) |
| `/api/users/**` | Administrator |
| `/api/activists/**`, `/api/actions/**`, `/api/shifts/**`, `/api/teams/**` | Coordinator (includes Administrators) |
| anything else under `/api` | denied (403) |

Frontend behaviour: any 401 clears the cached user and shows `/login`; with code `ACCOUNT_SUSPENDED` the login page shows "Ваш налог је суспендован." A PENDING user is routed to `/pending`.

## C4. REST API

Roles: **C** = Coordinator or Administrator, **A** = Administrator, **Any** = signed in and not suspended (PENDING included), **Public**. "409 FIN" = 409 `ACTION_FINISHED` when the owning action is FINISHED.

### C4.1 DTOs

```
MeResponse        { id, email, displayName, role: "COORDINATOR"|"ADMINISTRATOR", status: "PENDING"|"ACTIVE" }
UserResponse      { id, email, displayName, role, status: "PENDING"|"ACTIVE"|"SUSPENDED", createdAt }
ActivistRequest   { firstName*, lastName*, email?, phone*, trainingCompleted,
                    accreditation*: "NOT_ORDERED"|"ORDERED"|"MADE"|"GIVEN", whatsappJoined,
                    type*: "STUDENT"|"CITIZEN", facultyOrProfession?, gender*: "MALE"|"FEMALE" }
                    (* required; strings trimmed, "" → null; max lengths: names 100, email 320, faculty 200)
ActivistSummary   { id, firstName, lastName, phone, type, gender, facultyOrProfession, trainingCompleted,
                    accreditation: "NOT_ORDERED"|"ORDERED"|"MADE"|"GIVEN", whatsappJoined, actionCount }
ActivistDetail    ActivistSummary + { email, participations: ParticipationView[] }
ParticipationView { actionId, actionName, actionDate, shiftCount, shifts: [{ shiftNumber, teamNumber }] }  (newest action first)
PageResponse<T>   { items: T[], page, size, totalElements, hasNext }
ActivistRef       { id, firstName, lastName, phone, type, gender, accreditation, deleted: boolean }
ActionRequest     { name* (≤200), date* (yyyy-MM-dd), location* (≤300), shiftCount* (1|2) }
ActionSummary     { id, name, date, location, status: "ACTIVE"|"FINISHED", shiftCount, signupCount }
ActionDetail      { id, name, date, location, status, finishedAt, shifts: ShiftView[] }
ShiftView         { id, number, signups: ActivistRef[] (sorted last, first, id), teams: TeamView[] (sorted by number) }
TeamView          { id, number, materialGiven, buildingTagGiven, members: ActivistRef[] }
ImportPreview     { matched: [{ line, activist: ActivistRef, alreadySignedUp }],
                    ambiguous: [{ line, candidates: [{ activist: ActivistRef, alreadySignedUp }] }],
                    notFound: [{ line, kind: "PHONE"|"NAME", phone?, firstName?, lastName? }] }
```
`signupCount` = distinct activists across the action's shifts. The frontend formats team labels from numbers (§C6 D22); the API never sends labels.

### C4.2 Endpoints

| Method & path | Request | Response | Role | Errors |
|---|---|---|---|---|
| `POST /api/auth/google` | `{credential}` | 200 `MeResponse` + cookie | Public | 401 GOOGLE_TOKEN_INVALID, 403 ACCOUNT_SUSPENDED |
| `GET /api/auth/me` | – | 200 `MeResponse` | Any | 401 |
| `POST /api/auth/logout` | – | 204, cookie cleared | Any | – |
| `GET /api/version` | – | `{version}` | Public | – |
| `GET /api/users?status=` | optional status | `UserResponse[]` (PENDING first, then email) | A | – |
| `POST /api/users/{id}/approve` | – | `UserResponse` | A | 409 INVALID_USER_TRANSITION (not PENDING) |
| `POST /api/users/{id}/reject` | – | `UserResponse` (→ SUSPENDED) | A | 409 INVALID_USER_TRANSITION (not PENDING) |
| `POST /api/users/{id}/promote` | – | `UserResponse` | A | 409 INVALID_USER_TRANSITION (not ACTIVE COORDINATOR) |
| `POST /api/users/{id}/suspend` | – | `UserResponse` | A | 409 CANNOT_SUSPEND_ADMIN; 409 INVALID_USER_TRANSITION (not ACTIVE) |
| `POST /api/users/{id}/reactivate` | – | `UserResponse` (→ ACTIVE, role kept) | A | 409 INVALID_USER_TRANSITION (not SUSPENDED) |
| `GET /api/activists` | `q, type, gender, trainingCompleted, accreditation, whatsappJoined, page=0, size=50 (max 100)` | `PageResponse<ActivistSummary>` sorted last, first, id | C | – |
| `GET /api/activists/{id}` | – | `ActivistDetail` | C | 404 (also if deleted) |
| `POST /api/activists` | `ActivistRequest` | 201 `ActivistDetail` | C | 400 VALIDATION_FAILED, 409 PHONE_TAKEN / EMAIL_TAKEN |
| `PUT /api/activists/{id}` | `ActivistRequest` | `ActivistDetail` | C | same + 404 |
| `DELETE /api/activists/{id}` | – | 204 (soft delete; removed from ACTIVE shifts) | C | 404 |
| `GET /api/actions?status=ACTIVE\|FINISHED` | – | `ActionSummary[]` (ACTIVE date asc, FINISHED date desc) | C | – |
| `POST /api/actions` | `ActionRequest` | 201 `ActionDetail` | C | 400 |
| `GET /api/actions/{id}` | – | `ActionDetail` | C | 404 |
| `PUT /api/actions/{id}` | `ActionRequest` (2 → 1 deletes shift 2 with its sign-ups and teams) | `ActionDetail` | C | 400, 404, 409 FIN |
| `DELETE /api/actions/{id}` | – | 204 | C | 404, 409 FIN |
| `POST /api/actions/{id}/finish` | – | `ActionDetail` | C | 404, 409 FIN |
| `POST /api/shifts/{shiftId}/signups` | `{activistIds: number[]}` (already signed-up ids ignored) | `ActionDetail` | C | 404, 404 ACTIVIST_NOT_FOUND, 409 FIN |
| `DELETE /api/shifts/{shiftId}/signups/{activistId}` | – (also leaves their team) | `ActionDetail` | C | 404, 409 FIN |
| `POST /api/shifts/{shiftId}/signups/import-preview` | `{text}` (≤ 20 000 chars) | `ImportPreview` (no writes) | C | 400, 404, 409 FIN |
| `POST /api/shifts/{shiftId}/teams/generate` | – | `ActionDetail` | C | 404, 409 FIN |
| `POST /api/shifts/{shiftId}/teams` | – (empty team, next number) | `ActionDetail` | C | 404, 409 FIN |
| `PUT /api/shifts/{shiftId}/assignments/{activistId}` | `{teamId: number \| null}` | `ActionDetail` | C | 400 NOT_SIGNED_UP / TEAM_NOT_IN_SHIFT, 409 FIN |
| `PATCH /api/teams/{teamId}` | `{materialGiven?, buildingTagGiven?}` | `ActionDetail` | C | 404, 409 FIN |
| `DELETE /api/teams/{teamId}` | – | `ActionDetail` | C | 404, 409 TEAM_NOT_EMPTY, 409 FIN |

## C5. Environment and deployment

- **Runtime env vars (exactly the ot-sg-deploy standard set):** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL`, `JWT_SECRET`. `GOOGLE_CLIENT_ID` is also baked into the frontend at build time (public, not a secret).
- **`.env.example`** (repo root):
  ```
  # docker compose expects the external network "nginx-proxy" (created by Nginx Proxy Manager, or: docker network create nginx-proxy)
  POSTGRES_DB=sg_vdv
  POSTGRES_USER=sg_vdv
  POSTGRES_PASSWORD=change-me
  GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
  APP_BOOTSTRAP_ADMIN_EMAIL=admin@example.com
  # at least 32 random bytes, e.g. `openssl rand -base64 48`
  JWT_SECRET=change-me-to-a-long-random-string-of-at-least-32-bytes
  # BUILD_NUMBER=
  # IMAGE_TAG=
  ```
- **Local development** (prereqs: JDK 21, Node 24, Docker Desktop):
  1. `cp .env.example .env` and fill it. Google OAuth client of type *Web*, authorized JavaScript origins `http://localhost:5173` and `http://localhost`.
  2. `docker compose -f docker-compose.dev.yml up -d`
  3. Backend: `cd ot-sg-vdv-be && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local`
  4. Frontend: `cd ot-sg-vdv-fe && npm run dev` → http://localhost:5173
- **Raspberry Pi (ot-sg-deploy):** slug `ot-sg-vdv`, Java package `tech.goksi.vdv`, domain placeholder `vdv.example.com`, public home page module on, Web Push off. `deploy.yml` builds linux/arm64 images on GitHub's native ARM runner (`ghcr.io/goksi/ot-sg-vdv-{backend,frontend}:<run>-<sha7>` + `:latest`) and deploys over SSH through the Cloudflare tunnel with `deploy.sh`. HTTPS terminates at the shared Nginx Proxy Manager (`/api/` → `ot-sg-vdv-backend:8080`, **no trailing slash**; rest → `ot-sg-vdv-frontend:80`; "Cache Assets" off). Google needs **no redirect URI**: add `https://<domain>` as an Authorized JavaScript origin and set the consent screen's App homepage to `https://<domain>/pocetna`.
- **User checklist before the first deploy:** copy the 6 `RPI_*`/`CF_*` secrets from OT-Prostori, create the 6 app secrets, create the NPM proxy host, add the Google JS origin, replace `vdv.example.com` with the real domain, merge `develop` → `main`.

## C6. Decisions Log

| # | Question | Answer |
|---|---|---|
| D1 | Google login flow: OT-SG standard (GIS ID token → backend app JWT) or Spring `oauth2Login` + session (client secret, redirect URI)? | **OT-SG standard.** No client secret, no redirect URI; Google needs only an authorized JS origin. |
| D2 | Where does the app token live? | **HttpOnly cookie** + Spring SPA CSRF token. |
| D3 | `pom.xml` has Spring Boot 4.2.0 / Java 17; spec said 4.1.2 / 21. | **Keep 4.2.0**; Java set to **21**. |
| D4 | Login lifetime? | **7 days**, fixed; suspension immediate via per-request DB check. |
| D5 | User-management extras beyond approve/promote/suspend? | **Reactivate suspended** and **reject pending** added; no demote. |
| D6 | Reject pending = ? | Set **SUSPENDED** (row kept; can be reactivated). |
| D7 | Bootstrap email already PENDING? | **Upgrade to ACTIVE ADMINISTRATOR** on login; never touches SUSPENDED/active users. |
| D8 | Public domain? | **Placeholder `vdv.example.com`**; replace before first deploy. App slug `ot-sg-vdv`. |
| D9 | Opt-in deploy modules? | **Public home page** (`/pocetna`); no Web Push. |
| D10 | Valid phones? | **Serbian + foreign**; default region RS; stored E.164. |
| D11 | Phone of a soft-deleted activist reused? | **Allowed**; unique among live rows (partial index). |
| D12 | Form field rules | Faculty/profession **optional**; action count **read-only**; gender and type **required**. |
| D13 | Email unique? | **Unique among live activists**, case-insensitive, when present. |
| D14 | Shift count editable while ACTIVE? | **Yes; 2→1 deletes shift 2's sign-ups and teams** after a confirm. |
| D15 | Can actions be deleted? | **ACTIVE only** (hard delete with cascade); FINISHED never. |
| D16 | Removal side effects | Unsign **removes from team**; soft delete **drops from ACTIVE actions** only; empty teams **stay** until deleted. |
| D17 | Paste parsing | **One token per line**: phone if no letters and ≥8 digits, else name; list markers stripped; blank lines ignored. |
| D18 | Name matching looseness | **Script- and diacritic-insensitive**, either order; single word matches first OR last name; 1 = matched, 2+ = ambiguous, 0 = not found. |
| D19 | Review screen | Ambiguous → **pick candidate or skip**; matched **untickable**; **already signed up flagged** and skipped; not found → **per-line quick create**, prefilled, joins matched on save. |
| D20 | Where matching runs | **Backend preview endpoint**; confirm posts activist IDs. |
| D21 | DnD vs tap-to-move | **Both everywhere**: tap-to-move on all devices, drag only with a mouse. |
| D22 | Team names | **"Тим N"** for one-shift actions, **"Смена N Тим N"** for two-shift actions; numbers stable per shift (not renumbered on delete), regeneration restarts at 1. |
| D23 | Participation granularity | **One record per (activist, shift)** with team number; **+1 count per participation record**, i.e. per shift in a team (double shift = +2). Changed 2026-11-25 from "+1 per action". |
| D24 | Activist list loading | **Server paging, 50/page**, "Load more". |
| D25 | Activist form UI | **Vaul drawer** per brand (no separate form route). |
| D26 | Logo/icon | **suss.png** for PWA icons/favicon; **red SSG logo** on the login screen. |
| D27 | App name | **"Од врата до врата" / "ВдВ"**. |
| D28 | Actions page | **Tabs Активне / Завршене**. |
| D29 | Install prompt | **Dismissible banner** + iOS hint. |
| D30 | Regenerate with ticked flags | **Reset, warned in the confirm dialog**. |
| D31 | Plan structure | **Separate backend and frontend plans** with the same eight phases, plus this shared contract. |
| D32 | CI pipelines for tests? | **Same as OT-Prostori**: `backend.yml` + `frontend.yml` on PRs into `develop`, copied verbatim from the ot-sg-deploy templates (identical to OT-Prostori's), part of Phase 1 (§C1a). |
| D33 | Login finds a user by email whose stored Google subject differs (account recreated)? | **Re-link**: overwrite the stored subject, keep role and status. |
| D34 | Google ID token without a `name` claim? | `display_name` = **email local part** (before `@`). |
| D35 | Frontend route paths | **Serbian Latin**: `/aktivisti`, `/aktivisti/:id`, `/akcije`, `/akcije/:id`, `/korisnici`. API paths stay English. |
| D36 | Activist list filters | **Drawer + desktop left panel** (plan 2026-11-24-activist-filters-drawer): type/gender Сви/…; each flag Свеједно/Да/Не (`=true\|false`); live apply; summary chips wrap. Supersedes the §F3 chip row. |
| D37 | Accreditation model | **One state** `accreditation`: NOT_ORDERED (default, „Није наручена") / ORDERED („Наручена") / MADE („Направљена") / GIVEN („Код активисте"); any transition allowed. V6 backfill: given→GIVEN, else made→MADE, else NOT_ORDERED. Form and filter use a dropdown; the filter takes one state (`accreditation=<STATE>`), Свеједно = none. Supersedes the two accreditation flags in D36 and §F3 (plan 2026-11-26-accreditation-state). |
| D-lang | Brand skill says Latin copy; spec says Cyrillic | **Cyrillic** (spec; the skill defers to the user's language). |
| D-algo | Planner defaults confirmed in the summary | Team generation per backend plan §B3.5 (random pairing within the mixing priorities, redrawn if it repeats the current teams; 1 person → team of 1; odd leftover joins the team it improves most). |
