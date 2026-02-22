#!/usr/bin/env bash

set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3001}"
QA_VERIFY_IAP="${QA_VERIFY_IAP:-0}"
QA_IAP_PLATFORM="${QA_IAP_PLATFORM:-APPLE}"
QA_IAP_STORE_PRODUCT_ID="${QA_IAP_STORE_PRODUCT_ID:-com.yourcompany.arte.premium.monthly}"

TMP_DIR="$(mktemp -d)"
FAIL_COUNT=0

cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

ok() {
  echo "[OK]   $1"
}

warn() {
  echo "[WARN] $1"
}

fail() {
  echo "[FAIL] $1"
  FAIL_COUNT=$((FAIL_COUNT + 1))
}

request_json() {
  local method="$1"
  local path="$2"
  local body="${3:-}"
  local auth_token="${4:-}"
  local output_file="$5"

  local -a args
  args=(-s -X "$method" "${BASE_URL}${path}" -H "accept: application/json")

  if [[ -n "$auth_token" ]]; then
    args+=(-H "authorization: Bearer ${auth_token}")
  fi

  if [[ -n "$body" ]]; then
    args+=(-H "content-type: application/json" --data "$body")
  fi

  local status_code
  if ! status_code="$(curl "${args[@]}" -o "$output_file" -w "%{http_code}")"; then
    printf '%s\n' '{"error":{"code":"NETWORK_ERROR","message":"Request failed"}}' >"$output_file"
    echo "000"
    return 0
  fi

  echo "$status_code"
}

read_json_path() {
  local file="$1"
  local dotted_path="$2"
  node -e '
const fs = require("fs");
const [file, path] = process.argv.slice(1);
const source = fs.readFileSync(file, "utf8");
const json = JSON.parse(source);
const value = path.split(".").reduce((acc, key) => (acc == null ? undefined : acc[key]), json);
if (value === undefined || value === null) process.exit(2);
if (typeof value === "string") process.stdout.write(value);
else process.stdout.write(String(value));
' "$file" "$dotted_path"
}

extract_error_summary() {
  local file="$1"
  node -e '
const fs = require("fs");
const input = fs.readFileSync(process.argv[1], "utf8");
try {
  const json = JSON.parse(input);
  const code = json?.error?.code || "UNKNOWN";
  const message = json?.error?.message || "Unknown error";
  process.stdout.write(`${code}: ${message}`);
} catch {
  process.stdout.write("Non-JSON error response");
}
' "$file"
}

assert_status() {
  local name="$1"
  local expected="$2"
  local actual="$3"
  local file="$4"
  if [[ "$actual" == "$expected" ]]; then
    ok "$name (status $actual)"
  else
    fail "$name (expected $expected, got $actual) - $(extract_error_summary "$file")"
  fi
}

echo "Smoke test start"
echo "Base URL: ${BASE_URL}"
echo ""

# Health
health_file="$TMP_DIR/health.json"
health_code="$(request_json "GET" "/api/health" "" "" "$health_file")"
assert_status "GET /api/health" "200" "$health_code" "$health_file"
if [[ "$health_code" == "200" ]]; then
  if read_json_path "$health_file" "data.ok" >/dev/null 2>&1; then
    ok "health payload format"
  else
    fail "health payload missing data.ok"
  fi
fi

# Articles list
articles_file="$TMP_DIR/articles.json"
articles_code="$(request_json "GET" "/api/articles?page=1&pageSize=1" "" "" "$articles_file")"
assert_status "GET /api/articles?page=1&pageSize=1" "200" "$articles_code" "$articles_file"
if [[ "$articles_code" == "200" ]]; then
  if read_json_path "$articles_file" "pageInfo.page" >/dev/null 2>&1; then
    ok "articles pageInfo format"
  else
    fail "articles payload missing pageInfo"
  fi
fi

