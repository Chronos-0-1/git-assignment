# FLOWS.md

## Flow #1: `GET /api/articles`

요청 경로: `backend/src/app/api/articles/route.ts`

1. Route 진입
- `GET` 핸들러는 `withApiHandler`로 감싸진다.
- 공통 처리: request-id, 에러 포맷, 보안 헤더, rate limit, observability.

2. Query 검증
- `validateQuery(request, articlesQuerySchema)` 수행.
- `zod`로 `q/tag/tags/author/authors/magazine/sort/page/pageSize` 검증.
- 검증 실패 시 `BAD_REQUEST` 에러 포맷으로 종료.

3. 서비스 인자 정리
- `tags/authors`를 csv/중복제거 형태로 정규화.
- `sort` 별칭(`new/newest`, `old`)을 내부 표준으로 통일.

4. Repository 호출
- `listArticles(...)` -> `backend/src/repositories/articles.ts`.
- `buildArticleWhere`로 `status=PUBLISHED` 기본 필터 + 검색/필터 조건 생성.

5. Prisma 조회
- `findMany` + `count`를 `Promise.all`로 병렬 수행.
- `select`로 필요한 필드만 조회 (N+1/과조회 최소화).

6. DTO 보장
- 각 row를 `mapArticleCard`에서 `articleCardSchema.parse(...)`로 강제 검증.
- 결과는 `ArticleCardDTO[]` + `pageInfo`로 정리.

7. 응답 생성 (Issue02)
- `listResponse(items, pageInfo)`로 반환.
- 캐시: `Cache-Control`, `ETag`, `If-None-Match` 처리.

---

## Flow #2: `GET /api/articles/:slug`

요청 경로: `backend/src/app/api/articles/[slug]/route.ts`

1. Route 진입
- `withApiHandler` 공통 처리 적용.

2. Params 검증
- `validateAsyncParams(context.params, articleSlugParamsSchema)`.
- `slug` 미검증 상태로 DB 접근하지 않음.

3. 접근 제어(유료 글)
- `getArticleAccessMetaBySlug(slug, premiumTagSlug)`로 유료 여부 확인.
- 유료 글이면:
  - `getAuthContext(request)`로 로그인 확인
  - `getEntitlementForUser(user.id)`로 구독 활성 확인
  - 미충족 시 `errorResponse(SUBSCRIPTION_REQUIRED, ...)`

4. 상세 데이터 조회
- `getArticleBySlug(slug)` 호출.
- 내부에서 Prisma `findFirst(select: articleDetailSelect)` 수행.
- `blocks`는 `blockSchema` 배열로 안전 parse.
- 최종 `articleDetailSchema.parse(...)`로 DTO 보장.

5. 응답 생성 (Issue02)
- 공개 글: `dataResponse(article)` + 캐시/ETag.
- 유료 글(구독 통과): `dataResponse(article)` + `no-store`.
- 없는 글: `NOT_FOUND` 에러 포맷.

---

## Flow 추적 팁
- 코드 읽기 순서:
  1) route
  2) validate
  3) repository
  4) contracts parse
  5) response util
- curl로 200/400/404를 같이 확인하면 이해가 빨라진다.
