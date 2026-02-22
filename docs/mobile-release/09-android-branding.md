# 09. Android Branding Split (staging / production)

## 현재 분기 방식

`android/app/build.gradle`의 `productFlavors` 기준:

- `staging`
  - `applicationIdSuffix ".staging"`
  - `versionNameSuffix "-staging"`
  - app name: `ARTE Staging`
- `production`
  - app name: `ARTE`

## 아이콘 분리(안전한 방식)

아래 flavor 전용 리소스 폴더를 사용합니다:

- `android/app/src/staging/res/`
- `android/app/src/production/res/`

여기에 `mipmap-*` 아이콘을 추가하면 `src/main/res`를 override합니다.
폴더가 비어 있어도 기본 `main` 리소스로 빌드되므로 빌드는 깨지지 않습니다.

## 패키지명 전략

- staging: `com.yourcompany.arte.staging`
- production: `com.yourcompany.arte`

실제 package name은 environment 변수로 주입합니다:
- `ANDROID_PACKAGE_NAME_STAGING`
- `ANDROID_PACKAGE_NAME_PRODUCTION`

## 운영 전략

- 보통 Play Internal 테스트는 staging 패키지로 분리 운영 권장
- production 패키지는 태그 릴리즈에서만 업로드 권장
