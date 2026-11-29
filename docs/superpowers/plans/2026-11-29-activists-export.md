# Activists Export Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an „Експортуј активисте“ button that downloads an `.xlsx` filled from `ot-sg-vdv-be/src/main/resources/export-template.xlsx`. It holds every live activist (name, surname, phone, email) and how many shifts each one did on each of the template's dates. An option limits it to activists whose action count is above 0.

**Architecture:** Backend: a pure Apache POI class `ActivistExportWorkbook` opens the template, fills the `{user}`/`{time}` header, writes one row per activist, and resizes `Table_1`. `ActivistExportService` loads the data (live activists plus per-date shift counts from `participation`) and formats the header and file name. `ActivistExportController` serves `GET /api/activists/export`. Frontend: an `api.download` helper returns the file as a blob, `ExportActivistsDialog` offers the checkbox, and `ActivistsPage` places the button.

**Tech Stack:** Spring Boot 4.2 / Java 21, Spring Data JPA, Apache POI `poi-ooxml` (new), JUnit 5 + AssertJ + Testcontainers (`*IT`); React 19 + TypeScript, Vitest + Testing Library, shadcn `Dialog`/`Checkbox`/`Button`, sonner.

**Spec:** The user's request (session of 2026-11-29) plus their answers to the clarifying questions, recorded under Global Constraints. There is no separate spec file.

## Global Constraints

The template (verified by unzipping it):
- `B1` (merged `B1:C2`) holds the text `Експорт из ВдВ апликације\nОд стране: {user}\nВреме: {time}`. The logo is anchored at `A1` (merged `A1:A4`).
- `E4:AD4` is merged and says `Број смена по дану`.
- Row 5 holds the headers `A5` Име, `B5` Презиме, `C5` Број телефона, `D5` Мејл, then `E5..AD5`: 26 **text** cells `30.11.2026` … `25.12.2026` (format `dd.MM.yyyy`).
- Rows 6–100 are styled empty data rows (`C` uses style 5, the other columns style 4; height 19.5). `Table_1` covers `A6:AD100` with `headerRowCount="0"`.

