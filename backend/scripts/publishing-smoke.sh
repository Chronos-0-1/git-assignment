#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"
ADMIN_TOKEN="${ADMIN_TOKEN:-${ADMIN_API_KEY:-}}"

if [[ -z "$ADMIN_TOKEN" ]]; then
  echo "ADMIN_TOKEN (or ADMIN_API_KEY) is required" >&2
  exit 1
fi

ARTICLE_SLUG="smoke-article-$(date +%s)"
MAGAZINE_SLUG="smoke-magazine-$(date +%s)"
SCHEDULED_AT="$(node -e 'process.stdout.write(new Date(Date.now() + 5000).toISOString())')"

echo "[1/8] Create draft article"
curl -sS -X POST "$BASE_URL/api/admin/articles" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"slug\":\"$ARTICLE_SLUG\",\"title\":\"Smoke Article\",\"blocks\":[{\"type\":\"paragraph\",\"text\":\"Smoke paragraph\"}]}" \
  > /tmp/arte-publish-create-article.json

echo "[2/8] Schedule article"
curl -sS -X POST "$BASE_URL/api/admin/articles/$ARTICLE_SLUG/schedule" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"scheduledAt\":\"$SCHEDULED_AT\"}" \
  > /tmp/arte-publish-schedule-article.json

sleep 6

echo "[3/8] Run publish tick"
TICK_RESPONSE="$(curl -sS -X POST "$BASE_URL/api/admin/ops/publish-tick" -H "Authorization: Bearer $ADMIN_TOKEN")"
printf '%s' "$TICK_RESPONSE" > /tmp/arte-publish-tick.json

PROCESSED="$(printf '%s' "$TICK_RESPONSE" | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{try{const j=JSON.parse(d);process.stdout.write(String(j?.data?.processed ?? "0"));}catch{process.stdout.write("0");}})')"
if [[ "$PROCESSED" == "0" ]]; then
  echo "Publish tick processed 0 scheduled articles" >&2
  exit 1
fi

echo "[4/8] Verify article visible in public API"
ARTICLE_CODE="$(curl -s -o /tmp/arte-publish-public-article.json -w '%{http_code}' "$BASE_URL/api/articles/$ARTICLE_SLUG")"
if [[ "$ARTICLE_CODE" != "200" ]]; then
  echo "Expected public article 200, got $ARTICLE_CODE" >&2
  exit 1
fi

echo "[5/8] Create draft magazine"
curl -sS -X POST "$BASE_URL/api/admin/magazines" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"slug\":\"$MAGAZINE_SLUG\",\"title\":\"Smoke Magazine\",\"templateKey\":\"default\",\"themeKey\":\"default\"}" \
  > /tmp/arte-publish-create-magazine.json

echo "[6/8] Set magazine curation"
curl -sS -X PUT "$BASE_URL/api/admin/magazines/$MAGAZINE_SLUG/curation" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"featured\":[\"$ARTICLE_SLUG\"],\"sections\":[]}" \
  > /tmp/arte-publish-curation-magazine.json

echo "[7/8] Publish magazine and verify public visibility"
curl -sS -X POST "$BASE_URL/api/admin/magazines/$MAGAZINE_SLUG/publish" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  > /tmp/arte-publish-magazine.json

MAGAZINE_CODE="$(curl -s -o /tmp/arte-publish-public-magazine.json -w '%{http_code}' "$BASE_URL/api/magazines/$MAGAZINE_SLUG")"
if [[ "$MAGAZINE_CODE" != "200" ]]; then
  echo "Expected public magazine 200, got $MAGAZINE_CODE" >&2
  exit 1
fi

echo "[8/8] Archive article and verify public hidden"
curl -sS -X DELETE "$BASE_URL/api/admin/articles/$ARTICLE_SLUG" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  > /tmp/arte-publish-archive-article.json

ARCHIVED_CODE="$(curl -s -o /tmp/arte-publish-public-article-archived.json -w '%{http_code}' "$BASE_URL/api/articles/$ARTICLE_SLUG")"
if [[ "$ARCHIVED_CODE" != "404" ]]; then
  echo "Expected archived article 404, got $ARCHIVED_CODE" >&2
  exit 1
fi

echo "Publishing smoke test completed successfully."
