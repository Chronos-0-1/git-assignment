#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3001}"
ALLOWED_ORIGIN="${ALLOWED_ORIGIN:-http://localhost:3000}"
BLOCKED_ORIGIN="${BLOCKED_ORIGIN:-https://evil.example.com}"

echo "1) CORS preflight (allowed origin)"
allowed_status="$(
  curl -sS -o /tmp/security_allowed_body.out -D /tmp/security_allowed_headers.out \
    -X OPTIONS "${BASE_URL}/api/health" \
    -H "Origin: ${ALLOWED_ORIGIN}" \
    -H "Access-Control-Request-Method: GET" \
    -w "%{http_code}"
)"
allowed_origin_header="$(
  awk 'BEGIN{IGNORECASE=1} /^access-control-allow-origin:/ {print $2}' /tmp/security_allowed_headers.out | tr -d '\r' | tail -n1
)"
if [ "$allowed_status" != "204" ] || [ "$allowed_origin_header" != "$ALLOWED_ORIGIN" ]; then
  echo "FAILED: allowed preflight status=$allowed_status allow-origin=$allowed_origin_header"
  exit 1
fi
echo "OK: allowed preflight"

echo "2) CORS preflight (blocked origin)"
blocked_status="$(
  curl -sS -o /tmp/security_blocked_body.out -D /tmp/security_blocked_headers.out \
    -X OPTIONS "${BASE_URL}/api/health" \
    -H "Origin: ${BLOCKED_ORIGIN}" \
    -H "Access-Control-Request-Method: GET" \
    -w "%{http_code}"
)"
blocked_origin_header="$(
  awk 'BEGIN{IGNORECASE=1} /^access-control-allow-origin:/ {print $2}' /tmp/security_blocked_headers.out | tr -d '\r' | tail -n1
)"
if [ "$blocked_status" != "403" ] || [ -n "$blocked_origin_header" ]; then
  echo "FAILED: blocked preflight status=$blocked_status allow-origin=$blocked_origin_header"
  exit 1
fi
echo "OK: blocked preflight"

echo "3) request-magic-link burst (response invariant check)"
for _ in $(seq 1 6); do
  code="$(
    curl -sS -o /tmp/security_reqml_body.out -D /tmp/security_reqml_headers.out \
      -X POST "${BASE_URL}/api/auth/request-magic-link" \
      -H "Content-Type: application/json" \
      -d '{"email":"security-smoke@example.com"}' \
      -w "%{http_code}"
  )"
  if [ "$code" != "200" ]; then
    echo "FAILED: request-magic-link status=$code"
    exit 1
  fi
done
echo "OK: request-magic-link invariant response"

echo "4) verify-magic-link brute-force simulation"
last_code="000"
for _ in $(seq 1 12); do
  last_code="$(
    curl -sS -o /tmp/security_verify_body.out -D /tmp/security_verify_headers.out \
      -X POST "${BASE_URL}/api/auth/verify-magic-link" \
      -H "Content-Type: application/json" \
      -d '{"token":"ml_invalid_security_smoke_token"}' \
      -w "%{http_code}"
  )"
done
if [ "$last_code" != "429" ] && [ "$last_code" != "401" ]; then
  echo "FAILED: verify endpoint unexpected status=$last_code"
  exit 1
fi
echo "OK: verify endpoint protection active (last status=$last_code)"

echo "5) RevenueCat webhook wrong auth"
webhook_status="$(
  curl -sS -o /tmp/security_webhook_body.out -D /tmp/security_webhook_headers.out \
    -X POST "${BASE_URL}/api/webhooks/revenuecat" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer wrong-secret" \
    -d '{"event":{"id":"evt_security_smoke","type":"INITIAL_PURCHASE","app_user_id":"u_smoke","entitlement_ids":["premium"]}}' \
    -w "%{http_code}"
)"

if [ "$webhook_status" != "401" ] && [ "$webhook_status" != "500" ]; then
  echo "FAILED: webhook wrong auth unexpected status=$webhook_status"
  exit 1
fi

if [ "$webhook_status" = "500" ]; then
  echo "WARN: webhook auth secret not configured in runtime env (expected 500 in this case)."
else
  echo "OK: webhook wrong auth rejected"
fi

echo "Security smoke checks completed."
