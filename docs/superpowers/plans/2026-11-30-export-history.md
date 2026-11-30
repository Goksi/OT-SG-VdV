# Export History Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an administrator-only „Експорти“ page that lists every activist export (who ran it, when, whether „only activists with actions“ was checked, and whether it failed), paged with prev/next and 20/50/100 rows per page.

**Architecture:** Backend: a new `activist_export_log` table (Flyway V7) gets one row per export request. `ActivistExportController` writes a row after each export, with `succeeded=false` when building the file threw. A new admin-only `GET /api/exports` returns a `PageResponse<ExportHistoryEntry>`, newest first, with the user's current display name. Frontend: `features/exports` holds the API hook and `ExportHistoryPage` at `/eksporti`, behind `RequireAdmin`. The page and page size live in the URL. The nav gets an admin-only item between Акције and Корисници.

**Tech Stack:** Spring Boot 4 / Java 21, Spring Data JPA, Flyway, JUnit 5 + AssertJ + Testcontainers (`*IT`, `@IntegrationTest`); React 19 + TypeScript, TanStack Query, react-router, Vitest + Testing Library, shadcn `Card`/`Badge`/`Button`, `LabelledSelect`, lucide `History`.

**Spec:** The user's request (session of 2026-11-30) plus their answers to the clarifying questions, recorded under Global Constraints. There is no separate spec file.

## Global Constraints

