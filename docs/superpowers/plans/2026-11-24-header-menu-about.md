# Header Menu and "О апликацији" Dialog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a hamburger menu to the red app header, directly left of the logout button, with one item, **О апликацији**, which opens a dialog showing the frontend and backend versions, ported from OT-Prostori.

**Architecture:** Frontend-only (`ot-sg-vdv-fe/`). Everything the dialog needs already exists: `GET /api/version` returns `{version}` and is public (`SecurityConfig`, contract §C3), and `import.meta.env.VITE_APP_VERSION` is baked in by `vite.config.ts` from the same `BUILD_NUMBER` (default `develop`). We port OT-Prostori's `features/about/*` and `features/shell/HeaderMenu.tsx`, adapted to this repo's conventions: all copy in `src/i18n/strings.ts` (Cyrillic), API objects in `features/<x>/api.ts`, keys in `lib/query-keys.ts`, tests mock API objects with `vi.spyOn`.

**Tech Stack:** React 19, TypeScript, Tailwind 4, Radix `DropdownMenu` and `Dialog` (existing shadcn wrappers in `src/components/ui/`), lucide-react, TanStack Query 5, Vitest + RTL.

**Spec:** the user's request of 2026-11-24 ("same as OT-Prostori: hamburger left of logout; no Профил, only О апликацији; reuse the OT-Prostori version component") plus their answers: footer line in Cyrillic (**Студенти су победили <3**); menu only in the signed-in header (the pending screen is unchanged). Reference implementation: `../OT-Prostori/ot-prostori-fe/src/features/shell/HeaderMenu.tsx`, `../OT-Prostori/ot-prostori-fe/src/features/about/{AboutDialog.tsx,queries.ts}` and their tests.

## Global Constraints

- No backend change. `GET /api/version` stays as is (public, `{ "version": string }`).
- Every user-facing string lives in `src/i18n/strings.ts`, Serbian Cyrillic, no Latin copy (the existing Latin-diacritics grep and `i18n-labels.test.tsx` rely on this).
- Exact copy: menu button label `Мени`; item `О апликацији`; dialog title (sr-only) `О апликацији`; description (sr-only) `Верзије апликације`; rows `Фронтенд верзија`, `Бекенд верзија`; loading label `Учитавање`; error value `Недоступно`; footer `Студенти су победили <3`; close button reuses `strings.common.close` (`Затвори`).
- No **Профил** item.
- Touch targets ≥ 44px: menu trigger, menu item and dialog close button carry `min-h-11` (trigger and close also `min-w-11`), as in OT-Prostori.
- Dropdown is `modal={false}` (a modal menu opening a modal dialog can leave `<body>` with `pointer-events: none`).
- Header order, left to right: logo, app name (flex-1, truncates), **hamburger**, logout.
- Dialog logo: `@/assets/ssg-logo-red.png` (this repo's red logo; OT-Prostori's `ssg-crvena-no-bg.png` is not here), alt `strings.app.logoAlt`.
- The version request is made only while the dialog is open, once per page load (`staleTime: Infinity`).

## Review Focus

