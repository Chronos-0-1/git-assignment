# Learning Tour v1 (Repo-driven)

이 문서는 `Arte Codex` 레포를 처음 읽을 때 "어디부터, 왜" 봐야 하는지 안내합니다.

## 추천 읽는 순서
1. `backend/src/lib/api-response.ts`로 응답 포맷/공통 래퍼를 먼저 이해한다.
2. `backend/src/lib/validate.ts`로 입력 검증 규칙을 본다.
3. `backend/src/app/api/articles/route.ts`와 `backend/src/app/api/articles/[slug]/route.ts`를 읽는다.
4. `backend/src/repositories/articles.ts`에서 Prisma 조회/DTO 변환/zod parse를 따라간다.
5. `backend/src/contracts/content.ts`와 `backend/src/contracts/index.ts`로 DTO 계약을 확인한다.
6. `backend/prisma/schema.prisma`와 `backend/prisma/seed.ts`로 데이터 구조/시드 전략을 본다.
7. `backend/src/auth/index.ts`와 `backend/src/app/api/admin/**/route.ts`로 RBAC 패턴을 본다.
8. 프론트는 `src/main.tsx` -> `src/App.tsx` -> `src/lib/apiClient.ts` -> 화면 컴포넌트 순서로 읽는다.

## Repo Scan 결과 (근거)

| 영역 | 스캔 결과 | 왜 중요한가 |
|---|---|---|
| Backend routes | `backend/src/app/api/**/route.ts` 총 **156개** | App Router 기준 진입점 전체를 파악 가능 |
| Repositories | `backend/src/repositories/*.ts` 총 **28개** | 비즈니스 조회/쓰기 로직 집중 위치 |
| Contracts | `backend/src/contracts/*.ts` 총 **14개** + `index.ts` | DTO/zod 계약의 단일 소스 |
| Issue02 응답 유틸 | `backend/src/lib/api-response.ts`의 `dataResponse`, `listResponse`, `itemsResponse`, `errorResponse` | 응답 포맷 일관성의 핵심 |
| Input validation | `backend/src/lib/validate.ts`의 `validateQuery`, `validateBody`, `validateParams` | 모든 입력 검증의 공통 규칙 |
| Prisma | `backend/prisma/schema.prisma`, `backend/prisma/seed.ts`, `backend/prisma/migrations/*` (**44개**) | 데이터 모델/마이그레이션/시드 멱등성 이해 |
| Auth/RBAC | `backend/src/auth/index.ts` (`requireRole`) + `/api/admin/*` 다수 사용 | 401/403 정책의 실제 적용 지점 |
| Front API 계층 | `src/lib/apiClient.ts`, `src/lib/api.ts` | 요청 헤더/request-id/에러 처리 표준화 |
| Front 앱 셸 | `src/main.tsx`, `src/App.tsx` | Provider 구성과 화면 라우팅 흐름 |
| Front 화면/컴포넌트 | `src/components/*Screen.tsx`, `src/components/SmartImage.tsx` | UI/UX와 데이터 바인딩 진입점 |

## 폴더 지도 (요약)

### Backend
- `backend/src/app/api/` : HTTP route handler (Next App Router)
- `backend/src/repositories/` : Prisma 호출 + DTO 매핑
- `backend/src/contracts/` : zod schema + DTO 타입
- `backend/src/lib/` : 응답/검증/에러/로깅/공통 유틸
- `backend/src/auth/` : 인증/권한
- `backend/prisma/` : 스키마, 마이그레이션, 시드

### Front
- `src/main.tsx` : 앱 엔트리 + Provider 조립
- `src/App.tsx` : 화면 상태/라우팅 전환 중심
- `src/lib/apiClient.ts` : fetch 래퍼, request-id, 공통 에러
- `src/lib/api.ts` : 도메인 API 함수
- `src/components/*Screen.tsx` : 화면 단위 UI
- `src/components/SmartImage.tsx` : 이미지 렌더 최적화 컴포넌트

## 핵심 파일 Quick List
- Backend
  - `backend/src/lib/api-response.ts`
  - `backend/src/lib/validate.ts`
  - `backend/src/app/api/articles/route.ts`
  - `backend/src/app/api/articles/[slug]/route.ts`
  - `backend/src/repositories/articles.ts`
  - `backend/src/contracts/content.ts`
  - `backend/src/auth/index.ts`
  - `backend/prisma/schema.prisma`
  - `backend/prisma/seed.ts`
- Front
  - `src/main.tsx`
  - `src/App.tsx`
  - `src/lib/apiClient.ts`
  - `src/lib/api.ts`
  - `src/components/HomeScreen.tsx`
  - `src/components/ArticleDetailScreen.tsx`
  - `src/components/SearchScreen.tsx`
  - `src/components/SmartImage.tsx`

## 학습용 체크포인트 (검증 실행 결과)
- 상태: 아래 체크는 이 문서 작성 후 실제 커맨드로 검증됨.
- backend
  - `npm run lint`: PASS
  - `npm run build`: PASS
  - `npm run db:migrate`: PASS
  - `npm run db:seed`: PASS
  - curl `/api/articles`, `/api/articles/:slug`, `/api/magazines`, `/api/magazines/:slug`: PASS
  - curl 400/404 응답 포맷(`{error:{code,message}}`): PASS
- front
  - `npm run build`: PASS

실행 커맨드(검증에 사용):
```bash
# backend
cd /Users/ijunseo/Downloads/Arte\\ Codex/backend
npm run lint
npm run build
npm run db:migrate
npm run db:seed

# backend read endpoints + error format
curl \"http://127.0.0.1:3001/api/articles?page=1&pageSize=10\"
curl \"http://127.0.0.1:3001/api/articles/<slug>\"
curl \"http://127.0.0.1:3001/api/magazines\"
curl \"http://127.0.0.1:3001/api/magazines/<slug>\"
curl \"http://127.0.0.1:3001/api/articles?page=0&pageSize=10\"
curl \"http://127.0.0.1:3001/api/articles/not-found-slug\"

# front
cd /Users/ijunseo/Downloads/Arte\\ Codex
npm run build
```

> 주의: 문서/콘솔/로그 어디에도 secret 값(.env 값, 토큰, 키, 서명, 쿠키, 영수증)을 적지 않는다.
