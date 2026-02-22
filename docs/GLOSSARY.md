# GLOSSARY (쉬운 한국어)

- DTO
  - API가 주고받는 데이터 모양(형식)이다.
  - 예: ArticleCardDTO, ArticleDetailDTO.

- contracts
  - DTO를 zod로 정의한 "약속" 모음이다.
  - 백엔드와 프론트가 같은 데이터 모양을 보게 만든다.

- route handler
  - `app/api/**/route.ts` 파일의 `GET/POST/PUT/...` 함수다.
  - HTTP 요청이 처음 들어오는 곳이다.

- repository
  - DB 조회/저장 로직을 모아둔 계층이다.
  - route에서 직접 Prisma를 길게 쓰지 않게 해준다.

- Prisma
  - TypeScript로 DB를 다루는 ORM이다.
  - `schema.prisma`로 모델을 정의하고, migration으로 변경 이력을 관리한다.

- migration
  - DB 구조 변경 기록(SQL)이다.
  - 이미 적용된 migration을 수정하면 drift 문제가 생긴다.

- seed
  - 개발용 기본 데이터를 넣는 스크립트다.
  - 보통 여러 번 실행해도 결과가 깨지지 않게(upsert) 만든다.

- zod parse
  - 데이터가 계약에 맞는지 런타임에서 검증하는 작업.
  - 틀리면 에러로 막아 안전성을 높인다.

- Issue02 응답 포맷
  - 성공: `{ data }` 또는 `{ items, pageInfo }`
  - 실패: `{ error: { code, message } }`

- RBAC
  - 역할 기반 권한 제어(Role-Based Access Control).
  - 예: `admin`, `editor`, `reader`.

- 401 / 403
  - 401: 인증 안 됨(로그인/토큰 문제)
  - 403: 인증은 됐지만 권한 부족

- webhook
  - 외부 서비스가 우리 서버로 보내는 이벤트 콜백.
  - 서명 검증 + idempotency(중복 안전)가 중요하다.

- idempotency
  - 같은 요청이 여러 번 와도 결과가 망가지지 않는 성질.

- request-id
  - 요청 하나를 추적하기 위한 식별자.
  - 프론트/백엔드 로그를 연결해서 디버깅할 때 유용하다.

- N+1 문제
  - 목록 조회 중 관계 데이터를 반복 쿼리해 성능이 나빠지는 문제.
  - 필요한 `select/include`를 한 번에 설계해 줄인다.

- cache-control / ETag
  - 응답 캐시 정책 헤더.
  - 같은 데이터 재요청 시 304로 비용을 줄일 수 있다.
