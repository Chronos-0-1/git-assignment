# EXERCISES (안전한 따라하기 6개)

> 원칙: 연습은 별도 브랜치에서 진행. 기존 contracts는 "수정"이 아니라 "추가(옵셔널)"만 허용.

## 1) ArticleCard에 optional 필드 1개 추가
- 목표
  - 계약을 깨지 않고 DTO를 확장하는 방법 익히기.
- 예상 변경 파일
  - `backend/src/contracts/content.ts`
  - `backend/prisma/seed.ts`
  - `backend/src/repositories/articles.ts`
  - `src/lib/api.ts`, `src/components/HomeScreen.tsx` (표시)
- 구현 힌트
  - 예: `readingTimeMinutes?: number` 같은 optional 필드.
  - seed에서 값 채우고, repository `mapArticleCard`에서 전달.
- 검증 커맨드
  - `cd backend && npm run lint && npm run build && npm run db:seed`
  - `curl "http://localhost:3001/api/articles?page=1&pageSize=10"`
- 완료 기준
  - 기존 응답 shape 유지 + 새 필드가 있을 때만 내려오고 프론트 표시 성공.

## 2) `/api/magazines`에서 page/pageSize를 “받되 무시”
- 목표
  - API 일관성(articles와 magazines의 쿼리 UX 차이) 이해.
- 예상 변경 파일
  - `backend/src/app/api/magazines/route.ts`
- 구현 힌트
  - query schema에 `page/pageSize` optional 추가하되 실제 로직에서는 무시.
  - 응답 shape는 기존 `{ items }` 그대로 유지.
- 검증 커맨드
  - `curl "http://localhost:3001/api/magazines?page=1&pageSize=10"`
- 완료 기준
  - 400이 아닌 200 반환, 데이터는 기존과 동일.

## 3) Admin ping endpoint로 RBAC 이해 (401/403)
- 목표
  - 인증/권한 분리를 직접 체험.
- 예상 변경 파일
  - `backend/src/app/api/admin/ping/route.ts`
- 구현 힌트
  - `GET` + `requireRole(request, ["admin"])`.
  - 성공 시 `{ data: { ok: true } }`.
- 검증 커맨드
  - 토큰 없음 -> 401
  - editor 토큰 -> 403
  - admin 토큰 -> 200
- 완료 기준
  - 상태코드와 메시지가 정책대로 동작.

## 4) Prisma Studio로 join table 확인
- 목표
  - 관계 테이블(Article-Tag, Article-Author) 실데이터 이해.
- 예상 변경 파일
  - 없음(읽기 실습)
- 검증 커맨드
  - `cd backend && npm run db:studio`
- 완료 기준
  - `ArticleTag`, `ArticleAuthor`, `MagazineArticle` 레코드 연결 구조를 설명 가능.

## 5) 400/404/500 에러 포맷 curl 검증
- 목표
  - Issue02 에러 포맷을 눈으로 확인.
- 예상 변경 파일
  - 없음(읽기 실습)
- 검증 커맨드
  - 400: `curl "http://localhost:3001/api/articles?page=0&pageSize=10"`
  - 404: `curl "http://localhost:3001/api/articles/not-found-slug"`
  - 500(연습용 임시 endpoint가 있을 때만): 내부 에러를 `errorResponse`로 감싸는지 확인
- 완료 기준
  - 모두 `{ error: { code, message } }` 유지.

## 6) 프론트 한 화면에서 raw fetch 제거 후 apiClient 통일
- 목표
  - API 호출을 한 곳으로 표준화하는 이유 이해.
- 예상 변경 파일
  - 예: `src/components/SearchScreen.tsx` 또는 특정 screen
  - `src/lib/apiClient.ts`, `src/lib/api.ts`
- 구현 힌트
  - 화면에서 직접 `fetch`를 없애고 `src/lib/api.ts` 함수를 호출.
  - request-id/에러 핸들링 일관성 확인.
- 검증 커맨드
  - `npm run build`
  - 화면 수동 테스트 (네트워크 에러 시 메시지 확인)
- 완료 기준
  - 화면 로직 단순화 + 공통 에러 처리 경로 사용.
