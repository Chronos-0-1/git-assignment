# Image Strategy v1

## Objective
- Reduce mobile payload size and decoding cost.
- Prevent layout shift while keeping offline saved-content compatibility.

## Runtime rules
- Use `SmartImage` for article/search/saved/preview surfaces.
- Defaults:
  - `loading="lazy"` (unless `priority`)
  - `decoding="async"`
  - aspect ratio reserved via `width/height` or `aspectRatio`
- Offline mode:
  - when `preferOffline=true`, blob cache is checked first.
  - if blob is missing, fall back to network URL gracefully.

## Resize URL strategy (provider-agnostic)
- `src/lib/imageUrl.ts` supports query-parameter transforms in a safe opt-in mode.
- Front env:
  - `VITE_IMAGE_RESIZE_MODE=none|query`
  - `VITE_IMAGE_WIDTH_PARAM` (default `w`)
  - `VITE_IMAGE_QUALITY_PARAM` (default `q`)
  - `VITE_IMAGE_DEFAULT_QUALITY` (default `75`)

Default is `none` to avoid breaking providers that do not support URL transforms.

## Recommended target sizes
- List/card thumbnail: ~`w=640`
- Article figure (body): ~`w=1280`
- Cover/hero (detail): ~`w=1280`

## CDN/provider options
- Cloudflare Images / Imgix / Cloudinary / CMS-native transforms.
- Use signed URLs or allowlists if provider supports origin protection.
- Avoid backend image proxying unless absolutely required (cost and abuse risk).

## Offline cache notes
- Offline asset cache is best-effort (CORS may block some origins).
- If image blob fetch fails, app should keep rendering with placeholders/network fallback.
- Do not store auth tokens or personalized signed URLs in offline cache keys.
