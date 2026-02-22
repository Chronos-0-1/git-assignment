# RevenueCat Webhooks (Server Entitlement Source of Truth)

## 목적

RevenueCat webhook 이벤트를 backend에서 인증/멱등 처리하고,
`SubscriptionEntitlement` 테이블을 서버 기준 권한 상태로 갱신합니다.

- 수신 엔드포인트: `POST /api/webhooks/revenuecat`
- 인증 방식: `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>` 고정 비교
- 멱등성: `(provider, eventId)` unique (`WebhookEvent`)

## 환경변수

- `REVENUECAT_WEBHOOK_AUTH`
- `REVENUECAT_ENTITLEMENT_ID` (기본 `premium`)
- `REVENUECAT_SECRET_API_KEY` (선택, 현재 webhook 처리에는 미사용)

주의:

- `Authorization` 값, API Key, 영수증/구매토큰 같은 민감정보를 로그에 출력하지 않습니다.
- webhook 인증값은 문서/이슈/채팅에 원문 공유하지 않습니다.

## 동작 요약

1. `Authorization` 헤더(`Bearer <secret>`) 검증 실패 시 `401`
2. payload 파싱 실패 시 `400`
3. `event.id`가 이미 `PROCESSED`면 `200 { data: { ok: true, duplicate: true } }`
4. 신규/재처리 가능한 이벤트는 `SubscriptionEntitlement` upsert
5. 성공 시 `WebhookEvent.status=PROCESSED`, 실패 시 `FAILED` + `500` (재시도 유도)

## RevenueCat 대시보드 설정

- Webhooks URL: `https://<YOUR_API_HOST>/api/webhooks/revenuecat`
- Authorization header value: `Bearer ${REVENUECAT_WEBHOOK_AUTH}`
- staging/prod 분리 운영 시:
  - staging 앱 -> staging API URL
  - production 앱 -> production API URL

## 로컬 테스트 (멱등성)

서버 실행 후:

```bash
cd backend
npm run dev
```

### 1) 정상 이벤트

```bash
curl -i -X POST "http://127.0.0.1:3001/api/webhooks/revenuecat" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer your-local-secret" \
  --data-raw '{
    "api_version": "1.0",
    "event": {
      "id": "rc_evt_local_001",
      "type": "INITIAL_PURCHASE",
      "app_user_id": "user_123",
      "entitlement_ids": ["premium"],
      "product_id": "com.yourcompany.arte.premium.monthly",
      "store": "APP_STORE",
      "environment": "SANDBOX",
      "event_timestamp_ms": 1739443200000,
      "expiration_at_ms": 1739529600000
    }
  }'
```

### 2) 동일 payload 재전송 (중복)

위와 동일 요청을 한 번 더 보내면 `duplicate: true` 응답이어야 합니다.

### 3) 인증 실패

```bash
curl -i -X POST "http://127.0.0.1:3001/api/webhooks/revenuecat" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer wrong" \
  --data-raw '{"event":{"id":"x","app_user_id":"u"}}'
```

기대 결과: `401`

## 운영 점검 포인트

- `GET /api/admin/webhook-events?provider=revenuecat`
- `GET /api/admin/entitlements?appUserId=<id>`

위 두 화면/엔드포인트로 처리 상태와 entitlement 반영 여부를 확인합니다.

## TODO (엔드유저 `/me` 연동)

현재 구현은 RevenueCat `app_user_id` 기준의 서버 entitlement 저장소를 먼저 고정한 상태입니다.

- 다음 단계에서 로그인 세션 사용자(`User.id`)와 `app_user_id` 매핑 전략을 확정합니다.
- 확정 후 `/api/me/entitlements`를 `SubscriptionEntitlement`와 동기화하거나 통합 조회하도록 확장합니다.
