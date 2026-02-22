# Sentry End-to-End Observability

## 목적

- 웹(Vite) + 앱(Capacitor iOS/Android) 런타임 에러/크래시를 동일한 관측 체계로 수집
- 릴리즈 시 sourcemap + dSYM + Android mapping 업로드로 심볼리케이션 품질 보장
- staging/production 환경과 release 라벨을 분리해 원인 추적 속도 개선

## 사람 손 1회 세팅

1. Sentry에서 Organization / Project 생성
2. DSN 발급 (클라이언트 런타임용)
3. Auth Token 발급 (CI 업로드 전용, 절대 클라이언트 노출 금지)
4. GitHub Environments(`staging`, `production`)에 SENTRY 관련 키 등록

## 환경변수

### Front Runtime (`VITE_*`)

- `VITE_SENTRY_DSN`
- `VITE_SENTRY_ENABLED` (`1`이면 강제 활성화, 기본은 DSN 존재 시 활성화)
- `VITE_SENTRY_ENVIRONMENT` (`development|staging|production`)
- `VITE_SENTRY_RELEASE` (예: `staging-<sha>`, `1.2.3`)
- `VITE_SENTRY_TRACES_SAMPLE_RATE` (기본 `0.05`)
- `VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE` (기본 `0`)
- `VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE` (기본 `0`)

### CI Upload (`SENTRY_*`)

- `SENTRY_UPLOAD` (`1`일 때만 sourcemap 생성+업로드)
- `SENTRY_AUTH_TOKEN` (secret)
- `SENTRY_ORG`
- `SENTRY_PROJECT_WEB`
- `SENTRY_URL` (옵션, 기본 `https://sentry.io/`)

## 런타임 동작 원칙

- `src/lib/observability/sentry.ts`에서 DSN이 없으면 초기화 자체를 하지 않음
- `sendDefaultPii=false` 기본값 유지
- `beforeSend`에서 Authorization/Cookie/token/password/apiKey 등 민감 키를 마스킹
- URL query string의 민감 파라미터도 마스킹
- Capacitor 네이티브 플랫폼이면 `@sentry/capacitor`로 초기화, 실패 시 웹 SDK로 안전 fallback

## DEV/스테이징 디버그 화면

- 경로: `/debug` (DEV/스테이징 전용, production 차단)
- 버튼:
  - Ping backend health
  - Who am I
  - Entitlements(sync=1)
  - Sentry test
  - Copy diagnostics(민감정보 제외)
- Production에서는 해당 경로가 fallback 처리되며 메뉴도 노출되지 않음

## 빌드/업로드 흐름

### JS Sourcemap (Vite)

- `SENTRY_UPLOAD=1`일 때만 Vite가 sourcemap 생성
- `npm run sentry:upload:web`가 `sentry-cli`로 release upload/finalize 수행
- 필수 키(`SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT_WEB`) 누락 시 키 이름만 출력하고 fail-fast
- 업로드 성공 후 `dist/**/*.map` 삭제로 앱 번들 포함 방지

### iOS dSYM (Fastlane)

- Fastlane plugin: `fastlane-plugin-sentry`
- iOS lane 빌드 후 dSYM 업로드 시도
- 로그 파일: `fastlane/logs/ios/<env>/sentry-dsym-status.txt`
- production은 기본 strict 모드(`SENTRY_NATIVE_UPLOAD_STRICT_PRODUCTION=true`)

### Android Mapping (Fastlane)

- Android lane 빌드 후 `mapping.txt` 탐색
- `npx sentry-cli upload-proguard`로 업로드
- 로그 파일: `fastlane/logs/android/<env>/sentry-mapping-status.txt`
- production은 기본 strict 모드(`SENTRY_NATIVE_UPLOAD_STRICT_PRODUCTION=true`)

## GitHub Actions 연동

- release job에서만 Sentry 키 주입
- step summary에 아래 항목 기록:
  - `Sentry Release`
  - `Sentry Sourcemap Upload`
  - `Sentry dSYM Upload` (iOS)
  - `Sentry Mapping Upload` (Android)

## 보안 원칙

- 절대 로그 금지: Auth token, p8/base64, keystore, receipt/purchaseToken/session token
- 아티팩트 업로드 대상은 `fastlane/artifacts/**`, `fastlane/logs/**`만 허용
- `fastlane/tmp/*`는 업로드 금지 + lane 종료 시 삭제

## 점검 체크리스트

- [ ] `VITE_SENTRY_DSN` 없이도 `npm run build` 성공
- [ ] DSN 설정 후 `/debug`에서 Sentry test 이벤트 수집 확인
- [ ] release lane 실행 후 `sentry-*-status.txt` 파일 생성 확인
- [ ] production에서 dSYM/mapping 업로드 실패 시 배포가 실패하는지 확인
