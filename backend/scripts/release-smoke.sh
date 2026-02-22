#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"
ADMIN_TOKEN="${ADMIN_TOKEN:-}"
USER_TOKEN="${USER_TOKEN:-}"
TEST_EMAIL="${TEST_EMAIL:-release-smoke@example.com}"

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

request() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  local authToken="${4:-}"
  local headersFile="$WORK_DIR/headers.txt"
  local bodyFile="$WORK_DIR/body.json"

  local curlArgs=(
    -sS
    -X "$method"
    -D "$headersFile"
    -o "$bodyFile"
    -H "content-type: application/json"
    "$BASE_URL$path"
  )

  if [[ -n "$authToken" ]]; then
    curlArgs+=( -H "authorization: Bearer $authToken" )
  fi

  if [[ -n "$body" ]]; then
    curlArgs+=( --data "$body" )
  fi

  curl "${curlArgs[@]}"

  STATUS_CODE="$(awk 'NR==1 {print $2}' "$headersFile")"
  RESPONSE_BODY="$(cat "$bodyFile")"
  REQUEST_ID_HEADER="$(awk 'BEGIN{IGNORECASE=1} /^x-request-id:/ {print $2}' "$headersFile" | tr -d '\r' | head -n1)"
}

assert_status() {
  local expected="$1"
  local context="$2"
  if [[ "$STATUS_CODE" != "$expected" ]]; then
    echo "[FAIL] $context (expected $expected, got $STATUS_CODE)"
    echo "$RESPONSE_BODY"
    exit 1
  fi
  echo "[OK] $context"
}

assert_status_in() {
  local context="$1"
  shift
  local expected
  for expected in "$@"; do
    if [[ "$STATUS_CODE" == "$expected" ]]; then
      echo "[OK] $context"
      return
    fi
  done
  echo "[FAIL] $context (got $STATUS_CODE, expected one of: $*)"
  echo "$RESPONSE_BODY"
  exit 1
}

assert_has_request_id() {
  local context="$1"
  if [[ -z "$REQUEST_ID_HEADER" ]]; then
    echo "[FAIL] $context missing x-request-id"
    exit 1
  fi
  echo "[OK] $context has x-request-id"
}

# 1) Health/readiness/version
request GET "/api/health"
assert_status 200 "health"
assert_has_request_id "health"

request GET "/api/ready"
assert_status 200 "ready"
assert_has_request_id "ready"

request GET "/api/version"
assert_status 200 "version"
assert_has_request_id "version"

# 2) Public content endpoints
request GET "/api/articles?page=1&pageSize=1"
assert_status 200 "articles list"
assert_has_request_id "articles list"

ARTICLE_SLUG="$(printf '%s' "$RESPONSE_BODY" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{try{const j=JSON.parse(d);const s=j?.items?.[0]?.slug||"";process.stdout.write(s);}catch{process.stdout.write("");}})')"

request GET "/api/magazines"
assert_status 200 "magazines list"
assert_has_request_id "magazines list"

if [[ -n "$ARTICLE_SLUG" ]]; then
  request GET "/api/articles/$ARTICLE_SLUG/related"
  assert_status 200 "related articles"
  assert_has_request_id "related articles"
else
  echo "[SKIP] related articles (no article slug available)"
fi

# 3) Auth request flow invariant
request POST "/api/auth/request-magic-link" "{\"email\":\"$TEST_EMAIL\"}"
assert_status 200 "request magic link"
assert_has_request_id "request magic link"

# 4) Entitlements me
if [[ -n "$USER_TOKEN" ]]; then
  request GET "/api/entitlements/me" "" "$USER_TOKEN"
  assert_status 200 "entitlements me (authenticated)"
else
  request GET "/api/entitlements/me"
  assert_status_in "entitlements me (no token)" 401
fi

# 5) Admin ops summary role behavior
if [[ -n "$ADMIN_TOKEN" ]]; then
  request GET "/api/admin/ops/summary" "" "$ADMIN_TOKEN"
  assert_status 200 "admin ops summary"
  assert_has_request_id "admin ops summary"
else
  request GET "/api/admin/ops/summary"
  assert_status_in "admin ops summary (no token)" 401 403
fi

# 6) Webhook invalid auth behavior
request POST "/api/webhooks/revenuecat" "{}" "invalid-token"
if [[ "$STATUS_CODE" == "401" ]]; then
  echo "[OK] revenuecat webhook invalid auth"
  assert_has_request_id "revenuecat webhook invalid auth"
elif [[ "$STATUS_CODE" == "500" ]]; then
  echo "[SKIP] revenuecat webhook auth check (REVENUECAT_WEBHOOK_AUTH not configured)"
else
  echo "[FAIL] revenuecat webhook invalid auth (expected 401 or 500, got $STATUS_CODE)"
  echo "$RESPONSE_BODY"
  exit 1
fi

echo "[DONE] release smoke checks passed"
