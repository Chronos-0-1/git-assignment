# Mobile Release Runbook

## 0) 표준 원칙

- 처음 릴리즈는 반드시 `dry_run=true`로 build-only 검증부터 수행
- staging 성공 후 production 승격
- 시크릿 값은 로그/요약/아티팩트에 절대 포함하지 않음
- Sentry 관측 키가 없어도 릴리즈 자체는 진행 가능(관측만 스킵)

## 1) Workflow 트리거

### Staging

- `push main` / `pull_request main`: `build_check`만 실행
- `workflow_dispatch`: `release_ios`/`release_android` 실행 가능

필수 입력:

- `release=true`
- `confirm=RELEASE`
- `platform=ios | android | both`
- `dry_run=true | false`

### Production

- `push tags v*` (예: `v1.2.3`): production 릴리즈 실행
- `workflow_dispatch`: 수동 실행 가능

필수 입력(수동):

- `release=true`
- `confirm=RELEASE`
- `platform=ios | android | both`
- `dry_run=true | false`

## 2) 권장 실행 순서

1. `npm run mobile:doctor`
2. `npm run lint && npm run build`
3. staging 수동 릴리즈 `dry_run=true`
4. 누락/오류 수정
5. staging 수동 릴리즈 `dry_run=false`
6. staging 검증 완료 후 production 진행
7. production은 `v1.2.3` 태그 push 또는 수동 dispatch

## 3) 버전/빌드 정책

### Production (tag 기반 고정)

- 태그: `v1.2.3` -> 버전 `1.2.3`
- iOS:
  - `IOS_VERSION_NUMBER=1.2.3`
  - `IOS_BUILD_NUMBER=github.run_number`
- Android:
  - `ANDROID_VERSION_NAME=1.2.3`
  - `ANDROID_VERSION_CODE=github.run_number`

### Staging

- 버전명 고정 업데이트 대신 run number 중심
- iOS build / Android versionCode는 `github.run_number` 사용

## 4) 동시 실행 방지

- Staging release jobs:
  - concurrency group: `mobile-staging-release`
- Production release jobs:
  - concurrency group: `mobile-production-release`
- `cancel-in-progress: false`로 기존 배포를 취소하지 않고 대기

## 5) 산출물/로그 아티팩트

릴리즈 job은 항상 아티팩트를 업로드합니다 (`if: always()`):

- iOS:
  - `fastlane/artifacts/ios/<env>/` (`.ipa`, 가능 시 dSYM 포함)
  - `fastlane/logs/ios/<env>/`
- Android:
  - `fastlane/artifacts/android/<env>/` (`.aab`)
  - `fastlane/logs/android/<env>/`

보관 기간:

- staging: 21일
- production: 30일

주의:

- `fastlane/tmp`의 임시 키 파일은 항상 삭제되며 업로드 대상에서 제외
- Sentry native 업로드 상태 파일:
  - `fastlane/logs/ios/<env>/sentry-dsym-status.txt`
  - `fastlane/logs/android/<env>/sentry-mapping-status.txt`

## 6) Step Summary 확인 항목

각 release job은 `GITHUB_STEP_SUMMARY`에 자동 기록:

- env / platform
- commit sha / tag
- dry_run 여부
- iOS version/build 또는 Android versionName/versionCode
- API host
- Sentry release / sourcemap / dSYM / mapping 상태
- 업로드 타깃 식별자(bundle id / package name)
- artifact 이름

## 7) 실패 대응 가이드

1. preflight missing keys
   - 메시지: `Missing required secrets: ...`
   - 조치: GitHub Environments 값 보완
2. 버전/빌드 중복
   - iOS build number, Android versionCode 중복 확인
3. Play 403
   - Service Account 권한/Play API access 연동 확인
4. Apple 인증 문제
   - API key 권한, match 설정, bundle id 매칭 확인
5. 네트워크/일시 장애
   - 실패 로그 + 아티팩트 확인 후 동일 조건 재실행
6. Sentry 미설정
   - preflight notice로 “sourcemap upload skipped”가 출력될 수 있음
   - 앱 배포는 가능, 관측만 제한됨

## 8) 릴리즈 후 체크리스트

- [ ] TestFlight에 새 빌드 표시 확인
- [ ] Play internal track에 새 AAB 반영 확인
- [ ] 앱 실행 후 API base URL 동작 확인(헬스/기본 API)
- [ ] 딥링크 `arte://article/:slug` 동작 확인

## 9) Hotfix 태그 정책

- 기본 규칙: `v<major>.<minor>.<patch>`
- `v1.2.3-hotfix.1` 규칙은 팀 정책 합의 후 도입 (TODO)
