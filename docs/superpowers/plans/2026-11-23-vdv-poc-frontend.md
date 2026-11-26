# VdV PoC — Frontend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The mobile-first, installable React SPA for VdV: Google login with approval, activists, actions with shifts and sign-ups (incl. WhatsApp paste import), a team board with tap-to-move and drag and drop, and an admin Users page. All UI is in Serbian Cyrillic and follows ot-sg-brand.

**Architecture:** React 19 + Vite 8 SPA in `ot-sg-vdv-fe/`, organized by feature folder. Data comes only from the REST API in the contract, through one fetch wrapper and TanStack Query; routing uses React Router 8 data mode. Components are the ot-sg-brand shadcn copies; every string comes from `src/i18n/strings.ts`. `vite-plugin-pwa` precaches the app shell only. Served by the scaffold's nginx container.

**Tech Stack:** React 19, TypeScript 7, Vite 8, Tailwind CSS 4, Radix UI, shadcn new-york components (`class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react`, `sonner`, `vaul`), React Router 8, TanStack Query 5, `@dnd-kit/core` 6, `vite-plugin-pwa` 2, Vitest 5 + React Testing Library 16.

**Spec:** `docs/superpowers/specs/2026-11-23-vdv-poc-spec.md`
**Contract (read first):** `docs/superpowers/plans/2026-11-23-vdv-poc-contract.md` — phase map (§C0), API conventions and error codes (§C2), login/authorization behaviour (§C3), every endpoint and DTO (§C4), env and deployment (§C5), decisions (§C6). This plan does not repeat them.

## Global Constraints

- React 19, TypeScript 7 (`typescript@~7.0.2`), Vite 8, Tailwind 4 via `@tailwindcss/vite`, Node **24**.
- React Router **8**, data mode: `createBrowserRouter` from `react-router`, `RouterProvider` from `react-router/dom`. No `react-router-dom`.
- **Every user-facing string is Serbian Cyrillic** and lives only in `src/i18n/strings.ts`, including the error-code → message map. `<html lang="sr-Cyrl">`. Dates via `Intl.DateTimeFormat('sr-Cyrl-RS', …)`.
- ot-sg-brand: cream page, white cards, red `#B40000` primary, brown secondary, ink text, `min-h-11` tap targets, usable at 375 px without horizontal scroll, light-only, forms in vaul drawers, one red primary action per view. Copy is Cyrillic, not the skill's Latin default (D-lang).
- The frontend only hides what a role can't use; the backend enforces it.
- No offline data or API caching; the service worker caches the app shell only.
- Commands run in `ot-sg-vdv-fe/` unless stated. Commit after each task with a Conventional Commit message ending with the repo's attribution trailer.

## Review Focus

1. **Suspended while a tab is open** — the next API call returns 401 `ACCOUNT_SUSPENDED`; the app must drop to the login screen with "Ваш налог је суспендован.", not show a broken page. Pinned in FE-3.
2. **Double-tap on "Заврши акцију"** — the confirm button is disabled while the request runs, and a 409 `ACTION_FINISHED` from a second tab is shown as a toast and the page refreshes to the read-only view. Pinned in FE-9.
3. **Soft-deleted activist in a finished action** — still shown on the team board and history, marked "(обрисан)". Pinned in FE-11.
4. **Quick-created activist whose phone already exists** (someone created it in parallel) — the form shows the `PHONE_TAKEN` message instead of closing; the review keeps its state. Pinned in FE-10.
5. **Private mode / blocked storage** — the install banner must not crash when `localStorage` throws. Pinned in FE-12.

---

## F1. Folders (`ot-sg-vdv-fe/src/`)

```
app/                router.tsx, providers.tsx (QueryClient, Toaster), AppShell.tsx, BottomNav.tsx, guards.tsx
lib/                api.ts, query-keys.ts, format.ts, utils.ts (cn), app-version.ts (scaffold)
types/              api.ts (TypeScript mirrors of §C4.1)
i18n/               strings.ts
components/ui/      ot-sg-brand copies + checkbox.tsx, radio-group.tsx
components/patterns/ form-sheet.tsx, list-state.tsx (from ot-sg-brand), confirm-dialog.tsx, chips.ts
features/auth/      api.ts, useMe.ts, google.ts, google.d.ts, LoginPage.tsx, PendingPage.tsx
features/users/     api.ts, UsersPage.tsx
features/activists/ api.ts, ActivistsPage.tsx, ActivistFilters.tsx, ActivistForm.tsx, ActivistFormSheet.tsx, ActivistDetailPage.tsx
features/actions/   api.ts, ActionsPage.tsx, ActionFormSheet.tsx, ActionDetailPage.tsx, ShiftPanel.tsx, SignupPickerSheet.tsx,
                    PasteImportSheet.tsx, ImportReview.tsx, team-label.ts
features/actions/team-board/  TeamBoard.tsx, TeamCard.tsx, MemberChip.tsx, MoveSheet.tsx, useBoardDnd.ts
features/pwa/       useInstallPrompt.ts, InstallBanner.tsx
test/               setup.ts, render.tsx, fixtures.ts
```

