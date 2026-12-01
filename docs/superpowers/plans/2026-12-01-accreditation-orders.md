# Accreditation Orders Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an „Акредитације“ page for coordinators and admins. It holds one shared draft of activists whose accreditation is „Није наручена“. „Наручи“ copies the draft as a plain-text list. After that, „Послато“ marks exactly the copied activists as ORDERED and removes them from the draft.

**Architecture:** Backend: a new `accreditation_order_draft` table (Flyway V8) with one row per drafted activist, in a new package `activist/order`. Coordinator-role endpoints under `/api/accreditation-orders` list, add to and remove from the draft, and run the order (`POST`). `ActivistService.update/softDelete` drop an activist from the draft once they are no longer orderable. The draft read also filters to live NOT_ORDERED activists, so a race cannot show a stale row. Frontend: `features/accreditation-orders` holds the API hooks, a pure text formatter, a picker sheet (modeled on `SignupPickerSheet`) and `AccreditationOrdersPage` at `/akreditacije`, with a bottom-nav item after Акције.

**Tech Stack:** Spring Boot 4 / Java 21, Spring Data JPA, Flyway, JUnit 5 + AssertJ + Testcontainers (`*IT`, `@IntegrationTest`, `TestSessions`); React 19 + TypeScript, TanStack Query, react-router, Vitest + Testing Library, shadcn `Dialog`/`Card`/`Button`, `ConfirmDialog`, `FormSheet`, sonner toasts.

**Spec:** The user's request (session of 2026-12-01) plus their answers to the clarifying questions, recorded under Global Constraints. There is no separate spec file.

## Global Constraints

Request:
- Coordinators **and** admins can see and use the page. The backend matcher is `/api/accreditation-orders/**` → `hasRole("COORDINATOR")` (admins also carry `ROLE_COORDINATOR`).
- Only activists with accreditation `NOT_ORDERED` can be added (picker shows only those; the backend rejects anything else).
- The draft is stored in a new table, so every coordinator sees it.
- „Наручи“ copies this text to the clipboard (separator = exactly 17 `=`):
  ```
  =================
  Име, факултет/професија, студент
  Име2, факултет/професија, грађанин
  =================
  ```
