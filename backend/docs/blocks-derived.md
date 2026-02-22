# Blocks Derived Index (ArticleFigure + blocksHash)

## Why this exists
- `Article.blocks` remains the source of truth (`Json`) to keep contracts stable.
- Operational features (search/gallery/lint) are built from derived indexes:
  - `Article.searchText`
  - `Article.blocksHash`
  - `Article.derivedUpdatedAt`
  - `ArticleFigure` rows

## Derived build flow
`rebuildArticleDerivedById()` in `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/content/derivedBuilder.ts`

1. Validate blocks against `blockSchema`.
2. Build `blocksHash` (`sha256(JSON.stringify(blocks))`).
3. Build `searchText` from title/dek/tags/authors/blocks text.
4. Extract figures from blocks and sync `ArticleFigure`.
5. Upsert `Asset` by URL (fills missing alt/caption/credit only).
6. Update article derived columns.

## Figure extraction scope
Current contracts support image-like extraction only from:
- `figure` block (`block.type === "figure"`)

Explicitly not extracted:
- `threeEmbed` and other non-image blocks.

## Admin endpoints
- `GET /api/admin/articles/:key/content-lint`
- `POST /api/admin/articles/:key/rebuild-derived`
- `POST /api/admin/search/reindex`

Note:
- `:key` accepts article `id` or `slug` in current implementation.
- `force=true` rebuild is admin-only.

## Public endpoint
- `GET /api/articles/:slug/figures`

Response:
- `{ items: [{ order, url, alt, caption?, credit?, width?, height? }] }`
- Published articles only.

## Content lint policy
Image quality checks:
- `FIGURE_ALT_MISSING` => `WARN`
- `FIGURE_CAPTION_MISSING` => `WARN`
- `FIGURE_CREDIT_MISSING` => `WARN`
- `FIGURE_URL_INVALID` => `ERROR`

## Operational usage
1. Open lint endpoint first to find missing metadata.
2. Fix blocks/assets in admin content flow.
3. Run rebuild endpoint (single article) or search reindex (batch).

