# Reading Settings v1

## Scope
- Front-only implementation (Vite React SPA + Capacitor WebView compatible)
- Local persistence with `localStorage`
- No backend API dependency in v1

## Stored settings
- Storage key: `arte.readingSettings.v1`
- Shape:
  - `version: 1`
  - `fontScale: number` (0.9 ~ 1.3)
  - `lineHeight: number` (1.5 ~ 2.0)
  - `contentWidth: "narrow" | "normal" | "wide"`
  - `theme: "system" | "light" | "dark"`
  - `motion: "system" | "reduce" | "full"`

If stored JSON is invalid/corrupted, the app falls back to defaults without crashing.

## Applied CSS variables and attributes
The provider applies values to `document.documentElement`:
- `data-theme="light|dark"`
- `data-reduce-motion="1|0"`
- `--rs-font-scale`
- `--rs-line-height`
- `--rs-content-max`

Primary style entry:
- `/Users/ijunseo/Downloads/Arte Codex/src/styles/reading-settings.css`

Main reading selectors:
- `.reading-content` (content width)
- `.reading-body` (base reading typography)
- `.reading-heading`, `.reading-paragraph`, `.reading-pullquote`, `.reading-note`
- `.reading-summary`, `.reading-meta`, `.reading-caption`

## Reduce Motion policy (v1)
When reduce motion is enabled (`motion=reduce` or `motion=system` + OS reduce):
- Screen transition duration is reduced to near-zero
- Cinema hero/layer animations use reduced-motion branch
- Video autoplay is disabled and preload is minimized (`metadata`)
- Smooth resume scroll changes to instant scroll in article detail

This is a low-risk reduction strategy, not a full animation shutdown.

## Accessibility
- Reading controls in settings use labeled sliders/buttons
- Segmented controls use `aria-pressed`
- Works with touch and keyboard interaction

## v2 TODO (server sync)
- Add authenticated sync endpoint (example): `/api/me/preferences/reading`
- Keep local-first behavior with server reconciliation on login
- Add migration strategy from `v1` key if schema evolves
