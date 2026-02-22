# Deep Links

## v1 (current): custom scheme
- `arte://article/:slug`
- `arte://magazine/:slug`

v1에서는 커스텀 스킴을 기준으로 앱 라우팅을 처리합니다.  
공유는 OG 안정성을 위해 `/share/*` URL을 사용하고, landing 페이지의 `앱에서 열기` 버튼이 위 스킴으로 연결됩니다.

## Web canonical routes
- `https://<PUBLIC_WEB_ORIGIN>/articles/:slug`
- `https://<PUBLIC_WEB_ORIGIN>/magazines/:slug`

## Slug policy
- `^[a-z0-9-]{1,80}$`
- 잘못된 slug/path는 앱에서 안전하게 홈 또는 404 fallback 처리

## Frontend routing
- Incoming URL parsing: `src/mobile/deeplink.ts`
- Native listener + cold start handling: `src/mobile/deeplinkListener.ts`
- Backward compatible wrapper: `src/mobile/deepLinks.ts`

## iOS setup
- URL scheme: `ios/App/App/Info.plist` (`CFBundleURLTypes`)
- Associated Domains: `ios/App/App/App.entitlements`
  - `applinks:app.arte.example`
  - `applinks:staging.app.arte.example`

## Android setup
- Intent filters: `android/app/src/main/AndroidManifest.xml`
  - custom scheme hosts: `article`, `magazine`
  - app links path prefixes: `/articles/`, `/magazines/`, `/preview/`

## v2 (planned): Universal Links / App Links
- iOS/Android에서 `https://<PUBLIC_WEB_ORIGIN>/articles/:slug` 클릭 시 앱이 직접 열리도록 확장
- prerequisite:
  - iOS Associated Domains
  - Android intent-filter `autoVerify`
  - `.well-known` 배포

## .well-known hosting
- `public/.well-known/apple-app-site-association`
- `public/.well-known/assetlinks.json`
- `public/apple-app-site-association` (root fallback)

These files must be served on the web origin domain (not API domain).

## Test commands

iOS simulator:
```bash
xcrun simctl openurl booted "arte://article/asteroid-city-layered-worlds"
xcrun simctl openurl booted "arte://magazine/arte-cinema-issue-01"
xcrun simctl openurl booted "https://app.arte.example/articles/asteroid-city-layered-worlds"
xcrun simctl openurl booted "https://app.arte.example/magazines/arte-cinema-issue-01"
```

Android:
```bash
adb shell am start -a android.intent.action.VIEW -d "arte://article/asteroid-city-layered-worlds"
adb shell am start -a android.intent.action.VIEW -d "arte://magazine/arte-cinema-issue-01"
adb shell am start -a android.intent.action.VIEW -d "https://app.arte.example/articles/asteroid-city-layered-worlds"
adb shell am start -a android.intent.action.VIEW -d "https://app.arte.example/magazines/arte-cinema-issue-01"
adb shell pm get-app-links com.yourcompany.arte
```
