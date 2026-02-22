# Email Verification

## API Flow

1. User signs up and starts as `emailVerified=false`.
2. Logged-in user requests verification mail:
   - `POST /api/auth/email/send-verification`
3. User opens mail link:
   - `/verify-email?token=...`
4. Front calls:
   - `POST /api/auth/email/verify`
5. Backend marks:
   - `user.emailVerified=true`
   - `user.emailVerifiedAt=now`

## Security Rules

- Verification token is stored as hash only (`EmailVerificationToken.tokenHash`).
- Raw token is never stored in DB.
- Raw verification URL/token is never printed to server logs.
- Token has expiry (`EMAIL_VERIFY_TTL_MINUTES`, default 30).
- Token is one-time (`usedAt` set on consume).

## Rate Limit

`POST /api/auth/email/send-verification` applies rate limits:
- per user: `RATE_LIMIT_EMAIL_VERIFY_USER_PER_1H`
- per ip: `RATE_LIMIT_EMAIL_VERIFY_IP_PER_10M`

## Local Mailpit Test

1. `docker compose -f /Users/ijunseo/Downloads/Arte Codex/docker-compose.mailpit.yml up -d`
2. Configure backend env:
   - `MAIL_ENABLED=1`
   - `SMTP_URL=smtp://localhost:1025`
   - `MAIL_FROM=ARTE <no-reply@yourdomain.com>`
   - `PUBLIC_APP_BASE_URL=http://localhost:5173`
3. Run backend and frontend.
4. Login and press "이메일 인증 메일 보내기" in profile.
5. Open Mailpit UI: `http://localhost:8025`.
6. Click verify link and confirm `/verify-email` success screen.
