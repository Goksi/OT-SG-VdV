#!/usr/bin/env bash
# Tests for write-env.sh. Run: bash deploy/rpi/write-env.test.sh
set -euo pipefail

script="$(cd "$(dirname "$0")" && pwd)/write-env.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fail() { echo "FAIL: $*" >&2; exit 1; }

# Runs write-env.sh with a full valid environment; extra NAME=value args override.
run() {
  local out="$1"; shift
  # shellcheck disable=SC2016  # the literal "$x" in the password is the point of the test
  env POSTGRES_DB=sg_vdv POSTGRES_USER=sg_vdv POSTGRES_PASSWORD='p@ss w/$x#1' \
      GOOGLE_CLIENT_ID=id.apps.googleusercontent.com APP_BOOTSTRAP_ADMIN_EMAIL=a@b.c \
      JWT_SECRET='abc+/=' IMAGE_TAG=17-abc1234 "$@" bash "$script" "$out"
}

# happy path
run "$tmp/.env"
[[ "$(sed -n 1p "$tmp/.env")" == "POSTGRES_DB='sg_vdv'" ]] || fail "first line / order"
[[ "$(sed -n 3p "$tmp/.env")" == "POSTGRES_PASSWORD='p@ss w/\$x#1'" ]] || fail "password not quoted literally"
[[ "$(sed -n 7p "$tmp/.env")" == "IMAGE_TAG='17-abc1234'" ]] || fail "IMAGE_TAG"
[[ "$(tail -n1 "$tmp/.env")" == "BUILD_NUMBER='17-abc1234'" ]] || fail "BUILD_NUMBER"
[[ "$(wc -l < "$tmp/.env")" -eq 8 ]] || fail "line count"
if [[ "$(uname -s)" == Linux ]]; then
  [[ "$(stat -c %a "$tmp/.env")" == 600 ]] || fail "mode"
fi

# empty var -> exit 1, names the var, no file
out=$(run "$tmp/b.env" JWT_SECRET= 2>&1) && fail "empty JWT_SECRET accepted"
[[ "$out" == *"write-env: JWT_SECRET is empty"* ]] || fail "empty message: $out"
[[ ! -e "$tmp/b.env" && ! -e "$tmp/b.env.tmp" ]] || fail "file created on empty var"

# unset var -> exit 1
out=$(env -u GOOGLE_CLIENT_ID POSTGRES_DB=d POSTGRES_USER=u POSTGRES_PASSWORD=p APP_BOOTSTRAP_ADMIN_EMAIL=a@b.c \
      JWT_SECRET=j IMAGE_TAG=t bash "$script" "$tmp/u.env" 2>&1) && fail "unset GOOGLE_CLIENT_ID accepted"
[[ "$out" == *"write-env: GOOGLE_CLIENT_ID is empty"* ]] || fail "unset message: $out"

# single quote -> exit 1, value never echoed
out=$(run "$tmp/c.env" POSTGRES_PASSWORD="it's-secret" 2>&1) && fail "single quote accepted"
[[ "$out" == *"write-env: POSTGRES_PASSWORD contains a single quote or newline"* ]] || fail "quote message: $out"
[[ "$out" != *"it's-secret"* ]] || fail "secret value echoed"
[[ ! -e "$tmp/c.env" ]] || fail "file created on quote"

# newline -> exit 1
run "$tmp/d.env" JWT_SECRET=$'a\nb' 2>/dev/null && fail "newline accepted"
[[ ! -e "$tmp/d.env" ]] || fail "file created on newline"

echo "write-env: all tests passed"