1. **Backend down or 5xx while the dialog is open** → backend row shows `Недоступно` (after the app's normal retries), frontend version still shows. Tested in Task 1 (`showsUnavailableWhenBackendFails`).
2. **Closing the dialog opened from the menu** → page is clickable again (`body` has no `pointer-events: none`), menu can be reopened. Tested in Task 2 (`aboutOpensDialogAndPageStaysInteractive`).
3. **Dialog never opened** → no `/api/version` request on page load. Tested in Task 1 (`doesNotRequestWhileClosed`).
4. **Narrow phone header (320px)** → long app name truncates, both 44px icon buttons stay visible and the hamburger sits left of logout. Order tested in Task 2 (`headerHasMenuLeftOfLogout`); width checked by eye in Task 2's browser step.
5. **Dark-red header styling** → the trigger is white on red with the same hover as logout (`text-primary-foreground hover:bg-white/15 hover:text-primary-foreground`), not OT-Prostori's ghost default. Checked in Task 2's browser step.

---

### Task 1: Version API and AboutDialog

**Files:**
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (add `about` block; add `nav.menu`)
- Modify: `ot-sg-vdv-fe/src/lib/query-keys.ts` (add `version`)
- Create: `ot-sg-vdv-fe/src/features/about/api.ts`
- Create: `ot-sg-vdv-fe/src/features/about/AboutDialog.tsx`
- Test: `ot-sg-vdv-fe/src/features/about/AboutDialog.test.tsx`

**Interfaces:**
- Consumes: `api.get<T>(path)` from `@/lib/api`; `Dialog`, `DialogClose`, `DialogContent`, `DialogDescription`, `DialogTitle` from `@/components/ui/dialog`; `Skeleton` from `@/components/ui/skeleton`; `Button`.
- Produces:
  - `strings.about = { title: 'О апликацији', description: 'Верзије апликације', frontendVersion: 'Фронтенд верзија', backendVersion: 'Бекенд верзија', loading: 'Учитавање', unavailable: 'Недоступно', footer: 'Студенти су победили <3' }` and `strings.nav.menu = 'Мени'`.
  - `queryKeys.version = ['version'] as const`.
  - Reuses the existing `VersionResponse` from `@/types/api` (already defined; do not add it again).
  - `versionApi = { get: () => api.get<VersionResponse>('/api/version') }` and `useBackendVersion(enabled: boolean)` → `useQuery` with `queryKey: queryKeys.version`, `queryFn: versionApi.get`, `select: (r) => r.version`, `staleTime: Infinity`, `enabled`; both in `features/about/api.ts`.
  - `AboutDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void })` in `features/about/AboutDialog.tsx`.

- [ ] **Step 1: Write the failing tests** in `AboutDialog.test.tsx` (`afterEach(() => vi.restoreAllMocks())`; render with `renderWithProviders(<AboutDialog open onOpenChange={…} />)`):
  - `showsBothVersionsAndFooter`: `vi.spyOn(versionApi, 'get').mockResolvedValue({ version: '123-abc1234' })`; within `getByRole('dialog', { name: 'О апликацији' })`: texts `Фронтенд верзија`, `Бекенд верзија`, `import.meta.env.VITE_APP_VERSION`, `await findByText('123-abc1234')`, `Студенти су победили <3`, and `getByRole('img', { name: 'Студенти Старог града' })`.
  - `showsUnavailableWhenBackendFails`: `mockRejectedValue(new ApiError(500, 'INTERNAL', []))` → `await findByText('Недоступно')` and `VITE_APP_VERSION` still shown.
  - `showsLoadingWhilePending`: `mockReturnValue(new Promise(() => {}))` → `getByLabelText('Учитавање')`.
  - `closeButtonIs44pxAndCloses`: the only button named `Затвори` has classes `min-h-11 min-w-11`; clicking it calls `onOpenChange(false)`.
  - `doesNotRequestWhileClosed`: render with `open={false}` → spy not called.

- [ ] **Step 2: Run to verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/about`
Expected: FAIL (cannot resolve `./AboutDialog` / `./api`).

- [ ] **Step 3: Add the strings, query key and `features/about/api.ts`** with the exact values in Interfaces.

- [ ] **Step 4: Implement `AboutDialog`** as a port of OT-Prostori's `AboutDialog.tsx`, same layout and classes (`showCloseButton={false}`, own ghost `DialogClose` button top-right with `min-h-11 min-w-11`, sr-only title and description, `size-20` logo, `<dl>` of two `VersionRow`s with `font-mono` values, `text-xs text-muted-foreground` footer). Differences only: every string from `strings.about` / `strings.common.close`, logo `@/assets/ssg-logo-red.png` with `alt={strings.app.logoAlt}`, hook from `./api`.

- [ ] **Step 5: Run to verify they pass**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/about`
Expected: 5 passed.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-fe/src/i18n/strings.ts ot-sg-vdv-fe/src/lib/query-keys.ts ot-sg-vdv-fe/src/features/about
git commit -m "feat(fe): About dialog with frontend and backend versions"
```

---

### Task 2: HeaderMenu in the app header

**Files:**
- Create: `ot-sg-vdv-fe/src/app/HeaderMenu.tsx`
- Modify: `ot-sg-vdv-fe/src/app/AppShell.tsx` (render `<HeaderMenu />` just before the logout `Button`)
- Test: `ot-sg-vdv-fe/src/app/HeaderMenu.test.tsx`, `ot-sg-vdv-fe/src/app/AppShell.test.tsx`

**Interfaces:**
- Consumes: `AboutDialog`, `versionApi` (Task 1); `strings.nav.menu`, `strings.about.title`; `DropdownMenu`, `DropdownMenuContent`, `DropdownMenuItem`, `DropdownMenuTrigger` from `@/components/ui/dropdown-menu`; lucide `Menu`, `Info`.
- Produces: `HeaderMenu(): JSX.Element` (no props), exported from `@/app/HeaderMenu`.

- [ ] **Step 1: Write the failing tests**

`HeaderMenu.test.tsx` (`vi.spyOn(versionApi, 'get').mockResolvedValue({ version: '7' })` in `beforeEach`, `renderWithProviders(<HeaderMenu />)`):
  - `listsOnlyAbout`: click button `Мени` → `getAllByRole('menuitem').map((i) => i.textContent)` equals `['О апликацији']`.
  - `aboutOpensDialogAndPageStaysInteractive`: open menu, click menuitem `О апликацији` → `findByRole('dialog', { name: 'О апликацији' })`, `findByText('7')`; press `{Escape}` → `waitFor` no dialog; `document.body.style.pointerEvents` is not `'none'`; clicking `Мени` again shows the menuitem.

`AppShell.test.tsx` (`renderWithProviders(<AppShell />, { me: coordinator })`, coordinator as in `BottomNav.test.tsx`):
  - `headerHasMenuLeftOfLogout`: `within(getByRole('banner')).getAllByRole('button').map((b) => b.getAttribute('aria-label'))` equals `['Мени', 'Одјави се']`.

- [ ] **Step 2: Run to verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/app/HeaderMenu.test.tsx src/app/AppShell.test.tsx`
Expected: FAIL (cannot resolve `./HeaderMenu`; AppShell test finds only `['Одјави се']`).

- [ ] **Step 3: Implement `HeaderMenu`** as OT-Prostori's `HeaderMenu.tsx` minus the Профил item and `useNavigate`: `useState` for `aboutOpen`, `<DropdownMenu modal={false}>` (keep the comment explaining why), trigger `Button variant="ghost" size="icon" aria-label={strings.nav.menu}` with the logout button's exact classes (`min-h-11 min-w-11 text-primary-foreground hover:bg-white/15 hover:text-primary-foreground`), `DropdownMenuContent align="end" className="min-w-44"`, one `DropdownMenuItem className="min-h-11" onSelect={() => setAboutOpen(true)}` with `<Info />` and `strings.about.title`; `<AboutDialog open={aboutOpen} onOpenChange={setAboutOpen} />` as a sibling.

- [ ] **Step 4: Mount it in `AppShell`** between the app-name `<span>` and the logout `Button`.

- [ ] **Step 5: Run to verify they pass, then the full suite, lint and build**

Run: `cd ot-sg-vdv-fe && npx vitest run src/app && npm test && npm run lint && npm run build`
Expected: all tests pass, lint clean, build succeeds.

- [ ] **Step 6: Check it in the browser** (dev server + backend running, signed in): at 375px and 320px width the header shows logo, truncated name, ☰, logout in that order with no overflow; the ☰ icon is white and its hover matches logout; menu shows only О апликацији; dialog shows `develop` for both versions (local default); Escape and Затвори close it and the page stays clickable.

- [ ] **Step 7: Commit**

```bash
git add ot-sg-vdv-fe/src/app/HeaderMenu.tsx ot-sg-vdv-fe/src/app/HeaderMenu.test.tsx ot-sg-vdv-fe/src/app/AppShell.tsx ot-sg-vdv-fe/src/app/AppShell.test.tsx
git commit -m "feat(fe): header hamburger menu with О апликацији"
```
