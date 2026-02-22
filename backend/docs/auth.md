# Auth Guide (Admin RBAC + User Sessions)

## 1) Bearer token rule

All protected routes use the same header:

`Authorization: Bearer <token>`

Server auth order:

1. Match `ADMIN_API_KEY` / `EDITOR_API_KEY` first.
2. Otherwise, if token starts with `sess_`, validate user session from DB.
3. Everything else is unauthenticated.

`/api/admin/*` still uses RBAC (`admin` / `editor`).

## 2) Session token format and storage

- Session token format: `sess_<random>`
- Refresh token format: `rfs_<random>`
- Magic-link token format: `ml_<random>`
- DB stores only token hash (`sha256(token:AUTH_TOKEN_PEPPER)`), never raw token.

Main env keys:

- `AUTH_ACCESS_TTL_MINUTES` (default 15)
- `AUTH_REFRESH_TTL_DAYS` (default 30)
- `AUTH_SESSION_TTL_DAYS` (default 30)
- `AUTH_SESSION_TTL_SECONDS` (optional override)
- `AUTH_MAGICLINK_TTL_MINUTES` (default 15)
- `AUTH_TOKEN_PEPPER` (required in production)
- `AUTH_PUBLIC_ORIGIN` (reserved for email-link origin generation)

## 3) User auth API

- `POST /api/auth/signup`
  - body: `{ email, password }`
  - response: `{ data: { token, refreshToken, expiresIn, user: { id, email } } }`
- `POST /api/auth/login`
  - body: `{ email, password }`
  - response: `{ data: { token, refreshToken, expiresIn, user: { id, email } } }`
- `POST /api/auth/refresh`
  - body: `{ refreshToken }`
  - response: `{ data: { token, refreshToken, expiresIn, user: { id, email } } }`
- `GET /api/auth/me`
  - requires session token
  - response: `{ data: { user: { id, email, createdAt } } }`
- `DELETE /api/account`
  - requires session token
  - executes account deletion and session revoke
  - response: `{ data: { ok: true } }`

- `POST /api/auth/request-magic-link`
  - body: `{ email }`
  - always returns `{ data: { ok: true } }` (account existence is not exposed)
- `POST /api/auth/verify-magic-link`
  - body: `{ token }`
  - success: `{ data: { sessionToken, refreshToken, expiresIn, user: { id, email } } }`
- `POST /api/auth/logout`
  - requires valid user session token
  - success: `{ data: { ok: true } }`
- `GET /api/auth/sessions`
  - requires valid user session token
  - success: `{ items: [{ id, createdAt, lastSeenAt, userAgent, isCurrent }] }`
- `POST /api/auth/sessions/revoke`
  - body: `{ sessionId }`
  - requires valid user session token
  - success: `{ data: { ok: true } }`
- `POST /api/auth/sessions/revoke-all`
  - body: `{ keepCurrent?: boolean }`
  - requires valid user session token
  - success: `{ data: { ok: true } }`
- `POST /api/auth/oauth/apple`
  - body: `{ idToken, email?, fullName? }`
  - response: `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/oauth/google`
  - body: `{ idToken, email?, fullName? }`
  - response: `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/oauth/link/apple`
  - requires valid user session token
  - body: `{ idToken, email? }`
  - success: `{ data: { ok: true } }`
- `POST /api/auth/oauth/link/google`
  - requires valid user session token
  - body: `{ idToken, email? }`
  - success: `{ data: { ok: true } }`
- `GET /api/me`
  - always 200
  - logged-in: `{ data: { user: { id, email, createdAt } } }`
  - logged-out: `{ data: { user: null } }`

## 4) Local-dev helper endpoint

`GET /api/admin/dev/magic-links?email=...`

- Admin only (`ADMIN_API_KEY`)
- Returns a fresh dev token: `{ data: { token, expiresAt } }`
- Disabled in production (`404`)
- For local testing only (do not use in production workflow)

## 5) Curl flow (local)

Start backend:

```bash
cd backend
npm run dev
```

1) Request magic link:

```bash
curl -X POST http://127.0.0.1:3001/api/auth/request-magic-link \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com"}'
```

2) Issue local dev token (admin):

```bash
curl "http://127.0.0.1:3001/api/admin/dev/magic-links?email=test@example.com" \
  -H "Authorization: Bearer <ADMIN_API_KEY>"
```

3) Verify magic link:

```bash
curl -X POST http://127.0.0.1:3001/api/auth/verify-magic-link \
  -H "Content-Type: application/json" \
  -d '{"token":"ml_..."}'
```

4) Check me:

```bash
curl http://127.0.0.1:3001/api/me \
  -H "Authorization: Bearer sess_..."
```

5) Logout:

```bash
curl -X POST http://127.0.0.1:3001/api/auth/logout \
  -H "Authorization: Bearer sess_..."
```

## 6) Sensitive-data policy

- Never log or return raw admin keys, session tokens, magic-link tokens, password, purchase token, or receipt payload.
- Never print Authorization header values.