Decisions confirmed by the user:
- **Date columns come from the template.** Read the dates from `E5..AD5` at runtime (do not hard-code them in Java). Shifts on any other date are not written. Row 5 and `E4:AD4` are not changed.
- **A cell counts shifts from FINISHED actions:** the number of `participation` rows for (activist, `action.action_date`). A double shift on one day counts 2. This is the same unit as `activist.action_count`.
- **Write nothing in the cell when the count is 0** (leave it as the template's blank, styled cell). When the count is above 0, write it as a numeric cell.
- **Search text and list filters are ignored.** The only option is „only activists with action count > 0“, which means `activist.action_count > 0` (all-time, so an activist whose shifts all fall outside the template dates still appears, with an empty row).
- **Soft-deleted activists are never exported.**
- Rows are sorted by last name, then first name (`searchLastName`, `searchFirstName`, `id`, the same order as `ActivistService.SORT_BY_NAME`).
- Phone is written exactly as stored (E.164, e.g. `+381641234567`). Email is left blank when null.
- `{user}` = the initiator's `AppUser.displayName`. `{time}` = the request time in `Europe/Belgrade`, pattern `dd.MM.yyyy. HH:mm` (e.g. `29.11.2026. 14:35`).
- **Grow and shrink:** past row 100, new rows copy row 6's cell styles and height. `Table_1` is resized to exactly the written rows, and template rows below the last written row are removed. With 0 activists, row 6 stays as one empty table row (`A6:AD6`), because a table needs at least one row.
- **Access:** the same as the rest of `/api/activists/**`, i.e. active coordinators and administrators (already enforced by `SecurityConfig`, no change).
- File name: `stari-grad-aktivisti-eksport-<yyyy-MM-dd-HHmm>.xlsx`, Belgrade time (e.g. `stari-grad-aktivisti-eksport-2026-11-29-1435.xlsx`).
- Library: Apache POI `org.apache.poi:poi-ooxml`, the latest 5.x on Maven Central at implementation time, pinned as `<poi.version>` in `<properties>` like `libphonenumber.version`.
- UI: the button label is `Експортуј активисте` (`variant="outline"`, `min-h-11`, lucide `Download` icon). It opens a dialog with a checkbox and an `Експортуј` confirm button.
  - **Mobile/tablet (`< lg`):** in the same row as the „Филтери“ button, to its right (`flex flex-wrap gap-2`).
  - **Desktop (`lg+`):** at the bottom of the „Филтери“ side card, under „Поништи“, full width. The export belongs with the list controls, and the card already sits on the left beside the list.

Copy proposed in this plan (the user did not dictate it, so the review should confirm it):
- Dialog title `Експорт активиста`; description `Табела са именом, презименом, телефоном, мејлом и бројем смена по дану.`
- Checkbox `Само активисти са бар једном акцијом`, **unchecked by default**.
- Buttons `Откажи` / `Експортуј`. While the download runs, the confirm button is disabled and shows `Експортујем…`.
- On success the dialog closes with no toast, since the browser's download is the feedback. On failure: `toast.error(errorMessage(e))` and the dialog stays open.

## Review Focus

1. **More than 95 activists:** rows 101+ must look like the template rows and stay inside `Table_1`, or Excel reports the file as corrupt or shows unstyled rows. Pinned in Task 2, `growsPastTemplateRowsWithStylesAndTable`.
2. **No activists at all** (empty DB, or the checkbox on with nobody active): the file must still open, with the table at `A6:AD6`. Pinned in Task 2, `emptyExportKeepsOneTableRow`.
3. **Shifts on a date not in the template** (e.g. 29.11.2026 or 2027): they must be ignored, not crash and not land in a wrong column. Pinned in Task 2, `ignoresDatesOutsideTemplate`.
4. **Activist in a team of an action that is not finished yet:** must not be counted (no `participation` row exists until finish). Pinned in Task 3, `export_ignoresUnfinishedActions`.
5. **Download failure on the phone** (session expired → 401, or a network error): the user must get the error toast, not a silent no-op or a saved JSON file named `.xlsx`. Pinned in Task 4, `download_throwsApiErrorOnFailure`, and Task 5, `export_showsErrorToastAndStaysOpen`.

---

### Task 1: Data queries for the export

**Files:**
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/ActivistRepository.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/action/ParticipationRepository.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/action/ShiftCountByDate.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportQueriesIT.java`

**Interfaces:**
- Produces:
  - `List<Activist> ActivistRepository.findLiveForExport(boolean onlyWithActions)`: JPQL `where a.deletedAt is null and (:onlyWithActions = false or a.actionCount > 0) order by a.searchLastName, a.searchFirstName, a.id`.
  - `record ShiftCountByDate(long activistId, LocalDate date, long shifts)` in `tech.goksi.vdv.action`.
  - `List<ShiftCountByDate> ParticipationRepository.countShiftsByActivistAndDate()`: JPQL constructor expression `select new tech.goksi.vdv.action.ShiftCountByDate(p.activistId, a.date, count(p)) from Participation p join p.action a where a.status = tech.goksi.vdv.action.ActionStatus.FINISHED group by p.activistId, a.date`.

- [ ] **Step 1: Write the failing tests** (`@IntegrationTest`, `TRUNCATE action, activist CASCADE` in `@BeforeEach`). Seed with `JdbcTemplate` inserts into `activist`, `action` (`status='FINISHED', finished_at=now()` or `'ACTIVE'` with null `finished_at`, per the CHECK in `V3`), `shift` and `participation`. Set `action_count` directly in SQL, since it is not insertable through JPA.

```java
@Test void findLiveForExport_sortsByLastThenFirstName()      // Петровић Ана, Јовић Марко, Петровић Јована → Јовић Марко, Петровић Ана, Петровић Јована
@Test void findLiveForExport_excludesDeleted()               // deleted_at set → not returned for either flag value
@Test void findLiveForExport_onlyWithActionsFiltersZero()    // counts 0 and 2: false → both, true → only the one with 2
@Test void countShifts_groupsByActivistAndDate()             // A in shifts 1+2 of a FINISHED action on 2026-12-01, plus shift 1 on 2026-12-03
                                                              // → contains exactly (A, 2026-12-01, 2), (A, 2026-12-03, 1)
@Test void countShifts_ignoresActiveActions()                // participation row on an ACTIVE action → empty list
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ot-sg-vdv-be; ./mvnw -q verify -Dit.test=ActivistExportQueriesIT -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`
Expected: compilation FAIL, because `findLiveForExport` / `ShiftCountByDate` do not exist.

- [ ] **Step 3: Add the record and both repository methods** with the signatures above.

- [ ] **Step 4: Run the tests to verify they pass** (same command). Expected: 5 tests PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/ActivistRepository.java ot-sg-vdv-be/src/main/java/tech/goksi/vdv/action/ParticipationRepository.java ot-sg-vdv-be/src/main/java/tech/goksi/vdv/action/ShiftCountByDate.java ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportQueriesIT.java
git commit -m "feat(be): queries for the activists export"
```

---

### Task 2: Fill the xlsx template (Apache POI)

**Files:**
- Modify: `ot-sg-vdv-be/pom.xml` (add `<poi.version>` and the `poi-ooxml` dependency)
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportRow.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportWorkbook.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportWorkbookTest.java` (plain unit test, no Spring)

The template is already staged (`git status` shows `A ot-sg-vdv-be/src/main/resources/export-template.xlsx`) and is committed with this task.

**Interfaces:**
- Produces:
  - `public record ActivistExportRow(String firstName, String lastName, String phone, String email, Map<LocalDate, Integer> shiftsByDate)`. `email` may be null, and `shiftsByDate` is never null (it may be empty).
  - `public final class ActivistExportWorkbook` with `public static final String TEMPLATE = "export-template.xlsx"` (classpath) and `public byte[] render(String user, String time, List<ActivistExportRow> rows)`.

Template constants (private, in `ActivistExportWorkbook`): header cell `B1`, date header row index 4 (row 5), first date column index 4 (`E`), last column index 29 (`AD`), first data row index 5 (row 6), date pattern `dd.MM.yyyy`, table name `Table_1`.

- [ ] **Step 1: Write the failing tests.** Each test renders, then reopens the bytes with `new XSSFWorkbook(new ByteArrayInputStream(bytes))`. Helper `row(first, last, phone, email, Map.of(...))`.

```java
@Test void replacesUserAndTimePlaceholders() {
  // render("Петар Петровић", "29.11.2026. 14:35", List.of())
  assertThat(cell("B1").getStringCellValue())
      .isEqualTo("Експорт из ВдВ апликације\nОд стране: Петар Петровић\nВреме: 29.11.2026. 14:35");
}
@Test void writesPersonColumnsFromRow6() {
  // rows: (Марко, Марковић, +381641234567, marko@example.com), (Ана, Анић, +381601112223, null)
  // A6="Марко" B6="Марковић" C6="+381641234567" D6="marko@example.com"; A7="Ана", D7 blank (null or CellType.BLANK)
}
@Test void writesShiftCountsUnderMatchingDateColumns() {
  // shiftsByDate {2026-11-30: 1, 2026-12-01: 2, 2026-12-25: 1}
  // E6 numeric 1.0, F6 numeric 2.0, AD6 numeric 1.0, G6..AC6 blank
}
@Test void leavesZeroCountsBlank() {
  // {2026-12-02: 0} → G6 blank
}
@Test void ignoresDatesOutsideTemplate() {
  // {2026-11-29: 3, 2027-01-10: 1} → E6..AD6 all blank, no exception
}
@Test void keepsRowStyles() {
  // C6.getCellStyle().getIndex() == template C6 style index; A6 likewise (compare against a freshly opened template)
}
@Test void growsPastTemplateRowsWithStylesAndTable() {
  // 120 rows → sheet.getRow(124) (row 125) exists, A125/C125 style index == template A6/C6, height == template row 6 height
  // table("Table_1").getArea().formatAsString() == "A6:AD125"; sheet.getLastRowNum() == 124
}
@Test void shrinksTableToWrittenRows() {
  // 3 rows → table area "A6:AD8"; sheet.getLastRowNum() == 7
}
@Test void emptyExportKeepsOneTableRow() {
  // 0 rows → table area "A6:AD6"; row 6 exists and is blank; sheet.getLastRowNum() == 5
}
@Test void keepsLogoAndHeaderMerges() {
  // drawing patriarch has 1 XSSFPicture; merged regions still include A1:A4, B1:C2, E4:AD4; E5 == "30.11.2026"
}
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ot-sg-vdv-be; ./mvnw -q test -Dtest=ActivistExportWorkbookTest`
Expected: compilation FAIL (`ActivistExportWorkbook` / POI classes missing).

- [ ] **Step 3: Add `poi-ooxml` to `pom.xml`** (`<poi.version>` property + dependency, compile scope).

- [ ] **Step 4: Implement `ActivistExportRow` and `ActivistExportWorkbook.render`.** Approach:
  - Load the template with `new ClassPathResource(TEMPLATE).getInputStream()` into an `XSSFWorkbook` (try-with-resources), then sheet 0.
  - Build `Map<LocalDate, Integer> columnByDate` by parsing each `E5..AD5` string with `dd.MM.yyyy`. Skip cells that do not parse, so a template edit cannot crash the export.
  - `B1`: `setCellValue(value.replace("{user}", user).replace("{time}", time))`.
  - Capture row 6's cell styles (per column 0..29) and height *before* writing anything.
  - For row i, take `sheet.getRow(5 + i)`, or `createRow` and apply the captured styles/height to columns 0..29. Write A–D (skip D when email is null). For each `(date, n)` with `n > 0` and `columnByDate` containing `date`, call `setCellValue(n)`.
  - Remove rows from `5 + max(rows.size(), 1)` through the template's last row (`sheet.removeRow`).
  - `table.setArea(new AreaReference("A6:AD" + (5 + max(rows.size(), 1)), SpreadsheetVersion.EXCEL2007))`.
  - Write to a `ByteArrayOutputStream`. Wrap an `IOException` in `UncheckedIOException`.

- [ ] **Step 5: Run the tests to verify they pass** (same command). Expected: 10 tests PASS. Also open one generated file in Excel/LibreOffice once by hand: write 120 rows to a temp file from a scratch test, check it opens without a repair prompt, then delete the scratch code.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-be/pom.xml ot-sg-vdv-be/src/main/resources/export-template.xlsx ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportWorkbookTest.java
git commit -m "feat(be): fill the activists export template with Apache POI"
```

---

### Task 3: Export service and `GET /api/activists/export`

**Files:**
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportService.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportController.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/config/ClockConfig.java` (`@Bean Clock clock()` returning `Clock.systemUTC()`)
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportIT.java`

**Interfaces:**
- Consumes: `ActivistRepository.findLiveForExport(boolean)`, `ParticipationRepository.countShiftsByActivistAndDate()` (Task 1); `ActivistExportWorkbook.render(String, String, List<ActivistExportRow>)` (Task 2); `AppUserRepository.findById`; `AppUserPrincipal` via `@AuthenticationPrincipal`.
- Produces:
  - `public record ActivistExport(String fileName, byte[] content)` (nested in the service or its own file in the same package).
  - `ActivistExportService.export(long userId, boolean onlyWithActions): ActivistExport`, `@Transactional(readOnly = true)`, constructor-injected `Clock`. Uses `ZoneId.of("Europe/Belgrade")`, header pattern `dd.MM.yyyy. HH:mm`, and file name `"stari-grad-aktivisti-eksport-" + yyyy-MM-dd-HHmm + ".xlsx"`.
  - `GET /api/activists/export?onlyWithActions={boolean, default false}` → `200`, `Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`, `Content-Disposition: attachment; filename="<fileName>"` (build it with `ContentDisposition.attachment().filename(fileName)`).

- [ ] **Step 1: Write the failing tests** (`@IntegrationTest`; seed like Task 1; read the body with `XSSFWorkbook` from `andReturn().getResponse().getContentAsByteArray()`).

```java
@Test void export_returnsXlsxAttachment()
  // 200; content type as above; Content-Disposition matches
  // ^attachment; filename="stari-grad-aktivisti-eksport-\d{4}-\d{2}-\d{2}-\d{4}\.xlsx"$
@Test void export_headerNamesInitiatorAndTime()
  // B1 contains "Од стране: " + coordinator.getDisplayName() and matches "Време: \d{2}\.\d{2}\.\d{4}\. \d{2}:\d{2}"
@Test void export_countsShiftsPerTemplateDate()
  // A: both shifts of a FINISHED action on 2026-12-01, shift 1 of one on 2026-12-03 → F = 2, H = 1, other date cells blank
@Test void export_ignoresUnfinishedActions()
  // A in participation of an ACTIVE action on 2026-12-02 → G blank
@Test void export_allByDefault_onlyWithActionsWhenAsked()
  // A count 2, B count 0: default → rows A and B; ?onlyWithActions=true → only A
@Test void export_excludesDeletedActivists()
@Test void export_forbiddenForPendingUser()
  // sessions.pending() cookie → 403
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ot-sg-vdv-be; ./mvnw -q verify -Dit.test=ActivistExportIT -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL (404 from the missing endpoint, or compilation).

- [ ] **Step 3: Implement `ClockConfig`, `ActivistExportService` and `ActivistExportController`.** The service groups `countShiftsByActivistAndDate()` into `Map<Long, Map<LocalDate, Integer>>`, maps each activist to an `ActivistExportRow` (an empty map when absent) and calls `render`. If `findById` misses (user deleted mid-request), throw `new ApiException(ErrorCode.UNAUTHENTICATED)`, as `AuthController.me` does. Keep the controller in its own class so `ActivistController` stays CRUD-only. `/export` is a literal path, so it wins over `/{id}`.

- [ ] **Step 4: Run the tests to verify they pass** (same command). Expected: 7 tests PASS. Then `./mvnw -q verify` for the whole backend: all green.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ ot-sg-vdv-be/src/main/java/tech/goksi/vdv/config/ClockConfig.java ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportIT.java
git commit -m "feat(be): GET /api/activists/export downloads the activists xlsx"
```

---

### Task 4: Frontend download helper

**Files:**
- Modify: `ot-sg-vdv-fe/src/lib/api.ts`
- Test: `ot-sg-vdv-fe/src/lib/api.test.ts`
- Modify: `ot-sg-vdv-fe/src/features/activists/api.ts`

**Interfaces:**
- Produces:
  - `api.download(path: string, params?: QueryParams): Promise<{ blob: Blob; fileName: string | null }>` makes a GET with `credentials: 'same-origin'`. On a non-2xx it throws the same `ApiError` as `request` (via `toApiError`, and it calls the 401 handler). `fileName` comes from `Content-Disposition`: `filename*=UTF-8''…` decoded if present, else `filename="…"`, else `null`.
  - `export function saveBlob(blob: Blob, fileName: string): void` in `lib/api.ts`: `URL.createObjectURL`, a temporary `<a download>` click, then `URL.revokeObjectURL`.
  - `activistsApi.export(onlyWithActions: boolean): Promise<void>` calls `api.download('/api/activists/export', { onlyWithActions })`, then `saveBlob(blob, fileName ?? 'stari-grad-aktivisti-eksport.xlsx')`.

- [ ] **Step 1: Write the failing tests** in `api.test.ts` (stub `fetch` as the existing tests do):

```ts
it('download_returnsBlobAndFileName', async () => {
  // 200, body 'xlsx', header Content-Disposition: attachment; filename="stari-grad-aktivisti-eksport-2026-11-29-1435.xlsx"
  const r = await api.download('/api/activists/export', { onlyWithActions: true })
  expect(fetch).toHaveBeenCalledWith('/api/activists/export?onlyWithActions=true', expect.objectContaining({ method: 'GET' }))
  expect(r.fileName).toBe('stari-grad-aktivisti-eksport-2026-11-29-1435.xlsx')
  expect(await r.blob.text()).toBe('xlsx')
})
it('download_throwsApiErrorOnFailure', async () => {
  // 401 with JSON { code: 'UNAUTHENTICATED' } → rejects with ApiError status 401 code 'UNAUTHENTICATED'; onUnauthorized callback called
})
it('download_fileNameNullWithoutHeader', async () => { /* no Content-Disposition → fileName null */ })
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/lib/api.test.ts`
Expected: FAIL (`api.download` is not a function).

- [ ] **Step 3: Implement `api.download`, `saveBlob` and `activistsApi.export`.** Reuse `withParams`, `toApiError` and `unauthorizedHandler`. Send `Accept: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json`.

- [ ] **Step 4: Run the tests to verify they pass** (same command). Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/lib/api.ts ot-sg-vdv-fe/src/lib/api.test.ts ot-sg-vdv-fe/src/features/activists/api.ts
git commit -m "feat(fe): file download helper and activists export call"
```

---

### Task 5: Export dialog and the „Експортуј активисте“ button

**Files:**
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (new `activists.export` block)
- Create: `ot-sg-vdv-fe/src/features/activists/ExportActivistsDialog.tsx`
- Test: `ot-sg-vdv-fe/src/features/activists/ExportActivistsDialog.test.tsx`
- Modify: `ot-sg-vdv-fe/src/features/activists/ActivistsPage.tsx`
- Test: `ot-sg-vdv-fe/src/features/activists/ActivistsPage.test.tsx`
- Modify: `README.md`: new section `### 3.8 Експорт активиста` after 3.7 (before `## 4. Акције`)

**Interfaces:**
- Consumes: `activistsApi.export(onlyWithActions: boolean)` (Task 4); `errorMessage` from `@/lib/api`; `Dialog*` from `@/components/ui/dialog`; `Checkbox` from `@/components/ui/checkbox`.
- Produces:
  - `strings.activists.export = { button: 'Експортуј активисте', title: 'Експорт активиста', description: 'Табела са именом, презименом, телефоном, мејлом и бројем смена по дану.', onlyWithActions: 'Само активисти са бар једном акцијом', confirm: 'Експортуј', pending: 'Експортујем…', cancel: 'Откажи' }`
  - `export function ExportActivistsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void })`. The checkbox resets to unchecked each time the dialog opens.

- [ ] **Step 1: Write the failing dialog tests** (mock `sonner` like `ActionDetailPage.test.tsx`; `vi.spyOn(activistsApi, 'export')`):

```ts
it('export_sendsFalseByDefault')        // click 'Експортуј' → export called with false; onOpenChange(false) after it resolves
it('export_sendsTrueWhenChecked')       // click checkbox 'Само активисти са бар једном акцијом', then 'Експортуј' → called with true
it('export_disablesConfirmWhilePending')// export returns a pending promise → button 'Експортујем…' is disabled; a second click does not call export again
it('export_showsErrorToastAndStaysOpen')// export rejects new ApiError(401, 'UNAUTHENTICATED', []) → toast.error(errorMessage(err)); onOpenChange not called with false
it('cancel_closesWithoutExport')        // 'Откажи' → onOpenChange(false), export not called
```

- [ ] **Step 2: Write the failing page tests** in `ActivistsPage.test.tsx`:

```ts
it('exportButton_sitsInFilterRowOnMobile', async () => {
  // filter = screen.getByRole('button', { name: 'Филтери' }); the export button with name 'Експортуј активисте'
  // that shares filter.parentElement exists (the mobile row), and that parent has class 'lg:hidden'
})
it('exportButton_inDesktopFilterCard', async () => {
  // within(screen.getByRole('complementary', { name: 'Филтери' })).getByRole('button', { name: 'Експортуј активисте' })
})
it('exportButton_opensDialog', async () => {
  // click the mobile one → dialog 'Експорт активиста' visible
})
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/activists`
Expected: FAIL (`ExportActivistsDialog` cannot be resolved / button not found).

- [ ] **Step 4: Implement the strings, `ExportActivistsDialog`, and the page change.** In `ActivistsPage`, add `const [exportOpen, setExportOpen] = useState(false)`. Wrap the existing mobile „Филтери“ button and a new export button in `<div className="flex flex-wrap gap-2 lg:hidden">` (move `lg:hidden` from the filter button to the wrapper). In the aside `CardContent`, under `ResetFiltersButton`, add the export button with `className="min-h-11 w-full"`. Render one `<ExportActivistsDialog open={exportOpen} onOpenChange={setExportOpen} />`. Run the mutation with local `pending` state, or `useMutation`, whichever matches the other sheets; the button stays disabled while it runs.

- [ ] **Step 5: Run the tests to verify they pass**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/activists; npm run lint; npx tsc -b`
Expected: all PASS, no lint or type errors.

- [ ] **Step 6: Check it in the browser.** Start the dev stack from `.claude/launch.json`. On `/aktivisti` at 375×812 the button sits next to „Филтери“. At desktop width it sits at the bottom of the „Филтери“ card. Export with and without the checkbox, then open the file and check the header, rows and counts.

- [ ] **Step 7: Add README section 3.8** (Cyrillic, same tone as 3.3): where the button is on the phone and on the computer, what the checkbox does („само активисти који су били на бар једној завршеној акцији“), and that the table lists name, surname, phone, email and the number of shifts for each day from 30.11. to 25.12. No screenshot, since none exists yet.

- [ ] **Step 8: Commit**

```bash
git add ot-sg-vdv-fe/src/i18n/strings.ts ot-sg-vdv-fe/src/features/activists/ README.md
git commit -m "feat(fe): Експортуј активисте button and export dialog"
```
