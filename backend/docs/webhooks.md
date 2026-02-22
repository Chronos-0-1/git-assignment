# Webhook Receiver

## Endpoints

- `POST /api/webhooks/:provider`
  - supported providers: `stripe`, `test`
- `POST /api/admin/webhooks/:id/retry` (admin only)

## Security and Signature

- Provider-specific verification modules:
  - `src/webhooks/providers/stripe.ts`
  - `src/webhooks/providers/test.ts`
- Raw body verification is used (`request.text()`).
- Invalid signatures are rejected with `401`.
- Invalid payload format is rejected with `400`.

## Idempotency

- DB unique key: `(provider, eventId)` in `WebhookEvent`.
- Duplicate events return `2xx` without re-processing.

## Processing Model

- Receive -> store `RECEIVED` -> quick ACK (`202` by default).
- Async processing updates status:
  - `PROCESSING`
  - `PROCESSED` or `FAILED`
- `error` and minimized `payload` are stored.
- `WEBHOOK_SYNC_PROCESSING=true` can be used in local/dev for deterministic tests.

## Sensitive Data Policy

- payload is sanitized before persistence (`src/webhooks/sanitize.ts`).
- sensitive key patterns (token/secret/signature/password/etc.) are redacted.
- do not log secrets or signature headers.

## Env

```env
STRIPE_WEBHOOK_SECRET="..."
WEBHOOK_TEST_SECRET="..."
WEBHOOK_SIGNATURE_TOLERANCE_SEC="300"
WEBHOOK_SYNC_PROCESSING="false"
```

## Local Test (test provider)

```bash
BODY='{"id":"evt-test-001","type":"article.updated","data":{"secret":"hide-me","slug":"a1"}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_TEST_SECRET" -hex | sed 's/^.* //')

curl -X POST http://127.0.0.1:3001/api/webhooks/test \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: $SIG" \
  -H "X-Webhook-Event-Id: evt-test-001" \
  -d "$BODY"
```
