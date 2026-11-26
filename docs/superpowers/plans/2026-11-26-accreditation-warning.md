# Accreditation Warning on the Team Board Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On an active action's team board, show a small warning icon next to each activist whose accreditation needs attention: red for NOT_ORDERED, yellow for MADE. PC shows hover text; phones show a legend.

**Architecture:** The backend adds `accreditation` to `ActivistRef`, the compact activist object used for sign-ups and team members, so the action detail already carries it. The frontend gets one pure helper (`accreditationWarning`) that maps a state to `'red' | 'yellow' | null`, one icon component with a Radix tooltip, and a phone-only legend. `MemberChip` renders the icon and `ShiftPanel` renders the legend.

**Tech Stack:** Spring Boot 4 / Java 21 (MockMvc ITs with Testcontainers); React + TypeScript + Tailwind, `radix-ui` Tooltip, `lucide-react` icons, Vitest + Testing Library.

**Spec:** The user's request in this session plus their answers (no separate spec file):
- Request: "small warn sign next to that activist… If akreditacija… is 'nije narucena' … red warning sign. On pc it should have cover that say Акредитација није наручена. If accreditation is made, it should be a yellow warning… show some note on phone ui what red warning means and what yellow warning means. It shouldnt be a popup… warning icon that is next to that activist in action page."
- Answers: ORDERED and GIVEN show **no** icon. The icon goes on **every team-board chip** (team cards and the Нераспоређени column), **not** on the Пријављени sign-up list. Yellow hover text: **Понети акредитацију**. Phone legend sits **above the Тимови heading of each shift, phones only, only when that shift has at least one warning**. Icons and legend show **only on active actions** (not finished/read-only).

## Global Constraints

- Red icon ⇔ `accreditation === 'NOT_ORDERED'`; yellow icon ⇔ `accreditation === 'MADE'`; `ORDERED` and `GIVEN` ⇒ no icon.
- Red text (tooltip and icon label): `Акредитација није наручена` — verbatim.
- Yellow text (tooltip and icon label): `Понети акредитацију` — verbatim.
- Legend wording (phone): `Акредитација није наручена` next to the red icon, `Понети акредитацију` next to the yellow icon (same strings, reused).
- "Phone" means below Tailwind's `md` breakpoint (`md:hidden`), the same rule `ActivistsPage` uses.
- Nothing shows when the board is read-only (`readOnly` is `!active` in `ActionDetailPage`).
- Not a popup: the icon is always visible inline in the chip; the tooltip is hover-only extra text on PC.
- Icon: lucide `TriangleAlert`, `size-4`; red uses `text-destructive` (brand red), yellow uses `text-amber-500`.
- All UI strings live in `src/i18n/strings.ts`, Cyrillic.

## Review Focus

1. **Deleted activist with a warning state** — a soft-deleted member still shows the icon next to "(обрисан)"; the icon depends on accreditation only. Pinned in Task 3 (`deletedMemberStillShowsWarning`).
2. **Shift with teams where nobody has a warning** — no legend on that shift, even when another shift on the same action has warnings. Pinned in Task 3 (`legendOnlyForShiftWithWarnings`).
3. **Warning activist in the Нераспоређени column** — gets the icon too, and on its own makes the legend appear. Pinned in Task 3 (`unassignedMemberShowsWarning`, `legendShownWhenOnlyUnassignedHasWarning`).
4. **Finished action** — no icons, no legend, even though the data carries NOT_ORDERED/MADE. Pinned in Task 3 (`readOnlyBoardShowsNoWarnings`, `legendHiddenWhenReadOnly`).
5. **Accessible name of the chip** — the icon's label joins the chip button's name, so existing tests that find chips with `/Марко Марковић/` regexes keep working. Exact-string lookups would break. Checked by the full suite run in Task 3.

---

### Task 1: Backend — `accreditation` on `ActivistRef`

