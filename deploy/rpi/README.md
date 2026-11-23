# Raspberry Pi deploy

`.github/workflows/deploy.yml` runs on every push to `main`:

1. It builds `linux/arm64` images on a native GitHub ARM runner and pushes them to private GHCR:
   - `ghcr.io/goksi/ot-sg-vdv-backend:<run>-<sha7>` and `:latest`
   - `ghcr.io/goksi/ot-sg-vdv-frontend:<run>-<sha7>` and `:latest`
2. It connects over SSH through the Cloudflare tunnel, authenticating with a Cloudflare Access service token.
3. It copies `docker-compose.yml`, `deploy.sh` and a freshly generated `.env` to `~/ot-sg-vdv` on the Pi.
4. It runs `deploy.sh`, which pulls only the two app images and runs `docker compose up -d --no-build --wait`.

The version tag `<run>-<sha7>` is also the app version (`BUILD_NUMBER`). It is reported by `GET /api/version` and by the
`<meta name="app-version">` tag in the frontend.

Only the backend and frontend containers are replaced. The `db` container and the `pgdata` volume are never pulled, recreated or removed. `db` is started with `--no-recreate`, so it is only created if it is missing. To change `db` itself, for example after a postgres tag bump, recreate it by hand on the Pi with `docker compose up -d db`. If a container does not become healthy within 5 minutes, the job fails and prints the logs. There is no automatic rollback.

## Shared infrastructure

The Pi, its `deploy` user, the Cloudflare tunnel with SSH hostname, the Access service token and Nginx Proxy Manager
on the `nginx-proxy` network are shared by all OT-SG apps and already set up. This app needs only its own secrets,
a database and a proxy host.

## 1. GitHub repository secrets

Go to Settings → Secrets and variables → Actions → **Repository secrets**.

**Copy the six connection secrets unchanged from an existing OT-SG repo (e.g. OT-Prostori):**

| Secret | Value |
|--------|-------|
| `RPI_SSH_HOST` | Cloudflare SSH hostname of the Pi |
| `RPI_SSH_USER` | `deploy` |
| `RPI_SSH_PRIVATE_KEY` | The deploy private key |
| `RPI_SSH_KNOWN_HOSTS` | The Pi's host key line |
| `CF_ACCESS_CLIENT_ID` | Access service token Client ID |
| `CF_ACCESS_CLIENT_SECRET` | Access service token Client Secret |

**Then create new app secrets for this app.** Never reuse another app's values:

| Secret | Value |
|--------|-------|
| `POSTGRES_DB` | e.g. `sg_vdv` |
| `POSTGRES_USER` | e.g. `sg_vdv` |
| `POSTGRES_PASSWORD` | New random value, e.g. `openssl rand -base64 24 \| tr -d "'"` |
| `GOOGLE_CLIENT_ID` | OAuth client of this app (Google Cloud console). It is also baked into the frontend image at build time. Add `https://vdv.example.com` as an authorized JavaScript origin. |
| `APP_BOOTSTRAP_ADMIN_EMAIL` | Google account that becomes the first admin |
| `JWT_SECRET` | At least 32 random bytes, e.g. `openssl rand -base64 48` |

Values must not contain a single quote (`'`) or a newline; the deploy stops before touching the Pi if one does.
Once the database exists, `POSTGRES_*` must never change: Postgres keeps the values it was initialised with.

## 2. GHCR

There is nothing to configure. The first run creates the private packages `ot-sg-vdv-backend` and `ot-sg-vdv-frontend`, linked to this repository. On each deploy the Pi logs in with the job's short-lived `GITHUB_TOKEN` and logs out afterwards.

## 3. Proxy host

Create the Nginx Proxy Manager host for `vdv.example.com` as described in `deploy/nginx-proxy-manager/README.md`.
It can be created before the first deploy; it returns 502 until the containers exist.

## 4. First deploy and check

Merge `develop` into `main`. When the workflow is green:

```bash
curl -s https://vdv.example.com/api/version
```

It should return `{"version":"<run>-<sha7>"}` (or a 401 if the endpoint requires sign-in), and the page source should contain
`<meta name="app-version" content="<run>-<sha7>">`.

## Manual commands on the Pi

```bash
cd ~/ot-sg-vdv
docker compose ps                 # state of the stack
docker compose logs -f ot-sg-vdv-backend
docker exec ot-sg-vdv-db pg_dump -U <POSTGRES_USER> <POSTGRES_DB> > ot-sg-vdv-backup.sql   # backup
```

`.env` in that directory holds the current `IMAGE_TAG`, so plain `docker compose` commands use the deployed images.
Never run `docker compose down -v` there: `-v` deletes the database volume.
