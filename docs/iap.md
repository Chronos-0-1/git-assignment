# In-App Purchase (RevenueCat)

## 핵심 UX

- Restore Purchases
  - 앱 내 `Settings/Profile`과 Paywall에서 실행 가능
  - RevenueCat `restorePurchases()` 결과로 entitlement 상태를 갱신
- Manage Subscription
  - iOS: `https://apps.apple.com/account/subscriptions`
  - Android: `https://play.google.com/store/account/subscriptions`
  - 가능하면 RevenueCat `managementURL` 우선 사용, 없으면 위 공식 URL fallback

## 동작 원칙

- 결제/복원은 네이티브 앱(iOS/Android)에서만 수행
- 웹에서는 결제 비활성 + 안내 문구 표시
- UI 상태는 RevenueCat customer info를 우선 반영하고, 서버 entitlement를 병행 확인

## 심사 대응 문구 (필수)

- “계정 삭제가 스토어 구독을 자동 취소하지 않을 수 있음”
- 사용자에게 구독 관리 링크를 통해 직접 취소 상태 확인을 안내

## 운영 체크

- Restore Purchases 버튼 클릭 시 크래시가 없어야 함
- Manage Subscription 버튼이 항상 보이고 공식 URL로 이동해야 함
- 구독 해지/환불 반영 지연 시 서버 동기화(웹훅 + sync job) 상태를 CS가 확인 가능해야 함

## 참고

- 자세한 설정: `docs/iap/revenuecat-setup.md`
- 계정 삭제 정책: `docs/account-deletion.md`
