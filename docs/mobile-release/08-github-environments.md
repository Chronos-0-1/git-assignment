# 08. GitHub Environments (staging / production)

## 목적

모바일 릴리즈에서 staging/prod secrets 혼선을 막기 위해 GitHub Environments를 분리합니다.

## 1) GitHub UI 체크리스트 (사람 손)

1. Repository Settings > Environments 진입
2. `staging` environment 생성
3. `production` environment 생성
4. production에 Required reviewers 설정(권장)
5. 각 environment에 동일한 key 이름으로 값만 분리 저장
6. secrets/vars는 environment 범위로만 관리

## 2) Environment에 넣는 키(이름만)

- 공통
  - `VITE_API_BASE_URL`
- iOS
  - `MATCH_GIT_URL`
  - `MATCH_PASSWORD`
  - `APPLE_TEAM_ID`
  - `ASC_KEY_ID`
  - `ASC_ISSUER_ID`
  - `ASC_KEY_BASE64`
  - `IOS_APP_IDENTIFIER_STAGING`
  - `IOS_APP_IDENTIFIER_PRODUCTION`
  - `IOS_DISPLAY_NAME_STAGING`
  - `IOS_DISPLAY_NAME_PRODUCTION`
  - `IOS_APPICON_NAME_STAGING`
  - `IOS_APPICON_NAME_PRODUCTION`
- Android
  - `PLAY_JSON_KEY_BASE64`
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
  - `ANDROID_PACKAGE_NAME_STAGING`
  - `ANDROID_PACKAGE_NAME_PRODUCTION`
  - `ANDROID_PLAY_TRACK_STAGING`
  - `ANDROID_PLAY_TRACK_PRODUCTION`
  - `ANDROID_RELEASE_STATUS`

## 3) 운영 규칙

- production 업로드는 `v*` 태그 기반 workflow만 사용합니다.
- staging은 `workflow_dispatch` 또는 `main` push에서 실행합니다.
- workflow 내부에서 `printenv`, `env` 전체 출력은 금지합니다.
- 실패 메시지는 누락된 키 이름만 표시합니다.
