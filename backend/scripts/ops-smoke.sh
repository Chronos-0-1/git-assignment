#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3001}"
ADMIN_TOKEN="${ADMIN_TOKEN:-}"
PROVIDER="${PROVIDER:-revenuecat}"

if [ -z "$ADMIN_TOKEN" ]; then
  echo "Missing required env: ADMIN_TOKEN"
  exit 1
fi

TMP_DIR="$(mktemp -d)"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

request_json() {
  local method="$1"
  local url="$2"
  local body="${3:-}"
  local headers_file="$TMP_DIR/headers.txt"
  local body_file="$TMP_DIR/body.json"

  if [ -n "$body" ]; then
    curl -sS -X "$method" \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      -H "Content-Type: application/json" \
      -D "$headers_file" \
      -o "$body_file" \
      "$url" \
      --data "$body"
  else
    curl -sS -X "$method" \
      -H "Authorization: Bearer ${ADMIN_TOKEN}" \
      -D "$headers_file" \
      -o "$body_file" \
      "$url"
  fi

  local status_code
  status_code="$(awk 'NR==1 { print $2 }' "$headers_file")"
  local request_id
  request_id="$(awk 'BEGIN{IGNORECASE=1} /^x-request-id:/ {print $2}' "$headers_file" | tr -d '\r' | tail -n1)"

  if [ -z "$request_id" ]; then
    echo "FAILED: missing x-request-id header for $method $url"
    return 1
  fi

  echo "$status_code|$body_file"
}

echo "1) GET /api/admin/ops/summary"
SUMMARY_RESULT="$(request_json GET "${BASE_URL}/api/admin/ops/summary")"
SUMMARY_STATUS="${SUMMARY_RESULT%%|*}"
SUMMARY_BODY="${SUMMARY_RESULT##*|}"
if [ "$SUMMARY_STATUS" != "200" ]; then
  echo "FAILED: summary returned status $SUMMARY_STATUS"
  cat "$SUMMARY_BODY"
  exit 1
fi
echo "OK: summary"

echo "2) GET /api/admin/ops/webhooks"
WEBHOOKS_RESULT="$(request_json GET "${BASE_URL}/api/admin/ops/webhooks?provider=${PROVIDER}&status=FAILED&page=1&pageSize=20")"
WEBHOOKS_STATUS="${WEBHOOKS_RESULT%%|*}"
WEBHOOKS_BODY="${WEBHOOKS_RESULT##*|}"
if [ "$WEBHOOKS_STATUS" != "200" ]; then
  echo "FAILED: webhooks list returned status $WEBHOOKS_STATUS"
  cat "$WEBHOOKS_BODY"
  exit 1
fi
echo "OK: webhook list"

FAILED_WEBHOOK_ID="$(node -e '
const fs = require("fs");
const file = process.argv[1];
const json = JSON.parse(fs.readFileSync(file, "utf8"));
const id = Array.isArray(json.items) && json.items.length > 0 ? json.items[0].id : "";
process.stdout.write(id || "");
' "$WEBHOOKS_BODY")"

if [ -z "$FAILED_WEBHOOK_ID" ]; then
  echo "3) No failed webhook found; retry step skipped."
  exit 0
fi

echo "3) POST /api/admin/ops/webhooks/:id/retry"
RETRY_RESULT="$(request_json POST "${BASE_URL}/api/admin/ops/webhooks/${FAILED_WEBHOOK_ID}/retry" '{}')"
RETRY_STATUS="${RETRY_RESULT%%|*}"
RETRY_BODY="${RETRY_RESULT##*|}"
if [ "$RETRY_STATUS" != "200" ]; then
  echo "FAILED: retry returned status $RETRY_STATUS"
  cat "$RETRY_BODY"
  exit 1
fi
echo "OK: retry"
