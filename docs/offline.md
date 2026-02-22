# Offline Save / Library

## 개요
오프라인 기능은 `IndexedDB`를 사용해 동작합니다.

- 저장(`Save`)은 명시적으로 사용자가 버튼을 눌렀을 때만 수행됩니다.
- prefetch는 읽기 체감 속도 개선용이며, 오프라인 보장을 의미하지 않습니다.

## 저장 구조
DB 이름: `arte_offline`

스토어:
- `saved_articles` (`key=slug`)
  - `articleJson`(ArticleDetailDTO 문자열)
  - `savedAt`, `updatedAt`, `title`, `dek`, `cover`, `magazineSlug`
- `saved_assets` (`key=url`)
  - `blob`, `contentType`, `sizeBytes`, `savedAt`
- `reading_progress` (`key=slug`, 예약)

## 제약
- 민감정보(토큰/Authorization/유저 식별정보)는 저장하지 않습니다.
- 이미지 blob 캐시는 best-effort입니다.
- CORS 정책 때문에 일부 이미지 URL은 blob 캐시에 실패할 수 있습니다.
- blob 캐시 실패 시 앱은 placeholder/원본 URL로 안전하게 동작합니다.

## 용량 정책
- 저장 글 최대: 30개
- 저장 시 이미지 캐시 최대: 글당 12개
- 전체 이미지 레코드 상한: `30 * 12`
- 상한 초과 시 오래된 항목부터 자동 정리됩니다.

## 오프라인 fallback 규칙
아티클 상세에서:
1. 온라인이면 API 우선
2. 오프라인 또는 네트워크 실패면 `saved_articles` fallback 시도
3. 저장본이 없으면 안내 문구 표시(크래시 없음)

서버가 정상 응답한 404/403 같은 정책 에러는 fallback 대상이 아닙니다.

## 테스트 방법
1. 온라인에서 아티클 상세 진입
2. `저장` 버튼 클릭 후 완료 메시지 확인
3. `/saved` 목록에 항목 표시 확인
4. DevTools Network `Offline` 또는 기기 비행기 모드로 전환
5. `/saved`에서 저장한 글 열기
6. 본문/일부 이미지가 렌더되는지 확인
7. 저장되지 않은 slug로 진입 시 안내 문구 확인

## Prefetch와 Save 차이
- Prefetch: 메모리 캐시 기반, 빠른 재진입 목적
- Save: IndexedDB 영속 저장, 오프라인 열람 목적