**Files:**
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/dto/ActivistRef.java`
- Modify: `docs/superpowers/plans/2026-11-23-vdv-poc-contract.md:120` (contract line for `ActivistRef`)
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/team/TeamIT.java`

**Interfaces:**
- Produces: JSON `ActivistRef { id, firstName, lastName, phone, type, gender, accreditation, deleted }`, where `accreditation` is one of `"NOT_ORDERED" | "ORDERED" | "MADE" | "GIVEN"`. It appears in `shifts[].signups[]`, `shifts[].teams[].members[]` and the import preview.

- [ ] **Step 1: Write the failing test** in `TeamIT`:

```java
@Test
void membersAndSignupsCarryAccreditation() throws Exception {
  long shift = shifts(1).get(0);
  long a = person("Аћимовић");
  long b = person("Бабић");
  jdbc.update("UPDATE activist SET accreditation = 'MADE' WHERE id = ?", b);
  signUp(shift, a, b);
  generate(shift)
      .andExpect(status().isOk())
      .andExpect(jsonPath("$.shifts[0].signups[0].accreditation").value("NOT_ORDERED"))
      .andExpect(jsonPath("$.shifts[0].signups[1].accreditation").value("MADE"))
      .andExpect(jsonPath("$.shifts[0].teams[0].members[0].accreditation").exists());
}
```

Use whatever helper `TeamIT` already has for "generate teams" (the one `generateCreatesTeamsFromSignups` calls). If the column type rejects a plain string literal, set the state through `PUT /api/activists/{id}` instead. Sign-ups are sorted by last name, so Аћимовић is `[0]`.

- [ ] **Step 2: Run it and confirm it fails.** Run (in `ot-sg-vdv-be`): `./mvnw verify -Dit.test=TeamIT -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`. Expected: FAIL, "No value at JSON path `$.shifts[0].signups[0].accreditation`".

- [ ] **Step 3: Add `Accreditation accreditation` to the `ActivistRef` record**, between `gender` and `deleted`, filled from `a.getAccreditation()` in `of(Activist)`. Update the Javadoc to mention it. Change the contract doc line to `ActivistRef { id, firstName, lastName, phone, type, gender, accreditation, deleted: boolean }`.

- [ ] **Step 4: Run the whole backend suite.** Run: `./mvnw verify`. Expected: BUILD SUCCESS (the import-preview ITs also serialize `ActivistRef` and must still pass).

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be docs/superpowers/plans/2026-11-23-vdv-poc-contract.md
git commit -m "feat(be): include accreditation in ActivistRef"
```

---

### Task 2: Frontend — warning helper, icon with tooltip, legend

**Files:**
- Modify: `ot-sg-vdv-fe/src/types/api.ts` (`ActivistRef` gets `accreditation: Accreditation`)
- Create: `ot-sg-vdv-fe/src/components/ui/tooltip.tsx` (standard shadcn Tooltip on `radix-ui`: `TooltipProvider`, `Tooltip`, `TooltipTrigger`, `TooltipContent`)
- Modify: `ot-sg-vdv-fe/src/app/providers.tsx` (wrap children in `<TooltipProvider delayDuration={200}>`)
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (new `strings.actions.board.accreditationWarning`)
- Create: `ot-sg-vdv-fe/src/features/actions/team-board/accreditation-warning.tsx`
- Test: `ot-sg-vdv-fe/src/features/actions/team-board/accreditation-warning.test.tsx`
- Modify: every `ActivistRef` fixture/literal that now fails typecheck: `ActionDetailPage.test.tsx`, `ActionFormSheet.test.tsx`, `ImportReview.test.tsx`, `ImportReview.tsx:27`, `PasteImportSheet.test.tsx`, `TeamBoard.test.tsx`. Add `accreditation: 'GIVEN'` so no existing fixture shows an icon.

**Interfaces:**
- Consumes: `ActivistRef.accreditation` from Task 1.
- Produces:
  - `type AccreditationWarning = 'red' | 'yellow'`
  - `accreditationWarning(a: Pick<ActivistRef, 'accreditation'>): AccreditationWarning | null`
  - `<AccreditationWarningIcon level={AccreditationWarning} />`: inline icon, `role="img"`, `aria-label` = level text, wrapped in a tooltip that shows the same text on hover
  - `<AccreditationLegend />`: a `md:hidden` block listing both icons with their texts
  - `strings.actions.board.accreditationWarning = { red: 'Акредитација није наручена', yellow: 'Понети акредитацију' } satisfies Record<AccreditationWarning, string>`
  - `strings.actions.board.accreditationLegendLabel = 'Значење ознака акредитације'`, used as the legend `<ul>`'s `aria-label`

- [ ] **Step 1: Write the failing tests** in `accreditation-warning.test.tsx` (render inside `TooltipProvider`, or through the project's `src/test/render.tsx` if it wraps providers):

```tsx
it.each([
  ['NOT_ORDERED', 'red'],
  ['ORDERED', null],
  ['MADE', 'yellow'],
  ['GIVEN', null],
] as const)('accreditationWarning(%s) is %s', (accreditation, expected) => {
  expect(accreditationWarning({ accreditation })).toBe(expected)
})

