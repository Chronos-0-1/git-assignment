# Observability v1

## Scope

- Frontend (Vite/Capacitor): Sentry runtime error capture + React error boundary.
- Backend (Next API): Sentry exception capture with Issue02 response contract preserved.
- Correlation: `x-request-id` end-to-end, `x-trace-id` when OTel is enabled.

## Privacy-first policy (mandatory)

Never send/log these values in Sentry, logs, traces, or analytics:

- `Authorization`, `Cookie`, `Set-Cookie`
- access/refresh/admin tokens
- receipts, signed payloads, base64 secrets
- webhook signatures and secret keys
- raw request/response bodies that may include sensitive values

Current implementation enforces this with:

- `sendDefaultPii: false` (front/back)
- front `beforeSend` scrubbing in `/Users/ijunseo/Downloads/Arte Codex/src/lib/observability/sentry.ts`
- backend `beforeSend` + context sanitization in `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/sentry.ts`

## Environment keys

Frontend:

- `VITE_SENTRY_DSN` (empty => Sentry disabled)
- `VITE_SENTRY_ENV` or `VITE_SENTRY_ENVIRONMENT`
- `VITE_SENTRY_RELEASE`
- `VITE_SENTRY_ENABLED` (`1` to force-on; otherwise DSN-presence based)

Backend:

- `SENTRY_DSN` (empty => Sentry disabled)
- `SENTRY_ENV` or `SENTRY_ENVIRONMENT`
- `SENTRY_RELEASE`
- `SENTRY_TRACES_SAMPLE_RATE`

Related docs:

- `/Users/ijunseo/Downloads/Arte Codex/docs/env.md`
- `/Users/ijunseo/Downloads/Arte Codex/backend/docs/env.md`

## Frontend setup notes

- Init entrypoint: `/Users/ijunseo/Downloads/Arte Codex/src/main.tsx` -> `initSentry()`
- Init config: `/Users/ijunseo/Downloads/Arte Codex/src/lib/observability/sentry.ts`
- Runtime fallback: if DSN is missing, init is skipped and app continues normally.
- Error boundary: `/Users/ijunseo/Downloads/Arte Codex/src/App.tsx` (`ScreenErrorBoundary`)
- API correlation breadcrumb:
  - `/Users/ijunseo/Downloads/Arte Codex/src/lib/apiClient.ts`
  - On API error, adds `api` breadcrumb with `path`, `status`, `code`, `requestId` only.

## Backend setup notes

- Sentry singleton/no-op:
  - `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/sentry.ts`
- Request ID generation/propagation:
  - `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/requestContext.ts`
  - `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/request-id.ts`
- Global API wrapper:
  - `/Users/ijunseo/Downloads/Arte Codex/backend/src/lib/api-response.ts` (`withApiHandler`)
  - Handles:
    - requestId resolution (`x-request-id` passthrough or UUID generation)
    - unhandled exception capture to Sentry
    - Issue02-compliant error response
    - `x-request-id` response header attachment

## RequestId debugging flow (3-step)

1. Frontend error
   - Open Sentry event.
   - Check API breadcrumb and extract `requestId`.
2. Backend correlation
   - Search backend logs by `requestId`.
   - Match endpoint/method and response code.
3. Root cause
   - If OTel is enabled, follow `x-trace-id` to route/prisma spans.
   - Identify slow/failed downstream operation.

## Sentry project setup (one-time)

1. Create two projects in Sentry:
   - frontend: React
   - backend: Node
2. Store DSNs in environment-specific secrets (staging/prod).
3. Keep Sentry auth/upload tokens in CI secrets only (not Vite env variables).

## Local verification

Frontend:

1. Leave `VITE_SENTRY_DSN` empty.
2. Run app and verify no crash/no init failure.
3. Trigger an API error and confirm diagnostics path still works.

Backend:

1. Leave `SENTRY_DSN` empty.
2. Run API and verify normal responses still include `x-request-id`.
3. Trigger handled 4xx/5xx paths and confirm Issue02 response shape is unchanged.

## Optional OTel note

- OTel is optional and remains independent from Sentry.
- See `/Users/ijunseo/Downloads/Arte Codex/docs/slo.md` for latency/error objectives.
