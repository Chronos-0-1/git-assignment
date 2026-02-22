# IAP Entitlements On-demand Reconcile

## 목적

정석 동기화 경로는 Apple Server Notifications + Google RTDN입니다.  
다만 webhook 세팅 지연/오류가 있어도 사용자 권한이 크게 흔들리지 않도록,
`GET /api/me/entitlements` 호출 시 필요한 범위에서만 서버 측 리컨실(sync)을 수행합니다.

## 동작 개요

1. 로그인 사용자 기준으로 `/api/me/entitlements` 진입
2. `UserEntitlementSyncState`를 확인해 sync 필요 여부 판단
3. 필요 시에만 외부 API 호출
   - Apple: originalTransactionId 우선 상태 조회
   - Google: `purchases.subscriptionsv2.get`
4. `IapTransaction` / `UserEntitlement`를 최신 상태로 반영
5. sync 실패해도 기존 DB 상태로 응답(안전 degrade)

## 외부 호출 최소화 정책

- 기본 최소 동기화 간격: `ENTITLEMENTS_SYNC_MIN_INTERVAL_SECONDS` (기본 3600초)
- 동시 실행 락: `ENTITLEMENTS_SYNC_LOCK_SECONDS` (기본 60초)
- 실패 백오프: `ENTITLEMENTS_SYNC_FAIL_BACKOFF_SECONDS` (기본 1800초)
- 요청당 외부 호출 상한: `ENTITLEMENTS_SYNC_MAX_CALLS_PER_REQUEST` (기본 3회)

## 응답 계약

`/api/me/entitlements`의 body 계약은 기존과 동일하게 `{ items }`를 유지합니다.
`?sync=1` 쿼리를 붙여도 동일 계약을 유지하며, sync 시도 여부/결과는 header로 확인합니다.

추가 상태는 header로만 노출합니다.

- `X-Entitlements-Sync: performed | attempted | skipped`
- `X-Entitlements-Sync-Reason: locked | cooldown | fresh | disabled | no_transactions | ok | error`
- `X-Entitlements-Last-Synced-At: <ISO datetime>`

## 운영 안전 원칙

- 민감정보(구매토큰/JWS/키/서비스계정 JSON)는 로그에 출력하지 않습니다.
- 외부 검증 API 오류가 발생해도 `/api/me/entitlements` 자체는 실패시키지 않습니다.
- 외부 연동이 완벽하지 않아도 DB 기준 최소 동작을 유지합니다.

## 관리자 수동 리컨실

운영 점검용 엔드포인트:

- `GET /api/admin/iap/reconcile-user?userId=<id>`
- 접근 권한: `admin` / `editor`
- 특정 사용자 리컨실을 수동 트리거할 때 사용

## 사람 손 세팅은 여전히 필수

온디맨드 리컨실은 안전망이며, 최종 권장 구성은 아래를 반드시 포함합니다.

- Apple App Store Server Notifications V2
- Google RTDN Pub/Sub push
