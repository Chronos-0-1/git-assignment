# RevenueCat Webhook Quick Guide

기본 상세 문서: `backend/docs/iap/revenuecat-webhooks.md`

## Endpoint

- `POST /api/webhooks/revenuecat`
- 인증 헤더: `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`

## 최소 payload

```json
{
  "api_version": "1.0",
  "event": {
    "id": "rc_evt_sample_001",
    "type": "INITIAL_PURCHASE",
    "app_user_id": "u_user_123",
    "entitlement_ids": ["pro"]
  }
}
```

`app_user_id`가 `u_<userId>` 형식이면 서버는 `UserEntitlement`도 함께 갱신합니다.
형식이 다르면 webhook 이벤트는 저장되지만 사용자 entitlement 연결은 건너뜁니다.

## 로컬 멱등 확인

1. 같은 `event.id`로 두 번 POST
2. 응답은 둘 다 `200`
3. 두 번째 응답은 `duplicate: true`
4. `WebhookEvent`는 `(provider, eventId)` unique로 1개만 유지

```bash
curl -i -X POST "http://127.0.0.1:3001/api/webhooks/revenuecat" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_SECRET>" \
  --data-raw '{"api_version":"1.0","event":{"id":"rc_evt_sample_001","type":"INITIAL_PURCHASE","app_user_id":"u_user_123","entitlement_ids":["pro"]}}'
```

```bash
curl -i -X POST "http://127.0.0.1:3001/api/webhooks/revenuecat" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_SECRET>" \
  --data-raw '{"api_version":"1.0","event":{"id":"rc_evt_sample_001","type":"INITIAL_PURCHASE","app_user_id":"u_user_123","entitlement_ids":["pro"]}}'
```

## 보안 원칙

- 토큰, 키, Authorization 헤더 원문, 영수증/구매토큰을 로그에 남기지 않습니다.
