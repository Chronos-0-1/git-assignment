# iOS CI Secrets (Staging / Production)

이 문서는 iOS TestFlight 업로드에 필요한 GitHub Environments 키 이름만 정리합니다.
값 자체(토큰/키 원문)는 절대 문서/로그/커밋에 남기지 마세요.

## 1) Environments

- `staging`
- `production`

각 Environment에 동일한 키 이름으로 값만 다르게 넣는 구조를 권장합니다.

## 2) 필수 키

| KEY | Type | 설명 |
|---|---|---|
| `VITE_API_BASE_URL` | Variable or Secret | 웹 번들에서 사용할 API base URL |
| `IOS_APP_IDENTIFIER` | Variable or Secret | iOS bundle identifier |
| `APPLE_TEAM_ID` | Secret | Apple Team ID |
| `APP_STORE_CONNECT_API_KEY_ID` | Secret | App Store Connect API Key ID |
| `APP_STORE_CONNECT_API_ISSUER_ID` | Secret | App Store Connect Issuer ID |
| `APP_STORE_CONNECT_API_KEY_BASE64` | Secret | `.p8` 파일 base64 |
| `MATCH_GIT_URL` | Secret | fastlane match 저장소 URL |
| `MATCH_PASSWORD` | Secret | fastlane match 암호 |

## 3) 선택 키

| KEY | Type | 설명 |
|---|---|---|
| `IOS_WORKSPACE` | Variable | 기본 탐지가 실패할 때 수동 지정 |
| `IOS_SCHEME` | Variable | 기본 `App` 대신 커스텀 scheme 지정 |
| `IOS_PROJECT` | Variable | `.xcodeproj` 경로 수동 지정 |
| `APP_DISPLAY_NAME` | Variable | `ARTE` / `ARTE Staging` 오버라이드 |
| `APP_URL_SCHEME` | Variable | `arte` / `arte-staging` 오버라이드 |
| `MATCH_READONLY` | Variable | CI에서는 `true` 권장 |
| `IOS_BUILD_NUMBER` | Runtime env | 보통 `github.run_number` 사용 |
| `IOS_VERSION_NUMBER` | Runtime env | production 태그(`v1.2.3`) 기반 주입 권장 |
| `MATCH_GIT_BASIC_AUTHORIZATION_BASE64` | Secret | HTTPS + PAT 방식 쓸 때 |
| `MATCH_SSH_PRIVATE_KEY` | Secret | SSH 방식 쓸 때 |

## 4) fail-fast 동작

워크플로우는 `scripts/mobile/preflight-secrets.sh ios_staging|ios_production`를 먼저 실행합니다.
필수 키가 비어 있으면 아래처럼 **키 이름만** 출력하고 즉시 종료합니다.

- `Missing required secrets: IOS_APP_IDENTIFIER, APPLE_TEAM_ID, ...`

시크릿 값은 출력되지 않습니다.

## 5) 보안 원칙

- 시크릿 값을 `echo`, `printenv`, Step Summary에 출력하지 않기
- base64 키를 디코딩하더라도 파일 내용 출력 금지
- `.env.mobile.local`은 로컬 전용, git 커밋 금지
- GitHub Environments에서 staging/prod 분리 유지
