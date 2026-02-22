# Admin Sticky Scenes Guide

## What It Adds
- Article `blocks`에 `stickyScene` 블록 타입을 추가합니다.
- Admin Articles 화면에서 Scene를 추가/순서변경/복제/삭제하고 저장할 수 있습니다.
- Reader(모바일)에서 Scene 구간은 배경 미디어가 스크롤에 따라 바뀌고, 텍스트 오버레이는 고정됩니다.

## Authoring Flow
1. Admin > `Articles`에서 글을 선택합니다.
2. `Scenes` 패널에서 `+ Add Scene`을 누릅니다.
3. Scene 블록을 선택한 뒤 아래 필드를 입력합니다.
   - `indexLabel` (예: `01`)
   - `title`
   - `caption lines` (최대 4줄, 빈 줄은 저장 시 제거)
   - `assetId` + `mediaUrl` (Asset Picker/Upload로 선택 권장)
   - 옵션: `scrim`, `align`, `tone`
4. `Save Draft`를 눌러 저장합니다.

## Asset Picker / Upload
- Scene 편집 패널에서 `Open Asset Picker`로 기존 에셋 검색/선택.
- 같은 패널에서 파일 업로드 후 즉시 해당 Scene에 연결 가능.
- 업로드 시 `alt`는 필수입니다.

## Validation Rules
- `captionLines`: 1~4줄, 각 줄 trim 후 비어 있으면 제거.
- 각 줄 최대 200자.
- `assetId` 필수.
- Admin Scenes 패널에서 누락 경고를 표시합니다.

## Mobile Reader Behavior
- 연속된 `stickyScene` 블록은 하나의 Sticky Scene 트랙으로 렌더됩니다.
- Scene 전환:
  - 기본: 스크롤 기반 active scene 계산 + 배경/텍스트 모션(zoom, slide, crossfade)
  - 같은 사진(`assetId`/`mediaUrl` 동일) 연속 시 자동 Smart Animate 모드로 연결됩니다.
  - 가로로 긴 이미지(파노라마)는 스크롤에 맞춰 천천히 패닝됩니다.
  - 사용자 설정(`Profile > Reading Settings > 가로 이미지 전환 속도`)으로 패닝 속도를 조절할 수 있습니다.
  - `prefers-reduced-motion`: 전환 효과 최소화(즉시 전환)
- 다음 Scene 미디어는 사전 로드합니다.

## Preview
- Articles 에디터의 `Preview Mobile` 버튼으로 `/articles/:slug`를 새 탭에서 열어 실제 모바일 리더 레이아웃을 확인합니다.
