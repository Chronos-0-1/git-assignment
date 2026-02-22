# Continue Reading v1

## 목적

- 사용자가 읽던 글을 이어서 볼 수 있도록 진행률 기반 목록을 제공합니다.
- 로그인 사용자와 비로그인 사용자(해시된 client subject) 모두 지원합니다.

## 데이터/주체 규칙

- 저장 테이블: `ReadingState`
- subject 규칙
  - 로그인: `subjectType=user`, `subjectId=userId`
  - 비로그인: `subjectType=client`, `subjectId=sha256(PERSONALIZATION_SALT + X-Client-Id)`
- 원문 `X-Client-Id`는 저장하지 않습니다.

## API

- `POST /api/telemetry/reading`
  - body: `{ slug, event: "open" | "progress" | "complete", progress?, durationMs? }`
  - `progress` 이벤트는 진행률(0..1) 업데이트 용도입니다.
  - 응답은 항상 `{ data: { ok: true } }` 입니다.
- `GET /api/reading/continue?limit=10`
  - 진행 중인 글만 반환합니다.
  - 조건: `completedAt == null` && `0.05 <= progress < 0.98`
  - 응답: `{ items: [{ article, progress, lastSeenAt }] }`
- `POST /api/reading/clear`
  - subject 기준으로 읽기 기록을 삭제합니다.
  - 응답은 항상 `{ data: { ok: true } }` 입니다.

## UX 정책

- 글 상세 진입 시 `open` 1회.
- 읽는 중 `progress`는 스팸 방지를 위해:
  - 진행률이 5% 이상 변했을 때 또는
  - 마지막 전송 후 15초 이상일 때만 전송.
- 완독 판단 시 `complete` 1회.
- 자동 스크롤은 하지 않고, `이어서 읽기 (xx%)` 버튼을 눌렀을 때만 해당 지점으로 이동합니다.

## 안전장치

- `KILL_PERSONALIZATION=1`이면:
  - telemetry 저장 스킵
  - continue 목록 빈 배열 반환
- subject `optOut=true`이면:
  - telemetry 저장 스킵
  - continue 목록 빈 배열 반환

## 제약(v1)

- resume 지점은 문서 내 앵커가 아닌 “문서 높이 비율” 기반 근사치입니다.
- 디바이스/브라우저별 폰트/레이아웃 차이에 따라 위치 오차가 있을 수 있습니다.
