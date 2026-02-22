# Apple Store Clickthrough (One-Time Manual Setup)

이 문서는 “콘솔 클릭” 작업을 빠짐없이 수행하기 위한 체크리스트다.  
실제 시크릿 값은 문서에 기록하지 말고, KEY 이름만 사용한다.

## 1) Apple Developer / App Store Connect

- [ ] Apple Developer Program 활성화 상태 확인
- [ ] App ID 생성 (production bundle id)
- [ ] App ID 생성 (staging bundle id)
- [ ] App Store Connect에서 앱 레코드 생성(필요 시 staging/prod 분리)
- [ ] In-App Purchases capability 확인

## 2) Subscription Products

- [ ] Auto-renewable subscription group 생성
- [ ] 월간/연간 product id 생성
- [ ] 가격/지역/현지화 텍스트 입력
- [ ] Review screenshot/metadata 준비
- [ ] 상태가 “Ready to Submit/Test”인지 확인

## 3) Test Accounts & Devices

- [ ] Sandbox tester 계정 생성
- [ ] 테스트 디바이스 로그인 계정 확인
- [ ] TestFlight 내부 테스터 배포 가능 상태 확인

## 4) Server/Webhook

- [ ] App Store Server Notifications V2 URL 등록
- [ ] staging/prod 각각 올바른 webhook URL 기입
- [ ] Test notification 요청 후 backend 처리 로그 확인

## 5) CI/Secrets (GitHub Environments)

Environment: `staging`

- [ ] `APP_STORE_CONNECT_API_KEY_ID`
- [ ] `APP_STORE_CONNECT_API_ISSUER_ID`
- [ ] `APP_STORE_CONNECT_API_KEY_BASE64`
- [ ] `MATCH_GIT_URL`
- [ ] `MATCH_PASSWORD`
- [ ] `APPLE_TEAM_ID`
- [ ] `VITE_API_BASE_URL`

Environment: `production`

- [ ] `APP_STORE_CONNECT_API_KEY_ID`
- [ ] `APP_STORE_CONNECT_API_ISSUER_ID`
- [ ] `APP_STORE_CONNECT_API_KEY_BASE64`
- [ ] `MATCH_GIT_URL`
- [ ] `MATCH_PASSWORD`
- [ ] `APPLE_TEAM_ID`
- [ ] `VITE_API_BASE_URL`

## 6) Final Review

- [ ] 앱 내 Privacy/Terms/Support/Account Deletion 경로 확인
- [ ] Reviewer Notes 템플릿 최신화
- [ ] production 빌드에서 Debug 메뉴 비노출 확인
