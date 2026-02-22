# Publishing Workflow

## 상태 머신
- `draft` -> `scheduled` -> `published` -> `archived`
- `published` -> `draft` (`unpublish`, admin only)
- `scheduled` -> `published` (수동 publish 또는 cron 자동 publish)

## 권한/엔드포인트
- `GET /api/admin/articles` (`admin/editor`): 목록 + 상태/검색 필터
- `POST /api/admin/articles` (`admin/editor`): draft 생성
- `GET /api/admin/articles/:key` (`admin/editor`): 상세 조회 (`:key`는 id 또는 slug)
- `PATCH /api/admin/articles/:key` (`admin/editor`): 수정
- `POST /api/admin/articles/:key/schedule` (`admin/editor`): 예약 발행
- `POST /api/admin/articles/:key/publish` (`admin/editor`): 즉시 발행
- `POST /api/admin/articles/:key/unpublish` (`admin`): draft 복귀
- `POST /api/admin/articles/:key/archive` (`admin/editor`): 아카이브
- `GET /api/admin/articles/:key/revisions` (`admin/editor`): 리비전 목록
- `GET /api/admin/articles/:key/revisions/:revision` (`admin/editor`): 리비전 상세
- `POST /api/admin/articles/:key/rollback` (`admin`): 특정 리비전으로 롤백
- `POST /api/admin/articles/:key/preview-token` (`admin/editor`): 프리뷰 토큰 발급
- `GET /api/preview/articles/:slug?token=...` (public): 토큰 기반 프리뷰

## 리비전 정책
- create/update/schedule/publish/unpublish/archive/rollback/auto_publish 시점마다 리비전이 생성됩니다.
- 리비전은 `ArticleRevision.snapshot`에 저장되며 rollback 시 원본 blocks/tags/authors/status를 복원합니다.
- rollback 성공 후에도 현재 상태를 다시 리비전으로 남겨 감사 추적이 가능합니다.

## 프리뷰 링크 정책
- 토큰 기반 URL: `/preview/articles/:slug?token=<token>`
- 기본 TTL: 60분 (`ttlMinutes`로 조정 가능)
- 토큰 만료/불일치 시 `401` 응답을 반환합니다.
- 토큰은 URL 공유용으로만 사용하고, 프론트 로컬 저장소에는 보관하지 않습니다.

## 예약 발행 자동화
- Cron job 이름: `publish_scheduled_articles`
- 실행 조건: `status=scheduled` && `scheduledAt <= now`
- 실행 결과:
  - `status=published`
  - `publishedAt=now`
  - `scheduledAt=null`
  - derived 인덱스 재생성 + `auto_publish` 리비전 기록

권장 스케줄:
- hourly (매시 1회)
- 트래픽이 큰 경우 10~30분 주기 대신 배치 처리량(`take`)을 조정

## 운영 체크
- Preview 링크는 만료 시간을 짧게 유지(기본 60분)
- Rollback은 admin만 수행
- public API(`/api/articles*`)는 기존과 동일하게 `published`만 노출
- 모든 API는 Issue02 응답 형식 유지
