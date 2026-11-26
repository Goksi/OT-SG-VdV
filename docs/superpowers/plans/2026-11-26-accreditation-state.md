# Accreditation State Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the two activist booleans `accreditationMade` / `accreditationGiven` with one four-value `accreditation` state, shown and edited as a dropdown and filterable on each state.

**Architecture:** Backend: Flyway `V6` adds `activist.accreditation` (varchar + CHECK, default `NOT_ORDERED`), backfills it from the two booleans and drops them. The entity, DTOs, filter and Specification use a new `Accreditation` enum. Frontend: one shared `LabelledSelect` (shadcn/Radix `Select`) drives both the form field and the filter-drawer control. The URL param `accreditation=<STATE>` replaces `accreditationMade` / `accreditationGiven`.

**Tech Stack:** Spring Boot 4 / Java 21, JPA Criteria, Flyway, PostgreSQL 16, Testcontainers + MockMvc ITs; React 19, TypeScript, Tailwind 4, `radix-ui` Select (`src/components/ui/select.tsx`), Vitest + RTL.

**Spec:** the user's request of 2026-11-26 plus their answers in that session. The table below restates it and is binding. Task 1 records it in the contract Decisions Log as D37.

| API value (`Accreditation`) | UI label (value)  | Shown as        |
|-----------------------------|-------------------|-----------------|
| `NOT_ORDERED` (default)     | Није наручена     | Акредитација: Није наручена |
| `ORDERED`                   | Наручена          | Акредитација: Наручена |
| `MADE`                      | Направљена        | Акредитација: Направљена |
| `GIVEN`                     | Код активисте     | Акредитација: Код активисте |

Migration of existing rows (V6):

| `accreditation_made` | `accreditation_given` | → `accreditation` |
|---|---|---|
| false | false | `NOT_ORDERED` |
| true  | false | `MADE` |
| true  | true  | `GIVEN` |
| false | true  | `GIVEN` (user decision) |

No existing row becomes `ORDERED`.

User decisions (2026-11-26):
- JSON field **`accreditation`**, values `NOT_ORDERED | ORDERED | MADE | GIVEN`. DB column `accreditation varchar(20)` with a CHECK constraint.
- **Form:** a dropdown labelled "Акредитација" with the four states. It defaults to **Није наручена** for new activists, including those created from import review.
- **Filter:** a dropdown labelled "Акредитација" with **Свеједно** (default, = no filter) plus the four states. Only one state can be picked at a time. URL/API param `accreditation=<STATE>`.
- Any state can change to any other state. No transition rules.

## Global Constraints

- Every user-facing string is Serbian Cyrillic and lives only in `ot-sg-vdv-fe/src/i18n/strings.ts`; the labels are exactly the ones in the table above.
- ot-sg-brand: tap targets `min-h-11`; usable at 375 px without horizontal scroll; select trigger full width (`w-full`) and white (`bg-white`), like the other inputs.
- `accreditation` is required in `ActivistRequest` (`@NotNull`, like `type`/`gender`): a missing value → 400 `VALIDATION_FAILED` with field `accreditation`, code `REQUIRED`. The frontend always sends it.
- Do not edit `V2__activist.sql`; the schema change is only a new `V6__activist_accreditation.sql`.
- Old params `accreditationMade` / `accreditationGiven` are removed from the API and the frontend. They are not kept as aliases.

## Review Focus

- **made=false, given=true rows** must migrate to `GIVEN`, not `NOT_ORDERED`. Pinned by `AccreditationMigrationIT.backfillsFromBooleans` (Task 1).
- **Old bookmarked URLs** such as `/aktivisti?accreditationMade=true` must load the unfiltered list, not crash or apply a stale filter. Pinned by `filter.test.ts › ignoresLegacyAccreditationParams` (Task 3).
- **Garbage `accreditation=FOO` in the URL** is ignored by the frontend (`filter.test.ts › ignoresUnknownAccreditation`). The backend answers 400 for it, like an invalid `type` (`ActivistSearchIT.unknownAccreditationIs400`).
- **Editing keeps the state:** opening an activist in state `MADE` shows Направљена, and saving without touching it sends `MADE`. Pinned by `ActivistForm.test.tsx › editKeepsAccreditation` (Task 2).
- **Import-review create** (`initial` without accreditation) submits `NOT_ORDERED`. Pinned by `ActivistForm.test.tsx › accreditationDefaultsToNotOrdered` (Task 2).

