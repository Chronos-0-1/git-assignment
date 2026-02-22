#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3001}"
ADMIN_API_KEY="${ADMIN_API_KEY:-}"

if [[ -z "${ADMIN_API_KEY}" ]]; then
  echo "ERROR: ADMIN_API_KEY env is required for dev magic-link test." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

EMAIL="auth-test-$(date +%s)@example.com"

request() {
  local method="$1"
  local url="$2"
  local body="${3:-}"
  local auth="${4:-}"
  local out="$5"

  local -a args=(-sS -X "$method" "$url" -o "$out" -w "%{http_code}" -H "Content-Type: application/json")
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
  node -e 'const fs=require("fs"); const obj=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); const path=process.argv[2].split("."); let cur=obj; for (const key of path) { if (!cur || !(key in cur)) { process.exit(2); } cur=cur[key]; } if (cur===null || cur===undefined) process.exit(3); process.stdout.write(String(cur));' "$file" "$path"
}

echo "1) request magic link"
STATUS="$(request "POST" "$BASE_URL/api/auth/request-magic-link" "{\"email\":\"$EMAIL\"}" "" "$TMP_DIR/request.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: request-magic-link expected 200, got $STATUS" >&2
  cat "$TMP_DIR/request.json" >&2
  exit 1
fi

echo "2) issue dev magic link token (admin)"
STATUS="$(request "GET" "$BASE_URL/api/admin/dev/magic-links?email=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/dev-token.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: admin dev magic-links expected 200, got $STATUS" >&2
  cat "$TMP_DIR/dev-token.json" >&2
  exit 1
fi
MAGIC_TOKEN="$(json_path "$TMP_DIR/dev-token.json" "data.token")"

echo "3) verify magic link"
STATUS="$(request "POST" "$BASE_URL/api/auth/verify-magic-link" "{\"token\":\"$MAGIC_TOKEN\"}" "" "$TMP_DIR/verify.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: verify-magic-link expected 200, got $STATUS" >&2
  cat "$TMP_DIR/verify.json" >&2
  exit 1
fi
SESSION_TOKEN="$(json_path "$TMP_DIR/verify.json" "data.sessionToken")"

echo "4) /api/me with session"
STATUS="$(request "GET" "$BASE_URL/api/me" "" "$SESSION_TOKEN" "$TMP_DIR/me-auth.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: /api/me with session expected 200, got $STATUS" >&2
  cat "$TMP_DIR/me-auth.json" >&2
  exit 1
fi
json_path "$TMP_DIR/me-auth.json" "data.user.email" >/dev/null

echo "5) logout"
STATUS="$(request "POST" "$BASE_URL/api/auth/logout" "" "$SESSION_TOKEN" "$TMP_DIR/logout.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: logout expected 200, got $STATUS" >&2
  cat "$TMP_DIR/logout.json" >&2
  exit 1
fi

echo "6) /api/me after logout should return user:null"
STATUS="$(request "GET" "$BASE_URL/api/me" "" "$SESSION_TOKEN" "$TMP_DIR/me-after.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: /api/me after logout expected 200, got $STATUS" >&2
  cat "$TMP_DIR/me-after.json" >&2
  exit 1
fi

if [[ "$(cat "$TMP_DIR/me-after.json")" != *'"user":null'* ]]; then
  echo "FAIL: /api/me after logout expected user:null" >&2
  cat "$TMP_DIR/me-after.json" >&2
  exit 1
fi

echo "PASS: auth magic-link/session flow"
