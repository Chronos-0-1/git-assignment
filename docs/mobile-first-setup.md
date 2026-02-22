# 모바일 스토어 1회 세팅 런북 (사람 손 작업)

목표: 아래 체크리스트만 따라 하면 Staging/Production 릴리즈에 필요한 값과 시크릿을 빠짐없이 준비할 수 있습니다.

## 0) 시작 전

- [ ] 로컬에 `.env.mobile.local` 생성:
  - [ ] `cp .env.mobile.example .env.mobile.local`
  - [ ] 값은 `.env.mobile.local`에만 저장 (절대 커밋 금지)
- [ ] CI 시크릿 저장 위치 확인:
  - [ ] GitHub `Settings -> Environments -> staging`
  - [ ] GitHub `Settings -> Environments -> production`
- [ ] 도구 상태 점검:
  - [ ] `npm run mobile:doctor`

## 1) Apple(iOS) 1회 세팅

### 1-1. Bundle ID / App 생성

- [ ] Apple Developer에서 Bundle ID 2개 생성
  - [ ] `com.yourcompany.arte.staging`
  - [ ] `com.yourcompany.arte`
- [ ] App Store Connect에서 앱 2개 생성(또는 운영 정책에 맞는 구조로 등록)
  - [ ] Staging 앱
  - [ ] Production 앱

### 1-1b. iOS 앱 이름/아이콘 분기

- [ ] iOS 표시 이름 분기
  - [ ] Production: `ARTE`
  - [ ] Staging: `ARTE Staging`
- [ ] 설정 파일 위치 확인
  - [ ] `ios/App/App/Info.plist` (`CFBundleDisplayName`)
  - [ ] `ios/App/App.xcodeproj/project.pbxproj` (빌드 설정/번들 식별자)
- [ ] 아이콘 세트 분기 준비
  - [ ] `ios/App/App/Assets.xcassets/AppIcon.appiconset` (production)
  - [ ] `ios/App/App/Assets.xcassets/AppIcon-staging.appiconset` (staging용 복제 후 구성)
- [ ] Staging/Production 타깃에 각 아이콘 세트가 매핑되는지 Xcode에서 확인

### 1-2. App Store Connect API Key 생성

경로: `App Store Connect -> Users and Access -> Integrations -> Team Keys`

- [ ] `Generate API Key` 클릭
- [ ] 권한(Role) 설정
- [ ] `.p8` 다운로드 (한 번만 다운로드 가능)
- [ ] Key ID / Issuer ID 기록
- [ ] `.p8` 파일을 base64로 변환 후 안전 보관

### 1-3. match 저장소 준비

- [ ] private Git 저장소 생성 (예: `arte-certificates`)
- [ ] `MATCH_GIT_URL` 기록
- [ ] `MATCH_PASSWORD` 생성/안전 보관

### 1-4. GitHub Environments 입력 (iOS)

#### staging

| 구분 | KEY |
|---|---|
| Variable | `IOS_APP_IDENTIFIER_STAGING` |
| Variable | `IOS_WORKSPACE` (옵션) |
| Variable | `IOS_SCHEME` (옵션) |
| Variable | `IOS_PROJECT` (옵션) |
| Variable | `MATCH_READONLY` (권장 `true`) |
| Secret | `APP_STORE_CONNECT_API_KEY_ID` |
| Secret | `APP_STORE_CONNECT_API_ISSUER_ID` |
| Secret | `APP_STORE_CONNECT_API_KEY_BASE64` |
| Secret | `MATCH_GIT_URL` |
| Secret | `MATCH_PASSWORD` |

### 1-5. iOS 절대 공유 금지 (채팅/로그/커밋)

- [ ] `.p8` 파일 원문/내용
- [ ] `APP_STORE_CONNECT_API_KEY_BASE64`
- [ ] `MATCH_PASSWORD`
- [ ] 인증서/프로비저닝 프로필 파일 원문

#### production

| 구분 | KEY |
|---|---|
| Variable | `IOS_APP_IDENTIFIER_PRODUCTION` |
| Variable | `IOS_WORKSPACE` (옵션) |
| Variable | `IOS_SCHEME` (옵션) |
| Variable | `IOS_PROJECT` (옵션) |
| Variable | `MATCH_READONLY` (권장 `true`) |
| Secret | `APP_STORE_CONNECT_API_KEY_ID` |
| Secret | `APP_STORE_CONNECT_API_ISSUER_ID` |
| Secret | `APP_STORE_CONNECT_API_KEY_BASE64` |
| Secret | `MATCH_GIT_URL` |
| Secret | `MATCH_PASSWORD` |

## 2) Google(Android) 1회 세팅

### 2-1. 앱/트랙 생성

- [ ] Play Console 앱 2개 준비(또는 운영 정책에 맞는 구조)
  - [ ] Staging package: `com.yourcompany.arte.staging`
  - [ ] Production package: `com.yourcompany.arte`
- [ ] Internal testing 트랙 생성
  - [ ] staging internal
  - [ ] production internal

### 2-1b. Android 앱 이름/아이콘 분기

- [ ] Android applicationId 분기
  - [ ] Production: `com.yourcompany.arte`
  - [ ] Staging: `com.yourcompany.arte.staging`
- [ ] Android 앱 이름 분기
  - [ ] `android/app/src/main/res/values/strings.xml` (`app_name`)
  - [ ] flavor 사용 시 `android/app/src/staging/res/values/strings.xml`에 `ARTE Staging` 지정
