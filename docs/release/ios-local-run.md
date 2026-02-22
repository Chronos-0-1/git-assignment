# iOS Local Run Guide (Simulator / TestFlight)

## 0) 사전 조건

- macOS + Xcode 설치
- 루트 의존성 설치 완료 (`npm ci`)
- `ios/` 폴더 존재
  - 없으면:
    1. `npm run build:web`
    2. `npm run mobile:sync`
    3. 필요 시 `npx cap add ios`

## 1) 사람 손 세팅 전에도 가능한 검증

아래는 Apple 시크릿 없이도 실행 가능합니다.

1. `npm run build:web`
2. `npm run mobile:sync`
3. `bundle exec fastlane ios ios_build_simulator`

성공 기준:
- iOS simulator 타깃이 코드사인 없이 빌드됨

## 2) 사람 손 세팅 후 TestFlight 업로드

필수 ENV (로컬 쉘 또는 `.env.mobile.local`):

- `VITE_API_BASE_URL`
- `IOS_APP_IDENTIFIER`
- `APPLE_TEAM_ID`
- `APP_STORE_CONNECT_API_KEY_ID`
- `APP_STORE_CONNECT_API_ISSUER_ID`
- `APP_STORE_CONNECT_API_KEY_BASE64`
- `MATCH_GIT_URL`
- `MATCH_PASSWORD`

실행 예시:

1. `bundle exec fastlane ios ios_prepare_web env:staging`
2. `bundle exec fastlane ios ios_testflight env:staging`

또는 production:

- `bundle exec fastlane ios ios_testflight env:production`

## 3) build-only 안전 모드

업로드 없이 archive/ipa까지만 확인하려면:

- `SKIP_UPLOAD=1 bundle exec fastlane ios ios_testflight env:staging`

## 4) 자주 나는 오류

- `Missing required environment variables`
  - 필수 키 누락, `docs/release/ios-ci-secrets.md` 표 재확인
- `Could not find iOS workspace`
  - `IOS_WORKSPACE`, `IOS_SCHEME`, `IOS_PROJECT` 수동 지정
- `match` 인증 실패
  - `MATCH_GIT_URL`, `MATCH_PASSWORD`, repo 접근 권한 확인
- `pilot` 업로드 실패
  - API key 권한/Issuer ID/Key ID 일치 여부 확인

