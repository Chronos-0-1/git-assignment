# Backend Smoke Tests

## 목적

- 로컬/스테이징에서 backend 기본 동작(health/read/auth/entitlements)을 빠르게 점검한다.
- 실패 시에도 토큰/비밀번호/구매토큰 같은 민감정보는 출력하지 않는다.

## 실행

```bash
bash scripts/qa/smoke-backend.sh
```

기본 `BASE_URL`은 `http://localhost:3001`.

## 옵션

기본 공개 API 체크(health/articles/magazines) 외에 인증 플로우를 점검하려면:

```bash
BASE_URL="https://api-staging.example.com" \
QA_EMAIL="qa@example.com" \
QA_PASSWORD="replace-me" \
bash scripts/qa/smoke-backend.sh
```

DEV IAP verify(bypass 환경 전용)까지 점검하려면:

```bash
BASE_URL="http://localhost:3001" \
QA_EMAIL="qa@example.com" \
QA_PASSWORD="replace-me" \
QA_VERIFY_IAP="1" \
QA_IAP_PLATFORM="APPLE" \
QA_IAP_STORE_PRODUCT_ID="com.yourcompany.arte.premium.monthly" \
bash scripts/qa/smoke-backend.sh
```

## 주의

- production에서는 bypass 검증을 사용하지 않는다.
- 토큰/비밀번호를 셸 히스토리에 남기지 않으려면 `.env` 파일을 사용하거나 일회성 셸 세션에서 실행한다.
- 스크립트는 상세 응답 dump 대신 `OK/FAIL` 위주로 출력한다.
