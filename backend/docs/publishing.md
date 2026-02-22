# Publishing Workflow (Admin)

This document describes the backend publishing workflow for admin/editor content operations.

## Article Status Machine

- `draft` -> `scheduled`
- `draft` -> `published`
- `draft` -> `archived`
- `scheduled` -> `published` (manual or tick)
- `scheduled` -> `draft` (unpublish)
- `scheduled` -> `archived`
- `published` -> `draft` (unpublish, admin only)
- `published` -> `archived`

Blocked transitions:

- `archived` -> `scheduled`
- `archived` -> `published`
- `archived` -> `draft`

## Magazine Status Machine

- `draft` -> `published`
- `draft` -> `archived`
- `published` -> `draft` (admin only)
- `published` -> `archived`

Blocked transition:

- `archived` -> `published`

## Admin APIs

### Articles

- `GET /api/admin/articles`
- `POST /api/admin/articles`
- `GET /api/admin/articles/:key`
- `PATCH /api/admin/articles/:key`
- `DELETE /api/admin/articles/:key` (soft archive)
- `POST /api/admin/articles/:key/publish`
- `POST /api/admin/articles/:key/schedule`
- `POST /api/admin/articles/:key/unpublish` (admin)
- `POST /api/admin/articles/:key/archive`

`:key` accepts article `id` or `slug`.

### Magazines

- `GET /api/admin/magazines`
- `POST /api/admin/magazines`
- `GET /api/admin/magazines/:key`
- `PATCH /api/admin/magazines/:key`
- `DELETE /api/admin/magazines/:key` (soft archive)
- `PUT /api/admin/magazines/:key/curation`
- `POST /api/admin/magazines/:key/publish`
- `POST /api/admin/magazines/:key/unpublish` (admin)

`:key` accepts magazine `id` or `slug`.

## Validation Rules

- Article `blocks` are validated with contracts `blockSchema[]` before persistence.
- Magazine curation `sections` are validated with contracts `magazineSectionSchema[]` before persistence.
- Public DTO compatibility is enforced through contracts parsing during admin mapping.

## Public Exposure Policy

- Public article APIs expose `status=published` content only.
  - `GET /api/articles`
  - `GET /api/articles/:slug`
- Public magazine APIs expose `status=published` content only.
  - `GET /api/magazines`
  - `GET /api/magazines/:slug`
- Premium paywall remains tag-based (`premium` slug) on published article detail.

## Scheduled Publish Tick

- Endpoint: `POST /api/admin/ops/publish-tick`
- Role: `admin` only
- Behavior:
  - Finds `scheduled` articles with `scheduledAt <= now`
  - Publishes up to 50 per call
  - Returns `{ data: { processed, now } }`

### How to trigger periodically

Use any scheduler to call the tick endpoint every 5-10 minutes:

- GitHub Actions `schedule`
- Cloud scheduler (GCP/AWS)
- Hosting cron (Render/Vercel/other)

Always send admin authorization header and never log secret headers.
