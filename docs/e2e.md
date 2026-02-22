# E2E Smoke Suite (Playwright)

이 문서는 웹 스모크 E2E 실행 방법과 CI 동작을 정의합니다.

## Local run

한 커맨드 실행:

```bash
npm run e2e
```

위 커맨드는 Playwright `webServer`로 아래를 자동 수행합니다.

1. backend `db:reset` + `build` + `start -p 3001`
2. frontend `build` + `preview --port 4173`
3. Playwright Chromium 설치 확인
4. Playwright 스모크 테스트 실행

기본 URL:

- Front: `http://127.0.0.1:4173`
- Backend: `http://127.0.0.1:3001`

필요 시 환경변수로 오버라이드:

- `E2E_BASE_URL`
- `E2E_BACKEND_URL`

## Included smoke cases

1. Backend health (`/api/health`) 200 + `{ data: { ok: true } }`
2. Backend articles list (`/api/articles`) items 존재
3. Backend article detail (`/api/articles/:slug`) 200
4. Front home/list 렌더 확인
5. Front 리스트 상호작용으로 article 상세 진입 확인
6. Offline 저장 플로우 (저장 -> `/saved` -> offline 열람)
7. DeepLink(web path) 직접 진입 (`/articles/:slug`) 확인
8. 잘못된 slug 진입 시 안전한 fallback(크래시 없음) 확인
9. Auth 로그인 스모크 (API로 생성한 유저로 UI 로그인)
10. Subscription 스모크 (admin entitlement grant 후 `/api/me/subscription` 전환)

## Subscription/admin test skip rule

아래 값이 없으면 subscription/admin 시나리오는 자동 skip 됩니다.

- `E2E_ADMIN_API_KEY`

선택 변수:

- `E2E_ENTITLEMENT_ID` (기본 `premium`)

## CI

워크플로: `/Users/ijunseo/Downloads/Arte Codex/.github/workflows/e2e.yml`

- Trigger: `pull_request`, `push(main)`, `workflow_dispatch`
- Browser: Chromium
- 실패 시 `playwright-report`, `test-results` artifact 업로드

## Low-flake rules

1. fixed sleep(`waitForTimeout`) 사용 금지
2. 테스트 데이터는 런타임 API 생성(랜덤 이메일)으로 분리
3. 하드코딩 slug 의존 금지 (`/api/articles`에서 동적 선택)
4. 외부 결제 의존 금지 (admin grant로 대체)
5. 민감정보(토큰/키/Authorization) 로그 출력 금지
