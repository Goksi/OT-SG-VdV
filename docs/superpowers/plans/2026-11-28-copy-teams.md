# Copy Teams Button Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a „Копирај тимове“ button directly above „Заврши акцију“ on the action detail page. It copies the action's teams to the clipboard as plain text, ready to send over Telegram to another „Општински координатор теренске кампање“.

**Architecture:** A pure formatter `formatTeamsForCopy(action)` in its own file builds the text. `ActionDetailPage` renders the button, calls `navigator.clipboard.writeText` and shows a toast. Frontend only, with no backend or API change, because `ActionDetail` already holds every shift, team and member.

**Tech Stack:** React 19 + TypeScript, Vite, Vitest + Testing Library, sonner toasts, shadcn `Button` (all in `ot-sg-vdv-fe/`).

**Spec:** The user's request (session of 2026-11-28) plus their answers to the clarifying questions, as recorded under Global Constraints. There is no separate spec file.

## Global Constraints

Decisions confirmed by the user (verbatim where they fix copy or format):

- Button label: `Копирај тимове`. Style: `variant="outline"`, `min-h-11`, like the other buttons in the row.
- Shown **only on ACTIVE actions** (never on finished ones).
- Always rendered on active actions, but **disabled when there is nothing to copy**, i.e. no team with at least one member in any shift.
- Placement: **directly above „Заврши акцију“**. On mobile (stacked column) it goes between „Обриши“ and „Заврши акцију“. On desktop (`sm:` row) it stacks above „Заврши акцију“ on the right-hand side, and „Измени“/„Обриши“ stay on the left.
- Success: `toast.success('Тимови су копирани')`. Failure (clipboard missing or rejected): `toast.error('Копирање није успело.')`.
- Separator: exactly **25** `-` characters (`'-'.repeat(25)`). Every separator has the same length. Nothing is padded.
- **Empty teams are skipped.** Teams keep their board numbers: if Тим 2 is empty, the output goes Тим 1 then Тим 3, with no renumbering.
- Team heading: `Тим N:`, from `strings.actions.team(N)` plus `:`.
- Member line: `${firstName} ${lastName}`. **No** „ (обрисан)“ suffix, **no** phone, **no** unassigned block.
- Members keep the board order (array order from the API). They are not sorted.
- Teams are ordered by `team.number` ascending, and shifts by `shift.number` ascending.
- A separator goes **before the first team and after the last team** of each shift block, and between consecutive teams.
- One-shift action: there is no shift heading. Output:
  ```
  -------------------------
  Тим 1:
  Петар Петровић
  Ана Анић
  -------------------------
  Тим 2:
  Марко Марковић
  -------------------------
  ```
- Two-shift action: each shift is its own block headed `===== Смена N =====` (using `strings.actions.detail.shiftLabel(N)`), with its own leading and trailing separator. Blocks are separated by **one empty line**. A shift with no non-empty team is **left out completely**, heading included. Output:
  ```
  ===== Смена 1 =====
  -------------------------
  Тим 1:
  Петар Петровић
  Ана Анић
  -------------------------
  Тим 2:
  Марко Марковић
  -------------------------

  ===== Смена 2 =====
  -------------------------
  Тим 1:
  Јована Јовић
  -------------------------
  ```
- Lines are joined with `\n`. There is no trailing newline after the last separator.

## Review Focus

1. **Clipboard unavailable** (plain-HTTP LAN access, an old WebView, or `navigator.clipboard` undefined): this must give the error toast, not an uncaught TypeError. Pinned in Task 2, `copyTeams_showsErrorWhenClipboardMissing`.
2. **Teams exist but are all empty**, e.g. after „+ Нови тим“: the button must be disabled, not copy an empty string. Pinned in Task 2, `copyTeams_disabledWhenOnlyEmptyTeams`.
3. **Two-shift action where only shift 2 has members:** the output must start with `===== Смена 2 =====` and have no leading blank line. Pinned in Task 1, `skipsShiftWithoutMembers`.
4. **API returns teams out of number order:** the output must still go Тим 1, Тим 2, …. Pinned in Task 1, `ordersTeamsByNumber`.
5. **Deleted activist still in a team:** the plain name is printed without „ (обрисан)“, so `memberName()` must not be reused. Pinned in Task 1, `printsDeletedMemberWithoutSuffix`.

---

### Task 1: Team text formatter

**Files:**
- Create: `ot-sg-vdv-fe/src/features/actions/copy-teams.ts`
- Test: `ot-sg-vdv-fe/src/features/actions/copy-teams.test.ts`

