# Accreditation actions on the team board — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** From the action screen's team board, a coordinator can tap a warned activist and either mark a MADE accreditation as GIVEN (yellow) or put a NOT_ORDERED activist on the shared accreditation order draft (red).

**Architecture:** Frontend-only. The existing tap-to-move bottom sheet (`MoveSheet`) gets one optional accreditation button under the name, above the move description. `TeamBoard` decides which button (if any) to show; `ShiftPanel` owns the mutations: "given" re-reads the activist and re-saves it through the existing full `PUT /api/activists/{id}`; "add to draft" uses the existing `POST /api/accreditation-orders/draft`.

**Tech Stack:** React 19 + TypeScript, TanStack Query, shadcn/ui (vaul Drawer), sonner toasts, Vitest + Testing Library. Run everything from `ot-sg-vdv-fe/`.

**Spec:** No separate spec file. The requirements are the user's request plus the decisions they made while this plan was written (2026-12-04):

1. The button lives **inside the existing move sheet**, directly **under the activist's name and above the „Изаберите тим у који желите да преместите активисту.“ text** (and so above the team buttons), separated from that text by a divider. (Changed by the user on 2026-12-04 after seeing it: below the text it read as a move target.)
2. Yellow (`MADE`) → button **„Акредитација дата активисти“** → accreditation becomes `GIVEN`, by **reusing the full PUT** (GET the activist, send it back with `accreditation: 'GIVEN'`). No backend change.
3. If the freshly fetched activist is **no longer `MADE`**, do **not** save; show an error toast and refresh the board.
4. Red (`NOT_ORDERED`) → button **„Додај акредитацију за наручивање“** → activist is added to the accreditation order draft.
5. A red activist **already on the draft** shows a **disabled „Већ на списку“** instead (same text as the order page).
6. Clicking acts **at once** (no confirm dialog): the sheet closes and a success toast appears.
7. Success toasts: GIVEN → **„Акредитација је означена као дата.“**; draft → **„Активиста је додат на списак за наручивање.“**
8. Above the accreditation button, a short muted state sentence (user choice 2026-12-04): yellow „Акредитација је направљена, али још није дата активисти.“; red „Акредитација није наручена.“; red already on the draft „Акредитација није наручена. Активиста је већ на списку за наручивање.“

## Global Constraints

