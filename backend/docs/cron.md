# Cron Jobs (Cleanup + Reconcile)

## Overview

The backend exposes small, idempotent cron jobs for operational cleanup and entitlement reconciliation.

Key goals:

- keep cleanup jobs safe for serverless runtime limits
- dedupe repeated scheduler calls
- keep cron triggers protected with `CRON_SECRET`
- avoid sensitive data in logs, responses, and cron stats

## Available jobs

- `cleanup_rate_limits`
  - deletes old `RateLimitBucket` rows
  - retention: `CRON_RATELIMIT_RETENTION_DAYS` (default `7`)
- `cleanup_audit_logs`
  - deletes old `AuditLog` rows
  - retention: `CRON_AUDITLOG_RETENTION_DAYS` (default `90`)
- `cleanup_webhook_events`
  - deletes old processed `WebhookEvent` rows
  - retention: `CRON_WEBHOOK_RETENTION_DAYS` (default `30`)
- `reconcile_entitlements_batch`
  - runs limited, timeout-aware user entitlement reconcile batch
  - enabled by `CRON_RECONCILE_ENABLED`
  - user cap: `CRON_RECONCILE_LIMIT_USERS` (default `50`)
  - external call cap: `CRON_RECONCILE_MAX_EXTERNAL_CALLS` (default `100`)

## Execution model and idempotency

- each job run writes to `CronJobRun`
- dedupe key is `(jobName, windowKey)`
  - cleanup jobs use daily window key (`YYYY-MM-DD`)
  - reconcile batch uses hourly window key (`YYYY-MM-DDTHH`)
- repeated calls in the same window return deduped status instead of re-running
- admin force runs use a force-suffixed window key

## Security

- external scheduler endpoint:
  - `POST /api/cron/run?job=<jobName>`
  - requires `X-Cron-Secret: <CRON_SECRET>` (or `Authorization: Bearer <CRON_SECRET>`)
- in production:
  - missing `CRON_SECRET` always results in `401`
- only allowlisted `job` values are accepted
- never log cron secrets, tokens, purchase tokens, receipts, or signed payloads

## API examples

External scheduler:

```bash
curl -X POST "https://api.example.com/api/cron/run?job=cleanup_rate_limits" \
  -H "X-Cron-Secret: ${CRON_SECRET}"
```

Admin manual run (force):

```bash
curl -X POST "https://api.example.com/api/admin/cron/run" \
  -H "Authorization: Bearer ${ADMIN_API_KEY}" \
  -H "Content-Type: application/json" \
  -d '{"jobName":"reconcile_entitlements_batch","force":true}'
```

Admin run history:

```bash
curl "https://api.example.com/api/admin/cron/runs?jobName=reconcile_entitlements_batch&page=1&pageSize=20" \
  -H "Authorization: Bearer ${ADMIN_API_KEY}"
```

## Recommended schedules

- `cleanup_rate_limits`: once daily (off-peak)
- `cleanup_audit_logs`: once daily (off-peak)
- `cleanup_webhook_events`: once daily (off-peak)
- `reconcile_entitlements_batch`: every 1-6 hours depending on traffic and API quota

## Scheduler options

- Vercel Cron / Render Cron / Cloud Scheduler:
  - call `POST /api/cron/run?job=...` with `X-Cron-Secret`
- GitHub Actions schedule:
  - run periodic `curl` jobs against staging/production endpoints

## Operational notes

- all cron/admin responses include `X-Request-Id`
- cron run outcomes are visible from `CronJobRun` and admin API
- cron run events are also written to `AuditLog` via sanitized metadata
