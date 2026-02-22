# Auth (User) Guide

이 문서는 앱 사용자 인증(consumer auth) 기준 문서입니다.

## Token 방식

- 인증 헤더: `Authorization: Bearer <token>`
- access token 형식: `sess_<random>`
- refresh token 형식: `rfs_<random>`
- 서버에는 토큰 원문 대신 해시만 저장합니다.
- 로그아웃 또는 계정 삭제 시 세션은 즉시 revoke 됩니다.
- 상세 세션 수명주기 문서: [`/Users/ijunseo/Downloads/Arte Codex/docs/auth-session.md`](/Users/ijunseo/Downloads/Arte%20Codex/docs/auth-session.md)

## API

- `POST /api/auth/signup`
  - body: `{ email, password }`
  - response: `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/login`
  - body: `{ email, password }`
  - response: `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/refresh`
  - body: `{ refreshToken }`
  - response: `{ data: { token, refreshToken, expiresIn, user } }`
- `POST /api/auth/logout`
  - response: `{ data: { ok: true } }`
- `GET /api/auth/me`
  - response: `{ data: { user } }` (인증 필요)
- `DELETE /api/account`
  - response: `{ data: { ok: true } }` (인증 필요)

## 계정 삭제 (App Store/Play 대응)

- 앱 내 경로: Settings → Delete Account
- 서버 처리:
  - `User.status = deleted`
  - 모든 세션 revoke
  - 사용자 entitlement 비활성/회수
  - 북마크/읽기 진행률 삭제
- 웹 기반 요청 경로는 기존 `account-delete` 페이지/공개 API를 사용합니다.

## 보안 노트

- 토큰, Authorization 헤더, secret/env 원문은 로그에 남기지 않습니다.
- 계정 존재 여부가 노출될 수 있는 공개 엔드포인트는 항상 동일 응답 정책을 유지합니다.