- All user-facing copy goes in `src/i18n/strings.ts` (Cyrillic), never inline in components.
- Touch targets keep `min-h-11`, like every other button in the sheet.
- No accreditation button on a read-only board (finished action): the warnings are already hidden there, so the sheet is not rendered at all.
- Error toasts use `errorMessage(e)` from `@/lib/api`, except the stale-state case (constraint 3), which has its own text.
- Commit messages follow the repo's conventional style and end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Stale state between GET and PUT** — someone moved the activist off `MADE` (e.g. back to `NOT_ORDERED`) after the board loaded: nothing is saved, toast „Стање акредитације се променило. Освежите страницу.“, board refetched. Pinned in Task 1 (`markGiven_staleStateDoesNotPut`) and Task 3.
2. **Round-tripping the activist through PUT must not change other fields** — phone comes back as stored E.164 (`+381…`), `email`/`facultyOrProfession` may be `null`; the request must carry them unchanged (the backend's `PhoneNormalizer` accepts a leading `+`). Pinned in Task 1 (`toActivistRequest_copiesEveryFieldAndOverridesAccreditation`).
3. **Already on the draft** — the board must read the shared draft, so a red activist added by another coordinator (or a moment ago from this sheet) shows the disabled „Већ на списку“. While the draft is loading or failed to load, the add button is shown enabled (adding is idempotent on the backend). Pinned in Task 2 and Task 3.
4. **Soft-deleted member still on the board** (stale cache; the backend drops deleted activists from active shifts) — the warning icon still shows today, but there is **no** accreditation button for a deleted member, because both GET and draft-add would 404. Pinned in Task 2 (`deletedMemberGetsNoAccreditationButton`).
5. **Double tap / in-flight mutation** — the sheet closes on click, so a second click can only come from reopening it; while either mutation is pending the accreditation button is disabled. Pinned in Task 2 (`accreditationButtonDisabledWhileBusy`).

---

### Task 1: `useMarkAccreditationGiven` hook

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/activists/api.ts`
- Test: `ot-sg-vdv-fe/src/features/activists/api.test.tsx`

**Interfaces:**
- Consumes: existing `activistsApi.get`, `activistsApi.update`, `useOnSaved()` (private helper in the same file), `queryKeys.accreditationDraft`, `queryKeys.actionAll`.
- Produces:
  - `export function toActivistRequest(detail: ActivistDetail, accreditation: Accreditation): ActivistRequest`
  - `export class AccreditationChangedError extends Error {}`
  - `export function useMarkAccreditationGiven(): UseMutationResult<ActivistDetail, unknown, number>` — variable is the activist id.

- [ ] **Step 1: Write the failing tests** (in `api.test.tsx`, follow the file's existing `vi.spyOn(api, …)` / `createTestQueryClient` style)

```ts
it('toActivistRequest_copiesEveryFieldAndOverridesAccreditation', () => {
  const detail: ActivistDetail = {
    id: 7, firstName: 'Ана', lastName: 'Анић', phone: '+381641234567', email: null,
    type: 'CITIZEN', gender: 'FEMALE', facultyOrProfession: null, trainingCompleted: true,
    accreditation: 'MADE', whatsappJoined: true, actionCount: 2, participations: [],
  }
  expect(toActivistRequest(detail, 'GIVEN')).toEqual({
    firstName: 'Ана', lastName: 'Анић', phone: '+381641234567', email: null,
    type: 'CITIZEN', gender: 'FEMALE', facultyOrProfession: null, trainingCompleted: true,
    accreditation: 'GIVEN', whatsappJoined: true,
  })
})

it('markGiven_getsThenPutsGiven', async () => {
  vi.spyOn(activistsApi, 'get').mockResolvedValue({ ...detail, accreditation: 'MADE' })
  const update = vi.spyOn(activistsApi, 'update').mockResolvedValue({ ...detail, accreditation: 'GIVEN' })
  // renderHook(useMarkAccreditationGiven) → mutateAsync(7)
  expect(update).toHaveBeenCalledExactlyOnceWith(7, toActivistRequest(detail, 'GIVEN'))
})

it('markGiven_staleStateDoesNotPut', async () => {
  vi.spyOn(activistsApi, 'get').mockResolvedValue({ ...detail, accreditation: 'NOT_ORDERED' })
  const update = vi.spyOn(activistsApi, 'update')
  // mutateAsync(7) rejects
  await expect(result.current.mutateAsync(7)).rejects.toBeInstanceOf(AccreditationChangedError)
  expect(update).not.toHaveBeenCalled()
  // and ['action', 5] seeded in the query client is now invalidated
})

it('markGiven_successInvalidatesActionAndDraft', async () => {
  // seed ['action', 5] and ['accreditationDraft']; after success both are invalidated
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/features/activists/api.test.tsx`
Expected: FAIL — `toActivistRequest` / `useMarkAccreditationGiven` / `AccreditationChangedError` not exported.

- [ ] **Step 3: Implement in `features/activists/api.ts`**

`toActivistRequest` picks exactly the ten `ActivistRequest` fields from the detail and replaces `accreditation`. `useMarkAccreditationGiven`'s `mutationFn(id)`: `get(id)`; if `accreditation !== 'MADE'` throw `new AccreditationChangedError()`; else `update(id, toActivistRequest(detail, 'GIVEN'))`. `onSuccess`: same as `useUpdateActivist` (call `useOnSaved()` result, invalidate `accreditationDraft`). `onError`: if `AccreditationChangedError`, invalidate `queryKeys.actionAll` so the board shows the real state.

- [ ] **Step 4: Run to verify they pass**

Run: `npx vitest run src/features/activists/api.test.tsx`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/features/activists/api.ts ot-sg-vdv-fe/src/features/activists/api.test.tsx
git commit -m "feat(fe): hook to mark a MADE accreditation as GIVEN"
```

---

### Task 2: Accreditation button in the move sheet

**Files:**
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (`actions.board`)
- Modify: `ot-sg-vdv-fe/src/features/actions/team-board/MoveSheet.tsx`
- Modify: `ot-sg-vdv-fe/src/features/actions/team-board/TeamBoard.tsx`
- Test: `ot-sg-vdv-fe/src/features/actions/team-board/TeamBoard.test.tsx`

**Interfaces:**
- Consumes: `accreditationWarning(a)` from `./accreditation-warning`; `strings.accreditationOrders.alreadyOnList`.
- Produces:
  - Strings under `strings.actions.board`:
    `markGiven: 'Акредитација дата активисти'`, `addToOrder: 'Додај акредитацију за наручивање'`, `markedGiven: 'Акредитација је означена као дата.'`, `addedToOrder: 'Активиста је додат на списак за наручивање.'`, `accreditationChanged: 'Стање акредитације се променило. Освежите страницу.'`
  - `MoveSheet` new optional prop `accreditationAction?: { text: string; label: string; disabled: boolean; onClick: () => void }` — rendered as an outline `min-h-11` button first in the button column, followed by a `Separator`, then the team buttons.
  - `TeamBoard` new props: `drafted: ReadonlySet<number>`, `accreditationBusy: boolean`, `onMarkGiven: (activistId: number) => void`, `onAddToOrder: (activistId: number) => void`.

- [ ] **Step 1: Write the failing tests** (new `describe('accreditation button')` in `TeamBoard.test.tsx`; extend `setup()` with `drafted` (default `new Set()`), `accreditationBusy` (default `false`) and `vi.fn()` handlers `onMarkGiven`, `onAddToOrder`)

```ts
it('yellowMemberCanMarkGiven', async () => {
  const h = setup({ shift: withMembers({ ...marko, accreditation: 'MADE' }, jelena, petar) })
  await userEvent.click(chip(/Марко Марковић/))
  const sheet = await screen.findByRole('dialog')
  await userEvent.click(within(sheet).getByRole('button', { name: 'Акредитација дата активисти' }))
  expect(h.onMarkGiven).toHaveBeenCalledExactlyOnceWith(1)
  await vi.waitFor(() => expect(sheet).toHaveAttribute('data-state', 'closed'))
})

it('redMemberCanBeAddedToOrder', async () => {
  // NOT_ORDERED → button 'Додај акредитацију за наручивање' → onAddToOrder(1), sheet closes
})

it('redMemberAlreadyDraftedShowsDisabledAlreadyOnList', async () => {
  // drafted: new Set([1]) → button 'Већ на списку' is disabled; no 'Додај акредитацију…' button
})

it('noAccreditationButtonForOrderedOrGiven', async () => {
  // ORDERED and GIVEN: neither button text is in the sheet; team buttons still are
})

it('deletedMemberGetsNoAccreditationButton', async () => {
  // { ...marko, deleted: true, accreditation: 'MADE' } → no 'Акредитација дата активисти'
})

it('accreditationButtonDisabledWhileBusy', async () => {
  // accreditationBusy: true, MADE → 'Акредитација дата активисти' is disabled
})

it('accreditationButtonComesBeforeTeamButtons', async () => {
  // MADE: within(sheet).getAllByRole('button')[0] has name 'Акредитација дата активисти'
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/features/actions/team-board/TeamBoard.test.tsx`
Expected: FAIL — buttons not found (and TS errors on the new props).

- [ ] **Step 3: Implement**

Add the strings. In `MoveSheet`, render `accreditationAction` above the targets with a `Separator` (from `@/components/ui/separator`) between. In `TeamBoard`, derive the action from `moving`: `null` if `moving.deleted` or no warning; `yellow` → `{ label: b.markGiven, disabled: accreditationBusy, onClick: onMarkGiven(id) + close }`; `red` and `drafted.has(id)` → `{ label: alreadyOnList, disabled: true, onClick: noop }`; `red` otherwise → `{ label: b.addToOrder, disabled: accreditationBusy, onClick: onAddToOrder(id) + close }`. Close = `setOpen(false)`, same as `onChoose`.

- [ ] **Step 4: Run to verify they pass, and the old board tests still pass**

Run: `npx vitest run src/features/actions/team-board`
Expected: PASS (all, including the existing `accreditation warnings` block)

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/i18n/strings.ts ot-sg-vdv-fe/src/features/actions/team-board
git commit -m "feat(fe): accreditation button in the team board move sheet"
```

---

### Task 3: Wire the mutations in `ShiftPanel`

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/accreditation-orders/api.ts`
- Modify: `ot-sg-vdv-fe/src/features/actions/ShiftPanel.tsx`
- Test: `ot-sg-vdv-fe/src/features/actions/ActionDetailPage.test.tsx`

**Interfaces:**
- Consumes: `useMarkAccreditationGiven`, `AccreditationChangedError` (Task 1); `TeamBoard` props and `strings.actions.board.{markedGiven, addedToOrder, accreditationChanged}` (Task 2); existing `useAddToDraft`.
- Produces: `useAccreditationDraft(options?: { enabled?: boolean })` — default stays enabled, so `AccreditationOrdersPage` is unchanged.

- [ ] **Step 1: Write the failing tests** (in the existing teams `describe` of `ActionDetailPage.test.tsx`; mock `activistsApi.get/update` and `accreditationOrdersApi.draft/add` with `vi.spyOn`, like the file already does for `actionsApi`)

```ts
it('markGivenPutsGivenAndToasts', async () => {
  // team member marko with accreditation 'MADE'; activistsApi.get → detail MADE; update resolves
  // tap chip → 'Акредитација дата активисти'
  // expect update called with (1, objectContaining({ accreditation: 'GIVEN' }))
  // expect toast.success called with 'Акредитација је означена као дата.'
})

it('markGivenStaleStateShowsChangedToast', async () => {
  // activistsApi.get → detail with accreditation 'ORDERED'
  // expect update not called; toast.error('Стање акредитације се променило. Освежите страницу.')
})

it('addToOrderPostsDraftAndToasts', async () => {
  // marko 'NOT_ORDERED', draft [] → tap 'Додај акредитацију за наручивање'
  // expect accreditationOrdersApi.add called with [1]; toast.success('Активиста је додат на списак за наручивање.')
})

it('draftedMemberShowsAlreadyOnList', async () => {
  // draft resolves [{ activistId: 1, … }] → sheet shows disabled 'Већ на списку'
})

it('addToOrderErrorShowsToast', async () => {
  // add rejects ApiError ACCREDITATION_NOT_ORDERABLE → toast.error(strings.errors.ACCREDITATION_NOT_ORDERABLE)
})

it('finishedActionDoesNotLoadDraft', async () => {
  // status FINISHED with teams → accreditationOrdersApi.draft not called
})
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx vitest run src/features/actions/ActionDetailPage.test.tsx`
Expected: FAIL — `TeamBoard` handlers not wired / draft not loaded.

- [ ] **Step 3: Implement**

`useAccreditationDraft` passes `enabled` through to `useQuery`. In `ShiftPanel`: `useAccreditationDraft({ enabled: !readOnly && hasTeams })`; `drafted = new Set(draft.data?.map((e) => e.activistId) ?? [])`; `markGiven = useMarkAccreditationGiven()`, `addToDraft = useAddToDraft()`; pass `accreditationBusy={markGiven.isPending || addToDraft.isPending}`. `onMarkGiven`: `markGiven.mutate(id, { onSuccess: () => toast.success(b.markedGiven), onError: (e) => toast.error(e instanceof AccreditationChangedError ? b.accreditationChanged : errorMessage(e)) })`. `onAddToOrder`: `addToDraft.mutate([id], { onSuccess: () => toast.success(b.addedToOrder), ...fail })`.

- [ ] **Step 4: Run the whole frontend suite, lint and build**

Run: `npm test; npm run lint; npm run build`
Expected: all tests PASS, oxlint reports no errors, `tsc -b && vite build` succeeds.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/features/accreditation-orders/api.ts ot-sg-vdv-fe/src/features/actions/ShiftPanel.tsx ot-sg-vdv-fe/src/features/actions/ActionDetailPage.test.tsx
git commit -m "feat(fe): mark accreditation given / add to order from the team board"
```

---

### Task 4: Coordinator guide (README „Упутство за координаторе“)

**Files:**
- Modify: `README.md` — new subsection **6.6 Акредитације у тимовима** after 6.5 (before the `---` that precedes „## 7. Завршетак акције“); one added sentence at the end of **8.2 Додавање активиста**.
- Create: `docs/uputstvo/slike/49-akreditacija-data.png`, `docs/uputstvo/slike/49b-akreditacija-narucivanje.png`

**Interfaces:**
- Consumes: the finished UI and exact button/toast texts from Tasks 2–3.

- [ ] **Step 1: Write section 6.6** in the guide's existing voice (formal „Ви“, imperative, bold UI labels in „…“). It must say:
  - On a team board of an action that isn't finished, a triangle next to a name marks accreditation: **црвени** = „Акредитација није наручена“, **жути** = „Понети акредитацију“ (accreditation is made, bring it to the action). On a phone the key is shown above the teams.
  - Tap the name: above the team list is one extra button.
  - Yellow → **„Акредитација дата активисти“**: accreditation becomes „Код активисте“ and the triangle disappears. If someone changed the accreditation meanwhile, the app says so and nothing changes.
  - Red → **„Додај акредитацију за наручивање“**: the activist goes onto the list on the **Акредитације** page (link to [8.2](#82-додавање-активиста)). If already on it, the button reads **„Већ на списку“** and can't be tapped. The red triangle stays until the accreditation is ordered (8.4).
  - Both images in one `<p>` block, `width="260"`, like 6.1.

- [ ] **Step 2: Add to the end of 8.2:** one sentence that activists can also be added from the team board of an action (link to [6.6](#66-акредитације-у-тимовима)).

- [ ] **Step 3: Take the two screenshots**
  Start `vdv-backend` and `vdv-frontend` from `.claude/launch.json` (preview tools). The user signs in with Google in the browser pane — do not enter credentials. Set the viewport to 390×844 and capture from the Browser pane so the PNGs are **280×605** (the user's choice, instead of 780×1688). Use an ACTIVE action with teams where one member is „Направљена“ and one „Није наручена“ (set via activist edit). Capture the open move sheet for each. Use fake demo names only (e.g. the Марко Марковић / Јелена Јовић style of the tests), never real activists' data.

- [ ] **Step 4: Verify**
  Run: `file docs/uputstvo/slike/49*.png` → both `280 x 605`. Open README.md preview: both images render, the anchors `#66-акредитације-у-тимовима` and `#82-додавање-активиста` resolve, and the table of contents needs no change (6.x subsections aren't listed there — check lines 10–20).

- [ ] **Step 5: Commit**

```bash
git add README.md docs/uputstvo/slike/49-akreditacija-data.png docs/uputstvo/slike/49b-akreditacija-narucivanje.png
git commit -m "docs: accreditation buttons on the team board in coordinator guide"
```
