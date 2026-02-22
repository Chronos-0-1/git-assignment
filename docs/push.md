# Push Notifications v1

## 1) 구조

- Mobile app:
  - Settings에서 푸시 ON/OFF
  - ON 시 권한 요청 + native token 등록
  - token을 backend `/api/push/register`로 upsert
- Backend:
  - `PushDevice`에 토큰 저장/연결(userId optional)
  - Admin이 `PushCampaign` 생성
  - Cron `/api/ops/cron/push-send`가 batch 전송
  - 무효 토큰은 자동 revoke

## 2) 1회 수동 세팅

### Android (FCM)

1. Firebase 프로젝트 생성
2. Android 앱 등록(package name은 실제 앱과 일치)
3. `google-services.json` 다운로드
4. 로컬 파일 경로: `android/app/google-services.json`
5. 파일은 커밋 금지 (`android/app/google-services.json.example` 템플릿만 커밋)
6. Firebase 서비스계정 JSON 발급
7. JSON base64 인코딩 후 `FCM_SERVICE_ACCOUNT_BASE64`에 저장
8. GitHub Environment(staging/prod) 별도 값 주입

### iOS (APNs)

1. Apple Developer > Keys > APNs Auth Key 생성
2. `Key ID`, `Team ID` 확인
3. `.p8` 파일 base64 인코딩 후 `APNS_AUTH_KEY_BASE64` 저장
4. `APNS_KEY_ID`, `APNS_TEAM_ID` 설정
5. `APNS_TOPIC`을 iOS bundle id로 설정
6. `APNS_PRODUCTION` 설정 (`0` sandbox, `1` production)
7. Xcode에서 Push Notifications capability 활성화

## 3) Backend env (이름만)

- `FCM_SERVICE_ACCOUNT_BASE64`
- `APNS_KEY_ID`
- `APNS_TEAM_ID`
- `APNS_AUTH_KEY_BASE64`
- `APNS_TOPIC`
- `APNS_PRODUCTION`
- `PUSH_SEND_BATCH_SIZE`
- `PUSH_SEND_CONCURRENCY`
- `PUSH_SENDING_STALE_SECONDS`
- `PUSH_PREMIUM_ENTITLEMENT_ID`
- `RATE_LIMIT_PUSH_REGISTER_PER_MINUTE`
- `RATE_LIMIT_PUSH_UNREGISTER_PER_MINUTE`
- `CRON_SECRET`

## 4) API/운영 흐름

- 사용자 토큰 등록:
  - `POST /api/push/register`
- 사용자 토큰 해제:
  - `POST /api/push/unregister`
- 캠페인 생성(admin):
  - `POST /api/admin/push/campaigns`
- 캠페인 조회(admin/editor):
  - `GET /api/admin/push/campaigns`
- 발송 크론:
  - `POST /api/ops/cron/push-send` (`x-cron-secret` 필요)

## 5) 로컬 테스트

1. backend 실행
2. 더미 토큰 등록:
   - `POST /api/push/register`
3. admin으로 캠페인 생성
4. cron endpoint 호출
5. `PushCampaign.sentCount/failCount`, `PushSendAttempt` 누적 확인

예시:

```bash
curl -X POST http://localhost:3001/api/push/register \
  -H 'content-type: application/json' \
  -d '{"provider":"fcm","platform":"android","token":"dummy-token-1"}'
```

```bash
curl -X POST http://localhost:3001/api/ops/cron/push-send \
  -H "x-cron-secret: $CRON_SECRET"
```

## 6) 푸시 탭 라우팅

- payload 예시:
  - `{ "type": "article", "slug": "example-article" }`
  - `{ "type": "magazine", "slug": "example-magazine" }`
- slug 검증 실패 시 앱은 `/`로 안전 이동

## 7) 정책

- 푸시 토큰은 민감정보로 취급
- 토큰 원문 로그 출력 금지
- 실패 로그/리포트에는 `deviceId` 또는 `tokenHash`만 사용
- 사용자 OFF 시 unregister + revoked 처리
