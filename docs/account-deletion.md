# Account Deletion & Data Deletion Policy

## Why this exists

- iOS review compliance: if account creation exists, in-app deletion flow must be available.
- Google Play compliance: app must provide an externally accessible Delete Account URL.

## User-facing paths

- In-app delete flow: `Settings -> Delete Account`
- Web delete URL (Play Console): `https://<PUBLIC_WEB_ORIGIN>/delete-account`
- Public fallback request page (email-based): `/account/delete`

## API and execution flow

1. Authenticated user opens deletion screen and submits confirmation text (`DELETE`).
2. `POST /api/me/account-deletion/request` creates/updates a scheduled deletion request.
3. Internal cron (`POST /api/internal/cron/account-deletions`) processes due requests in batch.
4. Deletion result is visible via `GET /api/me/account-deletion`.

## Data scope (what is removed)

- User identity/session data and auth sessions.
- Support tickets tied to the user id.
- Reading history/personalization rows keyed by user id.
- Push devices tied to the user id.
- Billing linkage rows tied to the user id/app user ids.
- Personal analytics rows linked by user id/hash when possible.

## Data scope (may be retained in minimal form)

- Operational/audit artifacts required for legal, security, or accounting obligations.
- Deletion request records can remain in minimal operational form without active account linkage.

## Security and abuse controls

- `/api/me/account-deletion*` requires user authentication.
- Confirmation text is required (`DELETE`), otherwise `400`.
- Request rate limits are applied.
- Cron endpoint is protected by `X-Cron-Secret`.
- Sensitive values are never logged: auth headers/cookies/secrets/receipts.

## Subscription notice (must be shown in UI)

- Account deletion does not always cancel App Store/Play subscription.
- Users must manage cancellation in store subscription settings.

## Store compliance mapping

- iOS: deletion start is available in-app via settings screen.
- Android: Delete Account URL is externally reachable at `/delete-account`.