---

### Task 1: Backend — `Accreditation` state, migration, API, filter

**Files:**
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/Accreditation.java`
- Create: `ot-sg-vdv-be/src/main/resources/db/migration/V6__activist_accreditation.sql`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/Activist.java` (fields/getters/`apply`)
- Modify: `.../activist/ActivistData.java`, `ActivistService.java` (`toData`), `ActivistController.java` (`list`), `ActivistSpecs.java`
- Modify: `.../activist/dto/ActivistRequest.java`, `ActivistSummary.java`, `ActivistDetail.java`, `ActivistFilter.java`
- Create test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/AccreditationMigrationIT.java`
- Modify tests: `ActivistCrudIT.java`, `ActivistSearchIT.java`; request builders in `action/FinishActionIT.java`, `signup/ImportPreviewIT.java`, `signup/SignupIT.java`, `team/TeamIT.java`
- Modify docs: `docs/superpowers/plans/2026-11-23-vdv-poc-contract.md` (§C4 types lines ~111–115, `GET /api/activists` row ~145, Decisions Log D37), `docs/legal/privacy-policy.md:92`

**Interfaces:**
- Produces: `public enum Accreditation { NOT_ORDERED, ORDERED, MADE, GIVEN }` (in this order); `Activist.getAccreditation(): Accreditation`.
- Produces: `ActivistData(firstName, lastName, email, phone, boolean trainingCompleted, Accreditation accreditation, boolean whatsappJoined, type, facultyOrProfession, gender)`.
- Produces: `ActivistRequest`, `ActivistSummary` and `ActivistDetail` each get one field, `Accreditation accreditation`, in place of the two booleans and at the same position. In the request it is annotated `@NotNull`.
- Produces: `ActivistFilter(String q, ActivistType type, Gender gender, Boolean trainingCompleted, Accreditation accreditation, Boolean whatsappJoined)`.
- Produces (HTTP): `GET /api/activists?accreditation=NOT_ORDERED|ORDERED|MADE|GIVEN`; JSON `"accreditation": "MADE"` on summary/detail/request.

- [ ] **Step 1: Write the failing migration test** `AccreditationMigrationIT` (`@IntegrationTest`, inject `DataSource`). It runs Flyway on a separate schema so the shared `public` schema stays untouched:

```java
@Test
void backfillsFromBooleans() {
  Flyway v5 = Flyway.configure().dataSource(dataSource).schemas("accr_mig").target("5").cleanDisabled(false).load();
  v5.clean();
  v5.migrate();
  JdbcTemplate jdbc = new JdbcTemplate(dataSource);
  insert(jdbc, "+381640000001", false, false); // → NOT_ORDERED
  insert(jdbc, "+381640000002", true, false);  // → MADE
  insert(jdbc, "+381640000003", true, true);   // → GIVEN
  insert(jdbc, "+381640000004", false, true);  // → GIVEN
  Flyway.configure().dataSource(dataSource).schemas("accr_mig").target("6").load().migrate();

  assertThat(jdbc.queryForList("SELECT accreditation FROM accr_mig.activist ORDER BY phone", String.class))
      .containsExactly("NOT_ORDERED", "MADE", "GIVEN", "GIVEN");
  assertThat(jdbc.queryForObject(
          "SELECT count(*) FROM information_schema.columns WHERE table_schema = 'accr_mig' "
              + "AND column_name IN ('accreditation_made', 'accreditation_given')", Integer.class))
      .isZero();
}
```

`insert` writes a minimal `accr_mig.activist` row: names, phone, both booleans, `type 'STUDENT'`, `gender 'MALE'`, `search_first_name`/`search_last_name`. Add `@AfterEach` → `DROP SCHEMA IF EXISTS accr_mig CASCADE`. A second test, `newRowDefaultsToNotOrdered`, migrates to 6, inserts a row without `accreditation` and asserts `NOT_ORDERED`. A third, `rejectsUnknownState`, asserts that inserting `accreditation = 'FOO'` throws `DataIntegrityViolationException`.

- [ ] **Step 2: Run it to verify it fails**

Run (in `ot-sg-vdv-be`): `./mvnw verify -Dit.test=AccreditationMigrationIT -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL. There is no V6 yet, so column `accreditation` does not exist.

