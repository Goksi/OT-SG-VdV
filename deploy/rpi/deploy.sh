#!/usr/bin/env bash
# Swaps the OT-SG-VdV app images on the Raspberry Pi. Runs from ~/ot-sg-vdv, next to
# docker-compose.yml and .env (both copied there by .github/workflows/deploy.yml).
#
# Usage: echo "$GHCR_TOKEN" | IMAGE_TAG=<tag> GHCR_USER=<user> bash ~/ot-sg-vdv/deploy.sh
# Local test: DEPLOY_SKIP_PULL=1 IMAGE_TAG=<tag> bash deploy.sh  (skips steps 3-4; images must exist locally)
#
# Steps:
#   1. Require IMAGE_TAG (and GHCR_USER unless skipping the pull); .env must contain IMAGE_TAG='<tag>'.
#   2. Fail if the external network nginx-proxy is missing (Nginx Proxy Manager creates it).
#   3. docker login ghcr.io with the token from stdin; always log out on exit.
#   4. Pull only ot-sg-vdv-backend and ot-sg-vdv-frontend: db is never pulled, so a deploy
#      never recreates Postgres.
#   5. Start db with --no-recreate (created only if missing, never recreated), then
#      up -d --no-build --no-deps --remove-orphans --wait for the two app services only.
#      db and the pgdata volume stay as they are. To change db itself (e.g. a postgres tag
#      bump), recreate it by hand: docker compose up -d db
#   6. If containers do not become healthy: print state and logs, exit 1 (no rollback).
#   7. On success: delete older app image tags (keep $IMAGE_TAG and latest), print state.
#   8. Never `docker compose down`, never `-v`.
set -euo pipefail

cd "$(dirname "$0")"

app_services=(ot-sg-vdv-backend ot-sg-vdv-frontend)
skip_pull="${DEPLOY_SKIP_PULL:-}"

# 1. inputs
: "${IMAGE_TAG:?deploy: IMAGE_TAG is required}"
if [[ "$skip_pull" != 1 ]]; then
  : "${GHCR_USER:?deploy: GHCR_USER is required}"
fi
if ! grep -qxF "IMAGE_TAG='$IMAGE_TAG'" .env; then
  echo "deploy: .env does not contain IMAGE_TAG='$IMAGE_TAG'" >&2
  exit 1
fi

# 2. proxy network
if ! docker network inspect nginx-proxy >/dev/null 2>&1; then
  echo "deploy: docker network nginx-proxy missing (Nginx Proxy Manager must create it)" >&2
  exit 1
fi

# 3. + 4. registry login and pull
if [[ "$skip_pull" != 1 ]]; then
  trap 'docker logout ghcr.io >/dev/null 2>&1 || true' EXIT
  docker login ghcr.io -u "$GHCR_USER" --password-stdin
  docker compose pull "${app_services[@]}"
fi

# 5. + 6. swap and wait for health checks
echo "deploy: starting ${IMAGE_TAG}"
# db: started if missing, never recreated (even if its compose config or POSTGRES_* changed);
# app services: swapped without touching their dependencies.
if ! { docker compose up -d --no-recreate --wait --wait-timeout 300 db &&
       docker compose up -d --no-build --no-deps --remove-orphans --wait --wait-timeout 300 "${app_services[@]}"; }; then
  echo "deploy: containers did not become healthy" >&2
  docker compose ps -a
  docker compose logs --tail 200 "${app_services[@]}"
  exit 1
fi

# 7. prune older app image tags
for svc in "${app_services[@]}"; do
  docker image ls "ghcr.io/goksi/$svc" --format '{{.Repository}}:{{.Tag}}' \
    | grep -vE ":(${IMAGE_TAG}|latest|<none>)\$" \
    | xargs -r docker rmi >/dev/null 2>&1 || true
done

docker compose ps
echo "deploy: ${IMAGE_TAG} is up"
