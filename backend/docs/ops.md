# Backend Ops Runbook

## 1) Request tracing

- Every `/api/*` response includes `x-request-id`.
- If the client sends `x-request-id`, server echoes the same value.
- If not provided, server generates one.

Use `x-request-id` as the first key for incident investigation.

## 2) Logging and redaction policy

- Logs are structured JSON (`level`, `event`, `ts`, metadata).
- Never log raw headers/body.
- Sensitive values are redacted:
  - authorization/cookie/api keys/signatures
  - tokens/secrets/passwords/base64-like blobs
  - purchase token/receipt/signed payload

## 3) Health / readiness endpoints

- `GET /api/health`: runtime + DB check details
- `GET /api/ready`: DB readiness check for load-balancer/readiness probes
- `GET /api/version`: build metadata (`appEnv`, `gitSha`, `buildTime`)

Readiness semantics:
- DB healthy -> `200 { data: { ok: true } }`
- DB unavailable -> `503 { error: { code: "SERVICE_UNAVAILABLE", ... } }`

## 4) Sentry behavior

- If `SENTRY_DSN` is empty or `SENTRY_ENABLED=0`, capture is disabled (no-op).
- If enabled, attach only safe metadata (`requestId`, route, method, error code).

## 5) Admin ops endpoints

All endpoints follow Issue02 response format and include `x-request-id`.

- `GET /api/admin/ops/summary` (admin/editor)
- `GET /api/admin/ops/webhooks?provider=revenuecat&status=FAILED` (admin/editor)
- `POST /api/admin/ops/webhooks/:id/retry` (admin only)

## 6) Cleanup policy

Retention defaults are env-driven:

- `RateLimitBucket`: keep 7 days (`CRON_RATELIMIT_RETENTION_DAYS`)
- `AuditLog`: keep 90 days (`CRON_AUDITLOG_RETENTION_DAYS`)
- `WebhookEvent(PROCESSED)`: keep 30 days (`CRON_WEBHOOK_RETENTION_DAYS`)

Execution options:

1. Cron endpoint path:
   - `POST /api/cron/run?job=cleanup_rate_limits`
   - `POST /api/cron/run?job=cleanup_audit_logs`
   - `POST /api/cron/run?job=cleanup_webhook_events`
2. Script path (recommended for CI/scheduler):
   - `npm run ops:cleanup`
   - `npm run ops:cleanup -- --force`

## 7) Production safety checks

- `/api/admin/dev/*` endpoints must return 404 in production.
- `CRON_SECRET` must be set in production.
- `ADMIN_IP_ALLOWLIST` can be enabled to reduce admin surface.
- Keep webhook auth secrets and API keys out of logs.

## 8) Incident quick flow (failed webhook)

1. `GET /api/admin/ops/summary`
2. `GET /api/admin/ops/webhooks?provider=revenuecat&status=FAILED`
3. Retry event: `POST /api/admin/ops/webhooks/:id/retry`
4. Re-check summary and status
5. Correlate logs using `x-request-id`
