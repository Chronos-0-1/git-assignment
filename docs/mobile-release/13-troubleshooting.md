# 13. Troubleshooting (Mobile Release)

## iOS

1. provisioning profile mismatch
- `IOS_APP_IDENTIFIER_*`와 match 저장소 프로파일 대상이 일치하는지 확인합니다.

2. bundle id mismatch
- Fastlane `xcargs`에 `PRODUCT_BUNDLE_IDENTIFIER`가 올바르게 주입되는지 확인합니다.

3. AppIcon set name mismatch
- `IOS_APPICON_NAME_*` 값이 실제 asset set 이름과 일치하는지 확인합니다.
- 기본값: production=`AppIcon`, staging=`AppIcon-Staging`

4. display name 반영 안 됨
- `CFBundleDisplayName`이 `$(APP_DISPLAY_NAME)`인지 확인합니다.

5. match readonly 관련 실패
- 최초 1회는 로컬 mac에서 `ios_match_init` 실행 후, CI에서는 `readonly=true`로 운영합니다.

## Android

1. versionCode already used
- `ANDROID_VERSION_CODE`를 증가시켜 재실행합니다.
- CI에서는 `github.run_number` 사용을 권장합니다.

2. 서비스 계정 권한 부족
- Play Console API access 연결 상태와 서비스 계정 권한을 확인합니다.

3. keystore 경로/비밀번호 오류
- `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`를 확인합니다.

4. track 업로드 정책 오류
- `ANDROID_PLAY_TRACK_*` 값을 `internal`/`closed`/`production` 중 올바르게 설정합니다.

5. package name 불일치
- `ANDROID_PACKAGE_NAME_*`가 Play Console 앱 패키지와 정확히 일치해야 합니다.

## 공통

- 민감정보(키/base64/token)는 로그에 출력하지 않습니다.
- 누락된 env는 값이 아니라 “키 이름”만 보고 보완합니다.
