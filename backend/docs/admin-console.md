# Admin Console (`/admin`)

This backend workspace includes an operational admin console served by Next App Router.

## Access

- URL: `/admin/login`
- Runtime host example: `http://localhost:3001/admin/login`
- Authentication method: `Authorization: Bearer <ADMIN_API_KEY or EDITOR_API_KEY>`
- Token storage: `sessionStorage` only (`admin_api_key`)

## Security Notes

- API key is intentionally not persisted in `localStorage`.
- Do not use admin console on shared/public devices.
- Prefer `HTTPS` in all non-local environments.
- Enable `ADMIN_IP_ALLOWLIST` in production where possible.
- Keep admin UI behind separate network controls (VPN, basic auth, reverse-proxy ACL).

## Menu Overview

### Dashboard

- Quick links to `Articles`, `Magazines`, `Assets`, and `Ops`.

### Assets

- Upload image files via `/api/admin/assets/upload`.
- Browse assets via `/api/admin/assets`.
- Copy asset URLs for article/magazine content references.

### Articles

- List/filter via `/api/admin/articles`.
- Create draft via `/api/admin/articles`.
- Edit via `/api/admin/articles/:idOrSlug`.
- State actions:
  - publish: `POST /api/admin/articles/:idOrSlug/publish`
  - schedule: `POST /api/admin/articles/:idOrSlug/schedule`
  - archive: `POST /api/admin/articles/:idOrSlug/archive`
  - unpublish(admin only): `POST /api/admin/articles/:idOrSlug/unpublish`

### Magazines

- List via `/api/admin/magazines`.
- Edit basic metadata via `PATCH /api/admin/magazines/:idOrSlug`.
- Edit curation JSON via `PUT /api/admin/magazines/:idOrSlug/curation`.
- Publish/unpublish/archive via corresponding admin endpoints.

### Ops

- Summary card: `GET /api/admin/ops/summary`
- Publish scheduled articles now: `POST /api/admin/ops/publish-tick`
- Failed webhooks list: `GET /api/admin/ops/webhooks?provider=revenuecat&status=FAILED`
- Retry webhook (admin): `POST /api/admin/ops/webhooks/:id/retry`
- Entitlement sync by user: `POST /api/admin/entitlements/:userId/sync`

## Store Compliance Separation

Public store-policy URLs are separate from the admin console:

- `/privacy`
- `/terms`
- `/account-delete`

