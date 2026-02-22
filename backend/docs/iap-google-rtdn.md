# Google RTDN Webhook (Pub/Sub Push)

## 목적

Google Play RTDN(Real-time Developer Notifications)은 구독 상태 변경의 **신호**를 전달합니다.  
RTDN payload 자체만으로 최종 권한을 결정하지 않고, 서버가 Google Play Developer API를 재조회해 실제 상태를 동기화합니다.

이 구현의 처리 흐름:

1. `POST /api/webhooks/google/rtdn` 수신
2. Pub/Sub Push OIDC 토큰 검증
3. `message.data` base64 디코드 + RTDN payload 파싱
4. `WebhookEvent(provider=GOOGLE,eventId=messageId)` 멱등 저장
5. `subscriptionNotification`이면 `purchases.subscriptionsv2.get` 재조회
6. `IapTransaction` / `UserEntitlement` 갱신

## 엔드포인트

- `POST /api/webhooks/google/rtdn`
- `runtime = "nodejs"`

## 인증/보안

- 기본: OIDC 인증 요구
- production(`NODE_ENV=production` 또는 `APP_ENV=production`)에서는 인증 강제
- 개발 환경에서만 `GOOGLE_RTDN_REQUIRE_AUTH=0`으로 인증 스킵 가능

필수 환경 변수:

- `GOOGLE_RTDN_OIDC_AUDIENCE`
- `GOOGLE_RTDN_OIDC_EMAIL`
- `GOOGLE_RTDN_REQUIRE_AUTH` (production에서는 강제로 `1`)

민감정보 보호 원칙:

- purchase token 원문은 로그에 출력하지 않습니다.
- 서비스 계정 JSON/base64, Authorization 헤더 원문을 로그에 출력하지 않습니다.
- `WebhookEvent.payload`에는 토큰 hash 같은 요약값만 저장합니다.

## RTDN 처리 범위(MVP)

- `testNotification`: 이벤트 기록 후 처리 완료
- `subscriptionNotification`: Developer API 재조회 후 entitlement 동기화
- `voidedPurchaseNotification`: 가능한 범위에서 `REVOKED` 반영

## 멱등성

- Pub/Sub `message.messageId`를 `WebhookEvent.eventId`로 사용
- 이미 처리한 이벤트는 `deduped: true`로 빠르게 200 응답

## 실패/재시도 정책

- 인증 실패: 401/403
- 본문/페이로드 형식 오류: 400
- DB 장애/일시적 외부 장애: 500 (Pub/Sub 재시도 유도)

## 사람 손 세팅 체크리스트 (Play Console + GCP)

### 1) Google Play Console

- [ ] 앱 등록 완료 (패키지명 확정)
- [ ] Monetization > Subscriptions에서 구독 상품(`storeProductId`) 생성
- [ ] API access에서 Google Cloud 프로젝트 연결
- [ ] 서비스 계정에 필요한 권한 부여 (구독 조회 가능 권한)
- [ ] RTDN 토픽 연결 (`projects/{project_id}/topics/{topic_name}`)
- [ ] Play Console의 Send test message로 테스트 신호 전송

### 2) Google Cloud Pub/Sub

- [ ] RTDN용 Topic 생성 (Play Console에 등록한 동일 토픽)
- [ ] Push Subscription 생성:
  - Endpoint: `https://<api-domain>/api/webhooks/google/rtdn`
  - Auth: OIDC token enabled
  - Audience: `GOOGLE_RTDN_OIDC_AUDIENCE`와 동일
  - Service account email: `GOOGLE_RTDN_OIDC_EMAIL`와 동일
- [ ] Push subscription 재시도 정책 확인 (기본 재시도 사용)

### 3) 권한 체크

- [ ] `google-play-developer-notifications@system.gserviceaccount.com`에 토픽 Publish 권한 부여
- [ ] RTDN Push용 서비스 계정이 endpoint 호출 권한과 OIDC 발급 가능한지 확인

### 4) 운영 점검

- [ ] `/api/webhooks/google/rtdn` 401/403/400/500 응답 코드 동작 확인
- [ ] `WebhookEvent`에 `provider=GOOGLE` 이벤트 누적 확인
- [ ] 동일 `messageId` 재전송 시 dedupe 처리 확인
- [ ] 구독 상태 변경 후 `/api/me/entitlements` 반영 확인
