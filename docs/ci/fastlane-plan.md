# Fastlane + CI Hardening Plan

## 1) 트리거 정책

### Staging workflow

- `push main` / `pull_request main`:
  - `build_check`만 실행 (시크릿 불필요)
- `workflow_dispatch`:
  - `release=true`, `confirm=RELEASE`, `platform` 조건 충족 시 release job 실행
  - `dry_run=true`면 `SKIP_UPLOAD=1` 강제

### Production workflow

- `push tags v*`:
  - production release 실행
- `workflow_dispatch`:
  - 동일한 안전 입력 조건(`release`, `confirm`, `platform`, `dry_run`)

## 2) 동시 실행 제어(concurrency)

- Staging release jobs:
  - group: `mobile-staging-release`
- Production release jobs:
  - group: `mobile-production-release`
- `cancel-in-progress: false`

의도:

- 동시에 릴리즈가 눌려도 직렬화되어 버전/업로드 충돌을 줄임

## 3) 버전 정책

### Production (tag 우선)

- tag `v1.2.3` -> version `1.2.3`
- iOS:
  - `IOS_VERSION_NUMBER=1.2.3`
  - `IOS_BUILD_NUMBER=github.run_number`
- Android:
  - `ANDROID_VERSION_NAME=1.2.3`
  - `ANDROID_VERSION_CODE=github.run_number`

### Staging

- build number 중심 운영:
  - iOS build = `github.run_number`
  - Android versionCode = `github.run_number`

## 4) 아티팩트/로그 보존

release job에서 `if: always()`로 업로드:

- iOS:
  - `fastlane/artifacts/ios/<env>/`
  - `fastlane/logs/ios/<env>/`
- Android:
  - `fastlane/artifacts/android/<env>/`
  - `fastlane/logs/android/<env>/`

보관 기간:

- staging 21일
- production 30일

보안:

- `fastlane/tmp`에는 임시 시크릿 파일만 존재
- ensure에서 삭제, 아티팩트 업로드 대상 제외
- Sentry native 업로드 상태 파일:
  - `fastlane/logs/ios/<env>/sentry-dsym-status.txt`
  - `fastlane/logs/android/<env>/sentry-mapping-status.txt`

## 5) Preflight 정책

스크립트: `scripts/mobile/preflight-secrets.sh`

- 누락 시 키 이름만 출력
- 시크릿 값 출력 금지
- `SKIP_UPLOAD=1`일 때 Android는 `PLAY_JSON_KEY_BASE64` 체크를 생략해 build-only를 지원
- Sentry 관련 키(`SENTRY_*`, `VITE_SENTRY_DSN`)는 optional로 취급하며, 누락 시 notice만 출력

## 6) Step Summary 기록

release job별 자동 기록:

- env/platform
- commit sha/tag
- dry_run 여부
- version/build
- API host
- 타깃 식별자(bundle id/application id)
- artifact 이름

## 7) Fastlane 하드닝 포인트

- iOS:
  - `increment_version_number` / `increment_build_number` 적용
  - `ensure`에서 `project.pbxproj` 원복
  - 산출물 저장: `fastlane/artifacts/ios/<env>/`
  - dSYM 업로드: `fastlane-plugin-sentry` (`sentry_upload_dsym`)
- Android:
  - gradle version patch(가능 시) + `ensure` 원복
  - AAB를 `fastlane/artifacts/android/<env>/`로 복사
  - mapping 업로드: `npx sentry-cli upload-proguard` (mapping.txt 탐지 후 업로드)
  - `SKIP_UPLOAD=1`일 때 supply 생략

추가 옵션:

- `SENTRY_NATIVE_UPLOAD_STRICT_PRODUCTION=true` (기본)
  - production에서 dSYM/mapping 업로드 실패 시 lane 실패

## 8) 운영 시나리오

1. dry_run=true로 staging build-only
2. dry_run=false로 staging 업로드
3. production tag 릴리즈
4. 실패 시 summary + artifacts + logs로 원인 분석 후 재시도
5. Sentry 키가 준비되면 동일 파이프라인에서 sourcemap 업로드가 자동 활성화
