# Account Deletion Flows

## Principles

- Public deletion request/confirm endpoints always return `{ "data": { "ok": true } }`.
- This invariant prevents account existence probing (no user enumeration).
- Sensitive values (Bearer tokens, magic/deletion tokens, webhook secrets) are never logged.

## In-App Deletion (Authenticated)

- Endpoint: `POST /api/account/delete`
- Auth: end-user Bearer `sess_` token required
- Request body (optional):

```json
{ "reason": "optional" }
```

- Behavior:
  1. create/update `AccountDeletionRequest` (`via=IN_APP`, `status=PROCESSING`)
  2. execute deletion transaction immediately
  3. mark request `DONE` and audit execution

### Execution Policy

Deletion execution uses soft-delete + anonymization (not hard delete):

- `User.status = "deleted"`
- `User.deletedAt = now`
- `User.email = deleted+<userId>@example.invalid` (unique collision-safe)
- revoke all `UserSession` rows
- delete related `MagicLinkToken` rows for previous email
- set `SubscriptionEntitlement.active = false` for `appUserId=userId`
- revoke `UserEntitlement` states to `REVOKED`

This policy preserves operational traceability while removing direct account access.

## Web Deletion (Public URL for Play Policy)

### 1) Request

- Endpoint: `POST /api/public/account-deletion-request`
- Body (same shape used by web form):

```json
{
  "email": "user@example.com",
  "reason": "optional",
  "via": "WEB",
  "website": ""
}
```

- Response is always:

```json
{ "data": { "ok": true } }
```

- Server behavior (best-effort):
  - upsert request by `(emailNorm, via)`
  - issue `del_` confirmation token (hashed in DB)
  - send confirmation email via Resend

### 2) Confirm

- Endpoint: `POST /api/public/account-deletion-confirm`
- Body:

```json
{ "token": "del_xxx" }
```

- Response is always:

```json
{ "data": { "ok": true } }
```

- If token is valid and not expired:
  - request is marked confirmed/processing
  - deletion execution runs for mapped user (if found)
  - request transitions to `DONE`
- If token invalid/expired/user not found:
  - still returns `ok:true`
  - request is closed safely without exposing user existence

## Admin Operations

- `GET /api/admin/deletion-requests`
  - roles: `admin`, `editor`
  - query: `status`, `emailNorm`, `limit`
- `PATCH /api/admin/deletion-requests/:id`
  - role: `admin`
  - body: `{ status, notes? }`
  - when `status=PROCESSING`, backend retries execution

Backward-compatible alias endpoints are also available:

- `GET /api/admin/account-deletion-requests`
- `PATCH /api/admin/account-deletion-requests/:id`

## Env Keys

- `ACCOUNT_DELETION_CONFIRM_TTL_MINUTES`
- `ACCOUNT_DELETION_CONFIRM_PATH`
- `AUTH_PUBLIC_ORIGIN`
- `RESEND_API_KEY`
- `EMAIL_FROM`

## Production Safeguards

- Dev-only token helper endpoint (`/api/admin/dev/deletion-confirm-token`) is blocked in production.
- Public deletion APIs never reveal whether a user exists.
- Keep `AUTH_TOKEN_PEPPER` and all secrets out of logs and source control.

## TODO (Data Domain-Specific Cleanup)

If user-owned tables are added (bookmarks/likes/comments/uploads), add explicit deletion/anon handling in `executeAccountDeletionByUserId` with documented retention policy.