Query keys (`lib/query-keys.ts`): `['me']`, `['users', status]`, `['activists', filter]`, `['activist', id]`, `['actions', status]`, `['action', id]`. Action/shift/team mutations write the returned `ActionDetail` into `['action', id]` and invalidate `['actions']`.

## F2. Drag-and-drop library: `@dnd-kit/core` 6.3.x

- **Works with React 19:** stable 6.x API, peer `react >=16.8`.
- **Fits the board:** hook-based `useDraggable`/`useDroppable` map directly onto team cards.
- **Touch stays native:** only `MouseSensor` + `KeyboardSensor` are registered, so a touch never starts a drag. Phones keep native scrolling and use tap-to-move instead.
- **Accessible:** screen-reader announcements can be localized to Cyrillic.

Rejected:
- `@dnd-kit/react`: still 0.x, API changing.
- `@atlaskit/pragmatic-drag-and-drop`: native HTML5 DnD, no keyboard support out of the box, more imperative wiring.
- `react-beautiful-dnd` / `@hello-pangea/dnd`: list-oriented; rbd is archived and doesn't support React 19.

## F3. UI/UX plan (ot-sg-brand; all copy from `strings.ts`)

**Shell:** red sticky header (white SSG logo 32 px, title "Од врата до врата", logout icon button `aria-label` "Одјави се"); content `px-4 mx-auto max-w-3xl` (`max-w-5xl` on action detail); white bottom nav with **Активисти** (`Users`), **Акције** (`CalendarDays`), **Корисници** (`ShieldCheck`, admins only, red badge = pending users). On `md+` the same items render as a left sidebar (white, `border-r`, active `text-primary font-semibold bg-accent`). Loading/error/empty states use `ListState`.

| Page | Mobile-first layout |
|---|---|
| **Login** `/login` | Cream, centered `max-w-sm`: red SSG logo 96 px, "Од врата до врата", muted "Општински тим Стари град", full-width GIS button (`renderButton`, `locale: 'sr'`). After `ACCOUNT_SUSPENDED`: red-bordered white box "Ваш налог је суспендован." |
| **Pending** `/pending` | Same layout; amber outline badge "Чека одобрење", "Ваш налог чека одобрење администратора.", outline "Провери поново" (refetch `me`), ghost "Одјави се". Polls `me` every 30 s; ACTIVE → `/aktivisti`. |
| **Activists list** `/aktivisti` | Title "Активисти"; search (300 ms debounce, placeholder "Претрага по имену, презимену или телефону"); Filters per D36 (drawer on mobile, left panel on lg+), in URL search params. Cards: name, phone (`tel:` link), flag badges, "Акција: N". "Учитај још" while `hasNext`. Red FAB "+" (`aria-label` "Додај активисту"). `md+`: table in a Card. Empty: "Нема активиста за изабране филтере." |
| **Activist form** (drawer) | `FormSheet` "Нови активиста" / "Измена активисте": Име*, Презиме*, Телефон* (`inputMode="tel"`), Имејл, Тип* (toggle chips "Студент"/"Грађанин"), Пол* ("Мушко"/"Женско"), the faculty/profession field labeled **"Факултет"** (STUDENT) or **"Занимање"** (CITIZEN), hidden until a type is chosen, an "Акредитација" dropdown (Није наручена / Наручена / Направљена / Код активисте, default Није наручена) and two `Switch` rows ("Прошао обуку", "Придружен WA заједници") — D37. Edit shows read-only "Број акција: N". Field errors under fields; server error box; red "Сачувај"; toast "Сачувано". |
| **Activist detail** `/aktivisti/:id` | Card with every field (faculty/profession label by type); outline "Измени" (drawer); destructive outline "Обриши" → dialog "Обрисати активисту?" → toast "Активиста је обрисан", back to list. Card "Учешће на акцијама": finished actions (name link, date, lines like "Смена 1 · Тим 2"); empty: "Још није учествовао ни на једној акцији." |
| **Actions list** `/akcije` | Title "Акције"; brown toggle chips "Активне" / "Завршене" (`?status=`); cards: name, date, location, "Пријављених: N", "Смене: 2". FAB "+" ("Нова акција") → `ActionFormSheet` (Назив*, Датум* `type="date"`, Локација*, Број смена: chips "1"/"2"). |
| **Action detail** `/akcije/:id` | Header card: name, date, location, badge "Активна" (filled primary) / "Завршена" (outline). ACTIVE: ghost "Измени", destructive ghost "Обриши", single red primary "Заврши акцију" → confirm "Након завршетка акција се више не може мењати. Сваки активиста добија +1 акцију за сваку смену у којој је у тиму." Shift tabs "Смена 1"/"Смена 2" (hidden with one shift). Per shift: "Пријављени (N)" chips with remove (×), buttons "Додај из листе" (picker: search + checkboxes, "Додај изабране (N)") and "Налепи листу". "Тимови": outline "Направи тимове" / "Поново направи тимове" (when teams exist, confirm "Постојећи тимови и ознаке материјала/привеска биће обрисани."), ghost "+ Нови тим", the team board. FINISHED: read-only, no buttons, banner "Акција је завршена <date>." |
| **Team board** | Column "Нераспоређени" first, then team cards ("Тим N" or "Смена S Тим N") with member chips (name + small "С"/"Г" and "М"/"Ж") and checkboxes "Материјал дат", "Привезак дат". An empty team shows "Празан тим" and a trash button "Обриши тим". Tap a chip → `MoveSheet` (vaul) titled with the name, listing every other team + "Нераспоређени". With a mouse, chips drag onto team cards or the unassigned column. Mobile: one column; `md+`: `grid-cols-2 lg:grid-cols-3`. |
| **Paste import** (drawer) | Step 1: `Textarea` "Налепите листу из WhatsApp-а (један број или име по реду)", red "Провери". Step 2 `ImportReview`: "Пронађени (N)" (checkbox per row, ticked; already signed up → disabled, muted "већ пријављен"), "Нејасни (N)" (radio group of candidates + "Прескочи", default Прескочи), "Нису пронађени (N)" (outline "Направи" → activist form prefilled; on save the activist joins Пронађени, ticked). Footer red "Додај изабране (N)". |
| **Users** `/korisnici` (admin) | Title "Корисници"; chips "Сви / На чекању / Активни / Суспендовани". Card: name, email, role badge ("Координатор"/"Администратор"), status badge (amber "Чека одобрење" / none / destructive outline "Суспендован"). PENDING → "Одобри" (red) + "Одбиј" (destructive outline); ACTIVE COORDINATOR → "Унапреди у администратора" (outline) + "Суспендуј" (destructive outline, confirm); SUSPENDED → "Врати приступ" (outline). Admin rows have no suspend; the signed-in admin's own row has no buttons. |