- [ ] Android 아이콘 분기
  - [ ] production: `android/app/src/main/res/mipmap-*`
  - [ ] staging: `android/app/src/staging/res/mipmap-*` (flavor 사용 시)
- [ ] flavor 미사용이면 staging/prod 브랜치별 리소스 관리 전략 문서화

### 2-2. App Signing / Upload Key 준비

- [ ] Play App Signing 활성화 확인
- [ ] 업로드용 keystore 생성
- [ ] keystore 백업 2곳 이상 저장
- [ ] alias / store password / key password 기록

### 2-3. API 접근 계정 준비

- [ ] Google Cloud Project 생성/선택
- [ ] `Google Play Developer API` 활성화
- [ ] Service Account 생성
- [ ] JSON 키 발급
- [ ] Play Console `Setup -> API access`에서 서비스 계정 연결
- [ ] 릴리즈 권한 부여

### 2-4. GitHub Environments 입력 (Android)

#### staging

| 구분 | KEY |
|---|---|
| Variable | `ANDROID_PACKAGE_NAME_STAGING` |
| Variable | `ANDROID_PROJECT_DIR` (기본 `android`) |
| Variable | `ANDROID_STAGING_FLAVOR` (옵션) |
| Variable | `ANDROID_BUILD_TYPE` (기본 `Release`) |
| Variable | `PLAY_VALIDATE_ONLY` (옵션) |
| Secret | `PLAY_JSON_KEY_BASE64` |
| Secret | `ANDROID_KEYSTORE_BASE64` |
| Secret | `ANDROID_KEYSTORE_PASSWORD` |
| Secret | `ANDROID_KEY_ALIAS` |
| Secret | `ANDROID_KEY_PASSWORD` |

### 2-5. Android 절대 공유 금지 (채팅/로그/커밋)

- [ ] 서비스 계정 JSON 원문
- [ ] `PLAY_JSON_KEY_BASE64`
- [ ] keystore 원문(.jks)
- [ ] `ANDROID_KEYSTORE_BASE64`
- [ ] `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_PASSWORD`

#### production

| 구분 | KEY |
|---|---|
| Variable | `ANDROID_PACKAGE_NAME_PRODUCTION` |
| Variable | `ANDROID_PROJECT_DIR` (기본 `android`) |
| Variable | `ANDROID_PRODUCTION_FLAVOR` (옵션) |
| Variable | `ANDROID_BUILD_TYPE` (기본 `Release`) |
| Variable | `PLAY_VALIDATE_ONLY` (옵션) |
| Secret | `PLAY_JSON_KEY_BASE64` |
| Secret | `ANDROID_KEYSTORE_BASE64` |
| Secret | `ANDROID_KEYSTORE_PASSWORD` |
| Secret | `ANDROID_KEY_ALIAS` |
| Secret | `ANDROID_KEY_PASSWORD` |

## 3) 시크릿 인코딩/검증 절차 (로컬)

- [ ] 파일 base64 인코딩(원문 stdout 출력 금지):
  - [ ] `bash scripts/mobile/encode_base64_file.sh <원본파일> <출력파일>`
- [ ] Play JSON base64 검증:
  - [ ] `export PLAY_JSON_KEY_BASE64="$(cat /secure/path/play.json.b64)"`
  - [ ] `npm run mobile:validate:playjson`
- [ ] Keystore base64 검증:
  - [ ] `export ANDROID_KEYSTORE_BASE64="..."`
  - [ ] `export ANDROID_KEYSTORE_PASSWORD="..."`
  - [ ] `export ANDROID_KEY_ALIAS="..."`
  - [ ] `export ANDROID_KEY_PASSWORD="..."`
  - [ ] `npm run mobile:validate:keystore`

## 4) SKIP_UPLOAD 기반 안전 검증 순서 (권장)

1. [ ] 상태 점검: `npm run mobile:doctor`
2. [ ] 웹 빌드 확인: `npm run lint && npm run build`
3. [ ] iOS build-only:
   - [ ] `SKIP_UPLOAD=1 bundle exec fastlane ios ios_staging_beta`
4. [ ] Android build-only:
   - [ ] `SKIP_UPLOAD=1 bundle exec fastlane android android_staging_internal`
5. [ ] build-only 통과 후, `SKIP_UPLOAD` 제거하고 staging 업로드
6. [ ] staging 확인 후 production 업로드

## 5) 최종 수집 값 목록

### ✅ 채팅 공유 가능(식별자/메타)

- Bundle ID / Application ID
- App Store Connect `KEY_ID`, `ISSUER_ID`
- Apple Developer `TEAM_ID`
- Service Account email
- GitHub Environment에 필요한 KEY 이름 목록

### ❌ 채팅 공유 금지(시크릿 원문)

- `.p8` 파일 원문/내용
- `APP_STORE_CONNECT_API_KEY_BASE64`
- 서비스 계정 JSON 원문 / `PLAY_JSON_KEY_BASE64`
- keystore 파일 원문 / `ANDROID_KEYSTORE_BASE64`
- `MATCH_PASSWORD`
- keystore password / key password
- API 토큰/비밀번호 전부

## 6) 절대 금지 사항

- [ ] 시크릿을 채팅, 이슈, PR 코멘트에 붙여넣기
- [ ] 시크릿 파일(.p8/.json/.jks) 커밋
- [ ] 터미널 로그에 base64 원문 출력
- [ ] 화면 공유 중 시크릿 값 노출

## 7) 참고 문서

- 릴리즈 순서: `docs/mobile-release/03-release-flow.md`
- 시크릿 정책: `docs/mobile-secrets.md`
- 환경 변수: `docs/env.md`
