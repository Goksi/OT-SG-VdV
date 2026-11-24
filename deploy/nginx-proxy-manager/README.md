# Nginx Proxy Manager — OT-SG-VdV proxy host

One proxy host serves the whole app:

| Path | Forwarded to |
|------|--------------|
| `/api/*` | `http://ot-sg-vdv-backend:8080` |
| everything else | `http://ot-sg-vdv-frontend:80` |

`/actuator` is never routed to the backend (only `/api/` is); the frontend answers it with `404`. The database is not on the proxy network at all.

## Prerequisites

- The Nginx Proxy Manager (NPM) container is attached to the Docker network `nginx-proxy`.
- The stack is running: `docker compose up -d --build` (from the repository root). `docker compose ps` should show all three containers as `(healthy)`. CI/CD exports `BUILD_NUMBER` before building to set the app version (unset or empty → `develop`).

## Option A — UI, field by field

Hosts → Proxy Hosts → **Add Proxy Host**.

**Details**

| Field | Value |
|-------|-------|
| Domain Names | `vdv.example.com` (your domain) |
| Scheme | `http` |
| Forward Hostname / IP | `ot-sg-vdv-frontend` |
| Forward Port | `80` |
| Cache Assets | **off** |
| Block Common Exploits | **on** |
| Websockets Support | **off** |

**Custom locations** → Add location

| Field | Value |
|-------|-------|
| Location | `/api/` |
| Scheme | `http` |
| Forward Hostname / IP | `ot-sg-vdv-backend` — **no trailing slash or path.** `ot-sg-vdv-backend/` would strip `/api` from every request and every API call would return 404. |
| Forward Port | `8080` |

**SSL**: Request a new SSL Certificate (Let's Encrypt), **Force SSL** on, **HTTP/2 Support** on, **HSTS Enabled** on.

**Advanced**: leave empty.

## Option B — import through the NPM API

NPM has no import button, but its REST API accepts `proxy-host.json` as is. Edit `domain_names` first, then:

```bash
curl -s -X POST http://<npm-host>:81/api/tokens -H 'Content-Type: application/json' -d '{"identity":"<npm-admin-email>","secret":"<password>"}'
```

```bash
curl -X POST http://<npm-host>:81/api/nginx/proxy-hosts -H "Authorization: Bearer <token from the previous response>" -H 'Content-Type: application/json' -d @proxy-host.json
```

SSL is left off in the file on purpose (the Let's Encrypt fields of the API differ between NPM versions). Open the imported host in the UI and apply the **SSL** settings from Option A.

## Why "Cache Assets" stays off

The frontend sends `Cache-Control: no-cache` for `index.html`, `sw.js` and `manifest.webmanifest` so phones pick up a new version after a deploy. NPM's asset caching would override that and keep installed apps on the old version.

## Verify

```bash
curl -s https://<domain>/api/auth/me
```
→ `401` with `{"code":"UNAUTHORIZED",...}`. A `404` here means the `/api` prefix is being stripped (see the trailing-slash note above).

```bash
curl -sI https://<domain>/sw.js
```
→ `cache-control: no-cache`

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<domain>/actuator/health
```
→ `404`

## Without NPM

`npm-equivalent.conf` is the same routing for a plain nginx container on the `nginx-proxy` network (add TLS yourself). It is also a quick local stand-in for NPM:

```bash
docker run -d --name npm-smoke --network nginx-proxy -p 127.0.0.1:8088:80 -v "$PWD/deploy/nginx-proxy-manager/npm-equivalent.conf:/etc/nginx/conf.d/default.conf:ro" nginx:1.28-alpine
```

Then open `http://localhost:8088`. Remove it with `docker rm -f npm-smoke`. On Windows Git Bash, prefix the `docker run` with `MSYS_NO_PATHCONV=1` and use `"$(pwd -W)/deploy/..."` for the mount path.
