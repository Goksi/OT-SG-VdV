# OT-SG-VdV — *backend*

**Садржај**

1. [Преглед](#1-преглед)
2. [Технологије](#2-технологије)
3. [Структура пројекта](#3-структура-пројекта)
4. [Локално покретање](#4-локално-покретање)
5. [Конфигурација](#5-конфигурација)
6. [Аутентикација, улоге и безбедност](#6-аутентикација-улоге-и-безбедност)
7. [Модел података и миграције](#7-модел-података-и-миграције)
8. [REST API](#8-rest-api)
9. [Пословна логика по модулима](#9-пословна-логика-по-модулима)
10. [Грешке](#10-грешке)
11. [Конкурентност и закључавање](#11-конкурентност-и-закључавање)
12. [Тестови](#12-тестови)
13. [Верзија апликације и Docker *image*](#13-верзија-апликације-и-docker-image)

---

## 1. Преглед

*Backend* је *Spring Boot* апликација која излаже JSON REST API под `/api/**`. Њега користи искључиво *frontend*
(SPA) са истог домена: у продукцији *Nginx Proxy Manager* шаље `/api/` захтеве на *backend*, а све остало на
*frontend* контејнер.

Главни домени:

- **Корисници** (`app_user`): координатори и администратори који се пријављују *Google* налогом.
- **Активисти** (`activist`): волонтери кампање, са статусом акредитације и бројем акција.
- **Акције** (`action`) са једном или две **смене** (`shift`), **пријавама** на смену (`shift_signup`) и
  **тимовима** (`team`, `team_member`).
- **Учешћа** (`participation`): историја ко је у ком тиму био када је акција завршена.
- **Наручивање акредитација** (`accreditation_order_draft`): један заједнички списак за наручивање.
- **Извоз активиста** у xlsx и **историја извоза** (`activist_export_log`).

## 2. Технологије

| Област | Технологија |
|---|---|
| Језик | Java 21 |
| *Framework* | *Spring Boot* 4.2.0 (*Web MVC*, *Validation*, *Data JPA*, *Security*, *OAuth2 Resource Server*, *Actuator*) |
| База | PostgreSQL 16 |
| Миграције | *Flyway* (`flyway-database-postgresql`) |
| ORM | *Hibernate* (преко *Spring Data JPA*), `ddl-auto=validate` |
| JSON | *Jackson* 3 (`tools.jackson.*`) |
| JWT | *Nimbus JOSE* (преко *Spring Security*) |
| Бројеви телефона | *Google libphonenumber* 9.0.44 |
| Excel | *Apache POI* (`poi-ooxml`) 5.5.1 |
| *Build* | *Maven* (*wrapper* `mvnw`) |
| Тестови | JUnit 5, *Spring Boot Test*, *MockMvc*, *Testcontainers* (PostgreSQL 16) |

## 3. Структура пројекта

```
ot-sg-vdv-be/
├── Dockerfile                  двофазни build: JDK 21 → JRE 21
├── pom.xml                     зависности, ${revision} = верзија апликације
├── mvnw, mvnw.cmd, .mvn/       Maven wrapper
└── src/
    ├── main/
    │   ├── java/tech/goksi/vdv/
    │   │   ├── OtSgVdvBeApplication.java
    │   │   ├── config/         AppProperties, SecurityConfig, ClockConfig, RandomConfig
    │   │   ├── auth/           Google пријава, сесијски JWT, cookie, CSRF
    │   │   ├── user/           AppUser, пријава (LoginService), администрација корисника
    │   │   ├── activist/       активисти, претрага, нормализација телефона
    │   │   │   ├── export/     xlsx извоз и историја извоза
    │   │   │   └── order/      заједнички списак за наручивање акредитација
    │   │   ├── action/         акције, смене, ActionGuard, завршетак акције, учешћа
    │   │   ├── signup/         пријаве на смену, увоз налепљене листе
    │   │   ├── team/           тимови, генератор тимова, распоређивање
    │   │   ├── common/
    │   │   │   ├── error/      ErrorCode, ApiException, problem+json одговори
    │   │   │   ├── text/       NameNormalizer (ћирилица/латиница, без дијакритика)
    │   │   │   └── web/        PageResponse
    │   │   └── version/        GET /api/version
    │   └── resources/
    │       ├── application.properties
    │       ├── application-local.properties
    │       ├── db/migration/   Flyway миграције V1–V8
    │       ├── export-template.xlsx
    │       └── banner.txt
    └── test/
        ├── java/tech/goksi/vdv/   *Test (unit) и *IT (интеграциони) тестови
        └── resources/application-test.properties
```

Сваки модул прати исти распоред: `*Controller` (HTTP), `*Service` (трансакције и правила), `*Repository`
(*Spring Data JPA*), ентитети и `dto/` са *Java record* типовима за захтеве и одговоре. Ентитети мењају стање само
кроз своје методе (нпр. `AppUser.approve()`, `Action.markFinished()`), не кроз *setter*-е.

## 4. Локално покретање

Потребно: JDK 21 и Docker (за базу и за интеграционе тестове).

1. У корену репозиторијума направите `.env` од [`.env.example`](../.env.example) и попуните вредности
   (`POSTGRES_*`, `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL`, `JWT_SECRET`).
2. Подигните само базу (слуша на `127.0.0.1:5432`):

   ```powershell
   docker compose -f docker-compose.dev.yml up -d
   ```

3. Покрените *backend* из `ot-sg-vdv-be` са `local` профилом, који учитава `.env` из корена:

   ```powershell
   .\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=local" "-Dspring-boot.run.arguments=--spring.config.import=optional:file:../.env[.properties]"
   ```

   Исто ради и конфигурација `vdv-backend` у [`.claude/launch.json`](../.claude/launch.json).

*Backend* слуша на `http://localhost:8080`. *Frontend* у развоју (`npm run dev`) прослеђује `/api` на ту адресу.

Напомене:

- `application-local.properties` садржи само `spring.config.import=optional:file:.env[.properties]`. Путања је
  релативна у односу на радни директоријум, па се при покретању из `ot-sg-vdv-be` прослеђује `../.env`.
- Сесијски *cookie* је по подразумеваној вредности `Secure` (`app.session.cookie-secure=true`). Већина прегледача га
  прихвата и на `http://localhost`. Ако га прегледач одбија, поставите `APP_SESSION_COOKIE_SECURE=false` само
  локално.
- *Hibernate* не прави шему: шему праве искључиво *Flyway* миграције при покретању, а *Hibernate* је само проверава
  (`ddl-auto=validate`).

## 5. Конфигурација

Све се подешава преко променљивих окружења (у продукцији их пише `deploy/rpi/write-env.sh` у `.env` на серверу).

| Променљива | Својство | Обавезна | Опис |
|---|---|---|---|
| `DB_HOST` | `spring.datasource.url` | не (`localhost`) | Хост базе. У *compose*-у је `ot-sg-vdv-db`. |
| `DB_PORT` | `spring.datasource.url` | не (`5432`) | Порт базе. |
| `POSTGRES_DB` | `spring.datasource.url` | не (`sg_vdv`) | Име базе. |
| `POSTGRES_USER` | `spring.datasource.username` | не (`sg_vdv`) | Корисник базе. |
| `POSTGRES_PASSWORD` | `spring.datasource.password` | да | Лозинка базе. |
| `GOOGLE_CLIENT_ID` | `app.google.client-id` | да | *OAuth Client ID*; провера `aud` у *Google ID token*-у. Без њега свака пријава враћа `GOOGLE_TOKEN_INVALID`. |
| `APP_BOOTSTRAP_ADMIN_EMAIL` | `app.bootstrap-admin-email` | да | Имејл који при првој пријави аутоматски постаје активни администратор. |
| `JWT_SECRET` | `app.jwt.secret` | да | Тајна за HS256 потпис сесије. **Најмање 32 бајта**, иначе апликација не стартује (`IllegalStateException`). Генерисање: `openssl rand -base64 48`. |
| `APP_SESSION_COOKIE_SECURE` | `app.session.cookie-secure` | не (`true`) | `Secure` атрибут сесијског *cookie*-ја. |
| `APP_SESSION_TTL` | `app.session.ttl` | не (`7d`) | Трајање сесије (JWT `exp` и `Max-Age` *cookie*-ја). |
| `BUILD_NUMBER` | `application.version` | не (`develop`) | Верзија у тренутку *build*-а (видите [13](#13-верзија-апликације-и-docker-image)). |

Остала подешавања у [`application.properties`](src/main/resources/application.properties):

- `spring.jpa.open-in-view=false`: *lazy* релације се учитавају само унутар трансакције сервиса.
- `management.endpoints.web.exposure.include=health` и `management.endpoint.health.probes.enabled=true`: од
  *Actuator*-а је изложен само `/actuator/health` (и `/liveness`, `/readiness`). *Compose healthcheck* га позива на
  `127.0.0.1`, а *proxy* `/actuator` никад не прослеђује.

Бинови у `config/`:

- `ClockConfig` даје `Clock.systemUTC()` (користе га извоз, историја извоза и наручивање акредитација, па се у
  тестовима може заменити).
- `RandomConfig` даје `SecureRandom` као `RandomGenerator` за генератор тимова.

## 6. Аутентикација, улоге и безбедност

### 6.1 Ток пријаве

```mermaid
sequenceDiagram
    participant B as Прегледач (SPA)
    participant G as Google Identity Services
    participant S as Backend
    B->>G: клик на „Пријавите се помоћу Google-а“
    G-->>B: credential (Google ID token)
    B->>S: POST /api/auth/google { credential }
    S->>G: провера потписа (JWKS)
    S->>S: LoginService.login: нађи/направи AppUser
    S-->>B: MeResponse + Set-Cookie vdv_session (JWT) + XSRF-TOKEN
    B->>S: GET /api/auth/me (cookie)
    S-->>B: MeResponse
```

1. SPA добија *Google ID token* (`credential`) од *Google Identity Services* и шаље га на
   `POST /api/auth/google`.
2. [`NimbusGoogleTokenVerifier`](src/main/java/tech/goksi/vdv/auth/NimbusGoogleTokenVerifier.java) проверава потпис
   преко *Google JWKS* (`https://www.googleapis.com/oauth2/v3/certs`), рок важења, `iss`
   (`accounts.google.com` или `https://accounts.google.com`), `aud` (мора да садржи `GOOGLE_CLIENT_ID`) и
   `email_verified=true`. Свака грешка је `401 GOOGLE_TOKEN_INVALID`.
3. [`LoginService`](src/main/java/tech/goksi/vdv/user/LoginService.java) тражи корисника прво по *Google subject*-у,
   па по имејлу (без обзира на велика и мала слова). Нови корисник настаје као `COORDINATOR` / `PENDING`. Постојећем
   се освежавају *subject*, имејл и име (имејл се не мења ако га већ има други корисник). Ако *Google* не пошаље име,
   користи се део имејла пре `@`.
4. Ако имејл одговара `APP_BOOTSTRAP_ADMIN_EMAIL`, корисник у стању `PENDING` постаје `ACTIVE` / `ADMINISTRATOR`.
   Корисник у неком другом стању се не мења (нпр. суспендовани остаје суспендован).
5. Суспендовани корисник добија `403 ACCOUNT_SUSPENDED` и не добија сесију.
6. У супротном *backend* издаје сопствени сесијски JWT и враћа га у *cookie*-ју `vdv_session`.

### 6.2 Сесија

[`SessionTokenService`](src/main/java/tech/goksi/vdv/auth/SessionTokenService.java):

- JWT потписан са HS256 и `JWT_SECRET`, `iss=ot-sg-vdv`, `sub=<id корисника>`, `iat`, `exp = iat + 7 дана`.
- Нема освежавања (*refresh*): после 7 дана корисник се поново пријављује.

[`SessionCookies`](src/main/java/tech/goksi/vdv/auth/SessionCookies.java): *cookie* `vdv_session`, `HttpOnly`,
`SameSite=Lax`, `Path=/`, `Secure` (подразумевано), `Max-Age` једнак трајању сесије. Одјава
(`POST /api/auth/logout`) враћа *cookie* са `Max-Age=0`. Сервер не чува сесије (`STATELESS`).

[`CookieBearerTokenResolver`](src/main/java/tech/goksi/vdv/auth/CookieBearerTokenResolver.java) чита *token*
**само** из *cookie*-ја (`Authorization` заглавље се не користи). На јавним *endpoint*-има се *cookie* уопште не
чита, па застарели *cookie* никад не може да спречи нову пријаву.

[`AppUserAuthenticationConverter`](src/main/java/tech/goksi/vdv/auth/AppUserAuthenticationConverter.java) на
**сваком** захтеву поново учитава корисника из базе, па суспензија делује одмах:

| Стање корисника | Улоге (*authorities*) |
|---|---|
| `PENDING` | нема (може само `GET /api/auth/me` и одјаву) |
| `ACTIVE` + `COORDINATOR` | `ROLE_COORDINATOR` |
| `ACTIVE` + `ADMINISTRATOR` | `ROLE_COORDINATOR`, `ROLE_ADMINISTRATOR` |
| `SUSPENDED` | захтев се одбија са `401 ACCOUNT_SUSPENDED` и брише се *cookie* |

Ако је послати *cookie* неважећи (истекао, лош потпис, непознат корисник), одговор је `401 UNAUTHENTICATED` и
*cookie* се брише.

### 6.3 CSRF

Пошто прегледач сам шаље сесијски *cookie*, CSRF заштита је укључена (`csrf.spa()`):

- *Spring Security* поставља читљив *cookie* `XSRF-TOKEN`. Генерише се при `GET /api/auth/me` и
  `POST /api/auth/google` (оба контролера намерно дотакну `CsrfToken`).
- Сваки захтев који мења стање (`POST`, `PUT`, `PATCH`, `DELETE`) мора да пошаље заглавље `X-XSRF-TOKEN` са истом
  вредношћу. *Frontend* то ради у `lib/api.ts`.
- Изузетак је само `POST /api/auth/google` (пре пријаве нема *token*-а).

Зато се `BearerTokenAuthenticationFilter` у [`SecurityConfig`](src/main/java/tech/goksi/vdv/config/SecurityConfig.java)
повезује ручно, а не преко `http.oauth2ResourceServer()`: тај DSL искључује CSRF за сваки захтев са *bearer token*-ом,
што је безбедно само за `Authorization` заглавље, а не за *cookie*.

Искључени су и *HTTP Basic*, *form login*, *logout filter*, *request cache* и анонимна аутентикација.

### 6.4 Правила приступа

| Путања | Приступ |
|---|---|
| `POST /api/auth/google`, `GET /api/version`, `GET /actuator/health/**` | јавно |
| `GET /api/auth/me`, `POST /api/auth/logout` | сваки пријављени корисник (и `PENDING`) |
| `/api/activists/**`, `/api/actions/**`, `/api/shifts/**`, `/api/teams/**`, `/api/accreditation-orders/**` | `COORDINATOR` (и администратор) |
| `/api/users/**`, `/api/exports/**` | само `ADMINISTRATOR` |
| све остало | одбијено (`denyAll`) |

Недостатак пријаве је `401`, недостатак улоге је `403 FORBIDDEN`. Обе грешке пише
[`ProblemWriter`](src/main/java/tech/goksi/vdv/common/error/ProblemWriter.java) у истом `problem+json` формату као и
остатак API-ја.

Напомена: `GET /api/activists/export` је под `/api/activists/**`, па извоз може сваки координатор. Историја извоза
(`/api/exports`) је само за администраторе.

### 6.5 Животни циклус корисника

```mermaid
stateDiagram-v2
    [*] --> PENDING: прва пријава
    PENDING --> ACTIVE: approve (постаје COORDINATOR)
    PENDING --> SUSPENDED: reject
    ACTIVE --> SUSPENDED: suspend (не за ADMINISTRATOR)
    SUSPENDED --> ACTIVE: reactivate
    ACTIVE --> ACTIVE: promote (COORDINATOR → ADMINISTRATOR)
```

Прелазе спроводи [`AppUser`](src/main/java/tech/goksi/vdv/user/AppUser.java). Недозвољен прелаз је
`409 INVALID_USER_TRANSITION`, а суспензија администратора `409 CANNOT_SUSPEND_ADMIN`. Одбијање задржава ред као
`SUSPENDED`, па се корисник касније може реактивирати. Администратор се не може вратити у координатора кроз API.

## 7. Модел података и миграције

Миграције су у [`src/main/resources/db/migration`](src/main/resources/db/migration). Покреће их *Flyway* при сваком
старту апликације. Постојећа миграција се никад не мења: свака измена шеме је нова `V<n>__опис.sql`.

| Миграција | Садржај |
|---|---|
| `V1__app_user.sql` | `app_user`; јединствен `google_subject` и `lower(email)` |
| `V2__activist.sql` | `activist`; јединствен телефон и `lower(email)` **само међу живим** (не обрисаним) активистима; индекс за претрагу по нормализованом имену |
| `V3__action_shift.sql` | `action` (CHECK: `FINISHED` ⇔ `finished_at` попуњен), `shift` (број 1 или 2, `next_team_number`) |
| `V4__signup_team.sql` | `shift_signup` (јединствено по смени и активисти), `team` (јединствен број у смени), `team_member` (једна пријава у највише једном тиму) |
| `V5__participation.sql` | `participation`: учешће по активисти и смени (јединствено) |
| `V6__activist_accreditation.sql` | Колоне `accreditation_made` / `accreditation_given` замењене колоном `accreditation` (`NOT_ORDERED`, `ORDERED`, `MADE`, `GIVEN`) |
| `V7__activist_export_log.sql` | `activist_export_log`; `user_id` прелази у `NULL` ако се корисник обрише |
| `V8__accreditation_order_draft.sql` | `accreditation_order_draft`: један ред по активисти на списку за наручивање |

```mermaid
erDiagram
    app_user ||--o{ activist_export_log : "извео"
    action ||--|{ shift : "1–2 смене"
    shift ||--o{ shift_signup : "пријаве"
    activist ||--o{ shift_signup : ""
    shift ||--o{ team : "тимови"
    team ||--o{ team_member : "чланови"
    shift_signup ||--o| team_member : "највише један тим"
    activist ||--o{ participation : "историја"
    action ||--o{ participation : ""
    activist ||--o| accreditation_order_draft : "на списку"
```

Важна правила у бази:

- **Брисање акције** каскадно брише смене, пријаве, тимове и чланове тимова. Завршена акција се не може обрисати
  (проверава сервис), па `participation` нема каскаде.
- **Активисти се никад физички не бришу**: `deleted_at` се попуњава (*soft delete*). Јединственост телефона и имејла
  важи само за живе активисте, па се обрисани број може поново унети.
- `search_first_name` и `search_last_name` чува ентитет (`@PrePersist`/`@PreUpdate`) као излаз
  [`NameNormalizer`](src/main/java/tech/goksi/vdv/common/text/NameNormalizer.java)-а. Користе се за претрагу,
  сортирање и увоз листе.
- `activist.action_count` се мења само при завршетку акције (*JPA* колона је `insertable = false, updatable = false`).

## 8. REST API

Сви одговори су JSON. Датуми су `yyyy-MM-dd`, временске ознаке ISO-8601 UTC. Страничење је од нуле
(`PageResponse { items, page, size, totalElements, hasNext }`).

### 8.1 Аутентикација и верзија

| Метод | Путања | Тело / параметри | Одговор |
|---|---|---|---|
| `POST` | `/api/auth/google` | `{ credential }` | `MeResponse`, поставља `vdv_session` и `XSRF-TOKEN` |
| `GET` | `/api/auth/me` | | `MeResponse { id, email, displayName, role, status }` |
| `POST` | `/api/auth/logout` | | `204`, брише `vdv_session` |
| `GET` | `/api/version` | | `{ version }` |

### 8.2 Корисници (само администратор)

| Метод | Путања | Опис |
|---|---|---|
| `GET` | `/api/users?status=` | Листа (опциони филтер `PENDING`/`ACTIVE`/`SUSPENDED`), прво `PENDING`, па по имејлу |
| `POST` | `/api/users/{id}/approve` | `PENDING` → `ACTIVE` координатор |
| `POST` | `/api/users/{id}/reject` | `PENDING` → `SUSPENDED` |
| `POST` | `/api/users/{id}/promote` | активни координатор → администратор |
| `POST` | `/api/users/{id}/suspend` | `ACTIVE` → `SUSPENDED` (не за администраторе) |
| `POST` | `/api/users/{id}/reactivate` | `SUSPENDED` → `ACTIVE` |

Сви враћају `UserResponse { id, email, displayName, role, status, createdAt }`.

### 8.3 Активисти

| Метод | Путања | Опис |
|---|---|---|
| `GET` | `/api/activists` | Претрага и филтери, страничено (подразумевано 50, највише 100). Параметри: `q`, `type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined`, `page`, `size` |
| `GET` | `/api/activists/{id}` | `ActivistDetail` са историјом учешћа |
| `POST` | `/api/activists` | Нови активиста (`201`) |
| `PUT` | `/api/activists/{id}` | Замена свих поља (не `actionCount`) |
| `DELETE` | `/api/activists/{id}` | *Soft delete* (`204`) |
| `GET` | `/api/activists/export?onlyWithActions=` | xlsx датотека |

Тело `ActivistRequest`: `firstName` (обавезно, до 100), `lastName` (обавезно, до 100), `email` (опционо, исправан
имејл, до 320), `phone` (обавезно), `trainingCompleted`, `accreditation` (обавезно), `whatsappJoined`, `type`
(`STUDENT`/`CITIZEN`), `facultyOrProfession` (опционо, до 200), `gender` (`MALE`/`FEMALE`). Стрингови се *trim*-ују,
а празни опциони стрингови постају `null` пре валидације.

### 8.4 Наручивање акредитација

| Метод | Путања | Опис |
|---|---|---|
| `GET` | `/api/accreditation-orders/draft` | Активисти на заједничком списку (само живи и `NOT_ORDERED`), по презимену |
| `POST` | `/api/accreditation-orders/draft` | `{ activistIds }` (1–500): додаје на списак, враћа нови списак |
| `DELETE` | `/api/accreditation-orders/draft/{activistId}` | Уклања са списка (`204`, идемпотентно) |
| `POST` | `/api/accreditation-orders` | `{ activistIds }`: означава копиране активисте као `ORDERED`, враћа преостали списак |

Ставка списка: `DraftEntry { activistId, firstName, lastName, facultyOrProfession, type }`.

### 8.5 Акције, смене, пријаве и тимови

| Метод | Путања | Опис |
|---|---|---|
| `GET` | `/api/actions?status=ACTIVE\|FINISHED` | Листа (`ACTIVE` подразумевано; активне по датуму растуће, завршене опадајуће) |
| `GET` | `/api/actions/{id}` | `ActionDetail` |
| `POST` | `/api/actions` | `{ name, date, location, shiftCount }` (`201`) |
| `PUT` | `/api/actions/{id}` | Измена; смањење са 2 на 1 смену брише смену 2 са пријавама и тимовима |
| `DELETE` | `/api/actions/{id}` | Брисање активне акције (`204`) |
| `POST` | `/api/actions/{id}/finish` | Завршетак акције |
| `POST` | `/api/shifts/{shiftId}/signups` | `{ activistIds }`: пријава на смену |
| `POST` | `/api/shifts/{shiftId}/signups/import-preview` | `{ text }` (до 20000 знакова): упаривање налепљене листе, без уписа |
| `DELETE` | `/api/shifts/{shiftId}/signups/{activistId}` | Одјава са смене (и из тима) |
| `POST` | `/api/shifts/{shiftId}/teams/generate` | Аутоматско (поновно) прављење тимова |
| `POST` | `/api/shifts/{shiftId}/teams` | Нови празан тим |
| `PUT` | `/api/shifts/{shiftId}/assignments/{activistId}` | `{ teamId }`; `teamId: null` вади активисту из тима |
| `PATCH` | `/api/teams/{teamId}` | `{ materialGiven?, buildingTagGiven? }`: само послата поља |
| `DELETE` | `/api/teams/{teamId}` | Брисање празног тима |

Све мутације акција, смена, пријава и тимова враћају цео `ActionDetail`:

```
ActionDetail { id, name, date, location, status, finishedAt,
               shifts: [ ShiftView { id, number,
                                     signups: [ActivistRef],
                                     teams: [ TeamView { id, number, materialGiven, buildingTagGiven,
                                                         members: [ActivistRef] } ] } ] }
ActivistRef  { id, firstName, lastName, phone, type, gender, accreditation, deleted }
```

Пријаве и чланови су сортирани по нормализованом презимену, имену и `id`, а тимови по броју. *Frontend* тако може
да замени кеширану акцију одговором, без додатног `GET`-а.

`ActionSummary` у листи има и `shiftCount` и `signupCount` (број **различитих** активиста пријављених на било коју
смену).

### 8.6 Историја извоза (само администратор)

| Метод | Путања | Опис |
|---|---|---|
| `GET` | `/api/exports?page=&size=` | `PageResponse<ExportHistoryEntry>` (подразумевано 20, највише 100), најновији први |

`ExportHistoryEntry { id, userDisplayName, exportedAt, onlyWithActions, succeeded }`; `userDisplayName` је `null` ако
је корисник обрисан.

## 9. Пословна логика по модулима

### 9.1 Активисти (`activist`)

**Телефон.** [`PhoneNormalizer`](src/main/java/tech/goksi/vdv/activist/PhoneNormalizer.java) претвара број у E.164
(`+381641234567`). Прихвата уобичајене записе (`064/123-45-67`, `00381…`, `381…`, `+…`), подразумевани регион је
Србија, а исправни страни бројеви су дозвољени. Неисправан број је `400 VALIDATION_FAILED` са
`fieldErrors: [{ field: "phone", code: "PHONE_INVALID" }]`.

**Јединственост.** Пре уписа сервис проверава да ли живи активиста већ има исти телефон (`409 PHONE_TAKEN`) или
имејл (`409 EMAIL_TAKEN`). Упис се одмах *flush*-ује, па се истовремени дупликат који прође проверу ухвати на
јединственом индексу и такође врати као `PHONE_TAKEN` / `EMAIL_TAKEN`, а не као `500`.

**Претрага** ([`ActivistSpecs`](src/main/java/tech/goksi/vdv/activist/ActivistSpecs.java)):

- Упит се нормализује истим `NameNormalizer`-ом (ћирилица → латиница, без дијакритика, мала слова), па `Ђорђе`,
  `Đorđe` и `djordje` дају исти резултат.
- Сваки део упита мора бити садржан у **различитој** речи пуног имена „име презиме“, било којим редом. `marko mar`
  налази Марка Марковића, а не Марка Петровића. За више од 4 дела упита проверава се само да је сваки део негде у
  имену.
- Ако упит има бар 3 цифре, тражи се и по телефону: `064…` значи `+38164…` (од почетка), `00387…` значи `+387…`, а
  остале цифре могу бити било где у броју.
- Филтери (`type`, `gender`, `trainingCompleted`, `accreditation`, `whatsappJoined`) се спајају са `AND`.
- Резултат је сортиран по нормализованом презимену, имену, `id`.

**Детаљ** садржи историју учешћа: по једну ставку за сваку завршену акцију (најновија прва), са бројем смена акције
и тимом у свакој смени у којој је активиста био.

**Брисање** (*soft delete*):

1. Закључавају се активне акције на које је активиста пријављен (исти редослед закључавања као код завршетка акције).
2. Попуњава се `deleted_at`.
3. Активиста се уклања са списка за наручивање акредитација.
4. Бришу се његове пријаве (и чланства у тимовима) **само у активним** акцијама. Завршене акције га и даље приказују,
   са ознаком `deleted: true`.

**Акредитација** има четири стања: `NOT_ORDERED` (није наручена), `ORDERED` (наручена), `MADE` (направљена),
`GIVEN` (код активисте). Мења се кроз `PUT /api/activists/{id}` (цело тело), осим прелаза
`NOT_ORDERED → ORDERED`, који ради наручивање (9.2). Када се акредитација промени у било шта осим `NOT_ORDERED`,
активиста се уклања са списка за наручивање, па га каснији повратак на `NOT_ORDERED` не враћа на списак.

### 9.2 Наручивање акредитација (`activist/order`)

Постоји **један заједнички** списак за све координаторе
([`AccreditationOrderService`](src/main/java/tech/goksi/vdv/activist/order/AccreditationOrderService.java)):

- **Додавање**: сви `id`-јеви морају бити живи активисти (`404 ACTIVIST_NOT_FOUND`) у стању `NOT_ORDERED`
  (`409 ACCREDITATION_NOT_ORDERABLE`). Све се проверава пре уписа; ако једна ставка не прође, ништа се не додаје.
  Упис је `INSERT … ON CONFLICT DO NOTHING`, па је поновно додавање безопасно. Редови активиста се закључавају
  (по `id`), како би се истовремена промена акредитације серијализовала са додавањем.
- **Читање** враћа само живе активисте који су и даље `NOT_ORDERED`; застарели редови се не приказују.
- **Наручивање** (`POST /api/accreditation-orders`) прима тачно оне `id`-јеве које је *frontend* копирао. Они који су
  и даље живи и `NOT_ORDERED` прелазе у `ORDERED`, а сви послати се уклањају са списка. Непознати `id`-јеви се
  игноришу. Активисти додати на списак после копирања остају за следеће наручивање.

### 9.3 Акције и смене (`action`)

- Акција има 1 или 2 смене. Повећање броја смена додаје смену 2, смањење је брише (каскадно са пријавама и
  тимовима).
- Завршена акција (`FINISHED`) је само за читање: свака мутација враћа `409 ACTION_FINISHED`.
- [`ActionGuard`](src/main/java/tech/goksi/vdv/action/ActionGuard.java) је једина улазна тачка за мутације: закључава
  ред акције (`SELECT … FOR UPDATE`) и одбија завршене акције. За смену и тим прво пронађе `id` акције скаларним
  упитом, закључа акцију, па тек онда учита смену или тим, тако да ентитет одражава стање под закључавањем.
- [`ActionViewMapper`](src/main/java/tech/goksi/vdv/action/ActionViewMapper.java) је једино место које прави
  `ActionDetail`. Пријаве, тимове и чланове свих смена учитава са по једним упитом.

### 9.4 Пријаве на смену и увоз листе (`signup`)

**Додавање из листе**: сви `id`-јеви морају бити живи активисти (`404 ACTIVIST_NOT_FOUND` за цео захтев). Већ
пријављени се прескачу.

**Одјава** брише пријаву, а чланство у тиму нестаје каскадно. Непостојећа пријава је `404 NOT_FOUND`.

**Увоз налепљене листе** (`import-preview`) ништа не уписује, али и даље пролази кроз `ActionGuard` (завршена
акција враћа `409`).

1. [`PasteLineParser`](src/main/java/tech/goksi/vdv/signup/PasteLineParser.java) дели текст на редове, скида ознаку
   листе на почетку (`1.`, `2)`, `-`, `–`, `•`, `*`) и прескаче празне редове. Ред без слова са бар 8 цифара је
   **телефон**, све остало је **име**. Понављања (исте цифре или исто нормализовано име) задржавају само први ред.
2. [`ImportPreviewService`](src/main/java/tech/goksi/vdv/signup/ImportPreviewService.java) упарује редове са живим
   активистима:
   - телефон: нормализује се у E.164 и тражи тачно;
   - једна реч: тражи се по имену **или** презимену;
   - више речи (до 6): проба се свака подела на „име презиме“, у оба редоследа (нпр. „Ана Марија Петровић“);
   - више од 6 речи: одмах „није пронађен“.
3. Резултат има три групе:
   - `matched`: тачно један погодак (активиста кога погоди више редова остаје само уз први), са
     `alreadySignedUp`;
   - `ambiguous`: више погодака, сваки кандидат са `alreadySignedUp`;
   - `notFound`: без погодака, са подацима за унапред попуњену форму (`kind: PHONE` и нормализован број, или
     `kind: NAME` и прва реч као име, остатак као презиме).

Пријава изабраних активиста после прегледа иде обичним `POST /api/shifts/{shiftId}/signups`.

### 9.5 Тимови (`team`)

**Аутоматско прављење** ([`TeamGenerator`](src/main/java/tech/goksi/vdv/team/TeamGenerator.java)):

1. Пријављени се деле у четири групе по типу и полу (студент/грађанин × мушко/женско), а свака група се насумично
   меша (`SecureRandom`).
2. Парови се праве овим редом приоритета:
   студент М + грађанин Ж, студент Ж + грађанин М, студент М + грађанин М, студент Ж + грађанин Ж,
   затим унутар истог типа: М + Ж, па исти пол.
3. Ако остане непаран број, последња особа иде у тим где највише поправља мешавину (2 поена за студент + грађанин,
   1 за мушко + женско). Тако настаје највише један тим од троје.

[`TeamService.generate`](src/main/java/tech/goksi/vdv/team/TeamService.java) брише све постојеће тимове смене
(заједно са ознакама материјала и привеска), враћа бројач тимова на 1 и прави нове. Ако би нови распоред делио људе
исто као претходни, извлачи се поново (до 10 пута), па „Поново направи тимове“ видљиво мења парове кад год је то
могуће. Генератор је детерминистичан за исти *seed* (улаз се прво сортира), што користе тестови.

**Ручне измене**:

- нови празан тим добија следећи број из `shift.next_team_number` (бројеви се не враћају после брисања);
- премештање (`assign`) захтева да активиста буде пријављен на ту смену (`400 NOT_SIGNED_UP`) и да тим припада тој
  смени (`400 TEAM_NOT_IN_SHIFT`); `teamId: null` вади активисту из тима;
- брише се само празан тим (`409 TEAM_NOT_EMPTY`);
- `PATCH` мења само послате ознаке (`materialGiven`, `buildingTagGiven`).

Назив тима („Тим 2“ или „Смена 1 · Тим 2“) прави *frontend*; *backend* чува само број.

### 9.6 Завршетак акције

[`FinishActionService`](src/main/java/tech/goksi/vdv/action/FinishActionService.java), у једној трансакцији:

1. `ActionGuard.lockActive`: закључава акцију; завршена акција даје `409 ACTION_FINISHED`, па је завршетак
   идемпотентан и истовремени други позив чека, па добија `409`.
2. Уписује `participation` за сваког **члана тима** (активиста, смена, број смене, број тима). Пријављени који нису
   у тиму не добијају ништа.
3. Повећава `action_count` за број уписаних учешћа: активиста у тиму у обе смене добија +2.
4. Поставља `status = FINISHED` и `finished_at`.

Завршетак се не може поништити кроз API.

### 9.7 Извоз активиста у xlsx (`activist/export`)

[`ActivistExportService`](src/main/java/tech/goksi/vdv/activist/export/ActivistExportService.java) и
[`ActivistExportWorkbook`](src/main/java/tech/goksi/vdv/activist/export/ActivistExportWorkbook.java):

- Полази од шаблона [`export-template.xlsx`](src/main/resources/export-template.xlsx).
- У ћелији `B1` замењује `{user}` (име корисника) и `{time}` (време у `Europe/Belgrade`, `dd.MM.yyyy. HH:mm`).
- Ред 5 шаблона (колоне E–AD) садржи датуме акција у облику `dd.MM.yyyy`. Подаци почињу у реду 6: име, презиме,
  телефон, имејл, па за сваки датум број смена које је активиста одрадио тог дана (само завршене акције). **Број
  смена за датум који није у заглављу шаблона се не исписује**: за нове датуме треба допунити шаблон.
- Укључени су сви живи активисти, или само они са `actionCount > 0` (`onlyWithActions=true`), сортирани по презимену
  и имену.
- Стил редова се копира из првог реда података; табела `Table_1` се проширује на тачан број редова, а вишак редова
  шаблона се брише.
- *Apache POI* при упису преименује колоне табеле према првом реду података, па се део `table` у пакету после уписа
  поново пише са оригиналним називима колона.
- Име датотеке: `stari-grad-aktivisti-eksport-yyyy-MM-dd-HHmm.xlsx`.

Сваки покушај извоза, успешан или неуспешан, уписује се у `activist_export_log`
([`ExportHistoryService`](src/main/java/tech/goksi/vdv/activist/export/ExportHistoryService.java)). Ако и упис у
лог не успе, та грешка се додаје као *suppressed* на оригиналну.

## 10. Грешке

Свака грешка је `application/problem+json` (RFC 9457) са додатним пољем `code`, а грешке валидације и са
`fieldErrors`:

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "The request is invalid.",
  "code": "VALIDATION_FAILED",
  "fieldErrors": [{ "field": "phone", "code": "PHONE_INVALID" }]
}
```

`detail` је на енглеском и служи само за логове. Кориснику *frontend* приказује текст према `code`.

| `code` | HTTP | Значење |
|---|---|---|
| `INTERNAL` | 500 | Неочекивана грешка (порука се не открива, *stack trace* иде у лог) |
| `VALIDATION_FAILED` | 400 | Неисправан захтев; детаљи у `fieldErrors` |
| `NOT_FOUND` | 404 | Ресурс не постоји |
| `UNAUTHENTICATED` | 401 | Потребна пријава |
| `ACCOUNT_SUSPENDED` | 403 при пријави, 401 на сесији | Налог је суспендован |
| `FORBIDDEN` | 403 | Нема дозволе |
| `GOOGLE_TOKEN_INVALID` | 401 | *Google ID token* није исправан |
| `PHONE_TAKEN` | 409 | Активиста са тим бројем већ постоји |
| `EMAIL_TAKEN` | 409 | Активиста са тим имејлом већ постоји |
| `ACTION_FINISHED` | 409 | Акција је завршена и само за читање |
| `TEAM_NOT_EMPTY` | 409 | Тим има чланове |
| `NOT_SIGNED_UP` | 400 | Активиста није пријављен на смену |
| `TEAM_NOT_IN_SHIFT` | 400 | Тим не припада смени |
| `ACTIVIST_NOT_FOUND` | 404 | Неки од активиста не постоји |
| `INVALID_USER_TRANSITION` | 409 | Стање корисника не дозвољава промену |
| `CANNOT_SUSPEND_ADMIN` | 409 | Администратор не може бити суспендован |
| `ACCREDITATION_NOT_ORDERABLE` | 409 | Неки активиста није у стању `NOT_ORDERED` |

`fieldErrors[].code`: `REQUIRED` (`@NotBlank`, `@NotNull`, `@NotEmpty`), `TOO_LONG` (`@Size`), `EMAIL_INVALID`
(`@Email`), `PHONE_INVALID`, `OUT_OF_RANGE` (остало, нпр. `@Min`/`@Max`).

[`GlobalExceptionHandler`](src/main/java/tech/goksi/vdv/common/error/GlobalExceptionHandler.java) претвара:
`ApiException` у њен код; грешке валидације тела и параметара у `VALIDATION_FAILED`; изузетке самог *Spring MVC*-а
у најближи код (`404` → `NOT_FOUND`, `400` → `VALIDATION_FAILED`, остало → `INTERNAL` уз исти HTTP статус); све
остало у `500 INTERNAL`. Нова пословна грешка се додаје као нова вредност у
[`ErrorCode`](src/main/java/tech/goksi/vdv/common/error/ErrorCode.java), а њен текст у `strings.errors` на
*frontend*-у.

## 11. Конкурентност и закључавање

Више координатора истовремено ради на истој акцији, па се кључне операције серијализују закључавањем редова у бази:

| Ситуација | Решење |
|---|---|
| Мутација акције/смене/тима и завршетак исте акције | Све иде кроз `ActionGuard` (`SELECT … FOR UPDATE` на `action`) |
| Двоструки завршетак | Други чека закључавање, види `FINISHED` и добија `409`; `action_count` се повећава тачно једном |
| Измена 2 → 1 смена док неко ради на смени 2 | Смена/тим се учитавају тек после закључавања; обрисана смена даје `404` |
| Брисање активисте док се акција завршава | Прво се закључавају активне акције активисте (растуће по `id`, исти редослед као завршетак) |
| Додавање на списак за наручивање и промена акредитације | Редови активиста се закључавају по `id`; измена активисте прво *flush*-ује `UPDATE` (који узима исту браву), па тек онда брише ред са списка |
| Истовремени унос истог телефона/имејла | Делимични јединствени индекси + превод грешке у `PHONE_TAKEN` / `EMAIL_TAKEN` |
| Поновно прављење тимова | Масовно брисање тимова иде одмах, пре уписа нових, да не би пукао `UNIQUE(shift_id, number)` |

Ова понашања покривају `FinishActionConcurrencyIT`, `AccreditationDraftConcurrencyIT` и `ActionGuardIT`.

## 12. Тестови

```powershell
.\mvnw.cmd verify
```

`verify` покреће све тестове, исто као CI. `.\mvnw.cmd test` покреће само *Surefire* део (класе `*Test` и `*Tests`).

- **Unit** тестови (`*Test`, *Surefire*): логика без базе, нпр. `NameNormalizerTest`, `PhoneNormalizerTest`,
  `PasteLineParserTest`, `TeamGeneratorTest`, `SessionTokenServiceTest`, `AppUserTest`, `ProblemWriterTest`,
  `ActivistExportWorkbookTest`, `VersionControllerTest`. `GlobalExceptionHandlerTest` је `@WebMvcTest` (само MVC
  слој, без базе).
- **Интеграциони** тестови (`*IT`, *Failsafe*, фаза `integration-test`/`verify`): цео *Spring* контекст и *MockMvc*
  против правог PostgreSQL 16 у *Testcontainers*-у. `OtSgVdvBeApplicationTests` (провера да се контекст подиже)
  такође користи *Testcontainers*, иако га покреће *Surefire*. **За оба покретања потребан је покренут Docker.**

Помоћне класе у `src/test/java/tech/goksi/vdv/support`:

- [`@IntegrationTest`](src/test/java/tech/goksi/vdv/support/IntegrationTest.java): `@SpringBootTest` +
  `@AutoConfigureMockMvc` + `TestcontainersConfig` + профил `test`.
- [`TestcontainersConfig`](src/test/java/tech/goksi/vdv/support/TestcontainersConfig.java): један PostgreSQL
  контејнер по JVM-у, повезан преко `@ServiceConnection`.
- [`TestSessions`](src/test/java/tech/goksi/vdv/support/TestSessions.java): прави кориснике у задатом стању и
  `vdv_session` *cookie* за њих (без *Google*-а).

`application-test.properties` поставља тестни `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL` и `JWT_SECRET`.

Покривеност по областима:

| Област | Тестови |
|---|---|
| Пријава, сесија, правила приступа, CSRF | `AuthFlowIT`, `SecurityRulesIT`, `LoginServiceIT`, `LoginServiceTest`, `SessionTokenServiceTest` |
| Корисници | `UserAdminIT`, `AppUserTest` |
| Активисти | `ActivistCrudIT`, `ActivistSearchIT`, `PhoneNormalizerTest`, `NameNormalizerTest`, `AccreditationMigrationIT` (миграција V6 на засебној шеми) |
| Акције и завршетак | `ActionCrudIT`, `ActionGuardIT`, `FinishActionIT`, `FinishActionConcurrencyIT` |
| Пријаве и увоз | `SignupIT`, `ImportPreviewIT`, `PasteLineParserTest` |
| Тимови | `TeamIT`, `TeamGeneratorTest` |
| Наручивање акредитација | `AccreditationDraftIT`, `AccreditationOrderIT`, `AccreditationDraftConcurrencyIT` |
| Извоз и историја | `ActivistExportIT`, `ActivistExportQueriesIT`, `ActivistExportWorkbookTest`, `ActivistExportLogIT`, `ActivistExportLogFailureIT`, `ActivistExportFailureLogIT`, `ExportHistoryIT` |
| Грешке | `GlobalExceptionHandlerTest` (са тестним `ErrorProbeController`), `ProblemWriterTest` |

## 13. Верзија апликације

**Верзија.** *Backend* и *frontend* деле једну верзију, `BUILD_NUMBER`, која се поставља у CI-у (облик
`<број покретања>-<sha7>`, нпр. `8-a877a6e`):

- `pom.xml` има `<revision>develop</revision>`; профил `ci-build-number` се укључује када постоји `BUILD_NUMBER` у
  окружењу и поставља `revision` на ту вредност;
- *Maven resource filtering* уписује `@project.version@` у `application.version`;
- `GET /api/version` враћа ту вредност (`develop` за локални *build*).