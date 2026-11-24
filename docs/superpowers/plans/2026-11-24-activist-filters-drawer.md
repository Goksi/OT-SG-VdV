# Activist Filters Drawer (Option A) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the horizontally scrolling filter chips on `/aktivisti` with a "Филтери" bottom drawer (mobile) and an always-open left panel (desktop), where every yes/no flag can be filtered on **Да**, **Не** or neither.

**Architecture:** Frontend-only (`ot-sg-vdv-fe/`). The backend already accepts `true` and `false` for all four flag params (`ActivistSearchIT.falseFilterMatchesFalse`). Filters stay in URL search params and apply live; one `ActivistFilterControls` component renders the controls and is mounted both in a vaul drawer (below `md`) and in a left-hand panel card (`md+`). The filters that are on show as removable summary chips that wrap (no sideways scroll).

**Tech Stack:** React 19, TypeScript, Tailwind 4, Radix `RadioGroup` (from `radix-ui`), vaul drawer (existing `FormSheet`), TanStack Query 5, React Router 8, Vitest + RTL.

**Spec:** the "Option A" design agreed in the session on 2026-11-24, with the user's answers: changes apply **live**; desktop has a **left panel beside the table**. It is restated in "Design" below, which is the binding description. It refines `docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md` §F3 ("Activists list" row) and the contract Decisions Log; Task 1 records it there as D36.

## Design (agreed)

**Mobile (< md)**
```
🔍 Претрага…
[⚙ Филтери · 3]                      ← outline button; "· N" only when N > 0
[Студент ×] [Прошао обуку: Не ×] [WA заједница: Да ×]   ← wraps, never scrolls
cards…
```
The drawer ("Филтери"), each control stacked as label + full-width segmented control:

| Label | Options (first = no filter) | URL param |
|---|---|---|
| Тип | Сви · Студент · Грађанин | `type=STUDENT\|CITIZEN` |
| Пол | Сви · Мушко · Женско | `gender=MALE\|FEMALE` |
| Прошао обуку | Свеједно · Да · Не | `trainingCompleted=true\|false` |
| Акредитација направљена | Свеједно · Да · Не | `accreditationMade=true\|false` |
| Акредитација дата | Свеједно · Да · Не | `accreditationGiven=true\|false` |
| WA заједница | Свеједно · Да · Не | `whatsappJoined=true\|false` |

Footer: ghost **Поништи** (clears every filter, keeps the search text) and red **Прикажи N** (N = `totalElements` of the current result; closes the drawer). Every change applies immediately (URL `replace`, list refetches).

**Desktop (md+)**: no "Филтери" button, no drawer. The page uses `wide` (`max-w-5xl`) and a two-column grid: a white Card "Филтери" (16rem) on the left with the same controls and a ghost **Поништи**, the search, summary chips and table on the right.

## Global Constraints

- Every user-facing string is Serbian Cyrillic and lives only in `src/i18n/strings.ts`.
- ot-sg-brand: tap targets `min-h-11`; usable at 375 px without horizontal scroll; one red primary action per view (the drawer's **Прикажи N**; the FAB stays the page's primary); selected segment uses the brown `toggleChip`-style on state (`bg-secondary text-secondary-foreground`), not red.
- No backend changes; API params exactly as in the contract §C4.2 (`GET /api/activists`).
- Tests mock `activistsApi` with `vi.spyOn` (existing pattern); render with `renderWithProviders` from `@/test/render`.
- Checks before each commit, in `ot-sg-vdv-fe/`: `npm run lint` (no new warnings in touched files), `npm test`, `npm run build`. Commit messages are Conventional Commits ending with the repo's attribution trailer.

## Review Focus

1. **Hand-edited or stale URLs** (`?trainingCompleted=maybe`, `?type=x`) — ignored as "no filter", never a crash or a request with a bad value. Pinned in Task 1 (`ignoresUnknownValues`).
2. **"Поништи" wiping the search** — it must clear filters only; the search text and `q` stay. Pinned in Task 3 (`resetKeepsSearch`).
3. **Count while loading** — "Прикажи N" must never read "Прикажи undefined"/"NaN"; before the first result it reads "Прикажи резултате". Pinned in Task 3 (`showButtonBeforeFirstResult`).
4. **Long label at 375 px** — "Акредитација направљена" plus a 3-way control must fit without horizontal scroll (label stacked above the control). Pinned in Task 4 Step 5 (browser check at 375 px).
5. **Keyboard / screen reader** — each control is a real radio group (arrow keys, `aria-checked`), named by its label. Pinned in Task 2 (`controlsAreNamedRadioGroups`).

