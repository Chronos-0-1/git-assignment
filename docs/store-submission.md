# Store Submission Readiness v1 (P0)

이 문서는 App Store / Play Store 심사에서 리젝이 잦은 항목을 제출 직전에 빠르게 점검하기 위한 체크리스트입니다.

## One-time Setup (사람 손 1회)

### iOS (App Store Connect / Apple Developer)

- [ ] 앱 등록, Bundle ID, Capability(필요 항목) 정합성 확인
- [ ] Privacy Policy URL 입력
- [ ] Terms of Service URL 입력
- [ ] Support URL 입력
- [ ] Reviewer 계정/테스트 방법 준비
- [ ] 구독 상품 설명/가격/메타데이터 입력
- [ ] 계정 삭제 가능 동선을 Review Notes에 명시
- [ ] Privacy Manifest(Xcode 경고) 점검
- [ ] 사용 SDK(Sentry/RevenueCat/Capacitor)의 manifest 대응 버전 점검

입력 위치 메모:

- App Store Connect -> App Information -> Privacy Policy URL
- App Store Connect -> App Information -> Support URL
- App Store Connect -> In-App Purchases -> Subscription metadata/review notes
- App Store Connect -> Version -> App Review Information (테스트 계정/재현 경로)

### Android (Play Console)

- [ ] 앱 등록, 패키지명, 내부 테스트 트랙 설정
- [ ] Data Safety 폼 작성
- [ ] Delete Account URL 입력
- [ ] Privacy Policy URL 입력
- [ ] 앱 콘텐츠 등급/타깃 연령/광고 여부 입력
- [ ] 테스트 계정/테스트 절차 문서화

입력 위치 메모:

- Play Console -> App content -> Privacy policy
- Play Console -> App content -> Data safety
- Play Console -> App content -> Account deletion -> Delete Account URL
- Play Console -> Testing -> Internal testing (빌드 검증)

## Every Release (매 릴리즈)

- [ ] 앱 내 Settings에서 다음 항목이 쉽게 보이는지 확인
- [ ] `Privacy Policy`
- [ ] `Terms of Service`
- [ ] `Contact/Support`
- [ ] `Account Deletion`
- [ ] `Restore Purchases`
- [ ] `App Version`
- [ ] Paywall에 다음 항목이 모두 노출되는지 확인
- [ ] `Restore Purchases` 버튼
- [ ] `Privacy`/`Terms` 링크
- [ ] 자동갱신/관리 위치 안내 문구
- [ ] 외부 결제 유도 링크/문구가 없는지 확인

## In-app Compliance Path

- Account deletion 시작 경로:
  - `Settings -> Account -> Delete Account`
- Restore purchases 경로:
  - `Settings -> Subscription -> 구매 복원`
  - Paywall 내 `구매 복원`
- Manage subscription 경로:
  - iOS: `https://apps.apple.com/account/subscriptions`
  - Android: `https://play.google.com/store/account/subscriptions`

## Web URL Compliance Path

- Delete Account URL (Play Console 용): `/delete-account`
- Privacy URL: `/privacy` (또는 `/legal/privacy`)
- Terms URL: `/terms` (또는 `/legal/terms`)
- Support URL: `/support`

## SPA Direct URL Access

SPA 호스팅에서는 직접 경로 접근 시 서버 rewrite가 필요합니다.

- 예시:
  - `/* -> /index.html` rewrite
- 대상 경로:
  - `/privacy`, `/terms`, `/support`, `/delete-account`

## iOS Privacy Manifest check (current repo)

- 확인 결과:
  - `ios/App/App/PrivacyInfo.xcprivacy` 파일 미존재
  - iOS SPM 의존성에서 확인된 주요 SDK:
    - `SentryCapacitor`
    - `RevenuecatPurchasesCapacitor`
    - `Capacitor*` plugins
- 제출 전 TODO:
  - [ ] Xcode build warning에서 required reason API/manifest 경고 확인
  - [ ] 필요한 경우 `PrivacyInfo.xcprivacy` 추가
  - [ ] SDK 버전 업데이트로 manifest 포함 여부 확인

## Final pre-submit smoke

- [ ] 웹 브라우저에서 `/privacy`, `/terms`, `/support`, `/delete-account` 직접 접근 성공
- [ ] 앱에서 계정 삭제 요청 화면 진입 성공
- [ ] 앱에서 Restore Purchases 실행 시 크래시 없음
- [ ] Review Notes에 로그인/구독/삭제 경로 기재 완료
- [ ] Data Safety / Privacy Label 항목 최신 상태 반영
