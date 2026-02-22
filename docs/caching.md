# Caching Policy v1

## Goal
- Improve read latency and reduce backend/database cost without changing API contracts.

## Public read APIs

| Endpoint | Cache-Control | ETag | Conditional 304 |
|---|---|---|---|
| `GET /api/articles` | `public, max-age=60, stale-while-revalidate=300` | yes | yes |
| `GET /api/articles/:slug` (public article) | `public, max-age=300, stale-while-revalidate=600` | yes | yes |
| `GET /api/magazines` | `public, max-age=300, stale-while-revalidate=600` | yes | yes |
| `GET /api/magazines/:slug` | `public, max-age=300, stale-while-revalidate=600` | yes | yes |

Notes:
- Premium article responses remain `no-store`.
- Response body contract is unchanged. Cache behavior is header-only.

## No-store endpoints
- `GET/POST /api/auth/*`
- `/api/admin/*`
- `/api/webhooks/*`
- `/api/ops/*`, `/api/cron/*`
- user-personalized endpoints (e.g. `me`, entitlements, sessions)

## ETag behavior
- ETag is generated from stable server-side payload summaries (no PII/secrets).
- If client sends `If-None-Match` that matches ETag, server returns `304 Not Modified`.
- `304` responses still include cache headers and tracing/request headers.

## Verification
1. `curl -i http://127.0.0.1:3001/api/articles`
2. Copy `etag` response header.
3. `curl -i -H 'If-None-Match: "<etag>"' http://127.0.0.1:3001/api/articles`
4. Expect `304`.
