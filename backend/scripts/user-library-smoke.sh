#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${1:-http://127.0.0.1:3001}"
ADMIN_API_KEY="${ADMIN_API_KEY:-}"

if [[ -z "$ADMIN_API_KEY" ]]; then
  echo "ERROR: ADMIN_API_KEY env is required for user-library smoke test." >&2
  exit 1
fi

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

EMAIL="user-library-$(date +%s)@example.com"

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
  node -e 'const fs=require("fs"); const obj=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); const path=process.argv[2].split("."); let cur=obj; for (const key of path) { if (!cur || !(key in cur)) process.exit(2); cur=cur[key]; } if (cur===null || cur===undefined) process.exit(3); process.stdout.write(String(cur));' "$file" "$path"
}

echo "1) unauthenticated bookmarks should return 401"
STATUS="$(request "GET" "$BASE_URL/api/me/bookmarks" "" "" "$TMP_DIR/unauth-bookmarks.json")"
if [[ "$STATUS" != "401" ]]; then
  echo "FAIL: expected 401 from unauth /api/me/bookmarks, got $STATUS" >&2
  cat "$TMP_DIR/unauth-bookmarks.json" >&2
  exit 1
fi

echo "2) issue session token via magic-link flow"
STATUS="$(request "POST" "$BASE_URL/api/auth/request-magic-link" "{\"email\":\"$EMAIL\"}" "" "$TMP_DIR/request.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: request-magic-link expected 200, got $STATUS" >&2
  cat "$TMP_DIR/request.json" >&2
  exit 1
fi

STATUS="$(request "GET" "$BASE_URL/api/admin/dev/magic-links?email=$EMAIL" "" "$ADMIN_API_KEY" "$TMP_DIR/dev-token.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: admin dev magic-links expected 200, got $STATUS" >&2
  cat "$TMP_DIR/dev-token.json" >&2
  exit 1
fi
MAGIC_TOKEN="$(json_path "$TMP_DIR/dev-token.json" "data.token")"

STATUS="$(request "POST" "$BASE_URL/api/auth/verify-magic-link" "{\"token\":\"$MAGIC_TOKEN\"}" "" "$TMP_DIR/verify.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: verify-magic-link expected 200, got $STATUS" >&2
  cat "$TMP_DIR/verify.json" >&2
  exit 1
fi
SESSION_TOKEN="$(json_path "$TMP_DIR/verify.json" "data.sessionToken")"

echo "3) pick one published slug"
STATUS="$(request "GET" "$BASE_URL/api/articles?page=1&pageSize=1" "" "" "$TMP_DIR/articles.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: articles list expected 200, got $STATUS" >&2
  cat "$TMP_DIR/articles.json" >&2
  exit 1
fi
SLUG="$(json_path "$TMP_DIR/articles.json" "items.0.slug")"

echo "4) add bookmark"
STATUS="$(request "POST" "$BASE_URL/api/me/bookmarks" "{\"slug\":\"$SLUG\"}" "$SESSION_TOKEN" "$TMP_DIR/bookmark-add.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: bookmark add expected 200, got $STATUS" >&2
  cat "$TMP_DIR/bookmark-add.json" >&2
  exit 1
fi

echo "5) list bookmarks"
STATUS="$(request "GET" "$BASE_URL/api/me/bookmarks?page=1&pageSize=10" "" "$SESSION_TOKEN" "$TMP_DIR/bookmark-list.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: bookmark list expected 200, got $STATUS" >&2
  cat "$TMP_DIR/bookmark-list.json" >&2
  exit 1
fi
if ! grep -q "$SLUG" "$TMP_DIR/bookmark-list.json"; then
  echo "FAIL: bookmark list does not include expected slug" >&2
  cat "$TMP_DIR/bookmark-list.json" >&2
  exit 1
fi

echo "6) upsert reading progress"
STATUS="$(request "POST" "$BASE_URL/api/me/reading" "{\"slug\":\"$SLUG\",\"progress\":0.25,\"meta\":{\"section\":\"intro\"}}" "$SESSION_TOKEN" "$TMP_DIR/reading-upsert.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: reading upsert expected 200, got $STATUS" >&2
  cat "$TMP_DIR/reading-upsert.json" >&2
  exit 1
fi

STATUS="$(request "GET" "$BASE_URL/api/me/reading?page=1&pageSize=10" "" "$SESSION_TOKEN" "$TMP_DIR/reading-list.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: reading list expected 200, got $STATUS" >&2
  cat "$TMP_DIR/reading-list.json" >&2
  exit 1
fi
if ! grep -q "$SLUG" "$TMP_DIR/reading-list.json"; then
  echo "FAIL: reading list does not include expected slug" >&2
  cat "$TMP_DIR/reading-list.json" >&2
  exit 1
fi

echo "7) remove bookmark"
STATUS="$(request "DELETE" "$BASE_URL/api/me/bookmarks/$SLUG" "" "$SESSION_TOKEN" "$TMP_DIR/bookmark-delete.json")"
if [[ "$STATUS" != "200" ]]; then
  echo "FAIL: bookmark delete expected 200, got $STATUS" >&2
  cat "$TMP_DIR/bookmark-delete.json" >&2
  exit 1
fi

echo "PASS: user library flow"
