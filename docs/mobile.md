# Mobile Packaging Guide (Capacitor)

This repo now includes a Capacitor scaffold so the Vite SPA can be packaged as iOS/Android apps.

## 1) What was added

- Capacitor packages in root `package.json`:
  - `@capacitor/core`
  - `@capacitor/cli`
  - `@capacitor/ios`
  - `@capacitor/android`
- Root config: `capacitor.config.ts`
- Native projects:
  - `ios/`
  - `android/`
- Deep link association templates:
  - `/public/.well-known/apple-app-site-association`
  - `/public/.well-known/assetlinks.json`

## 2) Commands

```bash
# Build web bundle for mobile (staging / production)
npm run build:web:staging
npm run build:web:production

# Copy/sync web assets + Capacitor config into iOS/Android
npm run mobile:sync
npm run mobile:sync:staging
npm run mobile:sync:production

# Open native projects
npm run mobile:ios
npm run mobile:android
```

## 3) Local run flow (Xcode / Android Studio)

1. Build and sync:
   - `npm run mobile:sync`
2. iOS:
   - `npm run mobile:ios`
   - In Xcode: select target device/simulator -> press Run.
3. Android:
   - `npm run mobile:android`
   - In Android Studio: wait Gradle sync -> choose device/emulator -> Run.

If web code changes, run `npm run mobile:sync` again before re-running in Xcode/Android Studio.

## 4) Deep links and share links

### Deep link scheme

- Production: `arte://article/:slug`
- Staging: `arte-staging://article/:slug`

### Universal Links / App Links (recommended for shared HTTPS URLs)

- Production URL target: `https://app.arte.example/articles/:slug`
- Staging URL target: `https://staging.app.arte.example/articles/:slug`
- iOS association file path:
  - `https://<your-domain>/.well-known/apple-app-site-association`
- Android association file path:
  - `https://<your-domain>/.well-known/assetlinks.json`

Templates are committed under `/public/.well-known/*`. Replace placeholders before release:

- `TEAM_ID.com.yourcompany.arte` and `TEAM_ID.com.yourcompany.arte.staging`
- `PLAY_APP_SIGNING_SHA256_PRODUCTION`, `PLAY_APP_SIGNING_SHA256_STAGING`
- staging/prod real domains

Deployment note:

- Vite serves `/public` files at site root when deployed.
- So publishing this frontend build automatically serves:
  - `/.well-known/apple-app-site-association`
  - `/.well-known/assetlinks.json`

Native project wiring:

- iOS (`ios/App/App.xcodeproj`):
  - Enable `Associated Domains`
  - Add `applinks:<your-domain>`
- Android (`android/app/src/main/AndroidManifest.xml`):
  - Add `intent-filter` for `https://<your-domain>/articles/*`
  - Enable `android:autoVerify="true"` for App Links

### In-app routing handling guide

At app bootstrap, parse incoming URL and map:

- `/articles/:slug` or `arte://article/:slug` -> open article detail route/screen

Use Capacitor App URL open listener (or equivalent router integration) and navigate by slug.

## 5) App version/build strategy

- Marketing version: align with root `package.json` semver (e.g. `0.1.0` -> `1.0.0` at launch).
- iOS:
  - `CFBundleShortVersionString` = marketing version
  - `CFBundleVersion` = monotonically increasing build number
- Android:
  - `versionName` = marketing version
  - `versionCode` = monotonically increasing integer

Recommended: bump version per release and increment build/code per CI build.

## 6) Staging/Production API URL injection

Mobile uses built web assets, so API base is resolved from Vite env at build time:

- `VITE_API_BASE_URL`

Examples:

```bash
# Staging build
VITE_API_BASE_URL="https://arte-backend-staging.onrender.com" npm run build:web
npm run mobile:sync

# Production build
VITE_API_BASE_URL="https://arte-backend-production.onrender.com" npm run build:web
npm run mobile:sync
```

Do not rely on relative `/api` in mobile production.

## 7) Store-required links and policy notes

- Privacy Policy URL: `https://<your-domain>/legal/privacy`
- Terms URL: `https://<your-domain>/legal/terms`
- Expose both links from app settings/help screen.

Account deletion policy:

- If account features are added, include:
  - in-app deletion start entry point (Settings -> Account -> Delete account)
  - web deletion support URL for store policy compliance
- TODO status in current repo: add when user/account system is introduced.
