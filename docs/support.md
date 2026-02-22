# In-app Support Tickets v1

## Overview

- User entry: `/support` (앱 내 문의하기 화면)
- Public API: `POST /api/support/tickets`
- Admin triage APIs:
  - `GET /api/admin/support/tickets`
  - `GET /api/admin/support/tickets/:id`
  - `PUT /api/admin/support/tickets/:id`
- Access policy:
  - public create: guest + logged-in 모두 허용
  - admin triage: `admin` / `editor`만 허용 (`401` / `403` 분리)

## Stored fields

- Core ticket data:
  - `category`, `message`, `status`, `adminNote`
- Optional contact:
  - `contactEmail` (사용자가 입력한 경우에만 저장)
- Subject identity:
  - `subjectType`: `user | client | unknown`
  - `subjectIdHash`: `userId` 또는 `X-Client-Id` 해시값(원문 저장 금지)
  - `userId`: 로그인 유저인 경우만 저장
- Diagnostics:
  - `includeDiagnostics`
  - `diagnostics` (allowlist only)
  - `lastErrorCode`, `lastRequestId`

## Diagnostics allowlist

아래 키만 저장됩니다.

- `appVersion`
- `buildNumber`
- `platform`
- `osVersion`
- `locale`
- `timezone`
- `apiBaseHost`
- `lastErrorCode`
- `lastRequestId`

allowlist 밖의 키는 저장 전에 삭제됩니다.

## Never stored / never logged

- Authorization header
- Cookie / session raw values
- API keys / secrets / webhook signatures
- Receipt / base64 payloads
- `X-Client-Id` raw value
- 사용자 비밀번호/토큰 원문

## Rate-limit policy

- Endpoint: `POST /api/support/tickets`
- Default limits:
  - `RATE_LIMIT_SUPPORT_TICKET_PER_HOUR` = `5`
  - `RATE_LIMIT_SUPPORT_TICKET_PER_DAY` = `20`
- Subject key:
  - 로그인 유저: `user:<subjectIdHash prefix>`
  - 게스트: `client:<subjectIdHash prefix>`
  - fallback: `ip:<clientIp>`
- 초과 시 `429` + Issue02 error 형식 유지

## Triage flow (Admin)

1. `/admin` 로그인 후 `Support` 탭 진입
2. 상태 필터(`open`, `triaged`, `resolved`, `spam`)로 큐 정리
3. 티켓 상세에서 문의 내용/진단정보 확인
4. `status` 업데이트
5. 필요 시 `adminNote` 기록
6. 저장 후 상태 반영 확인

## Operational notes

- 동일 문의 반복 전송은 rate-limit으로 제한됩니다.
- ticket 생성 API는 payload 유효성 실패 시 `400 BAD_REQUEST`를 반환합니다.
- 진단정보 첨부가 꺼져 있으면 diagnostics는 저장되지 않습니다.
