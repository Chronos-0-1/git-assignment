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

EMAIL="deletion-test-$(date +%s)@example.com"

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

echo "1) issue test session"
STATUS="$(request "POST" "$BASE_URL/api/auth/request-magic-link" "{\"email\":\"$EMAIL\"}" "" "$TMP_DIR/request-magic.json")"
assert_status "200" "$STATUS" "request-magic-link"

STATUS="$(request "GET" "$BASE_URL/api/admin/dev/magic-links?email=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/dev-magic.json")"
assert_status "200" "$STATUS" "dev magic token"
MAGIC_TOKEN="$(json_path "$TMP_DIR/dev-magic.json" "data.token")"

STATUS="$(request "POST" "$BASE_URL/api/auth/verify-magic-link" "{\"token\":\"$MAGIC_TOKEN\"}" "" "$TMP_DIR/verify.json")"
assert_status "200" "$STATUS" "verify magic"
SESSION_TOKEN="$(json_path "$TMP_DIR/verify.json" "data.sessionToken")"


echo "2) in-app deletion execution"
STATUS="$(request "POST" "$BASE_URL/api/account/delete" "{}" "$SESSION_TOKEN" "$TMP_DIR/delete-app.json")"
assert_status "200" "$STATUS" "account delete"

STATUS="$(request "GET" "$BASE_URL/api/me" "" "$SESSION_TOKEN" "$TMP_DIR/me-after-delete.json")"
assert_status "200" "$STATUS" "me after delete"
ME_USER="$(json_path "$TMP_DIR/me-after-delete.json" "data.user" || true)"
if [[ "$ME_USER" != "null" ]]; then
  echo "FAIL: expected /api/me user=null after delete" >&2
  exit 1
fi


echo "3) web deletion request always ok"
STATUS="$(request "POST" "$BASE_URL/api/public/account-deletion-request" "{\"email\":\"$EMAIL\",\"reason\":\"cleanup\"}" "" "$TMP_DIR/web-request.json")"
assert_status "200" "$STATUS" "public deletion request"


echo "4) confirm token dev issue"
STATUS="$(request "GET" "$BASE_URL/api/admin/dev/deletion-confirm-token?email=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/dev-del-token.json")"
assert_status "200" "$STATUS" "dev deletion confirm token"
DEL_TOKEN="$(json_path "$TMP_DIR/dev-del-token.json" "data.token")"


echo "5) public confirm always ok (valid token)"
STATUS="$(request "POST" "$BASE_URL/api/public/account-deletion-confirm" "{\"token\":\"$DEL_TOKEN\"}" "" "$TMP_DIR/confirm-valid.json")"
assert_status "200" "$STATUS" "public deletion confirm"


echo "6) public confirm always ok (invalid token)"
STATUS="$(request "POST" "$BASE_URL/api/public/account-deletion-confirm" "{\"token\":\"del_invalid\"}" "" "$TMP_DIR/confirm-invalid.json")"
assert_status "200" "$STATUS" "public deletion confirm invalid"


echo "7) admin list endpoint"
STATUS="$(request "GET" "$BASE_URL/api/admin/deletion-requests?emailNorm=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/admin-list.json")"
assert_status "200" "$STATUS" "admin deletion list"


echo "PASS: account deletion flow"
