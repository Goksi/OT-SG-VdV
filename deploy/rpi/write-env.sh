#!/usr/bin/env bash
# Renders the Raspberry Pi's .env from CI secrets passed in the environment.
# Usage: write-env.sh <output-path>
# Every value is written single-quoted (KEY='value'), so Compose takes it literally ($, #, spaces).
# Fails without writing anything if a value is unset/empty or contains a single quote or newline;
# error messages name the variable, never its value.
set -euo pipefail

if [[ $# -ne 1 ]]; then
  echo "usage: write-env.sh <output-path>" >&2
  exit 2
fi
out="$1"

vars=(POSTGRES_DB POSTGRES_USER POSTGRES_PASSWORD GOOGLE_CLIENT_ID APP_BOOTSTRAP_ADMIN_EMAIL JWT_SECRET IMAGE_TAG)

for name in "${vars[@]}"; do
  value="${!name-}"
  if [[ -z "$value" ]]; then
    echo "write-env: $name is empty" >&2
    exit 1
  fi
  if [[ "$value" == *"'"* || "$value" == *$'\n'* || "$value" == *$'\r'* ]]; then
    echo "write-env: $name contains a single quote or newline" >&2
    exit 1
  fi
done

umask 077
{
  for name in "${vars[@]}"; do
    printf "%s='%s'\n" "$name" "${!name}"
  done
  printf "BUILD_NUMBER='%s'\n" "$IMAGE_TAG"
} > "$out.tmp"
mv "$out.tmp" "$out"
