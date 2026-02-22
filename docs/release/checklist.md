# Release Checklist (Code vs Manual)

## 코드로 고정된 항목

- [x] Vite mode 분기 스크립트 (`build:web:staging`, `build:web:production`)
- [x] Capacitor sync 분기 스크립트 (`mobile:sync:staging`, `mobile:sync:production`)
- [x] Android flavor 분기 (`staging`, `production`)
- [x] Android deep link/app link intent-filter
- [x] iOS URL scheme 변수화(`APP_URL_SCHEME`) + display name 변수화(`APP_DISPLAY_NAME`)
- [x] iOS Associated Domains entitlements 파일 포함
- [x] Fastlane staging/prod lane 분기
- [x] GitHub Actions staging/prod env 분기
- [x] `.well-known` 템플릿 파일 포함

## 사람 손으로 해야 하는 항목

- [ ] Apple Developer/App Store Connect:
  - [ ] staging/prod bundle id 등록
  - [ ] Associated Domains capability 활성화
  - [ ] URL scheme 확인
  - [ ] staging 아이콘/이름이 프로덕션과 명확히 구분되는지 확인
- [ ] Google Play Console:
  - [ ] staging/prod applicationId 매칭 앱 생성
  - [ ] Digital Asset Links fingerprint 등록
  - [ ] Internal/Production track 정책 확정
  - [ ] staging 앱 라벨/아이콘 구분 확인
- [ ] 도메인 배포:
  - [ ] `/.well-known/apple-app-site-association` 원문 서빙 확인
  - [ ] `/.well-known/assetlinks.json` 원문 서빙 확인
  - [ ] redirect/캐시 정책 확인

## 릴리즈 직전 확인

- [ ] `npm run build:web:staging && npm run mobile:sync:staging`
- [ ] `npm run build:web:production && npm run mobile:sync:production`
- [ ] staging deep link 수동 테스트
- [ ] production deep link 수동 테스트
