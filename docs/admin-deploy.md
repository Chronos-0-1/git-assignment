# Admin UI Deploy Guide

## 목적
- 모바일/일반 사용자 빌드에서 `/admin` 노출을 기본 차단한다.
- 운영자 빌드에서만 `/admin` UI를 명시적으로 켠다.

## 빌드 플래그
- `VITE_ENABLE_ADMIN_UI=0` (기본): `/admin` 라우트 비활성
- `VITE_ENABLE_ADMIN_UI=1`: `/admin` 라우트 활성

## 권장 빌드 방식
- 일반 앱/스토어 제출:
  - `npm run build:web`
  - `npm run build:web:staging`
  - `npm run build:web:production`
- 운영자 전용 빌드:
  - `npm run build:admin`

## Admin 인증 흐름 (하드닝)
1. 운영자가 `/admin` 화면에서 `ADMIN_API_KEY` 입력
2. `POST /api/admin/auth/exchange` 1회 호출
3. 서버가 짧은 TTL의 `adminSessionToken` 발급
4. UI는 이후 `/api/admin/*` 호출에 `adminSessionToken`만 사용
5. 로그아웃 시 `POST /api/admin/auth/logout` 호출 후 sessionStorage 삭제

## 보안 원칙
- `ADMIN_API_KEY`는 브라우저 sessionStorage/localStorage에 저장하지 않는다.
- sessionStorage에는 `adminSessionToken`만 저장한다.
- `ADMIN_API_KEY`, `adminSessionToken`, `Authorization` 헤더를 로그에 남기지 않는다.
- 운영 환경에서는 별도 도메인/추가 접근제어(Basic Auth, Zero Trust, IP allowlist) 적용을 권장한다.

## 운영 체크
1. 일반 앱 빌드에서 `/admin` 접근 불가 확인
2. 운영자 빌드에서 `/admin` 접근 가능 확인
3. exchange/logout 동작 확인
4. 만료 세션으로 admin API 호출 시 401 확인
