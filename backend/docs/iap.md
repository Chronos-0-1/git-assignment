# IAP Entitlements Foundation

## 목적

IAP 기반 구독 운영의 기준은 결제 성공 자체가 아니라, 서버가 부여한 `entitlement`(권한)입니다.

기본 흐름:
1. 앱에서 IAP 결제 시도
2. 서버에서 영수증/구매토큰 검증
3. 검증 성공 시 `UserEntitlement` 갱신
4. 프론트는 entitlement 조회 결과로 콘텐츠 접근(gating) 제어

## productId 정합성 규칙

스토어 상품 ID(`storeProductId`)는 앱/서버/DB에서 반드시 동일해야 합니다.

- Apple 예시: `com.yourcompany.arte.premium.monthly`
- Google 예시: `premium_monthly`

ID가 조금이라도 다르면 결제 검증이 실패하거나 잘못된 권한이 부여될 수 있습니다.

## 정책 주의 (스토어 심사)

디지털 구독은 iOS App Store / Google Play 정책상 인앱결제(IAP) 흐름이 기본입니다.  
정책 링크는 제품 릴리즈 문서에서 최신 버전으로 확인합니다.

## 현재 단계(8.1)에서 추가된 것

- `IapProduct`: 스토어 상품 정의(플랫폼 + storeProductId)
- `Entitlement`: 앱 내 권한 키(예: `premium`)
- `ProductEntitlement`: 상품-권한 매핑
- `User`, `UserEntitlement`: 사용자별 현재 권한 상태
- `IapTransaction`: 구매 이벤트 기록(후속 검증/복원 대비)
- 관리자 API:
  - `GET /api/admin/iap/products` (`admin/editor`)
  - `POST /api/admin/iap/products` (`admin`)
  - `PUT /api/admin/iap/products/:id` (`admin`)
  - `DELETE /api/admin/iap/products/:id` (`admin`)

## 민감정보 처리 원칙

- 구매토큰/영수증/raw payload는 로그에 절대 출력하지 않습니다.
- `rawPayload` 저장은 선택사항이며, 저장 시에도 접근 제어를 강하게 유지합니다.
- 운영 DB(Postgres 등) 전환 시 컬럼 암호화/접근 통제를 별도 설계합니다.

## WebhookEvent provider 값 관련 메모

기존 `WebhookEvent.provider`는 문자열입니다.  
IAP 웹훅 단계에서 `APPLE`, `GOOGLE` 값을 사용할 수 있습니다.

## 후속 로드맵

- 8.2: 사용자 로그인/세션 + `GET /api/me/entitlements` ✅
- 8.3: 구매 후 서버 검증 endpoint(Apple/Google) ✅
  - 상세: `docs/iap-verify.md`
- 8.4: Apple App Store Server Notifications V2 webhook 처리 ✅
  - 상세: `docs/iap-apple-webhook.md`
- 8.5: Google RTDN(Pub/Sub push) + Play Developer API 동기화 ✅
  - 상세: `docs/iap-google-rtdn.md`
- 8.6: 온디맨드 entitlement reconcile(조회 시 안전망 동기화) ✅
  - 상세: `docs/iap-reconcile.md`
- 9.2: RevenueCat webhook 기반 서버 entitlement 저장소 구축 ✅
  - 상세: `docs/iap/revenuecat-webhooks.md`