# Magazines list
magazines_file="$TMP_DIR/magazines.json"
magazines_code="$(request_json "GET" "/api/magazines" "" "" "$magazines_file")"
assert_status "GET /api/magazines" "200" "$magazines_code" "$magazines_file"
if [[ "$magazines_code" == "200" ]]; then
  if read_json_path "$magazines_file" "items" >/dev/null 2>&1; then
    ok "magazines items format"
  else
    fail "magazines payload missing items"
  fi
fi

auth_token=""
if [[ -n "${QA_EMAIL:-}" && -n "${QA_PASSWORD:-}" ]]; then
  login_body="$(node -e '
const payload = {
  email: (process.env.QA_EMAIL || "").trim(),
  password: process.env.QA_PASSWORD || "",
};
process.stdout.write(JSON.stringify(payload));
')"

  login_file="$TMP_DIR/login.json"
  login_code="$(request_json "POST" "/api/auth/login" "$login_body" "" "$login_file")"
  assert_status "POST /api/auth/login" "200" "$login_code" "$login_file"

  if [[ "$login_code" == "200" ]]; then
    if auth_token="$(read_json_path "$login_file" "data.token" 2>/dev/null || true)"; then
      if [[ -n "$auth_token" ]]; then
        ok "login token acquired (hidden)"
      else
        fail "login token missing"
      fi
    else
      fail "login token parse failed"
    fi
  fi

  if [[ -n "$auth_token" ]]; then
    me_file="$TMP_DIR/me.json"
    me_code="$(request_json "GET" "/api/me" "" "$auth_token" "$me_file")"
    assert_status "GET /api/me" "200" "$me_code" "$me_file"

    entitlements_file="$TMP_DIR/entitlements.json"
    entitlements_code="$(request_json "GET" "/api/me/entitlements" "" "$auth_token" "$entitlements_file")"
    assert_status "GET /api/me/entitlements" "200" "$entitlements_code" "$entitlements_file"
  fi
else
  warn "QA_EMAIL/QA_PASSWORD not provided, auth smoke steps skipped."
fi

if [[ "$QA_VERIFY_IAP" == "1" ]]; then
  if [[ -z "$auth_token" ]]; then
    warn "QA_VERIFY_IAP=1 but no auth token available, IAP verify skipped."
  else
    verify_file="$TMP_DIR/verify.json"

    if [[ "$QA_IAP_PLATFORM" == "GOOGLE" ]]; then
      verify_body="$(node -e '
const random = Math.random().toString(36).slice(2, 10);
const payload = {
  platform: "GOOGLE",
  storeProductId: process.env.QA_IAP_STORE_PRODUCT_ID,
  purchaseToken: `qa_purchase_${Date.now()}_${random}`,
};
process.stdout.write(JSON.stringify(payload));
')"
    else
      verify_body="$(node -e '
const random = Math.random().toString(36).slice(2, 10);
const payload = {
  platform: "APPLE",
  storeProductId: process.env.QA_IAP_STORE_PRODUCT_ID,
  transactionId: `qa_tx_${Date.now()}_${random}`,
};
process.stdout.write(JSON.stringify(payload));
')"
    fi

    verify_code="$(request_json "POST" "/api/iap/verify" "$verify_body" "$auth_token" "$verify_file")"
    if [[ "$verify_code" == "200" ]]; then
      ok "POST /api/iap/verify"
    else
      fail "POST /api/iap/verify (status $verify_code) - $(extract_error_summary "$verify_file")"
    fi

    sync_file="$TMP_DIR/entitlements_sync.json"
    sync_code="$(request_json "GET" "/api/me/entitlements?sync=1" "" "$auth_token" "$sync_file")"
    assert_status "GET /api/me/entitlements?sync=1" "200" "$sync_code" "$sync_file"
  fi
fi

echo ""
if [[ "$FAIL_COUNT" -gt 0 ]]; then
  echo "Smoke test finished with ${FAIL_COUNT} failure(s)."
  exit 1
fi

echo "Smoke test finished successfully."
