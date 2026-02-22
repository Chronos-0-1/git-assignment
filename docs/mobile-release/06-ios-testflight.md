# 06. iOS TestFlight (match + gym + pilot)

## 이 단계에서 필요한 GitHub Secrets/Vars (이름만)

- `VITE_API_BASE_URL`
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

## lane 구성

- `ios_staging_beta`
  - `prepare_web_ios(mode: "staging")`
  - `match(type: "appstore")`
  - `gym(export_method: "app-store")`
  - `pilot(skip_waiting_for_build_processing: true)`
- `ios_production_beta`
  - staging과 동일 흐름, production identifier/mode 사용

## 사람 손(다음 단계 포함) 체크리스트

1. App Store Connect 앱 생성
2. staging/prod Bundle ID 등록
3. App Store Connect API Key 생성 (`.p8`)
4. `ASC_KEY_BASE64`로 base64 인코딩해 secret 저장
5. match용 private git repo 생성
6. 로컬(mac)에서 최초 1회 `readonly=false`로 인증서/프로파일 생성
7. 이후 CI는 기본 `readonly=true`로 운영

## 로컬(mac) 최초 실행 가이드

```bash
bundle install
npm ci
npm run mobile:sync:ios:staging
bundle exec fastlane ios ios_staging_beta
```

## 흔한 오류

1. provisioning profile mismatch
- Bundle ID/Team/Match repo의 프로파일 대상이 서로 다름

2. Bundle ID mismatch
- `IOS_APP_IDENTIFIER_*`와 Xcode target identifier 불일치

3. API key 권한 부족
- ASC key role 확인(App Manager 이상 권장)

4. workspace 경로 이슈
- 프로젝트에 standalone `.xcworkspace`가 없으면 Fastlane이 `xcodeproj` fallback으로 빌드함

## 보안 원칙

- secret 값/토큰/base64 원문 로그 금지
- CI에서 env 전체 덤프 금지
- 실패 메시지는 키 이름만 출력
