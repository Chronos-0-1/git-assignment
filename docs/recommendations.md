# Recommendations v1

## Related Algorithm (v1)
Endpoint: `GET /api/articles/:slug/related?limit=6`

1. Load source article (published only).
2. Collect source tag ids.
3. Fetch candidate published articles with overlapping tags.
4. Rank by:
   - tag overlap count (desc)
   - published recency (desc) as tie-breaker
5. Fill shortages from latest published articles (excluding source and selected ids).
6. Return `{ items: ArticleCardDTO[] }`.

## Safety/Quality Rules
- Source article must be published; otherwise 404.
- Exclude self article.
- Limit is clamped to `1..12`.
- Use list-card select set only (no detail payload, no N+1).

## Why This v1
- Deterministic and low-risk on Prisma + SQLite/Postgres.
- No external recommendation engine dependency.
- Immediate editorial value with existing metadata (tags).

## v2 Extensions
- Personalized ranking (read history, saved list, subscription state).
- Freshness decay + diversity constraints.
- Embedding/vector similarity for semantic relatedness.
- Dedicated recommendation materialized tables for high-traffic pages.
