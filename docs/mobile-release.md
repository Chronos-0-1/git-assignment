# Mobile Release Pipeline v1 (Capacitor + Fastlane + GitHub Actions)

이 문서는 Step28 기준의 반복 가능한 모바일 릴리즈 절차를 정리합니다.

## 1) 파이프라인 구성

- Fastlane
  - `fastlane/Appfile`
  - `fastlane/Fastfile`
  - 루트 `Gemfile` (`fastlane`, `cocoapods`)
- GitHub Actions
  - `/.github/workflows/mobile-staging.yml`
  - `/.github/workflows/mobile-production.yml`
- 필수 전제
  - `capacitor.config.ts`
  - `ios/`, `android/`
  - 루트 스크립트 `build:web`, `mobile:sync`

## 2) 로컬 실행 (사람 손 없이 가능한 범위)

```bash
bundle install
bundle exec fastlane --version
bundle exec fastlane doctor
bundle exec fastlane ci_smoke
npm run build:web
npx cap sync android
```

시스템 Ruby(예: macOS 기본 2.6)에서 `ffi` 플랫폼 gem 충돌이 나면 아래처럼 실행합니다.

```bash
BUNDLE_FORCE_RUBY_PLATFORM=true bundle install
BUNDLE_FORCE_RUBY_PLATFORM=true bundle exec fastlane ci_smoke
```

- `ci_smoke`는 업로드를 수행하지 않습니다.
- 시크릿이 없어도 구조 점검과 업로드 준비 상태(누락 키 이름)만 확인합니다.
- Dry-run 기준 최소 성공선은 `build:web -> cap sync(android)` 입니다.

## 3) 실제 업로드 lanes

- iOS
  - staging: `bundle exec fastlane ios ios_staging_beta`
  - production: `bundle exec fastlane ios ios_production_beta`
- Android
  - staging: `bundle exec fastlane android android_staging_internal`
  - production: `bundle exec fastlane android android_production_internal`

## 4) GitHub Actions 동작 정책

### staging (`mobile-staging.yml`)

- 트리거: `workflow_dispatch`, `push(main)`
- 정책:
  - preflight(`doctor` + `ci_smoke`)는 항상 실행
  - preflight에서 `npm run build:web` + `npx cap sync android`를 항상 수행
  - iOS/Android 업로드는 필요한 secret이 있을 때만 실행
  - secret 누락 시 업로드 job은 skip (경고 + summary)

### production (`mobile-production.yml`)

- 트리거: `push(tags: v*)`, `workflow_dispatch`
- 정책:
  - preflight(`doctor` + `ci_smoke`) 실행
  - preflight에서 `npm run build:web` + `npx cap sync android`를 항상 수행
  - iOS/Android 중 하나도 업로드 준비가 안 되어 있으면 workflow 실패(guard)
  - 준비된 플랫폼만 업로드 job 실행

## 5) 버전/빌드 전략

- iOS
  - `IOS_VERSION_NUMBER` (production tag 기반 주입 가능)
  - build number는 CI run number 기반
- Android
  - `ANDROID_VERSION_CODE` = CI run number
  - `ANDROID_VERSION_NAME` = tag (`v1.2.3`) 또는 별도 변수

## 6) 보안 규칙

- 시크릿/토큰/base64/Authorization 값 로그 출력 금지
- 업로드 토큰을 프론트 `VITE_*` 변수로 주입 금지
- `VITE_ENABLE_ADMIN_UI=0`를 스토어 빌드에서 강제 유지

## 7) 추가 참고

- 1회 콘솔 세팅: `/Users/ijunseo/Downloads/Arte Codex/docs/mobile-first-setup.md`
- 시크릿 이름 목록: `/Users/ijunseo/Downloads/Arte Codex/docs/mobile-secrets.md`
- 환경 변수 표준: `/Users/ijunseo/Downloads/Arte Codex/docs/env.md`