## F4. PWA

- `VitePWA({ registerType: 'autoUpdate', injectRegister: 'auto', manifest, workbox: { globPatterns: ['**/*.{js,css,html,png,svg,ico,webmanifest}'], navigateFallback: '/index.html', navigateFallbackDenylist: [/^\/api\//, /^\/pocetna/], runtimeCaching: [] } })`.
- Manifest: `name: 'Од врата до врата'`, `short_name: 'ВдВ'`, `description: 'Управљање активистима и акцијама кампање од врата до врата'`, `lang: 'sr-Cyrl'`, `start_url: '/'`, `scope: '/'`, `display: 'standalone'`, `theme_color: '#B40000'`, `background_color: '#F4E9E2'`, icons 64/192/512 + maskable 512.
- Icons from `public/suss.png` via `@vite-pwa/assets-generator` (`pwa-assets.config.ts`, `minimal2023Preset`, padded on `#F4E9E2` because the source is 427×529) → `favicon.ico`, `pwa-64x64.png`, `pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`, `apple-touch-icon-180x180.png`, committed in `public/`.
- Install prompt: `useInstallPrompt()` captures `beforeinstallprompt`. `InstallBanner` (white card above the bottom nav): "Инсталирајте апликацију за бржи приступ.", red "Инсталирај", ghost "Не сада". iOS Safari: "Додирните Подели, па „Додај на почетни екран“." Hidden in `display-mode: standalone`. Dismissal stored in `localStorage['vdv.installDismissed']`, wrapped in try/catch.
- `public/pocetna.html`: static Cyrillic page (name, one-paragraph purpose, "Општински тим Стари град", link to `/`), served by the ot-sg-deploy public-home-page nginx block.

## F5. Local frontend setup

- Backend running per §C5. `npm run dev` → http://localhost:5173; Vite proxies `/api`; `GOOGLE_CLIENT_ID` comes from the root `.env` through `vite.config.ts`.
- Checks (same as `frontend.yml` CI): `npm run lint`, `npm test`, `npm run build`.

---

# Implementation phases

Automated tests mock the API (`vi.mock` of the feature `api.ts` modules, or a stubbed `fetch` for `lib/api.ts`), so a phase can be built against the contract alone. Each phase's **manual check** needs the matching backend phase (§C0).

## Phase 1 — Foundation

**Exit criteria:** brand tokens and components in place with Cyrillic copy; "Frontend CI / Lint, test & build" green on the PR into `develop` (§C1a); API client turns problem JSON into typed errors with Cyrillic messages.

### FE-1: Tooling, brand tokens, test harness and frontend CI pipeline

