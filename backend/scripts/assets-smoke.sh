#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"
ADMIN_TOKEN="${ADMIN_TOKEN:-${ADMIN_API_KEY:-}}"
TEST_IMAGE_PATH="${TEST_IMAGE_PATH:-}"

if [[ -z "$ADMIN_TOKEN" ]]; then
  echo "ADMIN_TOKEN (or ADMIN_API_KEY) is required" >&2
  exit 1
fi

TMP_IMAGE=""
cleanup() {
  if [[ -n "$TMP_IMAGE" && -f "$TMP_IMAGE" ]]; then
    rm -f "$TMP_IMAGE"
  fi
}
trap cleanup EXIT

if [[ -z "$TEST_IMAGE_PATH" ]]; then
  TMP_IMAGE="$(mktemp /tmp/arte-asset-XXXXXX.png)"
  # 1x1 PNG
  if base64 --help 2>/dev/null | grep -q -- "--decode"; then
    printf 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WmV9xQAAAAASUVORK5CYII=' | base64 --decode > "$TMP_IMAGE"
  else
    printf 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WmV9xQAAAAASUVORK5CYII=' | base64 -D > "$TMP_IMAGE"
  fi
  TEST_IMAGE_PATH="$TMP_IMAGE"
fi

if [[ ! -f "$TEST_IMAGE_PATH" ]]; then
  echo "TEST_IMAGE_PATH not found: $TEST_IMAGE_PATH" >&2
  exit 1
fi

echo "[1/3] Upload asset"
UPLOAD_RESPONSE="$({
  curl -sS -X POST "$BASE_URL/api/admin/assets/upload" \
    -H "Authorization: Bearer $ADMIN_TOKEN" \
    -F "file=@$TEST_IMAGE_PATH" \
    -F "alt=smoke test image" \
    -F "caption=smoke caption" \
    -F "credit=smoke credit"
})"

ASSET_ID="$(printf '%s' "$UPLOAD_RESPONSE" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{try{const j=JSON.parse(d);if(!j?.data?.id)process.exit(1);process.stdout.write(j.data.id);}catch{process.exit(1);}})')"
ASSET_URL="$(printf '%s' "$UPLOAD_RESPONSE" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{try{const j=JSON.parse(d);if(!j?.data?.url)process.exit(1);process.stdout.write(j.data.url);}catch{process.exit(1);}})')"

if [[ -z "$ASSET_ID" || -z "$ASSET_URL" ]]; then
  echo "Upload response did not include asset id/url" >&2
  exit 1
fi

echo "[2/3] List assets"
curl -sS "$BASE_URL/api/admin/assets?page=1&pageSize=10" \
  -H "Authorization: Bearer $ADMIN_TOKEN" > /dev/null

echo "[3/3] Soft-delete uploaded asset"
curl -sS -X DELETE "$BASE_URL/api/admin/assets/$ASSET_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" > /dev/null

echo "Smoke test finished: upload/list/delete path is reachable."
