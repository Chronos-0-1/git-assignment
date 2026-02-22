# Minimal Admin UI (Vite)

`/admin` provides a lightweight operations page inside the SPA.

## Scope

- Admin API key input (stored in `sessionStorage` only)
- User search (`/api/admin/users/search`)
- User detail (`/api/admin/users/:id`)
- Entitlement grant/revoke (`/api/admin/entitlements/grant|revoke`)
- Account merge dryRun/execute (`/api/admin/users/merge`)

## Security

- Admin key is never stored in `localStorage`.
- Admin key is never logged to console.
- UI does not display sensitive server values (password hash, session/access tokens, reset tokens).
- Admin endpoints still enforce backend RBAC (`requireRole("admin")`).

## Usage

1. Open `/admin`.
2. Paste `ADMIN_API_KEY`.
3. Press `키 저장`.
4. Search user by email/id.
5. Open detail and inspect status/oauth/entitlements/sessions summary.
6. Run grant/revoke or merge dryRun first, then execute if needed.

## Operations Tip

Use merge in this order:
1. Search both users.
2. Dry run merge.
3. Check conflicts (`oauthConflictCount`).
4. Execute merge.
5. Re-check source is `merged` and target has expected entitlements.
