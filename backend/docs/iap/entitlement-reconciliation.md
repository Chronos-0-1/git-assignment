# Entitlement Reconciliation Runbook (RevenueCat)

## Why this exists

Webhook-only synchronization is fast, but not perfect. Events can be delayed, retried, or temporarily fail.
Reconciliation provides an operator-safe recovery path using RevenueCat subscriber data as external truth.

## Source priority policy

The effective entitlement state follows this fixed priority:

1. `admin_override`
2. `reconcile`
3. `webhook`

Practical meaning:

- If override is set, webhook/reconcile updates do not override effective access.
- After override is removed, a sync should run immediately to restore external truth.

## Admin APIs

All endpoints use Issue02 response format and RBAC.

- `GET /api/admin/entitlements/:userId` (admin/editor)
  - Inspect current DB state, sync source, and override metadata.
- `POST /api/admin/entitlements/:userId/sync` (admin)
  - Force one-time RevenueCat-based sync for that user.
- `POST /api/admin/entitlements/:userId/override` (admin)
  - Apply temporary override for support recovery.
- `DELETE /api/admin/entitlements/:userId/override` (admin)
  - Remove override and attempt immediate reconcile.

## Batch reconcile

Use batch reconcile for stale or recently active users.

- Command:
  - `npm run entitlements:reconcile`
- Controls:
  - `RECONCILE_MAX_USERS_PER_RUN`
  - `RECONCILE_STALE_MINUTES`
- Execution log is stored in `EntitlementReconcileRun`.

Recommended schedule:

- 1 to 4 runs per day depending on volume.
- Keep runs small and bounded to avoid external API spikes.

## `/api/entitlements/me` refresh option

- Default behavior: DB read only (stable and fast).
- Optional:
  - `GET /api/entitlements/me?refresh=1`
  - Performs best-effort one-shot reconcile with rate limiting.
  - On reconcile failure, endpoint still returns DB state.

## Incident flow: "User paid but premium is locked"

1. Check user entitlement state: `GET /api/admin/entitlements/:userId`
2. Force sync: `POST /api/admin/entitlements/:userId/sync`
3. Re-test premium article access
4. If still blocked and urgent, apply temporary override
5. Investigate webhook failures (`/api/admin/ops/webhooks`)
6. Remove override after root cause is fixed

## Sensitive data policy

Never log or expose:

- RevenueCat secret API key
- Authorization headers
- purchase tokens / receipts
- raw webhook credentials

Only store minimum fields required for entitlement operations.
