# 18. Android Rollout Strategy

## 권장 트랙 흐름

1. `internal` 업로드
2. (선택) `closed` 검증
3. `production` 승격 + staged rollout

## staged rollout 기본 비율

- 10% (`0.1`)
- 50% (`0.5`)
- 100% (`1.0`, 최종 완료)

## 실행 방법

`android-rollout` workflow_dispatch:

- `operation=promote`
  - `fromTrack=internal` 또는 `closed`
  - `toTrack=production`
  - `rollout=0.1`
  - `releaseStatus=inProgress`
- `operation=set_rollout`
  - `rollout=0.5` 또는 `1.0`
  - `releaseStatus=inProgress` 또는 `completed`

## 진행/중단 기준 (예시)

- crash-free rate 99.5% 이상 유지 시 다음 비율 진행
- 결제/로그인/핵심 읽기 플로우 오류 증가 시 즉시 중단
- 치명 버그 발생 시 rollout 동결 후 hotfix 재배포

## 운영 체크 포인트

- Sentry: 신규 치명 에러 급증 여부
- 스토어 콘솔: ANR/Crash vitals 변화
- 서버 모니터링: 5xx, 결제 검증 실패율, 인증 실패율
