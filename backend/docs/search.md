# Search and Discovery

This backend provides search and discovery through public article endpoints while keeping public contracts unchanged.

## Public Search Endpoint

- `GET /api/articles`

Supported query parameters:

- `q`: keyword search over `title`, `dek`, and internal `searchText`
- `tag`: tag slug filter
- `author`: author slug or author id filter
- `magazine`: magazine slug filter
- `sort`: `new` | `old` (also supports `newest`/`oldest` and title sort aliases)
- `page`: page number (>= 1)
- `pageSize`: page size (1..100)

Response shape is unchanged:

- `{ items, pageInfo }`

Public exposure policy remains unchanged:

- only `status=published` articles are returned for public requests.

## Related Articles Endpoint

- `GET /api/articles/:slug/related?limit=6`

Behavior:

- finds related published articles by overlapping tags
- excludes the same article slug
- ordered by `publishedAt DESC`
- `limit` default is 6, max is 12
- response shape: `{ items }` (ArticleCard DTO list)

If source article is missing, returns Issue02 `NOT_FOUND`.
If source article is unpublished, public callers get `NOT_FOUND`; admin/editor bearer callers can still access related results.

## Internal Search Index (`searchText`)

Because `Article.blocks` is JSON, the backend uses an internal denormalized text field:

- `Article.searchText`

Generation flow:

- Admin article create/update/publish/schedule/archive flows trigger search refresh.
- Seed flow rebuilds derived data and updates `searchText`.
- Optional backfill script:
  - `npm run db:backfill:search`

Text extraction strategy:

- recursively gathers meaningful string fields from validated `BlockDTO[]`
- strips HTML tags
- normalizes whitespace
- ignores noisy URL/src-like keys
- truncates to safe maximum length

## Notes on SQLite Search

MVP search uses Prisma `contains` (SQLite LIKE behavior). This is simple and stable for local/dev.

Future upgrade option:

- SQLite FTS5 (or Postgres full-text search in production)
- benefits: ranking, tokenization, faster large corpus search
- tradeoff: additional migration and index maintenance complexity
