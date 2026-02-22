# Share Links

## Canonical URL policy
- Article canonical: `https://<PUBLIC_WEB_ORIGIN>/articles/:slug`
- Magazine canonical: `https://<PUBLIC_WEB_ORIGIN>/magazines/:slug`
- Article share landing: `https://<PUBLIC_SHARE_ORIGIN>/share/articles/:slug`
- Magazine share landing: `https://<PUBLIC_SHARE_ORIGIN>/share/magazines/:slug`
- No auth token, no user identifier, no secret query parameter.

## Frontend utilities
- `src/lib/share.ts`
  - `buildArticleUrl(slug)`
  - `buildMagazineUrl(slug)`
  - `buildArticleDeepLink(slug)`
  - `buildMagazineDeepLink(slug)`
  - `shareUrl({ title, text, url })`

Fallback strategy:
1. `navigator.share` if available
2. `navigator.clipboard.writeText` fallback
3. Unsupported message fallback

## UI
- Article detail screen includes a share action.
- Magazine (cinema) screen includes a share action.

## Env
- `VITE_PUBLIC_WEB_ORIGIN` controls canonical share URL origin.
- `VITE_PUBLIC_SHARE_ORIGIN` controls `/share/*` landing URL origin.
- `VITE_DEEPLINK_SCHEME` controls custom scheme (default: `arte`).
