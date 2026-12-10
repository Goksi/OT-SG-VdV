# CI and deployment

[Српски](../workflows.md) | **English**

How the automated checks (CI) and the deployment of the OT-SG-VdV application to my *Raspberry Pi* work.

**Contents**

1. [Overview](#1-overview)
2. [Branches and workflow](#2-branches-and-workflow)
3. [Backend CI](#3-backend-ci)
4. [Frontend CI](#4-frontend-ci)
5. [Deploying to the Raspberry Pi](#5-deploying-to-the-raspberry-pi)
6. [GitHub secrets](#6-github-secrets)
7. [Scripts in `deploy/rpi`](#7-scripts-in-deployrpi)
8. [Server environment](#8-server-environment)
9. [Application version](#9-application-version)

---

## 1. Overview

All three workflows live in [`.github/workflows`](../../.github/workflows):

| Workflow | File | Triggered by | Does |
|---|---|---|---|
| *Backend CI* | [`backend.yml`](../../.github/workflows/backend.yml) | pull request to `develop` with changes in `ot-sg-vdv-be/**` | `mvn verify` (all tests) |
| *Frontend CI* | [`frontend.yml`](../../.github/workflows/frontend.yml) | pull request to `develop` with changes in `ot-sg-vdv-fe/**` | lint, tests, build |
| *Deploy to Raspberry Pi* | [`deploy.yml`](../../.github/workflows/deploy.yml) | push to `main` with code or configuration changes; manually ("*Run workflow*") | build arm64 images, push to GHCR, replace containers on the server |

```mermaid
flowchart LR
    F["feature/* branch"] -->|pull request| D[develop]
    D -.->|Backend CI / Frontend CI| D
    D -->|merge| M[main]
    M -->|Deploy to Raspberry Pi| P[(Raspberry Pi)]
```

## 2. Branches and workflow

- `develop` is the main development branch. Every change goes through a pull request from a `feature/*` (or similar)
  branch to `develop`, where CI runs.
- `main` is production: every push to `main` that changes code or configuration triggers a deployment.
- CI runs **only** on pull requests to `develop`, not on pushes and not on pull requests to `main`.
- Every workflow has `concurrency`: a new commit on the same pull request cancels the previous CI run, while
  deployments are never cancelled (see 5.1).
- All workflows have minimal permissions (`contents: read`; the deployment additionally has `packages: write` for the
  build and `packages: read` for the server).

## 3. Backend CI

[`backend.yml`](../../.github/workflows/backend.yml), job "*Java tests*" on `ubuntu-latest`, in the `ot-sg-vdv-be`
directory:

1. `actions/checkout@v5`
2. `actions/setup-java@v5`: Temurin JDK 21, Maven dependency cache keyed on `ot-sg-vdv-be/pom.xml`.
3. `mvn -B -ntp verify` (Maven is already installed on the runner; the wrapper is not used).

`verify` runs the unit tests (Surefire) and the `*IT` integration tests (Failsafe). The integration tests start
PostgreSQL 16 through Testcontainers; Docker is already available on `ubuntu-latest`. The workflow also runs when
`backend.yml` itself changes.

The same locally (Docker required):

```powershell
cd ot-sg-vdv-be; .\mvnw.cmd verify
```

## 4. Frontend CI

[`frontend.yml`](../../.github/workflows/frontend.yml), job "*Lint, test & build*" on `ubuntu-latest`, in the
`ot-sg-vdv-fe` directory:

1. `actions/checkout@v5`
2. `actions/setup-node@v5`: Node.js 24, npm cache keyed on `package-lock.json`.
3. `npm ci`
4. `npm run lint` (`oxlint`)
5. `npm test --if-present` (Vitest, `vitest run`)
6. `npm run build` (`tsc -b` + `vite build`; also fails on type errors)

The same locally:

```powershell
cd ot-sg-vdv-fe; npm ci; npm run lint; npm test; npm run build
```

## 5. Deploying to the Raspberry Pi

[`deploy.yml`](../../.github/workflows/deploy.yml) builds arm64 Docker images, pushes them to the private GitHub
Container Registry (GHCR) and swaps them into the running stack on the Raspberry Pi, over SSH through a Cloudflare
tunnel.

### 5.1 When it runs

- **Automatically** on a push to `main`, but only if one of these changed:
  `ot-sg-vdv-be/**`, `ot-sg-vdv-fe/**`, `docker-compose.yml`, `deploy/rpi/deploy.sh`, `deploy/rpi/write-env.sh`,
  `.github/workflows/deploy.yml`.
- Changes outside those paths (e.g. `docs/`, the root `README.md`, other workflows) do not trigger a deployment. A
  change to a README inside `ot-sg-vdv-be/` or `ot-sg-vdv-fe/` **does** trigger one, because it is under an
  application path.
- **Manually**: *Actions* → *Deploy to Raspberry Pi* → *Run workflow*, on the `main` branch. Running it on any other
  branch fails in the first step ("*Deploy runs only from main*").
- `concurrency: deploy-rpi` with `cancel-in-progress: false`: deployments run one after another, and a replacement
  that has started is never interrupted.

### 5.2 Jobs

```mermaid
flowchart LR
    V[version<br/>tag + secrets check] --> B1[build backend<br/>arm64]
    V --> B2[build frontend<br/>arm64]
    B1 --> DP[deploy<br/>SSH → deploy.sh]
    B2 --> DP
```

**1. `version`** (*Compute version, check secrets*, `ubuntu-latest`, up to 5 min):

- refuses to run if the branch is not `main`;
- computes the tag `<github.run_number>-<first 7 characters of the SHA>`, e.g. `57-a877a6e`; it is both the image tag
  and the application version;
- runs `deploy/rpi/write-env.sh` into a temporary file with all application secrets: if any is empty or contains an
  apostrophe or a newline, the deployment fails **before** the build and before any access to the server. The message
  names only the variable, never its value.

**2. `build`** (matrix `backend` / `frontend`, `ubuntu-24.04-arm`, up to 60 min):

- the runner is ARM, so the arm64 image is built natively, without emulation;
- `docker/setup-buildx-action`, login to `ghcr.io` with `GITHUB_TOKEN`;
- `docker/build-push-action` from `ot-sg-vdv-be` or `ot-sg-vdv-fe`, platform `linux/arm64`, tags:
  - `ghcr.io/goksi/ot-sg-vdv-<service>:<tag>`
  - `ghcr.io/goksi/ot-sg-vdv-<service>:latest`
- build arguments: `BUILD_NUMBER=<tag>` and `VITE_GOOGLE_CLIENT_ID` (used only by the frontend);
- layer cache in the GitHub Actions cache, separate per service (`type=gha`, `mode=max`).

**3. `deploy`** (`ubuntu-latest`, up to 20 min, only `packages: read` permission):

1. Installs a pinned version of `cloudflared` (`CLOUDFLARED_VERSION`) and checks the package's SHA-256
   (`CLOUDFLARED_SHA256`).
2. Sets up SSH: private key, `known_hosts` (`StrictHostKeyChecking yes`) and a `ProxyCommand` using
   `cloudflared access ssh` with a Cloudflare Access service token. The host is called `rpi`.
3. Creates `~/ot-sg-vdv` on the server.
4. Generates `.env` (`write-env.sh`) and copies `docker-compose.yml`, `deploy/rpi/deploy.sh` and `.env` to
   `~/ot-sg-vdv/`; `.env` gets permissions `600`. The temporary `.env` on the runner is deleted.
5. Runs `deploy.sh` on the server with `IMAGE_TAG` and `GHCR_USER`; `GITHUB_TOKEN` is passed through stdin, not as an
   argument. That token can only read packages.

If the containers do not become healthy, `deploy.sh` prints their state and logs and the job fails (see 7.2). There is
no automatic rollback to the previous version.

## 6. GitHub secrets

Set in *Settings* → *Secrets and variables* → *Actions*.

| Secret | Used by | Description |
|---|---|---|
| `POSTGRES_DB` | `.env` | Database name |
| `POSTGRES_USER` | `.env` | Database user |
| `POSTGRES_PASSWORD` | `.env` | Database password (see the note below) |
| `GOOGLE_CLIENT_ID` | `.env`, frontend build | Google OAuth Client ID |
| `APP_BOOTSTRAP_ADMIN_EMAIL` | `.env` | Email of the first administrator |
| `JWT_SECRET` | `.env` | Session JWT secret, at least 32 bytes (`openssl rand -base64 48`) |
| `RPI_SSH_HOST` | SSH | Server host name behind Cloudflare Access |
| `RPI_SSH_USER` | SSH | User on the server |
| `RPI_SSH_PRIVATE_KEY` | SSH | Private key for deployment |
| `RPI_SSH_KNOWN_HOSTS` | SSH | The server's `known_hosts` line(s) |
| `CF_ACCESS_CLIENT_ID` | SSH | Cloudflare Access service token ID |
| `CF_ACCESS_CLIENT_SECRET` | SSH | Cloudflare Access service token secret |

`GITHUB_TOKEN` is provided by GitHub automatically (for the GHCR push in the build and the pull on the server).

No application secret value may contain an apostrophe (`'`) or a newline: `write-env.sh` rejects them.

> ⚠️ **Database password.** Postgres uses `POSTGRES_*` only when it first creates the database in an empty volume. The
> deployment never recreates the database, so changing `POSTGRES_PASSWORD` in the secrets **does not change** the
> password of the existing database, and the backend can no longer connect afterwards. Change the password in the
> database first (`ALTER USER … PASSWORD …`), and only then in the secrets.

## 7. Scripts in `deploy/rpi`

### 7.1 [`write-env.sh`](../../deploy/rpi/write-env.sh)

```bash
write-env.sh <output-file>
```

- Reads `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `GOOGLE_CLIENT_ID`, `APP_BOOTSTRAP_ADMIN_EMAIL`,
  `JWT_SECRET` and `IMAGE_TAG` from the environment.
- Fails (exit code `1`) without writing anything if any of them is empty or contains an apostrophe, `\n` or `\r`. The
  message names only the variable.
- Writes every value in single quotes (`KEY='value'`), so Docker Compose takes `$`, `#` and spaces literally. At the
  end it appends `BUILD_NUMBER='<IMAGE_TAG>'`.
- The file is created with `umask 077` (permissions `600`) and written atomically (`.tmp`, then `mv`).

The tests ([`write-env.test.sh`](../../deploy/rpi/write-env.test.sh)) are run manually (they are not in CI), on Linux
or in Git Bash:

```bash
bash deploy/rpi/write-env.test.sh
```

### 7.2 [`deploy.sh`](../../deploy/rpi/deploy.sh)

Runs on the server from `~/ot-sg-vdv`, next to `docker-compose.yml` and `.env`:

```bash
echo "$GHCR_TOKEN" | IMAGE_TAG=<tag> GHCR_USER=<user> bash ~/ot-sg-vdv/deploy.sh
```

Steps:

1. Requires `IMAGE_TAG` (and `GHCR_USER`) and checks that `.env` contains exactly `IMAGE_TAG='<tag>'`.
2. Fails if the Docker network `nginx-proxy` does not exist (it is created by Nginx Proxy Manager).
3. `docker login ghcr.io` with the token from stdin; logout always happens on exit (`trap`).
4. `docker compose pull` **only** for `ot-sg-vdv-backend` and `ot-sg-vdv-frontend`. The database is never pulled.
5. `docker compose up -d --no-recreate --wait db`: the database is started only if it does not exist, and is **never**
   recreated (not even when its configuration changes). Then
   `docker compose up -d --no-build --no-deps --remove-orphans --wait` for the two application services. Both steps
   wait for the healthcheck for at most 300 s.
6. If the containers do not become healthy: `docker compose ps -a`, the last 200 lines of logs, exit code `1`.
7. After success it deletes older local application images (the current tag and `latest` remain).
8. Never calls `docker compose down` and never deletes volumes.

Local trial without the registry (the images must already exist locally):

```bash
DEPLOY_SKIP_PULL=1 IMAGE_TAG=<tag> bash deploy.sh
```

## 8. Server environment

```
~/ot-sg-vdv/
├── docker-compose.yml   copied by the deployment
├── deploy.sh            copied by the deployment
└── .env                 generated by the deployment (permissions 600)
```

[`docker-compose.yml`](../../docker-compose.yml) (project `ot-sg-vdv`):

| Service / container | Image | Networks | Healthcheck |
|---|---|---|---|
| `db` / `ot-sg-vdv-db` | `postgres:16-alpine`, volume `pgdata` | `ot-sg-vdv-internal` | `pg_isready` |
| `ot-sg-vdv-backend` | `ghcr.io/goksi/ot-sg-vdv-backend:${IMAGE_TAG:-latest}` | `ot-sg-vdv-internal`, `nginx-proxy` | `curl /actuator/health` (start period 60 s) |
| `ot-sg-vdv-frontend` | `ghcr.io/goksi/ot-sg-vdv-frontend:${IMAGE_TAG:-latest}` | `nginx-proxy` | `wget /healthz` |

- No service publishes a port on the host. Nginx Proxy Manager (on the external `nginx-proxy` network) sends `/api/` to
  `ot-sg-vdv-backend:8080` and everything else to `ot-sg-vdv-frontend:80`. `/actuator` is not forwarded.
- The service names match the container names, and the backend connects to `ot-sg-vdv-db`, not to `db`: Compose
  registers the service name as a DNS name on every network, so generic names like `backend` or `db` would clash with
  other stacks on `nginx-proxy`.
- The database is only on the internal network. Database migrations (Flyway) are run by the backend on every start.
- `restart: unless-stopped` for all services.

For local development, [`docker-compose.dev.yml`](../../docker-compose.dev.yml) is used (project `ot-sg-vdv-dev`):
only Postgres on `127.0.0.1:5432`, with its own volume. It is deliberately not called `docker-compose.override.yml`,
because Compose on the server would automatically merge it with the main file.

## 9. Application version

One version applies to the whole deployment: `BUILD_NUMBER` = `IMAGE_TAG` = `<run_number>-<sha7>`.

| Where | How |
|---|---|
| Image tag | `ghcr.io/goksi/ot-sg-vdv-*:<tag>` (and `latest`) |
| Backend | `pom.xml` `${revision}` → `application.version` → `GET /api/version` |
| Frontend | `VITE_APP_VERSION` and `<meta name="app-version">` in `index.html` |
| Server | `IMAGE_TAG` and `BUILD_NUMBER` in `.env` |

In the app, both versions are shown under menu → "О апликацији" (About). Without `BUILD_NUMBER` (a local build) the
version is `develop`.

From the tag you can always find the commit (`sha7`) and the workflow run (`run_number`).
