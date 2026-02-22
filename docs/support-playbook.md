# Support Playbook v1

## 1) 구독했는데 프리미엄이 안 열림
1. 사용자 계정 상태 확인(로그인 이메일/ID)
2. 앱에서 `Restore Purchases` 실행 안내
3. Admin > Subscriptions에서 사용자 entitlement 상태 확인
4. 필요 시 `Enqueue Sync` 후 `Sync Now` 실행
5. webhook/job 오류가 있으면 requeue 후 재확인
6. 최종적으로 `/api/me/subscription` 값 확인

## 2) 환불 문의
1. Apple/Google 환불은 스토어 정책에 따라 스토어에서 진행됨을 안내
2. 환불 완료 후 entitlement 만료 반영 여부 확인
3. 동기화 지연 시 sync-now로 강제 동기화

## 3) 계정 삭제 요청
1. 앱 내 삭제 버튼 또는 웹 삭제 요청 URL 안내
2. 본인 확인 절차 진행(운영 정책 기준)
3. 삭제 요청 큐 상태(`REQUESTED/PROCESSING/DONE/REJECTED`) 확인
4. 처리 완료 후 재로그인 차단 여부 확인

## 4) 푸시 알림 문제
1. 디바이스 권한 상태(허용/거부) 확인
2. 토큰 등록 상태 확인(서버 기록)
3. 캠페인/cron 상태 확인
4. invalid token으로 revoke된 경우 재등록 유도

## SLA/에스컬레이션
- 결제/구독 이슈: 우선 순위 상향
- 계정 삭제 요청: 정책 문서에 정의된 기간 내 처리
- 반복 장애: runbook 기준으로 incident 전환
