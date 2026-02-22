# Google Play Clickthrough (One-Time Manual Setup)

이 문서는 Google Play Internal Testing/심사 준비를 위한 수동 체크리스트다.

## 1) Play Console App Setup

- [ ] production applicationId로 앱 생성
- [ ] staging applicationId(별도 앱 또는 flavor) 전략 확인
- [ ] App signing 설정 완료
- [ ] Internal testing 트랙 생성

## 2) Subscription Setup

- [ ] 월간/연간 subscription product 생성
- [ ] 각 product에 base plan 생성
- [ ] base plan id를 프론트 env와 일치시킴
- [ ] 테스트 국가/가격 설정
- [ ] 활성화 상태 확인

## 3) Tester / License Testing

- [ ] Internal testing 테스터 그룹 추가
- [ ] License testing 계정 추가
- [ ] 테스트 APK/AAB 업로드 후 설치 확인

## 4) RTDN / Backend (TODO 포함)

- [ ] Pub/Sub topic 생성
- [ ] Play Console API access 연결
- [ ] push subscription(OIDC) 구성
- [ ] backend `/api/webhooks/google/rtdn` endpoint 연결
- [ ] RTDN test message 수신 확인
- [ ] RTDN 운영 모니터링 TODO 정리

## 5) CI/Secrets (GitHub Environments)

Environment: `staging`

- [ ] `PLAY_JSON_KEY_BASE64`
- [ ] `ANDROID_KEYSTORE_BASE64`
- [ ] `ANDROID_KEYSTORE_PASSWORD`
- [ ] `ANDROID_KEY_ALIAS`
- [ ] `ANDROID_KEY_PASSWORD`
- [ ] `STAGING_ANDROID_APPLICATION_ID`
- [ ] `VITE_API_BASE_URL`

Environment: `production`

- [ ] `PLAY_JSON_KEY_BASE64`
- [ ] `ANDROID_KEYSTORE_BASE64`
- [ ] `ANDROID_KEYSTORE_PASSWORD`
- [ ] `ANDROID_KEY_ALIAS`
- [ ] `ANDROID_KEY_PASSWORD`
- [ ] `PROD_ANDROID_APPLICATION_ID`
- [ ] `VITE_API_BASE_URL`

## 6) Final Review

- [ ] 앱 내 Privacy/Terms/Support/Account Deletion 링크 확인
- [ ] 웹 계정 삭제 페이지(`/account/delete`) 링크가 공개 접근 가능한지 확인
- [ ] production에서 DEV/debug 기능이 노출되지 않는지 확인
