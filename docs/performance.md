# Performance v1

## Scope
- Mobile WebView first.
- Keep API contracts unchanged.
- Improve p95 latency and reduce DB/transfer cost with low-risk incremental changes.

## Backend improvements

### Query tuning
- `articles` and `magazines` repositories use field-level `select` (no broad includes).
- `listArticles` now runs `count` + initial page query in parallel and only re-queries when requested page exceeds total pages.
- N+1 avoided via Prisma relation selects in single query plans.

### Indexes
- `Article`: `@@index([status, createdAt])`, `@@index([createdAt])`
- `Magazine`: `@@index([status, featured, createdAt])`, `@@index([createdAt])`
- Existing high-value indexes retained (`status+publishedAt`, join-table indexes, webhook/idempotency indexes).

### HTTP cache / ETag
- Public read endpoints now support:
  - `Cache-Control`
  - `ETag`
  - `If-None-Match` -> `304`
- Detailed rules: `docs/caching.md`

## Frontend improvements
- `SmartImage` defaults keep render non-blocking:
  - lazy load
  - async decoding
  - reserved layout area
- Optional resize URL strategy via `src/lib/imageUrl.ts`:
  - off by default (`VITE_IMAGE_RESIZE_MODE=none`)
  - provider-agnostic query transform mode available (`query`)
- Offline cache compatibility preserved:
  - `preferOffline=true` keeps blob-first behavior
  - fallback to network/placeholder if blob unavailable

Detailed image strategy: `docs/images.md`

## Core measurements
- `article_open_to_first_render_ms`
- `magazine_open_to_first_render_ms`

Instrumentation notes:
- `src/lib/perf.ts` measures route-open to first-render.
- If analytics API is unavailable, client fallback logging remains safe and minimal.

## Validation checklist
1. `npm run build`
2. `cd backend && npm run lint`
3. `cd backend && npm run build`
4. Cache + ETag:
   - `curl -i http://127.0.0.1:3001/api/articles`
   - copy `etag`, then:
   - `curl -i -H 'If-None-Match: "<etag>"' http://127.0.0.1:3001/api/articles`
   - expect `304`
5. Mobile behavior:
   - list -> detail -> back flicker reduced
   - offline saved content still renders with blob-first fallback
