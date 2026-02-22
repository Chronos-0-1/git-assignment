# QUIZ (15문항, 정답 포함)

## 개념 (8)

1) Q. 이 레포에서 API 성공 응답 기본 모양 2가지는?
- A. `{ data: ... }`, `{ items: ..., pageInfo: ... }`

2) Q. API 실패 응답 모양은?
- A. `{ error: { code, message } }`

3) Q. 왜 route에서 zod 검증을 먼저 해야 할까?
- A. 잘못된 입력을 DB 접근 전에 차단해 안정성과 예측 가능성을 높이기 위해.

4) Q. `repository` 계층의 목적은?
- A. DB 로직/DTO 매핑을 분리해 route를 단순하게 유지하기 위해.

5) Q. 401과 403 차이는?
- A. 401은 인증 실패, 403은 인증 성공+권한 부족.

6) Q. 이미 적용된 migration.sql을 수정하면 왜 위험할까?
- A. DB 이력과 파일 해시가 달라져 drift가 발생하고 팀 환경 재현성이 깨진다.

7) Q. webhook에서 꼭 필요한 2가지는?
- A. 서명 검증, 이벤트 id 기반 idempotency.

8) Q. request-id는 어디에 쓰나?
- A. 한 요청의 프론트/백엔드/로그/Sentry를 연결 추적할 때.

## 실전 (7)

9) Q. `/api/articles` flow에서 DTO 계약 보장은 어디서 하나?
- A. `backend/src/repositories/articles.ts`의 `articleCardSchema.parse(...)`.

10) Q. `/api/articles/:slug`에서 `slug` 검증 함수는?
- A. `validateAsyncParams(..., articleSlugParamsSchema)`.

11) Q. `listArticles`가 N+1 완화에 쓰는 패턴 2개는?
- A. `select` 최소화, `Promise.all([count, findMany])` 병렬 처리.

12) Q. `/api/magazines?page=1`이 400인 이유(현재 코드 기준)는?
- A. route의 query schema가 `z.object({}).strict()`라 추가 키를 거부하기 때문.

13) Q. admin route에서 권한 검사를 보통 어떻게 시작하나?
- A. `await requireRole(request, ["admin" ...])` 호출.

14) Q. 시드를 여러 번 실행해도 안전하게 만드는 대표 방법은?
- A. `upsert` + unique key 기반 처리.

15) Q. 프론트에서 raw `fetch` 대신 `apiClient`를 쓰는 장점 2개는?
- A. baseURL/헤더/request-id 일관성, 공통 에러 처리/토큰 갱신 로직 재사용.
