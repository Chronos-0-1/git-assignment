# Billing Lifecycle Hardening v1

## 목적
- RevenueCat webhook 타입 변화에 영향받지 않고 entitlement 상태를 최종 수렴한다.
- webhook 누락/지연 시에도 refresh/reconcile 경로로 상태를 복구한다.
- 운영자가 사용자별 타임라인으로 원인을 추적할 수 있게 한다.

## 수렴 원칙 (Convergence)
1. RevenueCat webhook 수신 시 payload type에 의존하지 않는다.
2. webhook 수신 후 `RevenueCat REST subscriber`를 조회해 DB 상태를 갱신한다.
3. `POST /api/me/entitlements/refresh`도 동일한 REST 수렴 경로를 사용한다.
4. `POST /api/internal/cron/billing-reconcile`가 stale/만료 후보를 주기적으로 재동기화한다.
5. 최종 진실은 이벤트 타입이 아니라 RevenueCat subscriber 응답이다.

## 상태 저장
- `SubscriptionEntitlement`
  - 사용자 entitlement 현재 상태 캐시
- `BillingCustomer`
  - `userId <-> rcAppUserId` 매핑
- `BillingEvent`
  - 상태 변화 타임라인(민감정보 제외)
- `WebhookEvent`
  - webhook idempotency/처리 상태 기록

## 주요 API
- `POST /api/webhooks/revenuecat`
  - webhook 인증/멱등 확인 후 RC REST 수렴
- `GET /api/me/entitlements`
  - 현재 서버 캐시 상태 반환
- `POST /api/me/entitlements/refresh`
  - 사용자 복구용 수렴 호출
- `POST /api/internal/cron/billing-reconcile`
  - stale/expiry 후보 batch 재동기화
- `GET /api/admin/billing/users/:userId`
  - 상태 + 최근 webhook + 최근 billing events 조회
- `POST /api/admin/billing/users/:userId/refresh`
  - 운영자 수동 수렴 실행

## 환불/만료/취소/재구독 케이스
- 취소(cancel): 일반적으로 만료 시점까지 active 유지, 이후 inactive로 수렴.
- 만료(expire): `expiresAt <= now`이면 reconcile/refresh에서 inactive로 정정.
- 환불(refund/revoke): webhook 또는 refresh에서 inactive로 수렴 가능.
- 재구독(resubscribe): webhook 또는 refresh에서 active로 복귀.

## CS 대응 체크리스트
1. 앱에서 `구독 복구(restore)` 실행.
2. 즉시 `POST /api/me/entitlements/refresh` 실행.
3. 여전히 잠기면 `GET /api/admin/billing/users/:userId` 확인.
4. `lastSync`, `source`, `recentBillingEvents` 전이 여부 확인.
5. `recentWebhooks` 수신 여부 확인.
6. webhook 누락/지연이면 reconcile cron 실행 상태 확인.
7. 필요 시 `POST /api/admin/billing/users/:userId/refresh` 수동 실행.
8. RevenueCat 대시보드에서 subscriber 상태 확인.
9. 정상화 후 이벤트 타임라인/원인 기록.
10. 반복 이슈면 reconcile 주기/배치/알림 임계값 조정.

## 보안/민감정보 정책
- 절대 로그/저장 금지:
  - `REVENUECAT_SECRET_API_KEY`, `REVENUECAT_WEBHOOK_SECRET`
  - receipt/base64/Authorization/Cookie
- `BillingEvent`에는 상태 전이 요약만 저장한다.
- 원문 subscriber payload 전체 저장/출력 금지.

## 환경 변수
- `KILL_BILLING_RECONCILE`
- `BILLING_RECONCILE_BATCH_SIZE`
- `BILLING_RECONCILE_STALE_HOURS`
- `BILLING_RECONCILE_GRACE_MIN`
- `CRON_SECRET`
- `REVENUECAT_SECRET_API_KEY`
- `REVENUECAT_ENTITLEMENT_ID`
- `REVENUECAT_WEBHOOK_AUTH` (`REVENUECAT_WEBHOOK_SECRET` alias 가능)
