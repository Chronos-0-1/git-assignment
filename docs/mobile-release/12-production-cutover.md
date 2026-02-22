# 12. Production Cutover Checklist

출시 직전에는 아래 순서를 그대로 따릅니다.

## A) Apple (필수)

- [ ] Apple Developer에서 Bundle ID 2개 생성
  - `com.yourcompany.arte`
  - `com.yourcompany.arte.staging`
- [ ] App Store Connect 앱 생성(운영 앱 기준)
- [ ] App Store Connect API Key 생성
- [ ] `ASC_KEY_BASE64` 준비(`.p8` base64)
- [ ] match 저장소 생성(Private Git)
- [ ] 로컬 mac에서 1회 실행:
  - `bundle exec fastlane ios ios_match_init`
- [ ] 이후 CI는 match `readonly=true`로만 운영

## B) Google Play (필수)

- [ ] Play Console 앱 생성(운영 앱)
- [ ] Internal / Closed track 준비
- [ ] 서비스 계정 생성 + Play Console 권한 연결
- [ ] 업로드 keystore 생성 및 안전 보관
- [ ] `PLAY_JSON_KEY_BASE64`/`ANDROID_KEYSTORE_BASE64` 준비
- [ ] 운영 track 정책 확정
  - 초기: `internal` 또는 `closed`
  - 최종: `production`

## C) GitHub (필수)

- [ ] Environments 생성: `staging`, `production`
- [ ] `production` 환경에 Required reviewers 설정
- [ ] `staging`/`production` 각각에 값 입력(이름만):
  - iOS
    - `MATCH_GIT_URL`, `MATCH_PASSWORD`, `APPLE_TEAM_ID`
    - `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_BASE64`
    - `IOS_APP_IDENTIFIER_STAGING`, `IOS_APP_IDENTIFIER_PRODUCTION`
    - `IOS_DISPLAY_NAME_STAGING`, `IOS_DISPLAY_NAME_PRODUCTION`
    - `IOS_APPICON_NAME_STAGING`, `IOS_APPICON_NAME_PRODUCTION`
  - Android
    - `PLAY_JSON_KEY_BASE64`
    - `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`
    - `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`
    - `ANDROID_PACKAGE_NAME_STAGING`, `ANDROID_PACKAGE_NAME_PRODUCTION`
    - `ANDROID_PLAY_TRACK_STAGING`, `ANDROID_PLAY_TRACK_PRODUCTION`
  - 공통
    - `VITE_API_BASE_URL`

## D) 첫 업로드 순서 (권장)

1. Staging iOS/Android 업로드 성공 확인
2. Production 태그 생성: `vX.Y.Z`
3. Production 워크플로 승인/실행
4. Android는 먼저 `closed`로 검증 후 `production` 전환
5. 문제 시 태그 재사용 대신 새 태그(`vX.Y.Z+1`)로 진행