**Files:**
- Modify: `package.json`, `vite.config.ts`, `index.html`, `tsconfig.app.json` (`"paths": {"@/*": ["./src/*"]}`, `"types": ["vite/client", "vitest/globals", "@testing-library/jest-dom"]`), `src/main.tsx`, `src/index.css` (← ot-sg-brand `tokens.tailwind.css`, schedule-x block removed)
- Delete: `src/App.tsx`, `src/App.css`
- Move: `src/assets/ssg-bela-no-bg.png` → `src/assets/ssg-logo-white.png`, `ssg-crvena-no-bg.png` → `ssg-logo-red.png` (identical to the brand assets)
- Create: `src/vite-env.d.ts`, `src/lib/utils.ts`, `src/components/ui/*` (from ot-sg-brand: avatar, badge, button, card, dialog, drawer, dropdown-menu, input, label, select, separator, skeleton, sonner, switch, tabs, textarea) + `checkbox.tsx`, `radio-group.tsx` (shadcn new-york, token classes), `src/components/patterns/{form-sheet,list-state}.tsx`, `src/i18n/strings.ts`, `src/test/{setup.ts,render.tsx}`, `src/components/patterns/form-sheet.test.tsx`

**Interfaces:**
- Produces: `strings` (`as const`) from `@/i18n/strings`; `renderWithProviders(ui, { route?, me? })` from `@/test/render`, returning the RTL result plus `queryClient`; `cn()`.

- [ ] **Step 1:** From the repo root run the ot-sg-deploy scaffold command from BE-1 Step 1 (it leaves existing files alone). This makes sure `Dockerfile`, `nginx.conf` and `src/lib/app-version.ts` exist.
- [ ] **Step 2:** Install. Deps: `react-router@^8.5 @tanstack/react-query@^5 radix-ui class-variance-authority clsx tailwind-merge lucide-react sonner vaul @dnd-kit/core@^6.3 @dnd-kit/utilities`. Dev: `tailwindcss @tailwindcss/vite tw-animate-css vitest@^5 jsdom @testing-library/react @testing-library/dom @testing-library/user-event @testing-library/jest-dom vite-plugin-pwa@^2 @vite-pwa/assets-generator workbox-window`. Scripts: `"test": "vitest run"`, `"test:watch": "vitest"`. Commit `package-lock.json`.
- [ ] **Step 3:** `vite.config.ts` = ot-sg-deploy snippet (root `.env`, version meta, `define`, `/api` proxy) + `react()`, `tailwindcss()`, `resolve.alias['@']`, and `test: { environment: 'jsdom', globals: true, setupFiles: ['./src/test/setup.ts'] }`. `index.html`: `lang="sr-Cyrl"`, `theme-color #B40000`, `viewport-fit=cover`, `<title>Од врата до врата</title>`, `<script src="https://accounts.google.com/gsi/client" async></script>`.
- [ ] **Step 4:** `test/setup.ts`: `@testing-library/jest-dom/vitest`; stubs for `window.matchMedia`, `ResizeObserver`, `Element.prototype.scrollIntoView`, `hasPointerCapture`/`releasePointerCapture` (vaul and Radix in jsdom); `afterEach(cleanup)`.
- [ ] **Step 5:** Replace every Latin string in the copied components with `strings` entries: `common.close` "Затвори", `common.save` "Сачувај", `common.retry` "Покушај поново", `common.loadError` "Подаци се не могу учитати. Покушајте поново.", `common.staleError` "Освежавање није успело. Приказани подаци можда нису ажурни.", `errors.UNKNOWN` "Дошло је до грешке. Покушајте поново.". `grep -rnP "[čćšžđČĆŠŽĐ]|Sačuvaj|Zatvori|Pokušaj" src` → no output.
- [ ] **Step 6: Failing test** `form-sheet.test.tsx` `rendersCyrillicSaveButton`: `<form><FormFooter serverError={null} pending={false}/></form>` → button "Сачувај"; with `serverError="x"` → `role="alert"` with text `x`.
- [ ] **Step 7:** `npm test` (incl. scaffold `app-version.test.ts`), `npm run lint`, `npm run build` → green (`main.tsx` renders a placeholder until FE-3).
- [ ] **Step 8: Frontend CI sequence passes locally.** Delete `node_modules`, then run the exact `frontend.yml` steps (§C1a): `npm ci && npm run lint && npm test --if-present && npm run build`. Expected: all succeed. This proves `package-lock.json` is committed and in sync.
- [ ] **Step 9:** Commit `chore(fe): add brand tokens, components, Vitest harness and frontend CI`.
- [ ] **Step 10: Both pipelines green on GitHub.** Needs BE-1 committed. **Ask the user before pushing.** Push `feature/initial` and open a PR into `develop`. Expected checks: "Backend CI / Java tests" and "Frontend CI / Lint, test & build", both green. Every later task's push re-runs the matching check, and a red check blocks the next task.

