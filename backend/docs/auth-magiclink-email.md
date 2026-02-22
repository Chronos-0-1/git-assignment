# Magic-link Email Login (Resend)

## Overview

Flow:

1. Client calls `POST /api/auth/request-magic-link` with `{ email }`.
2. Server always returns `{ data: { ok: true } }`.
3. Server generates `ml_` token, stores hash, and sends email via Resend.
4. User clicks `${AUTH_PUBLIC_ORIGIN}${AUTH_MAGICLINK_PATH}?token=ml_...`.
5. Frontend callback screen calls `POST /api/auth/verify-magic-link`.
6. Server issues `sess_` token.

## Required env keys

- `RESEND_API_KEY`
- `EMAIL_FROM`
- `AUTH_PUBLIC_ORIGIN`
- `AUTH_MAGICLINK_PATH`
- `AUTH_MAGICLINK_TTL_MINUTES`
- `AUTH_RATE_LIMIT_EMAIL_PER_15M`
- `AUTH_RATE_LIMIT_IP_PER_10M`
- `AUTH_TOKEN_PEPPER`

## Resend setup checklist

1. Verify sender domain in Resend.
2. Set `EMAIL_FROM` to a verified sender.
3. Set `RESEND_API_KEY` in backend runtime env.
4. Confirm `AUTH_PUBLIC_ORIGIN` points to the real frontend domain.
5. Confirm frontend has `/auth/magic` callback route.

## Security policy

- `request-magic-link` always returns `ok:true` to prevent account enumeration.
- Do not log token values, magic-link URLs, email provider credentials, or auth headers.
- DB stores token hash only.

## Rate limiting policy

- Per-email window: 15 minutes (`AUTH_RATE_LIMIT_EMAIL_PER_15M`)
- Per-IP window: 10 minutes (`AUTH_RATE_LIMIT_IP_PER_10M`)
- IP is stored as hash only (`ipHash`), raw IP is not persisted.
- Even when limited, API response remains `ok:true`.

## Deep link note

If Universal Links / App Links are configured to the same domain, the same callback URL can open the app directly. If not installed, it still works on web.