it('redIconHasLabelAndHoverText', async () => {
  render(<TooltipProvider delayDuration={0}><AccreditationWarningIcon level="red" /></TooltipProvider>)
  const icon = screen.getByRole('img', { name: 'Акредитација није наручена' })
  await userEvent.hover(icon)
  expect(await screen.findByRole('tooltip')).toHaveTextContent('Акредитација није наручена')
})

it('yellowIconHasLabelAndHoverText', async () => {
  // same as above with level="yellow" and 'Понети акредитацију'
})

it('legendListsBothMeanings', () => {
  render(<AccreditationLegend />)
  expect(screen.getByRole('list', { name: 'Значење ознака акредитације' })).toBeInTheDocument()
  expect(screen.getByText('Акредитација није наручена')).toBeInTheDocument()
  expect(screen.getByText('Понети акредитацију')).toBeInTheDocument()
})
```

- [ ] **Step 2: Run them and confirm they fail.** Run (in `ot-sg-vdv-fe`): `npx vitest run src/features/actions/team-board/accreditation-warning.test.tsx`. Expected: FAIL, module not found.

- [ ] **Step 3: Implement.** Add the type field, `tooltip.tsx`, the provider, the strings and `accreditation-warning.tsx` per the Interfaces block. In the icon, `TooltipTrigger asChild` wraps a `<span role="img" aria-label=…>` holding `<TriangleAlert aria-hidden className="size-4 shrink-0 …" />`. The span must **not** be focusable, because it sits inside the chip `<button>`. The legend is one `<ul aria-label={b.accreditationLegendLabel} className="flex flex-col gap-1 text-sm text-muted-foreground md:hidden">` with two `<li>`s, each showing the icon (no tooltip, `aria-hidden`) and its text. Then add `accreditation: 'GIVEN'` to every fixture that fails typecheck.

- [ ] **Step 4: Run tests, typecheck, lint.** Run: `npx vitest run src/features/actions && npm run build && npm run lint`. Expected: all PASS, no type or lint errors.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "feat(fe): accreditation warning icon, tooltip and legend"
```

---