- [ ] **Step 3: Write `V6__activist_accreditation.sql`**

```sql
ALTER TABLE activist
    ADD COLUMN accreditation varchar(20) NOT NULL DEFAULT 'NOT_ORDERED'
        CHECK (accreditation IN ('NOT_ORDERED', 'ORDERED', 'MADE', 'GIVEN'));
-- given wins over made: (true,true) and (false,true) are both GIVEN; no existing row becomes ORDERED.
UPDATE activist
   SET accreditation = CASE WHEN accreditation_given THEN 'GIVEN'
                            WHEN accreditation_made  THEN 'MADE'
                            ELSE 'NOT_ORDERED' END;
ALTER TABLE activist DROP COLUMN accreditation_made, DROP COLUMN accreditation_given;
```

- [ ] **Step 4: Run the migration test to verify it passes.** Same command. Expected: 3 tests PASS.

- [ ] **Step 5: Update the API tests (failing first)**
  - `ActivistCrudIT` base body: replace the two `accreditation*` puts with `body.put("accreditation", "NOT_ORDERED")`.
  - New `createAndUpdateAccreditation`: POST with `"ORDERED"` → `$.accreditation == "ORDERED"`. Then PUT the same body with `"GIVEN"` → `$.accreditation == "GIVEN"`. Then GET → `"GIVEN"`. Assert `$.accreditationMade` does not exist (`jsonPath(...).doesNotExist()`).
  - `missingRequiredFields`: also `body.remove("accreditation")` (or put null) and add `"accreditation"` to the `hasItems` field list.
  - `ActivistSearchIT`: in the `save(...)` helper, pass `Accreditation.NOT_ORDERED` in the new `ActivistData` slot. Add an overload that takes an `Accreditation`. New `filtersOnEachAccreditationState`: save one activist per state (first names `N`, `O`, `M`, `G`). For each state, `param("accreditation", state.name())` returns exactly that one activist's first name, and with no param all four are returned. New `unknownAccreditationIs400`: `param("accreditation", "FOO")` gets status 400. That is the same status an invalid `type` gets; mirror whatever body assertion the existing invalid-enum test uses, or assert only `status().isBadRequest()` if there is none.
  - `FinishActionIT`, `ImportPreviewIT`, `SignupIT`, `TeamIT` builders: the flag loop becomes `List.of("trainingCompleted", "whatsappJoined")` plus `body.put("accreditation", "NOT_ORDERED")`.

Run: `./mvnw verify -Dit.test='Activist*IT' -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`
Expected: compile error or FAIL. `Accreditation` does not exist yet, and the entity still maps the dropped columns.

- [ ] **Step 6: Implement the backend change**
  - `Accreditation` enum as in Interfaces. Give it a one-line Javadoc naming the UI labels.
  - `Activist`: replace the two boolean fields with `@Enumerated(EnumType.STRING) @Column(nullable = false) private Accreditation accreditation = Accreditation.NOT_ORDERED;`. Set it in `apply`, add `getAccreditation()`, and remove `isAccreditationMade()` / `isAccreditationGiven()`.
  - `ActivistData`, the three DTOs and `ActivistService.toData`: carry `accreditation` through, as in Interfaces.
  - `ActivistFilter` / `ActivistController.list`: `@RequestParam(required = false) Accreditation accreditation` replaces the two `Boolean` params.
  - `ActivistSpecs.matching`: drop the two `flag(...)` calls. Add `if (f.accreditation() != null) and.add(cb.equal(root.get("accreditation"), f.accreditation()));` next to `type`/`gender`.

- [ ] **Step 7: Run the whole backend suite.** Run: `./mvnw verify`. Expected: BUILD SUCCESS, all unit tests and ITs pass.

