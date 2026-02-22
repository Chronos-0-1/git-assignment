# Password Reset Flow

## Overview

Endpoints:

- `POST /api/auth/password/forgot`
- `POST /api/auth/password/reset`
- `POST /api/auth/password/change` (authenticated)

Security rules:

- `forgot` always returns `200 { data: { ok: true } }` to prevent user enumeration.
- reset tokens are stored as `tokenHash` only (raw token is never stored).
- reset success revokes all existing sessions for that user.
- never log password/reset token/reset URL/Authorization headers.

## Local Mailpit (SMTP capture)

1. Run Mailpit:
   - `docker compose -f /Users/ijunseo/Downloads/Arte Codex/docker-compose.mailpit.yml up -d`
2. Backend env:
   - `MAIL_ENABLED=1`
   - `SMTP_URL=smtp://localhost:1025`
   - `MAIL_FROM=ARTE <no-reply@example.com>`
   - `PUBLIC_APP_BASE_URL=http://localhost:3000`
3. Open Mailpit UI:
   - [http://localhost:8025](http://localhost:8025)
4. Submit forgot request:
   - `POST /api/auth/password/forgot`
5. Open the received email in Mailpit and click reset link.
6. Submit new password via reset screen or API.

## API Examples

Forgot (always ok):

```bash
curl -sS -X POST "http://localhost:3001/api/auth/password/forgot" \
  -H "content-type: application/json" \
  -d '{"email":"user@example.com"}'
```

Reset:

```bash
curl -sS -X POST "http://localhost:3001/api/auth/password/reset" \
  -H "content-type: application/json" \
  -d '{"token":"<reset-token>","newPassword":"NewPass1234!!"}'
```

Change (authenticated):

```bash
curl -sS -X POST "http://localhost:3001/api/auth/password/change" \
  -H "content-type: application/json" \
  -H "authorization: Bearer <access-token>" \
  -d '{"currentPassword":"OldPass1234!!","newPassword":"NewPass1234!!"}'
```

## Front Routes

- `/forgot-password`
- `/reset-password?token=...`

The reset token is only consumed from query at submit time and is not persisted in local storage.
