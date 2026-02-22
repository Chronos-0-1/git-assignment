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
FAILURES=0

status_code() {
  local url="$1"
  shift
  curl -sS -o /dev/null -w "%{http_code}" "$url" "$@"
}

assert_status() {
  local expected="$1"
  local actual="$2"
  local label="$3"

  if [[ "$expected" == "$actual" ]]; then
    echo "[PASS] ${label}: ${actual}"
    return
  fi

  echo "[FAIL] ${label}: expected ${expected}, got ${actual}"
  FAILURES=$((FAILURES + 1))
}

assert_status "401" "$(status_code "${BASE_URL}/api/admin/system")" "No header on admin-only route"

assert_status \
  "401" \
  "$(status_code "${BASE_URL}/api/admin/system" -H "Authorization: Bearer invalid-token")" \
  "Invalid token on admin-only route"

if [[ -n "${EDITOR_API_KEY:-}" ]]; then
  assert_status \
    "403" \
    "$(status_code "${BASE_URL}/api/admin/system" -H "Authorization: Bearer ${EDITOR_API_KEY}")" \
    "Editor token on admin-only route"
else
  echo "[SKIP] EDITOR_API_KEY is not set. Skipping 403 check."
fi

if [[ -n "${ADMIN_API_KEY:-}" ]]; then
  assert_status \
    "200" \
    "$(status_code "${BASE_URL}/api/admin/system" -H "Authorization: Bearer ${ADMIN_API_KEY}")" \
    "Admin token on admin-only route"
fi

if [[ -n "${EDITOR_API_KEY:-}" ]]; then
  assert_status \
    "200" \
    "$(status_code "${BASE_URL}/api/admin/content" -H "Authorization: Bearer ${EDITOR_API_KEY}")" \
    "Editor token on editor/admin route"
fi

if [[ "$FAILURES" -gt 0 ]]; then
  exit 1
fi

echo "RBAC checks passed."
