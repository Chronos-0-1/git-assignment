# SLO v1 (초기 제안)

## 목적

릴리즈 이후 운영 기준을 고정하고, 장애/지연 대응 우선순위를 명확히 하기 위한 최소 SLO입니다.

## 대상 서비스

- Public read APIs: `/api/articles*`, `/api/magazines*`
- Auth APIs: `/api/auth/*` (특히 login/signup/refresh)
- Ops/Webhook/Cron: `/api/webhooks/*`, `/api/ops/cron/*`

## SLO Targets (14일 롤링)

### 1) Public read APIs

- 가용성: 5xx error rate `< 0.5%`
- 지연시간: p95 `< 800ms`

### 2) Auth APIs

- 가용성: 5xx error rate `< 0.5%`
- 지연시간: p95 `< 1200ms`

### 3) Webhook/Cron

- 처리 성공률 `> 99%` (재시도 포함)
- stuck job 비율은 주간 0건 목표(운영상 즉시 조치)

## 측정 규칙

- 기본 소스: OpenTelemetry trace/span
- 지표 계산:
  - `http.response.status_code` 기준으로 5xx 집계
  - span duration으로 p95 계산
- 4xx는 사용자 입력/권한 오류일 수 있어 기본 SLO 계산에서 제외
  - 단, 429 급증은 별도 abuse/운영 지표로 추적

## 운영 루틴

- Daily(10분):
  - 신규 5xx endpoint 상위 확인
  - p95 악화 endpoint 확인
  - prisma span 병목(모델/액션) 확인
- Weekly(30분):
  - SLO 추이 검토 및 임계값 조정
  - 알림 노이즈 정리
  - 회귀 hotspot 문서화

## 위반 시 대응

1. `x-request-id` 확인
2. `x-trace-id`로 trace 조회
3. 해당 trace의 prisma span에서 병목/실패 지점 확인
4. 필요 시 kill-switch/롤백/runbook 절차 실행
