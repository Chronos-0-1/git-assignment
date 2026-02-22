# Data Retention and Deletion Policy (Operational)

## 1) Account deletion behavior

When deletion is executed:

- User account is transitioned to deleted state / anonymized (per service logic).
- User sessions are revoked.
- Magic-link and deletion-confirm tokens are invalidated/consumed.
- User library data (bookmarks/reading progress) is removed.
- Entitlement is disabled or removed per current backend policy.

## 2) Operational tables cleanup windows

Default cleanup windows are environment-configurable:

- `RateLimitBucket`, `RateLimitCounter`: around 7 days
- `WebhookEvent` (processed): around 30 days
- `AuditLog`: around 90 days

Run cleanup:

```bash
cd backend
npm run ops:cleanup
```

## 3) Backup retention caveat

Deleted data may temporarily remain in backup snapshots until backup rotation expires.

- Local SQLite backup command: `npm run db:backup`
- Postgres backups: managed snapshots/pg_dump according to provider policy.

## 4) Public deletion flow

- Web request endpoint always returns `ok:true` to avoid account enumeration.
- Confirmation endpoint uses short-lived one-time token with hashed storage.
- Email and IP-based rate limits apply to public deletion flows.

## 5) Compliance notes

- Keep retention periods documented and periodically reviewed.
- Keep processor list (billing/email/storage/observability) current.
- Never include secret values in docs or logs.
