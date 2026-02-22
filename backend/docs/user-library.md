# User Library API

Authenticated user library endpoints for bookmarks, reading history, and progress.

## Authentication

All endpoints below require a valid session bearer token (`Authorization: Bearer sess_...`).

- unauthenticated requests return `401` in Issue02 error format
- responses follow existing Issue02 conventions (`{ data }`, `{ items, pageInfo }`, `{ error }`)

## Endpoints

### GET `/api/me/bookmarks`

Query:

- `page` (default `1`)
- `pageSize` (default `20`, max `50`)

Response item shape:

- `article`: `ArticleCardDTO` (contracts-validated)
- `bookmarkedAt`: ISO datetime

### POST `/api/me/bookmarks`

Body:

- `slug: string`

Behavior:

- only `published` articles can be bookmarked
- idempotent upsert by `(userId, articleId)`

Response:

- `{ data: { ok: true } }`

### DELETE `/api/me/bookmarks/:slug`

Behavior:

- idempotent remove
- if slug does not exist, still returns success

Response:

- `{ data: { ok: true } }`

### GET `/api/me/reading`

Query:

- `page` (default `1`)
- `pageSize` (default `20`, max `50`)

Response item shape:

- `article`: `ArticleCardDTO` (contracts-validated)
- `progress`: number clamped to `0..1`
- `lastReadAt`: ISO datetime

### POST `/api/me/reading`

Body:

- `slug: string`
- `progress: number` (finite)
- `meta?: object` (optional)

Rules:

- only `published` articles can store progress
- progress is clamped to `0..1`
- `meta` serialized payload is limited to `4KB`
- `meta` must not contain sensitive or identifying data (no tokens, secrets, precise device/location data)

Response:

- `{ data: { ok: true } }`

### GET `/api/me/continue`

Query:

- `limit` (default `6`, max `20`)

Returns items with `0 < progress < 1` ordered by latest read time.

## Account deletion behavior

When account deletion executes, user-library data is removed:

- `Bookmark` rows for the user are deleted
- `ReadingProgress` rows for the user are deleted

This is handled inside account deletion service execution transaction.

## Smoke test

Use:

- `bash scripts/user-library-smoke.sh`

Requires:

- backend running on `http://127.0.0.1:3001` (or pass custom base URL)
- `ADMIN_API_KEY` for dev magic-link token issuance in local test flow
