#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ -f ".env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source ".env"
  set +a
fi

BASE_URL="${1:-http://127.0.0.1:3001}"
WEBHOOK_SECRET="${REVENUECAT_WEBHOOK_AUTH:-revenuecat-local-test-secret}"
if [[ "$WEBHOOK_SECRET" == Bearer\ * ]]; then
  AUTH_HEADER_VALUE="$WEBHOOK_SECRET"
else
  AUTH_HEADER_VALUE="Bearer ${WEBHOOK_SECRET}"
fi

EVENT_ID="rc_evt_$(date +%s)"
NOW_MS="$(($(date +%s) * 1000))"
EXP_MS="$((NOW_MS + 86400000))"

PAYLOAD="$(cat <<JSON
{
  "api_version": "1.0",
  "event": {
    "id": "${EVENT_ID}",
    "type": "INITIAL_PURCHASE",
    "app_user_id": "test_user_123",
    "original_app_user_id": "test_user_123",
    "aliases": ["test_user_123", "alias_test_user"],
    "entitlement_ids": ["premium"],
    "product_id": "com.yourcompany.arte.premium.monthly",
    "store": "APP_STORE",
    "environment": "SANDBOX",
    "event_timestamp_ms": ${NOW_MS},
    "expiration_at_ms": ${EXP_MS}
  }
}
JSON
)"

status_code() {
  local url="$1"
  shift
  curl -sS -o /dev/null -w "%{http_code}" "$url" "$@"
}

assert_status() {
  local expected="$1"
  local actual="$2"
  local label="$3"

  if [[ "$actual" == "$expected" ]]; then
    echo "[PASS] ${label}: ${actual}"
    return
  fi

  echo "[FAIL] ${label}: expected ${expected}, got ${actual}"
  exit 1
}

FIRST_CODE="$(status_code "${BASE_URL}/api/webhooks/revenuecat" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: ${AUTH_HEADER_VALUE}" \
  --data-raw "$PAYLOAD")"
assert_status "200" "$FIRST_CODE" "RevenueCat webhook first delivery"

SECOND_CODE="$(status_code "${BASE_URL}/api/webhooks/revenuecat" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: ${AUTH_HEADER_VALUE}" \
  --data-raw "$PAYLOAD")"
assert_status "200" "$SECOND_CODE" "RevenueCat webhook duplicate delivery"

UNAUTHORIZED_CODE="$(status_code "${BASE_URL}/api/webhooks/revenuecat" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer wrong-token" \
  --data-raw "$PAYLOAD")"
assert_status "401" "$UNAUTHORIZED_CODE" "RevenueCat webhook wrong auth"

ADMIN_LIST_NOAUTH_CODE="$(status_code "${BASE_URL}/api/admin/entitlements?page=1&pageSize=1")"
assert_status "401" "$ADMIN_LIST_NOAUTH_CODE" "Admin entitlements missing auth"

ADMIN_LIST_INVALID_CODE="$(status_code "${BASE_URL}/api/admin/entitlements?page=1&pageSize=1" \
  -H "Authorization: Bearer invalid-token")"
assert_status "401" "$ADMIN_LIST_INVALID_CODE" "Admin entitlements invalid token"

if [[ -n "${ADMIN_API_KEY:-}" ]]; then
  ADMIN_ENTITLEMENTS_CODE="$(status_code "${BASE_URL}/api/admin/entitlements?page=1&pageSize=1" \
    -H "Authorization: Bearer ${ADMIN_API_KEY}")"
  assert_status "200" "$ADMIN_ENTITLEMENTS_CODE" "Admin entitlements list"
fi

if [[ -n "${EDITOR_API_KEY:-}" ]]; then
  EDITOR_ENTITLEMENTS_CODE="$(status_code "${BASE_URL}/api/admin/entitlements?page=1&pageSize=1" \
    -H "Authorization: Bearer ${EDITOR_API_KEY}")"
  assert_status "200" "$EDITOR_ENTITLEMENTS_CODE" "Editor entitlements list"

  EDITOR_ADMIN_ONLY_CODE="$(status_code "${BASE_URL}/api/admin/system" \
    -H "Authorization: Bearer ${EDITOR_API_KEY}")"
  assert_status "403" "$EDITOR_ADMIN_ONLY_CODE" "Editor denied on admin-only endpoint"
fi

echo "RevenueCat webhook checks passed."