### FE-2: API client, error messages and formatting

**Files:** Create `src/lib/{api.ts,query-keys.ts,format.ts}`, `src/types/api.ts`, `src/lib/api.test.ts`, `src/lib/format.test.ts`; Modify `src/i18n/strings.ts` (`errors.<CODE>` for every §C2 code, `fieldErrors.<CODE>` for every field code)

**Interfaces:**
- Produces:
  - `class ApiError extends Error { status: number; code: string; fieldErrors: { field: string; code: string }[] }`.
  - `api.get<T>(path, params?)`, `api.post<T>(path, body?)`, `api.put`, `api.patch`, `api.del`: `credentials: 'same-origin'`, JSON, `X-XSRF-TOKEN` from `document.cookie` on non-GET, 204 → `undefined`, non-2xx → `ApiError` (problem JSON, or code `UNKNOWN`).
  - `onUnauthorized(cb: (code: string) => void)`, called on any 401.
  - `errorMessage(e: unknown): string`, `fieldErrorMessage(code: string): string`, `formatDate(iso: string): string`.

- [ ] **Step 1: Failing tests:** `sendsXsrfHeaderOnPost` (cookie `XSRF-TOKEN=abc` → header `abc`); `noXsrfOnGet`; `throwsApiErrorWithCode` (409 `{code:'PHONE_TAKEN'}`); `401CallsUnauthorizedHandler` (with the response code); `errorMessageMapsCode` (`PHONE_TAKEN` → "Активиста са овим бројем телефона већ постоји."); `unknownCodeFallsBack` ("Дошло је до грешке. Покушајте поново."); `formatDate('2026-11-23') === '23. новембар 2026.'` (if Node 24's ICU output differs in punctuation, pin the exact string it produces; the month name must stay Cyrillic).
- [ ] **Step 2–4:** FAIL → implement → `npm test` PASS. **Step 5:** Commit `feat(fe): API client with problem-detail errors and sr-Cyrl formatting`.

## Phase 2 — Auth & users

**Exit criteria:** login, pending screen, role-aware shell and Users page work; manual check against backend Phase 2: the bootstrap admin signs in, approves a second Google account, which then reaches `/aktivisti`.

### FE-3: Auth flow, shell and role-based navigation

**Files:** Create `src/app/{router.tsx,providers.tsx,AppShell.tsx,BottomNav.tsx,guards.tsx}`, `src/features/auth/{api.ts,useMe.ts,google.ts,google.d.ts,LoginPage.tsx,PendingPage.tsx}`; Modify `src/main.tsx`; Tests `src/app/guards.test.tsx`, `src/app/BottomNav.test.tsx`

**Interfaces:**
- Produces:
  - `useMe(): UseQueryResult<MeResponse | null>` (401 → `null`), `useLogin()`, `useLogout()`, `useIsAdmin(): boolean`.
  - `<RequireActive>`: no user → `/login`; PENDING → `/pending`. `<RequireAdmin>`: non-admin → `/aktivisti`.
  - Routes: `/login`, `/pending`, `/` → `/aktivisti`, `/aktivisti`, `/aktivisti/:id`, `/akcije`, `/akcije/:id`, `/korisnici` (admin). Pages from later tasks start as placeholders.
  - `renderGoogleButton(el: HTMLElement, onCredential: (credential: string) => void)` in `google.ts`, using `import.meta.env.VITE_GOOGLE_CLIENT_ID`.

- [ ] **Step 1: Failing tests:** `guards.test.tsx`: `pendingUserRedirectedToPending`; `anonymousRedirectedToLogin`; `coordinatorBlockedFromUsers` (visiting `/korisnici` lands on "Активисти"); `suspendedSessionShowsLoginWithMessage` (a 401 `ACCOUNT_SUSPENDED` → login shows "Ваш налог је суспендован."). `BottomNav.test.tsx`: `coordinatorSeesNoUsersItem`; `adminSeesUsersItemWithPendingBadge` (3 pending → badge "3").
- [ ] **Step 2–4:** FAIL → implement (shell per §F3; `onUnauthorized` sets `['me']` to `null` and stores the code for the login banner) → PASS.
- [ ] **Step 5:** Manual check (backend Phase 2): sign in with the bootstrap email → `/aktivisti`; a second Google account → `/pending`. Commit `feat(fe): Google login, pending screen and role-aware shell`.

### FE-4: Users page

**Files:** Create `src/features/users/{api.ts,UsersPage.tsx,UsersPage.test.tsx}`

**Interfaces:** Produces `useUsers(status?)`, `useUserAction()` (mutation `{ id, action: 'approve' | 'reject' | 'promote' | 'suspend' | 'reactivate' }`, invalidates `['users']`).

- [ ] **Step 1: Failing tests:** `pendingRowHasApproveAndReject`; `coordinatorRowHasPromoteAndSuspend`; `adminRowHasNoSuspend`; `suspendedRowHasReactivate`; `ownRowHasNoButtons`; `suspendAsksConfirmation` (click "Суспендуј" → dialog → confirm → mutation with `suspend`).
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual check: approve the second account from the Users page; it leaves `/pending` within 30 s. Commit `feat(fe): users administration page`.

## Phase 3 — Activists

**Exit criteria:** on a 375 px screen activists can be listed, searched, filtered, created, edited, viewed and deleted; manual check against backend Phase 3.

### FE-5: Activists list

**Files:** Create `src/features/activists/{api.ts,ActivistsPage.tsx,ActivistFilters.tsx,ActivistsPage.test.tsx}`, `src/components/patterns/chips.ts`

**Interfaces:** Produces `useActivists(filter)` (`useInfiniteQuery`, size 50, next page from `hasNext`); `type ActivistFilter` (mirrors the backend query params); `filterChip(on: boolean): string`, `toggleChip(on: boolean): string` (brand chip classes).

- [ ] **Step 1: Failing tests:** `typingSearchDebouncesAndQueries` (fake timers; type "мар" → after 300 ms the query has `q=мар`); `chipTogglesFilter` ("Студент" → `type=STUDENT`, `aria-pressed=true`; then "Грађанин" → `type=CITIZEN`); `loadMoreShownWhenHasNext`; `emptyStateMessage`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(fe): activists list with search and filters`.

### FE-6: Activist form sheet

**Files:** Create `src/features/activists/{ActivistForm.tsx,ActivistFormSheet.tsx,ActivistForm.test.tsx}`; Modify `api.ts` (`useCreateActivist`, `useUpdateActivist`)

**Interfaces:** Produces `<ActivistFormSheet open onOpenChange activist? initial?: Partial<ActivistRequest> onSaved?: (a: ActivistDetail) => void />`. `initial` is used by paste-import quick create (FE-10).

- [ ] **Step 1: Failing tests:** `facultyLabelForStudent` ("Студент" → field "Факултет"); `professionLabelForCitizen` ("Грађанин" → "Занимање"); `facultyFieldHiddenUntilTypeChosen`; `requiredErrorsShownClientSide` (empty submit → "Обавезно поље" for Име, Презиме, Телефон, Тип, Пол); `serverFieldErrorShown` (400 `phone`/`PHONE_INVALID` → "Неисправан број телефона" under Телефон); `serverConflictShownInBox` (409 `PHONE_TAKEN` → alert with the mapped message; the drawer stays open); `prefillFromInitial` (`{phone: '+381659998888'}` → input value); `actionCountReadOnlyOnEdit` ("Број акција: 4", no input).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(fe): activist form with type-dependent faculty/profession label`.

### FE-7: Activist detail page

**Files:** Create `src/features/activists/{ActivistDetailPage.tsx,ActivistDetailPage.test.tsx}`; Modify `api.ts` (`useActivist`, `useDeleteActivist`)

- [ ] **Step 1: Failing tests:** `showsFieldsWithTypeLabel` (citizen → "Занимање: Програмер"); `showsParticipationHistory` (action name link, "23. новембар 2026.", "Смена 1 · Тим 2" when `shiftCount` 2, "Тим 2" when 1); `emptyHistoryMessage`; `deleteConfirmsThenNavigates`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual check (backend Phase 3): create, find by Latin spelling of a Cyrillic name, edit, delete. Commit `feat(fe): activist detail with participation history`.

## Phase 4 — PWA

**Exit criteria:** the app installs with the Cyrillic manifest and suss.png icons; the service worker serves the shell; `/pocetna` is never swallowed by the SPA. Frontend-only: there is no backend Phase 4, and the manual check needs no backend phase beyond Phase 3 (moved ahead of actions so the app can be installed on a phone early).

### FE-12: PWA, install prompt and public home page

**Files:** Create `pwa-assets.config.ts`, generated `public/{favicon.ico,pwa-64x64.png,pwa-192x192.png,pwa-512x512.png,maskable-icon-512x512.png,apple-touch-icon-180x180.png}`, `public/pocetna.html`, `src/features/pwa/{useInstallPrompt.ts,InstallBanner.tsx,InstallBanner.test.tsx}`; Modify `vite.config.ts` (§F4), `index.html` (icon links), `nginx.conf` (ot-sg-deploy public-home-page block before `location /`), `AppShell.tsx` (banner)

**Interfaces:** `useInstallPrompt(): { visible: boolean; canInstall: boolean; isIos: boolean; install(): Promise<void>; dismiss(): void }`.

- [ ] **Step 1: Failing tests:** `showsInstallOnBeforeInstallPrompt` (dispatch a fake event → "Инсталирај"; click → `prompt()` called); `hiddenInStandalone`; `dismissPersists` ("Не сада" → re-render hidden; `localStorage['vdv.installDismissed']` set); `iosShowsHint`; `storageFailureDoesNotCrash` (`localStorage.getItem` throws → banner still renders).
- [ ] **Step 2–4:** FAIL → implement; `npx pwa-assets-generator` → icons in `public/` → PASS.
- [ ] **Step 5:** `npm run build && npx vite preview` → DevTools › Application: manifest "Од врата до врата" with no warnings, service worker active, install offered; offline reload of `/akcije` shows the shell with the error state (expected, no API caching).
- [ ] **Step 6:** Commit `feat(fe): installable PWA with app-shell service worker`.

## Phase 5 — Actions & sign-ups

**Exit criteria:** actions can be listed, created, edited and deleted; shifts can be filled by picking and by pasting with the review step; manual check against backend Phase 5.

### FE-8: Actions list and action form

**Files:** Create `src/features/actions/{api.ts,ActionsPage.tsx,ActionFormSheet.tsx,ActionsPage.test.tsx}`

**Interfaces:** Produces `useActions(status)`, `useAction(id)`, `useCreateAction`, `useUpdateAction`, `useDeleteAction`, `useFinishAction`, and the shared `useActionMutation(fn)` that writes the returned `ActionDetail` into `['action', id]` and invalidates `['actions']`.

- [ ] **Step 1: Failing tests:** `tabsSwitchStatus` ("Завршене" → `status=FINISHED`, `aria-pressed`); `cardShowsDateAndCounts`; `createActionValidates` (empty → "Обавезно поље"); `editingTo1ShiftWarnsWhenShift2HasData` (shift 2 has sign-ups → choosing "1" shows "Смена 2 и њени пријављени и тимови биће обрисани.").
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(fe): actions list and action form`.

### FE-9: Action detail, sign-ups and finishing

**Files:** Create `src/features/actions/{ActionDetailPage.tsx,ShiftPanel.tsx,SignupPickerSheet.tsx,team-label.ts,team-label.test.ts,ActionDetailPage.test.tsx}`, `src/components/patterns/confirm-dialog.tsx`

**Interfaces:** Produces `teamLabel(shiftCount: number, shiftNumber: number, teamNumber: number): string` → `"Тим 2"` (one shift) or `"Смена 1 Тим 2"` (two shifts); `<ConfirmDialog open title description confirmLabel destructive? pending? onConfirm onOpenChange />` (confirm button disabled while `pending`); `useAddSignups(shiftId)`, `useRemoveSignup(shiftId)`.

- [ ] **Step 1: Failing tests:** `team-label.test.ts` (both formats); `finishedActionIsReadOnly` (no "Заврши акцију", no add/remove/generate buttons, banner shown); `finishAsksConfirmation` (dialog text; confirm calls `/finish`); `finishConfirmDisabledWhilePending`; `finishConflictRefreshes` (409 `ACTION_FINISHED` → toast "Акција је већ завршена." and the action query is refetched); `shiftTabsOnlyWithTwoShifts`; `pickerExcludesAlreadySignedUp` ("већ пријављен", disabled); `removeSignupCallsDelete`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Commit `feat(fe): action detail with shift sign-ups and end action`.

### FE-10: Paste import and review

**Files:** Create `src/features/actions/{PasteImportSheet.tsx,ImportReview.tsx,ImportReview.test.tsx}`; Modify `api.ts` (`useImportPreview(shiftId)`)

**Interfaces:** `ImportReview` props `{ preview: ImportPreview; onConfirm: (activistIds: number[]) => void }`, local selection state. Quick create opens `ActivistFormSheet` with `initial` = `{ phone }` (PHONE) or `{ firstName, lastName }` (NAME); `onSaved` appends a ticked matched row and removes the not-found row.

- [ ] **Step 1: Failing tests:** `groupsRenderedWithCounts` ("Пронађени (2)", "Нејасни (1)", "Нису пронађени (1)"); `matchedTickedByDefaultAndUntickable` (untick one → confirm sends only the other id); `alreadySignedUpDisabledAndExcluded`; `ambiguousDefaultsToSkip`; `ambiguousPickIncluded`; `quickCreatePrefillsPhone`; `quickCreatedActivistJoinsMatched` (→ "Пронађени (3)"); `quickCreateConflictKeepsReview` (form gets 409 `PHONE_TAKEN` → message shown in the form, review state unchanged); `confirmButtonShowsCount` ("Додај изабране (2)").
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual check (backend Phase 5): paste a list mixing phones, Latin and Cyrillic names into shift 1 → review → add. Commit `feat(fe): paste-import with review and quick create`.

## Phase 6 — Teams

**Exit criteria:** the team board works by tap on a phone and by drag with a mouse; manual check against backend Phase 6.

### FE-11: Team board (tap-to-move + drag and drop)

**Files:** Create `src/features/actions/team-board/{TeamBoard.tsx,TeamCard.tsx,MemberChip.tsx,MoveSheet.tsx,useBoardDnd.ts,TeamBoard.test.tsx}`; Modify `api.ts` (`useGenerateTeams`, `useCreateTeam`, `useDeleteTeam`, `useAssign`, `usePatchTeam`), `ShiftPanel.tsx`, `ActionDetailPage.test.tsx`

**Interfaces:** `TeamBoard` props `{ shift: ShiftView; shiftCount: number; readOnly: boolean; onMove(activistId: number, teamId: number | null): void; onCreateTeam(): void; onDeleteTeam(teamId: number): void; onPatchTeam(teamId: number, patch: { materialGiven?: boolean; buildingTagGiven?: boolean }): void }`. It is presentational; `ShiftPanel` wires the mutations. DnD: `DndContext` with `useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor))`; droppable ids `team-<id>` / `unassigned`; `onDragEnd` → `onMove`; Cyrillic `accessibility.announcements`.

- [ ] **Step 1: Failing tests:** `unassignedColumnListsSignupsWithoutTeam`; `tapOpensMoveSheetWithOtherTeams` (tap "Марко Марковић" in Тим 1 → "Тим 2", "Нераспоређени", not "Тим 1"); `tapToMoveCallsOnMove` (choose "Тим 2" → `onMove(markoId, team2Id)`, sheet closes); `moveToUnassigned` (`onMove(id, null)`); `labelsUseShiftPrefixWithTwoShifts`; `emptyTeamHasDelete`; `nonEmptyTeamHasNoDelete`; `checkboxesPatch` ("Материјал дат" → `onPatchTeam(id, { materialGiven: true })`); `readOnlyDisablesEverything` (tap opens nothing, checkboxes disabled); `deletedMemberMarked` (`deleted: true` → "(обрисан)"). In `ActionDetailPage.test.tsx`: `regenerateWarnsAboutLosingFlags`.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Manual check (backend Phase 6): drag a chip between teams with a mouse; in DevTools mobile emulation a touch swipe scrolls and a tap opens the sheet. Commit `feat(fe): team board with tap-to-move and mouse drag and drop`.

## Phase 7 — Finish action & history

The "Заврши акцију" UI is built in FE-9 and the participation history in FE-7. The only frontend change is the confirm wording, because counting changed to +1 per shift in a team (spec "Ending an action", contract D23, 2026-11-25).

### FE-14: Finish-confirm wording for per-shift counting

**Files:** Modify `src/i18n/strings.ts` (finish confirm text), `src/features/actions/ActionDetailPage.test.tsx`

- [ ] **Step 1: Failing test:** update the existing finish-confirm test to expect "Након завршетка акција се више не може мењати. Сваки активиста добија +1 акцију за сваку смену у којој је у тиму."
- [ ] **Step 2–4:** FAIL → change the string → PASS (`npm run lint`, `npm test`, `npm run build`).
- [ ] **Step 5:** Manual check (backend Phase 7): an activist in a team in both shifts of a two-shift action goes from N to N+2 after ending it; one in a team in one shift goes to N+1; the history on the activist detail page lists both shifts. Commit `fix(fe): finish confirm explains per-shift counting`.

## Phase 8 — Release

**Exit criteria:** every backend phase is merged; the full stack runs in Docker; the end-to-end smoke passes; the deploy checklist is handed over.

### FE-13: End-to-end check and deploy docs

**Files:** Modify `README.md` (root: what the app is, local development from §C5, link to `deploy/rpi/README.md`), `deploy/rpi/README.md` (domain placeholder note, Google JS origin, App homepage `/pocetna`)

- [ ] **Step 1:** Prerequisite: BE-16 done. From the repo root: `BUILD_NUMBER=local-1 docker compose up -d --build --wait` → all three containers `(healthy)`; `docker exec ot-sg-vdv-frontend wget -qO- 127.0.0.1/pocetna` returns the static page (not `index.html`); `docker exec ot-sg-vdv-frontend wget -S -qO- 127.0.0.1/api/x` → 404.
- [ ] **Step 2:** Smoke test through `npm run dev` against the local backend:
  1. Sign in as the bootstrap admin.
  2. Create 4 activists: 2 students and 2 citizens, mixed genders.
  3. Create an action with 2 shifts and paste the 4 phones into shift 1.
  4. Generate teams, move one member by tap, and tick "Материјал дат".
  5. End the action. Each activist's detail page shows it and their count is 1.
  6. All edit controls are gone. A `PUT` sent from DevTools returns 409.
- [ ] **Step 3:** `npm run lint && npm test && npm run build` green; `./mvnw -B verify` green in `ot-sg-vdv-be/`.
- [ ] **Step 4:** Commit `docs: local development and Pi deployment checklist`. Hand the user the checklist from §C5 (secrets, proxy host, Google origin, real domain, merge to `main`).
