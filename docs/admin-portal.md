# Admin Portal (Minimum Dashboard)

## 접근 URL

- 개발: `http://localhost:3000/admin.html`
- 운영 예시: `https://admin.yourdomain.com/admin.html`

`admin.html`은 소비자 앱(`index.html`)과 분리된 엔트리입니다.

## 토큰 정책

- Admin API key는 빌드 시점 환경변수로 주입하지 않습니다.
- 운영자가 로그인 화면에서 직접 토큰을 입력합니다.
- 토큰은 `sessionStorage`(`arte.adminToken`)에만 저장됩니다.
- 탭 종료 시 토큰이 제거됩니다.

## 보안 권장사항

- Admin Portal은 반드시 내부망/VPN/Basic Auth/IP allowlist 뒤에서만 노출하세요.
- 토큰, 구매토큰, 영수증, signed payload, 시크릿 값은 화면/로그/스크린샷에 남기지 마세요.
- 401은 인증 실패(토큰 만료/오입력), 403은 권한 부족(admin-only 접근)를 의미합니다.

## 메뉴 ↔ API 매핑

| 메뉴 | Endpoint |
|---|---|
| Dashboard (요약) | `GET /api/admin/audit-logs`, `GET /api/admin/webhook-events` |
| Users | `GET /api/admin/users` |
| User Detail | `GET /api/admin/users/:id/entitlements` |
| Reconcile | `POST /api/admin/iap/reconcile-user` |
| IAP Transactions | `GET /api/admin/iap/transactions` |
| Webhook Events | `GET /api/admin/webhook-events` |
| Audit Logs | `GET /api/admin/audit-logs` |
| Cron Runs | `GET /api/admin/cron/runs` |
| Cron Manual Run | `POST /api/admin/cron/run` |

## 수동 테스트 체크리스트

1. `admin.html` 접속 후 토큰 없이 접근하면 API 요청이 401로 안내되는지 확인.
2. 잘못된 토큰 입력 시 401 메시지가 표시되는지 확인.
3. editor 토큰으로 audit/cron 같은 admin-only 메뉴에서 403 안내가 보이는지 확인.
4. users 검색 → user detail에서 entitlements 조회가 되는지 확인.
5. reconcile 실행 후 entitlement 정보가 새로고침되는지 확인.
6. webhook/audit/cron 화면이 최소 1회 렌더링되는지 확인.

## 엔드포인트 미구현 시 동작

- backend가 아직 구현하지 않은 메뉴는 404를 감지해 "지원되지 않음" 메시지를 표시합니다.
- 다른 메뉴는 독립적으로 계속 사용 가능합니다.
