# 05. Staging/Production Bundle ID Strategy

## 목표

스토어 제출 안정성을 위해 staging/prod 식별자를 분리합니다.

## 1) Android (이번 단계에서 코드 분리)

`android/app/build.gradle` 기준:

- flavor dimension: `env`
- `staging`
  - `applicationIdSuffix ".staging"`
  - `versionNameSuffix "-staging"`
  - app name: `ARTE Staging`
- `production`
  - app name: `ARTE`

권장 최종 패키지:
- production: `com.yourcompany.arte`
- staging: `com.yourcompany.arte.staging`

## 2) iOS (이번 단계는 설계/문서만)

pbxproj 자동 편집은 실패 위험이 높아 이 단계에서는 강제 적용하지 않습니다.

권장 Bundle ID:
- production: `com.yourcompany.arte`
- staging: `com.yourcompany.arte.staging`

## 3) iOS 수동 적용 가이드 (다음 단계에서 실제 적용)

1. Xcode에서 `ios/App/App.xcworkspace` 열기
2. Target `App` 선택
3. Signing & Capabilities 이동
4. Team 설정
5. Bundle Identifier를 환경별로 설정
6. Display Name을 staging에서는 `ARTE Staging`으로 설정
7. URL Scheme을 staging/prod 분리
8. 필요 시 별도 target/scheme 생성 후 CI/Fastlane와 연결

## 4) 운영 규칙

- staging/prod를 같은 Bundle ID로 배포하지 않습니다.
- staging 앱 이름은 사용자 기기에서 즉시 구분 가능해야 합니다.
- iOS 실제 분기 적용은 macOS/Xcode 환경에서 진행합니다.
