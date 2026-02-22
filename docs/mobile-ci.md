# Mobile CI / Release (GitHub Actions)

이 문서는 Capacitor 기반 iOS/Android 빌드/릴리즈 워크플로우를 운영할 때 필요한 GitHub Actions 설정을 정리합니다.

## Workflows
- `mobile-check.yml`
  - Trigger: `pull_request`, `push(main)`
  - 목적: secrets 없이도 `build:web` + `cap sync` + iOS simulator build 검증
- `mobile-staging.yml`
  - Trigger: `workflow_dispatch` (수동)
  - Environment: `staging`
  - iOS lane: `ios_testflight env:staging`
  - Android lane: `android_internal env:staging`
- `mobile-production.yml`
  - Trigger: `push tags v*` 또는 `workflow_dispatch`
  - Environment: `production`
  - iOS lane: `ios_testflight env:production`
  - Android lane: `android_production env:production`
  - 중복 배포 방지: workflow concurrency 적용

## 중요한 동작 원칙
- `mobile-check.yml`은 Apple/Google 콘솔 세팅이 끝나지 않아도 동작해야 합니다.
- staging/production 릴리즈는 필수 secrets 누락 시 fail-fast로 즉시 종료합니다.
- fail-fast 메시지는 **누락된 KEY 이름만** 출력하고, 값은 절대 출력하지 않습니다.

## GitHub Environments 설정
Settings → Environments에서 `staging`, `production` 각각 구성합니다.

### 공통 Variables/Secrets
| Key | Type | 설명 |
|---|---|---|
| `VITE_API_BASE_URL` | Variable or Secret | 앱에서 호출할 API base URL (staging/prod 각각 다르게) |
| `VITE_PUBLIC_WEB_ORIGIN` | Variable | 공유 링크/딥링크 기준 웹 origin (`https://app.arte.example` 등) |

### iOS (staging/production)
| Key | Type | 설명 |
|---|---|---|
| `IOS_APP_IDENTIFIER` | Variable or Secret | iOS bundle id (환경별로 각각 설정) |
| `APP_DISPLAY_NAME` | Variable (optional) | 표시 이름 (`ARTE`, `ARTE Staging`) |
| `APP_URL_SCHEME` | Variable (optional) | 커스텀 URL scheme (`arte`, `arte-staging`) |
| `MATCH_GIT_URL` | Secret | fastlane match 저장소 URL |
| `MATCH_PASSWORD` | Secret | match 암호 |
| `APP_STORE_CONNECT_API_KEY_ID` | Secret | App Store Connect API Key ID |
| `APP_STORE_CONNECT_API_ISSUER_ID` | Secret | App Store Connect Issuer ID |
| `APP_STORE_CONNECT_API_KEY_BASE64` | Secret | `.p8` base64 |
| `APPLE_TEAM_ID` | Secret | Apple Team ID |
| `STAGING_IOS_BUNDLE_ID` | Variable (optional staging fallback) | `IOS_APP_IDENTIFIER` 미설정 시 fallback |
| `PROD_IOS_BUNDLE_ID` | Variable (optional production fallback) | `IOS_APP_IDENTIFIER` 미설정 시 fallback |
| `IOS_WORKSPACE` | Variable (optional) | 커스텀 workspace 경로 |
| `IOS_SCHEME` | Variable (optional) | 커스텀 scheme |
| `IOS_PROJECT` | Variable (optional) | 커스텀 iOS project path |

### Android (staging/production)
| Key | Type | 설명 |
|---|---|---|
| `ANDROID_KEYSTORE_BASE64` | Secret | 업로드 keystore base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Secret | keystore password |
| `ANDROID_KEY_ALIAS` | Secret | key alias |
| `ANDROID_KEY_PASSWORD` | Secret | key password |
| `PLAY_JSON_KEY_BASE64` | Secret | Google Play service account JSON base64 |
| `ANDROID_BASE_APPLICATION_ID` | Variable | 기본 Android applicationId (권장: `com.yourcompany.arte`) |
| `ANDROID_PACKAGE_NAME` | Variable or Secret | Play Console 앱 package name (`applicationId`) |
| `ANDROID_VERSION_CODE` | Runtime env | CI에서 `github.run_number` 주입 권장 |
| `ANDROID_VERSION_NAME` | Runtime env | staging/production 버전명 주입 |
| `STAGING_ANDROID_APPLICATION_ID` | Variable (optional staging fallback) | `ANDROID_PACKAGE_NAME` 미설정 시 fallback |
| `PROD_ANDROID_APPLICATION_ID` | Variable (optional production fallback) | `ANDROID_PACKAGE_NAME` 미설정 시 fallback |
| `ANDROID_PROJECT_DIR` | Variable (optional) | Android project path (기본 `android`) |
| `ANDROID_STAGING_FLAVOR` | Variable (optional) | staging flavor |
| `ANDROID_PRODUCTION_FLAVOR` | Variable (optional) | production flavor |
| `ANDROID_BUILD_TYPE` | Variable (optional) | build type (기본 `Release`) |
| `ANDROID_SUPPLY_TRACK` | Variable (optional) | staging=`internal`, production=`production` 권장 |

## 실행 방법

### 1) CI 검증 (secrets 불필요)
- PR 생성 또는 `main` push
- `mobile-check.yml` 자동 실행

### 2) Staging 릴리즈 (수동)
- Actions → `Mobile Staging Release`
- Inputs:
  - `release=true`
  - `confirm=RELEASE`
  - `platform=ios|android|both`
  - `dry_run=true` 권장(초기 검증)

### 3) Production 릴리즈
- 권장: `v1.2.3` 태그 push
- 또는 Actions 수동 실행 (`release=true`, `confirm=RELEASE`)

## 트러블슈팅 체크리스트
1. **Missing required secret**
   - 에러 로그에 표시된 KEY 이름을 `staging`/`production` Environment에 추가
   - iOS는 `IOS_APP_IDENTIFIER`, `APPLE_TEAM_ID`를 먼저 점검
   - Android는 `ANDROID_PACKAGE_NAME`, `ANDROID_VERSION_CODE`, `ANDROID_VERSION_NAME`를 먼저 점검
2. **iOS/Android 폴더 없음**
   - 로컬에서 `npx cap add ios` 또는 `npx cap add android`
   - 이후 `npm run mobile:sync`
3. **build:web 실패**
   - `npm ci` 재실행 후 로컬에서 `npm run build:web:staging` / `npm run build:web:production` 확인
4. **lane 실행 실패**
   - fastlane 환경 변수 이름/Environment 분리(staging vs production) 확인
5. **보안 점검**
   - logs에 secret 값이 찍히지 않는지 확인 (키 이름만 노출되어야 함)

## 로컬 사전 점검
- `npm run build:web`
- `npm run build:web:staging`
- `npm run build:web:production`
- `npm run mobile:sync`
- `bash scripts/mobile/preflight-secrets.sh ios_staging` (값 세팅 환경에서)
- `bash scripts/mobile/preflight-secrets.sh android_staging` (값 세팅 환경에서)
