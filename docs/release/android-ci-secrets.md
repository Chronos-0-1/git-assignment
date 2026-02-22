# Android CI Secrets (Staging / Production)

이 문서는 Android Play 업로드용 GitHub Environments 키 이름만 정리합니다.
값 자체(서비스계정 JSON, keystore/base64, 비밀번호)는 절대 문서/로그/커밋에 남기지 마세요.

## 1) Environments

- `staging`
- `production`

## 2) 필수 키

| KEY | Type | 설명 |
|---|---|---|
| `VITE_API_BASE_URL` | Variable or Secret | 프론트 빌드 시 API base URL |
| `ANDROID_BASE_APPLICATION_ID` | Variable | 기본 applicationId (`com.yourcompany.arte`) |
| `ANDROID_PACKAGE_NAME` | Variable or Secret | Play 앱 package name (`applicationId`) |
| `ANDROID_VERSION_CODE` | Runtime env | 증가하는 정수, 보통 `github.run_number` |
| `ANDROID_VERSION_NAME` | Runtime env | 예: `0.0.0-staging.123`, `1.2.3` |
| `ANDROID_KEYSTORE_BASE64` | Secret | keystore 파일 base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Secret | keystore 비밀번호 |
| `ANDROID_KEY_ALIAS` | Secret | key alias |
| `ANDROID_KEY_PASSWORD` | Secret | key 비밀번호 |
| `PLAY_JSON_KEY_BASE64` | Secret | Play service account JSON base64 |

## 3) 선택 키

| KEY | Type | 설명 |
|---|---|---|
| `ANDROID_PROJECT_DIR` | Variable | 기본 `android` |
| `ANDROID_STAGING_FLAVOR` | Variable | flavor 사용할 때 |
| `ANDROID_PRODUCTION_FLAVOR` | Variable | flavor 사용할 때 |
| `ANDROID_BUILD_TYPE` | Variable | 기본 `Release` |
| `PLAY_VALIDATE_ONLY` | Variable | `true`면 validate only |
| `ANDROID_SUPPLY_TRACK` | Variable | 기본 `internal` |
| `ANDROID_STAGING_APP_ID_SUFFIX` | Variable | 기본 `.staging` |
| `STAGING_ANDROID_APPLICATION_ID` | Variable | `ANDROID_PACKAGE_NAME` fallback |
| `PROD_ANDROID_APPLICATION_ID` | Variable | `ANDROID_PACKAGE_NAME` fallback |

## 4) fail-fast 동작

워크플로우는 `scripts/mobile/preflight-secrets.sh android_staging|android_production`를 실행합니다.
필수 키가 없으면 **키 이름만** 출력하고 즉시 종료합니다.

예:
- `Missing required secrets: ANDROID_PACKAGE_NAME, ANDROID_VERSION_CODE, ...`

## 5) 보안 원칙

- base64 원문을 `echo`로 출력하지 않기
- 디코딩 파일 내용을 로그로 출력하지 않기
- 시크릿은 GitHub Environments 및 로컬 비밀 파일에만 저장
- `.env.mobile.local`은 절대 커밋 금지
