# Rate Limit Policy

## 전역 스위치

- `RATE_LIMIT_ENABLED=1`: 활성화
- `RATE_LIMIT_ENABLED=0`: 전체 비활성화(운영에서 권장하지 않음)
- `RATE_LIMIT_SALT`: rate-limit key hash 전용 salt

## 기본 규칙

- 응답 포맷은 Issue02 유지
  - 제한 시 기본: `429` + `{ error: { code, message } }`
- 일부 공개 endpoint는 계정 유추 방지를 위해 `silentOk` 정책 사용
  - 초과 시에도 `{ data: { ok: true } }`

## 엔드포인트별 기준 (현재 기본값)

| Endpoint | 기준 | 제한 |
|---|---|---|
| `POST /api/auth/login` | IP | 10회 / 10분 |
| `POST /api/auth/login` | 이메일 | 6회 / 10분 |
| `POST /api/auth/login` (실패 누적) | 이메일 | 5회 / 15분 |
| `POST /api/auth/login` (실패 누적) | IP | 20회 / 15분 |
| `POST /api/auth/signup` | IP | 5회 / 1시간 |
| `POST /api/push/register` | IP+token fingerprint | 30회 / 1분 |
| `POST /api/push/unregister` | IP+token fingerprint | 30회 / 1분 |
| `POST /api/public/account-deletion-request` | 이메일 | 2회 / 1시간 (`silentOk`) |
| `POST /api/public/account-deletion-request` | IP | 5회 / 10분 (`silentOk`) |
| `POST /api/public/account-deletion-confirm` | IP | 10회 / 10분 (`silentOk`) |
| `/api/webhooks/*` | IP | 기본 300회 / 60초 (env 조정) |
| `/api/admin/*` | IP(+auth fingerprint) | 기본 120회 / 60초 |
| `/api/ops/*`, `/api/cron/*` | IP | 기본 60회 / 10분 |

## 관련 환경 변수

- Auth: `RATE_LIMIT_LOGIN_*`, `RATE_LIMIT_SIGNUP_*`
- Push: `RATE_LIMIT_PUSH_REGISTER_PER_MINUTE`, `RATE_LIMIT_PUSH_UNREGISTER_PER_MINUTE`
- Public deletion: `RATE_LIMIT_PUBLIC_DELETE_*`
- Webhooks: `RATE_LIMIT_WEBHOOK_MAX`, `RATE_LIMIT_WEBHOOK_WINDOW_SEC`
- Admin: `RATE_LIMIT_ADMIN_MAX`, `RATE_LIMIT_ADMIN_WINDOW_SEC`
- Ops/Cron: `RATE_LIMIT_OPS_MAX`, `RATE_LIMIT_OPS_WINDOW_SEC`
