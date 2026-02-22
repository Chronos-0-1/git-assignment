# Ops Checklists v1

## Release 전
1. backend lint/build 통과
2. frontend build 통과
3. DB migration 적용 계획 확인
4. e2e smoke 결과 확인
5. Sentry/alerts 환경변수 확인
6. `VITE_ENABLE_ADMIN_UI=0` 확인(일반 앱 빌드)
7. kill-switch 기본값 OFF 확인
8. cron secret/권한 설정 확인

## Release 직후 (0~1시간)
1. `/api/health` 확인
2. 주요 읽기 API(`/api/articles`, `/api/magazines`) 확인
3. 로그인/세션 갱신 확인
4. 구독 복구/관리 동선 확인
5. 푸시 캠페인 생성/cron 발송 상태 확인
6. webhook unauthorized/error 급증 여부 확인

## 24시간 내
1. 오류율/경고 추세 확인(Sentry/alerts)
2. 결제/구독 CS 티켓 패턴 확인
3. 계정 삭제 요청 큐 처리 상태 확인
4. cron 실패 누적 여부 확인
5. 필요 시 롤백/핫픽스 여부 결정
