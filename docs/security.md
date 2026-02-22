# Security Hardening v1

## 목적
출시/운영 환경에서 남용, 브루트포스, 오리진 오남용을 줄이면서 기존 API 계약을 유지합니다.

## 절대 로그 금지
아래 값은 서버 로그, 에러 로그, Sentry 이벤트, 감사 로그 metadata 어디에도 원문을 남기지 않습니다.

- Authorization 헤더
- Cookie / Set-Cookie
- Access/Refresh/Admin session token
- Webhook signature / secret / API key
- Receipt / signed payload / base64 원문
- Push device token
- 비밀번호 및 비밀번호 재설정 토큰

현재 백엔드는 `redact` + `sanitizeForLog`를 통해 민감 키를 마스킹합니다.

## 엔드포인트 보호 규칙

- `/api/admin/*`
  - RBAC 필수(`admin`/`editor`/`reader` 정책 유지)
  - 글로벌 rate limit 적용
- `/api/ops/*`, `/api/cron/*`
  - `CRON_SECRET` 필수
  - 글로벌 rate limit 적용
- `/api/webhooks/*`
  - provider 검증(서명/인증 헤더) 필수
  - idempotency(eventId) 필수
  - 글로벌 rate limit 적용
- `/api/auth/*` 주요 엔드포인트
  - 브루트포스 방지를 위한 IP/이메일 기준 제한

## 에러 메시지 정책

인증 계열(`login`, `password reset`, `account deletion request`)은 계정 존재 여부를 유추하기 어렵게 응답을 단순화합니다.

- 로그인 실패: `Invalid email or password.`
- 공개 계정 삭제 요청/확인: 정책상 항상 `{ data: { ok: true } }` 응답
- rate limit 초과: Issue02 에러 포맷으로 `429` 또는 endpoint 정책상 `silentOk`

## 운영 체크

- `RATE_LIMIT_ENABLED=1` 유지
- `RATE_LIMIT_SALT`를 운영 환경에서 고유 값으로 설정
- CORS는 allowlist 기반으로만 허용(`*` 금지)
