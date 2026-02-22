# 07. Android Play Internal (AAB + supply)

## 이 단계에서 필요한 GitHub Secrets/Vars (이름만)

- `VITE_API_BASE_URL`
- `PLAY_JSON_KEY_BASE64`
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
- `ANDROID_PACKAGE_NAME_STAGING`
- `ANDROID_PACKAGE_NAME_PRODUCTION`
- `ANDROID_PLAY_TRACK_STAGING`
- `ANDROID_PLAY_TRACK_PRODUCTION`
- `ANDROID_RELEASE_STATUS` (선택, 기본 `completed`)
- `ANDROID_VERSION_CODE` (선택, 기본 `github.run_number`/timestamp)
- `ANDROID_VERSION_NAME` (선택, 기본 `1.0.0`)

## lane 구성

- `android_staging_internal`
  - `prepare_web_android(mode: "staging")`
  - flavor가 있으면 `bundleStagingRelease`, 없으면 `bundleRelease`
  - 최신 AAB 탐색 후 `supply(track: "internal")`
- `android_production_internal`
  - 동일 흐름, production package name + production mode 사용

## 사람이 해야 하는 최소 작업(사전 1회)

1. Play Console 앱 생성
2. Internal testing track 활성화
3. Google Cloud 서비스 계정 생성
4. Play Console API access에서 서비스 계정 권한 연결
5. 업로드용 keystore 생성 및 안전 보관
6. package name이 Play Console 앱과 정확히 일치하는지 확인

## 로컬 1회 실행 가이드

```bash
npm ci
npm run mobile:sync:android:staging
bundle exec fastlane android android_staging_internal
```

## GitHub Actions 실행

- Workflow: `.github/workflows/android-play-internal-staging.yml`
- Trigger: `workflow_dispatch`

## 흔한 오류

1. `version code ... has already been used`
- `ANDROID_VERSION_CODE`를 증가된 값으로 재실행

2. `The caller does not have permission`
- 서비스 계정 권한/Play API access 연결 상태 확인

3. signingConfigs 또는 keystore 경로 오류
- `ANDROID_KEYSTORE_PATH`/`ANDROID_KEYSTORE_*` 값 확인
- base64가 유효한 keystore인지 확인

## 보안 원칙

- base64/키/토큰 원문 출력 금지
- 임시 파일(`android/app/.secrets/*`)은 커밋 금지
- 실패 메시지는 누락된 키 이름만 출력
