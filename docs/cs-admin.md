# CS Admin API Guide

## Endpoints

- `GET /api/admin/users/search?q=...&page=1&pageSize=20`
- `GET /api/admin/users/:id`
- `POST /api/admin/users/merge`

All endpoints require admin auth (`Authorization: Bearer <ADMIN_API_KEY>`).

## 1) User Search

Searches by:

- user id exact match
- email partial match
- OAuth provider user id partial match

Example:

```bash
curl -sS "http://localhost:3001/api/admin/users/search?q=user@example.com&page=1&pageSize=20" \
  -H "authorization: Bearer <ADMIN_API_KEY>"
```

## 2) User Detail

Returns summary of:

- user core fields (status, mergedIntoUserId)
- oauth accounts (provider id masked)
- entitlements
- sessions summary
- recent audit summary

No sensitive fields are returned (`passwordHash`, raw tokens, reset tokens are excluded).

Example:

```bash
curl -sS "http://localhost:3001/api/admin/users/<userId>" \
  -H "authorization: Bearer <ADMIN_API_KEY>"
```

## 3) Account Merge (Admin-only)

Endpoint:

- `POST /api/admin/users/merge`
- body: `{ "sourceUserId": "...", "targetUserId": "...", "dryRun": true|false }`

Merge behavior:

- move `OAuthAccount` from source to target (conflict -> fail)
- merge `UserEntitlement` with precedence:
  - `ACTIVE` preferred over `EXPIRED` over `REVOKED`
  - if same status, later `expiresAt` preferred
- revoke all source sessions
- source user becomes `status="merged"` with `mergedIntoUserId=targetUserId`

### Dry-run first (recommended)

```bash
curl -sS -X POST "http://localhost:3001/api/admin/users/merge" \
  -H "content-type: application/json" \
  -H "authorization: Bearer <ADMIN_API_KEY>" \
  -d '{"sourceUserId":"usr_source","targetUserId":"usr_target","dryRun":true}'
```

### Execute merge

```bash
curl -sS -X POST "http://localhost:3001/api/admin/users/merge" \
  -H "content-type: application/json" \
  -H "authorization: Bearer <ADMIN_API_KEY>" \
  -d '{"sourceUserId":"usr_source","targetUserId":"usr_target","dryRun":false}'
```

## RevenueCat safety after merge

When webhook/cron sync receives `appUserId = u_<sourceUserId>`, entitlement updates are redirected to `mergedIntoUserId` automatically if source user is merged.