Request:
- Only administrators can see the page; the backend enforces it as well (`/api/exports/**` → `hasRole("ADMINISTRATOR")`).
- Each entry shows only: who started the export, when, whether „only activists with actions“ was checked. On top of that (user's answer), a failed export is listed and marked as failed.
- The nav item sits **between Акције and Корисници**.

Decisions confirmed by the user:
- **Paging UI:** prev/next buttons and a page indicator: `‹ Претходна` · `Страна 2 од 7` · `Следећа ›`.
- **Page size:** a selector with options 20 / 50 / 100, **default 20**.
- **Initiator:** store `user_id`. Show the user's **current** `AppUser.displayName` (it is refreshed at each sign-in, so it can change after the export).
- **Deleted user (decided in pre-flight, 2026-11-30):** `user_id` is nullable with `ON DELETE SET NULL`. The history row survives, and the page shows `Обрисан корисник` in place of the name. The app has no user deletion today, but `LoginServiceIT`/`UserAdminIT` call `repository.deleteAll()`, which must keep working.
- **Failures:** record **every attempt**. A failed one shows a red `Неуспешно` badge.
- **Labels:** nav label `Експорти`, page title `Историја експорта`, route `/eksporti`, lucide icon `History`.
- **Order:** newest first (`exported_at DESC, id DESC`).
- **Time:** Belgrade time (`Europe/Belgrade`), long Cyrillic date plus `HH:mm`, e.g. `30. новембар 2026. 14:35`.
- **Row display:** text badges. `Само са акцијама` when the checkbox was on, `Сви активисти` when it was off, plus red `Неуспешно` on failures.
- **URL state:** `/eksporti?page=3&size=50`. `page` is **1-based in the URL** and zero-based in the API. A missing or invalid `page` means 1. A missing `size`, or one other than 20/50/100, means 20. Page 1 and size 20 are not written to the URL. Changing the size goes back to page 1.

Copy proposed in this plan (the user did not dictate it; the review should confirm it):
- Empty list: `Још нема експорта.`
- Page-size select label: `По страни`.
- Pager nav aria-label: `Странице`.

Implementation constraints:
- History starts empty when this ships. Exports made before it are not reconstructed.
- `exported_at` comes from the injected `Clock` (`ClockConfig`), not `Instant.now()`.
- API page size is clamped to `1..100`, like `ActivistService.MAX_PAGE_SIZE`. The default is `20`.
- Commit messages follow the repo style: a short English summary, ending with the attribution line `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A logging failure must never hide the real export error.** If writing the log row fails after a successful export, that error propagates (500). But a failure *inside* the export must still rethrow the original exception, not a logging error. Task 1 tests that the failure path returns 500 and logs `succeeded=false`.
2. **Belgrade time around midnight and DST.** `2026-11-30T23:30:00Z` must show as `1. децембар 2026. 00:30`, and a summer timestamp must use +02:00. The tests run in whatever TZ the CI machine has (Task 3).
3. **Hand-edited or stale URL** (`?page=0`, `?page=abc`, `?size=7`, `?page=99` past the end). The page must not crash or show a blank list with no way back. A page past the end is replaced with the last page; invalid values fall back to the defaults (Task 4).
4. **The history refreshes after an export from the same browser.** After `ExportActivistsDialog` finishes, successful or not, the cached history must be refetched. Otherwise an admin who exports and then opens Експорти sees stale data (Task 3).
5. **Coordinators can't reach it by any path.** The API returns 403 for coordinators, and `/eksporti` redirects coordinators to `/aktivisti`. A pending user gets 403 from the API too (Tasks 2 and 4).

---

## File Structure

Backend (`ot-sg-vdv-be/src/main/java/tech/goksi/vdv/`):
- Create `resources/db/migration/V7__activist_export_log.sql`: the table.
- Create `activist/export/ActivistExportLog.java`: JPA entity.
- Create `activist/export/ActivistExportLogRepository.java`: the paged query that fetches the user in the same query.
- Create `activist/export/ExportHistoryService.java`: `record(...)` and `list(...)`.
- Create `activist/export/ExportHistoryController.java`: `GET /api/exports`.
- Create `activist/export/dto/ExportHistoryEntry.java`: the response record.
- Modify `activist/export/ActivistExportController.java`: record each attempt.
- Modify `config/SecurityConfig.java`: the admin matcher.

Frontend (`ot-sg-vdv-fe/src/`):
- Modify `lib/format.ts` (+ test): `formatDateTime`.
- Modify `types/api.ts`: `ExportHistoryEntry`.
- Modify `lib/query-keys.ts`: `exportsAll`, `exports(page, size)`.
- Create `features/exports/api.ts` (+ test).
- Modify `features/activists/ExportActivistsDialog.tsx` (+ test): invalidate the history after an export.
- Create `features/exports/ExportHistoryPage.tsx` (+ test).
- Modify `app/router.tsx`, `app/BottomNav.tsx` (+ test), `i18n/strings.ts`.

---

### Task 1: Log every export attempt

**Files:**
- Create: `ot-sg-vdv-be/src/main/resources/db/migration/V7__activist_export_log.sql`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportLog.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportLogRepository.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ExportHistoryService.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportController.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportLogIT.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ActivistExportFailureLogIT.java`

**Interfaces:**
- Consumes: `ActivistExportService.export(long userId, boolean onlyWithActions)` (existing), `Clock` bean.
- Produces:
  - Table `activist_export_log(id bigint identity PK, user_id bigint NULL REFERENCES app_user(id) ON DELETE SET NULL, only_with_actions boolean NOT NULL, succeeded boolean NOT NULL, exported_at timestamptz NOT NULL)` plus index `activist_export_log_exported_at_idx ON (exported_at DESC, id DESC)`.
  - Entity `ActivistExportLog` with `@ManyToOne(fetch = LAZY, optional = true) AppUser user` (null once the user is deleted), getters `getId()`, `getUser()`, `isOnlyWithActions()`, `isSucceeded()`, `getExportedAt()`, and constructor `ActivistExportLog(AppUser user, boolean onlyWithActions, boolean succeeded, Instant exportedAt)`.
  - `ActivistExportLogRepository extends JpaRepository<ActivistExportLog, Long>`.
  - `ExportHistoryService.record(long userId, boolean onlyWithActions, boolean succeeded): void`, `@Transactional`. It uses `users.getReferenceById(userId)` and `clock.instant()`.

- [ ] **Step 1: Write the failing success-path test** `ActivistExportLogIT` (`@IntegrationTest`, `TRUNCATE activist_export_log` in `@BeforeEach`, coordinator cookie from `TestSessions`). Read the table with `JdbcTemplate`:

```java
@Test
void export_logsSuccessfulAttemptWithOption() throws Exception {
  mvc.perform(get("/api/activists/export").cookie(coordinator)).andExpect(status().isOk());
  mvc.perform(get("/api/activists/export?onlyWithActions=true").cookie(coordinator)).andExpect(status().isOk());

  var rows = jdbc.queryForList(
      "SELECT user_id, only_with_actions, succeeded, exported_at FROM activist_export_log ORDER BY id");
  assertThat(rows).hasSize(2);
  assertThat(rows).allSatisfy(r -> {
    assertThat(r.get("user_id")).isEqualTo(user.getId());
    assertThat(r.get("succeeded")).isEqualTo(true);
    assertThat(r.get("exported_at")).isNotNull();
  });
  assertThat(rows.get(0).get("only_with_actions")).isEqualTo(false);
  assertThat(rows.get(1).get("only_with_actions")).isEqualTo(true);
}

@Test
void export_forbiddenRequestIsNotLogged() throws Exception {
  mvc.perform(get("/api/activists/export").cookie(sessions.cookieFor(sessions.pending())))
      .andExpect(status().isForbidden());
  assertThat(jdbc.queryForObject("SELECT count(*) FROM activist_export_log", Long.class)).isZero();
}
```

- [ ] **Step 2: Write the failing failure-path test** `ActivistExportFailureLogIT`. Put it in its own class: `@MockitoBean ActivistExportService exportService` would replace the real service for every test in the class.

```java
@Test
void export_failure_isLoggedAsFailed_andStillReturns500() throws Exception {
  when(exportService.export(anyLong(), anyBoolean())).thenThrow(new IllegalStateException("boom"));

  mvc.perform(get("/api/activists/export?onlyWithActions=true").cookie(coordinator))
      .andExpect(status().isInternalServerError());

  var row = jdbc.queryForMap("SELECT user_id, only_with_actions, succeeded FROM activist_export_log");
  assertThat(row.get("user_id")).isEqualTo(user.getId());
  assertThat(row.get("only_with_actions")).isEqualTo(true);
  assertThat(row.get("succeeded")).isEqualTo(false);
}
```

- [ ] **Step 3: Run both and verify they fail**

Run: `cd ot-sg-vdv-be && ./mvnw -B -ntp verify -Dit.test='ActivistExport*LogIT' -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false` (`*IT` classes run under `maven-failsafe-plugin`).
Expected: FAIL. The relation `activist_export_log` does not exist.

- [ ] **Step 4: Add the migration, entity, repository and `ExportHistoryService.record`** with the columns, index and signatures listed in Interfaces.

- [ ] **Step 5: Record from `ActivistExportController.export`**

Only the export call goes in the try. The success record goes after it, so a logging error is never caught and logged as a failed export:

```java
ActivistExport export;
try {
  export = service.export(principal.id(), onlyWithActions);
} catch (RuntimeException e) {
  try {
    history.record(principal.id(), onlyWithActions, false);
  } catch (RuntimeException logError) {
    e.addSuppressed(logError);
  }
  throw e;
}
history.record(principal.id(), onlyWithActions, true);
```

- [ ] **Step 6: Run the two new ITs plus `ActivistExportIT`, and verify they pass**

Run: the Step 3 command with `ActivistExport*IT`.
Expected: PASS (all tests in the three classes).

- [ ] **Step 7: Commit**

```bash
git add ot-sg-vdv-be/src/main/resources/db/migration/V7__activist_export_log.sql ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export
git commit -m "Log every activist export attempt (who, when, only-with-actions, succeeded)"
```

---

### Task 2: Admin-only `GET /api/exports`

**Files:**
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/dto/ExportHistoryEntry.java`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ExportHistoryController.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ExportHistoryService.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/export/ActivistExportLogRepository.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/config/SecurityConfig.java` (the `authorizeHttpRequests` block)
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ExportHistoryIT.java`

**Interfaces:**
- Consumes: `ActivistExportLog`, `ActivistExportLogRepository` (Task 1), `PageResponse.of(Page, Function)`.
- Produces:
  - `record ExportHistoryEntry(long id, String userDisplayName, Instant exportedAt, boolean onlyWithActions, boolean succeeded)`. `userDisplayName` is `null` when the user was deleted. JSON `exportedAt` is an ISO-8601 UTC instant (Jackson default in this app).
  - `GET /api/exports?page=<0-based, default 0>&size=<default 20>` → `PageResponse<ExportHistoryEntry>`.
  - `ExportHistoryService.list(int page, int size): PageResponse<ExportHistoryEntry>`, `@Transactional(readOnly = true)`. It uses `PageRequest.of(max(page,0), clamp(size,1,100), Sort.by(DESC,"exportedAt").and(Sort.by(DESC,"id")))`.
  - Repository: override `findAll(Pageable)` with `@EntityGraph(attributePaths = "user")`, so a page loads its users in one query.

- [ ] **Step 1: Write the failing tests** in `ExportHistoryIT` (`TRUNCATE activist_export_log` in `@BeforeEach`). Seed the rows with `JdbcTemplate` and explicit `exported_at` values:

```java
@Test void list_newestFirst_withCurrentDisplayName()   // 3 rows at t1<t2<t3 → items[*].exportedAt == [t3,t2,t1];
                                                        // then UPDATE app_user SET display_name='Ново Име' → items[0].userDisplayName == "Ново Име"
@Test void list_defaultsToPage0Size20()                // 25 rows, no params → items.length 20, page 0, size 20, totalElements 25, hasNext true
@Test void list_secondPageAndCustomSize()              // 25 rows, ?page=1&size=20 → 5 items, hasNext false; ?size=50 → 25 items
@Test void list_clampsSizeTo100()                      // ?size=1000 → size 100
@Test void list_exposesOptionAndFailureFlags()         // one row only_with_actions=true, succeeded=false → items[0].onlyWithActions true, succeeded false
@Test void list_deletedUserHasNullName()             // log row for a user, then DELETE FROM app_user WHERE id=? → row still listed, items[0].userDisplayName is null
@Test void list_forbiddenForCoordinator()              // activeCoordinator cookie → 403
@Test void list_forbiddenForPendingUser()              // pending cookie → 403
@Test void list_unauthenticatedWithoutCookie()         // no cookie → 401
```

Assert with `jsonPath`, e.g. `jsonPath("$.items[0].userDisplayName").value("Ново Име")` and `jsonPath("$.items.length()").value(20)`.

- [ ] **Step 2: Run and verify they fail**

Run: the Task 1 command with `ExportHistoryIT`.
Expected: FAIL. `/api/exports` falls through to `denyAll()`, so it returns 403 even for the admin.

- [ ] **Step 3: Implement the DTO, `list`, the repository override and the controller.** Add `.requestMatchers("/api/exports/**").hasRole("ADMINISTRATOR")` right after the `/api/users/**` line in `SecurityConfig`. The `/api/exports/**` pattern also matches `/api/exports` itself.

- [ ] **Step 4: Run `ExportHistoryIT` and `SecurityRulesIT`, and verify they pass**

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be/src/main/java/tech/goksi/vdv ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/export/ExportHistoryIT.java
git commit -m "Admin-only GET /api/exports: paged export history, newest first"
```

---

### Task 3: Frontend data layer: `formatDateTime`, API hook, refresh after export

**Files:**
- Modify: `ot-sg-vdv-fe/src/lib/format.ts`, test `ot-sg-vdv-fe/src/lib/format.test.ts`
- Modify: `ot-sg-vdv-fe/src/types/api.ts`
- Modify: `ot-sg-vdv-fe/src/lib/query-keys.ts`
- Create: `ot-sg-vdv-fe/src/features/exports/api.ts`, test `ot-sg-vdv-fe/src/features/exports/api.test.tsx`
- Modify: `ot-sg-vdv-fe/src/features/activists/ExportActivistsDialog.tsx`, test `ot-sg-vdv-fe/src/features/activists/ExportActivistsDialog.test.tsx`

**Interfaces:**
- Consumes: `GET /api/exports` (Task 2), `api.get`, `PageResponse<T>`.
- Produces:
  - `formatDateTime(iso: string): string`. Always `Europe/Belgrade`, format `<day>. <month name> <year>. HH:mm` (24-hour, zero-padded).
  - `interface ExportHistoryEntry { id: number; userDisplayName: string | null; exportedAt: string; onlyWithActions: boolean; succeeded: boolean }` in `types/api.ts`.
  - `queryKeys.exportsAll = ['exports']`, `queryKeys.exports(page: number, size: number) = ['exports', page, size]`.
  - `exportsApi.list(page: number, size: number)`. `page` is zero-based → `api.get<PageResponse<ExportHistoryEntry>>('/api/exports', { page, size })`.
  - `useExportHistory(page: number, size: number)`. `useQuery` with `placeholderData: keepPreviousData`, so the list does not flash while paging.
  - `PAGE_SIZES = [20, 50, 100] as const`, `DEFAULT_PAGE_SIZE = 20`, exported from `features/exports/api.ts`.

- [ ] **Step 1: Write the failing `formatDateTime` tests**

```ts
describe('formatDateTime', () => {
  it('showsBelgradeWinterTime', () => expect(formatDateTime('2026-11-30T13:35:00Z')).toBe('30. новембар 2026. 14:35'))
  it('showsBelgradeSummerTime', () => expect(formatDateTime('2026-07-01T12:05:00Z')).toBe('1. јул 2026. 14:05'))
  it('rollsOverMidnightInBelgrade', () => expect(formatDateTime('2026-11-30T23:30:00Z')).toBe('1. децембар 2026. 00:30'))
})
```

- [ ] **Step 2: Write the failing API and dialog tests**
  - `api.test.tsx`: `exportsApi.list(2, 50)` calls `api.get` with `('/api/exports', { page: 2, size: 50 })` (spy on `api.get`).
  - `ExportActivistsDialog.test.tsx`: add `invalidatesExportHistoryAfterSuccess` and `invalidatesExportHistoryAfterFailure`. Mock `activistsApi.export` to resolve, then to reject. Spy on `QueryClient.prototype.invalidateQueries`, or seed `queryKeys.exports(0, 20)` and assert it becomes `isInvalidated`. Expect a call with `{ queryKey: ['exports'] }`.

- [ ] **Step 3: Run and verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/lib/format.test.ts src/features/exports src/features/activists/ExportActivistsDialog.test.tsx`
Expected: FAIL (`formatDateTime` is not exported; `features/exports/api` is missing; no invalidation).

- [ ] **Step 4: Implement.** `formatDateTime`: build the date part with an `Intl.DateTimeFormat('sr-Cyrl-RS', { day:'numeric', month:'long', year:'numeric', timeZone:'Europe/Belgrade' })` and the time part with `{ hour:'2-digit', minute:'2-digit', hourCycle:'h23', timeZone:'Europe/Belgrade' }`, joined by one space. Two formatters, because one combined formatter can put `у` or a comma between date and time, depending on the ICU version. In `ExportActivistsDialog`, add `onSettled: () => queryClient.invalidateQueries({ queryKey: queryKeys.exportsAll })` to the `useMutation`.

- [ ] **Step 5: Run the same tests and verify they pass**

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-fe/src/lib ot-sg-vdv-fe/src/types/api.ts ot-sg-vdv-fe/src/features/exports ot-sg-vdv-fe/src/features/activists/ExportActivistsDialog*
git commit -m "Export history data layer: formatDateTime, exports API hook, refresh after export"
```

---

### Task 4: Експорти page, route and nav item

**Files:**
- Create: `ot-sg-vdv-fe/src/features/exports/ExportHistoryPage.tsx`, test `ot-sg-vdv-fe/src/features/exports/ExportHistoryPage.test.tsx`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (`nav.exports`, new `exports` section)
- Modify: `ot-sg-vdv-fe/src/app/router.tsx`
- Modify: `ot-sg-vdv-fe/src/app/BottomNav.tsx`, test `ot-sg-vdv-fe/src/app/BottomNav.test.tsx`
- Test: `ot-sg-vdv-fe/src/app/guards.test.tsx` (coordinator redirect for `/eksporti`)

**Interfaces:**
- Consumes: `useExportHistory`, `exportsApi`, `PAGE_SIZES`, `DEFAULT_PAGE_SIZE`, `formatDateTime` (Task 3); `Page`, `ListState`-style loading and error handling (`ListState` takes `T[]`, so pass it `{ ...query, data: query.data?.items }`), `LabelledSelect`, `Badge`, `Card`, `RequireAdmin`.
- Produces: `export function ExportHistoryPage()`. Strings:

```ts
nav: { ..., exports: 'Експорти' },
exports: {
  title: 'Историја експорта',
  empty: 'Још нема експорта.',
  onlyWithActions: 'Само са акцијама',
  allActivists: 'Сви активисти',
  failed: 'Неуспешно',
  deletedUser: 'Обрисан корисник',
  pageSize: 'По страни',
  pager: 'Странице',
  previous: '‹ Претходна',
  next: 'Следећа ›',
  pageOf: (page: number, total: number) => `Страна ${page} од ${total}`,
},
```

- [ ] **Step 1: Write the failing page tests** (mock `exportsApi.list`; render with `renderWithProviders(<ExportHistoryPage />, { me: admin, route })`):

```
it('listsEntriesWithNameTimeAndBadges')
  // items: {userDisplayName:'Пера', exportedAt:'2026-11-30T13:35:00Z', onlyWithActions:true, succeeded:true},
  //        {userDisplayName:'Мика', ..., onlyWithActions:false, succeeded:false}
  // → listitem 'Пера' contains '30. новембар 2026. 14:35' and 'Само са акцијама', no 'Неуспешно'
  // → listitem 'Мика' contains 'Сви активисти' and 'Неуспешно'
it('showsDeletedUserLabel')                     // userDisplayName null → listitem 'Обрисан корисник'
it('requestsFirstPageOf20ByDefault')            // route '/eksporti' → exportsApi.list called with (0, 20)
it('readsPageAndSizeFromUrl')                   // route '/eksporti?page=3&size=50' → list(2, 50), shows 'Страна 3 од N'
it('fallsBackOnInvalidUrlValues')               // '/eksporti?page=abc&size=7' → list(0, 20); '?page=0' → list(0, 20)
it('nextAndPreviousMovePages')                  // totalElements 45, size 20 → 'Страна 1 од 3'; 'Претходна' disabled;
                                                // click 'Следећа' → list(1, 20) and 'Страна 2 од 3'; on page 3 'Следећа' disabled
it('changingSizeGoesBackToFirstPage')           // on '?page=2', select 50 in 'По страни' → list(0, 50)
it('pagePastTheEndJumpsToLastPage')             // '?page=9', API returns totalElements 45 with empty items → then list(2, 20)
it('showsEmptyStateWithoutPager')               // totalElements 0 → 'Још нема експорта.' and no 'Странице' nav
```

Add to `BottomNav.test.tsx`: `coordinator` sees no `Експорти` link. For admin, the links in order are `Активисти, Акције, Експорти, Корисници` (compare the `textContent` of `getAllByRole('link')`, ignoring the pending badge digits). Add to `guards.test.tsx`: a coordinator at `/eksporti` lands on `/aktivisti`, as `coordinatorBlockedFromExports`, a copy of the existing `coordinatorBlockedFromUsers`.

- [ ] **Step 2: Run and verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/exports src/app`
Expected: FAIL (`ExportHistoryPage` missing; no `Експорти` link).

- [ ] **Step 3: Implement `ExportHistoryPage`**
  - Parse `page` (1-based, integer ≥ 1, else 1) and `size` (one of `PAGE_SIZES`, else `DEFAULT_PAGE_SIZE`) from `useSearchParams`. Call `useExportHistory(page - 1, size)`.
  - Write URL changes with `setParams(..., { replace: true })` as in `UsersPage`. Delete `page` when it is 1 and `size` when it is 20.
  - `totalPages = Math.max(1, Math.ceil(totalElements / size))`. When loaded data has `totalElements > 0` and `page > totalPages`, replace the URL with `page = totalPages` (in an effect).
  - Rows: a `<ul>` of `<li aria-label={name}>` with `name = userDisplayName ?? strings.exports.deletedUser`, each a `Card` with the name (`font-semibold`), `formatDateTime(exportedAt)` (`text-muted-foreground`), and badges. Use `Badge variant="outline"` for the option, and `className="border-destructive text-destructive"` for `Неуспешно` (same as `UsersPage`'s suspended badge).
  - Under the list: `<nav aria-label={strings.exports.pager}>` with two `Button variant="outline" className="min-h-11"` (disabled at the ends) and the `pageOf` text between them. Put the `LabelledSelect` (`label={strings.exports.pageSize}`, options `20/50/100`) above the list. Hide the pager when `totalElements === 0`.

- [ ] **Step 4: Wire the route and nav.** In `router.tsx`, add `{ path: '/eksporti', element: <RequireAdmin><ExportHistoryPage /></RequireAdmin> }` before `/korisnici`. In `BottomNav.tsx`, replace the admin spread with `...(isAdmin ? [{ to: '/eksporti', label: strings.nav.exports, icon: History }, { to: '/korisnici', ... }] : [])`.

- [ ] **Step 5: Run the full frontend checks**

Run: `cd ot-sg-vdv-fe && npm run lint && npm test && npm run build`
Expected: all pass, no lint errors, the build succeeds.

- [ ] **Step 6: Check it in the browser.** Start the dev servers with `preview_start` (`.claude/launch.json`). As an admin, open `/eksporti` and check the mobile layout (375×812): the bottom nav fits 4 items without wrapping labels. Run an export from Активисти, return to Експорти, and confirm the new entry is at the top. Take a screenshot.

- [ ] **Step 7: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "Експорти: admin-only export history page with paging (20/50/100) between Акције and Корисници"
```
