# Mobile Variants (Staging / Production)

이 문서는 스토어 운영을 위해 staging/prod를 어떻게 분기하는지 고정 규칙을 정의합니다.

## 1) Frontend build mode

- staging build: `npm run build:web:staging`
- production build: `npm run build:web:production`
- staging sync: `npm run mobile:sync:staging`
- production sync: `npm run mobile:sync:production`

`.env.staging.example`, `.env.production.example`를 기준으로 `VITE_API_BASE_URL`, `VITE_APP_ENV`, `VITE_PUBLIC_WEB_ORIGIN`를 분리합니다.

## 2) Variant matrix

| 구분 | Staging | Production |
|---|---|---|
| iOS Bundle ID | `com.yourcompany.arte.staging` | `com.yourcompany.arte` |
| iOS Display Name | `ARTE Staging` | `ARTE` |
| iOS URL Scheme | `arte-staging://` | `arte://` |
| iOS Associated Domain | `staging.app.arte.example` | `app.arte.example` |
| Android Base App ID | `com.yourcompany.arte` | `com.yourcompany.arte` |
| Android Flavor | `staging` | `production` |
| Android Final applicationId | `com.yourcompany.arte.staging` | `com.yourcompany.arte` |
| Android app_name | `ARTE Staging` | `ARTE` |
| Android URL Scheme | `arte-staging://` | `arte://` |
| Android App Link Host | `staging.app.arte.example` | `app.arte.example` |
| Web origin | `https://staging.app.arte.example` | `https://app.arte.example` |

## 2.1) Icon 분리 전략

- 최소 분기(현재 적용): 앱 이름으로 staging/prod를 즉시 구분 (`ARTE Staging`, `ARTE`)
- 권장 추가:
  - iOS: `ios/App/App/Assets.xcassets/AppIcon.appiconset`에 staging 전용 아이콘 세트 추가
  - Android: `android/app/src/staging/res/mipmap-*`에 staging 전용 아이콘 추가
- 아이콘 자동 생성 스크립트는 팀 아트워크 확정 이후 별도 티켓으로 진행

## 3) Deep link rules

- Custom scheme
  - staging: `arte-staging://article/:slug`
  - production: `arte://article/:slug`
- HTTPS app/universal link
  - staging: `https://staging.app.arte.example/articles/:slug`
  - production: `https://app.arte.example/articles/:slug`
- Preview
  - `https://<host>/preview/articles/:slug?token=...`
  - `arte://preview/articles/:slug?token=...` (scheme 기반 테스트용)

## 4) Well-known files

레포 파일:

- `/public/.well-known/apple-app-site-association`
- `/public/.well-known/assetlinks.json`

운영 규칙:

- 위 경로는 리다이렉트 없이 원문 파일로 응답되어야 합니다.
- `apple-app-site-association`는 `application/json` 또는 `application/pkcs7-mime`로 서빙되도록 설정합니다.
- `assetlinks.json`에는 Play App Signing SHA256 fingerprint를 정확히 넣어야 합니다.

## 5) Release trigger rules

- Staging release: GitHub Actions `mobile-staging.yml` 수동 실행 (`workflow_dispatch`)
- Production release: `v*` 태그 push 또는 `mobile-production.yml` 수동 실행
- `dry_run=true`를 먼저 실행해 build/sync/signing path를 검증한 뒤 실제 업로드를 진행합니다.

## 6) Test commands

### Android App Link

```bash
adb shell am start -W -a android.intent.action.VIEW -d "https://staging.app.arte.example/articles/asteroid-city"
adb shell am start -W -a android.intent.action.VIEW -d "https://app.arte.example/articles/asteroid-city"
```

### Android custom scheme

```bash
adb shell am start -W -a android.intent.action.VIEW -d "arte-staging://article/asteroid-city"
adb shell am start -W -a android.intent.action.VIEW -d "arte://article/asteroid-city"
```

### iOS (Safari / Notes / Terminal opened URL)

- `https://staging.app.arte.example/articles/asteroid-city`
- `https://app.arte.example/articles/asteroid-city`
- `arte-staging://article/asteroid-city`
- `arte://article/asteroid-city`
