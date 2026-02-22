# Experiments v1 (Server-driven)

## 목적
- 프론트 재배포 없이 실험 on/off, 상태 전환, variant config 변경을 운영에서 제어합니다.
- 동일 사용자/기기(`subject`)는 항상 같은 variant를 받습니다.

## 구성 요소
- `Experiment`
  - `env`: `staging | production`
  - `key`: 예) `paywall_v1`
  - `status`: `draft | running | paused | ended`
  - `variants`: `[{ id, weight, config }]`
- `ExperimentAssignment`
  - `(env, experimentKey, subjectType, subjectId)` unique
  - 같은 subject에 대한 재요청/재실행에 멱등

## Subject 규칙
- 우선순위:
  1. 로그인 사용자: `subjectType=user`, `subjectId=userId`
  2. 비로그인: `subjectType=client`, `subjectId=X-Client-Id`
- `X-Client-Id`가 없으면 서버는 IP+UA 해시 기반 fallback id를 사용합니다.

## 결정적 버킷팅
- 입력: `env + experimentKey + subjectType + subjectId + EXPERIMENT_SALT`
- SHA-256 해시를 버킷(0..9999)으로 변환
- variant weight 합(100) 기반으로 variant 선택
- 결과는 assignment upsert로 저장

## API
- Public
  - `GET /api/public/experiments`
  - 응답: `{ data: { experiments: Record<string, { variant, config }> } }`
  - `status=running` 실험만 반환
- Admin (RBAC: admin/editor)
  - `GET /api/admin/experiments`
  - `POST /api/admin/experiments`
  - `PUT /api/admin/experiments/:id`

## 운영 규칙
- `running`만 노출됩니다. 즉시 중단은 `paused` 또는 `ended`로 전환합니다.
- variant weight 합은 반드시 `100`이어야 합니다.
- variant config에 민감정보(토큰/키/시크릿/영수증) 저장 금지.

## 롤백
1. `/admin` → Experiments 탭 진입
2. 해당 실험 선택
3. `status`를 `paused`로 변경
4. 저장
5. 클라이언트 다음 fetch부터 실험 비활성 반영
