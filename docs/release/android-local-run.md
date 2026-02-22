# Android Local Run Guide (Build / Internal Upload)

## 0) 사전 조건

- Android Studio + Android SDK 설치
- 루트 의존성 설치 완료 (`npm ci`)
- `android/` 폴더 존재
  - 없으면:
    1. `npm run build:web`
    2. `npm run mobile:sync`
    3. 필요 시 `npx cap add android`

## 1) 사람 손 세팅 전 가능한 검증

1. `npm run build:web`
2. `npm run mobile:sync`
3. Android Studio에서 debug 실행

선택:
- `cd android && ./gradlew :app:tasks --no-daemon`

## 2) 사람 손 세팅 후 Internal Track 업로드

필수 ENV:

- `VITE_API_BASE_URL`
- `ANDROID_PACKAGE_NAME`
- `ANDROID_VERSION_CODE`
- `ANDROID_VERSION_NAME`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `PLAY_JSON_KEY_BASE64`

실행 예시:

1. `bundle exec fastlane android android_prepare_web env:staging`
2. `bundle exec fastlane android android_internal env:staging`

## 3) build-only 안전 모드

업로드 없이 AAB 빌드만 점검:

- `bundle exec fastlane android android_build_aab env:staging`

또는

- `SKIP_UPLOAD=1 bundle exec fastlane android android_internal env:staging`

## 4) 자주 나는 오류

- `Missing required environment variables`
  - `docs/release/android-ci-secrets.md` 키 목록 재확인
- `No AAB file found ...`
  - Gradle release bundle 빌드 실패 로그 확인
- `supply 400/404`
  - `ANDROID_PACKAGE_NAME`과 Play 앱 package 불일치 가능성
- `supply 403`
  - Play API access 권한/연결 확인

