# IAP Verify API

## 목적

모바일 앱에서 결제가 완료된 뒤 `POST /api/iap/verify`를 호출하면, 서버가 Apple/Google 공식 API로 구매를 검증하고 entitlement를 부여합니다.

핵심 흐름:
1. 앱이 스토어 결제 완료 후 검증 payload 전송
2. 서버가 `IapProduct(platform + storeProductId + active)` 조회
3. Apple/Google provider 검증
4. `IapTransaction` 멱등 업데이트 (`PENDING -> VERIFIED/FAILED`)
5. `ProductEntitlement` 매핑 기준으로 `UserEntitlement` upsert
6. `GET /api/me/entitlements`에서 최종 권한 확인

## 단일 진실(Single Source of Truth)

상품 정의는 반드시 DB `IapProduct`를 기준으로 합니다.

- 요청에 전달된 `platform/storeProductId`는 DB에 `active=true`로 등록되어 있어야 함
- provider 검증 결과의 productId도 DB 상품과 일치해야 함
- 앱/스토어/서버 productId 불일치는 즉시 검증 실패 처리

## 엔드포인트

- `POST /api/iap/verify`
- 인증: `Authorization: Bearer <user-session-token>` 필수

요청 body:

```json
{
  "platform": "APPLE",
  "storeProductId": "com.yourcompany.arte.premium.monthly",
  "transactionId": "2000000700000000"
}
```

```json
{
  "platform": "GOOGLE",
  "storeProductId": "premium_monthly",
  "purchaseToken": "token-from-play-billing",
  "packageName": "com.yourcompany.arte"
}
```

성공 응답:

```json
{
  "data": {
    "ok": true,
    "entitlements": [
      {
        "key": "premium",
        "status": "ACTIVE",
        "startedAt": "2026-02-14T07:30:00.000Z",
        "expiresAt": "2026-03-14T07:30:00.000Z"
      }
    ],
    "transaction": {
      "id": "cm7...",
      "platform": "GOOGLE",
      "storeProductId": "premium_monthly",
      "status": "VERIFIED",
      "transactionId": "GPA.0000-0000-0000-00000",
      "purchaseDate": "2026-02-14T07:30:00.000Z",
      "expiresAt": "2026-03-14T07:30:00.000Z",
      "isActive": true
    }
  }
}
```

실패 응답(예):

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "IAP purchase verification failed."
  }
}
```

## Dev Bypass

로컬 개발에서만 `IAP_DEV_BYPASS=1`을 사용할 수 있습니다.

- `NODE_ENV=production` 또는 `APP_ENV=production`이면 bypass는 무조건 무시됩니다.
- 운영 환경에서는 항상 실제 Apple/Google 검증이 수행됩니다.

## 보안 주의

- 구매토큰/영수증/JWS/p8/service-account JSON/base64는 절대 로그에 출력하지 않습니다.
- `IapTransaction.rawPayload`는 최소 메타만 저장합니다.
- 실패 사유는 `verification_rejected` 같은 안전한 요약 문자열만 저장합니다.

## 로컬 검증(curl)

1. 로그인 토큰 발급:

```bash
curl -s -X POST http://127.0.0.1:3001/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"iap-local@example.com","password":"Test1234!!"}'
```

2. verify 호출(예: Google bypass):

```bash
curl -s -X POST http://127.0.0.1:3001/api/iap/verify \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <USER_TOKEN>" \
  -d '{"platform":"GOOGLE","storeProductId":"premium_monthly","purchaseToken":"local-test-token"}'
```

3. entitlement 확인:

```bash
curl -s http://127.0.0.1:3001/api/me/entitlements \
  -H "Authorization: Bearer <USER_TOKEN>"
```
