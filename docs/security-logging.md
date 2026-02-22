# Security Logging Policy

## 절대 로그 금지 항목
- `Authorization` 헤더 원문
- access token / refresh token / admin session token
- API keys / webhook secrets / base64 key material
- 결제 영수증(receipt), purchase token, raw signature
- Cookie 전체 값
- 비밀번호/비밀번호 재설정 토큰/이메일 인증 토큰 원문

## 허용되는 형태
- 요청 추적: `requestId`, route, method, status code
- 식별자: 필요 시 해시/마스킹 값만 저장
- 웹훅/배치 실패: 에러 요약(최대 길이 제한), payload 전체 금지

## 마스킹 규칙
- 이메일: 부분 마스킹 또는 해시 저장
- 디바이스 토큰: 원문 UI/로그 출력 금지, 내부 저장 시 hash 병행
- 에러 메시지: 외부 입력값 포함 시 축약/정규화

## Sentry/외부 에러 리포팅
- `beforeSend`/scrubber에서 민감 키 제거
- request headers/cookies/body의 토큰류 제거
- payload 전체 업로드 금지

## 운영 원칙
- 디버깅이 필요해도 민감정보 출력은 금지
- 재현이 필요하면 안전한 테스트 데이터로 대체
