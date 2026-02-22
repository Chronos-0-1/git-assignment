# Admin Articles API

All endpoints require `Authorization: Bearer <token>` and use Issue02 response format:

- success: `{ data: ... }`
- failure: `{ error: { code, message } }`

## RBAC

- allowed roles: `admin`, `editor`
- no token / invalid token: `401 UNAUTHORIZED`
- valid token but disallowed role: `403 FORBIDDEN`

## Endpoints

1. `POST /api/admin/articles`
   - body: `{ title, slug?, dek?, coverAssetId?, blocks?, tags?, authors? }`
   - default status: `draft`
2. `PATCH /api/admin/articles/:id`
   - partial update: `title`, `slug`, `dek`, `coverAssetId`, `blocks`, `tags`, `authors`
3. `POST /api/admin/articles/:id/publish`
   - transition to `published`, `publishedAt=now`
4. `POST /api/admin/articles/:id/schedule`
   - body: `{ scheduledAt: ISO string }`
   - transition to `scheduled`
5. `POST /api/admin/articles/:id/archive`
   - transition to `archived`

## State Transition Rules

- publish:
  - allowed: `draft -> published`, `scheduled -> published`
  - denied: `archived -> published`, `published -> published`
- schedule:
  - allowed: `draft -> scheduled`, `scheduled -> scheduled` (reschedule)
  - denied: `published -> scheduled`, `archived -> scheduled`
- archive:
  - allowed: `draft|scheduled|published -> archived`
  - denied: `archived -> archived`

Invalid transitions return `400 BAD_REQUEST`.

## Conflict Rule

- slug unique collision returns `409 CONFLICT`.

