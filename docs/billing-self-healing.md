# Billing Self-healing v1 (RevenueCat)

## 목적
- 서버 entitlement 상태를 항상 조회 가능하게 유지한다.
- webhook 지연/누락 상황에서도 사용자 `Refresh`로 잠금 상태를 복구한다.
- 운영자가 최소 정보로 원인 파악을 할 수 있게 한다.

## 핵심 흐름
1. 앱 시작/로그인 직후 `GET /api/me/entitlements` 호출.
2. 서버는 DB 캐시(`SubscriptionEntitlement` 기반) 상태를 반환.
3. 사용자가 복구를 누르거나 paywall에서 조건 충족 시 `POST /api/me/entitlements/refresh` 호출.
4. 서버가 RevenueCat subscriber를 조회해 동일 DB 상태를 갱신.
5. RevenueCat webhook은 `WebhookEvent` 멱등 후 RC REST 재조회로 즉시 수렴하고, 실패 시 sync job으로 재시도한다.
6. `billing-reconcile` cron이 stale/만료 후보를 주기적으로 재동기화한다.
7. Admin은 `GET /api/admin/billing/users/:userId`로 최근 상태/힌트/타임라인 확인.

## API
- `GET /api/me/entitlements`
  - 기본: `{ data: { isActive, entitlementId, productId, expiresAt, lastSyncedAt, source, stale } }`
  - 레거시(`legacy=1`): 기존 `{ items: EntitlementItemDTO[] }` 유지
- `POST /api/me/entitlements/refresh`
  - 인증 필수
  - rate limit + min interval(throttle) 적용
- `GET /api/admin/billing/users/:userId`
  - admin/editor
  - entitlements + syncJob + recentWebhooks + debugHints

## “결제했는데 잠김” 운영 체크리스트
1. 사용자에게 앱 `구매 복원` 버튼 실행 요청.
2. 복원 후 서버 refresh(`POST /api/me/entitlements/refresh`) 재시도.
3. 그래도 잠김이면 관리자에서 `GET /api/admin/billing/users/:userId` 조회.
4. `entitlements.isActive`, `lastSync.at`, `source` 확인.
5. `syncJob.status`가 `error/pending`이면 enqueue/sync-now 실행.
6. `recentWebhooks`가 비어 있으면 RevenueCat webhook 전달 상태 점검.
7. 웹훅 인증 헤더(`REVENUECAT_WEBHOOK_AUTH`) 불일치 여부 확인.
8. `KILL_BILLING_REFRESH`가 켜져 있지 않은지 확인.
9. RC 대시보드에서 해당 `app_user_id`의 entitlement 상태 확인.
10. 정상화 후 재현 여부를 runbook에 기록하고 임계치/알림 정책을 조정.

## 민감정보 정책
- 절대 로그 금지:
  - `REVENUECAT_SECRET_API_KEY`
  - receipt/base64 payload
  - Authorization/Cookie
  - 원문 `X-Client-Id`
- webhook/event 저장은 운영 최소 정보만 사용하고, 민감 페이로드 출력 금지.
