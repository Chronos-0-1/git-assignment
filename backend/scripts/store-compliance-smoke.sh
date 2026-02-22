#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"
TEST_EMAIL="${TEST_EMAIL:-store-compliance@example.com}"

check_public_page() {
  local path="$1"
  local headCode
  headCode="$(curl -s -o /dev/null -w "%{http_code}" -I "$BASE_URL$path" || true)"

  if [[ "$headCode" == "200" ]]; then
    echo "[OK] HEAD $path -> 200"
    return
  fi

  local getCode
  getCode="$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL$path" || true)"
  if [[ "$getCode" == "200" ]]; then
    echo "[OK] GET $path -> 200 (HEAD=$headCode)"
    return
  fi

  echo "[FAIL] $path not reachable (HEAD=$headCode, GET=$getCode)"
  exit 1
}

check_public_page "/privacy"
check_public_page "/terms"
check_public_page "/account-delete"

RESPONSE="$(curl -sS -X POST "$BASE_URL/api/public/account-deletion-request" \
  -H 'content-type: application/json' \
  --data "{\"email\":\"$TEST_EMAIL\",\"via\":\"WEB\"}")"

OK_FLAG="$(printf '%s' "$RESPONSE" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{try{const j=JSON.parse(d);process.stdout.write(j?.data?.ok===true?"1":"0")}catch{process.stdout.write("0")}})')"
if [[ "$OK_FLAG" != "1" ]]; then
  echo "[FAIL] account deletion request API did not return { data: { ok: true } }"
  exit 1
fi

echo "[OK] POST /api/public/account-deletion-request -> ok:true"
echo "[DONE] store compliance smoke checks passed"