---

### Task 1: Tri-state filter model, strings and decision record

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/activists/filter.ts`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (`activists` block)
- Create: `ot-sg-vdv-fe/src/features/activists/filter.test.ts`
- Modify: `docs/superpowers/plans/2026-11-23-vdv-poc-contract.md` (add D36 after D35), `docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md` (§F3 "Activists list" row: replace the chip sentence with a pointer to this plan)

**Interfaces:**
- Consumes: `ActivistFilter` from `./api` (unchanged: flags are `boolean | undefined`).
- Produces:
  - `FLAG_KEYS`, `FlagKey` (unchanged).
  - `type FilterKey = 'type' | 'gender' | FlagKey`.
  - `filterFromParams(params: URLSearchParams): ActivistFilter` — flags parse `'true'` → `true`, `'false'` → `false`, anything else → absent.
  - `activeFilters(filter: ActivistFilter): { key: FilterKey; label: string }[]` — order: type, gender, then `FLAG_KEYS` order; labels from strings (`'Студент'`, `'Женско'`, `'Прошао обуку: Не'`).
  - `countActiveFilters(filter: ActivistFilter): number` (= `activeFilters(filter).length`; `q` never counts).
  - New block `strings.activists.filterPanel` (the old `filters` / `filterLabel` keys are deleted in Task 3 with their last user):
    ```ts
    filterPanel: {
      title: 'Филтери',
      button: (n: number) => (n > 0 ? `Филтери · ${n}` : 'Филтери'),
      all: 'Сви',
      any: 'Свеједно',
      yes: 'Да',
      no: 'Не',
      type: 'Тип',
      gender: 'Пол',
      flags: {
        trainingCompleted: 'Прошао обуку',
        accreditationMade: 'Акредитација направљена',
        accreditationGiven: 'Акредитација дата',
        whatsappJoined: 'WA заједница',
      },
      flagValue: (label: string, on: boolean) => `${label}: ${on ? 'Да' : 'Не'}`,
      remove: (label: string) => `Уклони филтер: ${label}`,
      reset: 'Поништи',
      show: (n: number | undefined) => (n === undefined ? 'Прикажи резултате' : `Прикажи ${n}`),
    },
    ```
    (`strings.activists.types` / `genders` stay and supply the type/gender option labels.)

- [ ] **Step 1: Write the failing tests** in `filter.test.ts`:
  - `parsesTrueAndFalseFlags`: `?trainingCompleted=false&whatsappJoined=true` → `{ trainingCompleted: false, whatsappJoined: true }`.
  - `ignoresUnknownValues`: `?trainingCompleted=maybe&type=x&gender=` → `{}`.
  - `keepsSearchAndExclusiveChoices`: `?q=%20мар%20&type=CITIZEN&gender=FEMALE` → `{ q: 'мар', type: 'CITIZEN', gender: 'FEMALE' }`.
  - `activeFiltersInFixedOrderWithLabels`: `{ whatsappJoined: true, type: 'STUDENT', trainingCompleted: false, q: 'x' }` → `[{key:'type',label:'Студент'}, {key:'trainingCompleted',label:'Прошао обуку: Не'}, {key:'whatsappJoined',label:'WA заједница: Да'}]`; `countActiveFilters` of it → `3`.
- [ ] **Step 2:** `npx vitest run src/features/activists/filter.test.ts` → FAIL (`activeFilters` not exported; false not parsed).
- [ ] **Step 3:** Implement the `filter.ts` exports and add `strings.activists.filterPanel`. Leave the old `filters` / `filterLabel` keys alone (still used by `ActivistFilters.tsx` until Task 3).
- [ ] **Step 4:** `npx vitest run src/features/activists/filter.test.ts` → PASS; `npm run build` → OK.
- [ ] **Step 5:** Add to the contract Decisions Log: `| D36 | Activist list filters | **Drawer + desktop left panel** (plan 2026-11-24-activist-filters-drawer): type/gender Сви/…; each flag Свеједно/Да/Не (\`=true\|false\`); live apply; summary chips wrap. Supersedes the §F3 chip row. |`. In the frontend plan §F3 "Activists list" row, replace the sentence starting "scrolling **filter chips**" through "Filters live in URL search params." with "Filters per D36 (drawer on mobile, left panel on md+), in URL search params."
- [ ] **Step 6:** Commit `feat(fe): tri-state activist filter model` (files above).

### Task 2: Segmented choice pattern and the shared filter controls

**Files:**
- Create: `ot-sg-vdv-fe/src/components/patterns/segmented-choice.tsx`
- Create: `ot-sg-vdv-fe/src/features/activists/ActivistFilterControls.tsx`
- Test: `ot-sg-vdv-fe/src/features/activists/ActivistFilterControls.test.tsx`

**Interfaces:**
- Consumes: `FilterKey`, `FLAG_KEYS` from `./filter`; `ActivistFilter` from `./api`; `strings.activists.filterPanel` (Task 1).
- Produces:
  - `SegmentedChoice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void })` — label text above a Radix `RadioGroup.Root` (`aria-labelledby` = the label, `orientation="horizontal"`), items in a `grid` with one equal column per option, each item `min-h-11`, selected item `bg-secondary text-secondary-foreground`, unselected `bg-white`, one shared rounded border. Generic, no activist knowledge.
  - `ActivistFilterControls({ filter, onChange }: { filter: ActivistFilter; onChange: (key: FilterKey, value: string | null) => void })` — six `SegmentedChoice`s in the Design table order. The "no filter" option uses value `''` and calls `onChange(key, null)`; flags emit `'true'` / `'false'`; type/gender emit the enum value.

- [ ] **Step 1: Write the failing tests** (render `<ActivistFilterControls filter={…} onChange={spy} />` with plain `render`):
  - `controlsAreNamedRadioGroups`: radiogroups named `Тип`, `Пол`, `Прошао обуку`, `Акредитација направљена`, `Акредитација дата`, `WA заједница` exist; within `Прошао обуку` the radios are `['Свеједно','Да','Не']`; within `Тип` `['Сви','Студент','Грађанин']`.
  - `reflectsCurrentFilter`: `filter={{ trainingCompleted: false, gender: 'MALE' }}` → `Не` in `Прошао обуку` and `Мушко` in `Пол` have `aria-checked="true"`; `Свеједно` in `WA заједница` has `aria-checked="true"`.
  - `emitsTrueFalseAndClear`: click `Да` in `WA заједница` → `onChange('whatsappJoined','true')`; with `filter={{ accreditationGiven: true }}` click `Не` → `('accreditationGiven','false')`, click `Свеједно` → `('accreditationGiven', null)`; click `Студент` → `('type','STUDENT')`, with `{type:'STUDENT'}` click `Сви` → `('type', null)`.
- [ ] **Step 2:** `npx vitest run src/features/activists/ActivistFilterControls.test.tsx` → FAIL (module missing).
- [ ] **Step 3:** Implement both components per Interfaces.
- [ ] **Step 4:** Same command → PASS.
- [ ] **Step 5:** Commit `feat(fe): segmented filter controls with yes/no/any per flag`.

### Task 3: Mobile drawer, summary chips and live count

**Files:**
- Create: `ot-sg-vdv-fe/src/features/activists/ActivistFilterSheet.tsx`, `ot-sg-vdv-fe/src/features/activists/ActiveFilterChips.tsx`
- Modify: `ot-sg-vdv-fe/src/features/activists/ActivistsPage.tsx`, `ot-sg-vdv-fe/src/features/activists/ActivistsPage.test.tsx`, `ot-sg-vdv-fe/src/i18n/strings.ts` (delete `strings.activists.filterLabel` and `strings.activists.filters`)
- Delete: `ot-sg-vdv-fe/src/features/activists/ActivistFilters.tsx`

**Interfaces:**
- Consumes: `ActivistFilterControls`, `activeFilters`, `countActiveFilters`, `FilterKey`, strings from Tasks 1–2; `FormSheet` from `@/components/patterns/form-sheet` (title + sr-only description); `filterChip` from `@/components/patterns/chips` for summary chips (`filterChip(true)`, red = "on").
- Produces:
  - `ActivistFilterSheet({ open, onOpenChange, filter, onChange, onReset, total }: { …; onChange: (key: FilterKey, value: string | null) => void; onReset: () => void; total: number | undefined })` — `FormSheet` titled `Филтери` containing `ActivistFilterControls`; footer with ghost `Поништи` (`onReset`) and red `strings.activists.filterPanel.show(total)` (closes via `onOpenChange(false)`).
  - `ActiveFilterChips({ filter, onRemove }: { filter: ActivistFilter; onRemove: (key: FilterKey) => void })` — renders nothing when no filter is on; else a `flex flex-wrap gap-2` list of buttons, text `label` + `X` icon, `aria-label={strings.activists.filterPanel.remove(label)}`.
  - In `ActivistsPage`: `setFilter(key: FilterKey, value: string | null)` (existing behaviour), `resetFilters()` deletes `type`, `gender` and every `FLAG_KEYS` param, keeps `q`; `total = query.data?.pages[0]?.totalElements`; the "Филтери" button is `variant="outline"`, `min-h-11`, `md:hidden`, text `strings.activists.filterPanel.button(countActiveFilters(filter))`.

- [ ] **Step 1: Write the failing tests** — replace `chipTogglesFilter` in `ActivistsPage.test.tsx` with the tests below. Query radios and footer buttons `within(screen.getByRole('dialog'))`: Task 4 adds a second copy of the controls in the desktop panel.
  - `drawerAppliesFalseFlagLive`: click button `Филтери` → dialog `Филтери`; within it click `Не` in radiogroup `Прошао обуку` → `list` last called with `({ trainingCompleted: false }, 0)` while the dialog is still open; `router.state.location.search` contains `trainingCompleted=false`; the page button now reads `Филтери · 1`.
  - `summaryChipRemovesFilter`: route `/aktivisti?type=STUDENT&whatsappJoined=true` → buttons named `Уклони филтер: Студент` and `Уклони филтер: WA заједница: Да`; click the first → URL no longer has `type`, button reads `Филтери · 1`.
  - `resetKeepsSearch`: route `/aktivisti?q=мар&gender=MALE&accreditationMade=false`; open drawer, click `Поништи` → URL search is exactly `?q=%D0%BC%D0%B0%D1%80` (only `q`); the search box still shows `мар`.
  - `showButtonCountsAndCloses`: `list` resolves `{…page([…]), totalElements: 42}` → dialog has button `Прикажи 42`; clicking it closes the dialog.
  - `showButtonBeforeFirstResult`: `list` returns a never-resolving promise → dialog has button `Прикажи резултате`.
  - `noSidewaysChipRow`: no element with class `overflow-x-auto` inside the page (guards against the old scroller coming back).
- [ ] **Step 2:** `npx vitest run src/features/activists/ActivistsPage.test.tsx` → the six new tests FAIL.
- [ ] **Step 3:** Implement the two components, wire them into `ActivistsPage` (button + chips under the search, sheet state `filtersOpen`), delete `ActivistFilters.tsx`, delete `strings.activists.filterLabel` and `strings.activists.filters`.
- [ ] **Step 4:** `npm test` → all PASS; `npm run lint` → no warnings in touched files; `npm run build` → OK.
- [ ] **Step 5:** Commit `feat(fe): activist filters in a bottom drawer with removable summary chips`.

### Task 4: Desktop left panel

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/activists/ActivistsPage.tsx`, `ot-sg-vdv-fe/src/features/activists/ActivistsPage.test.tsx`

**Interfaces:**
- Consumes: `ActivistFilterControls`, `resetFilters`, `setFilter` (Task 3).
- Produces: `ActivistsPage` renders `<Page wide>`; below the title a `md:grid md:grid-cols-[16rem_1fr] md:gap-6 md:items-start` wrapper. Left: `<aside aria-label="Филтери" className="hidden md:block">` holding a white `Card` with title `Филтери`, `ActivistFilterControls`, and a ghost `Поништи`. Right: search, "Филтери" button (`md:hidden`), summary chips, list/table, "Учитај још". The mobile drawer markup is unchanged.

- [ ] **Step 1: Write the failing test** `desktopPanelHasControlsAndReset`: route `/aktivisti?trainingCompleted=true`; `within(screen.getByRole('complementary', { name: 'Филтери' }))` has radiogroup `Прошао обуку` with `Да` `aria-checked="true"`; clicking its `Не` → `list` last called with `({ trainingCompleted: false }, 0)`; clicking its `Поништи` → URL has no `trainingCompleted`.
- [ ] **Step 2:** `npx vitest run src/features/activists/ActivistsPage.test.tsx` → new test FAILS (no complementary landmark).
- [ ] **Step 3:** Implement the layout per Interfaces.
- [ ] **Step 4:** `npm test` → all PASS; `npm run lint`; `npm run build` → OK.
- [ ] **Step 5:** Browser check with the dev server (`.claude/launch.json`) signed in, or with the API mocked if sign-in is unavailable: at **375×812** — no horizontal scroll (`document.documentElement.scrollWidth === 375`), "Акредитација направљена" label sits above a fully visible `Свеједно · Да · Не`, drawer footer buttons both visible above the safe area; at **1280×800** — panel left of the table, no "Филтери" button, changes apply live. Screenshot both.
- [ ] **Step 6:** Commit `feat(fe): always-open activist filter panel on desktop`.
