# Mobile Release Secrets (Names Only)

GitHub Environments를 `staging`, `production`으로 분리해서 관리합니다.

## iOS secrets

- `IOS_APP_IDENTIFIER_STAGING`
- `IOS_APP_IDENTIFIER_PRODUCTION`
- `APPLE_TEAM_ID`
- `MATCH_GIT_URL`
- `MATCH_PASSWORD`
- `ASC_KEY_ID`
- `ASC_ISSUER_ID`
- `ASC_KEY_BASE64`

## Android secrets

- `ANDROID_PACKAGE_NAME_STAGING`
- `ANDROID_PACKAGE_NAME_PRODUCTION`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `PLAY_JSON_KEY_BASE64`
- `ANDROID_PLAY_TRACK_STAGING`
- `ANDROID_PLAY_TRACK_PRODUCTION`
- `ANDROID_PROMOTE_FROM_TRACK`
- `ANDROID_PROMOTE_TO_TRACK`
- `ANDROID_ROLLOUT`
- `ANDROID_RELEASE_STATUS`

## Common secrets/vars

- `VITE_API_BASE_URL`
- `SENTRY_UPLOAD` (`1` in release workflows)
- `SENTRY_AUTH_TOKEN` (optional, sourcemap upload)
- `SENTRY_ORG` (optional)
- `SENTRY_PROJECT_WEB` (optional)
- `SENTRY_URL` (optional, self-hosted)
- `SLACK_WEBHOOK_URL` (optional, release notification)
- `DISCORD_WEBHOOK_URL` (optional, release notification)
- `STORE_METADATA_REQUIRED` (`1` for production metadata gating)
- `SCREENSHOTS_REQUIRED` (`1` for production screenshot scaffold gating)
- `PUBLIC_APP_BASE_URL` (post-release smoke check target)
- `API_BASE_URL` (post-release smoke check target)
- `IOS_PHASED_RELEASE_AUTOMATION` (`true`/`false`, phased release toggle mode)

## 절대 금지

- 시크릿 값을 코드/문서/커밋에 직접 기록
- CI 로그에 `env` 전체 덤프
- base64 원문을 stdout에 출력

## fail-fast 정책

이번 스켈레톤 워크플로우는 필수 키가 비어 있으면 즉시 실패합니다.
실패 메시지는 **키 이름만** 보여주며 값은 노출하지 않습니다.
