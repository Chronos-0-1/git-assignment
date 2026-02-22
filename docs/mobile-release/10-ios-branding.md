# 10. iOS Branding Split (문서/구조 단계)

## 원칙

이 단계에서는 `.pbxproj` 자동 편집을 하지 않습니다.
(자동 수정은 충돌/깨짐 위험이 높음)

이번 단계는 **문서 + 구조 파일 준비**를 중심으로 하되, 실제 빌드 분기는 Fastlane `xcargs`로 적용합니다.
(`.pbxproj` 자동편집은 계속 금지)

## Bundle ID 전략

- production: `com.yourcompany.arte`
- staging: `com.yourcompany.arte.staging`

## Display Name 전략

- production: `ARTE`
- staging: `ARTE Staging`

## App Icon 전략

- production/staging 각각 별도 AppIcon set 사용 권장
- `ASSETCATALOG_COMPILER_APPICON_NAME`를 configuration별로 분기

## 준비된 구조 파일

- `ios/App/App/Config/production.xcconfig`
- `ios/App/App/Config/staging.xcconfig`
- `ios/App/App/Assets.xcassets/AppIcon-Staging.appiconset` (기본 AppIcon 복제본)

주의: xcconfig는 파일만 추가되어 있으며, Xcode configuration 연결은 선택적 수동 작업입니다.
현재 빌드 분기(번들ID/표시이름/아이콘)는 Fastlane `gym(xcargs: ...)`로 처리합니다.

## 다음 단계(Xcode에서 수동 클릭)

1. `ios/App/App.xcodeproj` 열기
2. Build Settings에서 configuration별 `.xcconfig` 연결
3. Signing & Capabilities에서 Bundle Identifier 확인
4. Display Name / URL scheme 확인
5. AppIcon asset set 분기 적용
