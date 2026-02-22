# Subscription CS Runbook

## 목적
구독 이슈를 CS/Admin이 빠르게 진단하고 복구하기 위한 운영 절차입니다.

## 1) Pro가 안 풀릴 때
1. `/admin` > `Subscriptions` 탭에서 사용자(email/userId) 검색.
2. 사용자 상세에서 `appUserId (u_<userId>)`를 확인.
3. `서버 구독 상태 (pro)`의 status/expiresAt/sourceRef를 확인.
4. user context의 Sync Job 상태가 `pending/error/processing`인지 확인.
5. `Enqueue Sync` 실행.
6. `Sync Now` 실행.
7. Job이 `done`으로 바뀌는지 확인.
8. 최근 webhook 목록에 해당 appUserId 이벤트가 들어오는지 확인.
9. 여전히 불일치면 RevenueCat 대시보드에서 customer/app_user_id 상태 확인.
10. 임시 복구가 필요하면 기존 admin entitlement grant/revoke 절차를 사용.

## 2) 환불/취소 반영이 안 될 때
1. 사용자 검색 후 최신 webhook 이벤트가 있는지 먼저 확인.
2. `Sync Now`를 1회 실행.
3. `pro` entitlement가 `EXPIRED/REVOKED`로 전환됐는지 확인.
4. `expiresAt`이 과거인지 확인.
5. 여전히 active면 RevenueCat 측 원본 subscriber 상태를 확인.

## 3) Webhook 인증 실패(401) 급증
1. Overview의 `Unauthorized 24h` 증가 여부를 확인.
2. `REVENUECAT_WEBHOOK_AUTH`와 RevenueCat Dashboard Authorization 헤더 설정 일치 여부를 확인.
3. 값 수정 후 테스트 webhook 재전송.
4. 이벤트 수신/큐잉/처리가 정상화되는지 확인.

## 4) 큐가 쌓여서 처리 지연될 때
1. Overview의 `Pending Jobs`, `Error Jobs`를 확인.
2. 크론(`/api/ops/cron/revenuecat-sync`)이 주기 실행 중인지 확인.
3. `processing` 상태가 오래 지속되는 job은 `Requeue`로 되돌림.
4. `lastError` 패턴으로 원인 분류(외부 API 오류, appUserId 매핑 실패 등).
5. 오류가 반복되면 appUserId 규칙(`u_<userId>`) 및 사용자 merge 상태를 점검.

## 5) 보안 주의
- Admin 화면/로그에 토큰, Authorization, 영수증, raw payload 민감값을 노출하지 않습니다.
- webhook payload 전체 조회는 기본 비활성화 상태를 유지합니다.
- 운영 키는 sessionStorage 외 저장소(localStorage 등)에 저장하지 않습니다.
