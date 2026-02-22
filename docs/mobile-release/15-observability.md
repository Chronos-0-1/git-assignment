# 15. Mobile Observability (Sentry JS)

## 목적

- 앱/웹 프론트 런타임 오류를 최소 구성으로 수집
- DSN이 없으면 no-op으로 동작해 로컬/초기 환경에서 실패를 유발하지 않음

## 구현 위치

- 초기화 코드: `src/lib/observability/sentry.ts`
- 앱 엔트리 호출: `src/main.tsx`

## 환경 변수 (이름만)

런타임(JS SDK):
- `VITE_SENTRY_DSN`
- `VITE_SENTRY_ENABLED`
- `VITE_SENTRY_ENVIRONMENT`
- `VITE_SENTRY_RELEASE`
- `VITE_SENTRY_TRACES_SAMPLE_RATE`
- `VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE`
- `VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE`

빌드 업로드(CI):
- `SENTRY_UPLOAD` (`1`일 때만 sourcemap 생성/업로드)
- `SENTRY_AUTH_TOKEN`
- `SENTRY_ORG`
- `SENTRY_PROJECT_WEB`
- `SENTRY_URL` (self-hosted 사용 시)

## Release/Environment 주입 규칙

- staging workflow:
  - `VITE_SENTRY_ENVIRONMENT=staging`
  - `VITE_SENTRY_RELEASE=${GITHUB_SHA}`
  - `SENTRY_UPLOAD=1`
- production tag workflow:
  - `VITE_SENTRY_ENVIRONMENT=production`
  - `VITE_SENTRY_RELEASE=${GITHUB_REF_NAME}` (예: `v1.2.3`)
  - `SENTRY_UPLOAD=1`

## Sourcemap 업로드 정책

- `SENTRY_UPLOAD=1`일 때만 `vite build`에서 sourcemap 생성
- 빌드 후 `npm run sentry:upload:web` 실행
- 업로드가 끝나면 `dist/**/*.map` 삭제
- 누락된 업로드 필수 env는 "키 이름만" 출력 후 fail-fast

## 보안 원칙

- 토큰/키/base64/Authorization/cookie를 로그로 출력하지 않음
- Sentry 전송 이벤트의 민감 키는 필터링 처리
- env 전체 덤프(`printenv`) 금지

## 다음 단계 (옵션)

- 모바일 native symbol(dSYM/Proguard mapping) 업로드 정책 고도화
