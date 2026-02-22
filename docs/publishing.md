# Publishing v1

## Status transitions

- `draft -> scheduled`: set `scheduledAt` via admin schedule API.
- `scheduled -> published`: cron runner publishes due articles.
- `scheduled -> draft`: set `scheduledAt: null` via schedule API.
- `draft -> published`: publish-now endpoint (if operator uses manual publish).
- `published -> draft`: unpublish flow (admin/editor policy in existing endpoint).
- `* -> archived`: archive flow.

## Scheduled publish API

- `PUT /api/admin/articles/:slug/schedule` (`admin/editor`)
  - body: `{ "scheduledAt": "ISO_STRING" | null }`
  - `scheduledAt !== null` => status becomes `scheduled`
  - `scheduledAt === null` => status becomes `draft`

## Cron runner

- Endpoint: `POST /api/internal/cron/publish-due`
- Header: `X-Cron-Secret: <CRON_SECRET>`
- Response: `{ data: { ok: true, processed: number } }`

The runner is idempotent:

- selects `status=scheduled` and `scheduledAt <= now`
- sets `status=published`, `publishedAt=now`, `scheduledAt=null`
- repeated calls safely skip already-published rows

## Scheduler setup options

You can call the cron endpoint every 5-10 minutes from any external scheduler.

1. Vercel Cron
2. GitHub Actions scheduled workflow (`curl` with `X-Cron-Secret`)
3. Cloud Scheduler / Render cron / any managed scheduler

## Timezone policy

- Database stores `scheduledAt` in UTC.
- Admin UI uses local timezone input/display and converts to ISO UTC for API writes.
- Cron compares against server `now` in UTC.
