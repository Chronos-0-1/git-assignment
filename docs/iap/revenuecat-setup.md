# RevenueCat Setup (Capacitor iOS/Android)

## 1) 앱/스토어 준비 (사람 손)

1. App Store Connect에서 iOS 구독 상품 생성
2. Play Console에서 Android 구독 상품 생성
3. iOS Sandbox 테스트 계정, Android License Tester 계정 준비

## 2) RevenueCat 대시보드 준비 (사람 손)

1. RevenueCat 프로젝트 생성
2. iOS 앱/Android 앱 연결
3. Products에 스토어 상품 매핑
4. Entitlement 생성 (`premium` 권장)
5. Offering 생성 (`default` 권장)
6. Offering에 package 추가(월간/연간 등)

## 3) 프론트 환경변수

필수 키:
- `VITE_IAP_ENABLED=1`
- `VITE_RC_API_KEY_IOS`
- `VITE_RC_API_KEY_ANDROID`
- `VITE_RC_ENTITLEMENT_ID` (예: `premium`)
- `VITE_RC_OFFERING_ID` (예: `default`)

호환 키(레거시):
- `VITE_RC_IOS_API_KEY`
- `VITE_RC_ANDROID_API_KEY`

주의:
- SDK key는 public key이지만 콘솔/로그에 출력하지 않습니다.
- 실제 값은 `.env.local` 또는 배포 환경변수에서만 관리합니다.

## 4) 앱 동작 확인 체크리스트

1. 앱에서 `/subscribe` 진입
2. 패키지 가격/이름이 RevenueCat Offering 기준으로 표시되는지 확인
3. 구매 버튼 클릭 시 스토어 결제 플로우 시작
4. 결제 완료 후 Settings의 구독 상태가 `구독 활성`으로 바뀌는지 확인
5. `구매 복원` 버튼으로 상태가 다시 반영되는지 확인
6. `구독 관리` 버튼으로 스토어 관리 화면 이동 확인

## 5) 웹 동작 기준

- 웹에서는 결제 실행이 비활성화되어야 정상입니다.
- Paywall에는 "앱에서만 결제 가능" 안내가 표시되어야 합니다.

## 6) 트러블슈팅

- 패키지가 비어 있음:
  - Offering ID(`VITE_RC_OFFERING_ID`) 확인
  - Offering에 package 연결 여부 확인
  - 상품 전파 지연(스토어/RC 동기화) 확인
- 결제 후 상태가 inactive:
  - Entitlement ID(`VITE_RC_ENTITLEMENT_ID`) 일치 여부 확인
  - RevenueCat에서 entitlement mapping 확인

## 7) 보안 주의

- 금지: purchaseToken/receipt/transaction 원문 로그 출력
- 금지: 민감한 결제 payload를 로컬 저장소에 저장
- 본 단계에서는 UI 상태만 반영하며, 서버 검증/웹훅은 다음 단계에서 추가