- **The copied line has the first name only, no surname** (user's change, 2026-12-01: the surname is not needed for accreditation). The page rows and the missing-faculty warning still show first and last name, so activists can be told apart, and the order stays last name, then first name (both confirmed by the user).
- If any drafted activist has no faculty/profession (null or blank), nothing is copied. A warning dialog says ordering is not possible and names them.
- After the copy, a dialog shows the text below, with buttons `Послато` and `Откажи`. `Послато` sets the copied activists to `ORDERED`. `Откажи` changes nothing.

Decisions confirmed by the user:
- **Eligible:** only `NOT_ORDERED`.
- **Draft model:** one shared draft for everyone.
- **After Послато:** the ordered activists are removed from the draft.
- **Наручи enabled:** with at least 1 activist in the draft (no minimum).
- **Type label in copied text:** lowercase Cyrillic `студент` / `грађанин`.
- **Missing faculty warning:** lists **all** activists without faculty/profession.
- **Buttons:** `Послато` / `Откажи` (Cyrillic).
- **Nav:** bottom nav item `Акредитације` right **after Акције**, route `/akreditacije`, visible to everyone who is active.
- **Removing:** any coordinator can remove any draft row (× button).
- **Snapshot:** `Послато` acts on **exactly the copied activists**. Anyone added after the copy stays in the draft.
- **Stale entries:** an activist whose accreditation changes away from `NOT_ORDERED`, or who is deleted, drops out of the draft automatically.
- **Order:** last name, then first name (normalized, like the activist list), on the page and in the copied text.
- **Popup text (exact):** `Акредитације за наручивање су копиране. Пошаљи овај списак Ћесли (tg: @onajcupavi) пре него што наставиш.`
- **Copied but removed before Послато:** the list was already sent, so every copied activist that is not deleted and is still `NOT_ORDERED` becomes `ORDERED`. One whose state has moved on (e.g. `MADE`) is left as is.
- **Rows show:** name, faculty/profession, type. No "added by"; the table does not store it.

Copy proposed in this plan (the user did not dictate it; the review should confirm it):
- Page title `Наручивање акредитација`. Nav icon lucide `IdCard`.
- Buttons `Додај активисте` (opens picker), `Наручи`, row remove aria-label `Уклони <име презиме>`.
- Empty draft: `Нема активиста за наручивање.`
- Picker title `Додај активисте`, submit `Додај (<n>)`, already-drafted rows show `Већ на списку` and are disabled.
- Missing-faculty dialog: title `Наручивање није могуће`, body `Ови активисти немају унет факултет/професију:` then one name per line, button `У реду`.
- Copy-done dialog title: `Списак је копиран`.
- Missing faculty in a row: `Без факултета/професије` in destructive color.
- Error `ACCREDITATION_NOT_ORDERABLE`: `Неки од изабраних активиста већ имају наручену акредитацију.`
- Clipboard failure toast: `Копирање није успело.`. Success toast after Послато: `Акредитације су означене као наручене.`

Implementation constraints:
- `added_at` comes from the injected `Clock` (`ClockConfig`).
- A bulk JPQL update skips `@PreUpdate`, so the order's update sets `updatedAt` explicitly (from `clock.instant()`).
- Commit messages follow the repo style: a short English summary, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **The draft shown is the draft copied.** A second coordinator may have changed the draft since the page last loaded. `Наручи` must refetch the draft and format the fresh result, so the copied text and the ids sent with `Послато` are one snapshot (Task 5, `orderCopiesFreshDraft`).
2. **Re-entry after a state round trip.** An activist set to `MADE` and then back to `NOT_ORDERED` must **not** reappear in the draft. Read-time filtering alone would bring them back, so `update` deletes the row (Task 1, `update_backToNotOrdered_doesNotResurrectDraftRow`).
3. **Other screens go stale after Послато.** The activist list, activist detail and the team-board accreditation warning all show accreditation. After the order, `['activists']`, `['activist']` and `['action']` must be invalidated (Task 3).
4. **Double tap / two coordinators press Послато.** The order is idempotent: the second call changes nothing and returns 200 with the remaining draft (Task 2, `order_twice_isIdempotent`). `ConfirmDialog` disables the button while pending.
5. **Blank faculty.** `"   "` counts as missing, both in the warning and on the row (Task 3 formatter tests).

---

## File Structure

Backend (`ot-sg-vdv-be/src/main/`):
- Create `resources/db/migration/V8__accreditation_order_draft.sql`.
- Create in `java/tech/goksi/vdv/activist/order/`: `AccreditationDraft.java` (entity), `AccreditationDraftRepository.java`, `AccreditationOrderService.java`, `AccreditationOrderController.java`, `dto/DraftEntry.java`, `dto/ActivistIdsRequest.java`.
- Modify `java/tech/goksi/vdv/activist/ActivistRepository.java`: bulk order update.
- Modify `java/tech/goksi/vdv/activist/ActivistService.java`: drop from the draft on update/softDelete.
- Modify `java/tech/goksi/vdv/common/error/ErrorCode.java`: `ACCREDITATION_NOT_ORDERABLE`.
- Modify `java/tech/goksi/vdv/config/SecurityConfig.java`.

Frontend (`ot-sg-vdv-fe/src/`):
- Modify `types/api.ts`, `lib/query-keys.ts`, `i18n/strings.ts`.
- Create in `features/accreditation-orders/`: `api.ts` (+ test), `order-text.ts` (+ test), `AddToOrderSheet.tsx` (+ test), `AccreditationOrdersPage.tsx` (+ test).
- Modify `app/router.tsx`, `app/BottomNav.tsx` (+ test).

---

### Task 1: Draft table and draft endpoints (list / add / remove), auto-removal

**Files:**
- Create: `ot-sg-vdv-be/src/main/resources/db/migration/V8__accreditation_order_draft.sql`
- Create: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/order/{AccreditationDraft,AccreditationDraftRepository,AccreditationOrderService,AccreditationOrderController}.java`, `.../order/dto/{DraftEntry,ActivistIdsRequest}.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/ActivistService.java` (`update`, `softDelete`, constructor)
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/common/error/ErrorCode.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/config/SecurityConfig.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/order/AccreditationDraftIT.java`

**Interfaces:**
- Consumes: `ActivistRepository.findLiveByIdIn`, `Clock`, `ApiException`, `TestSessions`.
- Produces:
  - Table: `accreditation_order_draft(activist_id bigint PRIMARY KEY REFERENCES activist(id) ON DELETE CASCADE, added_at timestamptz NOT NULL)`.
  - `ErrorCode.ACCREDITATION_NOT_ORDERABLE(HttpStatus.CONFLICT, "One or more activists are not in the NOT_ORDERED state.")`.
  - `record DraftEntry(long activistId, String firstName, String lastName, String facultyOrProfession, ActivistType type)`.
  - `record ActivistIdsRequest(@NotEmpty List<@NotNull Long> activistIds)`.
  - `AccreditationDraftRepository extends JpaRepository<AccreditationDraft, Long>` with:
    - `List<Activist> findOrderableDraftActivists()`: JPQL joining draft → activist where `deletedAt is null and accreditation = NOT_ORDERED`, `order by searchLastName, searchFirstName, id`.
    - `@Modifying @Query(native) int insertIgnore(long activistId, Instant addedAt)`: `INSERT ... ON CONFLICT (activist_id) DO NOTHING`.
    - `@Modifying void deleteByActivistIdIn(Collection<Long> ids)` (JPQL bulk delete).
  - `AccreditationOrderService`: `List<DraftEntry> draft()`, `List<DraftEntry> add(List<Long> ids)`, `void remove(long activistId)`, `void dropFromDraft(long activistId)`.
  - HTTP: `GET /api/accreditation-orders/draft` → `DraftEntry[]`; `POST /api/accreditation-orders/draft` body `ActivistIdsRequest` → `DraftEntry[]` (200); `DELETE /api/accreditation-orders/draft/{activistId}` → 204, idempotent.

- [ ] **Step 1: Write the failing tests** in `AccreditationDraftIT` (`@IntegrationTest`, `TRUNCATE accreditation_order_draft` and seed activists in `@BeforeEach`; coordinator cookie from `sessions.cookieFor(sessions.activeCoordinator())`, CSRF as in the existing ITs):

```
@Test void add_thenList_sortedByLastThenFirstName()        // add Žarko Ćirić, Ana Babić → [Babić, Ćirić]; entry has activistId, firstName, lastName, facultyOrProfession, type
@Test void add_isIdempotent()                               // add [a] twice → list size 1, both 200
@Test void add_rejectsNonNotOrdered()                       // activist MADE → 409, $.code ACCREDITATION_NOT_ORDERABLE, draft unchanged (no partial add of other ids)
@Test void add_rejectsMissingOrDeleted()                    // unknown id / soft-deleted → 404 ACTIVIST_NOT_FOUND
@Test void add_rejectsEmptyList()                           // {"activistIds":[]} → 400 VALIDATION_FAILED
@Test void remove_dropsRow_andIsIdempotent()                // DELETE twice → 204 both, list empty
@Test void update_awayFromNotOrdered_dropsFromDraft()       // PUT /api/activists/{id} with accreditation MADE → draft empty
@Test void update_backToNotOrdered_doesNotResurrectDraftRow() // MADE then NOT_ORDERED via PUT → draft still empty
@Test void update_keepingNotOrdered_keepsDraftRow()         // PUT changing only phone → still in draft
@Test void softDelete_dropsFromDraft()                      // DELETE /api/activists/{id} → draft empty
@Test void list_hidesStaleRowEvenIfNotCleaned()             // JDBC: UPDATE activist SET accreditation='ORDERED' behind the service's back → GET draft omits it
@Test void adminCanUse() / pendingForbidden() / noCookieUnauthorized()  // admin 200; pending 403; none 401
```

- [ ] **Step 2: Run and verify they fail**

Run: `cd ot-sg-vdv-be && ./mvnw -B -ntp verify -Dit.test='AccreditationDraftIT' -Dtest=none -Dsurefire.failIfNoSpecifiedTests=false`
Expected: FAIL (relation `accreditation_order_draft` does not exist).

- [ ] **Step 3: Implement** the migration, entity, repository, DTOs, service and controller with the signatures above. In `add`, load `findLiveByIdIn(ids)`. Throw `ACTIVIST_NOT_FOUND` if the count differs from the distinct ids, and `ACCREDITATION_NOT_ORDERABLE` if any is not `NOT_ORDERED`. Check everything before inserting anything, then `insertIgnore` each. In `ActivistService.update`, call `orders.dropFromDraft(id)` after `apply` when the new accreditation is not `NOT_ORDERED`. In `softDelete`, call it unconditionally. Add `.requestMatchers("/api/accreditation-orders/**").hasRole("COORDINATOR")` to the coordinator line in `SecurityConfig`.

- [ ] **Step 4: Run `AccreditationDraftIT`, `ActivistCrudIT` and `SecurityRulesIT`, and verify they pass.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be/src
git commit -m "Accreditation order draft: shared table, list/add/remove endpoints, auto-removal of non-orderable activists"
```

---

### Task 2: `POST /api/accreditation-orders`: mark the copied activists ORDERED

**Files:**
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/ActivistRepository.java`
- Modify: `ot-sg-vdv-be/src/main/java/tech/goksi/vdv/activist/order/{AccreditationOrderService,AccreditationOrderController}.java`
- Test: `ot-sg-vdv-be/src/test/java/tech/goksi/vdv/activist/order/AccreditationOrderIT.java`

**Interfaces:**
- Consumes: Task 1 (`ActivistIdsRequest`, `DraftEntry`, `AccreditationDraftRepository.deleteByActivistIdIn`).
- Produces:
  - `ActivistRepository`: `@Modifying @Query("update Activist a set a.accreditation = ORDERED, a.updatedAt = :now where a.id in :ids and a.deletedAt is null and a.accreditation = NOT_ORDERED") int markOrdered(Collection<Long> ids, Instant now)` (use enum literals via fully qualified names or parameters).
  - `AccreditationOrderService.order(List<Long> ids): List<DraftEntry>`, `@Transactional`. It calls `markOrdered`, then `deleteByActivistIdIn(ids)`, and returns `draft()`.
  - `POST /api/accreditation-orders` body `ActivistIdsRequest` → 200 `DraftEntry[]` (the remaining draft). Unknown ids are ignored, not 404: the list was already sent.

- [ ] **Step 1: Write the failing tests** in `AccreditationOrderIT`:

```
@Test void order_marksCopiedOrdered_andRemovesThemFromDraft()  // draft [a,b,c]; order [a,b] → a,b accreditation ORDERED (GET /api/activists/{id}); response = [c]
@Test void order_leavesLaterAdditionsInDraft()                 // order [a] while draft is [a,d] → response [d], d still NOT_ORDERED
@Test void order_marksCopiedEvenIfRemovedFromDraft()           // add a, DELETE draft/a, order [a] → a ORDERED
@Test void order_skipsMovedOnAndDeleted()                      // a set to MADE, b soft-deleted; order [a,b] → a stays MADE, b unchanged, 200
@Test void order_twice_isIdempotent()                          // order [a] twice → both 200, a ORDERED
@Test void order_bumpsUpdatedAt()                              // JDBC updated_at after > before
@Test void order_rejectsEmptyList()                            // 400 VALIDATION_FAILED
@Test void order_pendingForbidden()                            // 403
```

- [ ] **Step 2: Run and verify they fail** (Task 1 command with `AccreditationOrderIT`). Expected: FAIL (`POST /api/accreditation-orders` → 404/405).

- [ ] **Step 3: Implement `markOrdered`, `order` and the controller method.** The `SecurityConfig` matcher `/api/accreditation-orders/**` already covers `/api/accreditation-orders`.

- [ ] **Step 4: Run `AccreditationOrderIT` and `AccreditationDraftIT`, and verify they pass.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-be/src
git commit -m "POST /api/accreditation-orders: mark copied activists ORDERED and drop them from the draft"
```

---

### Task 3: Frontend data layer: types, API hooks, order text

**Files:**
- Modify: `ot-sg-vdv-fe/src/types/api.ts` (`DraftEntry`, `ErrorCode` gets `'ACCREDITATION_NOT_ORDERABLE'`)
- Modify: `ot-sg-vdv-fe/src/lib/query-keys.ts`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (`errors.ACCREDITATION_NOT_ORDERABLE`, `accreditationOrders.typeInText`)
- Create: `ot-sg-vdv-fe/src/features/accreditation-orders/api.ts`, test `api.test.tsx`
- Create: `ot-sg-vdv-fe/src/features/accreditation-orders/order-text.ts`, test `order-text.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2 endpoints, `api.get/post/del`.
- Produces:
  - `interface DraftEntry { activistId: number; firstName: string; lastName: string; facultyOrProfession: string | null; type: ActivistType }`.
  - `queryKeys.accreditationDraft = ['accreditationDraft'] as const`.
  - `accreditationOrdersApi = { draft(), add(ids: number[]), remove(activistId: number), order(ids: number[]) }`. `draft`, `add` and `order` resolve to `DraftEntry[]`.
  - Hooks: `useAccreditationDraft()` (`useQuery`; leave the default refetch-on-focus on, so other coordinators' changes show up), `useAddToDraft()` (writes the result with `setQueryData`), `useRemoveFromDraft()` (invalidates the draft), `useOrderAccreditations()` (writes the result with `setQueryData`, then invalidates `queryKeys.activistsAll`, `['activist']` and `queryKeys.actionAll`).
  - `ORDER_SEPARATOR = '='.repeat(17)`.
  - `missingFaculty(entries: DraftEntry[]): DraftEntry[]`: entries whose `facultyOrProfession` is null or blank after trim.
  - `formatOrderText(entries: DraftEntry[]): string`: separator, one line per entry `${firstName}, ${facultyOrProfession.trim()}, ${typeInText[type]}` (first name only, no last name), separator, joined by `\n`, in the given order. `strings.accreditationOrders.typeInText = { STUDENT: 'студент', CITIZEN: 'грађанин' }`.

- [ ] **Step 1: Write the failing tests**

```ts
// order-text.test.ts
it('formatsExactText', () => expect(formatOrderText([
  { activistId: 1, firstName: 'Ана', lastName: 'Бабић', facultyOrProfession: 'ФОН', type: 'STUDENT' },
  { activistId: 2, firstName: 'Жарко', lastName: 'Ћирић', facultyOrProfession: ' лекар ', type: 'CITIZEN' },
])).toBe('=================\nАна, ФОН, студент\nЖарко, лекар, грађанин\n================='))
it('omitsLastName', () => expect(formatOrderText([
  { activistId: 1, firstName: 'Ана', lastName: 'Бабић', facultyOrProfession: 'ФОН', type: 'STUDENT' },
])).not.toContain('Бабић'))
it('missingFacultyTreatsNullAndBlankAsMissing')  // [null, '   ', 'ФОН'] → returns the first two
```

`api.test.tsx`: `order([1,2])` posts `('/api/accreditation-orders', { activistIds: [1,2] })`; `add([3])` posts to `/api/accreditation-orders/draft`; `remove(3)` deletes `/api/accreditation-orders/draft/3`. Add `orderInvalidatesActivistAndActionCaches`: seed `['activists', {}]`, `['activist', 1]` and `['action', 5]` in the client, run `useOrderAccreditations().mutateAsync([1])` with `order` mocked, and assert all three are `isInvalidated`.

- [ ] **Step 2: Run and verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/accreditation-orders`
Expected: FAIL (modules missing).

- [ ] **Step 3: Implement** the types, keys, strings, API and formatter with the signatures above.

- [ ] **Step 4: Run the same tests, plus `npx tsc -b`, and verify they pass.** Expected: PASS, no type errors (`satisfies Record<ErrorCode, string>` on `errors` forces the new message).

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "Accreditation orders data layer: draft API hooks and order text formatter"
```

---

### Task 4: Акредитације page: list, add (picker), remove, route and nav

**Files:**
- Create: `ot-sg-vdv-fe/src/features/accreditation-orders/AddToOrderSheet.tsx`, test `AddToOrderSheet.test.tsx`
- Create: `ot-sg-vdv-fe/src/features/accreditation-orders/AccreditationOrdersPage.tsx`, test `AccreditationOrdersPage.test.tsx`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (`nav.accreditations`, `accreditationOrders` section: proposed copy from Global Constraints)
- Modify: `ot-sg-vdv-fe/src/app/router.tsx`, `ot-sg-vdv-fe/src/app/BottomNav.tsx`, test `BottomNav.test.tsx`

**Interfaces:**
- Consumes: Task 3 hooks and `missingFaculty`; `useActivists({ accreditation: 'NOT_ORDERED', q })`; `FormSheet`, `ListState`, `Card`, `Button`.
- Produces: `export function AccreditationOrdersPage()`. `export function AddToOrderSheet({ open, onOpenChange, drafted }: { open: boolean; onOpenChange: (o: boolean) => void; drafted: ReadonlySet<number> })`.

- [ ] **Step 1: Write the failing tests**

```
AddToOrderSheet.test.tsx
it('listsOnlyNotOrderedActivists')        // activistsApi.list called with filter containing accreditation: 'NOT_ORDERED'
it('disablesAlreadyDrafted')              // drafted={1} → row 1 checkbox disabled, shows 'Већ на списку'
it('addsSelectedAndCloses')               // check 2 and 3, click 'Додај (2)' → accreditationOrdersApi.add([2,3]); sheet closes
it('showsConflictError')                  // add rejects ApiError ACCREDITATION_NOT_ORDERABLE → toast with strings.errors text; sheet stays open

AccreditationOrdersPage.test.tsx
it('listsDraftRowsInServerOrder')         // listitems by aria-label 'Ана Бабић', 'Жарко Ћирић'; each shows faculty and type label (Студент/Грађанин)
it('flagsRowWithoutFaculty')              // facultyOrProfession null → row shows 'Без факултета/професије'
it('removeButtonCallsApi')                // click 'Уклони Ана Бабић' → remove(1)
it('emptyStateAndDisabledOrder')          // [] → 'Нема активиста за наручивање.' and 'Наручи' disabled
it('coordinatorCanOpenPage')              // renderWithProviders with me: coordinator, route '/akreditacije' → heading 'Наручивање акредитација'

BottomNav.test.tsx
// coordinator links: Активисти, Акције, Акредитације; admin: Активисти, Акције, Акредитације, Експорти, Корисници
```

- [ ] **Step 2: Run and verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/accreditation-orders src/app`
Expected: FAIL.

- [ ] **Step 3: Implement `AddToOrderSheet`.** Copy `SignupPickerSheet`'s structure (debounced search, selection set, reset on close, `FormSheet`). Swap the filter, use `drafted` in place of `signedUp`, and call `useAddToDraft`.

- [ ] **Step 4: Implement `AccreditationOrdersPage`.** Page heading. Toolbar with `Додај активисте` and `Наручи` (`min-h-11`; `Наручи` disabled when the draft is empty; its click handler is a no-op until Task 5). `ListState` around a `<ul>` of `<li aria-label="<first> <last>">` cards: name (`font-semibold`), faculty or the destructive `Без факултета/професије`, `strings.activists.types[type]`, and a ghost icon `X` button with aria-label `Уклони <first> <last>`.

- [ ] **Step 5: Wire the route and nav.** In `router.tsx`, add `{ path: '/akreditacije', element: <AccreditationOrdersPage /> }` after `/akcije/:id` (no `RequireAdmin`). In `BottomNav.tsx`, add `{ to: '/akreditacije', label: strings.nav.accreditations, icon: IdCard }` right after the Акције item.

- [ ] **Step 6: Run the Step 2 tests and verify they pass.** Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "Акредитације page: shared draft list with add picker and remove, nav item after Акције"
```

---

### Task 5: The „Наручи“ flow: warning, copy, Послато / Откажи

**Files:**
- Modify: `ot-sg-vdv-fe/src/features/accreditation-orders/AccreditationOrdersPage.tsx`, test `AccreditationOrdersPage.test.tsx`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts`

**Interfaces:**
- Consumes: `useAccreditationDraft().refetch`, `missingFaculty`, `formatOrderText`, `useOrderAccreditations` (Task 3); `ConfirmDialog` (its cancel button is `strings.common.cancel` = `Откажи`); `Dialog`.
- Produces: no new exports.

- [ ] **Step 1: Write the failing tests** (`navigator.clipboard.writeText` mocked with `vi.fn()`):

```
it('orderCopiesFreshDraft')                 // initial draft [a]; draft() mock returns [a,b] on the refetch → writeText called with text for [a,b]
it('missingFacultyBlocksAndListsAll')       // draft [a(no faculty), b('  '), c] → dialog 'Наручивање није могуће' lists 'a' and 'b' names; writeText not called
it('afterCopyShowsPopupWithExactText')      // dialog text contains 'Акредитације за наручивање су копиране. Пошаљи овај списак Ћесли (tg: @onajcupavi) пре него што наставиш.'
it('poslatoOrdersExactlyCopiedIds')         // click 'Послато' → order([a.id, b.id]) even if draft query later changes; success toast; dialog closes
it('otkaziChangesNothing')                  // click 'Откажи' → order not called, dialog closes
it('clipboardFailureShowsToastNoPopup')     // writeText rejects → toast 'Копирање није успело.', no 'Послато' button
it('orderFailureKeepsDialogOpen')           // order rejects → error toast, dialog stays open for retry
```

- [ ] **Step 2: Run and verify they fail**

Run: `cd ot-sg-vdv-fe && npx vitest run src/features/accreditation-orders/AccreditationOrdersPage.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement the handler.** `const { data } = await draft.refetch()`. If that refetch errors, show the `loadError` toast. If `missingFaculty(data)` is non-empty, open the warning dialog with those names. Otherwise `writeText(formatOrderText(data))` (same guard as `ActionDetailPage.copyTeams`). On success, store `copiedIds = data.map(e => e.activistId)` in state and open the `ConfirmDialog` (title `Списак је копиран`, description = the exact popup text, `confirmLabel` `Послато`, `pending` = mutation pending). `onConfirm` calls `order.mutate(copiedIds)`; on success it closes, clears `copiedIds` and shows the success toast. The warning dialog is a plain `Dialog` with a `<ul>` of names and a single `У реду` button.

- [ ] **Step 4: Run the full frontend checks**

Run: `cd ot-sg-vdv-fe && npm run lint && npm test && npm run build`
Expected: all pass.

- [ ] **Step 5: Check it in the browser.** Run `preview_start` (`.claude/launch.json`) and sign in as a coordinator. Add 2 activists, one without faculty → `Наручи` shows the warning. Fix the faculty from the activist page → the row updates. `Наручи` → the clipboard has the exact text (first names only) and the popup shows. `Послато` → the draft empties, both activists show `Наручена` on Активисти, and they no longer appear in the picker. Check the 375×812 layout: the admin bottom nav fits 5 items. Take a screenshot.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "Наручи: copy accreditation order list, block on missing faculty, Послато marks copied activists ORDERED"
```
