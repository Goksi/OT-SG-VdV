# Phone Install Screen Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the React app is opened in a phone browser (iPhone or Android), show a full-screen screen that offers to install the PWA (Android) or explains how to add it to the home screen (iPhone), and can be dismissed for the rest of the browser session.

**Architecture:** A pure `detectPhone()` classifier picks the phone kind from the user agent. A `usePhoneInstallScreen()` hook combines that with the existing `installPromptStore` (the captured `beforeinstallprompt` event), standalone detection and a `sessionStorage` flag, and returns which screen variant to show. `SessionRoot`, the root route element, renders `<PhoneInstallScreen />` *instead of* `<Outlet />` while a variant is active, so the screen also covers `/login` and `/pending`. The existing small `InstallBanner` stays for desktop and tablets and is hidden on phones.

**Tech Stack:** React 19, React Router 8, Tailwind 4, shadcn `Button`, lucide-react, Vitest 5 + Testing Library (jsdom).

**Spec:** No separate spec doc. The requirements are the user's request plus their answers from 2026-11-25, listed under Global Constraints. Project-wide rules come from `docs/superpowers/specs/2026-11-23-vdv-poc-spec.md` (all UI text in Serbian Cyrillic).

## Global Constraints

- Applies only to **phones**: iPhone/iPod, and Android with `Mobile` in the UA. iPad, Android tablets and desktop get **no** full screen; they keep today's `InstallBanner` unchanged.
- **Full-screen** screen covering the whole viewport, shown on **every route of the React app, including `/login` and `/pending`**. The static `/pocetna` page is **not** touched.
- Never shown when the app is already running installed (`display-mode: standalone` or `navigator.standalone === true`).
- **iPhone:** add-to-home-screen instructions with one button, **„Настави у претраживачу“**. Separate step texts for Safari and for Chrome on iOS (`CriOS` in the UA). Every other iOS browser gets the Safari text.
- **Android, native prompt available:** **„Инсталирај“** (calls `prompt()` on the captured event) and **„Не сада“**.
- **Android, native prompt not available:** manual instructions (⋮ menu → install) with one button, **„Настави у претраживачу“**. Show these straight away, and switch to the Инсталирај variant as soon as `beforeinstallprompt` arrives.
- Dismissal lasts for **this browser session only**: `sessionStorage` key `vdv.installScreenDismissed` = `'1'`. The old `localStorage` key `vdv.installDismissed` has **no** effect on the new screen.
- All copy is in Serbian Cyrillic and lives in `src/i18n/strings.ts`. The draft copy in Task 3 is for the user to review before implementation.

## Review Focus

1. **The user cancels Chrome's native install dialog.** The event is spent (one `prompt()` per event), so the screen must not fall back to the manual variant. Expected: the screen closes for the session whatever the outcome. Test `installClosesScreenEvenIfDeclined` in Task 2.
2. **The install event arrives after the screen is already showing manual steps.** Expected: the screen switches in place to Инсталирај / Не сада. Test `androidSwapsToInstallWhenPromptArrives` in Task 2.
3. **The app is opened from the home-screen icon after installing.** Expected: no screen, ever. Test `hiddenInStandalone` in Task 2.
4. **`sessionStorage` throws (private mode or blocked storage).** Expected: no crash; dismissing hides the screen for the current page load. Test `storageFailureDoesNotCrash` in Task 2.
5. **iPad, including iPadOS reporting itself as a Mac, and Android tablets.** Expected: classed as not-a-phone, so the small banner shows instead. Tests `ipadIsNotPhone`, `ipadosDesktopUaIsNotPhone` and `androidTabletIsNotPhone` in Task 1.

---

### Task 1: Phone detection

**Files:**
- Create: `ot-sg-vdv-fe/src/features/pwa/device.ts`
- Modify: `ot-sg-vdv-fe/src/features/pwa/useInstallPrompt.ts` (move `isStandalone` out, hide the banner on phones)
- Test: `ot-sg-vdv-fe/src/features/pwa/device.test.ts`, `ot-sg-vdv-fe/src/features/pwa/InstallBanner.test.tsx`

