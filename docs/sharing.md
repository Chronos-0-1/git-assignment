# Sharing & Link Preview v1

## Share URL policy
- Article share URL: `https://<PUBLIC_SHARE_ORIGIN>/share/articles/:slug`
- Magazine share URL: `https://<PUBLIC_SHARE_ORIGIN>/share/magazines/:slug`
- Canonical web URL:
  - `https://<PUBLIC_WEB_ORIGIN>/articles/:slug`
  - `https://<PUBLIC_WEB_ORIGIN>/magazines/:slug`

앱에서 공유할 때는 canonical URL 대신 `/share/*` URL을 기본으로 사용합니다.  
이유: 메신저/봇 환경에서 SPA JS를 실행하지 않아도 OG preview를 안정적으로 읽을 수 있기 때문입니다.

## Why server HTML OG is required
- Slack / Kakao / iMessage / many messengers fetch raw HTML only.
- SPA client-side meta injection is usually ignored by preview bots.
- `/share/*` routes return server-rendered HTML with:
  - `og:title`, `og:description`, `og:image`, `og:url`, `og:type`
  - `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image`
  - `link rel="canonical"`

## Bot-safe behavior
- v1 does **not** use auto redirect (`meta refresh`, JS redirect).
- Share landing body provides two explicit links:
  - `앱에서 열기` (`arte://article/:slug`, `arte://magazine/:slug`)
  - `웹에서 열기` (canonical web URL)

## Env
- Backend:
  - `PUBLIC_WEB_ORIGIN`
  - `PUBLIC_SHARE_ORIGIN` (optional, fallback to `PUBLIC_WEB_ORIGIN`)
  - `PUBLIC_DEFAULT_OG_IMAGE_URL`
- Front:
  - `VITE_PUBLIC_WEB_ORIGIN`
  - `VITE_PUBLIC_SHARE_ORIGIN` (optional, fallback to `VITE_PUBLIC_WEB_ORIGIN`)

## Preview test checklist
1. `curl -sS http://localhost:3001/share/articles/<slug> | head -n 60`
2. `og:*` / `twitter:*` meta tags exist.
3. `og:image` is absolute `https://...` URL.
4. Slack에 링크 붙여넣기 후 카드가 표시되는지 확인.
5. 카카오 나에게 보내기에서 미리보기가 뜨는지 확인.
6. iMessage에서 제목/설명/이미지 표시 확인.
7. 잘못된 slug는 `404 HTML`로 내려오는지 확인(500 금지).

## Troubleshooting
- 이미지 미리보기가 안 뜨면:
  - 절대 URL인지 확인 (`http(s)://...`)
  - 외부에서 접근 가능한지 확인 (private bucket/403 여부)
  - HTTPS 인증서/리다이렉트 체인 확인
- 프리뷰가 오래 캐시되면:
  - `Cache-Control` 조정
  - 메신저별 캐시 만료 시간 대기
