# 14. Deep Links + Share Links

## 링크 표준

- 공유 링크(기본): `https://<PUBLIC_APP_DOMAIN>/articles/:slug`
- 커스텀 스킴(fallback): `arte://article/:slug`
- 보조 경로 허용:
  - `https://<PUBLIC_APP_DOMAIN>/article/:slug`
  - `https://<PUBLIC_APP_DOMAIN>/preview/articles/:slug?token=...`
  - `https://<PUBLIC_APP_DOMAIN>/auth/magic?token=...`

## 프론트 구현 위치

- URL 파싱: `src/lib/deepLinking.ts`
- 네이티브 이벤트 핸들러: `src/mobile/deepLinks.ts`
- 앱 연결: `src/App.tsx`
- 공유 URL 헬퍼: `src/lib/shareLinks.ts`

## iOS Universal Links

호스팅 파일(둘 다 200 응답 권장):
- `/.well-known/apple-app-site-association`
- `/apple-app-site-association`

앱 쪽 설정(사람 손):
1. Apple Developer에서 도메인 연동 가능 Bundle ID 준비
2. Xcode > Signing & Capabilities > Associated Domains 추가
3. `applinks:<PUBLIC_APP_DOMAIN>` 등록
4. 앱 재설치 후 Safari 링크로 동작 확인

## Android App Links

호스팅 파일:
- `/.well-known/assetlinks.json`

앱 쪽 설정:
1. `android:autoVerify="true"` intent-filter 유지
2. `host`/`pathPrefix`가 실제 공유 링크 경로와 일치해야 함
3. Play App Signing SHA-256 fingerprint를 `assetlinks.json`에 반영

## 검증 (배포 전 필수)

```bash
npm run validate:deeplinks
```

- `TODO_REPLACE_*` placeholder가 남아 있으면 실패하도록 설계됨
- 도메인 배포 후 실제 URL에서 200 확인:
  - `https://<PUBLIC_APP_DOMAIN>/.well-known/apple-app-site-association`
  - `https://<PUBLIC_APP_DOMAIN>/.well-known/assetlinks.json`

## 참고

- reverse proxy 환경이라면 `/.well-known/*`를 backend/static으로 라우팅해도 됨
- 현재 레포는 Vite `public/` 기반 제공을 기본 경로로 사용
