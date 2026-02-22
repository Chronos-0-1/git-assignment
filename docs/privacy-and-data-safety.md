# Privacy and Data Safety (Store Submission Summary)

이 문서는 App Store Privacy / Google Play Data Safety 입력 시 기준으로 사용하는 요약입니다.

## What we collect/store (high-level)

- Account/Auth
  - 계정 식별자, 세션 정보(운영에 필요한 최소 범위)
- Subscription/Billing
  - entitlement 상태, 상품 ID, 만료 시각 등 권한 판단에 필요한 최소 상태
- Analytics (privacy-first)
  - 이벤트명, 해시된 subject 식별자, 허용된 context/properties만 저장
- Support ticket
  - 문의 카테고리, 메시지, 선택적 연락 이메일, 안전 진단정보

## What we do NOT collect/store

- 결제 영수증 원문 / receipt base64 원문
- Authorization / Cookie 원문
- API keys / webhook secrets / admin secrets
- 비밀번호 평문
- 원문 `X-Client-Id` (해시만 사용)

## Data use purpose

- 인증/계정 운영
- 구독 권한 검증 및 복구
- 고객지원 처리
- 서비스 안정화/품질 개선(분석, 오류 추적)

## Account deletion coverage

- 앱 내 삭제 시작 경로 제공
- 웹 삭제 URL 제공 (`/delete-account`)
- 삭제 대상 데이터는 계정 삭제 정책에 따라 삭제/익명화 처리
- 법적 보관 의무 데이터는 최소 범위로 제한 보관 가능

자세한 삭제 정책: `/Users/ijunseo/Downloads/Arte Codex/docs/account-deletion.md`

## Store form input reminders

- Data Safety/Privacy Label 작성 시:
  - 수집 항목과 실제 저장 항목이 일치하는지 확인
  - 삭제 가능 경로(URL + 앱 내 경로) 기재
  - 민감정보 비저장 정책을 내부 문서와 일치시킬 것
