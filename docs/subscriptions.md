# Subscriptions (RevenueCat + Server Entitlement)

## appUserID 규칙

- 클라이언트 RevenueCat 로그인 ID는 반드시 `u_<userId>` 형식을 사용합니다.
- 예: user id가 `ckxyz...` 이면 appUserID는 `u_ckxyz...`
- 로그인 성공 시 native 앱에서 `Purchases.logIn("u_<userId>")`
- 로그아웃 시 native 앱에서 `Purchases.logOut()`

## 서버 동기화 흐름

1. 앱 결제/복원 후 RevenueCat가 webhook 전송
2. `POST /api/webhooks/revenuecat`가 event를 멱등 저장
3. `event.app_user_id`가 `u_<userId>`면 사용자 매핑
4. `UserEntitlement` + `SubscriptionEntitlement`를 갱신
5. 클라이언트는 `/api/me/subscription`으로 서버 상태 조회 가능

## 구독 상태 조회

- `GET /api/me/subscription`
- response:
  - `{ data: { isPro, expiresAt, source } }`
  - `source`: `revenuecat | manual | none`

## 운영/개발 수동 부여 (admin)

- `POST /api/admin/entitlements/grant`
  - body: `{ email, entitlementId, expiresAt? }`
- `POST /api/admin/entitlements/revoke`
  - body: `{ email, entitlementId }`

실기기 결제 전에도 premium/paywall 흐름을 테스트할 수 있습니다.

## UI 정책

- 앱 UI는 구매 직후 지연을 줄이기 위해 RC `customerInfo`를 우선 반영합니다.
- 서버 상태(`/api/me/subscription`)는 동기화/권한 확인용으로 병행 사용합니다.