- [ ] **Step 8: Update the docs**
  - Contract §C4 types: `ActivistRequest` gets `accreditation*: "NOT_ORDERED"|"ORDERED"|"MADE"|"GIVEN"` in place of the two booleans. `ActivistSummary` likewise.
  - Contract `GET /api/activists` row: the params become `q, type, gender, trainingCompleted, accreditation, whatsappJoined, …`.
  - Decisions Log, new row: `| D37 | Accreditation model | **One state** \`accreditation\`: NOT_ORDERED (default, „Није наручена") / ORDERED („Наручена") / MADE („Направљена") / GIVEN („Код активисте"); any transition allowed. V6 backfill: given→GIVEN, else made→MADE, else NOT_ORDERED. Form and filter use a dropdown; the filter takes one state (\`accreditation=<STATE>\`), Свеједно = none. Supersedes the two accreditation flags in D36 and §F3 (plan 2026-11-26-accreditation-state). |`
  - `docs/legal/privacy-policy.md:92`: the row becomes `| Accreditation status (not ordered, ordered, made, with the activist) | Yes (one of four states) |`. Keep the table's existing column shape.

- [ ] **Step 9: Commit**

```bash
git add ot-sg-vdv-be docs/superpowers/plans/2026-11-23-vdv-poc-contract.md docs/legal/privacy-policy.md
git commit -m "feat(be): single accreditation state replaces made/given flags (V6 migration, filter)"
```

---

### Task 2: Frontend — type, strings, `LabelledSelect`, form and detail page

**Files:**
- Modify: `ot-sg-vdv-fe/src/types/api.ts` (`ActivistRequest`, `ActivistSummary`, new `Accreditation`)
- Create: `ot-sg-vdv-fe/src/features/activists/accreditation.ts`
- Create: `ot-sg-vdv-fe/src/components/patterns/labelled-select.tsx`
- Create test: `ot-sg-vdv-fe/src/components/patterns/labelled-select.test.tsx`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (add `activists.accreditation`; remove `activists.form.accreditationMade/Given`)
- Modify: `ot-sg-vdv-fe/src/features/activists/ActivistForm.tsx`, `ActivistDetailPage.tsx`
- Modify tests: `ActivistForm.test.tsx`, `ActivistDetailPage.test.tsx`; fixtures in `ActivistsPage.test.tsx`, `actions/ActionDetailPage.test.tsx`, `actions/ImportReview.test.tsx`, `actions/SignupPickerSheet.test.tsx`

**Interfaces:**
- Consumes: JSON field `accreditation` from Task 1.
- Produces: `export type Accreditation = 'NOT_ORDERED' | 'ORDERED' | 'MADE' | 'GIVEN'` in `types/api.ts`. `ActivistRequest` and `ActivistSummary` get `accreditation: Accreditation` in place of the two booleans.
- Produces: in `features/activists/accreditation.ts`, `export const ACCREDITATIONS: readonly Accreditation[] = ['NOT_ORDERED', 'ORDERED', 'MADE', 'GIVEN']` and `export function isAccreditation(value: string | null): value is Accreditation`.
- Produces: `strings.activists.accreditation = { label: 'Акредитација', states: { NOT_ORDERED: 'Није наручена', ORDERED: 'Наручена', MADE: 'Направљена', GIVEN: 'Код активисте' }, chip: (state: Accreditation) => \`Акредитација: ${…states[state]}\` }`.
- Produces: `LabelledSelect<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (value: T) => void })`. It renders a visible label and a `SelectTrigger` whose accessible name is that label (`aria-labelledby`), with role `combobox`. Option values must be non-empty, because Radix Select forbids `''`.

- [ ] **Step 1: Write the failing tests**
  - `labelled-select.test.tsx › namedComboboxShowsValueAndEmitsChoice`: render with label `'Акредитација'`, value `'B'`, options A/B/C. Expect `getByRole('combobox', { name: 'Акредитација' })` to have text `'B-label'`. Click it, click `getByRole('option', { name: 'C-label' })`, and expect `onChange` to have been last called with `'C'`.
  - `ActivistForm.test.tsx`: update the fixture (`accreditation: 'NOT_ORDERED'`) and `submitsRequestAndCloses`' expected request (`accreditation: 'NOT_ORDERED'` in place of the two booleans). Add:
    - `accreditationDefaultsToNotOrdered`: render with `initial={{ firstName: 'А' }}` (the import-review shape). The combobox "Акредитација" shows `Није наручена`. Submitting a valid form sends `accreditation: 'NOT_ORDERED'`.
    - `editKeepsAccreditation`: render with an activist fixture whose `accreditation: 'MADE'`. The combobox shows `Направљена`. Submit unchanged; `onSubmit` receives `accreditation: 'MADE'`.
    - `choosingAccreditationIsSent`: open the combobox, pick `Код активисте`, submit; the request has `accreditation: 'GIVEN'`.
    - `noAccreditationSwitches`: `queryByRole('switch', { name: /Акредитација/ })` is null.
  - `ActivistDetailPage.test.tsx › showsFieldsWithTypeLabel`: with the fixture `accreditation: 'ORDERED'`, the page shows the term `Акредитација` with the value `Наручена`. Use the same term/value query style the test already uses for the other rows. The old `Акредитација направљена` / `Акредитација дата` rows are absent.
  - Other fixtures (`ActivistsPage`, `ActionDetailPage`, `ImportReview`, `SignupPickerSheet`): replace the two booleans with `accreditation: 'NOT_ORDERED'`.

