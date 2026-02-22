# Apple Server Notifications V2 Webhook

## Endpoint

- `POST /api/webhooks/apple/app-store-server-notifications`
- Public endpoint (no RBAC)
- App Store Connect에 등록할 URL:
  - `https://<backend-domain>/api/webhooks/apple/app-store-server-notifications`

## App Store Connect 설정

1. App Store Connect 접속
2. App 선택
3. In-App Purchases 또는 App Store Server Notifications 설정 화면 이동
4. Server Notifications V2 URL에 위 endpoint 등록
5. 저장 후 Test Notification 발송

## 처리 흐름

1. `signedPayload` body 수신
2. `SignedDataVerifier`로 top-level JWS 서명 검증 + 디코딩
3. `notificationUUID` 기준으로 `WebhookEvent(provider=APPLE,eventId)` 멱등 저장
4. 필요 시 `signedTransactionInfo`, `signedRenewalInfo` 추가 검증/디코딩
5. `IapTransaction` 업데이트
6. `UserEntitlement` 상태 업데이트

## TEST 알림 처리

- `notificationType=TEST`는 정상 연결 확인용입니다.
- 이 경우 WebhookEvent만 `processed` 처리하고 entitlement 변경은 생략합니다.

## idempotency / retry

- `(provider,eventId)` unique 제약으로 중복 알림은 자동 무시됩니다.
- DB 업데이트 중 오류가 나면 `FAILED`로 기록 후 5xx를 반환하여 Apple 재시도를 유도합니다.

## root certificates

- 인증서 파일 위치:
  - `src/iap/apple/certs/AppleIncRootCertificate.cer`
  - `src/iap/apple/certs/AppleRootCA-G2.cer`
  - `src/iap/apple/certs/AppleRootCA-G3.cer`
- 주기적으로 Apple PKI 공지를 확인하고 교체합니다.

## 보안 주의

- `signedPayload` 원문, 영수증/JWS, 토큰, 키(base64 포함)를 로그에 출력하지 않습니다.
- WebhookEvent payload에는 디코딩된 요약만 저장하고 원문은 저장하지 않습니다.

## 운영 점검

1. (선택) `POST /api/admin/iap/apple/request-test-notification` 호출(admin only)
2. `WebhookEvent`에 `provider=APPLE` 이벤트 생성 확인
3. `processedAt`/`status` 확인
4. entitlement 변경 대상 이벤트는 `IapTransaction`/`UserEntitlement` 반영 확인