**Interfaces:**
- Consumes: `ActionDetail`, `ShiftView`, `TeamView`, `ActivistRef` from `@/types/api`; `strings.actions.team(n)`, `strings.actions.detail.shiftLabel(n)` from `@/i18n/strings`.
- Produces:
  - `export const TEAM_SEPARATOR: string` (`'-'.repeat(25)`)
  - `export function formatTeamsForCopy(action: ActionDetail): string`, which returns `''` when no shift has a non-empty team.

- [ ] **Step 1: Write the failing tests** in `copy-teams.test.ts`. Build fixtures inline (an `ActivistRef` factory like the one in `ActionDetailPage.test.tsx`). Tests and assertions:

```ts
const S = '-'.repeat(25)

it('formatsOneShiftAction', () => {
  // shift 1: team 1 [Петар Петровић, Ана Анић], team 2 [Марко Марковић]
  expect(formatTeamsForCopy(a)).toBe(
    [S, 'Тим 1:', 'Петар Петровић', 'Ана Анић', S, 'Тим 2:', 'Марко Марковић', S].join('\n'))
})

it('formatsTwoShiftAction', () => {
  // shift 1 as above; shift 2: team 1 [Јована Јовић]
  expect(formatTeamsForCopy(a)).toBe([
    '===== Смена 1 =====', S, 'Тим 1:', 'Петар Петровић', 'Ана Анић', S, 'Тим 2:', 'Марко Марковић', S,
    '',
    '===== Смена 2 =====', S, 'Тим 1:', 'Јована Јовић', S,
  ].join('\n'))
})

it('skipsEmptyTeamsAndKeepsNumbers', () => {
  // one shift: team 1 [Петар], team 2 [], team 3 [Марко]
  expect(formatTeamsForCopy(a)).toBe(
    [S, 'Тим 1:', 'Петар Петровић', S, 'Тим 3:', 'Марко Марковић', S].join('\n'))
})

it('skipsShiftWithoutMembers', () => {
  // two shifts: shift 1 teams [team 1 []], shift 2 team 1 [Јована]
  expect(formatTeamsForCopy(a)).toBe(['===== Смена 2 =====', S, 'Тим 1:', 'Јована Јовић', S].join('\n'))
})

it('ordersTeamsByNumber', () => {
  // one shift, teams given in API order [number 2 (Марко), number 1 (Петар)]
  expect(formatTeamsForCopy(a)).toBe(
    [S, 'Тим 1:', 'Петар Петровић', S, 'Тим 2:', 'Марко Марковић', S].join('\n'))
})

it('printsDeletedMemberWithoutSuffix', () => {
  // team 1 [{ Петар Петровић, deleted: true }]
  expect(formatTeamsForCopy(a)).toBe([S, 'Тим 1:', 'Петар Петровић', S].join('\n'))
})

it('returnsEmptyStringWhenNoMembers', () => {
  expect(formatTeamsForCopy(actionWith([{ teams: [] }]))).toBe('')
  expect(formatTeamsForCopy(actionWith([{ teams: [emptyTeam(1)] }]))).toBe('')
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/actions/copy-teams.test.ts`
Expected: FAIL, because `./copy-teams` cannot be resolved.

- [ ] **Step 3: Implement `formatTeamsForCopy(action: ActionDetail): string` in `copy-teams.ts`.** Sort copies of `shifts` and `teams` by `number` (do not mutate the input). Drop teams with `members.length === 0` and shifts left with no teams. For each shift block, emit `S`, then for each team `Тим N:` plus its members plus `S`. Add the `===== ${shiftLabel(n)} =====` heading only when `action.shifts.length > 1`. Join blocks with `'\n\n'` and lines with `'\n'`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/actions/copy-teams.test.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/features/actions/copy-teams.ts ot-sg-vdv-fe/src/features/actions/copy-teams.test.ts
git commit -m "feat(fe): format action teams as plain text for copying"
```

---

### Task 2: „Копирај тимове“ button on the action page

**Files:**
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (in `actions.detail`, after `finish`)
- Modify: `ot-sg-vdv-fe/src/features/actions/ActionDetailPage.tsx` (the active-actions button row in `Detail`)
- Test: `ot-sg-vdv-fe/src/features/actions/ActionDetailPage.test.tsx`
- Modify: `README.md` (user guide, the action-page button list near line 198): add one bullet for „Копирај тимове“.

**Interfaces:**
- Consumes: `formatTeamsForCopy(action: ActionDetail): string` from `./copy-teams` (Task 1).
- Produces: strings `strings.actions.detail.copyTeams = 'Копирај тимове'`, `copyTeamsDone = 'Тимови су копирани'`, `copyTeamsFailed = 'Копирање није успело.'`.

- [ ] **Step 1: Write the failing tests** in `ActionDetailPage.test.tsx`, reusing the existing `action()`, `marko`, `jelena` and `renderPage()` fixtures. Use `const user = userEvent.setup()`, then `vi.spyOn(navigator.clipboard, 'writeText')`, so the spy sits on user-event's clipboard stub.

```ts
it('copyTeams_writesFormattedTextAndToasts', async () => {
  // action() with shift 1 teams: [{ id: 1, number: 1, materialGiven: false, buildingTagGiven: false, members: [marko, jelena] }]
  const user = userEvent.setup()
  const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue()
  await user.click(await screen.findByRole('button', { name: 'Копирај тимове' }))
  const S = '-'.repeat(25)
  expect(write).toHaveBeenCalledWith([S, 'Тим 1:', 'Марко Марковић', 'Јелена Јовић', S].join('\n'))
  await vi.waitFor(() => expect(toast.success).toHaveBeenCalledWith('Тимови су копирани'))
})

