# Image Variants (Mobile Optimization)

This project uses pre-generated image variants (not runtime resizing) to keep API load predictable and simplify CDN caching.

## Policy

- Source upload stays unchanged (`Asset` stores original URL/key/meta).
- Variants are generated as static files and tracked in `AssetVariant`.
- Default policy (env-driven):
  - widths: `720,1080,1440`
  - formats: `webp`
  - quality: `78`
  - autogen on upload: `true`
- Upscaling is disabled (variants wider than source image are skipped).

## Env Keys (names only)

- `ASSET_VARIANTS_ENABLED`
- `ASSET_VARIANTS_FORMATS`
- `ASSET_VARIANTS_WIDTHS`
- `ASSET_VARIANTS_QUALITY`
- `ASSET_VARIANTS_AUTOGEN_ON_UPLOAD`
- `ASSET_VARIANTS_MAX_SOURCE_BYTES`

## Storage Key Rule

If original `storageKey` is:

- `images/2026/02/<uuid>.jpg`

variants are stored as:

- `images/variants/2026/02/<uuid>/w720.webp`
- `images/variants/2026/02/<uuid>/w1080.webp`
- `images/variants/2026/02/<uuid>/w1440.webp`

(For non-`images/` keys, variants are placed under `variants/...`.)

## Admin APIs

- `GET /api/admin/assets/:id/variants` (admin/editor)
- `POST /api/admin/assets/:id/variants/generate` (admin only)
  - optional body: `{ widths?: number[], formats?: ["webp"|"jpeg"|"png"], quality?: number }`

All responses follow Issue02 shape.

## Backfill Existing Assets

```bash
cd backend
npm run assets:variants:backfill
npm run assets:variants:backfill -- --limit=100 --onlyMissing=true
```

## Frontend Usage (Current Block Shape)

Current content blocks use figure `url` (not `assetId`).

- Choose URL-rule based usage (Option B): derive predictable variant URLs from original URL path.
- `AssetVariant` DB rows are still stored for operations/audit/backfill management.
- If future blocks include `assetId`, frontend can switch to resolver/API-driven srcset generation.

Example `picture` usage:

```html
<picture>
  <source
    type="image/webp"
    srcset="/uploads/images/variants/2026/02/<uuid>/w720.webp 720w,
            /uploads/images/variants/2026/02/<uuid>/w1080.webp 1080w,
            /uploads/images/variants/2026/02/<uuid>/w1440.webp 1440w"
    sizes="100vw"
  />
  <img src="/uploads/images/2026/02/<uuid>.jpg" alt="..." loading="lazy" decoding="async" />
</picture>
```

## Ops Recommendations

- Use `s3` driver in staging/production.
- Serve `S3_PUBLIC_BASE_URL` through CDN.
- Keep originals immutable and cache variants aggressively.
- Never log authorization headers, secrets, tokens, or raw key values.