Run (in `ot-sg-vdv-fe`): `npx vitest run src/components/patterns/labelled-select.test.tsx src/features/activists`
Expected: FAIL (missing module / type errors / label not found).

- [ ] **Step 2: Implement**
  - `types/api.ts`, `accreditation.ts` and `strings.ts` as in Interfaces. Delete `form.accreditationMade` / `form.accreditationGiven`. Leave `filterPanel.flags.accreditation*` alone; Task 3 removes them.
  - `labelled-select.tsx`: build on `Select`, `SelectTrigger`, `SelectValue`, `SelectContent`, `SelectItem` from `@/components/ui/select`. The label is a `<span id>` with `text-sm font-medium`, like `SegmentedChoice`. The trigger takes `className="min-h-11 w-full bg-white"`.
  - `ActivistForm.tsx`: `FlagField` / `FLAGS` keep only `trainingCompleted`, `whatsappJoined`. `Values` gets `accreditation: Accreditation`, and `initialValues` sets it to `source.accreditation ?? 'NOT_ORDERED'`. `toRequest` passes it through. Render `<LabelledSelect label={strings.activists.accreditation.label} … options={ACCREDITATIONS.map(…states)} />` directly above the switch card.
  - `ActivistDetailPage.tsx`: the two `yesNo` rows become one row, `[a.accreditation.label, a.accreditation.states[activist.accreditation]]`, at the same position.

- [ ] **Step 3: Run the tests to verify they pass.** Run: `npx vitest run src/components/patterns src/features`. Expected: PASS.

- [ ] **Step 4: Typecheck and lint.** Run: `npm run build && npm run lint`. Expected: no errors. If `filter.ts` / `api.ts` still reference `accreditationMade` / `accreditationGiven`, they only use `ActivistFilter`'s own keys and still compile; Task 3 replaces them.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe
git commit -m "feat(fe): accreditation state dropdown in activist form and detail"
```

---

### Task 3: Frontend — filter on accreditation state

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/activists/api.ts` (`ActivistFilter`)
- Modify: `ot-sg-vdv-fe/src/features/activists/filter.ts`, `ActivistFilterControls.tsx`, `ActivistsPage.tsx` (`resetFilters`)
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (remove `filterPanel.flags.accreditationMade/Given`)
- Modify tests: `filter.test.ts`, `ActivistFilterControls.test.tsx`, `ActivistsPage.test.tsx`

**Interfaces:**
- Consumes: `Accreditation`, `ACCREDITATIONS`, `isAccreditation`, `strings.activists.accreditation`, `LabelledSelect` (Task 2); API param `accreditation` (Task 1).
- Produces: `ActivistFilter` gets `accreditation?: Accreditation` in place of the two booleans. In `filter.ts`: `FLAG_KEYS = ['trainingCompleted', 'whatsappJoined'] as const`; `FilterKey = 'type' | 'gender' | 'accreditation' | FlagKey`; `export const FILTER_KEYS: readonly FilterKey[] = ['type', 'gender', 'trainingCompleted', 'accreditation', 'whatsappJoined']`. That order is also the order for display, for `activeFilters` and for the controls.
- The `ActivistFilterControls` `onChange(key, value: string | null)` contract is unchanged. Picking Свеједно emits `('accreditation', null)`.