**Interfaces:**
- Produces:
  - `export type PhoneKind = 'ios-safari' | 'ios-chrome' | 'android'`
  - `export function detectPhone(nav?: Pick<Navigator, 'userAgent'>): PhoneKind | null`. Defaults to `navigator`.
  - `export function isStandalone(): boolean`, moved unchanged from `useInstallPrompt.ts`.

- [ ] **Step 1: Write the failing tests** in `device.test.ts` as `it.each` over UA strings, calling `detectPhone({ userAgent })`:

| test name | UA (abbreviated, use full realistic strings) | expected |
|---|---|---|
| `iphoneSafari` | `Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1` | `'ios-safari'` |
| `iphoneChrome` | `… (iPhone; CPU iPhone OS 18_0 like Mac OS X) … CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1` | `'ios-chrome'` |
| `iphoneFirefoxGetsSafari` | `… (iPhone; …) … FxiOS/133.0 Mobile/15E148 Safari/605.1.15` | `'ios-safari'` |
| `androidPhone` | `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36` | `'android'` |
| `androidTabletIsNotPhone` | `Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36` | `null` |
| `ipadIsNotPhone` | `Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) … Mobile/15E148 Safari/604.1` | `null` |
| `ipadosDesktopUaIsNotPhone` | `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15` | `null` |
| `desktopChrome` | `Mozilla/5.0 (Windows NT 10.0; Win64; x64) … Chrome/131.0.0.0 Safari/537.36` | `null` |

  Add `hiddenOnPhones` to `InstallBanner.test.tsx`: stub `navigator` with the Android phone UA (as `iosShowsHint` does), render `<InstallBanner />`, call `fireInstallPrompt()` and expect no `Инсталирај` button. Change the existing `iosShowsHint` test to use the iPad UA from the table, because iPhones no longer get the banner. Its assertions stay the same.

- [ ] **Step 2: Run the tests and check they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/pwa`
Expected: FAIL. `device.test.ts` cannot import `./device`; `hiddenOnPhones` finds the button.

- [ ] **Step 3: Implement `detectPhone` and `isStandalone` in `device.ts`**

Rules, in order: `/iPhone|iPod/` → `/CriOS/` ? `'ios-chrome'` : `'ios-safari'`; `/Android/` and `/Mobile/` → `'android'`; otherwise `null`. Import `isStandalone` from `./device` in `useInstallPrompt.ts`, and include `detectPhone() === null` in its `visible` expression. `detectIos` stays as it is, because iPad still needs the hint.

- [ ] **Step 4: Run the tests and check they pass**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/pwa`
Expected: PASS, with all existing `InstallBanner` tests still green.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/features/pwa
git commit -m "feat(fe): detect phones and keep the small install banner off them"
```

### Task 2: Screen state hook

**Files:**
- Create: `ot-sg-vdv-fe/src/features/pwa/usePhoneInstallScreen.ts`
- Test: `ot-sg-vdv-fe/src/features/pwa/usePhoneInstallScreen.test.tsx`

**Interfaces:**
- Consumes: `detectPhone`, `isStandalone` (Task 1); `getInstallPrompt`, `subscribeInstallPrompt`, `clearInstallPrompt` (existing `installPromptStore.ts`).
- Produces:
  - `export type InstallScreenVariant = 'android-install' | 'android-manual' | 'ios-safari' | 'ios-chrome'`
  - `export function usePhoneInstallScreen(): { variant: InstallScreenVariant | null; install(): Promise<void>; dismiss(): void }`
  - `export const SCREEN_DISMISS_KEY = 'vdv.installScreenDismissed'`

- [ ] **Step 1: Write the failing tests.** Use `renderHook` from `@testing-library/react`, and the `beforeEach`/`afterEach`, `fireInstallPrompt()` and UA-stub helpers copied from `InstallBanner.test.tsx`. Clear `sessionStorage` in `beforeEach`.
  - `nullOnDesktop`: desktop UA → `variant === null`.
  - `iosSafariVariant` / `iosChromeVariant`: iPhone UAs → `'ios-safari'` / `'ios-chrome'`.
  - `androidManualWithoutPrompt`: Android UA, no event → `'android-manual'`.
  - `androidSwapsToInstallWhenPromptArrives`: Android UA, render, then `fireInstallPrompt()` → `'android-install'`.
  - `hiddenInStandalone`: Android UA plus standalone `matchMedia` stub, with the event fired → `null`.
  - `dismissHidesForSession`: `act(() => dismiss())` → `variant === null` and `sessionStorage.getItem(SCREEN_DISMISS_KEY) === '1'`. A fresh `renderHook` → still `null`.
  - `oldBannerDismissIgnored`: `localStorage.setItem('vdv.installDismissed', '1')`, Android UA → `'android-manual'`.
  - `installClosesScreenEvenIfDeclined`: fire an event whose `userChoice` resolves `{ outcome: 'dismissed' }`, then `await act(() => install())` → `prompt` called once, `variant === null`, `getInstallPrompt() === null`.
  - `storageFailureDoesNotCrash`: `Storage.prototype.getItem`/`setItem` throw; Android UA → `'android-manual'`; after `dismiss()` → `null`.

- [ ] **Step 2: Run the tests and check they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/pwa/usePhoneInstallScreen.test.tsx`
Expected: FAIL, module not found.

