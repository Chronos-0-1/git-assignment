# Alerts Cron Guide

## 개요
`POST /api/ops/cron/alerts` 는 RevenueCat 운영 이상징후를 주기적으로 감지해 Slack으로 알린다.

보호 방식:
- 헤더 `x-cron-secret` 필수
- `x-cron-secret` 값은 `CRON_SECRET`과 일치해야 함

## 감지 항목
기본 윈도우는 최근 `15`분 (`ALERTS_WINDOW_MINUTES`):

1. Webhook unauthorized 급증
- 기준: `webhook_revenuecat_unauthorized` 카운트 >= `ALERTS_WEBHOOK_UNAUTH_THRESHOLD`

2. Sync job error 급증
- 기준: `SubscriptionSyncJob(status=error)` 최근 N분 카운트 >= `ALERTS_SYNCJOB_ERROR_THRESHOLD`

3. Processing stuck
- 기준: `SubscriptionSyncJob(status=processing)` 중 `lockedAt`이 `ALERTS_PROCESSING_STUCK_MINUTES` 이상 오래된 잡 존재

## 스팸 방지
- 같은 알림 키는 `ALERTS_MIN_INTERVAL_MINUTES` 내 중복 발송하지 않음
- 상태 저장은 `AlertState` 테이블 사용

## 환경 변수
- `ALERTS_ENABLED` (`1`이면 활성)
- `SLACK_WEBHOOK_URL`
- `ALERTS_MIN_INTERVAL_MINUTES`
- `ALERTS_WINDOW_MINUTES`
- `ALERTS_WEBHOOK_UNAUTH_THRESHOLD`
- `ALERTS_SYNCJOB_ERROR_THRESHOLD`
- `ALERTS_PROCESSING_STUCK_MINUTES`
- `CRON_SECRET`

## 로컬 테스트
1. `backend/.env`에서 아래 값을 테스트용으로 설정
   - `ALERTS_ENABLED=1`
   - `ALERTS_WEBHOOK_UNAUTH_THRESHOLD=1`
   - `ALERTS_SYNCJOB_ERROR_THRESHOLD=1`
2. unauthorized webhook 또는 error job 데이터를 1건 이상 만든다.
3. cron 호출:
   - `curl -X POST http://127.0.0.1:3001/api/ops/cron/alerts -H "x-cron-secret: <CRON_SECRET>"`
4. 응답 `sent` 배열과 `metricsSummary`를 확인한다.

## 스케줄 실행
- GitHub Actions:
  - `/.github/workflows/cron-staging.yml`
  - `/.github/workflows/cron-production.yml`
- 각 workflow는 `revenuecat-sync` 후 `alerts`를 호출한다.
