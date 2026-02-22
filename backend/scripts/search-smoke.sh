#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:3001}"

echo "[1/6] Fetch article list"
LIST_CODE="$(curl -s -o /tmp/arte-search-list.json -w '%{http_code}' "$BASE_URL/api/articles?page=1&pageSize=5")"
if [[ "$LIST_CODE" != "200" ]]; then
  echo "Expected 200 from /api/articles, got $LIST_CODE" >&2
  exit 1
fi

ARTICLE_SLUG="$(node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("/tmp/arte-search-list.json","utf8"));process.stdout.write(j?.items?.[0]?.slug||"")')"
ARTICLE_TITLE="$(node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("/tmp/arte-search-list.json","utf8"));process.stdout.write(j?.items?.[0]?.title||"")')"
TAG_VALUE="$(node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("/tmp/arte-search-list.json","utf8"));process.stdout.write(j?.items?.[0]?.tags?.[0]||"")')"
MAGAZINE_VALUE="$(node -e 'const fs=require("fs");const j=JSON.parse(fs.readFileSync("/tmp/arte-search-list.json","utf8"));process.stdout.write(j?.items?.[0]?.magazineSlug||"")')"

if [[ -z "$ARTICLE_SLUG" ]]; then
  echo "No article found for search smoke test" >&2
  exit 1
fi

QUERY_VALUE="$(node -e 'const t=process.argv[1]||"";const q=t.trim().split(/\s+/)[0]||"";process.stdout.write(q);' "$ARTICLE_TITLE")"
if [[ -z "$QUERY_VALUE" ]]; then
  QUERY_VALUE="article"
fi
QUERY_ENCODED="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]||""))' "$QUERY_VALUE")"
TAG_ENCODED="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]||""))' "$TAG_VALUE")"
MAGAZINE_ENCODED="$(node -e 'process.stdout.write(encodeURIComponent(process.argv[1]||""))' "$MAGAZINE_VALUE")"

echo "[2/6] Query by q"
Q_CODE="$(curl -s -o /tmp/arte-search-q.json -w '%{http_code}' "$BASE_URL/api/articles?q=$QUERY_ENCODED")"
if [[ "$Q_CODE" != "200" ]]; then
  echo "Expected 200 from q search, got $Q_CODE" >&2
  exit 1
fi

echo "[3/6] Query by sort=new"
SORT_NEW_CODE="$(curl -s -o /tmp/arte-search-sort-new.json -w '%{http_code}' "$BASE_URL/api/articles?sort=new&page=1&pageSize=5")"
if [[ "$SORT_NEW_CODE" != "200" ]]; then
  echo "Expected 200 from sort=new, got $SORT_NEW_CODE" >&2
  exit 1
fi

echo "[4/6] Query by sort=old"
SORT_OLD_CODE="$(curl -s -o /tmp/arte-search-sort-old.json -w '%{http_code}' "$BASE_URL/api/articles?sort=old&page=1&pageSize=5")"
if [[ "$SORT_OLD_CODE" != "200" ]]; then
  echo "Expected 200 from sort=old, got $SORT_OLD_CODE" >&2
  exit 1
fi

if [[ -n "$TAG_VALUE" ]]; then
  echo "[5/6] Query by tag"
  TAG_CODE="$(curl -s -o /tmp/arte-search-tag.json -w '%{http_code}' "$BASE_URL/api/articles?tag=$TAG_ENCODED")"
  if [[ "$TAG_CODE" != "200" ]]; then
    echo "Expected 200 from tag filter, got $TAG_CODE" >&2
    exit 1
  fi
fi

if [[ -n "$MAGAZINE_VALUE" ]]; then
  echo "[extra] Query by magazine"
  MAG_CODE="$(curl -s -o /tmp/arte-search-magazine.json -w '%{http_code}' "$BASE_URL/api/articles?magazine=$MAGAZINE_ENCODED")"
  if [[ "$MAG_CODE" != "200" ]]; then
    echo "Expected 200 from magazine filter, got $MAG_CODE" >&2
    exit 1
  fi
fi

echo "[6/6] Query related"
RELATED_CODE="$(curl -s -o /tmp/arte-search-related.json -w '%{http_code}' "$BASE_URL/api/articles/$ARTICLE_SLUG/related?limit=6")"
if [[ "$RELATED_CODE" != "200" ]]; then
  echo "Expected 200 from related endpoint, got $RELATED_CODE" >&2
  exit 1
fi

echo "Search smoke test completed successfully."
