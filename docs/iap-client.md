# IAP Client Flow (Frontend)

## 목적

프론트에서 아래 흐름을 안정적으로 연결한다.

1. 로그인/회원가입 후 세션 토큰 저장
2. RevenueCat `customerInfo.entitlements` 조회
3. premium entitlement 유무에 따라 paywall 게이팅
4. 구매/복원 성공 시 entitlement 상태를 즉시 갱신하여 unlock

## 런타임 흐름

```text
App start
  -> tokenStorage.getToken()
  -> token 있으면 /api/me
       -> 성공: authenticated
       -> 실패(401): token clear + logged out

Authenticated
  -> RevenueCat getCustomerInfo()
  -> hasEntitlement("premium") 평가
       -> true: 콘텐츠 표시
       -> false: Paywall 표시

Paywall action
  -> RevenueCat purchase / restore
  -> 성공 시 getCustomerInfo() force refresh
  -> premium ACTIVE면 콘텐츠 unlock
```

## DEV 테스트

### Backend

- RevenueCat Sandbox(Apple) / License Tester(Android) 계정을 사용한다.
- 본 단계는 서버 `/api/iap/verify` 의존 없이 앱 entitlement만으로 동작한다.

### Frontend

- `.env` 또는 실행 env에 RevenueCat 키/entitlement/offering 값을 설정한다.
- `/subscribe` 또는 게이팅된 콘텐츠의 Paywall에서 구매/복원 동작을 확인한다.

## Production 안전 규칙

- production 빌드에서는 `VITE_ENABLE_DEV_IAP=0` 유지
- 세션 토큰/비밀번호/구매토큰/영수증을 콘솔에 출력하지 않는다.
- API 호출은 모두 `src/lib/apiClient.ts` 경유로 수행한다.

## 다음 단계(9.2)

- 서버 entitlement 동기화(`/api/iap/verify`, 웹훅) 연결
- RevenueCat 이벤트와 백엔드 entitlement를 일관되게 맞추는 검증 흐름 추가
