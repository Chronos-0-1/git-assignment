# Backend Observability Runbook

## Scope

This runbook covers backend observability for:

- runtime 5xx exceptions
- IAP verify failures
- webhook processing failures

Core correlation key is `X-Request-Id` (request/response header + structured logs).

## 1) Sentry setup checklist

- [ ] Create backend Sentry project.
- [ ] Create environment tags: `staging`, `production`.
- [ ] Add environment variables:
  - `SENTRY_ENABLED=1`
  - `SENTRY_DSN`
  - `SENTRY_ENVIRONMENT`
  - `SENTRY_RELEASE`
  - `SENTRY_TRACES_SAMPLE_RATE=0.05`
- [ ] Verify one intentional non-production exception is captured.

If `SENTRY_DSN` is missing, capture is disabled by design and runtime remains stable.

## 2) Structured JSON logging

All backend logs are emitted as JSON with:

- `ts`
- `level`
- `event`
- request context (`requestId`, `path`, `method`, `clientIp`, `userAgent`)

Sensitive keys are redacted by sanitizer:

- `authorization`, `cookie`, `set-cookie`
- `password`, `token`
- `receipt`, `purchaseToken`, `signedPayload`, `jws`
- private key / service-account style secrets (`p8`, `base64`, etc.)

## 3) Recommended alert rules

Production alert rules:

1. `backend_unhandled_exceptions_spike`
   - condition: unhandled/server exceptions >= 5 in 10 minutes
   - notify: on-call channel
2. `iap_verify_failure_spike`
   - condition: route `/api/iap/verify` failures >= 10 in 10 minutes
   - notify: on-call + business owner
3. `webhook_processing_failure_spike`
   - condition: webhook failure events >= 10 in 10 minutes
   - routes: `/api/webhooks/apple/app-store-server-notifications`, `/api/webhooks/google/rtdn`
   - notify: on-call + billing owner

Staging:

- Keep same rules with lower priority notification.

## 4) Incident triage flow

1. Start from Sentry issue and note `request_id` tag.
2. Search structured logs by `requestId`.
3. Correlate with admin triage endpoints:
   - `/api/admin/audit-logs`
   - `/api/admin/iap/transactions`
   - `/api/admin/webhook-events`
4. If entitlement mismatch:
   - run `/api/admin/iap/reconcile-user`.

## 5) Security rules

- Never include raw purchase token, receipt, signed payload, or auth headers in log/event metadata.
- If extra debugging data is needed, store hash/fingerprint only.
- Keep Sentry auth secrets in CI/environment manager only (never in repository).
