# Mobile Secrets (Step28)

이 문서는 GitHub Environments(`staging`, `production`)에 넣어야 하는 모바일 릴리즈용 키 **이름만** 정리합니다.

## 공통 원칙

- 값은 절대 레포에 커밋하지 않습니다.
- 값은 터미널/CI 로그에 출력하지 않습니다.
- `SENTRY_AUTH_TOKEN`, App Store Connect 키, Play JSON/keystore는 **Vite(`VITE_*`)에 넣지 않습니다.**

## Staging Environment

### iOS (Secrets)

- `APPLE_TEAM_ID`
- `MATCH_GIT_URL`
- `MATCH_PASSWORD`
- `ASC_KEY_ID` (또는 `APP_STORE_CONNECT_API_KEY_ID`)
- `ASC_ISSUER_ID` (또는 `APP_STORE_CONNECT_API_ISSUER_ID`)
- `ASC_KEY_BASE64` (또는 `APP_STORE_CONNECT_API_KEY_BASE64`)

### iOS (Variables)

- `IOS_APP_IDENTIFIER_STAGING`
- `APP_IDENTIFIER` (선택 별칭: lane 실행 시 단일 번들 ID 오버라이드)
- `IOS_DISPLAY_NAME_STAGING` (기본값 `ARTE Staging`)
- `IOS_APPICON_NAME_STAGING` (기본값 `AppIcon-Staging`)

### Android (Secrets)

- `PLAY_JSON_KEY_BASE64`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

### Android (Variables)

- `ANDROID_PACKAGE_NAME_STAGING`
- `ANDROID_APPLICATION_ID` (선택 별칭: lane 실행 시 단일 패키지 ID 오버라이드)
- `ANDROID_PLAY_TRACK_STAGING` (권장 기본값 `internal`)

### 공통 (Secret 또는 Variable)

- `VITE_API_BASE_URL`

## Production Environment

### iOS (Secrets)

- `APPLE_TEAM_ID`
- `MATCH_GIT_URL`
- `MATCH_PASSWORD`
- `ASC_KEY_ID` (또는 `APP_STORE_CONNECT_API_KEY_ID`)
- `ASC_ISSUER_ID` (또는 `APP_STORE_CONNECT_API_ISSUER_ID`)
- `ASC_KEY_BASE64` (또는 `APP_STORE_CONNECT_API_KEY_BASE64`)

### iOS (Variables)

- `IOS_APP_IDENTIFIER_PRODUCTION`
- `APP_IDENTIFIER` (선택 별칭: lane 실행 시 단일 번들 ID 오버라이드)
- `IOS_DISPLAY_NAME_PRODUCTION` (기본값 `ARTE`)
- `IOS_APPICON_NAME_PRODUCTION` (기본값 `AppIcon`)

### Android (Secrets)

- `PLAY_JSON_KEY_BASE64`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

### Android (Variables)

- `ANDROID_PACKAGE_NAME_PRODUCTION`
- `ANDROID_APPLICATION_ID` (선택 별칭: lane 실행 시 단일 패키지 ID 오버라이드)
- `ANDROID_PLAY_TRACK_PRODUCTION` (권장 기본값 `internal`)

### 공통 (Secret 또는 Variable)

- `VITE_API_BASE_URL`

## 선택 항목

- `SENTRY_AUTH_TOKEN`
- `SENTRY_ORG`
- `SENTRY_PROJECT` 또는 `SENTRY_PROJECT_WEB`
- `SENTRY_URL`
