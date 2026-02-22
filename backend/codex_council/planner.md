# Codex1 Planner

## 목표
Orbit에 대해 다음을 구현하기 위한 실행 계획을 정의한다.
- 부서/직급별 가계도(계층 트리) 시각화
- 관리자에 의한 직급별 담당자 지명(assignment/nomination)
- 인증/권한(관리자만 지명 가능) 일관성 확보

## 범위
- 코드 구현은 Codex2가 수행한다.
- 본 문서는 작업 분해, 순서, 검증 기준, 리스크 대응만 다룬다.

## 실행 계획

### 1. 현재 상태 진단
1. 현재 데이터 모델에서 `department`, `task`, `user/auth` 구조를 확인한다.
2. 프론트에서 계층 트리 렌더링에 필요한 최소 데이터 스키마를 정의한다.
3. 관리자 권한 판정 규칙(예: 환경변수 기반 admin email allowlist)을 확정한다.

산출물:
- 계층 노드 DTO 초안
- 관리자 권한 판정 규칙 문서화

### 2. 백엔드 도메인 모델 확장
1. `OrgHierarchyNode`(가칭) 엔티티를 추가한다.
   - 필드 예시: `department_id`, `position_code`, `position_name`, `level`, `assignee_name`, `assignee_email`, `is_locked`, `nominated_by`, `updated_at`
2. 제약조건을 추가한다.
   - `(department_id, position_code)` 유니크
3. 시드/초기화 로직을 넣어 기존 부서에도 기본 직급 슬롯이 생성되도록 한다.

산출물:
- 모델/스키마/시드 반영
- 기존 데이터와의 하위호환 보장

### 3. 백엔드 API 설계/구현
1. `GET /api/hierarchy`
   - 부서별 직급 트리 노드 목록 반환
2. `PATCH /api/hierarchy/{id}`
   - 관리자만 담당자 지명 수정 가능
   - 잠금 노드는 수정 거부
3. `GET /api/me` 확장
   - `is_admin` 플래그 포함
4. 권한 처리
   - SSO 사용자 정보 + admin allowlist 기반 권한 판정

산출물:
- API 명세(요청/응답/에러 코드)
- 권한 실패(401/403) 동작 일관성

### 4. 프론트엔드 정보구조 재정의
1. 기존 카드 2단 구조를 다단 계층 트리로 교체한다.
2. 부서별 lane 안에서 `level` 순으로 직급 카드 체인을 렌더링한다.
3. 확장 패널에 `Nomination` 섹션 추가:
   - 관리자: 입력 + 저장 버튼
   - 일반 사용자: 읽기 전용 목록
4. 저장 성공/실패/권한 오류 상태 메시지 처리

산출물:
- 계층 트리 렌더링
- 지명 편집 UX

### 5. 데이터 동기화/상태관리
1. 초기 로드 시 다음 병렬 조회:
   - summary, departments, tasks, finance, predictions, rl, hierarchy
2. 지명 저장 후 hierarchy 재조회 및 화면 재렌더링
3. 인증 상태 변화 시 UI 권한 상태 재반영

산출물:
- 단일 refresh 흐름에 hierarchy 포함
- stale 데이터 최소화

### 6. 검증 전략
1. 백엔드
   - compile/import 체크
   - `GET /api/hierarchy` 200
   - 관리자 `PATCH` 200
   - 비관리자 `PATCH` 403
2. 프론트
   - JS syntax check
   - 로그인/비로그인/관리자별 UI 분기 확인
3. 수동 시나리오
   - 직급 지명 저장 후 즉시 화면 반영
   - 잠금 노드 수정 시 거부 메시지 확인

산출물:
- 체크리스트 기반 검증 로그

## 리스크 및 대응
1. 리스크: 관리자 판정 오탐/누락
- 대응: `ORBIT_ADMIN_EMAILS` 명시, 미설정 시 개발모드 fallback 정책 문서화

2. 리스크: 기존 부서 데이터에 계층 노드 없음
- 대응: 조회 시 `ensure_hierarchy_nodes` 실행으로 self-healing

3. 리스크: 프론트가 너무 많은 책임 보유
- 대응: 렌더링 함수 분리(`buildHierarchyChain`, `buildNominationEditor` 등)

## Codex2 작업 순서 제안
1. 모델/스키마/시드
2. API/권한
3. 프론트 렌더링/지명 액션
4. 검증 및 문서 반영

## 완료 기준(Definition of Done)
- 부서별 다단 계층 트리가 화면에 표시된다.
- 관리자 계정만 직급 담당자 지명을 수정할 수 있다.
- 저장 즉시 트리에 반영된다.
- 401/403/잠금 노드 에러가 사용자에게 명확히 표시된다.
- 관련 API/환경변수가 README에 문서화된다.
