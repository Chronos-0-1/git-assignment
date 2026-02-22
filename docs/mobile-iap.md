# Mobile IAP (RevenueCat) Checklist

이 문서는 앱 릴리즈 전에 사람이 직접 확인해야 하는 In-App Subscription 체크리스트입니다.

## 1) 프론트/앱 env

- `VITE_IAP_ENABLED=1`
- `VITE_RC_API_KEY_IOS`
- `VITE_RC_API_KEY_ANDROID`
- `VITE_RC_ENTITLEMENT_ID` (예: `premium` 또는 `pro`)
- `VITE_RC_OFFERING_ID` (예: `default`)

## 2) 백엔드 env (웹훅)

- `backend/.env`: `REVENUECAT_WEBHOOK_AUTH`
- RevenueCat webhook 헤더 값은 `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`
- 앱 로그인 후 RevenueCat appUserID는 `u_<userId>` 규칙으로 고정

## 3) iOS (Xcode 사람 손 작업)

- `ios/App/App.xcworkspace` 열기
- Target `App` > Signing & Capabilities
- `In-App Purchase` capability 추가
- StoreKit 설정(상품, Subscription Group)은 App Store Connect와 일치 확인
- Sandbox 테스트 계정으로 실기기 구매/복원 테스트

## 4) Android (사람 손 작업)

- `android/app/src/main/AndroidManifest.xml`의 `activity` `launchMode`가 `singleTop` 또는 `standard`인지 확인
- Play Console의 테스트 계정(license testers) 설정
- Internal/Closed track에서 테스트 빌드로 구매/복원 확인

## 5) RevenueCat Dashboard (사람 손 작업)

- iOS/Android 앱 연결
- Products 매핑
- Entitlement 생성 (`premium` 또는 팀 표준 ID)
- Offering 생성 (`default` 권장) + package 연결
- Webhook URL 등록: `https://<API_HOST>/api/webhooks/revenuecat`
- Webhook Authorization header 등록: `Bearer <REVENUECAT_WEBHOOK_AUTH>`

## 6) 검증 포인트

- 웹 브라우저에서는 결제 버튼이 크래시 없이 비활성 안내로 동작
- 네이티브 앱에서 `구독하기` 시 스토어 결제 창 진입
- `구매 복원` 후 구독 상태(`isPro`) 갱신
- 동일 webhook `event.id` 재전송 시 DB 중복 생성 없음
