# Mobile Secrets Policy

## 저장 위치 원칙

- 로컬: `.env.mobile.local` (커밋 금지)
- CI: GitHub Environments (`staging`, `production`)만 사용

`.env.mobile.local`은 반드시 `.gitignore`에 포함되어야 합니다.

## 절대 금지

- 시크릿 원문을 채팅/이슈/PR에 붙여넣기
- `.p8`, `play.json`, `.jks` 파일 커밋
- base64 원문을 터미널에 그대로 출력
- 스크린샷/영상에 시크릿 값 노출

## base64 처리 안전 수칙

1. 원문 출력 대신 파일로 저장:
   - `bash scripts/mobile/encode_base64_file.sh <input> <output>`
2. 검증은 내용 출력 없이 성공/실패만 확인:
   - `bash scripts/mobile/validate_base64_json.sh PLAY_JSON_KEY_BASE64`
   - `bash scripts/mobile/validate_base64_keystore.sh`
3. 검증용 임시 파일은 자동 삭제되며, `fastlane/tmp/*`는 gitignored 상태 유지

## Secret vs Variable

### Secret (Environment Secrets)

iOS:

- `APP_STORE_CONNECT_API_KEY_ID`
- `APP_STORE_CONNECT_API_ISSUER_ID`
- `APP_STORE_CONNECT_API_KEY_BASE64`
- `MATCH_GIT_URL`
- `MATCH_PASSWORD`

Android:

- `PLAY_JSON_KEY_BASE64`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Shared:

- `VITE_API_BASE_URL` (내부 주소/비공개 환경이면 Secret 권장)
- `SENTRY_UPLOAD` (`1`이면 sourcemap 생성/업로드 수행)
- `SENTRY_AUTH_TOKEN` (optional, sourcemap/dSYM/mapping upload)
- `SENTRY_ORG` (optional)
- `SENTRY_PROJECT_WEB` (optional)
- `SENTRY_URL` (optional, default `https://sentry.io/`)

### Variable (Environment Variables)

iOS:

- `STAGING_IOS_BUNDLE_ID`
- `PROD_IOS_BUNDLE_ID`
- `IOS_WORKSPACE` (옵션)
- `IOS_SCHEME` (옵션)
- `IOS_PROJECT` (옵션)
- `MATCH_READONLY`

Android:

- `STAGING_ANDROID_APPLICATION_ID`
- `PROD_ANDROID_APPLICATION_ID`
- `ANDROID_PROJECT_DIR`
- `ANDROID_STAGING_FLAVOR`
- `ANDROID_PRODUCTION_FLAVOR`
- `ANDROID_BUILD_TYPE`
- `PLAY_VALIDATE_ONLY`

CI 런타임 주입:

- `IOS_BUILD_NUMBER`
- `IOS_VERSION_NUMBER`
- `ANDROID_VERSION_CODE`
- `ANDROID_VERSION_NAME`
- `SENTRY_NATIVE_UPLOAD_STRICT_PRODUCTION` (optional, default `true`)

## 릴리즈 전 점검

1. `npm run mobile:doctor`
2. `bash scripts/mobile/preflight-secrets.sh ios_staging` 또는 `android_staging`
3. `SKIP_UPLOAD=1`으로 build-only 먼저 검증
