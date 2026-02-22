# Entitlements (Server Source of Truth)

## 1) Source of truth

- RevenueCat webhook updates `SubscriptionEntitlement`.
- Server checks user access from DB entitlement state.
- Client can query current state via `GET /api/entitlements/me`.

## 2) app_user_id strategy (fixed)

Use this rule consistently:

- RevenueCat `app_user_id` = our backend `User.id`

Client flow recommendation:

1. After login success (`verify-magic-link`), call `Purchases.logIn(user.id)`.
2. On logout, call `Purchases.logOut()`.

This makes webhook `event.app_user_id` directly map to backend users without fragile alias logic.

## 3) Premium content gate

- Premium article detection: `tag.slug === PREMIUM_TAG_SLUG` (default: `premium`)
- Gate point: `GET /api/articles/:slug`
- If premium and entitlement inactive/missing:
  - returns paywall error in Issue02 format
  - default: `403` + `SUBSCRIPTION_REQUIRED`

## 4) Entitlements API

`GET /api/entitlements/me` (requires `sess_` Bearer token):

```json
{
  "data": {
    "entitlementId": "premium",
    "active": true,
    "expiresAt": "2026-03-01T00:00:00.000Z",
    "productId": "premium_monthly"
  }
}
```

## 5) Dev-only grant endpoint

`POST /api/admin/dev/grant-entitlement` (admin only, production blocked)

Body:

```json
{ "userId": "<user-id>", "active": true, "expiresInDays": 30 }
```

Use this only for local/staging flow validation.

## 6) Test flow

1. Acquire `sess_` token via magic-link auth flow.
2. Open premium article without entitlement -> paywall error.
3. Grant entitlement using dev endpoint.
4. Retry article detail -> success.
5. Check `/api/entitlements/me` -> `active=true`.
