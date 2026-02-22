# Week 1: Backend Map - Common Rules One Page

대상: 백엔드를 처음 배우는 일반 대학생  
범위: `/src/lib/api-response.ts`, `/src/lib/validate.ts`, `/src/lib/api-error.ts`

---

## 1) 이 3개 파일이 왜 중요한가

백엔드 API는 보통 아래 3가지를 매 요청마다 반복합니다.

1. 입력이 올바른지 검사한다.
2. 성공/실패 응답 형식을 일관되게 만든다.
3. 실패를 코드+상태코드로 표준화한다.

이 저장소에서는 그 역할을 다음 파일이 담당합니다.

- `api-response.ts`: 응답 형식 표준화 + 공통 래퍼(`withApiHandler`)
- `validate.ts`: Query/Params/Body 입력 검증
- `api-error.ts`: 에러 코드 사전 + HTTP 상태코드 매핑

---

## 2) 공통 응답 규칙 (반드시 통일)

### 성공: 단일/객체
```json
{ "data": ... }
```

### 성공: 목록/페이지네이션
```json
{
  "items": [...],
  "pageInfo": {
    "page": 1,
    "pageSize": 20,
    "totalItems": 120,
    "totalPages": 6,
    "hasNextPage": true,
    "hasPreviousPage": false
  }
}
```

### 실패
```json
{
  "error": {
    "code": "BAD_REQUEST",
    "message": "Invalid query. page: Expected number, received string"
  }
}
```

핵심: 같은 API 계열에서 응답 모양을 섞지 말아야 프론트엔드가 안정적으로 파싱할 수 있습니다.

---

## 3) 파일별 핵심 포인트

## 3-1) `api-response.ts`

### A. 응답 생성 함수
- `dataResponse(data)`: `{ data }`
- `listResponse(items, pageInfo)`: `{ items, pageInfo }`
- `itemsResponse(items)`: `{ items }`
- `errorResponse(code, message)`: `{ error: { code, message } }`

### B. `withApiHandler`가 하는 일
라우트 함수를 감싸서 아래 공통 처리를 자동으로 적용합니다.

1. `requestId` 부여
2. 운영 환경에서 `/api/admin/dev/*` 차단
3. 관리자 IP allowlist 검사
4. 공통 레이트리밋 검사
5. 성공/실패 로깅
6. 에러를 표준 에러 응답으로 변환
7. 보안 헤더/캐시 헤더 기본값 적용

즉, 라우트 작성자는 "비즈니스 로직"에 집중하고, 공통 안전장치는 래퍼가 처리합니다.

## 3-2) `validate.ts`

입력 검증 함수 4개:

- `validateQuery(request, schema)`
- `validateParams(params, schema)`
- `validateAsyncParams(paramsPromise, schema)`
- `validateBody(request, schema)`

내부 공통 규칙:

- `safeParse` 실패 시 `ApiError(BAD_REQUEST, ...)` 발생
- 쿼리 파라미터 중복(`?tag=a&tag=b`)은 배열로 변환
- JSON 바디 파싱 실패도 `BAD_REQUEST`

핵심: "검증은 비즈니스 로직 전에" 실행됩니다.

## 3-3) `api-error.ts`

### A. 에러 코드 사전
예: `BAD_REQUEST`, `UNAUTHORIZED`, `FORBIDDEN`, `NOT_FOUND`, `INTERNAL` 등

### B. 상태코드 매핑
- `BAD_REQUEST -> 400`
- `UNAUTHORIZED -> 401`
- `FORBIDDEN -> 403`
- `TOO_MANY_REQUESTS -> 429`
- `INTERNAL -> 500`

### C. `ApiError` 클래스
- `code`, `status`, `message`를 한 객체로 관리
- throw 하면 `withApiHandler`에서 표준 에러 응답으로 변환

---

## 4) 요청 1개가 처리되는 흐름 (학생용 지도)

1. 클라이언트가 `/api/...` 호출
2. 라우트가 `withApiHandler` 내부에서 실행
3. 라우트 초반에 `validateQuery/Params/Body` 실행
4. 검증 실패면 즉시 `BAD_REQUEST` 응답
5. 검증 통과면 비즈니스 로직 + DB 접근
6. 성공 시 `dataResponse` 또는 `listResponse` 반환
7. 예외 발생 시 `ApiError` 기준으로 `errorResponse` 반환

---

## 5) 라우트 작성 체크리스트 (Week 1 종료 기준)

- [ ] 입력 검증 함수를 사용했는가?
- [ ] 성공 응답을 `{ data }` 또는 `{ items, pageInfo }`로 통일했는가?
- [ ] 실패 응답이 `{ error: { code, message } }` 형태인가?
- [ ] 에러 코드를 문자열 하드코딩하지 않고 `API_ERROR_CODE`를 사용했는가?
- [ ] `withApiHandler`로 공통 보호장치를 적용했는가?

---

## 6) 20분 실습 과제

과제: 새 GET 라우트를 하나 만든다고 가정하고 의사코드 작성

요구사항:

1. `page`, `pageSize` 쿼리 검증 (`zod`)
2. 검증 실패 시 `BAD_REQUEST`
3. 성공 시 `{ items, pageInfo }` 반환
4. 예외는 `ApiError` 사용
5. 라우트는 `withApiHandler`로 감싸기

제출 형식:
- "요청 예시 URL 1개"
- "성공 JSON 예시 1개"
- "실패 JSON 예시 1개"

---

## 7) 기억할 한 문장

"이 백엔드는 입력은 `validate`, 실패는 `ApiError`, 출력은 `api-response`로 표준화한다."