### Task 3: Frontend — show icons on board chips and the legend per shift

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/actions/team-board/MemberChip.tsx`
- Modify: `ot-sg-vdv-fe/src/features/actions/ShiftPanel.tsx`
- Test: `ot-sg-vdv-fe/src/features/actions/team-board/TeamBoard.test.tsx`
- Test: `ot-sg-vdv-fe/src/features/actions/ActionDetailPage.test.tsx`

**Interfaces:**
- Consumes: `accreditationWarning`, `AccreditationWarningIcon` and `AccreditationLegend` from Task 2.

- [ ] **Step 1: Write the failing tests.**

In `TeamBoard.test.tsx` (fixtures: marko `NOT_ORDERED` in team 1, jelena `MADE` in team 2, petar `GIVEN` unassigned; also an `ORDERED` variant). Render through the providers so the tooltip has its `TooltipProvider`:
- `teamMembersShowWarningByState`: inside region "Тим 1", `getByRole('img', { name: 'Акредитација није наручена' })`; inside "Тим 2", `getByRole('img', { name: 'Понети акредитацију' })`.
- `noWarningForOrderedOrGiven`: with petar `GIVEN` and another member `ORDERED`, `queryAllByRole('img')` inside their regions is empty.
- `unassignedMemberShowsWarning`: petar set to `NOT_ORDERED`, so the region "Нераспоређени" contains the red img.
- `deletedMemberStillShowsWarning`: marko `{ deleted: true, accreditation: 'MADE' }`, so his chip text includes "(обрисан)" and the yellow img is in "Тим 1".
- `readOnlyBoardShowsNoWarnings`: `setup({ readOnly: true })`, so `queryAllByRole('img')` is empty.
- `chipStillOpensMoveSheetWithWarning`: clicking marko's chip (red) still opens the move sheet, the same expectation as the existing `tapOpensMoveSheetWithOtherTeams`.

In `ActionDetailPage.test.tsx` (uses the existing action-detail fixture/mocks), find the legend with `getByRole('list', { name: 'Значење ознака акредитације' })`:
- `legendShownAboveTeamsWhenShiftHasWarning`: active action, shift with teams and one `NOT_ORDERED` member, so the legend list is present and comes before the "Тимови" heading in document order (`compareDocumentPosition`).
- `legendShownWhenOnlyUnassignedHasWarning`: the only warning activist is unassigned, so the legend is present.
- `legendOnlyForShiftWithWarnings`: two shifts, warnings only in shift 1, so the legend is in shift 1's section (`region` "Смена 1" / `d.shiftLabel(1)`) and not in shift 2's.
- `legendHiddenWhenReadOnly`: finished action with the same data, so no legend.
- `legendHiddenWithoutTeams`: active action, warning activist signed up but no teams yet, so no legend.

- [ ] **Step 2: Run them and confirm they fail.** Run: `npx vitest run src/features/actions/team-board/TeamBoard.test.tsx src/features/actions/ActionDetailPage.test.tsx`. Expected: the new tests FAIL (no img / no legend); the existing ones pass.

- [ ] **Step 3: Implement.**
  - `MemberChip`: when `!readOnly` and `accreditationWarning(member)` is non-null, render `<AccreditationWarningIcon level=… />` as the first item of `content`, before the name, so it reads "next to that activist". The read-only branch shows no icon.
  - `ShiftPanel`: compute `const showLegend = !readOnly && hasTeams && shift.signups.some((a) => accreditationWarning(a) !== null)` and render `<AccreditationLegend />` immediately before the `<h3>{b.title}</h3>` (Тимови) heading. Every sign-up is on the board (unassigned or in a team), so checking `signups` covers both.

- [ ] **Step 4: Run the full frontend suite.** Run: `npm test && npm run build && npm run lint`. Expected: all tests PASS; build and lint clean. If an older test looked up a chip button by an exact name string and now fails because the icon label joined the name, switch it to a regex. Don't remove the label.

- [ ] **Step 5: Check it in the browser.** Start the dev preview (`.claude/launch.json`). Open an active action with teams and set one activist to Није наручена and one to Направљена. At desktop width: red/yellow icons sit in the chips, hovering shows the exact texts, and there is no legend. At the mobile preset (375px): the legend appears above Тимови. Finish the action (or open a finished one): no icons and no legend. Take a screenshot of each width.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "feat(fe): show accreditation warnings on team board and phone legend"
```
