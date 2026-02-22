# 19. iOS Phased Release

## 목적

- production 배포 직후 iOS 노출 속도를 제어해 리스크를 줄임
- 자동 lane이 동작하면 CLI로 토글, 불가하면 App Store Connect 수동 fallback 사용

## Fastlane lanes

- `bundle exec fastlane ios ios_enable_phased_release`
- `bundle exec fastlane ios ios_disable_phased_release`

필수 env(이름만):

- `ASC_KEY_ID`
- `ASC_ISSUER_ID`
- `ASC_KEY_BASE64`
- `IOS_APP_IDENTIFIER_PRODUCTION`

옵션:

- `IOS_PHASED_RELEASE_AUTOMATION` (`true`/`false`)
  - `false`면 자동 호출을 스킵하고 수동 안내만 출력

## 자동 토글 동작

- lane은 `deliver` 기반으로 phased release 토글을 시도
- 현재 fastlane/앱 상태에서 자동 토글이 불가능하면 lane은 수동 fallback 안내를 출력
- 민감정보는 출력하지 않음

## 수동 fallback (필수 숙지)

1. App Store Connect 접속
2. 해당 앱 선택
3. `App Store` 탭 이동
4. `Pricing and Availability` (또는 동등 메뉴) 이동
5. `Phased Release` 활성/비활성 토글
6. 저장 후 배포 상태 재확인

## 운영 권장

- 신규 major 릴리즈: phased release ON
- hotfix: 영향 범위에 따라 ON/OFF 판단
- crash 지표 악화 시 즉시 rollout 완화 또는 중단
