# Ops Runbook v1

## Severity
- `S0`: 전체 서비스 장애, 로그인/핵심 API 전면 불가
- `S1`: 결제/구독/푸시 등 핵심 기능 장애
- `S2`: 일부 사용자 영향, 우회 가능
- `S3`: 경미한 기능 저하, 모니터링 필요

## Immediate Response Order
1. 장애 등급(S0~S3) 분류
2. 킬스위치 적용 여부 판단
3. `KILL_PUSH_SEND`, `KILL_PURCHASE`, `KILL_SIGNUP` 필요 시 ON
4. 장애 범위 확인(backend health, DB, webhook, cron)
5. 최근 배포/태그/마이그레이션 변경점 확인
6. 롤백 필요 시 직전 안정 버전으로 복귀
7. 운영 채널 공지(내부 + CS)
8. 임시 완화 조치 후 근본 원인 분석

## Rollback Checklist
1. 현재 릴리즈 버전/태그 확인
2. 직전 안정 릴리즈 재배포
3. 배포 후 `/api/health` 확인
4. 핵심 API(`/api/articles`, `/api/auth/me`, `/api/me/subscription`) 확인
5. 푸시/결제 관련 kill-switch는 상태 유지 후 단계적 해제
6. 장애 종료 선언 전 30분 이상 모니터링

## Incident Communication
- 장애 공지에는 영향 범위/우회 방법/예상 복구 시간을 포함
- 토큰, 영수증, Authorization, 내부 시크릿은 절대 공지/티켓에 포함 금지

## Postmortem Minimum
1. 타임라인(발생~복구)
2. 직접 원인/근본 원인
3. 재발 방지 액션 아이템
4. 감지/알림 개선 항목
