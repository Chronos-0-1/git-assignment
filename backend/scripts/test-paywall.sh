#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3001}"
ADMIN_API_KEY="${ADMIN_API_KEY:-}"

if [[ -z "$ADMIN_API_KEY" ]]; then
  echo "ERROR: ADMIN_API_KEY is required." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

ARTICLE_SLUG="${ARTICLE_SLUG:-asteroid-city-layered-worlds}"
EMAIL="paywall-test-$(date +%s)@example.com"

request() {
  local method="$1"
  local url="$2"
  local body="${3:-}"
  local auth="${4:-}"
  local output="$5"

  local -a args=(-sS -X "$method" "$url" -o "$output" -w "%{http_code}" -H "Content-Type: application/json")
  if [[ -n "$auth" ]]; then
    args+=(-H "Authorization: Bearer $auth")
  fi
  if [[ -n "$body" ]]; then
    args+=(-d "$body")
  fi
  curl "${args[@]}"
}

json_path() {
  local file="$1"
  local path="$2"
  node -e 'const fs=require("fs"); const data=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); const p=process.argv[2].split("."); let cur=data; for (const k of p){ if(!cur || !(k in cur)){ process.exit(2);} cur=cur[k]; } process.stdout.write(String(cur));' "$file" "$path"
}

assert_status() {
  local expected="$1"
  local actual="$2"
  local label="$3"
  if [[ "$actual" != "$expected" ]]; then
    echo "FAIL: $label expected $expected got $actual" >&2
    exit 1
  fi
}

echo "1) request-magic-link"
STATUS="$(request "POST" "$BASE_URL/api/auth/request-magic-link" "{\"email\":\"$EMAIL\"}" "" "$TMP_DIR/request.json")"
assert_status "200" "$STATUS" "request-magic-link"

echo "2) issue dev magic token (admin)"
STATUS="$(request "GET" "$BASE_URL/api/admin/dev/magic-links?email=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/dev-token.json")"
assert_status "200" "$STATUS" "dev magic token"
MAGIC_TOKEN="$(json_path "$TMP_DIR/dev-token.json" "data.token")"

echo "3) verify -> session"
STATUS="$(request "POST" "$BASE_URL/api/auth/verify-magic-link" "{\"token\":\"$MAGIC_TOKEN\"}" "" "$TMP_DIR/verify.json")"
assert_status "200" "$STATUS" "verify magic"
SESSION_TOKEN="$(json_path "$TMP_DIR/verify.json" "data.sessionToken")"
USER_ID="$(json_path "$TMP_DIR/verify.json" "data.user.id")"

echo "4) mark article as premium (admin patch)"
PATCH_BODY='{"tags":["premium","cinema"]}'
STATUS="$(request "PATCH" "$BASE_URL/api/admin/articles/$ARTICLE_SLUG" "$PATCH_BODY" "$ADMIN_API_KEY" "$TMP_DIR/patch.json")"
assert_status "200" "$STATUS" "admin patch premium tag"

echo "5) premium article without auth -> 403"
STATUS="$(request "GET" "$BASE_URL/api/articles/$ARTICLE_SLUG" "" "" "$TMP_DIR/noauth.json")"
assert_status "403" "$STATUS" "premium no-auth gate"

echo "6) premium article with sess_ but no entitlement -> 403"
STATUS="$(request "GET" "$BASE_URL/api/articles/$ARTICLE_SLUG" "" "$SESSION_TOKEN" "$TMP_DIR/noent.json")"
assert_status "403" "$STATUS" "premium no-entitlement gate"

echo "7) grant entitlement + verify access"
GRANT_BODY="{\"userId\":\"$USER_ID\",\"active\":true,\"expiresInDays\":30}"
STATUS="$(request "POST" "$BASE_URL/api/admin/dev/grant-entitlement" "$GRANT_BODY" "$ADMIN_API_KEY" "$TMP_DIR/grant.json")"
assert_status "200" "$STATUS" "dev grant entitlement"

STATUS="$(request "GET" "$BASE_URL/api/articles/$ARTICLE_SLUG" "" "$SESSION_TOKEN" "$TMP_DIR/withent.json")"
assert_status "200" "$STATUS" "premium access with entitlement"

STATUS="$(request "GET" "$BASE_URL/api/entitlements/me" "" "$SESSION_TOKEN" "$TMP_DIR/me-ent.json")"
assert_status "200" "$STATUS" "entitlements me"

echo "PASS: paywall flow"
