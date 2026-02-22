# Backend Security Hardening

## 1) Request ID policy

- All API routes wrapped with `withApiHandler/withRoute` include `x-request-id` in responses.
- If client sends `x-request-id`, server reuses it (truncated to safe length).
- If missing, server generates a UUID.
- Request ID is also stored in `AuditLog.requestId` when audit events are written.

## 2) Auth rate-limit policy

Applied in `/api/auth/login` and `/api/auth/signup`.

| Endpoint | Dimension | Limit | Window |
|---|---|---:|---:|
| `/api/auth/login` | IP | 10 | 10 min |
| `/api/auth/login` | email (hashed) | 6 | 10 min |
| `/api/auth/login` brute-force lock | failed email (hashed) | 5 | 15 min |
| `/api/auth/login` brute-force lock | failed IP (hashed) | 20 | 15 min |
| `/api/auth/signup` | IP | 5 | 1 hour |

- Rate limit exceed returns `429` with Issue02 error shape.
- `Retry-After` header is included for `429` responses.
- Login failure message remains generic (`Invalid email or password.`) to avoid user enumeration.

## 3) Audit log policy

Audit rows are written with safe metadata only.

Tracked events (message field):
- `signup_success`
- `signup_failed`
- `login_success`
- `login_failed`
- `logout`
- `account_delete`
- `admin_entitlement_grant`
- `admin_entitlement_revoke`
- `webhook_revenuecat_received`
- `webhook_revenuecat_unauthorized`
- `cron_revenuecat_sync_run`
- `cron_unauthorized`

Storage rules:
- Store `ipHash` and `emailHash` only (HMAC SHA-256).
- Never store raw password/token/key/signature/cookie/receipt values.
- Never store full webhook payload in audit metadata.
- `userAgent` is truncated.

## 4) Hashing and PII

- `PII_HASH_PEPPER` is required for stable HMAC hashing of IP/email.
- `AUTH_TOKEN_PEPPER` may be used as fallback in local/dev.
- Never log pepper values.

## 5) Existing CORS/Admin/Webhook protections

- CORS allowlist applies to `/api/*`.
- Optional admin IP allowlist via `ADMIN_IP_ALLOWLIST`.
- RevenueCat webhook uses timing-safe authorization comparison and request size limit.
- Webhook idempotency remains enforced by `(provider, eventId)` unique key.

## 6) Local verification curl examples

Assume:

- `API_BASE=http://localhost:3001`
- `ADMIN_TOKEN=<admin bearer token>`
- `CRON_SECRET=<cron secret>`

### login brute-force (expect 429 eventually)

```bash
for i in {1..12}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST "$API_BASE/api/auth/login" \
    -H "Content-Type: application/json" \
    -d '{"email":"nobody@example.com","password":"wrong-password"}'
done
```

### signup IP limit (expect 429 eventually)

```bash
for i in {1..6}; do
  curl -s -o /dev/null -w "%{http_code}\n" \
    -X POST "$API_BASE/api/auth/signup" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"user${i}@example.com\",\"password\":\"Test1234!!\"}"
done
```

### admin without token (expect 401)

```bash
curl -i "$API_BASE/api/admin/entitlements"
```

### admin with editor token against admin-only route (expect 403)

```bash
curl -i -X POST "$API_BASE/api/admin/entitlements/grant" \
  -H "Authorization: Bearer <editor-token>" \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","entitlementId":"pro"}'
```

### webhook unauthorized (expect 401)

```bash
curl -i -X POST "$API_BASE/api/webhooks/revenuecat" \
  -H "Content-Type: application/json" \
  -d '{"event":{"id":"evt_test"}}'
```

### cron unauthorized (expect 401)

```bash
curl -i -X POST "$API_BASE/api/ops/cron/revenuecat-sync"
```

### cron authorized (expect 200)

```bash
curl -i -X POST "$API_BASE/api/ops/cron/revenuecat-sync?limit=10" \
  -H "x-cron-secret: $CRON_SECRET"
```
