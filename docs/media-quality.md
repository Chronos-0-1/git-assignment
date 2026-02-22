# Media Quality Pipeline (Images v1)

## Goal
- 업로드한 원본 이미지를 기준으로 고정 variants를 생성해 모바일 렌더 품질/속도를 안정화합니다.
- 프론트는 viewport에 맞는 variant를 우선 사용하고, variant가 없으면 원본으로 안전 fallback 합니다.

## Backend Policy
- 기본 formats: `webp`
- 기본 widths: `720,1080,1440`
- 기본 quality: `78`
- 업로드 시 자동 생성: `ASSET_VARIANTS_AUTOGEN_ON_UPLOAD=true`
- 생성 실패 시 업로드 자체는 성공 유지(variant는 추후 backfill 가능)

## Storage Rule
원본 `storageKey`가 `images/2026/02/<uuid>.jpg` 라면 variants:
- `images/variants/2026/02/<uuid>/w720.webp`
- `images/variants/2026/02/<uuid>/w1080.webp`
- `images/variants/2026/02/<uuid>/w1440.webp`

원본이 `uploads/...` 키를 쓰면 `uploads/variants/...` 경로를 사용합니다.

## Metadata
- `Asset.width` / `Asset.height`는 업로드 시 추출해 저장합니다.
- `AssetVariant`에는 `format/width/height/url/mimeType/sizeBytes`를 저장합니다.
- `blurDataURL`은 v1 범위에서 제외(추후 선택 도입).

## Contract Safety
- 기존 `AssetDTO` 응답 shape는 유지합니다.
- variants 메타는 운영/백필/관리 목적(`AssetVariant`)으로 저장하고,
  public DTO를 강제로 확장하지 않습니다.

## Frontend Delivery
- `VITE_IMAGE_RESIZE_MODE=variant-path`에서 URL 패턴 기반으로 variant를 선택합니다.
- `VITE_IMAGE_VARIANT_WIDTHS=720,1080,1440` 기준으로 `srcset`을 자동 생성합니다.
- variant URL 로드 실패 시 원본 URL로 자동 fallback 합니다.

## Recommended Env
- Front:
  - `VITE_IMAGE_RESIZE_MODE=variant-path`
  - `VITE_IMAGE_VARIANT_WIDTHS=720,1080,1440`
- Backend:
  - `ASSET_VARIANTS_ENABLED=true`
  - `ASSET_VARIANTS_FORMATS=webp`
  - `ASSET_VARIANTS_WIDTHS=720,1080,1440`
  - `ASSET_VARIANTS_AUTOGEN_ON_UPLOAD=true`

## Operations
- 기존 원본 자산 일괄 생성:

```bash
cd backend
npm run assets:variants:backfill
```

- 필요한 경우 제한 실행:

```bash
cd backend
npm run assets:variants:backfill -- --limit=100 --onlyMissing=true
```

## Video (v1)
- v1에서는 이미지 파이프라인을 우선 적용합니다.
- 비디오는 원본 업로드 + poster 별도 관리 정책만 유지하고,
  HLS/트랜스코딩은 별도 티켓에서 도입합니다.
