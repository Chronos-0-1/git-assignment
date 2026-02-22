# Search v1

## Scope
- v1 search runs on the existing `GET /api/articles` endpoint.
- Response contract is unchanged: `{ items, pageInfo }`.
- Existing article list callers remain compatible.

## Query parameters (`GET /api/articles`)
- `q` (optional, `1..80`)
- `tag` (optional, single)
- `tags` (optional, comma-separated)
- `author` (optional, single)
- `authors` (optional, comma-separated)
- `magazine` (optional, magazine slug)
- `sort` (`latest|oldest|new|newest|old|title_asc|title_desc`)
- `page` (default `1`)
- `pageSize` (default `20`, max `100`)

## Search/filter behavior
- Public list only: `status = PUBLISHED`.
- `q` matches metadata only:
  - `title contains q`
  - `dek contains q`
- `tags`/`authors` are slug-or-name style filters.
- list query remains paginated and uses the same `ArticleCardDTO` mapping/parsing.

## Examples
```bash
curl "http://localhost:3001/api/articles?q=asteroid&page=1&pageSize=10"
curl "http://localhost:3001/api/articles?tags=cinema,photography&sort=latest&page=1&pageSize=10"
curl "http://localhost:3001/api/articles?authors=wes-anderson&magazine=arte-cinema-issue-01&page=1&pageSize=10"
```

## Frontend behavior
- Route: `/search`
- Debounce: `250ms`
- Minimum query length: 2 characters before online fetch
- Offline: falls back to saved-articles local search only
- UI states: loading skeleton, empty, and error messages

## Limitations in v1
- No body full-text ranking (blocks/searchText not used in list search).
- No typo tolerance or language morphology handling.
- Relevance scoring is simple; ordering is mostly sort/date-based.

## v2 options
- Postgres full-text search (`tsvector`) with weighted ranking.
- External search engine (Typesense/Meilisearch) with typo tolerance and better relevance.
