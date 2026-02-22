
# Arte Opus

This is a code bundle for Arte Opus. The original project is available at https://www.figma.com/design/VqOrf2srG9HtcDckRXTiWk/Arte-Opus.

## Workspace Structure
- Frontend: Vite (root)
- Backend: Next.js App Router + TypeScript (`/backend`)

## Install
1. Root frontend dependencies:
   - `npm i`
2. Backend dependencies:
   - `cd backend && npm i`

## Run in Development (2 terminals)
1. Terminal 1 (backend, port 3001):
   - `npm run dev:backend`
2. Terminal 2 (frontend, port 3000):
   - `npm run dev:frontend`

## Frontend API Base URL
- Frontend API calls are resolved by `VITE_API_BASE_URL` (`src/lib/apiClient.ts`).
- Dev fallback: `http://localhost:3001` (if env is missing).
- Production/mobile builds: `VITE_API_BASE_URL` must be explicitly set.
- Environment guide: `docs/env.md`.

## Mobile Packaging (Capacitor)
- Staging web build: `npm run build:web:staging`
- Production web build: `npm run build:web:production`
- Android sync (staging): `npm run mobile:sync:android:staging`
- Android sync (production): `npm run mobile:sync:android:production`
- iOS sync (staging, macOS): `npm run mobile:sync:ios:staging`
- iOS sync (production, macOS): `npm run mobile:sync:ios:production`
- Open Xcode project: `npm run mobile:open:ios`
- Open Android Studio project: `npm run mobile:open:android`
- Full guide: `docs/mobile.md`

## Health Check Verification
- Direct backend:
  - `curl http://localhost:3001/api/health`
  - Expected: `{"data":{"ok":true}}`
- Via frontend proxy (`/api -> http://localhost:3001`):
  - `curl http://localhost:3000/api/health`
  - Expected: `{"data":{"ok":true}}`

## API Response Rules
- Success (single/object):
  - `{"data": {...}}`
- Success (list/pagination):
  - `{"items":[...],"pageInfo":{...}}`
- Error:
  - `{"error":{"code":"BAD_REQUEST","message":"Invalid query parameter"}}`
  - `{"error":{"code":"INTERNAL","message":"Internal server error"}}`
  

## Mobile Release Bootstrap Docs

- `docs/mobile-release/01-first-setup.md`
- `docs/mobile-release/02-secrets.md`
- `docs/mobile-release/03-release-flow.md`
- `docs/mobile-release/04-capacitor-setup.md`
- `docs/mobile-release/05-bundle-ids.md`
- `docs/mobile-release/06-ios-testflight.md`
- `docs/mobile-release/07-android-play-internal.md`
- `docs/mobile-release/08-github-environments.md`
- `docs/mobile-release/09-android-branding.md`
- `docs/mobile-release/10-ios-branding.md`
- `docs/mobile-release/11-tagging.md`
- `docs/mobile-release/12-production-cutover.md`
- `docs/mobile-release/13-troubleshooting.md`
- `docs/mobile-release/14-deeplinks.md`
- `docs/mobile-release/15-observability.md`
- `docs/mobile-release/16-store-metadata.md`
- `docs/mobile-release/17-store-ops-runbook.md`
- `docs/mobile-release/18-rollout-strategy.md`
- `docs/mobile-release/19-ios-phased-release.md`
- `docs/mobile-release/20-ops-monitoring.md`
- `docs/mobile-release/legacy-runbook.md` (기존 운영 문서 보존본)