- [ ] **Step 3: Implement `usePhoneInstallScreen()`.** Follow the shape of `useInstallPrompt`: `useSyncExternalStore` for the event, and lazy `useState` for phone kind, standalone and dismissed (with `sessionStorage` reads and writes in try/catch). Variant: `null` if the phone kind is null, standalone or dismissed; for `'android'`, `'android-install'` when an event is stored, otherwise `'android-manual'`; for iOS, the kind itself. `install()` awaits `deferred.prompt()`, calls `clearInstallPrompt()`, then `dismiss()`.

- [ ] **Step 4: Run the tests and check they pass**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/pwa`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add ot-sg-vdv-fe/src/features/pwa
git commit -m "feat(fe): phone install screen state (variant, install, session dismiss)"
```

### Task 3: Full-screen component, copy, and mounting in SessionRoot

**Files:**
- Create: `ot-sg-vdv-fe/src/features/pwa/PhoneInstallScreen.tsx`
- Modify: `ot-sg-vdv-fe/src/i18n/strings.ts` (add `pwa.screen`), `ot-sg-vdv-fe/src/app/guards.tsx` (`SessionRoot`)
- Test: `ot-sg-vdv-fe/src/features/pwa/PhoneInstallScreen.test.tsx`, `ot-sg-vdv-fe/src/app/guards.test.tsx`

**Interfaces:**
- Consumes: `usePhoneInstallScreen` and `InstallScreenVariant` (Task 2).
- Produces: `export function PhoneInstallScreen({ variant, onInstall, onDismiss }: { variant: InstallScreenVariant; onInstall(): void; onDismiss(): void })`. Presentational only; `SessionRoot` owns the hook.

**Draft copy (for the user to review)**, added under `strings.pwa.screen`. Reuse the existing `pwa.install` (`Инсталирај`) and `pwa.notNow` (`Не сада`):

```ts
screen: {
  title: 'Инсталирајте апликацију',
  lead: 'Додајте „ВдВ Стари град“ на почетни екран и отварајте је као праву апликацију, преко целог екрана.',
  androidInstallLead: 'Инсталација траје неколико секунди и не заузима скоро нимало простора.',
  continueInBrowser: 'Настави у претраживачу',
  iosSafariSteps: [
    'Додирните дугме Подели (квадрат са стрелицом нагоре) на дну екрана. Ако га не видите, прво додирните ⋯.',
    'Скролујте и изаберите „Додај на почетни екран“.',
    'Додирните „Додај“ у горњем десном углу.',
  ],
  iosChromeSteps: [
    'Додирните дугме Подели (квадрат са стрелицом нагоре) горе десно, поред адресе.',
    'Изаберите „Додај на почетни екран“.',
    'Додирните „Додај“.',
  ],
  androidSteps: [
    'Додирните мени ⋮ у горњем десном углу претраживача.',
    'Изаберите „Инсталирај апликацију“ или „Додај на почетни екран“.',
    'Потврдите додиром на „Инсталирај“.',
  ],
},
```

