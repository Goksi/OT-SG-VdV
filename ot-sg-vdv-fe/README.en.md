# OT-SG-VdV — frontend

[Српски](README.md) | **English**

**Contents**

1. [Overview](#1-overview)
2. [Technologies](#2-technologies)
3. [Running locally and scripts](#3-running-locally-and-scripts)
4. [Project structure](#4-project-structure)
5. [Routing and page protection](#5-routing-and-page-protection)
6. [Sign-in and session on the client](#6-sign-in-and-session-on-the-client)
7. [API layer](#7-api-layer)
8. [State and cache (TanStack Query)](#8-state-and-cache-tanstack-query)
9. [Features by module](#9-features-by-module)
10. [Texts and language](#10-texts-and-language)
11. [Design system and components](#11-design-system-and-components)
12. [PWA](#12-pwa)
13. [Application version](#13-application-version)
14. [Tests and lint](#14-tests-and-lint)
15. [Production build (Docker + nginx)](#15-production-build-docker--nginx)

---

## 1. Overview

The frontend is a phone-first single-page application (SPA) that can be installed as a PWA. It talks to the backend
exclusively through `/api/**` on the same domain, and the session is held in an HttpOnly cookie that the frontend
cannot see.

Main pages: **Активисти** (Activists), **Акције** (Actions: shifts, sign-ups, teams), **Акредитације**
(Accreditations: the shared ordering list), and for administrators also **Историја извоза** (Export history) and
**Корисници** (Users).

## 2. Technologies

| Area | Technology |
|---|---|
| Language | TypeScript ~7.0 |
| UI | React 19 |
| Build / dev server | Vite 8 (`@vitejs/plugin-react`) |
| Routing | React Router 8 (`createBrowserRouter`) |
| Server state | TanStack Query 5 |
| Styles | Tailwind CSS 4 (`@tailwindcss/vite`), `tw-animate-css` |
| Components | shadcn/ui (new-york style) on top of Radix UI (`radix-ui`), `vaul` (drawer), `sonner` (toast), `lucide-react` (icons) |
| Drag and drop | `@dnd-kit/core` |
| Phones | `libphonenumber-js` (display only) |
| PWA | `vite-plugin-pwa` (Workbox), `@vite-pwa/assets-generator` |
| Tests | Vitest 5, Testing Library, jsdom |
| Lint | `oxlint` |

## 3. Running locally and scripts

Requirements: Node.js 24 (same as in CI and in the Docker image) and the backend running on `http://localhost:8080`
(see [ot-sg-vdv-be/README.en.md](../ot-sg-vdv-be/README.en.md#4-running-locally)).

```powershell
npm ci
npm run dev
```

The app is at `http://localhost:5173`. The Vite dev server proxies `/api` to `http://localhost:8080`
(`server.proxy` in [vite.config.ts](vite.config.ts)), so cookies and CSRF work as in production (same origin).

**Google Client ID.** Vite takes it, in order, from:

1. the `VITE_GOOGLE_CLIENT_ID` environment variable (used by the Docker build);
2. `GOOGLE_CLIENT_ID` from `.env` in the **repository root** (the same file the backend reads).

Without it, the sign-in button is not shown and a message says that sign-in is unavailable. The Google OAuth client
must have `http://localhost:5173` among its allowed JavaScript origins.

| Script | Description |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | `tsc -b` (type check), then `vite build` into `dist/` |
| `npm run preview` | Local server for the built `dist/` |
| `npm run lint` | `oxlint` |
| `npm test` | Vitest, single run (`vitest run`) |
| `npm run test:watch` | Vitest in watch mode |

The PWA icons and favicon are generated from `public/suss.png` (settings in
[pwa-assets.config.ts](pwa-assets.config.ts)):

```powershell
npx pwa-assets-generator
```

The generated icons are committed to the repository, so this only needs to run when the logo changes.

## 4. Project structure

```
ot-sg-vdv-fe/
├── Dockerfile, nginx.conf        production image
├── index.html                    entry point; loads the Google Identity Services script
├── vite.config.ts                Vite, PWA manifest, proxy, Vitest, version
├── pwa-assets.config.ts          icon generation
├── public/                       icons, pocetna.html (public home page)
└── src/
    ├── main.tsx                  startup: install prompt, router, providers
    ├── index.css                 Tailwind + brand tokens
    ├── app/                      router, guards, AppShell, BottomNav, HeaderMenu, providers
    ├── features/                 one directory per feature
    │   ├── auth/                 sign-in, awaiting approval, useMe
    │   ├── activists/            list, filters, detail, form, export
    │   ├── actions/              list, detail, shifts, sign-ups, list import
    │   │   └── team-board/       team board, drag and drop, moving
    │   ├── accreditation-orders/ accreditation ordering list
    │   ├── exports/              export history (administrator)
    │   ├── users/                users (administrator)
    │   ├── about/                "About" dialog (versions)
    │   └── pwa/                  installation on phone and computer
    ├── components/
    │   ├── ui/                   shadcn/ui components
    │   └── patterns/             shared app patterns
    ├── i18n/strings.ts           all interface text
    ├── lib/                      api, formatting, query keys, version, utils
    ├── types/api.ts              TypeScript types of the API contract
    ├── assets/                   logos
    └── test/                     setup and renderWithProviders
```

Each directory in `features/` usually has `api.ts` (calls and TanStack Query hooks), pages and components, and tests
next to the file they test (`*.test.ts(x)`). Imports use the `@/` → `src/` alias.

## 5. Routing and page protection

The routes are in [src/app/router.tsx](src/app/router.tsx). Paths are in Serbian (Latin script):

| Path | Page | Access |
|---|---|---|
| `/login` | `LoginPage` | everyone |
| `/pending` | `PendingPage` | signed in, awaiting approval |
| `/` | redirects to `/aktivisti` | active |
| `/aktivisti`, `/aktivisti/:id` | activist list and detail | active |
| `/akcije`, `/akcije/:id` | action list and detail | active |
| `/akreditacije` | ordering list | active |
| `/eksporti` | export history | administrator |
| `/korisnici` | users | administrator |
| `*` | redirects to `/` | |

Protection ([src/app/guards.tsx](src/app/guards.tsx)):

- `SessionRoot` is the root of all routes. It registers the `401` handler (see 6.3) and, on a phone that hasn't
  installed the app, shows the installation screen instead of the page (see [12](#12-pwa)).
- `RequireActive` lets through only active users: signed-out users go to `/login`, and `PENDING` users to `/pending`.
  While the user is loading a skeleton is shown, and if loading fails, a message and a "Покушај поново" (Try again)
  button.
- `RequireAdmin` sends a coordinator back to `/aktivisti`. This only hides pages: permissions are checked by the
  backend.

List state (search, filters, tab, page) is kept in URL parameters (`useSearchParams`, with `replace`), so it can be
shared by link and survives a refresh:

| Page | Parameters |
|---|---|
| Activists | `q`, `type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined` |
| Actions | `status=FINISHED` (no parameter: active) |
| Users | `status` |
| Export history | `page` (from 1), `size` (20, 50, 100) |

[`AppShell`](src/app/AppShell.tsx) is the frame of the signed-in part: a red header with the logo, a menu (⋮ → "О
апликацији" / About) and sign-out; navigation ([`BottomNav`](src/app/BottomNav.tsx)) is a bottom bar on a phone, and
a left sidebar from the `md` width up. An administrator also sees the number of users awaiting approval in the
navigation.

## 6. Sign-in and session on the client

### 6.1 Google sign-in

1. `index.html` loads `https://accounts.google.com/gsi/client` asynchronously.
2. [`renderGoogleButton`](src/features/auth/google.ts) waits for the script (checking every 100 ms, at most 10 s),
   calls `google.accounts.id.initialize` (`ux_mode: 'popup'`) and renders the button in Serbian. If there is no Client
   ID or the script doesn't load, `onUnavailable` is called.
3. The callback sends the `credential` to `POST /api/auth/google` (`useLogin`). After success, all data of the
   previous user is cleared from the cache, and `me` is set to the response.

The types for Google Identity Services are in [gis.d.ts](src/features/auth/gis.d.ts).

### 6.2 `useMe`

[`useMe`](src/features/auth/useMe.ts) is the source of truth about the user: `GET /api/auth/me`, where `401` means
`null` (not signed in), not an error. `useIsAdmin()` returns `true` only for `ACTIVE` + `ADMINISTRATOR`.

`PendingPage` checks the state every 30 s and moves to `/aktivisti` by itself once an administrator approves the
account.

### 6.3 Sign-out and expired session

- `useLogout` calls `POST /api/auth/logout` and clears the user locally only after success. If sign-out fails, the
  user stays signed in and sees a message, because otherwise the session would still be alive on the server.
- **Every** `401` from any call (expired session, suspension) invokes the handler registered by `SessionRoot`:
  `signOutLocally` sets `me = null`, so the guards send the user to `/login`. The error code (e.g.
  `ACCOUNT_SUSPENDED`) is kept in the cache as `authNotice` and shown once on the sign-in page.

## 7. API layer

All HTTP communication goes through [src/lib/api.ts](src/lib/api.ts):

```ts
api.get<T>(path, params?)   api.post<T>(path, body?)   api.put<T>(path, body?)
api.patch<T>(path, body?)   api.del<T>(path)           api.download(path, params?)
```

- `fetch` with `credentials: 'same-origin'`; the browser sends the `vdv_session` cookie.
- **CSRF**: for every request except `GET`, the `XSRF-TOKEN` cookie is read and sent as the `X-XSRF-TOKEN` header.
- Parameters whose value is `undefined`, `null` or `''` are not sent.
- `204` and an empty body return `undefined`.
- Every non-`2xx` response becomes `ApiError { status, code, fieldErrors }`. `code` comes from the backend's
  `problem+json` response, or is `UNKNOWN` if the body isn't JSON (e.g. a proxy error page).
- `errorMessage(e)` returns the Cyrillic text for the `code` from `strings.errors` (unknown codes and network errors
  give a generic message), and `fieldErrorMessage(code)` returns the text for a field error from
  `strings.fieldErrors`.
- `download` fetches a file (the xlsx export) and reads its name from `Content-Disposition` (`filename*=UTF-8''…`
  takes precedence). `saveBlob` offers it to the browser and releases the URL only after 30 s, because Safari on iOS
  aborts the save if that happens immediately.

The TypeScript types of all requests and responses are in [src/types/api.ts](src/types/api.ts) and must follow the
backend DTOs. Each module has its own object with calls (`activistsApi`, `actionsApi`, `accreditationOrdersApi`,
`usersApi`, `exportsApi`, `versionApi`, `authApi`).

## 8. State and cache (TanStack Query)

Server state lives only in the TanStack Query cache; there is no global store. Default settings
([providers.tsx](src/app/providers.tsx)):

- `staleTime: 30 s`;
- retry: client errors (`4xx`) are not retried, and network errors and `5xx` are retried twice more.

The keys are in one place, [src/lib/query-keys.ts](src/lib/query-keys.ts):

| Key | Data |
|---|---|
| `['me']` | signed-in user (`staleTime` 5 min) |
| `['authNotice']` | error code of the last forced sign-out |
| `['version']` | backend version |
| `['users', status]` | users |
| `['activists', filter]` | activist list (infinite query, 50 at a time) |
| `['activist', id]` | activist detail |
| `['actions', status]` | action list |
| `['action', id]` | action detail |
| `['accreditationDraft']` | ordering list |
| `['exports', page, size]` | export history |

Refresh rules:

- **Actions, shifts, sign-ups and teams**: the backend returns the whole `ActionDetail` for every mutation. The shared
  [`useActionMutation`](src/features/actions/api.ts) writes it into `['action', id]` and refreshes the action lists.
  Because the responses to two quick moves can arrive in reverse order, every mutation remembers its start sequence
  number, and a response never overwrites the response of a mutation that started later. If the backend returns
  `ACTION_FINISHED` (someone else finished the action), the action is reloaded and the page switches to read-only mode.
- **Activists**: a saved activist is written into `['activist', id]`, and the activist lists and actions are refreshed
  (the name is visible in sign-ups). Editing and deleting also refresh the ordering list.
- **Ordering** marks activists as `ORDERED`, so it refreshes activists and actions (the accreditation triangles on the
  team board).
- **Export** refreshes the export history even when it fails, because the backend records every attempt.
- The activist list and export history use `keepPreviousData`, so an empty skeleton isn't shown when the search or
  page changes.
- The ordering list is reloaded when you return to the browser tab (if the data is older than 30 s), so that other
  coordinators' changes are visible. It is always reloaded before ordering.

## 9. Features by module

### 9.1 Activists (`features/activists`)

- **List** ([ActivistsPage](src/features/activists/ActivistsPage.tsx)): search with a 300 ms debounce, filters (on a
  phone in the drawer [ActivistFilterSheet](src/features/activists/ActivistFilterSheet.tsx), on a computer
  [ActivistFilterControls](src/features/activists/ActivistFilterControls.tsx)), active filters as chips and a
  "Поништи" (Reset) button. On a phone the list is cards, on a computer a table. The "Учитај још" (Load more) button
  loads the next page as long as the backend returns `hasNext`.
  The URL parameter logic is in [filter.ts](src/features/activists/filter.ts).
- **Form** ([ActivistForm](src/features/activists/ActivistForm.tsx) in
  [ActivistFormSheet](src/features/activists/ActivistFormSheet.tsx)): client-side check of required fields (first
  name, last name, phone, type, gender); field errors from the backend (`fieldErrors`) are shown next to the field, and
  other errors at the bottom of the form. It can also be opened with pre-filled data (from a list import).
- **Detail** ([ActivistDetailPage](src/features/activists/ActivistDetailPage.tsx)): details, participation history,
  editing and deletion with confirmation.
- **Export** ([ExportActivistsDialog](src/features/activists/ExportActivistsDialog.tsx)): the "only activists with
  actions" choice and the xlsx download.
- Accreditation states: [accreditation.ts](src/features/activists/accreditation.ts).

### 9.2 Actions (`features/actions`)

- **List** ([ActionsPage](src/features/actions/ActionsPage.tsx)): active and finished, new action.
- **Form** ([ActionFormSheet](src/features/actions/ActionFormSheet.tsx)): name, date, location, number of shifts.
  Going from 2 shifts down to 1 asks for confirmation, because shift 2 is deleted.
- **Detail** ([ActionDetailPage](src/features/actions/ActionDetailPage.tsx)): edit, delete, finish (with
  confirmation), "Копирај тимове" (Copy teams) and the shift tabs. A finished action is read-only.
- **Shift** ([ShiftPanel](src/features/actions/ShiftPanel.tsx)): signed-up activists (removed with ✕), "Додај из
  листе" (Add from list, [SignupPickerSheet](src/features/actions/SignupPickerSheet.tsx)), "Налепи листу" (Paste
  list), making and remaking teams, a new empty team.
- **Pasted list import**: [PasteImportSheet](src/features/actions/PasteImportSheet.tsx) sends the text to
  `import-preview`, and [ImportReview](src/features/actions/ImportReview.tsx) shows the groups "Пронађени" (Found),
  "Нејасни" (Unclear) and "Нису пронађени" (Not found). People who weren't found can be created right away (the
  activist form with the name or phone filled in), after which they move to the found group. Nothing is written until
  "Додај изабране (N)" (Add selected (N)).
- **Copying teams** ([copy-teams.ts](src/features/actions/copy-teams.ts)): text for Telegram, without empty teams,
  with a shift heading when the action has two shifts.
- **Team name** ([team-label.ts](src/features/actions/team-label.ts)): "Тим 2" (Team 2) or "Смена 1 · Тим 2"
  (Shift 1 · Team 2).

### 9.3 Team board (`features/actions/team-board`)

- [TeamBoard](src/features/actions/team-board/TeamBoard.tsx) shows the team cards
  ([TeamCard](src/features/actions/team-board/TeamCard.tsx)) and the "Нераспоређени" (Unassigned) column. A member
  ([MemberChip](src/features/actions/team-board/MemberChip.tsx)) carries the С/Г (student/citizen) and М/Ж
  (male/female) markers.
- **Moving on a phone**: tapping a member opens [MoveSheet](src/features/actions/team-board/MoveSheet.tsx) with the
  list of teams.
- **Moving on a computer**: drag and drop ([useBoardDnd](src/features/actions/team-board/useBoardDnd.ts)) with the
  mouse (after 6 px) or the keyboard (`Space` starts and ends, `Escape` cancels; `Enter` still opens the list). Touch
  never starts a drag. Screen readers get announcements in Serbian.
- **Accreditations** ([accreditation-warning.tsx](src/features/actions/team-board/accreditation-warning.tsx)): on an
  active action a red triangle means `NOT_ORDERED`, and a yellow one `MADE`. On a phone the meaning is written above
  the teams. From the move list:
  - "Акредитација дата активисти" (Accreditation given to the activist, `useMarkAccreditationGiven`): reloads the
    activist and, only if they are still `MADE`, sends a `PUT` with `GIVEN`; otherwise it reports that the state has
    changed and refreshes the board;
  - "Додај акредитацију за наручивање" (Add accreditation for ordering) adds the activist to the shared list (or shows
    "Већ на списку" / Already on the list).
- The "Материјал дат" (Material given) and "Привезак дат" (Keychain given) ticks are a `PATCH` on the team; an empty
  team can be deleted.

### 9.4 Accreditations (`features/accreditation-orders`)

[AccreditationOrdersPage](src/features/accreditation-orders/AccreditationOrdersPage.tsx):

- The shared list, adding ([AddToOrderSheet](src/features/accreditation-orders/AddToOrderSheet.tsx), which offers
  only activists in the `NOT_ORDERED` state) and removing.
- **"Наручи"** (Order):
  1. reloads the list; an empty list or activists without a faculty/occupation stop the order (a message with the
     names);
  2. copies the text ([order-text.ts](src/features/accreditation-orders/order-text.ts): first name only,
     faculty/occupation, type, between `=================` lines);
  3. shows "Списак је копиран" (List copied) and waits for the user to send the list;
  4. "Послато" (Sent) sends **exactly the copied** `id`s to `POST /api/accreditation-orders`.
- Copying: where `ClipboardItem` exists, the clipboard write starts synchronously within the click (WebKit only allows
  writing during a user action), and the text arrives as a promise after the reload. If the write fails, a "Копирај
  списак" (Copy list) dialog opens with the text and a copy button.

### 9.5 Administration

- **Users** ([UsersPage](src/features/users/UsersPage.tsx)): filter by state; the buttons depend on the state
  (`PENDING`: approve/reject; `SUSPENDED`: reactivate; active coordinator: promote/suspend, suspension with
  confirmation). Administrators and your own row have no actions.
- **Export history** ([ExportHistoryPage](src/features/exports/ExportHistoryPage.tsx)): paging through the URL; a page
  past the last one is redirected to the last one automatically.

### 9.6 Other

- **About** ([AboutDialog](src/features/about/AboutDialog.tsx)): frontend and backend version (`GET /api/version` is
  called only when the dialog opens).
- **Formatting** ([src/lib/format.ts](src/lib/format.ts)):
  - `formatDate`: "23. новембар 2026."; a `yyyy-MM-dd` value is a calendar day and shows the same in every time zone;
  - `formatDateTime`: date and time in `Europe/Belgrade`, regardless of the device's time zone;
  - `formatPhone`: Serbian numbers as "064 123 4567", foreign ones in international format ("+387 61 123 456").

## 10. Texts and language

- **All** interface text is in [src/i18n/strings.ts](src/i18n/strings.ts), grouped by page (`common`, `app`, `nav`,
  `about`, `pwa`, `auth`, `exports`, `users`, `activists`, `actions`, `accreditationOrders`, `errors`,
  `fieldErrors`). Components contain no text directly.
- Texts that depend on a number or a name are functions (e.g. `strings.actions.team(n)`).
- `strings.errors` maps every backend `ErrorCode` to a message; a new code on the backend needs a new key here
  (otherwise a generic message is shown).
- The test [i18n-labels.test.tsx](src/components/ui/i18n-labels.test.tsx) checks that the built-in labels of shadcn
  components (e.g. "Затвори" / Close in the dialog and in the toast) haven't been left in English.
- `index.html` and the manifest are `lang="sr-Cyrl"`; dates are formatted with `sr-Cyrl-RS`.

## 11. Design system and components

- **Brand tokens** in [src/index.css](src/index.css) (same as in OT-Prostori): red `#B40000` (primary), cream
  `#F4E9E2` (background), brown `#8A6A5B` (secondary), dark `#2E2E2E` (text). Other colours are derived with
  `color-mix`.
- **`components/ui/`**: shadcn/ui components (Button, Dialog, Drawer, Select, Tabs, Tooltip, ...). They change rarely,
  and only when customisation is needed.
- **`components/patterns/`**: this app's patterns:
  - `FormSheet` / `FormFooter`: a form in a bottom drawer (`vaul`) with the server error and a "Сачувај" (Save)
    button;
  - `ConfirmDialog`: yes/no confirmation; the button is disabled while the request is in flight (a double tap sends
    one request);
  - `ListState`: loading, error and empty list (when a refresh fails, the old data stays with a warning);
  - `LabelledSelect`, `SegmentedChoice`: a choice with a visible label;
  - `filterChip` / `toggleChip` (red and brown chips), `tapLink`.
- **Phone first**: touch targets are at least 44 px (`min-h-11`), `env(safe-area-inset-*)` is respected, and the
  layout widens from `md` (side navigation, tables instead of cards, wider pages).
- **Accessibility**: `aria-label` on icon buttons, `role="alert"` for errors, `aria-busy` while loading, announcements
  for drag and drop.

## 12. PWA

Configured in [vite.config.ts](vite.config.ts) through `vite-plugin-pwa`:

- Manifest: "Од врата до врата Стари град" / "ВдВ Стари град", `display: standalone`, brand colours, icons 64, 192,
  512 and maskable 512.
- The service worker (`registerType: 'autoUpdate'`) caches **only the app shell** (JS, CSS, HTML, images). API
  responses are not cached. Navigation falls back to `/index.html`, except `/api/` and `/pocetna`.
- `pocetna.html` and `suss.png` are not cached: `/pocetna` is the public home page (needed for the Google OAuth
  consent screen) and always comes from the server.

Installation ([features/pwa](src/features/pwa)):

- `beforeinstallprompt` is captured right at startup (`startInstallPromptCapture` in `main.tsx`), because Chromium
  sends it only once, and the sign-in page isn't inside `AppShell`.
- **Phone** (app not installed): a full screen with instructions
  ([PhoneInstallScreen](src/features/pwa/PhoneInstallScreen.tsx)). Variants: Android with the system dialog, Android
  manual, iPhone Safari, iPhone Chrome. "Настави у претраживачу" (Continue in browser) hides it for the rest of the
  session (`sessionStorage` key `vdv.installScreenDismissed`).
- **Computer / tablet**: a small banner ([InstallBanner](src/features/pwa/InstallBanner.tsx)); dismissing it is
  remembered (`localStorage` key `vdv.installDismissed`).
- Device detection is in [device.ts](src/features/pwa/device.ts) (iPads and Android tablets are not phones).

## 13. Application version

The version is `BUILD_NUMBER` from CI (the same as the backend version), or `develop` if it isn't set
([app-version.ts](src/lib/app-version.ts)). At build time:

- it is written into `import.meta.env.VITE_APP_VERSION` (shown in the "О апликацији" / About dialog);
- `<meta name="app-version" content="…">` is added to `index.html`, so the version of the deployed app is also visible
  in the page source.

## 14. Tests and lint

```powershell
npm test
npm run lint
npm run build
```

CI runs all three steps on every pull request to `develop` (see [docs/en/workflows.md](../docs/en/workflows.md)).

- Vitest in the `jsdom` environment, with the global API (`describe`, `it`, `expect`).
- `vite.config.ts` sets `TZ=Europe/Belgrade`, so date tests don't depend on the machine.
- [src/test/setup.ts](src/test/setup.ts): `jest-dom` matchers, cleanup after each test and stand-ins for APIs missing
  from jsdom (`matchMedia`, `ResizeObserver`, `scrollIntoView`, pointer capture) that Radix and `vaul` use.
- [src/test/render.tsx](src/test/render.tsx): `renderWithProviders(ui, { route, path, me })` mounts the component in a
  memory router with a new `QueryClient` (no retries, infinite `staleTime`), with an optional pre-set user
  (`me: null` is signed out).
- The network is mocked in tests: API modules through `vi.mock(...)`, and in the `lib/api` tests `fetch` itself.

Tests sit next to the code (`*.test.ts` / `*.test.tsx`, 42 files) and cover: `lib/api` (CSRF, errors, downloads),
formatting, guards and navigation, sign-in, all pages, team boards and accreditation warnings, list import, the text
for copying teams and for ordering, filters and the PWA logic.

`oxlint` ([.oxlintrc.json](.oxlintrc.json)) uses the `react`, `typescript` and `oxc` plugins, with an error for
`react/rules-of-hooks`. `tsc -b` in `build` does strict type checking (`noUnusedLocals`, `noUnusedParameters`,
`erasableSyntaxOnly`, ...).

## 15. Production build (Docker + nginx)

[Dockerfile](Dockerfile):

1. `build` stage (`node:24-alpine`): `npm ci`, then `npm run build`. `VITE_GOOGLE_CLIENT_ID` and `BUILD_NUMBER` are
   build arguments (baked into the bundle); `BUILD_NUMBER` comes after `npm ci`, so a new version doesn't invalidate
   the dependency cache.
2. Runtime stage (`nginx:1.28-alpine`): `dist/` into `/usr/share/nginx/html` and [nginx.conf](nginx.conf), port `80`.

`nginx.conf` serves only static files (`/api` is routed to the backend by Nginx Proxy Manager):

| Path | Behaviour |
|---|---|
| `/healthz` | `200 ok` (Docker healthcheck) |
| `/api/…`, `/actuator/…` | `404`: a misrouted API call should fail, not get `index.html` |
| `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest` | `Cache-Control: no-cache` (a new version arrives immediately) |
| `/assets/…` | `max-age=31536000, immutable` (names contain a hash) |
| `/pocetna`, `/pocetna.html` | always `pocetna.html`, never the SPA |
| everything else | `try_files` → `index.html` (SPA routing) |

`gzip` is also enabled for JS, CSS, JSON, the manifest and SVG, and `server_tokens` is off.