it('copyTeams_showsErrorWhenWriteRejects', async () => {
  // same action; writeText.mockRejectedValue(new Error('denied'))
  // expect toast.error toHaveBeenCalledWith('Копирање није успело.'), toast.success not called
})

it('copyTeams_showsErrorWhenClipboardMissing', async () => {
  // after userEvent.setup(): Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
  // click → toast.error('Копирање није успело.'), no throw
})

it('copyTeams_disabledWhenNoTeams', async () => {
  // default action() (teams: [])
  expect(await screen.findByRole('button', { name: 'Копирај тимове' })).toBeDisabled()
})

it('copyTeams_disabledWhenOnlyEmptyTeams', async () => {
  // shift 1 teams: [{ number: 1, members: [] }]
  expect(await screen.findByRole('button', { name: 'Копирај тимове' })).toBeDisabled()
})

it('copyTeams_hiddenOnFinishedAction', async () => {
  // action({ status: 'FINISHED', finishedAt: '2026-12-05' }) with a non-empty team
  // after heading appears: queryByRole('button', { name: 'Копирај тимове' }) is null
})
```

Also add `'Копирај тимове'` to the list of buttons asserted absent in the existing finished/read-only test (the `for (const name of ['Заврши акцију', …])` loop near line 222).

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/actions/ActionDetailPage.test.tsx`
Expected: the new `copyTeams_*` tests FAIL because the button is not found. The existing tests still pass.

- [ ] **Step 3: Add the three strings to `strings.actions.detail`** with the exact values from the Interfaces block.

- [ ] **Step 4: Add the button in `Detail` (`ActionDetailPage.tsx`).** Compute `const teamsText = formatTeamsForCopy(action)`. Write a `copyTeams` handler that guards `navigator.clipboard?.writeText` and awaits it inside try/catch, then calls `toast.success(d.copyTeamsDone)` or `toast.error(d.copyTeamsFailed)`. Layout: wrap the copy button and the existing finish button in `<div className="flex flex-col gap-2 sm:ml-auto">`, with copy first. Move `sm:ml-auto` off the finish button onto that wrapper. The copy button is `<Button variant="outline" className="min-h-11" disabled={teamsText === ''} onClick={…}>{d.copyTeams}</Button>`.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/actions`
Expected: PASS, all tests in the folder.

- [ ] **Step 6: Run full checks**

Run: `cd ot-sg-vdv-fe; npm test; npm run lint; npx tsc -b`
Expected: all tests pass, oxlint reports 0 errors, tsc exits 0.

- [ ] **Step 7: Check the layout in the browser.** Start the dev server, open an active action with teams and check two things. At 375 px wide, the order is Измени, Обриши, Копирај тимове, Заврши акцију, all full width. On desktop, Копирај тимове sits directly above Заврши акцију on the right. Click the button and confirm the toast appears.

- [ ] **Step 8: Add the README bullet.** Under the action-page button list, add „**„Копирај тимове“**: копира све тимове (без празних) у оставу, спремно за слање општинском координатору теренске кампање преко Телеграма.“

- [ ] **Step 9: Commit**

```bash
git add ot-sg-vdv-fe/src/i18n/strings.ts ot-sg-vdv-fe/src/features/actions/ActionDetailPage.tsx ot-sg-vdv-fe/src/features/actions/ActionDetailPage.test.tsx README.md
git commit -m "feat(fe): add Копирај тимове button above Заврши акцију"
```
