# CI и деплој

Опис аутоматских провера (CI) и деплоја апликације OT-SG-VdV на мој *Raspberry Pi*.

**Садржај**

1. [Преглед](#1-преглед)
2. [Гране и ток рада](#2-гране-и-ток-рада)
3. [*Backend CI*](#3-backend-ci)
4. [*Frontend CI*](#4-frontend-ci)
5. [Деплој на *Raspberry Pi*](#5-деплој-на-raspberry-pi)
6. [*GitHub secrets*](#6-github-secrets)
7. [Скрипте у `deploy/rpi`](#7-скрипте-у-deployrpi)
8. [Окружење на серверу](#8-окружење-на-серверу)
9. [Верзија апликације](#9-верзија-апликације)
10. [Чести задаци и проблеми](#10-чести-задаци-и-проблеми)

---

## 1. Преглед

Сва три *workflow*-а су у [`.github/workflows`](../.github/workflows):

| *Workflow* | Фајл | Покреће се | Ради |
|---|---|---|---|
| *Backend CI* | [`backend.yml`](../.github/workflows/backend.yml) | *pull request* ка `develop` са изменама у `ot-sg-vdv-be/**` | `mvn verify` (сви тестови) |
| *Frontend CI* | [`frontend.yml`](../.github/workflows/frontend.yml) | *pull request* ка `develop` са изменама у `ot-sg-vdv-fe/**` | *lint*, тестови, *build* |
| *Deploy to Raspberry Pi* | [`deploy.yml`](../.github/workflows/deploy.yml) | *push* на `main` са изменама кода или конфигурације; ручно („*Run workflow*“) | *build* arm64 *image*-а, *push* на GHCR, замена контејнера на серверу |

```mermaid
flowchart LR
    F["feature/* грана"] -->|pull request| D[develop]
    D -.->|Backend CI / Frontend CI| D
    D -->|merge| M[main]
    M -->|Deploy to Raspberry Pi| P[(Raspberry Pi)]
```

## 2. Гране и ток рада

- `develop` је главна развојна грана. Свака измена иде кроз *pull request* из `feature/*` (или сличне) гране ка
  `develop`, где се покреће CI.
- `main` је продукција: сваки *push* на `main` који мења код или конфигурацију покреће деплој.
- CI се покреће **само** на *pull request*-у ка `develop`, не на *push*-у и не на *pull request*-у ка `main`.
- Сваки *workflow* има `concurrency`: нови *commit* на истом *pull request*-у отказује претходно CI покретање, док се
  деплојеви никад не отказују (видите 5.1).
- Сви *workflow*-и имају минималне дозволе (`contents: read`; деплој још `packages: write` за *build* и
  `packages: read` за сервер).

## 3. *Backend CI*

[`backend.yml`](../.github/workflows/backend.yml), *job* „*Java tests*“ на `ubuntu-latest`, у директоријуму
`ot-sg-vdv-be`:

1. `actions/checkout@v5`
2. `actions/setup-java@v5`: Temurin JDK 21, кеш *Maven* зависности по `ot-sg-vdv-be/pom.xml`.
3. `mvn -B -ntp verify` (*Maven* је већ инсталиран на *runner*-у, не користи се *wrapper*).

`verify` покреће *unit* тестове (*Surefire*) и интеграционе тестове `*IT` (*Failsafe*). Интеграциони тестови подижу
PostgreSQL 16 преко *Testcontainers*-а; Docker је већ доступан на `ubuntu-latest`. Покреће се и када се мења сам
`backend.yml`.

Исто локално (потребан Docker):

```powershell
cd ot-sg-vdv-be; .\mvnw.cmd verify
```

## 4. *Frontend CI*

[`frontend.yml`](../.github/workflows/frontend.yml), *job* „*Lint, test & build*“ на `ubuntu-latest`, у
директоријуму `ot-sg-vdv-fe`:

1. `actions/checkout@v5`
2. `actions/setup-node@v5`: Node.js 24, *npm* кеш по `package-lock.json`.
3. `npm ci`
4. `npm run lint` (`oxlint`)
5. `npm test --if-present` (Vitest, `vitest run`)
6. `npm run build` (`tsc -b` + `vite build`; пада и на грешци типова)

Исто локално:

```powershell
cd ot-sg-vdv-fe; npm ci; npm run lint; npm test; npm run build
```

## 5. Деплој на *Raspberry Pi*

[`deploy.yml`](../.github/workflows/deploy.yml) прави arm64 Docker *image*-е, шаље их у приватни *GitHub Container
Registry* (GHCR) и мења их у покренутом *stack*-у на *Raspberry Pi*-ју, преко SSH-а кроз *Cloudflare* тунел.

### 5.1 Када се покреће

- **Аутоматски** на *push* на `main`, али само ако је измењено нешто од:
  `ot-sg-vdv-be/**`, `ot-sg-vdv-fe/**`, `docker-compose.yml`, `deploy/rpi/deploy.sh`, `deploy/rpi/write-env.sh`,
  `.github/workflows/deploy.yml`.
- Измене изван тих путања (нпр. `docs/`, `README.md` у корену, остали *workflow*-и) не покрећу деплој. Измена
  `README.md` унутар `ot-sg-vdv-be/` или `ot-sg-vdv-fe/` **покреће** деплој, јер је под путањом апликације.
- **Ручно**: *Actions* → *Deploy to Raspberry Pi* → *Run workflow*, на грани `main`. Покретање на било којој другој
  грани пада у првом кораку („*Deploy runs only from main*“).
- `concurrency: deploy-rpi` са `cancel-in-progress: false`: деплојеви иду један за другим, а започета замена се никад
  не прекида.

### 5.2 *Job*-ови

```mermaid
flowchart LR
    V[version<br/>ознака + провера тајни] --> B1[build backend<br/>arm64]
    V --> B2[build frontend<br/>arm64]
    B1 --> DP[deploy<br/>SSH → deploy.sh]
    B2 --> DP
```

**1. `version`** (*Compute version, check secrets*, `ubuntu-latest`, до 5 min):

- одбија покретање ако грана није `main`;
- рачуна ознаку `<github.run_number>-<првих 7 знакова SHA>`, нпр. `57-a877a6e`; она је истовремено *image tag* и
  верзија апликације;
- покреће `deploy/rpi/write-env.sh` у привремени фајл са свим тајнама апликације: ако је нека празна или садржи
  апостроф или нови ред, деплој пада **пре** *build*-а и пре било каквог приступа серверу. Порука наводи само име
  променљиве, никад вредност.

**2. `build`** (матрица `backend` / `frontend`, `ubuntu-24.04-arm`, до 60 min):

- *runner* је ARM, па се arm64 *image* прави изворно, без емулације;
- `docker/setup-buildx-action`, пријава на `ghcr.io` са `GITHUB_TOKEN`;
- `docker/build-push-action` из `ot-sg-vdv-be` или `ot-sg-vdv-fe`, платформа `linux/arm64`, ознаке:
  - `ghcr.io/goksi/ot-sg-vdv-<service>:<ознака>`
  - `ghcr.io/goksi/ot-sg-vdv-<service>:latest`
- *build* аргументи: `BUILD_NUMBER=<ознака>` и `VITE_GOOGLE_CLIENT_ID` (користи га само *frontend*);
- кеш слојева у *GitHub Actions* кешу, посебно за сваки сервис (`type=gha`, `mode=max`).

**3. `deploy`** (`ubuntu-latest`, до 20 min, дозвола само `packages: read`):

1. Инсталира `cloudflared` фиксне верзије (`CLOUDFLARED_VERSION`) и проверава SHA-256 пакета
   (`CLOUDFLARED_SHA256`).
2. Подешава SSH: приватни кључ, `known_hosts` (`StrictHostKeyChecking yes`) и `ProxyCommand` са
   `cloudflared access ssh` и *Cloudflare Access service token*-ом. Хост се зове `rpi`.
3. Прави `~/ot-sg-vdv` на серверу.
4. Генерише `.env` (`write-env.sh`) и копира `docker-compose.yml`, `deploy/rpi/deploy.sh` и `.env` у
   `~/ot-sg-vdv/`; `.env` добија права `600`. Привремени `.env` на *runner*-у се брише.
5. Покреће `deploy.sh` на серверу са `IMAGE_TAG` и `GHCR_USER`; `GITHUB_TOKEN` се шаље кроз *stdin*, а не као
   аргумент. Тај *token* може само да чита пакете.

Ако контејнери не постану здрави, `deploy.sh` испише стање и логове и *job* пада (видите 7.2). Аутоматског враћања
на претходну верзију нема.

## 6. *GitHub secrets*

Подешавају се у *Settings* → *Secrets and variables* → *Actions*.

| *Secret* | Користи | Опис |
|---|---|---|
| `POSTGRES_DB` | `.env` | Име базе |
| `POSTGRES_USER` | `.env` | Корисник базе |
| `POSTGRES_PASSWORD` | `.env` | Лозинка базе (видите напомену испод) |
| `GOOGLE_CLIENT_ID` | `.env`, *frontend build* | *Google OAuth Client ID* |
| `APP_BOOTSTRAP_ADMIN_EMAIL` | `.env` | Имејл првог администратора |
| `JWT_SECRET` | `.env` | Тајна сесијског JWT-а, најмање 32 бајта (`openssl rand -base64 48`) |
| `RPI_SSH_HOST` | SSH | Име хоста сервера иза *Cloudflare Access*-а |
| `RPI_SSH_USER` | SSH | Корисник на серверу |
| `RPI_SSH_PRIVATE_KEY` | SSH | Приватни кључ за деплој |
| `RPI_SSH_KNOWN_HOSTS` | SSH | `known_hosts` ред(ови) сервера |
| `CF_ACCESS_CLIENT_ID` | SSH | *Cloudflare Access service token* ID |
| `CF_ACCESS_CLIENT_SECRET` | SSH | *Cloudflare Access service token* тајна |

`GITHUB_TOKEN` даје *GitHub* аутоматски (за GHCR *push* у *build*-у и *pull* на серверу).

Ниједна вредност тајне апликације не сме да садржи апостроф (`'`) ни нови ред: `write-env.sh` их одбија.

> ⚠️ **Лозинка базе.** Postgres користи `POSTGRES_*` само када први пут прави базу у празном *volume*-у. Деплој
> никад не прави базу поново, па промена `POSTGRES_PASSWORD` у *secrets* **не мења** лозинку у постојећој бази и
> *backend* после тога не може да се повеже. Лозинку прво промените у бази (`ALTER USER … PASSWORD …`), па тек онда
> у *secrets*.

## 7. Скрипте у `deploy/rpi`

### 7.1 [`write-env.sh`](../deploy/rpi/write-env.sh)

```bash
write-env.sh <излазни-фајл>
```

- Чита `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL`,
  `JWT_SECRET` и `IMAGE_TAG` из окружења.
- Пада (излазни код `1`) без уписа ако је нека празна или садржи апостроф, `\n` или `\r`. Порука наводи само име
  променљиве.
- Сваку вредност пише у једноструким наводницима (`KEY='value'`), па *Docker Compose* узима `$`, `#` и размаке
  дословно. На крају додаје `BUILD_NUMBER='<IMAGE_TAG>'`.
- Фајл настаје са `umask 077` (права `600`) и уписује се атомски (`.tmp`, па `mv`).

Тестови ([`write-env.test.sh`](../deploy/rpi/write-env.test.sh)) се покрећу ручно (нису у CI-ју), на Linux-у или у
*Git Bash*-у:

```bash
bash deploy/rpi/write-env.test.sh
```

### 7.2 [`deploy.sh`](../deploy/rpi/deploy.sh)

Покреће се на серверу из `~/ot-sg-vdv`, поред `docker-compose.yml` и `.env`:

```bash
echo "$GHCR_TOKEN" | IMAGE_TAG=<ознака> GHCR_USER=<корисник> bash ~/ot-sg-vdv/deploy.sh
```

Кораци:

1. Захтева `IMAGE_TAG` (и `GHCR_USER`) и проверава да `.env` садржи тачно `IMAGE_TAG='<ознака>'`.
2. Пада ако не постоји Docker мрежа `nginx-proxy` (прави је *Nginx Proxy Manager*).
3. `docker login ghcr.io` са *token*-ом из *stdin*-а; одјава се ради увек на излазу (`trap`).
4. `docker compose pull` **само** за `ot-sg-vdv-backend` и `ot-sg-vdv-frontend`. База се никад не повлачи.
5. `docker compose up -d --no-recreate --wait db`: база се покреће само ако не постоји, а **никад** се не прави
   поново (ни када се промени њена конфигурација). Затим
   `docker compose up -d --no-build --no-deps --remove-orphans --wait` за два сервиса апликације. Оба корака чекају
   *healthcheck* највише 300 s.
6. Ако контејнери не постану здрави: `docker compose ps -a`, последњих 200 редова логова, излазни код `1`.
7. После успеха брише старије локалне *image*-е апликације (остају тренутна ознака и `latest`).
8. Никад не позива `docker compose down` нити брише *volume*-е.

Локална проба без регистра (*image*-и морају већ постојати локално):

```bash
DEPLOY_SKIP_PULL=1 IMAGE_TAG=<ознака> bash deploy.sh
```

## 8. Окружење на серверу

```
~/ot-sg-vdv/
├── docker-compose.yml   копира деплој
├── deploy.sh            копира деплој
└── .env                 генерише деплој (права 600)
```

[`docker-compose.yml`](../docker-compose.yml) (пројекат `ot-sg-vdv`):

| Сервис / контејнер | *Image* | Мреже | *Healthcheck* |
|---|---|---|---|
| `db` / `ot-sg-vdv-db` | `postgres:16-alpine`, *volume* `pgdata` | `ot-sg-vdv-internal` | `pg_isready` |
| `ot-sg-vdv-backend` | `ghcr.io/goksi/ot-sg-vdv-backend:${IMAGE_TAG:-latest}` | `ot-sg-vdv-internal`, `nginx-proxy` | `curl /actuator/health` (почетни период 60 s) |
| `ot-sg-vdv-frontend` | `ghcr.io/goksi/ot-sg-vdv-frontend:${IMAGE_TAG:-latest}` | `nginx-proxy` | `wget /healthz` |

- Ниједан сервис не објављује порт на хосту. *Nginx Proxy Manager* (на спољној мрежи `nginx-proxy`) шаље `/api/` на
  `ot-sg-vdv-backend:8080`, а све остало на `ot-sg-vdv-frontend:80`. `/actuator` се не прослеђује.
- Имена сервиса су иста као имена контејнера и *backend* се повезује на `ot-sg-vdv-db`, а не на `db`: *Compose*
  региструје име сервиса као DNS име на свакој мрежи, па би општа имена као `backend` или `db` дошла у сукоб са
  другим *stack*-овима на `nginx-proxy`.
- База је само на интерној мрежи. Миграције базе (*Flyway*) покреће *backend* при сваком старту.
- `restart: unless-stopped` за све сервисе.

За локални развој користи се [`docker-compose.dev.yml`](../docker-compose.dev.yml) (пројекат `ot-sg-vdv-dev`): само
Postgres на `127.0.0.1:5432`, са сопственим *volume*-ом. Намерно се не зове `docker-compose.override.yml`, јер би га
*Compose* на серверу аутоматски спојио са главним фајлом.

## 9. Верзија апликације

Једна верзија важи за цео деплој: `BUILD_NUMBER` = `IMAGE_TAG` = `<run_number>-<sha7>`.

| Где | Како |
|---|---|
| *Image tag* | `ghcr.io/goksi/ot-sg-vdv-*:<ознака>` (и `latest`) |
| *Backend* | `pom.xml` `${revision}` → `application.version` → `GET /api/version` |
| *Frontend* | `VITE_APP_VERSION` и `<meta name="app-version">` у `index.html` |
| Сервер | `IMAGE_TAG` и `BUILD_NUMBER` у `.env` |

У апликацији се обе верзије виде у менију → „О апликацији“. Без `BUILD_NUMBER` (локални *build*) верзија је
`develop`.

Из ознаке се увек може наћи *commit* (`sha7`) и покретање *workflow*-а (`run_number`).
