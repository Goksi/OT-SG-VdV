# OT-SG-VdV — *frontend*

**Српски** | [English](README.en.md)

**Садржај**

1. [Преглед](#1-преглед)
2. [Технологије](#2-технологије)
3. [Локално покретање и скрипте](#3-локално-покретање-и-скрипте)
4. [Структура пројекта](#4-структура-пројекта)
5. [Рутирање и заштита страница](#5-рутирање-и-заштита-страница)
6. [Пријава и сесија на клијенту](#6-пријава-и-сесија-на-клијенту)
7. [API слој](#7-api-слој)
8. [Стање и кеш (*TanStack Query*)](#8-стање-и-кеш-tanstack-query)
9. [Функционалности по модулима](#9-функционалности-по-модулима)
10. [Текстови и језик](#10-текстови-и-језик)
11. [Дизајн систем и компоненте](#11-дизајн-систем-и-компоненте)
12. [PWA](#12-pwa)
13. [Верзија апликације](#13-верзија-апликације)
14. [Тестови и *lint*](#14-тестови-и-lint)
15. [Продукцијски *build* (Docker + nginx)](#15-продукцијски-build-docker--nginx)

---

## 1. Преглед

*Frontend* је *single-page* апликација (SPA) прилагођена телефону, која се може инсталирати као PWA. Са *backend*-ом разговара искључиво преко `/api/**` на истом домену, а сесију
држи *HttpOnly cookie* који *frontend* не види.

Главне странице: **Активисти**, **Акције** (смене, пријаве, тимови), **Акредитације** (заједнички списак за
наручивање), а за администраторе још **Историја извоза** и **Корисници**.

## 2. Технологије

| Област | Технологија |
|---|---|
| Језик | TypeScript ~7.0 |
| UI | React 19 |
| *Build* / *dev server* | Vite 8 (`@vitejs/plugin-react`) |
| Рутирање | React Router 8 (`createBrowserRouter`) |
| Серверско стање | TanStack Query 5 |
| Стилови | Tailwind CSS 4 (`@tailwindcss/vite`), `tw-animate-css` |
| Компоненте | *shadcn/ui* (стил *new-york*) над *Radix UI* (`radix-ui`), `vaul` (*drawer*), `sonner` (*toast*), `lucide-react` (иконе) |
| *Drag and drop* | `@dnd-kit/core` |
| Телефони | `libphonenumber-js` (само приказ) |
| PWA | `vite-plugin-pwa` (*Workbox*), `@vite-pwa/assets-generator` |
| Тестови | Vitest 5, Testing Library, jsdom |
| *Lint* | `oxlint` |

## 3. Локално покретање и скрипте

Потребно: Node.js 24 (исти као у CI-ју и у Docker *image*-у) и покренут *backend* на `http://localhost:8080`
(видите [ot-sg-vdv-be/README.md](../ot-sg-vdv-be/README.md#4-локално-покретање)).

```powershell
npm ci
npm run dev
```

Апликација је на `http://localhost:5173`. Vite *dev server* прослеђује `/api` на `http://localhost:8080`
(`server.proxy` у [vite.config.ts](vite.config.ts)), па *cookie*-ји и CSRF раде као у продукцији (исти *origin*).

**Google Client ID.** Vite га узима редом из:

1. променљиве окружења `VITE_GOOGLE_CLIENT_ID` (користи је Docker *build*);
2. `GOOGLE_CLIENT_ID` из `.env` у **корену репозиторијума** (исти фајл који чита *backend*).

Без њега дугме за пријаву се не приказује и појављује се порука да пријава није доступна. *Google OAuth* клијент
мора да има `http://localhost:5173` међу дозвољеним *JavaScript origin*-има.

| Скрипта | Опис |
|---|---|
| `npm run dev` | *Dev server* са HMR-ом |
| `npm run build` | `tsc -b` (провера типова), па `vite build` у `dist/` |
| `npm run preview` | Локални сервер за готов `dist/` |
| `npm run lint` | `oxlint` |
| `npm test` | Vitest, једно покретање (`vitest run`) |
| `npm run test:watch` | Vitest у *watch* режиму |

Иконе за PWA и *favicon* се праве из `public/suss.png` (подешавања у [pwa-assets.config.ts](pwa-assets.config.ts)):

```powershell
npx pwa-assets-generator
```

Направљене иконе су у репозиторијуму, па ово треба покренути само када се промени лого.

## 4. Структура пројекта

```
ot-sg-vdv-fe/
├── Dockerfile, nginx.conf        продукцијски image
├── index.html                    улаз; учитава Google Identity Services скрипту
├── vite.config.ts                Vite, PWA manifest, proxy, Vitest, верзија
├── pwa-assets.config.ts          генерисање икона
├── public/                       иконе, pocetna.html (јавна почетна страница)
└── src/
    ├── main.tsx                  покретање: install prompt, router, providers
    ├── index.css                 Tailwind + токени бренда
    ├── app/                      router, guards, AppShell, BottomNav, HeaderMenu, providers
    ├── features/                 по један директоријум за сваку функционалност
    │   ├── auth/                 пријава, чекање одобрења, useMe
    │   ├── activists/            листа, филтери, детаљ, форма, извоз
    │   ├── actions/              листа, детаљ, смене, пријаве, увоз листе
    │   │   └── team-board/       табла тимова, drag and drop, премештање
    │   ├── accreditation-orders/ списак за наручивање акредитација
    │   ├── exports/              историја извоза (администратор)
    │   ├── users/                корисници (администратор)
    │   ├── about/                дијалог „О апликацији“ (верзије)
    │   └── pwa/                  инсталација на телефону и рачунару
    ├── components/
    │   ├── ui/                   shadcn/ui компоненте
    │   └── patterns/             заједнички обрасци апликације
    ├── i18n/strings.ts           сав текст интерфејса
    ├── lib/                      api, формат, query кључеви, верзија, utils
    ├── types/api.ts              TypeScript типови API уговора
    ├── assets/                   логотипи
    └── test/                     setup и renderWithProviders
```

Сваки директоријум у `features/` обично има `api.ts` (позиви и *hook*-ови за *TanStack Query*), странице и
компоненте, и тестове поред фајла који тестирају (`*.test.ts(x)`). Увоз иде преко алијаса `@/` → `src/`.

## 5. Рутирање и заштита страница

Руте су у [src/app/router.tsx](src/app/router.tsx). Путање су на српском (латиница):

| Путања | Страница | Приступ |
|---|---|---|
| `/login` | `LoginPage` | сви |
| `/pending` | `PendingPage` | пријављени, чекају одобрење |
| `/` | преусмерава на `/aktivisti` | активни |
| `/aktivisti`, `/aktivisti/:id` | листа и детаљ активисте | активни |
| `/akcije`, `/akcije/:id` | листа и детаљ акције | активни |
| `/akreditacije` | списак за наручивање | активни |
| `/eksporti` | историја извоза | администратор |
| `/korisnici` | корисници | администратор |
| `*` | преусмерава на `/` | |

Заштита ([src/app/guards.tsx](src/app/guards.tsx)):

- `SessionRoot` је корен свих рута. Региструје обраду грешке `401` (видите 6.3) и, на телефону који апликацију није
  инсталирао, приказује екран за инсталацију уместо странице (видите [12](#12-pwa)).
- `RequireActive` пушта само активне кориснике: непријављени иду на `/login`, а `PENDING` на `/pending`. Док се
  корисник учитава приказује се *skeleton*, а ако учитавање не успе, порука и дугме „Покушај поново“.
- `RequireAdmin` враћа координатора на `/aktivisti`. Ово само сакрива странице: права проверава *backend*.

Стање листа (претрага, филтери, картица, страна) чува се у URL параметрима (`useSearchParams`, са `replace`), па се
може поделити линком и преживи освежавање:

| Страница | Параметри |
|---|---|
| Активисти | `q`, `type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined` |
| Акције | `status=FINISHED` (без параметра: активне) |
| Корисници | `status` |
| Историја извоза | `page` (од 1), `size` (20, 50, 100) |

[`AppShell`](src/app/AppShell.tsx) је оквир пријављеног дела: црвено заглавље са логом, мени (⋮ → „О апликацији“) и
одјава; навигација ([`BottomNav`](src/app/BottomNav.tsx)) је доња трака на телефону, а од ширине `md` лева бочна
трака. Администратор у навигацији види и број корисника који чекају одобрење.

## 6. Пријава и сесија на клијенту

### 6.1 Google пријава

1. `index.html` асинхроно учитава `https://accounts.google.com/gsi/client`.
2. [`renderGoogleButton`](src/features/auth/google.ts) чека скрипту (провера сваких 100 ms, највише 10 s), позива
   `google.accounts.id.initialize` (`ux_mode: 'popup'`) и исцртава дугме на српском. Ако нема *Client ID*-ја или се
   скрипта не учита, позива се `onUnavailable`.
3. *Callback* шаље `credential` на `POST /api/auth/google` (`useLogin`). После успеха се из кеша бришу сви подаци
   претходног корисника, а `me` се поставља на одговор.

Типови за *Google Identity Services* су у [gis.d.ts](src/features/auth/gis.d.ts).

### 6.2 `useMe`

[`useMe`](src/features/auth/useMe.ts) је извор истине о кориснику: `GET /api/auth/me`, где `401` значи `null`
(није пријављен), а не грешку. `useIsAdmin()` враћа `true` само за `ACTIVE` + `ADMINISTRATOR`.

`PendingPage` проверава стање сваких 30 s и сама прелази на `/aktivisti` када администратор одобри налог.

### 6.3 Одјава и истекла сесија

- `useLogout` позива `POST /api/auth/logout` и тек после успеха брише корисника локално. Ако одјава не успе, корисник
  остаје пријављен и види поруку, јер би у супротном сесија и даље била жива на серверу.
- **Сваки** `401` из било ког позива (истекла сесија, суспензија) позива обраду коју је регистровао `SessionRoot`:
  `signOutLocally` поставља `me = null`, па *guard*-ови шаљу на `/login`. Код грешке (нпр. `ACCOUNT_SUSPENDED`) се
  чува у кешу као `authNotice` и једном приказује на страници за пријаву.

## 7. API слој

Сва HTTP комуникација иде кроз [src/lib/api.ts](src/lib/api.ts):

```ts
api.get<T>(path, params?)   api.post<T>(path, body?)   api.put<T>(path, body?)
api.patch<T>(path, body?)   api.del<T>(path)           api.download(path, params?)
```

- `fetch` са `credentials: 'same-origin'`; *cookie* `vdv_session` шаље прегледач.
- **CSRF**: за сваки захтев осим `GET` чита се *cookie* `XSRF-TOKEN` и шаље као заглавље `X-XSRF-TOKEN`.
- Параметри са вредношћу `undefined`, `null` или `''` се не шаљу.
- `204` и празно тело враћају `undefined`.
- Сваки одговор који није `2xx` постаје `ApiError { status, code, fieldErrors }`. `code` је из `problem+json`
  одговора *backend*-а, или `UNKNOWN` ако тело није JSON (нпр. страница грешке *proxy*-ја).
- `errorMessage(e)` враћа ћирилички текст за `code` из `strings.errors` (непознати кодови и мрежне грешке дају
  општу поруку), а `fieldErrorMessage(code)` текст за грешку поља из `strings.fieldErrors`.
- `download` преузима датотеку (xlsx извоз) и чита име из `Content-Disposition` (`filename*=UTF-8''…` има предност).
  `saveBlob` је нуди прегледачу и ослобађа URL тек после 30 s, јер Safari на iOS-у прекида чување ако се то уради
  одмах.

TypeScript типови свих захтева и одговора су у [src/types/api.ts](src/types/api.ts) и морају да прате DTO-ове
*backend*-а. Сваки модул има свој објекат са позивима (`activistsApi`, `actionsApi`, `accreditationOrdersApi`,
`usersApi`, `exportsApi`, `versionApi`, `authApi`).

## 8. Стање и кеш (*TanStack Query*)

Серверско стање живи само у *TanStack Query* кешу; нема глобалног *store*-а. Подразумевана подешавања
([providers.tsx](src/app/providers.tsx)):

- `staleTime: 30 s`;
- *retry*: грешке клијента (`4xx`) се не понављају, а мрежне грешке и `5xx` још два пута.

Кључеви су на једном месту, у [src/lib/query-keys.ts](src/lib/query-keys.ts):

| Кључ | Подаци |
|---|---|
| `['me']` | пријављени корисник (`staleTime` 5 min) |
| `['authNotice']` | код грешке последње принудне одјаве |
| `['version']` | верзија *backend*-а |
| `['users', status]` | корисници |
| `['activists', filter]` | листа активиста (*infinite query*, по 50) |
| `['activist', id]` | детаљ активисте |
| `['actions', status]` | листа акција |
| `['action', id]` | детаљ акције |
| `['accreditationDraft']` | списак за наручивање |
| `['exports', page, size]` | историја извоза |

Правила освежавања:

- **Акције, смене, пријаве и тимови**: *backend* на сваку мутацију враћа цео `ActionDetail`. Заједнички
  [`useActionMutation`](src/features/actions/api.ts) га уписује у `['action', id]` и освежава листе акција. Пошто
  одговори два брза премештања могу стићи обрнутим редом, свака мутација памти редни број почетка и одговор не
  преписује одговор мутације која је почела касније. Ако *backend* врати `ACTION_FINISHED` (неко други је завршио
  акцију), акција се поново учитава и страница прелази у режим само за читање.
- **Активисти**: сачуван активиста се уписује у `['activist', id]`, а освежавају се листе активиста и акције (име се
  види у пријавама). Измена и брисање освежавају и списак за наручивање.
- **Наручивање** означава активисте као `ORDERED`, па освежава активисте и акције (троуглови акредитације на табли
  тимова).
- **Извоз** освежава историју извоза и када не успе, јер *backend* бележи сваки покушај.
- Листа активиста и историја извоза користе `keepPreviousData`, па се при промени претраге или стране не приказује
  празан *skeleton*.
- Списак за наручивање се поново учитава при повратку на картицу прегледача (ако су подаци старији од 30 s), да би
  се виделе измене других координатора. Пре наручивања се увек учитава изнова.

## 9. Функционалности по модулима

### 9.1 Активисти (`features/activists`)

- **Листа** ([ActivistsPage](src/features/activists/ActivistsPage.tsx)): претрага са задршком од 300 ms, филтери
  (на телефону у *drawer*-у [ActivistFilterSheet](src/features/activists/ActivistFilterSheet.tsx), на рачунару
  [ActivistFilterControls](src/features/activists/ActivistFilterControls.tsx)), активни филтери као *chip*-ови и
  дугме „Поништи“. На телефону је листа картица, на рачунару табела. Дугме „Учитај још“ учитава следећу страну док
  *backend* враћа `hasNext`.
  Логика URL параметара је у [filter.ts](src/features/activists/filter.ts).
- **Форма** ([ActivistForm](src/features/activists/ActivistForm.tsx) у [ActivistFormSheet](src/features/activists/ActivistFormSheet.tsx)):
  клијентска провера обавезних поља (име, презиме, телефон, тип, пол); грешке поља са *backend*-а (`fieldErrors`) се
  приказују поред поља, а остале грешке у дну форме. Може се отворити и са унапред попуњеним подацима (из увоза
  листе).
- **Детаљ** ([ActivistDetailPage](src/features/activists/ActivistDetailPage.tsx)): подаци, историја учешћа, измена и
  брисање уз потврду.
- **Извоз** ([ExportActivistsDialog](src/features/activists/ExportActivistsDialog.tsx)): избор „само активисти са
  акцијама“ и преузимање xlsx-а.
- Стања акредитације: [accreditation.ts](src/features/activists/accreditation.ts).

### 9.2 Акције (`features/actions`)

- **Листа** ([ActionsPage](src/features/actions/ActionsPage.tsx)): активне и завршене, нова акција.
- **Форма** ([ActionFormSheet](src/features/actions/ActionFormSheet.tsx)): назив, датум, локација, број смена.
  Смањење са 2 на 1 смену тражи потврду, јер се смена 2 брише.
- **Детаљ** ([ActionDetailPage](src/features/actions/ActionDetailPage.tsx)): измена, брисање, завршетак (уз
  потврду), „Копирај тимове“ и картице смена. Завршена акција је само за читање.
- **Смена** ([ShiftPanel](src/features/actions/ShiftPanel.tsx)): пријављени (уклањање са ✕), „Додај из листе“
  ([SignupPickerSheet](src/features/actions/SignupPickerSheet.tsx)), „Налепи листу“, прављење и поновно прављење
  тимова, нови празан тим.
- **Увоз налепљене листе**: [PasteImportSheet](src/features/actions/PasteImportSheet.tsx) шаље текст на
  `import-preview`, а [ImportReview](src/features/actions/ImportReview.tsx) приказује групе „Пронађени“, „Нејасни“ и
  „Нису пронађени“. Ненађене особе се могу одмах направити (форма активисте са попуњеним именом или телефоном), после
  чега прелазе међу пронађене. Ништа се не уписује до „Додај изабране (N)“.
- **Копирање тимова** ([copy-teams.ts](src/features/actions/copy-teams.ts)): текст за Телеграм, без празних тимова,
  са насловом смене када акција има две смене.
- **Назив тима** ([team-label.ts](src/features/actions/team-label.ts)): „Тим 2“ или „Смена 1 · Тим 2“.

### 9.3 Табла тимова (`features/actions/team-board`)

- [TeamBoard](src/features/actions/team-board/TeamBoard.tsx) приказује картице тимова
  ([TeamCard](src/features/actions/team-board/TeamCard.tsx)) и колону „Нераспоређени“. Члан
  ([MemberChip](src/features/actions/team-board/MemberChip.tsx)) носи ознаке С/Г и М/Ж.
- **Премештање на телефону**: додир на члана отвара [MoveSheet](src/features/actions/team-board/MoveSheet.tsx) са
  списком тимова.
- **Премештање на рачунару**: *drag and drop* ([useBoardDnd](src/features/actions/team-board/useBoardDnd.ts)) мишем
  (после 6 px) или тастатуром (`Space` почиње и завршава, `Escape` отказује; `Enter` остаје за отварање листе).
  Додир никад не покреће превлачење. Читачи екрана добијају најаве на српском.
- **Акредитације** ([accreditation-warning.tsx](src/features/actions/team-board/accreditation-warning.tsx)): на
  активној акцији црвени троугао значи `NOT_ORDERED`, а жути `MADE`. На телефону се значење исписује изнад тимова.
  Из листе за премештање:
  - „Акредитација дата активисти“ (`useMarkAccreditationGiven`): поново учита активисту и, само ако је и даље `MADE`,
    пошаље `PUT` са `GIVEN`; у супротном пријављује да се стање променило и освежава таблу;
  - „Додај акредитацију за наручивање“ додаје активисту на заједнички списак (или пише „Већ на списку“).
- Ознаке „Материјал дат“ и „Привезак дат“ су `PATCH` на тим; празан тим се може обрисати.

### 9.4 Акредитације (`features/accreditation-orders`)

[AccreditationOrdersPage](src/features/accreditation-orders/AccreditationOrdersPage.tsx):

- Заједнички списак, додавање ([AddToOrderSheet](src/features/accreditation-orders/AddToOrderSheet.tsx), нуди само
  активисте у стању `NOT_ORDERED`) и уклањање.
- **„Наручи“**:
  1. поново учитава списак; празан списак или активисти без факултета/занимања зауставља наручивање (порука са
     именима);
  2. копира текст ([order-text.ts](src/features/accreditation-orders/order-text.ts): само име, факултет/занимање,
     тип, између редова `=================`);
  3. приказује „Списак је копиран“ и чека да корисник пошаље списак;
  4. „Послато“ шаље **тачно копиране** `id`-јеве на `POST /api/accreditation-orders`.
- Копирање: где постоји `ClipboardItem`, упис у оставу почиње синхроно у оквиру клика (WebKit дозвољава упис само у
  корисничкој акцији), а текст стиже као *promise* после поновног учитавања. Ако упис не успе, отвара се прозор
  „Копирај списак“ са текстом и дугметом за копирање.

### 9.5 Администрација

- **Корисници** ([UsersPage](src/features/users/UsersPage.tsx)): филтер по стању; дугмад зависе од стања
  (`PENDING`: одобри/одбиј; `SUSPENDED`: реактивирај; активни координатор: унапреди/суспендуј, суспензија уз
  потврду). Администратори и сопствени ред немају акције.
- **Историја извоза** ([ExportHistoryPage](src/features/exports/ExportHistoryPage.tsx)): страничење преко URL-а;
  страна иза последње се аутоматски преусмерава на последњу.

### 9.6 Остало

- **О апликацији** ([AboutDialog](src/features/about/AboutDialog.tsx)): верзија *frontend*-а и *backend*-а
  (`GET /api/version` се позива тек када се дијалог отвори).
- **Форматирање** ([src/lib/format.ts](src/lib/format.ts)):
  - `formatDate`: „23. новембар 2026.“; вредност `yyyy-MM-dd` је календарски дан и приказује се исто у свакој
    временској зони;
  - `formatDateTime`: датум и време у `Europe/Belgrade`, без обзира на зону уређаја;
  - `formatPhone`: српски бројеви као „064 123 4567“, страни међународно („+387 61 123 456“).

## 10. Текстови и језик

- **Сав** текст интерфејса је у [src/i18n/strings.ts](src/i18n/strings.ts), груписан по страницама (`common`,
  `app`, `nav`, `about`, `pwa`, `auth`, `exports`, `users`, `activists`, `actions`, `accreditationOrders`,
  `errors`, `fieldErrors`). Компоненте не садрже текст директно.
- Текстови који зависе од броја или имена су функције (нпр. `strings.actions.team(n)`).
- `strings.errors` мапира сваки `ErrorCode` *backend*-а на поруку; нови код на *backend*-у захтева нови кључ овде
  (иначе се приказује општа порука).
- Тест [i18n-labels.test.tsx](src/components/ui/i18n-labels.test.tsx) проверава да уграђени натписи *shadcn*
  компоненти (нпр. „Затвори“ у дијалогу и у *toast*-у) нису остали на енглеском.
- `index.html` и *manifest* су `lang="sr-Cyrl"`; датуми се форматирају са `sr-Cyrl-RS`.

## 11. Дизајн систем и компоненте

- **Токени бренда** у [src/index.css](src/index.css) (исти као у OT-Prostori): црвена `#B40000` (*primary*), крем
  `#F4E9E2` (позадина), браон `#8A6A5B` (*secondary*), тамна `#2E2E2E` (текст). Остале боје се изводе са
  `color-mix`.
- **`components/ui/`**: *shadcn/ui* компоненте (*Button*, *Dialog*, *Drawer*, *Select*, *Tabs*, *Tooltip*, ...). Мењају се
  ретко и само када је потребно прилагођавање.
- **`components/patterns/`**: обрасци ове апликације:
  - `FormSheet` / `FormFooter`: форма у доњем *drawer*-у (`vaul`) са грешком сервера и дугметом „Сачувај“;
  - `ConfirmDialog`: потврда да/не; дугме је онемогућено док захтев траје (двоструки додир шаље један захтев);
  - `ListState`: учитавање, грешка и празна листа (при неуспелом освежавању остају стари подаци уз упозорење);
  - `LabelledSelect`, `SegmentedChoice`: избор са видљивом ознаком;
  - `filterChip` / `toggleChip` (црвени и браон *chip*), `tapLink`.
- **Прво телефон**: циљеви за додир су најмање 44 px (`min-h-11`), поштују се `env(safe-area-inset-*)`, а распоред
  се шири од `md` (бочна навигација, табеле уместо картица, шире странице).
- **Приступачност**: `aria-label` на дугмадима са иконом, `role="alert"` за грешке, `aria-busy` при учитавању,
  најаве за *drag and drop*.

## 12. PWA

Подешено у [vite.config.ts](vite.config.ts) преко `vite-plugin-pwa`:

- *Manifest*: „Од врата до врата Стари град“ / „ВдВ Стари град“, `display: standalone`, боје бренда, иконе 64, 192,
  512 и *maskable* 512.
- *Service worker* (`registerType: 'autoUpdate'`) кешира **само љуску апликације** (JS, CSS, HTML, слике). API
  одговори се не кеширају. Навигација пада на `/index.html`, осим `/api/` и `/pocetna`.
- `pocetna.html` и `suss.png` нису у кешу: `/pocetna` је јавна почетна страница (потребна за *Google OAuth consent
  screen*) и увек долази са сервера.

Инсталација ([features/pwa](src/features/pwa)):

- `beforeinstallprompt` се хвата одмах при старту (`startInstallPromptCapture` у `main.tsx`), јер га Chromium шаље
  само једном, а страница за пријаву није унутар `AppShell`-а.
- **Телефон** (неинсталирана апликација): цео екран са упутством ([PhoneInstallScreen](src/features/pwa/PhoneInstallScreen.tsx)).
  Варијанте: Android са системским дијалогом, Android ручно, iPhone Safari, iPhone Chrome. „Настави у претраживачу“
  га скрива до краја сесије (`sessionStorage` кључ `vdv.installScreenDismissed`).
- **Рачунар / таблет**: мали банер ([InstallBanner](src/features/pwa/InstallBanner.tsx)); затварање се памти
  (`localStorage` кључ `vdv.installDismissed`).
- Препознавање уређаја је у [device.ts](src/features/pwa/device.ts) (iPad и Android таблети нису телефони).

## 13. Верзија апликације

Верзија је `BUILD_NUMBER` из CI-ја (иста као верзија *backend*-а), или `develop` ако није постављена
([app-version.ts](src/lib/app-version.ts)). При *build*-у:

- уписује се у `import.meta.env.VITE_APP_VERSION` (приказ у дијалогу „О апликацији“);
- додаје се `<meta name="app-version" content="…">` у `index.html`, па се верзија постављене апликације види и у
  изворном коду странице.

## 14. Тестови и *lint*

```powershell
npm test
npm run lint
npm run build
```

Сва три корака покреће CI на сваком *pull request*-у ка `develop` (видите [docs/workflows.md](../docs/workflows.md)).

- Vitest у окружењу `jsdom`, са глобалним API-јем (`describe`, `it`, `expect`).
- `vite.config.ts` поставља `TZ=Europe/Belgrade`, па тестови датума не зависе од машине.
- [src/test/setup.ts](src/test/setup.ts): `jest-dom` *matcher*-и, чишћење после теста и замене за API-је којих нема у
  jsdom-у (`matchMedia`, `ResizeObserver`, `scrollIntoView`, *pointer capture*), а користе их *Radix* и `vaul`.
- [src/test/render.tsx](src/test/render.tsx): `renderWithProviders(ui, { route, path, me })` монтира компоненту
  у *memory router* и нов `QueryClient` (без *retry*-ја, бесконачан `staleTime`), уз опционо унапред постављеног
  корисника (`me: null` је непријављен).
- Мрежа се у тестовима замењује (*mock*): API модули преко `vi.mock(...)`, а у тестовима `lib/api` сам `fetch`.

Тестови стоје поред кода (`*.test.ts` / `*.test.tsx`, 42 фајла) и покривају: `lib/api` (CSRF, грешке, преузимање),
форматирање, *guard*-ове и навигацију, пријаву, све странице, табле тимова и упозорења акредитација, увоз листе,
текст за копирање тимова и наручивања, филтере и PWA логику.

`oxlint` ([.oxlintrc.json](.oxlintrc.json)) користи *plugin*-ове `react`, `typescript` и `oxc`, са грешком за
`react/rules-of-hooks`. `tsc -b` у `build`-у ради строгу проверу типова (`noUnusedLocals`, `noUnusedParameters`,
`erasableSyntaxOnly`, ...).

## 15. Продукцијски *build* (Docker + nginx)

[Dockerfile](Dockerfile):

1. Фаза `build` (`node:24-alpine`): `npm ci`, па `npm run build`. `VITE_GOOGLE_CLIENT_ID` и `BUILD_NUMBER` су
   *build* аргументи (уграђују се у *bundle*); `BUILD_NUMBER` је после `npm ci`, па нова верзија не поништава кеш
   зависности.
2. Фаза извршавања (`nginx:1.28-alpine`): `dist/` у `/usr/share/nginx/html` и [nginx.conf](nginx.conf), порт `80`.

`nginx.conf` служи само статичке датотеке (`/api` до *backend*-а усмерава *Nginx Proxy Manager*):

| Путања | Понашање |
|---|---|
| `/healthz` | `200 ok` (*Docker healthcheck*) |
| `/api/…`, `/actuator/…` | `404`: погрешно усмерен API позив треба да падне, а не да добије `index.html` |
| `/index.html`, `/sw.js`, `/registerSW.js`, `/manifest.webmanifest` | `Cache-Control: no-cache` (нова верзија стиже одмах) |
| `/assets/…` | `max-age=31536000, immutable` (имена садрже *hash*) |
| `/pocetna`, `/pocetna.html` | увек `pocetna.html`, никад SPA |
| остало | `try_files` → `index.html` (SPA рутирање) |

Укључен је и `gzip` за JS, CSS, JSON, *manifest* и SVG, а `server_tokens` је искључен.