**Layout:** `fixed inset-0 z-50 overflow-y-auto bg-background` with safe-area padding. Contents, centered in a `max-w-sm` column: the app icon `/pwa-192x192.png` (96px, rounded), `<h1>` title, lead text, then either `androidInstallLead` or a numbered `<ol>` of steps. iOS steps show the lucide `Share` icon inline on step 1; Android steps show `EllipsisVertical`. Buttons are full-width with `min-h-11`, pinned to the bottom. Primary is `Инсталирај`, shown only on `android-install`. Below it is a `variant="ghost"` `Не сада` on `android-install` and `Настави у претраживачу` otherwise; on non-install variants that button is the only one, so give it the default `Button` variant. The root element is `role="dialog" aria-modal="true" aria-labelledby` pointing at the title. Follow the ot-sg-brand skill for colours and type.

- [ ] **Step 1: Write the failing tests.** In `PhoneInstallScreen.test.tsx`, render each variant with `vi.fn()` handlers:
  - `androidInstallButtons`: buttons `Инсталирај` and `Не сада` exist, and there is no `Настави у претраживачу`. Clicking them calls `onInstall` and `onDismiss` respectively.
  - `androidManualShowsSteps`: the text `Додирните мени ⋮ у горњем десном углу претраживача.` is shown, the only button is `Настави у претраживачу`, and clicking it calls `onDismiss`.
  - `iosSafariShowsSafariSteps`: shows `Скролујте и изаберите „Додај на почетни екран“.` and button `Настави у претраживачу`, with no `Инсталирај`.
  - `iosChromeShowsChromeSteps`: shows the text that starts `Додирните дугме Подели (квадрат са стрелицом нагоре) горе десно`.
  - `isLabelledDialog`: `getByRole('dialog', { name: 'Инсталирајте апликацију' })`.

  In `guards.test.tsx`:
  - `phoneSeesInstallScreenOnLogin`: stub the Android phone UA, `renderApp('/login', null)` → dialog `Инсталирајте апликацију` is shown. Click `Настави у претраживачу` → the dialog is gone and the login page renders. Clear `sessionStorage` in `afterEach`.
  - `desktopSeesNoInstallScreen`: `renderApp('/login', null)` with the default jsdom UA → no dialog.

- [ ] **Step 2: Run the tests and check they fail**

Run: `cd ot-sg-vdv-fe; npx vitest run src/features/pwa src/app/guards.test.tsx`
Expected: FAIL, `PhoneInstallScreen` not found and no dialog in the guards tests.

- [ ] **Step 3: Implement.** Add the strings, build `PhoneInstallScreen`, and change `SessionRoot` to call `usePhoneInstallScreen()` and return `<PhoneInstallScreen variant={…} onInstall={() => void install()} onDismiss={dismiss} />` instead of `<Outlet />` while `variant !== null`. Keep the `onUnauthorized` effect above that early return.

- [ ] **Step 4: Run the full suite, lint and build**

Run: `cd ot-sg-vdv-fe; npm test; npm run lint; npm run build`
Expected: all tests pass, lint clean, build succeeds. `i18n-labels.test.tsx` must still pass.

- [ ] **Step 5: Check it in the browser.** Start the dev server with `preview_start`. Call `resize_window` with preset `mobile` (it emulates an Android phone UA) and reload `/login`: you should see the manual-steps variant, and tapping `Настави у претраживачу` shows the login page. Reload: the screen stays hidden. Clear `sessionStorage` and reload: it shows again. Take a screenshot. Then set preset `desktop`: there should be no screen.

- [ ] **Step 6: Commit**

```bash
git add ot-sg-vdv-fe/src
git commit -m "feat(fe): full-screen install screen for phones on every app route"
```
