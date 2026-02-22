# Auth Session Lifecycle (Access + Refresh)

This project uses opaque DB-backed bearer tokens.

## Token model

- Access token:
  - prefix: `sess_`
  - sent as `Authorization: Bearer <token>`
  - short TTL (`AUTH_ACCESS_TTL_MINUTES`, default 15)
- Refresh token:
  - prefix: `rfs_`
  - used only with `POST /api/auth/refresh`
  - long TTL (`AUTH_REFRESH_TTL_DAYS`, default 30)

## Rotation policy

- Login/signup issues both `token` and `refreshToken`.
- Refresh always rotates both tokens.
- Old refresh token becomes invalid after rotation.
- Session row is revoked on logout.

## Endpoints

- `POST /api/auth/signup` -> `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/login` -> `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/refresh` -> `{ data: { token, refreshToken, expiresIn, user } }`
- `GET /api/auth/me` -> `{ data: { user } }` (401 if access token missing/invalid/expired)
- `POST /api/auth/logout` -> revokes current session only
- `GET /api/auth/sessions` -> current user active sessions list
- `POST /api/auth/sessions/revoke` -> revoke one owned session
- `POST /api/auth/sessions/revoke-all` -> revoke all owned sessions (`keepCurrent` optional)

## Frontend behavior

- Web stores tokens in `localStorage` fallback.
- Native app stores tokens in Capacitor Preferences.
- On 401, client attempts one refresh and retries once.
- Concurrent 401 requests share one in-flight refresh.

## Security notes

- Tokens are never stored raw in DB (hash only).
- Raw IP is not persisted in sessions (hashed IP only).
- Never log tokens, cookies, passwords, auth headers, or refresh payloads.
- Web `localStorage` is less secure than httpOnly cookies; mobile native storage is preferred.
