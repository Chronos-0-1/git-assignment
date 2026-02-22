# 04. Capacitor Platforms + Env Modes

## 목적

이 문서는 Capacitor iOS/Android 프로젝트를 staging/production 모드로 안전하게 동기화하는 기준 절차를 고정합니다.

## 1) 사전 준비

- Node.js 20+
- 루트 의존성 설치: `npm ci`
- iOS 개발(macOS만): Xcode, CocoaPods
- Android 개발: Android Studio, Android SDK

## 2) Capacitor 기본 설정

- `capacitor.config.ts`
  - `appId`: `com.yourcompany.arte`
  - `appName`: `ARTE`
  - `webDir`: `dist`

## 3) 플랫폼 폴더

- Android: `android/`
- iOS: `ios/`

플랫폼 폴더가 없다면 아래를 로컬에서 1회 실행합니다.

```bash
npx cap add android
npx cap add ios
```

## 4) 모드별 빌드/동기화

### Staging

```bash
npm run build:web:staging
npm run mobile:sync:android:staging
# macOS only
npm run mobile:sync:ios:staging
```

### Production

```bash
npm run build:web:production
npm run mobile:sync:android:production
# macOS only
npm run mobile:sync:ios:production
```

## 5) IDE 열기

```bash
npm run mobile:open:android
npm run mobile:open:ios
```

## 6) CI/Linux 운영 원칙

- Linux CI에서는 iOS sync를 수행하지 않습니다.
- Linux CI에서는 Android sync만 수행합니다.
- iOS sync/build는 macOS runner에서만 실행합니다.

## 7) 자주 발생하는 문제

1. `webDir not found`
- 원인: `dist/` 미생성
- 해결: 먼저 `npm run build:web:staging` 또는 `npm run build:web:production`

2. 모바일에서 API 호출 실패
- 원인: `VITE_API_BASE_URL` 누락 또는 잘못된 mode 빌드
- 해결: mode별 스크립트로 다시 빌드 후 sync

3. iOS sync 실패 (Linux)
- 원인: CocoaPods/Xcode 부재
- 해결: macOS에서만 `mobile:sync:ios:*` 실행
