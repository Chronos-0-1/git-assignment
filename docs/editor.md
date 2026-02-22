# Admin Blocks Editor

## Supported block types (contracts 기반)
- `paragraph` (`text`)
- `heading` (`level`, `text`)
- `figure` (`figure.url`, `figure.alt`, `figure.caption?`, `figure.credit?`)
- `pullQuote` (`quote`, `attribution?`)
- `note` (`text`, `tone?`)
- `threeEmbed` (`provider`, `embedId`, `url?`, `title?`)

위 타입은 `/Users/ijunseo/Downloads/Arte Codex/backend/src/contracts/content.ts`의 `blockSchema`를 기준으로 검증됩니다.

## Editing workflow
1. `admin.html`에서 `Articles`로 이동.
2. Draft 선택 후 블록 추가/수정/순서 변경.
3. `Save Draft`로 저장 (저장 전 `blockSchema[]` 검증).
4. `Preview Token` 발급 후 `Open Preview`로 확인.
5. `Schedule` 또는 `Publish` 실행.

## Import/Export JSON
- `Export JSON`: 현재 blocks 배열을 클립보드로 복사.
- `Import JSON`: 붙여넣은 JSON을 `blockSchema[]`로 검증 후 적용.
- 검증 실패 시 저장되지 않으며 에러가 표시됩니다.

## Unknown block fallback
- 지원되지 않는 타입은 JSON 에디터로 열립니다.
- JSON 수정 후 `Apply JSON`으로 반영할 수 있습니다.
- 단, 최종 저장은 `blockSchema[]` 검증을 통과해야 합니다.

## Lint / Derived
- `Content Lint`: figure의 `alt/caption/credit/url` 이슈 확인.
- `Rebuild Derived`: search/derived 데이터 재생성.
- 백엔드에서 미구현(404)이면 UI에서 안내만 표시합니다.

## Policy
- 프리뷰 토큰은 로그/스토리지에 저장하지 않고 즉시 복사/열기만 수행합니다.
- 민감정보(인증 토큰, 결제 토큰 등)는 화면/로그에 노출하지 않습니다.