- [ ] **Step 1: Write the failing tests**
  - `filter.test.ts`:
    - `parsesAccreditationState`: `?accreditation=ORDERED` → `{ accreditation: 'ORDERED' }`.
    - `ignoresUnknownAccreditation`: `?accreditation=FOO` → `{}`.
    - `ignoresLegacyAccreditationParams`: `?accreditationMade=true&accreditationGiven=false` → `{}`.
    - Extend `activeFiltersInFixedOrderWithLabels`: the filter `{ whatsappJoined: true, accreditation: 'GIVEN', type: 'STUDENT', trainingCompleted: false }` gives labels in the order `Студент`, `Прошао обуку: Не`, `Акредитација: Код активисте`, `WA заједница: Да`, and a count of 4.
  - `ActivistFilterControls.test.tsx`:
    - `controlsAreNamedRadioGroups`: the radiogroup list becomes `['Тип', 'Пол', 'Прошао обуку', 'WA заједница']`. Also expect `getByRole('combobox', { name: 'Акредитација' })` to have text `Свеједно`.
    - New `accreditationOptionsInOrder`: open the combobox; the option names are `['Свеједно', 'Није наручена', 'Наручена', 'Направљена', 'Код активисте']`.
    - `reflectsCurrentFilter`: with `{ accreditation: 'MADE' }`, the combobox shows `Направљена`.
    - `emitsTrueFalseAndClear`: replace the `Акредитација дата` steps. From `{ accreditation: 'GIVEN' }`, picking `Наручена` emits `('accreditation', 'ORDERED')`, and picking `Свеједно` emits `('accreditation', null)`.
  - `ActivistsPage.test.tsx`:
    - `resetKeepsSearch` route becomes `/aktivisti?q=мар&gender=MALE&accreditation=MADE`. The expected search after Поништи is still `?q=%D0%BC%D0%B0%D1%80`.
    - New `accreditationFilterSentToApi`: route `/aktivisti?accreditation=ORDERED`. Expect `activistsApi.list` to be called with `expect.objectContaining({ accreditation: 'ORDERED' })`, a chip `Акредитација: Наручена`, and `Филтери · 1`.

Run: `npx vitest run src/features/activists`
Expected: FAIL.

- [ ] **Step 2: Implement**
  - `api.ts`: change `ActivistFilter` as in Interfaces.
  - `filter.ts`: `filterFromParams` reads `params.get('accreditation')` and keeps it only if `isAccreditation`. `activeFilters` follows `FILTER_KEYS` order, labelling the accreditation entry with `strings.activists.accreditation.chip(state)`.
  - `ActivistFilterControls.tsx`: render, between the `trainingCompleted` and `whatsappJoined` segmented choices, `<LabelledSelect label={…accreditation.label} value={filter.accreditation ?? ANY} options={[{ value: ANY, label: p.any }, ...ACCREDITATIONS.map(…)]} onChange={(v) => onChange('accreditation', v === ANY ? null : v)} />`, with a module constant `const ANY = 'ANY'`. Radix Select cannot use `''`, which is why the sentinel exists.
  - `ActivistsPage.tsx` `resetFilters`: `for (const key of FILTER_KEYS) p.delete(key)`.
  - `strings.ts`: delete `filterPanel.flags.accreditationMade` / `accreditationGiven`.

- [ ] **Step 3: Run the full frontend suite.** Run: `npm test && npm run build && npm run lint`. Expected: all tests PASS; build and lint clean.

- [ ] **Step 4: Check it in the browser at 375 px and on desktop.** Start the dev stack and open `/aktivisti`. Check the drawer and the desktop panel: the Акредитација dropdown sits between Прошао обуку and WA заједница and fits at 375 px without horizontal scroll. Picking a state updates the URL, the chip and the list. Поништи clears it. In the form, Није наручена is preselected for a new activist.

- [ ] **Step 5: Update the frontend plan doc and commit.** In `docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md:76`, replace "four `Switch` rows (… "Акредитација направљена", "Акредитација дата" …)" with "an "Акредитација" dropdown (Није наручена / Наручена / Направљена / Код активисте, default Није наручена) and two `Switch` rows ("Прошао обуку", "Придружен WA заједници") — D37".

```bash
git add ot-sg-vdv-fe docs/superpowers/plans/2026-11-23-vdv-poc-frontend.md
git commit -m "feat(fe): filter activists by accreditation state"
```
