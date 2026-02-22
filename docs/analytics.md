# Analytics v1 (Privacy-first)

Product analytics is collected with first-party APIs only.
No third-party analytics SDK is required for ingestion.

## 1) Event Ingestion

- Endpoint: `POST /api/telemetry/event`
- Response: always `{ data: { ok: true } }` for accepted/ignored events
- Validation failure only: `{ error: { code, message } }` with 400

Request shape:

```json
{
  "name": "article_open",
  "properties": {
    "slug": "asteroid-city-layered-worlds"
  },
  "context": {
    "platform": "ios",
    "appVersion": "0.1.0",
    "locale": "ko-KR",
    "timezone": "Asia/Seoul"
  }
}
```

Rules:
- Auth optional.
- Logged-in users are stored as `subjectType=user` with hashed subject id.
- Guests use `X-Client-Id` only for hashing (`subjectType=client`), raw id is not stored.
- Unknown event names are ignored safely (`ok:true`, no write).
- Event/context payload is allowlist-only and size-limited.

## 2) Allowlist (v1)

Allowed event names:

- `app_open`
- `screen_view`
- `article_open`
- `paywall_view`
- `purchase_start`
- `purchase_success`
- `purchase_fail`
- `restore_start`
- `restore_success`
- `restore_fail`
- `support_ticket_created`

Legacy names kept for compatibility:

- `article_view`
- `magazine_view`
- `article_read_25`
- `article_read_50`
- `article_read_90`
- `article_open_to_first_render_ms`
- `magazine_open_to_first_render_ms`
- `purchase_paywall_view`
- `paywall_purchase_click`
- `paywall_purchase_success`
- `paywall_restore_success`
- `login_success`
- `signup_success`

Context allowlist keys:

- `platform`
- `osVersion`
- `appVersion`
- `locale`
- `timezone`

## 3) Admin Viewer

- `GET /api/admin/analytics/events` (admin/editor)
  - filters: `name`, `from`, `to`, `page`, `pageSize`
  - response: `{ items, pageInfo }`
- `GET /api/admin/analytics/summary` (admin/editor)
  - response: `{ data: { total, byName, byDay } }`
- Existing overview endpoint remains:
  - `GET /api/admin/analytics/overview`

## 4) Retention

- Cron endpoint: `POST /api/internal/cron/analytics-retention`
- Auth: `X-Cron-Secret`
- Deletes events older than `ANALYTICS_RETENTION_DAYS` (default 30)
- Response: `{ data: { ok: true, deleted } }`

## 5) Kill Switch / Opt-out

- `KILL_ANALYTICS=1`:
  - ingestion API returns `ok:true` without DB write
  - admin analytics read APIs still available
- User opt-out (`/api/me/preferences.analyticsOptOut=true`):
  - server skips writes for authenticated users
- Front local opt-out (`arte.analytics.optOut=1`):
  - `track()` becomes no-op

## 6) Never Store / Never Log

Do not store or log:

- `Authorization`, `Cookie`, tokens, secrets
- receipt/base64/signature raw values
- email/phone/name (PII) in analytics payload
- raw `X-Client-Id`, raw IP

## 7) Local Smoke Check

1. `cd backend && npm run dev`
2. Send event:
   - `curl -X POST http://localhost:3001/api/telemetry/event -H "content-type: application/json" -H "X-Client-Id: test-client-1" -d '{"name":"article_open","properties":{"slug":"asteroid-city-layered-worlds","extra":"DROP_ME"},"context":{"platform":"ios","token":"DROP_ME"}}'`
3. Verify in Prisma Studio that unknown/sensitive keys are dropped.
4. Run retention cron with and without cron secret.

## 8) App Store Privacy Note

When publishing, classify this as analytics collection and declare:
- purpose: product analytics / app functionality improvement
- data minimization: hashed subject id, no direct identifiers
- retention: bounded (`ANALYTICS_RETENTION_DAYS`)
- opt-out path: in-app analytics toggle
