# 20. Ops Monitoring

## Post-release smoke workflow

- Workflow: `.github/workflows/post-release-smoke.yml`
- Trigger:
  - every 30 minutes (`schedule`)
  - manual (`workflow_dispatch`)
- Environment: `production`

## smoke 체크 항목

1. `GET {PUBLIC_APP_BASE_URL}/` -> 200/304
2. `GET {PUBLIC_APP_BASE_URL}/.well-known/assetlinks.json` -> 200
3. `GET {PUBLIC_APP_BASE_URL}/.well-known/apple-app-site-association` -> 200
4. `GET {API_BASE_URL}/api/health` -> 200 + `{ data: { ok: true } }`
5. `GET {API_BASE_URL}/api/articles?page=1&pageSize=1` -> 200 + `items` 배열

## 필수 env/vars (이름만)

- `PUBLIC_APP_BASE_URL`
- `API_BASE_URL`

옵션 알림:

- `SLACK_WEBHOOK_URL`
- `DISCORD_WEBHOOK_URL`

## 실패 시 우선 대응 순서

1. 도메인/인증서 만료 및 DNS 상태 확인
2. CDN/리버스 프록시 배포 상태 확인
3. API health/DB 상태 점검
4. `.well-known` 파일 응답 경로 점검
5. 최근 태그 릴리즈/인프라 변경 내역 대조

## 보안 주의

- smoke 스크립트는 상태코드와 최소 shape만 출력
- 응답 body 전체/secret/env dump 금지
