# Step Sticky Scenes Authoring + Reader Render Plan

- [x] Phase 0 discovery complete with concrete paths:
  - Contracts: `backend/src/contracts/content.ts`, `backend/src/contracts/index.ts`, `backend/src/contracts/publishing.ts`
  - Admin editor: `src/admin/screens/ArticlesScreen.tsx`, `src/admin/blocks/registry.ts`, `src/admin/blocks/editors/BlockEditorPanel.tsx`
  - Admin API client/types: `src/admin/adminApiClient.ts`, `src/admin/types.ts`
  - Existing asset endpoints: `backend/src/app/api/admin/assets/route.ts`, `backend/src/app/api/admin/assets/upload/route.ts`, `backend/src/lib/admin-assets-upload.ts`
  - Reader render: `src/components/ArticleDetailScreen.tsx`, `src/components/PreviewArticleScreen.tsx`, `src/styles/reading-settings.css`
  - Public article read parse path: `backend/src/repositories/articles.ts`, `backend/src/lib/admin-articles.ts`
- [x] Phase 1 (P0): Add additive `stickyScene` contract + admin authoring support (add/reorder/duplicate/delete + asset picker/upload + save).
- [x] Phase 2 (P1): Render sticky scenes on reader with fixed overlay, scroll-driven scene switching, crossfade, preload-next, reduced-motion.
- [x] Phase 3 (P2): Add admin “Preview Mobile” action + docs (`docs/admin-scenes.md`) + validation polish.
- [x] Verification after each phase:
  - backend: `npm run lint`, `npm run build`, `npm run db:migrate`, `npm run db:seed`
  - frontend: `npm run build`
  - result: pass (build/lint/migrate/seed completed on local run)

# Step10 Account Deletion + Data Deletion v1 Plan

- [x] Scan existing account deletion/auth/frontend settings flows and identify compatible extension points.
- [x] Extend Prisma account deletion request model for scheduled execution metadata.
- [x] Add `/api/me/account-deletion` and `/api/me/account-deletion/request` endpoints with zod validation and Issue02 responses.
- [x] Add internal cron endpoint `/api/internal/cron/account-deletions` protected by `X-Cron-Secret`.
- [x] Add admin list endpoint `/api/admin/account-deletions` with pagination/filters.
- [x] Apply deletion plan hardening to remove/anonymize user-linked data during execution.
- [x] Update delete account frontend flow for authenticated request + login guidance on `/delete-account`.
- [x] Update account deletion/env documentation for App Store / Play Store compliance.
- [ ] Run verification: backend lint/build/migrate/test + frontend build.

# Step8.7 Frontend Plan

- [x] Scan current frontend structure and API usage points.
- [x] Add token storage abstraction (`arte.sessionToken`).
- [x] Extend API client with bearer injection and 401 cleanup.
- [x] Add `AuthProvider` for signup/login/logout/me/delete-account lifecycle.
- [x] Add `EntitlementsProvider` and `useEntitlement` helper.
- [x] Add paywall config and UI component.
- [x] Add verify wrapper for `/api/iap/verify`.
- [x] Wire App screens (login/signup/profile/cinema) to auth + entitlement flow.
- [x] Update docs (`docs/iap-client.md`, `docs/env.md`).
- [x] Run lint/build verification.
- [ ] Complete manual test checklist (login→verify→unlock).

# Step8.8 Capacitor IAP Plan

- [x] Scan current Paywall/Auth/Entitlement integration points.
- [x] Install `@capgo/native-purchases` and run `npx cap sync`.
- [x] Add Android billing permission.
- [x] Add IAP product config (`src/config/iap.ts`) and env-driven IDs.
- [x] Add native purchase service wrapper with web-safe guard.
- [x] Connect Paywall to real purchase/restore/manage flow.
- [x] Add/refresh IAP docs (`docs/iap.md`, `docs/env.md`, `.env.example`).
- [x] Run lint/build/build:web/mobile:sync verification.
- [ ] Complete device smoke checklist (native purchase/restore/manage).

# Step8.9 Store Readiness Plan

- [x] Scan current frontend routing/settings and backend account deletion paths.
- [x] Add public legal/support screens (`/privacy`, `/terms`, `/support`, `/account-deletion`) with app-state routing support.
- [x] Add backend public account deletion request endpoint + Prisma model + validation.
- [x] Wire settings menu to legal/support links and in-app deletion flow.
- [x] Add native/web external-link helper and apply where needed.
- [x] Add store submission docs templates (`docs/store-submission.md`, `docs/review-notes-template.md`, `docs/support.md`).
- [x] Update env/docs for new routes and public deletion request flow.
- [x] Run verification: lint/build/mobile sync + backend migrate.

# Step8.10 Mobile Release Pipeline Plan

- [x] Scan existing Fastlane, workflows, scripts, and docs for gap analysis.
- [x] Ensure lanes exist and remain stable: `prepare_web`, `ios_*_beta`, `android_*_internal`.
- [x] Align preflight path with mobile tooling: `scripts/mobile/preflight-secrets.sh`.
- [x] Keep backward compatibility shim: `scripts/ci/preflight-secrets.sh`.
- [x] Enforce release safety gates (`release=true`, `confirm=RELEASE`, `dry_run`, platform selection).
- [x] Ensure staging/prod release job concurrency (`mobile-staging-release`, `mobile-production-release`).
- [x] Keep artifact uploads (`if: always()`) and step summary output for iOS/Android.
- [x] Remove environment gating from build-only checks to keep PR/push verification green without secrets.
- [x] Add `docs/ci/mobile-first-setup.md`, `docs/ci/mobile-release.md`, `docs/ci/mobile-secrets.md`.
- [x] Add staging/prod app name/icon split guidance in mobile first-setup doc.
- [ ] Manual GitHub workflow dispatch smoke check in remote CI UI.

# Step8.11 Observability Sentry E2E Plan

- [x] Scan current Sentry runtime/build/release integration points.
- [x] Add Capacitor runtime Sentry SDK wiring with safe fallback when DSN is missing.
- [x] Harden runtime scrubbing and sampling env controls.
- [x] Add DEV-only `/debug/sentry` test screen and route.
- [x] Add Fastlane Sentry plugin wiring for iOS dSYM upload.
- [x] Add Android mapping upload path via `sentry-cli` in Fastlane lane.
- [x] Persist Sentry upload status files for summary/artifacts.
- [x] Extend GitHub Actions step summaries with Sentry upload status.
- [x] Add docs at `docs/observability/sentry.md` and sync env docs.
- [x] Run validation: lint/build/build:web/mobile:sync.
- [ ] Run staging workflow `dry_run=true` in GitHub Actions with real environment secrets.

# Step8.12 Release QA + Reviewer Pack + Debug Tools Plan

- [x] Scan routing/settings/docs structure and update plan.
- [x] Add runtime debug gate (`VITE_ENABLE_DEBUG_TOOLS`) with production hard block.
- [x] Add DEV/staging-only diagnostics screen (`/debug`) with safe actions.
- [x] Wire Settings(Profile) hidden debug entry for non-production.
- [x] Add release QA/reviewer/store clickthrough docs under `docs/release/`.
- [x] Add backend smoke script `scripts/qa/smoke-backend.sh`.
- [x] Update env templates/docs for debug tools toggle.
- [x] Run verification: lint/build/mobile:sync and backend smoke script.

# Step8.14 Backend Observability + Structured Logs Plan

- [x] Scan backend handler/logging/request-id structure.
- [x] Add backend-only Sentry SDK with safe no-op when DSN is missing.
- [x] Add backend structured logger helpers (`logInfo/logWarn/logError`) with sanitization.
- [x] Add `withRoute` wrapper and apply to high-risk routes.
- [x] Capture runtime 500s in common handler and business failures in iap/webhook routes.
- [x] Update env docs/examples for Sentry keys.
- [x] Add backend observability runbook (`docs/observability-backend.md`) with alert rules.
- [x] Run verification: lint/build/db:migrate/db:seed.

# Step8.15 Backend Cron Jobs + Cleanup + Reconcile Plan

- [x] Scan current Prisma/reconcile/admin route structure and align cron design.
- [x] Add cron contracts (`src/contracts/cron.ts`) and export wiring.
- [x] Add cron job framework (`src/cron/jobs.ts`, `src/cron/runner.ts`) with dedupe lock by `(jobName, windowKey)`.
- [x] Add cleanup jobs for rate-limit/audit/webhook rows.
- [x] Add limited batch reconcile job with timeout and external-call caps.
- [x] Add external trigger endpoint `POST /api/cron/run` with `X-Cron-Secret`.
- [x] Add admin trigger/list endpoints (`/api/admin/cron/run`, `/api/admin/cron/runs`).
- [x] Add cron runs repository (`src/repositories/cronRuns.ts`) with pagination filters.
- [x] Document cron security/schedule/runbook usage (`backend/docs/cron.md` + env/ops updates).
- [ ] Run verification: lint/build/db:migrate/db:seed + curl auth/dedupe checks.

# Step8.16 Admin Portal Minimum Dashboard Plan

- [x] Scan current Vite entry/routing/api client patterns and admin endpoint availability.
- [x] Add multi-page Vite entry (`admin.html`, `src/admin/main.tsx`) without breaking consumer app.
- [x] Add admin token storage (sessionStorage-only) with explicit login flow.
- [x] Add dedicated admin API client using manual bearer token input.
- [x] Add admin screens: dashboard/users(user detail+reconcile)/transactions/webhooks/audit logs/cron.
- [x] Add endpoint-missing(404) and permission(403) degrade messages in UI.
- [x] Update package scripts for admin dev/build convenience.
- [x] Add admin portal operation/security docs and run build verification.

# Step8.17 Search / Discovery / Indexing Plan

- [x] Scan Prisma/article repository/frontend search structure.
- [x] Add `Article.searchText` + `searchTextUpdatedAt` schema fields and indexes.
- [x] Add shared search text builder (`backend/src/lib/searchText.ts`).
- [x] Wire search text generation into seed path.
- [x] Wire search text refresh into admin article create/update/publish/schedule/archive.
- [x] Extend `/api/articles` query with `magazine` and `searchText` matching.
- [x] Add admin reindex endpoint (`POST /api/admin/search/reindex`).
- [x] Replace static frontend search screen with API-driven search UI.
- [x] Add search/discovery docs (`docs/search.md`) and update API docs.
- [ ] Run verification: backend lint/build/migrate/seed + frontend lint/build + curl checks.

# Step8.18 Blocks Derived Index + Figures + Content Lint Plan

- [x] Scan block contracts and current searchText integration points.
- [x] Add Prisma fields on Article (`blocksHash`, `derivedUpdatedAt`) and `ArticleFigure` model.
- [x] Add content derived utilities (`hash`, `extractFigures`, `derivedBuilder`, `lint`).
- [x] Centralize search/figure derived rebuild through shared builder.
- [x] Wire seed path to run derived rebuild (idempotent).
- [x] Keep admin/create/update/publish/schedule/archive search rebuild path compatible via shared index helper.
- [x] Add admin endpoints:
  - `GET /api/admin/articles/:key/content-lint`
  - `POST /api/admin/articles/:key/rebuild-derived`
- [x] Extend admin search reindex with `force` (admin-only).
- [x] Add public figures endpoint `GET /api/articles/:slug/figures`.
- [x] Add docs: `backend/docs/blocks-derived.md`.
- [ ] Run verification: backend lint/build/migrate/seed + curl auth/lint/rebuild/figures.

# Step8.19 Publishing Workflow + Preview + Revisions Plan

- [x] Scan current article schema/admin routes/frontend routing and update plan.
- [x] Add Prisma models: `ArticleRevision`, `ArticlePreviewToken`.
- [x] Add publishing utilities for revision create/list/detail/rollback and preview token issue/verify.
- [x] Extend admin article domain service:
  - list/detail by key(id or slug)
  - create/update/schedule/publish/unpublish/archive with revision logging
  - revision listing/detail + rollback
  - preview token issuance
- [x] Add admin API routes:
  - `GET /api/admin/articles`
  - `GET /api/admin/articles/:key`
  - `POST /api/admin/articles/:key/unpublish`
  - `GET /api/admin/articles/:key/revisions`
  - `GET /api/admin/articles/:key/revisions/:revision`
  - `POST /api/admin/articles/:key/rollback`
  - `POST /api/admin/articles/:key/preview-token`
- [x] Add public preview route: `GET /api/preview/articles/:slug?token=...`.
- [x] Add scheduled auto publish cron job integration: `publish_scheduled_articles`.
- [x] Add consumer preview screen route `/preview/articles/:slug?token=...`.
- [x] Add admin portal minimum Articles UI (list/detail/edit/schedule/publish/archive/preview/revision rollback).
- [x] Add docs: `docs/publishing-workflow.md`.
- [ ] Run verification: backend lint/build/migrate/seed + frontend lint/build + curl preview/workflow checks.

# Step8.20 Admin Rich Block Editor (Low Risk) Plan

- [x] Scan contracts `blockSchema` union and admin portal structure.
- [x] Add block registry/editor architecture (`src/admin/blocks/*`) based on contracts shapes.
- [x] Replace JSON-only article editor with low-risk rich block editor UI:
  - Add/Up/Down/Duplicate/Delete
  - Type-specific editor forms
  - Unknown block JSON fallback editor
- [x] Add pre-save zod validation (`blockSchema[]`) and inline issue display.
- [x] Add JSON import/export workflow with schema validation on import.
- [x] Keep publishing workflow actions in UI (save/schedule/publish/archive/unpublish/preview token/rollback).
- [x] Connect optional content-lint and rebuild-derived admin actions with graceful 404 fallback.
- [x] Add unsaved-change guard and Cmd/Ctrl+S save shortcut.
- [x] Add docs: `docs/editor.md`.
- [ ] Run verification: frontend build + admin manual flow smoke.

# Step8.21 Mobile CI/Release Workflows Plan

- [x] Scan existing workflows/scripts/docs and package scripts.
- [x] Add `mobile-check.yml` for PR/push(main) with secrets-free build/sync validation.
- [x] Update `mobile-staging.yml` to workflow_dispatch-only release flow with fail-fast secret checks.
- [x] Update `mobile-production.yml` to tag/dispatch release flow with concurrency and fail-fast checks.
- [x] Add `docs/mobile-ci.md` with Environment/Secrets matrix and troubleshooting.
- [x] Verify scripts (`build:web`, `mobile:sync`) and run local checks.
- [x] Summarize changed files via diff and mark plan completion.

# Step5 iOS Match + TestFlight Plan

- [x] Scan iOS/Capacitor/Fastlane/workflow baseline and confirm prerequisites.
- [x] Add iOS-focused Fastlane lanes:
  - `ios_prepare_web`
  - `ios_build_simulator`
  - `ios_testflight`
- [x] Keep staging/prod compatibility aliases (`ios_staging_beta`, `ios_production_beta`).
- [x] Add `fastlane/Matchfile` with ENV-driven git storage config.

# Step1 In-app Support Tickets v1 Plan

- [x] Scan backend/frontend structure and confirm Issue02/RBAC/rate-limit reuse points.
- [x] Add Prisma `SupportTicket` model and migration scaffolding.
- [x] Add backend contracts (`support.ts`) and export wiring.
- [x] Add public create endpoint: `POST /api/support/tickets` with validation, diagnostics allowlist, and rate limit.
- [x] Add admin triage endpoints:
  - `GET /api/admin/support/tickets`
  - `GET /api/admin/support/tickets/:id`
  - `PUT /api/admin/support/tickets/:id`
- [x] Add frontend support form in `/support` with diagnostics toggle and safe diagnostics collection.
- [x] Add admin support triage UI tab in `/admin`.
- [x] Add/refresh docs at `docs/support.md`.
- [x] Run verification: backend lint/build/migrate/tests + frontend build + curl smoke checks.

# Step4 Sharing & Link Preview v1 Plan

- [x] Scan current share/deeplink/repository/env/docs structure.
- [x] Add backend env names for share/OG origins and default image.
- [x] Add backend OG HTML utility (`backend/src/lib/shareHtml.ts`) with escaping and safe absolute URL handling.
- [x] Add HTML routes:
  - `GET /share/articles/:slug`
  - `GET /share/magazines/:slug`
- [x] Implement 404 HTML fallback (no 500 crash for missing/invalid slug).
- [x] Keep bot-safe behavior (no meta refresh / no JS auto-redirect).
- [x] Update frontend share URL generation to `/share/*` origin.
- [x] Keep app deep link scheme links available from share landing pages.
- [x] Add/update docs:
  - `docs/sharing.md`
  - `docs/deeplinks.md`
  - `docs/env.md`
- [x] Run verification: backend lint/build/dev + curl meta checks + frontend build.
- [x] Harden iOS preflight checks for fail-fast secret validation without value leakage.
- [x] Update mobile check workflow to include macOS iOS simulator build (no signing).
- [x] Update staging/production workflows to run `ios_testflight` with env target.
- [x] Add Apple first-setup click-through checklist doc.
- [x] Add iOS CI secrets doc (key names only).
- [x] Add iOS local run doc (simulator first, TestFlight after setup).
- [x] Run local verification (`build`, `build:web`, `mobile:sync`, preflight fail-fast).
- [ ] Run GitHub staging/prod dispatch smoke with real environment secrets.

# Step31 Ops Runbook v1 Plan

- [x] Scan existing cron/admin/subscription/deletion/admin UI structure.
- [x] Add `AppConfig` model + app config utility (`getConfig`, `setConfig`, `getKillSwitches`).
- [x] Add admin-only ops config API:
  - `GET /api/admin/ops/config`
  - `PUT /api/admin/ops/config`
- [x] Apply kill switches to runtime paths:
  - `KILL_PUSH_SEND` on `/api/ops/cron/push-send`
  - `KILL_PURCHASE` on `/api/iap/verify`
  - `KILL_SIGNUP` on `/api/auth/signup`
- [x] Add public app config endpoint for graceful degrade banner:
  - `GET /api/public/app-config`
- [x] Add `/admin` Ops tab with switch toggle UI + ops snapshot:
  - kill switch controls
  - recent deletion requests
  - recent push campaigns
  - recent cron runs
- [x] Add runbook/support/security logging/ops checklist docs:
  - `docs/runbook.md`
  - `docs/support-playbook.md`
  - `docs/security-logging.md`
  - `docs/ops-checklists.md`
- [x] Update env docs/examples for kill-switch keys.
- [x] Run final verification (`db:migrate`, backend lint/build, frontend build).

# Step12 Observability v1 (Sentry + requestId) Plan

- [x] Scan frontend/backend observability baselines and confirm DSN-off fallback behavior.
- [x] Add frontend API error breadcrumb correlation (`path`, `status`, `code`, `requestId`) without sensitive payloads.
- [x] Harden frontend error fallback to avoid exposing raw runtime messages.
- [x] Update observability documentation with privacy checklist and requestId troubleshooting flow.
- [x] Update env documentation with backend `SENTRY_*` runtime keys.
- [x] Run verification: frontend build + backend lint/build + requestId curl checks.

# Step13 Store Submission Readiness v1 (P0 Final) Plan

- [x] Scan existing Settings/Paywall/legal/account-deletion routes and docs baseline.
- [x] Ensure Settings surface contains required legal/support/deletion/subscription actions.
- [x] Add App Version display in Settings.
- [x] Ensure Paywall includes Restore + Terms/Privacy links + auto-renew/manage notice.
- [x] Verify web routes for store compliance URLs (`/privacy`, `/terms`, `/support`, `/delete-account`).
- [x] Update/create submission docs:
  - `docs/store-submission.md`
  - `docs/store-urls.md`
  - `docs/review-notes-template.md`
  - `docs/privacy-and-data-safety.md`
- [x] Run verification: frontend build and route/link smoke.

# Step6 Android Keystore + Play Internal Plan

- [x] Scan Android gradle/Fastlane/workflow baseline and confirm project presence.
- [x] Apply env-driven Android release signing/version config in `android/app/build.gradle`.
- [x] Add/normalize Android Fastlane lanes:
  - `android_prepare_web`
  - `android_build_aab`
  - `android_internal`
  - `android_production`
- [x] Keep backward-compatible aliases (`android_staging_internal`, `android_production_internal`).
- [x] Add Android package name support via `ANDROID_PACKAGE_NAME` and `fastlane/AndroidAppfile`.
- [x] Harden Android preflight checks (package/version/signing/play keys).
- [x] Update staging/production workflows to pass Android package/version envs and run new lanes.
- [x] Add Android toolchain setup in release jobs (`setup-java`, `setup-android`, gradle cache).
- [x] Add non-blocking Android gradle task check to `mobile-check.yml`.
- [x] Add Play click-through setup doc (`docs/release/android-first-setup-play.md`).
- [x] Add Android CI secrets doc (`docs/release/android-ci-secrets.md`).
- [x] Add Android local run guide (`docs/release/android-local-run.md`).
- [ ] Run GitHub staging/prod dispatch smoke with real environment secrets.

# Step7 Variants Staging/Prod Branding + Deep Links + Release Rules Plan

- [x] Scan Capacitor/Android/iOS/Fastlane/Workflow current split points.
- [x] Add frontend build mode split scripts:
  - `build:web:staging`

# Step8.38 Personalized Recommendations v1 Plan

- [x] Scan auth/client-id/article-tag/admin config surfaces and align safe implementation path.
- [x] Add Prisma models for subject-based reading state and personalization preference.
- [x] Add backend subject resolver (`user` or hashed `client`) with no raw client-id persistence.
- [x] Add kill-switch wiring (`KILL_PERSONALIZATION`) in app config + admin ops config + public app config.
- [x] Add `POST /api/telemetry/reading` with optional auth, silent-ok behavior, and rate-limit guard.
- [x] Add `GET /api/recommendations` with opt-out/kill-switch handling and tag-overlap + recency fallback.
- [x] Add `GET/POST /api/preferences/personalization` for subject-level opt-out.
- [x] Add admin preview endpoint `GET /api/admin/recommendations/preview` (admin/editor).
- [x] Add frontend telemetry wrapper + queue flush + dedupe for open/complete events.
- [x] Add Home “For You” section driven by `/api/recommendations` and hide on empty/disabled.
- [x] Add Settings personalization toggle and server sync.
- [x] Update env/docs for personalization salt, kill-switch, and rate-limit knobs.
  - `build:web:production`
  - `mobile:sync:staging`
  - `mobile:sync:production`
- [x] Extend env templates with:
  - `VITE_PUBLIC_WEB_ORIGIN`
  - variant-related mobile keys
- [x] Add native deep-link parsing utility and connect `appUrlOpen` listener in app runtime.
- [x] Add article deep-link route support (`/articles/:slug`) in frontend screen routing.
- [x] Update `.well-known` templates for both staging/prod app identifiers.
- [x] Add Android flavor split (`staging`/`production`) with deep-link placeholders and app-name separation.
- [x] Add iOS split-ready settings:
  - `APP_DISPLAY_NAME`
  - `APP_URL_SCHEME`
  - associated domains entitlements
- [x] Update Fastlane for split-aware build behavior:
  - mode-specific web build scripts
  - iOS `xcargs` (bundle id/display name/scheme)
  - Android flavor defaults + variant AAB resolution
- [x] Update staging/prod workflows with split env injection and mode-specific web builds.
- [x] Add release docs:
  - `docs/release/variants.md`
  - `docs/release/checklist.md`
- [ ] Run GitHub staging/prod release smoke with real secrets and real domains.

# Step8 Store Compliance Pack Plan

- [x] Scan current frontend routes/settings and backend auth/deletion APIs.
- [x] Add legal route aliases for store-facing URLs:
  - `/legal/privacy`
  - `/legal/terms`
  - `/account/delete`
  - `/settings`
- [x] Add last-updated metadata in legal screens and keep mobile-readable layout.
- [x] Add in-app account deletion start flow with explicit confirmation UX.
- [x] Ensure subscription operation path in settings:
  - manage subscriptions (ios/android/web safe fallback)
  - restore purchases (native or safe TODO UX)
- [x] Expand backend account deletion request model for operations metadata (`via`, richer status, notes).
- [x] Keep public deletion request anti-enumeration policy (`{ data: { ok: true } }` always).
- [x] Add login-required account deletion endpoint alias (`POST /api/account/delete`) for app settings.
- [x] Keep admin deletion request triage endpoints aligned with new statuses.
- [x] Add release compliance docs:
  - `docs/release/store-compliance.md`
  - `docs/release/review-notes.md`
  - `docs/release/urls.md`
- [x] Run verification:
  - frontend `npm run lint && npm run build`
  - backend `npm run lint && npm run build && npm run db:migrate && npm run db:seed`

# Step9.1 IAP App RevenueCat Plan

- [x] Scan current paywall/settings/iap-stub structure and map replacement scope.
- [x] Install RevenueCat Capacitor SDK and remove previous native purchase dependency usage.
- [x] Add RevenueCat env keys and update env/docs templates.
- [x] Implement adapter architecture:
  - `src/lib/iap/types.ts`
  - `src/lib/iap/adapter.ts`
  - `src/lib/iap/revenuecat.ts`
- [x] Add global IAP state provider for entitlement/packages lifecycle.
- [x] Replace paywall purchase/restore logic to RevenueCat-based flow.
- [x] Add `/subscribe` route/screen and connect settings subscription status UI.
- [x] Keep web safe-degrade (no crash, clear guidance).
- [x] Add setup doc: `docs/iap/revenuecat-setup.md`.
- [x] Run verification: `npm run lint && npm run build && npm run mobile:sync`.
- [ ] Complete native device smoke tests with real RevenueCat/Store sandbox accounts.

# Step9.2 Backend Entitlements RevenueCat Webhooks Plan

- [x] Scan current Prisma/webhook/admin/Issue02 structure and integration points.
- [x] Add backend env keys for RevenueCat webhook auth and tracked entitlement id.
- [x] Add Prisma models:
  - `SubscriptionEntitlement`
  - `AppUserAlias`
- [x] Implement RevenueCat webhook service:
  - Authorization header strict check
  - defensive payload parsing
  - event id fallback hash
  - idempotent webhook ledger update
  - entitlement upsert and alias upsert
- [x] Add webhook route `POST /api/webhooks/revenuecat` (node runtime).
- [x] Add admin list route `GET /api/admin/entitlements` (RBAC: admin/editor).
- [x] Reuse existing admin webhook events listing for `provider=revenuecat`.
- [x] Add docs: `backend/docs/iap/revenuecat-webhooks.md`.
- [x] Add local test script: `backend/scripts/test-revenuecat-webhook.sh`.
- [x] Run verification: `cd backend && npm run lint && npm run db:migrate` + curl/script scenarios.

# Step10.15-8 Sourcemaps + Notify + Store Metadata Plan

- [x] Scan Vite/workflow/mobile sync flow and update plan.
- [x] Toggle Vite sourcemap generation with `SENTRY_UPLOAD=1` only.
- [x] Add `scripts/sentry-upload-web.mjs` with:
  - fail-fast required key-name checks
  - Sentry release upload/finalize/deploy
  - post-upload `.map` deletion from `dist/`
- [x] Add `scripts/notify-release.mjs` with Slack/Discord optional webhook delivery.
- [x] Add store metadata skeleton under `fastlane/metadata/**`.
- [x] Add `scripts/validate-store-metadata.mjs` and npm script.
- [x] Wire mobile sync scripts to run `sentry:upload:web` between build and cap sync.
- [x] Inject Sentry upload env + notify steps into iOS/Android staging + production workflows.
- [x] Enforce metadata validation in production workflows.
- [x] Add docs:
  - `docs/mobile-release/16-store-metadata.md`
  - update `docs/mobile-release/15-observability.md`
  - update `docs/env.md`
- [ ] Run remote GitHub Actions dispatch with real environment secrets.

# Backend Step10.1 UserAuth Core Sessions Plan

- [x] Scan backend auth/RBAC/Issue02/Prisma structure and map integration points.
- [x] Add auth env keys to `.env.example` / env docs.
- [x] Add auth token utility (`sess_`/`ml_`, hash+pepper, bearer parser).
- [x] Extend auth context to support admin-first + session-token auth.
- [x] Convert `requireRole` to async and update admin route call sites.
- [x] Add Prisma auth fields/models (`User.status`, `MagicLinkToken`).
- [x] Add repositories for magic-link token issue/consume and user upsert by email.
- [x] Add auth APIs:
  - `POST /api/auth/request-magic-link`
  - `POST /api/auth/verify-magic-link`
  - `POST /api/auth/logout` (session revoke)
  - `GET /api/me` returns `{ user } | { user: null }`
  - `GET /api/admin/dev/magic-links` (admin, non-production only)
- [x] Add docs and local test script (`backend/docs/auth.md`, `backend/scripts/test-auth.sh`).
- [x] Run verification: lint/build/migrate/dev-script and capture results.

# Backend Step10.2 MagicLink Email Send + Callback + RateLimit Plan

- [x] Scan backend/frontend auth callback routing and update implementation plan.
- [x] Add backend env keys and docs for Resend + callback URL composition.
- [x] Add backend email module for Resend magic-link send.
- [x] Add Prisma model `AuthMagicLinkRequestLog` + migration.
- [x] Add email/ip hashed request-rate controls in `request-magic-link` while always returning `ok:true`.
- [x] Keep account enumeration protection (`request-magic-link` response invariant).
- [x] Add frontend callback route handling for `/auth/magic?token=...`.
- [x] Wire callback to `verify-magic-link` -> `sess_` token store -> redirect.
- [x] Extend deep-link parser to route `/auth/magic` for app/web links.
- [x] Add docs: `backend/docs/auth-magiclink-email.md` and update release URL docs.
- [x] Run verification: backend lint/build/migrate/seed + frontend build + local curl/script checks.

# Backend Step10.3 Entitlements Me + Gating + User Mapping Plan

- [x] Scan article detail/revenuecat/session auth integration points.
- [x] Add entitlement service (`getEntitlementForUser`) with fallback alias lookup.
- [x] Add `GET /api/entitlements/me` (session required).
- [x] Add premium metadata lookup in articles repository.
- [x] Gate `GET /api/articles/:slug` by premium tag + entitlement active check.
- [x] Add dev-only grant endpoint `POST /api/admin/dev/grant-entitlement` (admin, prod blocked).
- [x] Add env keys for paywall policy and premium tag rule.
- [x] Add ops/docs: `backend/docs/entitlements.md`.
- [x] Add local smoke script `backend/scripts/test-paywall.sh`.
- [x] Run verification: lint/build/migrate + paywall script/curl checks.

# Backend Step10.4 AccountDeletion Execute + Confirm + No Enumeration Plan

- [x] Scan existing deletion/auth/session/repository structures and preserve compatibility.
- [x] Extend Prisma schema for deletion confirmation token + deletion audit + request execution metadata.
- [x] Add transactional deletion execution service (`executeAccountDeletionByUserId`).
- [x] Update in-app deletion endpoint to create request + execute with session auth.
- [x] Implement public request-confirm flow:
  - `POST /api/public/account-deletion-request` (always `{ok:true}`)
  - `POST /api/public/account-deletion-confirm` (always `{ok:true}`)
- [x] Add deletion-confirm email template/send path via Resend without logging sensitive links.
- [x] Keep no-enumeration guarantee for public deletion APIs.
- [x] Update admin deletion request APIs for filtering/status update + execution retry support.
- [x] Add frontend confirm screen route `/account/delete/confirm`.
- [x] Update env/docs (`backend/.env.example`, `backend/docs/account-deletion.md`).
- [x] Add local smoke script for in-app + web deletion paths.
- [x] Run verification: backend lint/build/migrate + frontend build + curl/script scenarios.

# Backend Step10.5 Observability + Ops + Retry Plan

- [x] Scan existing request-id / logger / sentry / webhook retry implementation and identify gaps.
- [x] Keep global `x-request-id` propagation path intact and expose helper alias (`getOrCreateRequestId`).
- [x] Add explicit redaction utility and wire it into structured logger pipeline.
- [x] Make webhook retry provider-aware for RevenueCat payload reprocessing.
- [x] Add admin ops endpoints:
  - `GET /api/admin/ops/summary`
  - `GET /api/admin/ops/webhooks`
  - `POST /api/admin/ops/webhooks/:id/retry`
- [x] Update operations runbook with new ops endpoints and retry flow.
- [x] Add ops smoke script: `backend/scripts/ops-smoke.sh`.
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - curl/smoke checks for request-id + ops endpoints.

# Backend Step10.6 Security Hardening (CORS + RateLimit) Plan

- [x] Scan existing CORS/proxy, rate-limit, admin/dev, and webhook security paths.
- [x] Harden CORS with env-driven allowlist and Capacitor/localhost toggles.
- [x] Add fine-grained Prisma-backed rate-limit counter model and consume helper.
- [x] Apply endpoint-specific abuse limits:
  - `POST /api/auth/request-magic-link` (email/ip, invariant response)
  - `POST /api/auth/verify-magic-link` (ip/token, 429 on abuse)
  - `POST /api/public/account-deletion-request` (email/ip, invariant response)
  - `POST /api/public/account-deletion-confirm` (ip, invariant response)
- [x] Add admin IP allowlist guard (`ADMIN_IP_ALLOWLIST`) for `/api/admin/*`.
- [x] Enforce production block for `/api/admin/dev/*` at wrapper level.
- [x] Harden webhook auth/body handling:
  - timing-safe auth compare
  - payload max size checks (`WEBHOOK_MAX_BYTES`, `REVENUECAT_WEBHOOK_MAX_BYTES`)
- [x] Add security docs and smoke script:
  - `backend/docs/security.md`
  - `backend/scripts/security-smoke.sh`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - run security smoke checks.

# Backend Step10.7 Entitlement Reconciliation + Admin Sync/Override Plan

- [x] Scan current entitlement/webhook/admin API state and identify extension points.
- [x] Add env keys for RevenueCat REST reconcile and batch controls.
- [x] Extend Prisma model:
  - `SubscriptionEntitlement` sync/override metadata
  - `EntitlementReconcileRun`
- [x] Add RevenueCat REST client (`backend/src/lib/revenuecat/client.ts`) with timeout and safe errors.
- [x] Add reconcile service (`backend/src/services/entitlementReconcile.ts`).
- [x] Add admin endpoints:
  - `GET /api/admin/entitlements/:userId`
  - `POST /api/admin/entitlements/:userId/sync`
  - `POST /api/admin/entitlements/:userId/override`
  - `DELETE /api/admin/entitlements/:userId/override`
- [x] Update entitlement read path to apply override-first effective state.
- [x] Add optional self-refresh path for `/api/entitlements/me?refresh=1` with rate limiting.
- [x] Add batch reconcile script + npm command:
  - `backend/scripts/reconcile-entitlements.ts`
  - `npm run entitlements:reconcile`
- [x] Add docs: `backend/docs/iap/entitlement-reconciliation.md`.
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run entitlements:reconcile` (best-effort local run).

# Backend Step10.8 Assets Upload + Storage + Admin API Plan

- [x] Scan existing Asset schema/admin routes/Issue02/RBAC integration points.
- [x] Add storage driver abstraction for `local` and `s3` (`src/lib/storage/*`).
- [x] Add image metadata extraction helper (`src/lib/imageMeta.ts`).
- [x] Extend Asset schema for storage/mime/size/soft-delete metadata.
- [x] Add admin upload endpoint:
  - `POST /api/admin/assets/upload` (multipart, admin/editor)
- [x] Add admin listing endpoint:
  - `GET /api/admin/assets` (pagination/search/includeDeleted)
- [x] Add admin soft-delete endpoint:
  - `DELETE /api/admin/assets/:id` (admin only)
- [x] Add local public file serving route:
  - `GET /uploads/[...path]`
- [x] Update env/gitignore/docs/scripts:
  - `backend/.env.example`
  - `backend/.gitignore`
  - `backend/docs/assets.md`
  - `backend/scripts/assets-smoke.sh`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - local curl upload/list/delete and local `/uploads/*` access check.

# Backend Step10.9A Content CRUD + Publishing Workflow Plan

- [x] Scan current Article/Magazine schema, admin routes, and public exposure behavior.
- [x] Keep Article publishing workflow APIs (`draft/scheduled/published/archived`) and add article soft-archive via `DELETE /api/admin/articles/:key`.
- [x] Add magazine publication status to support admin publishing lifecycle.
- [x] Complete magazine admin CRUD-style surface:
  - `GET /api/admin/magazines`
  - `POST /api/admin/magazines`
  - `GET /api/admin/magazines/:key`
  - `PATCH /api/admin/magazines/:key`
  - `DELETE /api/admin/magazines/:key` (archive)
  - `PUT /api/admin/magazines/:key/curation`
  - `POST /api/admin/magazines/:key/publish`
  - `POST /api/admin/magazines/:key/unpublish`
- [x] Enforce contracts validation at save gates:
  - article blocks via `blockSchema[]`
  - magazine sections via `magazineSectionSchema[]`
- [x] Add admin tick endpoint for scheduled publishing:
  - `POST /api/admin/ops/publish-tick`
- [x] Keep public API contract stable while exposing published-only records by default.
- [x] Add docs and smoke script:
  - `backend/docs/publishing.md`
  - `backend/scripts/publishing-smoke.sh`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run db:seed`
  - run publishing smoke flow with admin token.

# Backend Step10.10 Search + Discovery + Related Plan

- [x] Scan existing article search/repository/admin-save/seed paths and contracts usage.
- [x] Keep `Article.searchText` internal field strategy (already present) and reuse derived index updates.
- [x] Add block text extraction utility:
  - `backend/src/lib/search/extractTextFromBlocks.ts`
- [x] Wire `buildArticleSearchText` to use the new extraction utility.
- [x] Extend `/api/articles` query parsing for MVP search ergonomics:
  - support `sort=new|old` while keeping existing aliases.
- [x] Add related articles endpoint:
  - `GET /api/articles/:slug/related?limit=...`
- [x] Add repository support for related lookup based on tag overlap.
- [x] Add search backfill script:
  - `backend/scripts/backfill-searchText.ts`
  - `npm run db:backfill:search`
- [x] Add smoke script and docs:
  - `backend/scripts/search-smoke.sh`
  - `backend/docs/search.md`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run db:seed`
  - `cd backend && npm run db:backfill:search`
  - run search smoke flow.

# Backend Step10.11A User Library + Bookmarks + Reading Progress Plan

- [x] Scan auth/session/article/account-deletion pathways and confirm integration points.
- [x] Add Prisma models:
  - `Bookmark`
  - `ReadingProgress`
- [x] Update account deletion execution to remove user library rows.
- [x] Add repository layer for user library with contracts-safe `ArticleCardDTO` mapping and paginated list queries.
- [x] Add API routes:
  - `GET/POST /api/me/bookmarks`
  - `DELETE /api/me/bookmarks/:slug`
  - `GET/POST /api/me/reading`
  - `GET /api/me/continue`
- [x] Enforce published-only article target policy for bookmark/progress writes.
- [x] Add docs: `backend/docs/user-library.md`.
- [x] Add smoke script: `backend/scripts/user-library-smoke.sh`.
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run db:seed`
  - `cd backend && bash scripts/user-library-smoke.sh`

# Backend Step10.11B Image Optimization + Variants + CDN Plan

- [x] Scan asset/storage/contracts context and confirm blocks are URL-based (Option B).
- [x] Add Prisma model `AssetVariant` and relation from `Asset`.
- [x] Extend storage driver contract with `getObject` and implement for local/s3.
- [x] Add backend image variant generator (`sharp`) and variants service.
- [x] Add env policy keys for variants generation.
- [x] Add admin APIs:
  - `GET /api/admin/assets/:id/variants`
  - `POST /api/admin/assets/:id/variants/generate`
- [x] Add optional upload-time auto generation hook controlled by env.
- [x] Add backfill script + npm command:
  - `backend/scripts/backfill-asset-variants.ts`
  - `npm run assets:variants:backfill`
- [x] Add docs: `backend/docs/images.md`.
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`

# Backend Step10.12 Release Hardening + Runbook + Backups + Migrations Plan

- [x] Scan current release/migration/ops/dev-only state and identify gaps.
- [x] Add deployment-safe Prisma scripts (`db:deploy`, `db:validate`) with schema selection guidance.
- [x] Add readiness endpoint (`GET /api/ready`) with DB ping and Issue02 503 failure.
- [x] Add cleanup execution script and package command (`ops:cleanup`).
- [x] Add SQLite backup script and command (`db:backup`) + ignore backups.
- [x] Add common dev-only guard util and apply to all `/api/admin/dev/*` handlers.
- [x] Update env/docs/runbooks (`backend/docs/env.md`, `backend/docs/ops.md`, `backend/docs/backup-restore.md`, `backend/docs/release-checklist.md`).
- [x] Add release smoke script (`backend/scripts/release-smoke.sh`).
- [x] Run verification: lint/build/db:validate/db:migrate/db:seed and smoke.

# Backend Step10.13 Store Compliance + Privacy/Terms/Deletion WebLink Plan

- [x] Scan deletion APIs/docs/Issue02 context and keep existing API invariants.
- [x] Add public env keys for store-facing URLs and legal contact metadata.
- [x] Add unauthenticated public pages:
  - `GET /privacy`
  - `GET /terms`
  - `GET /account-delete`
- [x] Connect `/account-delete` form to `POST /api/public/account-deletion-request` with invariant messaging.
- [x] Keep no-enumeration behavior and rate-limit protections in deletion APIs.
- [x] Add store/compliance docs:
  - `backend/docs/store-links.md`
  - `backend/docs/data-inventory.md`
  - `backend/docs/data-retention.md`
- [x] Add smoke script:
  - `backend/scripts/store-compliance-smoke.sh`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run dev`
  - `cd backend && bash scripts/store-compliance-smoke.sh`

# Backend Step10.14A Admin Console Web UI Plan

- [x] Scan backend route structure and existing `/api/admin/*` endpoint coverage.
- [x] Add `/admin` route tree:
  - `/admin/login`
  - `/admin`
  - `/admin/assets`
  - `/admin/articles`
  - `/admin/articles/new`
  - `/admin/articles/[slug]`
  - `/admin/magazines`
  - `/admin/magazines/[slug]`
  - `/admin/ops`
- [x] Add admin auth/session utilities using `sessionStorage` only.
- [x] Add admin API wrapper for Issue02-compatible `{data}` / `{items,pageInfo}` and error handling.
- [x] Add minimal shared admin layout/nav and logout flow.
- [x] Implement assets UI:
  - multipart upload
  - list/search/pagination
  - copy URL action
- [x] Implement articles UI:
  - list/filter
  - create/edit form (blocks JSON)
  - publish/schedule/archive/unpublish actions
- [x] Implement magazines UI:
  - list/filter
  - basic metadata edit
  - featured/sections JSON curation edit
  - publish/unpublish/archive actions
- [x] Implement ops UI:
  - summary view
  - publish-tick action
  - failed webhooks list + retry
  - entitlement sync by userId
- [x] Add admin console docs:
  - `backend/docs/admin-console.md`
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`

# Mobile Release 10.15-1 Bootstrap Fastlane + CI Skeleton Plan

- [x] Scan Capacitor/Fastlane/GitHub Actions/scripts/docs baseline.
- [x] Ensure root Fastlane bootstrap structure exists (`Gemfile`, `fastlane/Appfile`, `fastlane/Fastfile`) with env-first policy.
- [x] Add/align Fastlane bootstrap lanes:
  - `doctor`
  - `prepare_web`
  - `ios_staging_beta` (bootstrap stub with fail-fast preflight)
  - `android_staging_internal` (bootstrap stub with fail-fast preflight)
- [x] Replace staging/prod mobile workflows with skeleton jobs:
  - `web_build`
  - `mobile_doctor`
- [x] Ensure workflows fail-fast on missing required keys without secret value exposure.
- [x] Add docs:
  - `docs/mobile-release/01-first-setup.md`
  - `docs/mobile-release/02-secrets.md`
  - `docs/mobile-release/03-release-flow.md`
- [x] Preserve previous mobile release runbook as legacy reference.
- [x] Add root navigation link section for new mobile-release docs (README).
- [x] Run verification:
  - `ruby -e` YAML parse check for workflow files
  - `bundle exec fastlane doctor` (local)

# Mobile Release 10.15-2 Capacitor Platforms + Env Modes Plan

- [x] Scan Capacitor/platform/dependency/vite output baseline.
- [x] Align Capacitor config to stable release baseline (`appId`, `appName`, `webDir=dist`).
- [x] Align Vite output to `dist` and sourcemap upload paths accordingly.
- [x] Keep/verify Android flavor split for staging/production.
- [x] Add mode-safe mobile sync scripts split by platform:
  - `mobile:sync:android:staging`
  - `mobile:sync:android:production`
  - `mobile:sync:ios:staging`
  - `mobile:sync:ios:production`
- [x] Add open scripts:
  - `mobile:open:android`
  - `mobile:open:ios`
- [x] Make Linux CI use Android-only sync and keep iOS sync on macOS jobs.
- [x] Add documentation:
  - `docs/env.md` (mode loading clarification)
  - `docs/mobile-release/04-capacitor-setup.md`
  - `docs/mobile-release/05-bundle-ids.md`
- [x] Run verification:
  - `npm run build:web:staging`
  - `npx cap sync android`

# Mobile Release 10.15-3 iOS Fastlane Match + TestFlight Plan

- [x] Scan iOS workspace/scheme and current Fastlane/Gemfile baseline.
- [x] Add `cocoapods` gem for iOS build environment stability.
- [x] Align `fastlane/Appfile` to ENV-only team setup (identifier lane-injected).
- [x] Align `fastlane/Matchfile` to ENV-only config with staging/prod app identifiers.
- [x] Implement iOS fastlane helpers:
  - `ensure_env!`
  - `assert_macos!`
  - App Store Connect key builder with `ASC_*` envs
  - workspace/project auto-detection fallback
- [x] Implement real iOS lanes:
  - `prepare_web_ios`
  - `ios_staging_beta` (match + gym + pilot)
  - `ios_production_beta` (match + gym + pilot)
- [x] Add GitHub Actions workflow:
  - `.github/workflows/ios-testflight-staging.yml`
- [x] Add docs:
  - `docs/mobile-release/06-ios-testflight.md`
  - update `docs/mobile-release/02-secrets.md`
- [x] Verify Fastfile syntax (`ruby -c fastlane/Fastfile`).
- [x] Verify workflow YAML syntax (`ruby -e 'YAML.load_file(...)'`).
- [ ] Verify runtime fail-fast behavior (`bundle exec fastlane ios ios_staging_beta`) in Ruby 3.2/macOS environment.

# Mobile Release 10.15-4 Android Fastlane + Play Internal Plan

- [x] Scan Android gradle/signing/flavor and Fastlane baseline.
- [x] Harden gitignore for Android keystore/play key temp files.
- [x] Ensure Android release signing is env-driven in Gradle.
- [x] Add Gradle `-PversionCode/-PversionName` support with env fallback.
- [x] Implement Android Fastlane helpers/flow:
  - `prepare_web_android`
  - real `android_staging_internal` upload lane
  - real `android_production_internal` upload lane
- [x] Keep fail-fast key-name-only checks via `ensure_env!`.
- [x] Add workflow:
  - `.github/workflows/android-play-internal-staging.yml`
- [x] Add docs:
  - `docs/mobile-release/07-android-play-internal.md`
  - update `docs/mobile-release/02-secrets.md`
- [x] Verify `npm run mobile:sync:android:staging`.
- [x] Verify Fastfile syntax (`ruby -c fastlane/Fastfile`).
- [x] Verify workflow YAML syntax parse.
- [ ] Verify runtime lane execution (`bundle exec fastlane android android_staging_internal`) in Ruby 3.2 + Android SDK environment.

# Mobile Release 10.15-5 Environments + Tags + Branding Split Plan

- [x] Scan workflows/fastlane/scripts/flavors baseline.
- [x] Add production release workflows with tag-only triggers:
  - `ios-testflight-production.yml`
  - `android-play-internal-production.yml`
- [x] Update staging release workflows to support `workflow_dispatch` + `main` push.
- [x] Keep `environment: staging|production` separation in all release workflows.
- [x] Ensure CI `VITE_API_BASE_URL` uses environment secrets/vars injection (no `.env` dependency in CI).
- [x] Add Android branding override scaffold folders:
  - `android/app/src/staging/res/`
  - `android/app/src/production/res/`
- [x] Add iOS branding split structure/doc only (no pbxproj auto-edit):
  - `ios/App/App/Config/staging.xcconfig`
  - `ios/App/App/Config/production.xcconfig`
- [x] Add/update release docs:
  - `08-github-environments.md`
  - `09-android-branding.md`
  - `10-ios-branding.md`
  - `11-tagging.md`
  - update `03-release-flow.md`
- [x] Run verification:
  - YAML syntax checks
  - fastlane syntax check
  - android staging sync check

# Mobile Release 10.15-6 Production Cutover + Overrides + Runbook Plan

- [x] Scan iOS/Android/Fastlane/workflow baseline for cutover.
- [x] Keep iOS override strategy only (no pbxproj target duplication).
- [x] Ensure iOS `Info.plist` uses `$(APP_DISPLAY_NAME)` and keep build-safe defaults.
- [x] Add `AppIcon-Staging.appiconset` by copying `AppIcon.appiconset` assets.
- [x] Update iOS Fastlane lanes to inject:
  - `PRODUCT_BUNDLE_IDENTIFIER`
  - `APP_DISPLAY_NAME`
  - `ASSETCATALOG_COMPILER_APPICON_NAME`
- [x] Add iOS one-time init lane `ios_match_init` (`readonly=false`) and keep CI readonly policy.
- [x] Add Android track cutover controls via env (`internal`/`closed`/`production`) without code edits.
- [x] Align production version/build strategy with tag + run number in Fastlane logic.
- [x] Update production/staging workflows env injection for new iOS/Android override keys.
- [x] Add docs:
  - `docs/mobile-release/12-production-cutover.md`
  - `docs/mobile-release/13-troubleshooting.md`
  - update release docs and README index
- [x] Run verification:
  - Fastlane syntax check
  - GitHub workflow YAML parse check

# Mobile Release 10.15-7 Deep Links + Share Links + Observability Plan

- [x] Scan current routing/deeplink/sentry/workflow baseline.
- [x] Add env contract keys:
  - `VITE_PUBLIC_APP_BASE_URL`
  - `VITE_DEEPLINK_SCHEME`
- [x] Extend deep link parsing rules:
  - custom scheme `arte://article/:slug`
  - https `/articles/:slug`
  - https `/article/:slug`
- [x] Add native deep link handler module with:
  - `appUrlOpen` listener
  - `getLaunchUrl()` cold start handling
- [x] Wire deep link handler into app navigation flow.
- [x] Add share link helpers:
  - `getArticleShareUrl`
  - `getArticleDeepLink`
- [x] Provide association files in `public/`:
  - `/.well-known/apple-app-site-association`
  - `/apple-app-site-association`
  - `/.well-known/assetlinks.json`
- [x] Add pre-release validation script to fail on unresolved placeholders.
- [x] Inject Sentry release/environment values in staging/production mobile workflows.
- [x] Add docs:
  - `docs/mobile-release/14-deeplinks.md`
  - `docs/mobile-release/15-observability.md`
- [x] Run verification:
  - `npm run build:web:staging`
  - `npm run validate:deeplinks` (expected fail with TODO placeholders)
  - workflow YAML parse check

# Mobile Release 10.15-9 Store Metadata Upload + Promote + Rollout Plan

- [x] Scan Fastlane/workflow/metadata baseline and update plan.
- [x] Add Android changelog prep script (`scripts/prepare-android-changelog.mjs`).
- [x] Add iOS metadata upload lanes:
  - `ios_upload_metadata_staging`
  - `ios_upload_metadata_production`
- [x] Add Android metadata upload lanes:
  - `android_upload_metadata_staging`
  - `android_upload_metadata_production`
- [x] Add Android promote/rollout lanes:
  - `android_promote_with_rollout_staging_to_production`
  - `android_set_rollout_fraction`
- [x] Wire production workflows to run metadata upload lanes after binary upload.
- [x] Add dedicated rollout workflow:
  - `.github/workflows/android-rollout.yml`
- [x] Add docs:
  - `docs/mobile-release/17-store-ops-runbook.md`
  - `docs/mobile-release/18-rollout-strategy.md`
  - update `16-store-metadata.md` and release/env docs
- [ ] Run remote promote/rollout workflow smoke with real production environment approvals and secrets.

# Mobile Release 10.15-10 Polish + Phased Release + Smoke + Security + Perf Plan

- [x] Scan workflows/Fastlane/docs/scripts baseline and update plan.
- [x] Add screenshot automation scaffolds (non-executing):
  - `fastlane/Snapfile`
  - `fastlane/Screengrabfile`
  - `fastlane/screenshots/README.md`
  - Android images scaffold README folders
- [x] Add screenshot scaffold validation script:
  - `scripts/validate-screenshots-skeleton.mjs`
  - npm script `validate:screenshots`
- [x] Add iOS phased release lanes:
  - `ios_enable_phased_release`
  - `ios_disable_phased_release`
  - with manual fallback doc guidance
- [x] Add post-release smoke script + scheduled workflow:
  - `scripts/smoke-check.mjs`
  - `.github/workflows/post-release-smoke.yml`
- [x] Reuse webhook notifier for smoke failure alerts (webhook optional).
- [x] Add sensitive tracked-file gate:
  - `scripts/validate-no-secrets.mjs`
  - npm script `validate:repo`
- [x] Add dist size report script:
  - `scripts/report-dist-size.mjs`
  - npm script `report:dist`
- [x] Enforce production workflows to run:
  - `validate:repo`
  - `validate:screenshots`
  - metadata validation (`STORE_METADATA_REQUIRED=1`)
- [x] Add docs:
  - `docs/mobile-release/19-ios-phased-release.md`
  - `docs/mobile-release/20-ops-monitoring.md`
  - update runbook/env/secrets/docs index
- [ ] Run scheduled smoke workflow in GitHub production environment with real URLs/webhooks.

# ExecPlan 11) RevenueCat In-App Subscription + Webhook Idempotency + Subscription Gate Plan

- [x] Scan existing frontend IAP/backend webhook/doc baselines and identify minimal deltas.
- [x] Frontend config compatibility:
  - support `VITE_RC_API_KEY_IOS` / `VITE_RC_API_KEY_ANDROID`
  - keep legacy aliases (`VITE_RC_IOS_API_KEY` / `VITE_RC_ANDROID_API_KEY`)
- [x] Frontend client layer:
  - add `src/lib/revenuecat.ts` (native-safe wrapper with web fallback)
  - add customer info update listener support
- [x] Frontend subscription state:
  - add `src/state/subscription.ts` with `useSubscription()`
  - expose `loading`, `isPro`, `customerInfo`, `refresh`, `purchase`, `restore`
- [x] Frontend UI:
  - add `src/components/Paywall.tsx` (구독하기/복원하기 최소 UI)
  - add `src/components/SubscriptionGate.tsx`
  - wire `/subscribe` screen to new paywall component
- [x] Backend webhook auth + idempotency guard:
  - keep provider/eventId unique idempotency behavior
  - enforce header format as `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`
- [x] Docs/env updates:
  - update frontend env docs/examples for new RC key names
  - update backend webhook auth docs + env example
  - add `backend/docs/webhooks-revenuecat.md`
  - add `docs/mobile-iap.md` manual checklist
- [x] Validate commands:
  - `npm run build`
  - `cd backend && npm run lint`
  - `cd backend && npm run dev` + `npm run test:revenuecat-webhook -- http://127.0.0.1:3001`
  - `npm run dev -- --host 127.0.0.1 --port 5173` boot check
  - `npx cap sync`

# ExecPlan 12) Auth(User) + RevenueCat appUserID + Entitlement(DB) + Account Deletion Plan

- [x] Scan backend/frontend baseline and confirm existing auth/session/webhook structures.
- [x] Backend auth API alignment:
  - add `GET /api/auth/me`
  - add `DELETE /api/account`
- [x] Add `GET /api/me/subscription` (session required) with `{ isPro, expiresAt, source }`.
- [x] Add admin manual entitlement APIs:
  - `POST /api/admin/entitlements/grant`
  - `POST /api/admin/entitlements/revoke`
- [x] RevenueCat webhook upgrade:
  - preserve idempotent ledger behavior
  - map `app_user_id` pattern `u_<userId>` to `UserEntitlement` upsert
- [x] Front auth + RevenueCat identity sync:
  - login/signup/magic success -> native `logIn` path
  - logout/delete/unauthorized -> native `logOut` path
- [x] Front subscription hook enhancement:
  - keep RC state primary
  - add optional server state from `/api/me/subscription`
  - add gate mode option (`rc` | `server` | `either`)
- [x] Docs/env update:
  - `docs/auth.md`
  - `docs/subscriptions.md`
  - `docs/env.md`
  - `backend/docs/auth.md`
  - `backend/docs/webhooks-revenuecat.md`
  - `backend/.env.example` + `backend/docs/env.md`
- [x] Verification run:
  - `npm run build`
  - `cd backend && npm run lint`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run build`
- [x] Integration tests:
  - `cd backend && npm run test -- src/tests/revenuecat-auth-entitlement.test.ts`
  - `cd backend && npm run test -- src/tests/webhooks-idempotency.test.ts`

# Step13 RevenueCat Subscription Sync Hardening Plan

- [x] Scan existing webhook/client/entitlement/repository structure.
- [x] Add backend queue model (`SubscriptionSyncJob`) and apply migration.
- [x] Add queue repository helpers (upsert/claim/mark done/error/claim now).
- [x] Convert RevenueCat webhook route to fast ACK flow (save idempotent event + upsert sync job).
- [x] Add subscriber sync service using RevenueCat `GET /subscribers/{app_user_id}`.
- [x] Add cron processor route: `POST /api/ops/cron/revenuecat-sync` with `x-cron-secret` auth.
- [x] Add admin ops routes:
  - `POST /api/admin/revenuecat/enqueue-sync`
  - `POST /api/admin/revenuecat/sync-now`
- [x] Add docs: `backend/docs/subscription-sync.md` and env docs update.
- [x] Run verification:
  - `npm run lint`
  - `npm run db:migrate`
  - `npm run build`
  - local curl checks for webhook idempotency + cron processing + admin route auth

# Step14 Security Hardening Plan

- [x] Scan auth/admin/webhook/cron + Issue02 + existing request-id/rate-limit/audit utilities.
- [x] Add security helpers (`lib/hmac.ts`, `lib/ip.ts`, `security/rateLimit.ts`, `security/audit.ts`).
- [x] Harden audit logging to store only `ipHash` / `emailHash` (no raw IP/email in `AuditLog`).
- [x] Add auth hardening:
  - `/api/auth/login` dual limit (ip + email)
  - failed-attempt lock counters for brute-force resistance
  - generic credential failure messaging maintained
  - `Retry-After` on 429
- [x] Add signup rate limit by IP (`/api/auth/signup`) with 429 + `Retry-After`.
- [x] Add audit events for signup/login/logout/account delete/admin entitlement grant-revoke/webhook/cron.
- [x] Keep request-id propagation via existing wrappers and tighten incoming header length handling.
- [x] Update docs/env (`backend/docs/security.md`, `backend/docs/env.md`, `backend/.env.example`).
- [x] Run and verify: `npm run lint`, `npm run build`, `npm run db:migrate`, `npm test`, and manual curl checks.

# Step15 Auth Session Lifecycle Plan

- [x] Scan existing auth/session/apiClient flow and preserve backward compatibility.
- [x] Extend `UserSession` for access/refresh lifecycle without breaking legacy tokens.
- [x] Implement backend token lifecycle:
  - access + refresh issuance on signup/login
  - refresh rotation endpoint
  - session listing and revocation endpoints
- [x] Keep existing `token` response field and append `refreshToken` / `expiresIn`.
- [x] Add frontend token storage upgrade (access + refresh) with native/web fallback.
- [x] Add apiClient auto-refresh (single-flight + one retry + loop guard).
- [x] Update docs/env (`docs/auth-session.md`, `docs/auth.md`, `backend/docs/auth.md`, env docs).
- [x] Run verification:
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm test`
  - `npm run build`

# Step16 Apple/Google OAuth Sign-In Plan

- [x] Scan existing auth/session/front login flow and preserve email/password compatibility.
- [x] Add Prisma model `OAuthAccount` and apply migration (`step16_oauth_signin_linking`).
- [x] Add backend OAuth idToken verification:
  - `verifyAppleIdToken` (JWKS + issuer + audience)
  - `verifyGoogleIdToken` (JWKS + issuer + audience)
- [x] Add backend OAuth login routes:
  - `POST /api/auth/oauth/apple`
  - `POST /api/auth/oauth/google`
  - response shape preserved as `{ data: { token, refreshToken, expiresIn, user } }`
- [x] Add backend account link routes (session required):
  - `POST /api/auth/oauth/link/apple`
  - `POST /api/auth/oauth/link/google`
- [x] Keep sensitive logging policy:
  - never log idToken/accessToken/refreshToken/Authorization/header raw values
  - audit only summary events (`oauth_login_*`, `oauth_link_*`)
- [x] Front native OAuth integration:
  - Apple plugin: `@capacitor-community/apple-sign-in`
  - Google plugin: `@capgo/capacitor-social-login` (Capacitor 8 compatible)
  - web runtime remains safe (buttons hidden/disabled via native gating)
- [x] Wire auth flow:
  - native sign-in -> backend OAuth exchange
  - store access/refresh tokens
  - refresh auth user state
  - RevenueCat user sync remains intact
- [x] Update docs/env:
  - `docs/oauth.md`
  - `docs/env.md`
  - `backend/docs/auth.md`
  - `backend/docs/env.md`
  - `.env.example`, `.env.mobile.example`, `backend/.env.example`
- [x] Run verification:
  - `npx cap sync`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run test:prepare && npm test`
  - `npm run build`

# Step17 Password Reset + CS Admin Tools + Account Merge Plan

- [x] Extend Prisma models:
  - `User.mergedIntoUserId`
  - `PasswordResetToken` (hashed token storage)
- [x] Add password reset backend flows:
  - `POST /api/auth/password/forgot` (always `{data:{ok:true}}`)
  - `POST /api/auth/password/reset`
  - `POST /api/auth/password/change` (authenticated)
- [x] Add SMTP mailer for reset flow (Mailpit-compatible):
  - `MAIL_ENABLED`, `SMTP_URL`, `MAIL_FROM`
- [x] Add CS admin APIs:
  - `GET /api/admin/users/search`
  - `GET /api/admin/users/:id`
  - `POST /api/admin/users/merge` (dryRun + execute)
- [x] Implement merge safeguards:
  - source sessions revoked
  - source status marked `merged`
  - entitlement merge precedence applied (`ACTIVE` > `EXPIRED` > `REVOKED`, later expiry wins)
- [x] RevenueCat sync hardening for merged accounts:
  - entitlement updates redirect to `mergedIntoUserId` when source is merged
- [x] Add docs:
  - `docs/password-reset.md`
  - `docs/cs-admin.md`
  - env docs updated

# Step18 Email Verification + Anti-Abuse + Minimal Admin UI Plan

- [x] Scan current auth/user/admin/frontend route structure and preserve compatibility.
- [x] Extend Prisma:
  - `User.emailVerified`, `User.emailVerifiedAt`
  - `EmailVerificationToken`
- [x] Add email verification backend service:
  - token issue/consume (hash-only storage)
  - verification mail template + mailer integration
- [x] Add auth routes:
  - `POST /api/auth/email/send-verification` (requireUser, rate-limited)
  - `POST /api/auth/email/verify`
  - include `emailVerified` in `GET /api/auth/me`
- [x] Add signup anti-abuse soft gate (honeypot `website`).
- [x] Front updates:
  - `/verify-email` screen + token submit
  - profile action to send verification email when unverified
  - signup payload supports honeypot field
- [x] Add minimal SPA admin screen at `/admin`:
  - sessionStorage admin key
  - user search/detail
  - entitlement grant/revoke (optional)
  - merge dryRun/execute (optional)
- [x] Add docs:
  - `docs/email-verification.md`
  - `docs/admin-ui.md`
  - env docs updated
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run test -- src/tests/email-verification.test.ts`
  - `cd <root> && npm run build`

# Step19 Subscription CS Dashboard Plan

- [x] Extend Prisma `WebhookEvent` summary columns for admin query:
  - `appUserId`, `eventType`, `userId`, `summary`
  - add provider/appUserId/userId/receivedAt indexes
- [x] Keep RevenueCat webhook idempotency and enrich stored summary columns.
- [x] Add admin subscription APIs:
  - `GET /api/admin/subscriptions/overview`
  - `GET /api/admin/subscriptions/jobs`
  - `POST /api/admin/subscriptions/jobs/requeue`
  - `GET /api/admin/subscriptions/webhooks`
  - `GET /api/admin/subscriptions/webhooks/:id`
- [x] Reuse existing admin sync recovery actions:
  - `/api/admin/revenuecat/enqueue-sync`
  - `/api/admin/revenuecat/sync-now`
- [x] Add `/admin` Subscriptions tab:
  - overview cards
  - user-scoped entitlement/job/webhook visibility
  - enqueue/sync-now/requeue actions
  - jobs/webhooks list + filter
- [x] Add runbook: `docs/subscription-cs-runbook.md`
- [x] Run verification:
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `npm run build`

# Step20 Admin Separation + Alerts + Scheduled Cron Plan

- [x] Scan frontend admin route registration, backend admin auth flow, and cron baseline.
- [x] Add Prisma models for hardening/ops:
  - `AdminSession`
  - `AlertState`
- [x] Add admin auth exchange/logout endpoints:
  - `POST /api/admin/auth/exchange`
  - `POST /api/admin/auth/logout`
- [x] Extend backend auth context to accept short-lived admin session tokens.
- [x] Add Slack alerting ops:
  - `POST /api/ops/cron/alerts`
  - metrics + threshold check + dedupe with `AlertState`
- [x] Add scheduled cron workflows:
  - `/.github/workflows/cron-staging.yml`
  - `/.github/workflows/cron-production.yml`
- [x] Front admin hardening:
  - `/admin` route gated by `VITE_ENABLE_ADMIN_UI`
  - admin key exchange to session token flow
  - logout revokes server-side admin session
- [x] Update env/docs:
  - `/docs/env.md`
  - `/backend/docs/env.md`
  - `/docs/admin-deploy.md`
  - `/docs/alerts.md`
- [x] Run verification:
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `VITE_ENABLE_ADMIN_UI=0 npm run build:web`
  - `VITE_ENABLE_ADMIN_UI=1 npm run build:admin`

# Step21 Backup/Restore DR Plan

- [x] Scan env/workflow/scripts baseline and confirm Step21 scope.
- [x] Add provider-aware backup script (`backend/scripts/backup/backup.ts`) with optional S3 upload.
- [x] Add restore drill script (`backend/scripts/backup/restore-verify.ts`) with S3 latest download + smoke verification.
- [x] Update backend npm scripts:
  - `db:backup`
  - `db:backup:upload`
  - `db:backup:local`
  - `db:restore:verify`
- [x] Update env references:
  - `backend/.env.example`
  - `backend/docs/env.md`
  - `docs/env.md`
- [x] Add scheduled/manual GitHub workflows:
  - `backup-staging.yml`
  - `backup-production.yml`
  - `restore-drill-staging.yml`
  - `restore-drill-production.yml`
- [x] Add DR runbook: `docs/backup-dr.md`.
- [x] Run verification:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:backup`
  - workflow YAML parse check

# Step22 Observability v1 Plan

- [x] Scan existing front/backend Sentry + sourcemap + docs baseline.
- [x] Harden frontend Sentry scrub rules and URL query redaction.
- [x] Add frontend release fallback rule: `VITE_APP_VERSION-VITE_GIT_SHA`.
- [x] Harden backend Sentry scrub rules and URL query redaction.
- [x] Add backend release fallback rule: `APP_VERSION-APP_GIT_SHA`.
- [x] Keep backend Issue02 error response format unchanged while capturing unexpected 5xx.
- [x] Update env docs/examples for release and Sentry aliases.
- [x] Add/refresh observability runbook (`docs/observability.md`) with triage routine.
- [x] Run verification:
  - `npm run build`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`

# Step23 Product Analytics v1 Plan

- [x] Scan frontend/backend/admin 구조 및 재사용 유틸 확인.
- [x] Prisma 모델 추가: `AnalyticsEvent`, `UserPreference`.
- [x] Backend 이벤트 수집 API 추가: `POST /api/events` (zod 검증, optional auth userId 부착, rate limit, 민감키 scrub).
- [x] Backend preference API 추가: `GET/PUT /api/me/preferences`.
- [x] Backend admin analytics overview API 추가: `GET /api/admin/analytics/overview`.
- [x] Front analytics 래퍼 추가: `src/lib/analytics.ts` (anonymous/session id, opt-out, unified tracking).
- [x] 최소 이벤트 삽입: app_open, magazine/article view, read 25/50/90, perf 2종, login/signup, paywall view/purchase.
- [x] Profile 화면에 analytics opt-out 토글 추가.
- [x] Admin `/admin`에 Analytics 탭 추가(overview 카드 + day list + top articles).
- [x] 문서 추가/갱신: `docs/analytics.md`, `docs/env.md`, `backend/docs/env.md`, `.env.example`, `backend/.env.example`.
- [x] 검증: backend lint/build/db:migrate + frontend build + 핵심 curl 확인.

# Step24 Mobile Performance Plan

- [x] Front 이미지 표준화 유틸 추가: `src/components/SmartImage.tsx` (lazy/async + aspect-ratio 자리 확보).
- [x] 주요 화면 적용:
  - `ArticleDetailScreen` cover/figure
  - `PreviewArticleScreen` cover/figure
  - `SearchScreen` 썸네일
- [x] 이미지 기본 로딩 정책 보강:
  - `ImageWithFallback` 기본 `loading=lazy`, `decoding=async`
  - 홈/탐색 상단 히어로는 `eager` + `fetchPriority=high`
- [x] Front 데이터 캐시 추가:
  - `src/lib/queryCache.ts`
  - `getArticles/getArticle/getMagazines/getMagazine` SWR 캐시 적용
- [x] 무거운 화면 번들 분리:
  - `CinemaScreen`, `ArticleDetailScreen`, `PreviewArticleScreen` lazy import
- [x] Cinema 화면 성능 제어:
  - viewport + tab visibility + prefers-reduced-motion 기반 애니메이션 완화/정지
  - 비가시 상태에서 rAF smoothing loop 중단
- [x] 측정 유틸 추가:
  - `src/lib/perf.ts` (`mark/measure`)
  - article/magazine first render metric 계산에 적용
- [x] Backend 공개 GET 캐시 헤더 추가:
  - `/api/articles`
  - `/api/articles/[slug]` (premium/no-subscription 경로는 `no-store`)
  - `/api/magazines`
  - `/api/magazines/[slug]`
- [x] 문서 추가: `docs/performance.md`
- [x] 검증:
  - root `npm run build`
  - backend `npm run lint`
  - backend `npm run build`
  - backend `npm run dev` + `curl -I` 캐시 헤더 확인

# Step25 Deep Links + Sharing Plan

- [x] 스캔:
  - 기존 `src/mobile/deepLinks.ts`, `src/lib/deepLinking.ts`, `src/lib/shareLinks.ts`, App 라우팅 구조 확인
  - iOS/Android deep link 설정 파일 확인
- [x] Front 딥링크 파서/리스너 분리:
  - `src/mobile/deeplink.ts` (`parseIncomingUrl`)
  - `src/mobile/deeplinkListener.ts` (`initDeepLinking`)
  - 기존 `src/mobile/deepLinks.ts`는 호환 래퍼로 유지
- [x] 딥링크 규칙 확장:
  - `arte://article/:slug`
  - `arte://magazine/:slug`
  - `https://<origin>/articles/:slug`
  - `https://<origin>/magazines/:slug`
  - slug sanitize `^[a-z0-9-]{1,80}$`
- [x] App 라우팅 연결:
  - `/magazines/:slug` 파싱/상태 처리 추가
  - deep link popstate 처리에 magazine route 반영
- [x] 공유 유틸 추가:
  - `src/lib/share.ts` (Web Share API 우선, clipboard fallback)
  - 기존 `src/lib/shareLinks.ts`는 새 유틸 위임
- [x] UI 공유 버튼:
  - `ArticleDetailScreen`
  - `CinemaScreen` (magazine canonical URL)
- [x] Native 설정 보강:
  - Android Manifest에 `magazine` scheme host + `/magazines/` app link path 추가
  - iOS는 기존 URL scheme/associated domains 유지
- [x] `.well-known` 업데이트:
  - AASA에 `/magazines/*` 경로 추가
- [x] 문서 추가/갱신:
  - `docs/deeplinks.md`
  - `docs/share-links.md`
  - `docs/env.md`
- [x] 검증:
  - `npm run build`
  - `npx cap sync`
  - `.well-known` 파일 포함 여부 확인

# Step26 Offline Save/Library + Prefetch + Asset Cache Plan

- [x] 스캔: 아티클 상세/리스트/라우팅/이미지 컴포넌트 구조 확인
- [x] 오프라인 저장소 구축 (`idb`, IndexedDB stores)
- [x] 오프라인 저장 유틸 구현 (save/list/get/remove/isSaved)
- [x] best-effort 이미지 blob 캐시 구현 (CORS 실패 시 skip)
- [x] 아티클 상세에 저장/저장해제 버튼 + 오프라인 fallback 적용
- [x] `/saved` 화면 추가 및 저장 목록/열기/삭제 동작 연결
- [x] 카드 viewport 기반 prefetch + 다음 글 prefetch 연결
- [x] `SmartImage` 오프라인 blob 우선 렌더 옵션(`preferOffline`) 추가
- [x] 문서 추가/갱신 (`docs/offline.md`, `docs/performance.md`)
- [x] 검증: `npm run build` 및 오프라인 시나리오 점검

# Step27 E2E Smoke Suite (Playwright + CI) Plan

- [x] 스캔:
  - front 라우팅(`/articles/:slug`, `/saved`, `/login`) 확인
  - backend health/articles/auth/admin/entitlement endpoint 확인
  - 기존 scripts/workflows 구조 확인
- [x] Playwright 설정 추가:
  - `/playwright.config.ts` (webServer로 backend/front 자동 기동)
  - 1커맨드 실행 `npm run e2e`
- [x] 테스트 구현(저flake):
  - `/e2e/smoke.spec.ts`
  - `/e2e/offline.spec.ts`
  - `/e2e/deeplink-web.spec.ts`
  - `/e2e/auth.spec.ts`
  - `/e2e/subscription.spec.ts` (admin key 없으면 자동 skip)
- [x] 테스트 유틸 추가:
  - `/e2e/helpers.ts` (동적 slug 탐색, 랜덤 유저 생성, 공통 URL)
- [x] CI 워크플로 추가:
  - `/.github/workflows/e2e.yml` (`pull_request`, `push(main)`, `workflow_dispatch`)
- [x] 문서 추가/갱신:
  - `/docs/e2e.md`
  - `/docs/env.md` (E2E env 이름 정리)
- [x] 검증:
  - `npm run e2e` 로컬 통과 (2026-02-15)
  - GitHub Actions e2e workflow 통과(PR/main) 대기

# Step28 Mobile Release Pipeline v1 Plan

- [x] 스캔:
  - `capacitor.config.ts`, `ios/`, `android/` 구조 확인
  - 기존 `fastlane/Appfile`, `fastlane/Fastfile`, `Gemfile` 확인
  - 기존 `mobile-staging.yml`, `mobile-production.yml` 존재 확인
- [x] Fastlane 공통 스모크 lane 추가/정리:
  - `ci_smoke_ios`
  - `ci_smoke_android`
  - `ci_smoke`
- [x] Fastlane 웹 준비 표준화:
  - `prepare_web`에서 `VITE_ENABLE_ADMIN_UI=0` 강제
  - release prep에서 `VITE_API_BASE_URL` 누락 시 fail-fast
- [x] GitHub Actions 릴리즈 워크플로 정비:
  - `/.github/workflows/mobile-staging.yml`
  - `/.github/workflows/mobile-production.yml`
  - preflight(doctor + ci_smoke) + secret readiness 기반 upload 실행/skip 정책 반영
- [x] 문서 추가/정리:
  - `docs/mobile-release.md`
  - `docs/mobile-secrets.md` (환경별 secret 이름만)
  - `docs/mobile-first-setup.md` 유지
  - `docs/env.md` 모바일 릴리즈 섹션 보강
- [x] 검증:
  - `npm run build:web`
  - `npx cap sync`
  - `bundle exec fastlane --version`
  - `bundle exec fastlane ci_smoke`

# Step29 Store Submission Readiness Plan

- [x] 스캔:
  - 프론트 Settings/Profile + legal/account deletion/IAP 동선 확인
  - backend 계정 삭제/공개 삭제요청/admin 처리 endpoint 확인
- [x] 프론트 설정 동선 보강:
  - guest 상태에서도 `구독 관리`, `구매 복원`, `계정 삭제 시작` 노출
  - 삭제/구독 섹션에 “계정 삭제가 구독 자동 취소를 보장하지 않음” 문구 추가
- [x] Legal/Support 라우트 유지 검증:
  - `/legal/privacy`, `/legal/terms`, `/support`, `/delete-account`
- [x] Backend 계정삭제 API 보강:
  - 공개 alias `POST /api/account-deletion-requests` 추가
  - admin 처리 alias `POST /api/admin/account-deletion-requests/:id/mark-processed` 추가
- [x] Backend 남용 방지 보강:
  - `/api/me`(DELETE), `/api/account`(DELETE), `/api/account/delete`(POST) rate-limit scope 적용
- [x] 문서 추가/개정:
  - `docs/store-submission.md`
  - `docs/account-deletion.md`
  - `docs/legal.md`
  - `docs/iap.md`
  - `docs/env.md`
- [x] 검증:
  - `npm run build`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`

# Step30 Push Notifications v1 Plan

- [x] 스캔:
  - Capacitor/Settings/backend RBAC/cron 구조 확인
  - 기존 deep link 라우팅 재사용 지점 확인
- [x] Prisma 모델 추가:
  - `PushDevice`
  - `PushCampaign`
  - `PushSendAttempt`
- [x] Backend 토큰 API 추가:
  - `POST /api/push/register` (optional auth link + rate-limit + upsert)
  - `POST /api/push/unregister` (revoked 처리)
- [x] Backend 관리자 캠페인 API 추가:
  - `POST /api/admin/push/campaigns` (admin)
  - `GET /api/admin/push/campaigns` (admin/editor)
- [x] Backend 발송 서비스/cron 추가:
  - FCM/APNs sender 모듈
  - campaign claim/cursor 기반 batch sender
  - `POST /api/ops/cron/push-send` (`x-cron-secret` 보호)
- [x] invalid token 자동 revoke + `PushSendAttempt` 저장
- [x] Front 모바일 푸시 연동:
  - `src/mobile/push.ts` (권한/등록/해제/탭 라우팅/foreground banner)
  - Settings(Profile) push on/off 제어 UI 연결
- [x] Front push API 클라이언트 함수 추가:
  - `registerPushDevice`
  - `unregisterPushDevice`
- [x] Native/운영 준비:
  - `@capacitor/push-notifications` 설치
  - `npx cap sync` 반영
  - `android/app/google-services.json.example` 추가 + 실제 파일 gitignore
- [x] cron workflows 확장:
  - `cron-staging.yml` / `cron-production.yml`에 `push-send` 호출 추가
- [x] 문서 추가/갱신:
  - `docs/push.md`
  - `docs/env.md`
  - `backend/docs/env.md`
  - `backend/.env.example`
- [x] 검증:
  - `cd backend && npm run db:migrate -- --name step30_push_notifications_v1`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `npm run build`
  - `npx cap sync`
  - curl smoke:
    - `/api/push/register` 200
    - `/api/admin/push/campaigns` no-auth 401, auth 200
    - `/api/ops/cron/push-send` no-auth 401, auth 200

# Step32 Abuse/Security Hardening Plan

- [x] 스캔:
  - `/api/auth/*`, `/api/push/*`, `/api/public/account-deletion-*`, `/api/webhooks/*`, `/api/ops/*`, `/api/admin/*` 확인
  - 기존 `withApiHandler` + `rate-limit` + `http-policy` 재사용 경로 확인
- [x] Env 보강:
  - `backend/.env.example`에 `RATE_LIMIT_ENABLED`, `RATE_LIMIT_SALT`, `RATE_LIMIT_OPS_*`, `ALLOWED_ORIGINS` alias 추가
- [x] CORS 하드닝:
  - `ALLOWED_ORIGINS` 우선, `CORS_ALLOWED_ORIGINS` 호환 fallback
  - wildcard(`*`) 미허용
  - localhost(dev) 동적 허용 유지
  - preflight/응답 보안 헤더 유지 + `cross-origin-resource-policy` 추가
- [x] Rate limit 하드닝:
  - 글로벌 on/off(`RATE_LIMIT_ENABLED`) 반영
  - key 해시 salt(`RATE_LIMIT_SALT`) 반영
  - `/api/ops/*`, `/api/cron/*` 글로벌 scope(`ops_cron`) 추가
- [x] 민감 endpoint 보호 확인:
  - `/api/ops/*`의 `CRON_SECRET` 검증 유지
  - `/api/webhooks/*` 검증/멱등 유지
  - `/api/admin/*` RBAC + rate-limit 유지
  - 계정삭제 공개 요청 `silentOk` 동작 유지
- [x] 문서 추가:
  - `docs/security.md`
  - `docs/cors.md`
  - `docs/rate-limit.md`
  - `docs/env.md`, `backend/docs/env.md` 보강
- [x] 테스트 보강:
  - `backend/src/tests/ops-hardening.test.ts`
    - `ALLOWED_ORIGINS` alias
    - wildcard 차단
    - `/api/ops/*` rate-limit
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run test -- src/tests/ops-hardening.test.ts`
  - curl smoke:
    - `OPTIONS /api/articles` with `Origin: capacitor://localhost` -> `204`
    - `POST /api/auth/login` 반복 호출 -> `429` 확인
  - `POST /api/account-deletion-requests` 반복 호출 -> `200(silentOk)` 유지
  - `GET /api/admin/system` no-auth -> `401`

# Step33 Observability v1 (OpenTelemetry) Plan

- [x] 스캔:
  - backend `withApiHandler` 공통 핸들러/`prisma` 싱글턴/`proxy` 헤더 처리 경로 확인
  - front `apiClient`/admin client 요청 헤더 경로 확인
  - docs/env 및 observability 문서 반영 지점 확인
- [x] backend 의존성 추가(backend workspace 전용):
  - `@opentelemetry/api`
  - `@opentelemetry/sdk-node`
  - `@opentelemetry/resources`
  - `@opentelemetry/semantic-conventions`
  - `@opentelemetry/exporter-trace-otlp-http`
  - `@opentelemetry/context-async-hooks`
- [x] OTel 초기화 싱글턴 추가:
  - `backend/src/observability/otel.ts`
  - `OTEL_ENABLED` off면 no-op, 초기화 실패 시 서버 크래시 없이 비활성화
  - OTLP exporter + console exporter fallback + sample ratio 지원
- [x] Next 부팅 훅 추가:
  - `backend/src/instrumentation.ts`에서 `initOtel()` 등록
- [x] 요청 span 래퍼 추가:
  - `backend/src/observability/withRouteSpan.ts`
  - `backend/src/lib/api-response.ts` 공통 핸들러에 통합
  - 응답 헤더 `x-request-id`, `x-trace-id` 보장
- [x] Prisma span 추가:
  - `backend/src/lib/prisma.ts` `$extends` query hook으로 `prisma.<model>.<action>` span 기록
  - `db.system`, `prisma.model`, `prisma.action`, `db.duration_ms`만 기록
  - SQL/query/body 미기록(민감정보/PII 보호)
- [x] 프론트 request-id 전파:
  - `src/lib/apiClient.ts` 요청마다 `x-request-id` 생성/전파
  - `src/admin/adminApiClient.ts` 동일 정책 적용
- [x] 보조 헤더 경로 정리:
  - `backend/src/proxy.ts`는 `OPTIONS` preflight에서만 `x-trace-id: not-traced` 설정
  - 일반 API 응답의 `x-trace-id`는 route span에서 설정
- [x] 문서/환경 업데이트:
  - `docs/observability.md`
  - `docs/slo.md`
  - `docs/env.md`
  - `backend/docs/env.md`
  - `backend/.env.example` OTel env 목록 반영
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `npm run build`
  - 런타임 smoke:
    - `OTEL_ENABLED=1 OTEL_EXPORTER_CONSOLE=1 npm run start`
    - `curl -i http://127.0.0.1:3001/api/articles`
    - `x-request-id`, `x-trace-id` 헤더 확인

# Step34 Performance & Cost Optimization v1 Plan

- [x] 스캔:
  - Prisma 인덱스/리포지토리/articles·magazines read route/이미지 컴포넌트 구조 확인
- [x] DB 인덱스 보강:
  - `Article`: `@@index([status, createdAt])`, `@@index([createdAt])`
  - `Magazine`: `@@index([status, featured, createdAt])`, `@@index([createdAt])`
- [x] Query tuning:
  - `listArticles` count + initial page 조회 병렬화
  - page overflow 시에만 재조회로 기존 page clamp 동작 유지
- [x] HTTP 캐시 개선:
  - `backend/src/lib/cacheHeaders.ts`에 ETag 생성/If-None-Match/304 helper 추가
  - 적용:
    - `GET /api/articles`
    - `GET /api/articles/:slug` (public only)
    - `GET /api/magazines`
    - `GET /api/magazines/:slug`
  - premium article는 `no-store` 유지
- [x] Front 이미지 전략 보강:
  - `src/lib/imageUrl.ts` 추가 (provider-agnostic query resize, 기본 off)
  - `SmartImage`에서 non-offline 경로에 선택적 resize URL 적용
  - `SmartImage` 기본 fetchPriority low
  - detail/preview 주요 이미지에 width/height 지정으로 레이아웃 안정화
- [x] 문서화:
  - `docs/caching.md` 추가
  - `docs/images.md` 추가
  - `docs/performance.md` 업데이트
  - `docs/env.md`, `.env.example`에 이미지 리사이즈 env 반영
- [x] 최종 검증:
  - `cd backend && npm run db:migrate -- --name perf_indexes`
  - `cd backend && npm run lint`
  - `cd backend && npm run test -- src/tests/api-articles.contract.test.ts src/tests/api-cache.contract.test.ts`
  - `cd backend && npm run build`
  - `npm run build`
  - `curl -i`로 ETag/304 확인

# Step35 Search v1 Plan

- [x] 스캔:
  - contracts(`ArticleCardDTO`, block schema), repositories, `/search` 화면, offlineStore 구조 확인
- [x] Prisma search 컬럼 상태 점검:
  - `Article.searchText`, `searchTextUpdatedAt` 기존 존재 확인
  - 신규 migration 없이 재사용
- [x] backend 검색 텍스트 빌더 보강:
  - `backend/src/lib/searchText.ts`에서 blocks parse 실패 시 graceful fallback
  - magazine title 포함
- [x] backend reindex 스크립트 추가:
  - `backend/scripts/reindex-search.ts`
  - `backend/package.json`에 `db:reindex:search`
- [x] backend 검색 API 추가:
  - `GET /api/search` (`q/page/pageSize` 검증, published only, `{ items, pageInfo }`)
  - repositories 검색 where(제목/요약/searchText/tags/authors/magazine)
- [x] backend 테스트 추가:
  - `backend/src/tests/api-search.contract.test.ts`
  - success + short query(400 BAD_REQUEST)
- [x] frontend `/search` 개편:
  - 250ms debounce
  - `/api/search` 호출
  - offline 시 saved articles 로컬 검색 fallback
  - clear 버튼 + offline 안내 배지
- [x] 문서 업데이트:
  - `docs/search.md` v1 설계/제약/v2 경로 정리
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run db:migrate`
  - `cd backend && npm run db:seed`
  - `cd backend && npm run db:reindex:search`
  - `cd backend && npm run test -- src/tests/api-search.contract.test.ts`
  - `curl "http://127.0.0.1:3001/api/search?q=asteroid&page=1&pageSize=10"` (200)
  - `curl "http://127.0.0.1:3001/api/search?q=a&page=1&pageSize=10"` (400 BAD_REQUEST)
  - `npm run build`

# Step36 Curation + Related v1 Plan

- [x] 스캔:
  - contracts의 `magazineSectionSchema`/기사 카드 DTO/기존 magazine sections 저장 구조 확인
  - existing admin magazine curation route/service, article detail/home/admin UI 구조 확인
- [x] Backend related v1 정비:
  - `GET /api/articles/[slug]/related`를 published 기준으로 고정
  - 태그 겹침 우선 + 최신 fallback, 자기 자신 제외, limit clamp(1~12)
- [x] Backend magazine curation resolver 추가:
  - `getMagazineCurationBySlug` 추가
  - sections JSON의 slug를 1회 `in` 조회로 resolve (N+1 방지)
  - 섹션 순서 유지 + missing/unpublished 항목 안전 제외
- [x] Public endpoint 추가:
  - `GET /api/magazines/[slug]/curation` (`{ data: { slug, title, sections:[{section,layout,items}] } }`)
- [x] Admin curation API 확장:
  - `GET /api/admin/magazines/[id]/curation` 추가 (admin/editor)
  - `PUT /api/admin/magazines/[id]/curation`을 `{ sections }` 포맷 지원으로 확장
  - 섹션/slug 중복, 빈 섹션, 최대 개수 제한 검증 강화
- [x] Front 연동:
  - `src/lib/api.ts`에 related/curation/admin curation API 추가
  - `ArticleDetail` 하단 Related 섹션 렌더 추가(skeleton/empty)
  - `Home`에 magazine curation 섹션(list/grid/carousel) 렌더 추가
  - `AdminPage`에 Curation 탭 및 섹션 편집 UI(v1 up/down + slug textarea) 추가
- [x] 문서 추가:
  - `docs/curation.md`
  - `docs/recommendations.md`
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `npm run build`
  - 핵심 endpoint curl smoke 확인

# Step37 Paywall A/B Experiments v1 Plan

- [x] 스캔:
  - RevenueCat/paywall 코드 경로, admin UI 구조, backend auth/RBAC/응답 유틸 확인
- [x] Prisma 모델 추가:
  - `Experiment`
  - `ExperimentAssignment` (env, experimentKey, subjectType, subjectId unique)
- [x] Backend 실험 서비스 추가:
  - env 분기(`staging|production`)
  - deterministic bucketing(sha256 + `EXPERIMENT_SALT`)
  - subject 규칙(user 우선, fallback clientId)
  - assignment upsert 멱등 처리
- [x] Backend API 추가:
  - `GET /api/public/experiments`
  - `GET /api/admin/experiments`
  - `POST /api/admin/experiments`
  - `PUT /api/admin/experiments/:id`
- [x] Front clientId/실험 로딩:
  - `arte_client_id` 생성/저장
  - 모든 API 요청에 `X-Client-Id` 자동 주입
  - 앱 시작 시 experiments fetch
- [x] Paywall A/B 반영:
  - `paywall_v1` config 기반 카피/CTA/기본 플랜 강조/레이아웃 변형
  - purchase/restore 이벤트에 experimentKey/variant 태깅
- [x] Admin UI 확장:
  - Experiments 탭(목록/필터/생성/수정)
- [x] 문서 추가/업데이트:
  - `docs/experiments.md`
  - `docs/paywall-ab.md`
  - `docs/env.md`
  - `backend/docs/env.md`
  - `backend/.env.example`
- [x] 검증:
  - `cd backend && npm run db:migrate -- --name step37_paywall_experiments_v1`
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run test:prepare`
  - `cd backend && npm run test -- src/tests/experiments.contract.test.ts`
  - `npm run build`
  - `curl -H "X-Client-Id: test-client-12345678" http://localhost:3001/api/public/experiments` 2회 요청 시 동일 variant

# Step39 Continue Reading v1 Plan

- [x] 스캔:
  - `ReadingState`/`PersonalizationPreference`/`/api/telemetry/reading`/subject resolver 확인
  - 홈/매거진/아티클/설정 UI 진입점 확인
- [x] Contracts 확장:
  - `backend/src/contracts/continueReading.ts` 추가
  - contracts index export 연결
- [x] Backend telemetry 확장:
  - `POST /api/telemetry/reading` event에 `"progress"` 추가
  - progress 전용 rate-limit 키(`RATE_LIMIT_TELEMETRY_READING_PROGRESS_PER_10M`) 반영
  - 모든 분기에서 `{ data:{ ok:true } }` 유지
- [x] Backend continue API 추가:
  - `GET /api/reading/continue?limit=...`
  - subject(user/clientHash) 기준, 미완독+진행중(`0.05<=progress<0.98`)만 반환
  - published only, N+1 없는 2-쿼리 매핑
- [x] Backend clear API 추가:
  - `POST /api/reading/clear`
  - subject 기준 reading state 삭제
  - rate-limit 초과 포함 모든 분기 `{ data:{ ok:true } }` 유지
- [x] Front progress/resume/continue:
  - `src/lib/personalization.ts`에 progress 전송/로컬 resume progress 저장/삭제 유틸 추가
  - ArticleDetail에서 5% 또는 15초 기준 progress 전송 + “이어서 읽기(xx%)” 버튼
  - Home/Cinema에 “CONTINUE READING” 섹션 추가
  - Settings(Profile)에 “읽기 기록 삭제” 버튼 추가
- [x] Front API 확장:
  - `getContinueReading`, `clearReadingHistory` 추가
  - telemetry event 타입에 `"progress"` 추가
- [x] 문서 업데이트:
  - `docs/continue-reading.md` 추가
  - `docs/privacy-data.md`, `docs/env.md`, `backend/docs/env.md`, `backend/.env.example` 업데이트
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && npm run test -- src/tests/personalization.contract.test.ts src/tests/continue-reading.contract.test.ts`
  - `npm run build`

# Step2 Reading Settings v1 Plan

- [x] 스캔:
  - Article detail/Cinema/Profile/App 진입점 및 모션 사용 지점 확인
  - 기존 localStorage/개인화 유틸 패턴 확인
- [x] 모델/저장소 추가:
  - `src/lib/readingSettingsModel.ts`
  - `src/lib/readingSettings.ts`
  - 손상된 JSON 안전 복구 및 clamp/sanitize 적용
- [x] 상태 관리 추가:
  - `src/state/ReadingSettingsContext.tsx` Provider/hook 추가
  - system theme/reduced-motion 추적 + resolved state 계산
- [x] 적용 레이어 추가:
  - `src/styles/reading-settings.css` 생성
  - CSS 변수(`--rs-*`) + `data-theme`/`data-reduce-motion` 적용
- [x] 앱 연결:
  - `src/main.tsx`에 Provider 및 스타일 import 연결
  - `src/App.tsx` 전환 애니메이션 duration과 opening 화면에 reduce motion 반영
- [x] 읽기 화면 반영:
  - `src/components/ArticleDetailScreen.tsx`에 reading class 적용
  - 본문 폭/타이포/캡션/메타 스타일 변수 기반 반영
  - resume scroll에서 reduce motion일 때 instant scroll 적용
- [x] 무거운 모션 반영:
  - `src/components/CinemaScreen.tsx`에 reading motion 설정 연동
  - hero/layer 애니메이션에서 reduced mode 사용
- [x] Settings UI 추가:
  - `src/components/ProfileScreen.tsx`에 fontScale/lineHeight/contentWidth/theme/motion controls 추가
  - 기본값 초기화 버튼 추가
- [x] 스모크 스크립트 추가:
  - `scripts/smoke-reading-settings.mjs`
  - `package.json` script: `smoke:reading-settings`
- [x] 문서 추가:
  - `docs/reading-settings.md`
- [ ] 수동 QA 완료:
  - 설정 변경 즉시 반영/재실행 유지/OS system 모드 반영/모션 감소 체감 확인

# Step5 Preview Links + Scheduled Publishing v1 Plan

- [x] 스캔:
  - 기존 preview/schedule/cron 라우트 및 admin UI 연계 지점 확인
  - 기존 `ArticlePreviewToken` 저장 방식(평문) 확인
- [x] Prisma:
  - `ArticlePreviewToken.token` -> `tokenHash` 전환
  - `revokedAt` 추가
  - migrate 생성/적용
- [x] Backend 보안 유틸:
  - preview token 생성/해시 유틸 추가
  - cron secret 검증 유틸 정리
- [x] Backend API:
  - `POST /api/admin/articles/:slug/preview-link`
  - `GET /api/preview/articles/:slug?token=...` (401/403 정책 반영)
  - `PUT /api/admin/articles/:slug/schedule` (`scheduledAt: null` 지원)
  - `POST /api/internal/cron/publish-due`
  - 기존 endpoint 호환 유지
- [x] Front/Admin:
  - preview-link 생성/복사 경로 연결
  - schedule clear(`null`) 동작 연결
- [x] Script:
  - `backend/scripts/cron-publish-due.ts`
  - `backend/package.json`에 `cron:publish-due`
- [x] Docs:
  - `docs/publishing.md`
  - `docs/preview.md`
  - `docs/env.md`, `backend/.env.example` 반영
- [x] 검증:
  - backend lint/build/migrate/test
  - curl smoke (preview-link/preview/schedule/cron)
  - frontend build

# Step6 Subscription Self-healing v1 Plan

- [x] 스캔:
  - 기존 RevenueCat webhook/sync job/entitlements 경로 확인
  - `/api/me/entitlements` 기존 list 계약 및 프론트 의존 지점 확인
- [x] Backend 구현:
  - `EntitlementsStateDTO` 계약 추가(`backend/src/contracts/billing.ts`)
  - `GET /api/me/entitlements` 기본 응답을 서버 entitlement 상태(`{data}`)로 제공
  - 레거시 호환: `GET /api/me/entitlements?legacy=1` 기존 items 유지
  - `POST /api/me/entitlements/refresh` 추가(rate limit + throttle + kill-switch)
  - `GET /api/admin/billing/users/:userId` 디버그 endpoint 추가(admin/editor)
  - RevenueCat app user id prefix 유틸 공통화(`REVENUECAT_APP_USER_ID_PREFIX`)
  - RevenueCat mock 모드(`REVENUECAT_MOCK=1`) 추가
- [x] Front 연결:
  - `/api/me/entitlements`(state) / `/api/me/entitlements/refresh` API 함수 추가
  - paywall 진입 시 구독 상태 확인 중 UI + 조건부 refresh 호출
  - restore 동선에서 서버 refresh 호출(restore 후 수렴)
  - 기존 entitlements 리스트 호출은 `legacy=1`로 유지
- [x] 문서:
  - `docs/billing-self-healing.md` 추가
  - `docs/env.md`, `backend/docs/env.md`, `backend/.env.example` 변수 반영
- [ ] 검증:
  - backend lint/build/migrate
  - refresh/mock/webhook/admin debug curl 스모크
  - frontend build

# Step7 Product Analytics v1 Plan

- [x] 스캔:
  - 기존 `/api/events`, `/api/admin/analytics/overview`, front analytics 래퍼, `X-Client-Id` 주입 상태 확인
  - subject hash/kill-switch/rate-limit 유틸 재사용 지점 확인
- [x] Prisma/DB:
  - `AnalyticsEvent` 확장(`occurredAt`, `subjectType`, `subjectIdHash`, `properties`, `context`, `userAgent`) 및 인덱스 추가
  - 마이그레이션 추가: `backend/prisma/migrations/20260216120000_analytics_event_hardening/migration.sql`
- [x] Backend ingestion:
  - `POST /api/telemetry/event` 추가 (`runtime=\"nodejs\"`)
  - allowlist + sanitize 적용(unknown key/event drop)
  - kill-switch(`KILL_ANALYTICS`) + user opt-out + rate-limit 적용
  - 민감정보 비저장 원칙 유지(raw clientId/IP/token/PII 저장 금지)
- [x] Backend admin:
  - `GET /api/admin/analytics/events` 추가(admin/editor, list + filters)
  - `GET /api/admin/analytics/summary` 추가(admin/editor, total/byName/byDay)
  - 기존 `GET /api/admin/analytics/overview`와 병행 운용
- [x] Backend cron:
  - `POST /api/internal/cron/analytics-retention` 추가(`X-Cron-Secret` 보호)
  - `ANALYTICS_RETENTION_DAYS` 기반 `deleteMany` 구현
- [x] Front:
  - `src/lib/analytics.ts`를 `/api/telemetry/event` 기준으로 교체
  - 핵심 이벤트(`app_open`, `screen_view`, `article_open`, paywall/purchase/restore, `support_ticket_created`) 연결
  - Admin Analytics 탭에 summary/events viewer 확장
  - Ops 탭에 `KILL_ANALYTICS` 토글 연결
- [x] 테스트:
  - `backend/src/tests/analytics-event.contract.test.ts` 추가
  - ingestion sanitize/allowlist, auth(401), cron secret(401/200) 케이스 포함
- [x] 문서/env:
  - `docs/analytics.md` 업데이트(allowlist/retention/privacy)
  - `docs/env.md`, `backend/docs/env.md`, `backend/.env.example`에 analytics 키 추가
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && DATABASE_URL=file:./test.db npm run db:migrate -- --name analytics_v1_verify`
  - `cd backend && npm test -- src/tests/analytics-event.contract.test.ts`
  - `npm run build`

# Step8 Billing Lifecycle Hardening v1 Plan

- [x] 스캔:
  - RevenueCat webhook/refresh/admin billing 디버그 경로와 `SubscriptionEntitlement` 기반 상태 저장 구조 확인
  - 기존 멱등 테이블(`WebhookEvent`) 및 sync job 경로 확인
- [x] Prisma/DB:
  - `BillingCustomer`, `BillingEvent` 모델 추가
  - `User` relation(`billingCustomer`, `billingEvents`) 연결
- [x] Backend 수렴 유틸:
  - `backend/src/billing/entitlementSync.ts` 추가
  - webhook/refresh/reconcile 모두 RC REST 기반 동일 수렴 경로로 통합
  - reconcile noise 방지를 위해 no-change reconcile 이벤트 기록 최소화
- [x] RevenueCat sync/webhook:
  - `syncRevenueCatSubscriberEntitlement`에 source/lastEvent metadata 주입 옵션 추가
  - `/api/webhooks/revenuecat`를 `event type` 비의존 RC REST converge 방식으로 강화
  - sync 실패 시 sync job queue fallback + webhook 상태 실패 기록
- [x] Reconcile cron:
  - `POST /api/internal/cron/billing-reconcile` 추가 (`X-Cron-Secret` 보호)
  - stale/expiry 후보 batch 동기화 + 전이 카운트 반환
  - `KILL_BILLING_RECONCILE` kill switch 연동
- [x] Admin debug:
  - `GET /api/admin/billing/users/:userId`에 BillingCustomer/최근 BillingEvent 타임라인 확장
  - `POST /api/admin/billing/users/:userId/refresh` (admin) 수동 수렴 endpoint 추가
- [x] Config/env:
  - `APP_CONFIG_KEY` 및 admin ops config route에 `KILL_BILLING_RECONCILE` 추가
  - `backend/.env.example`, `backend/docs/env.md`, `docs/env.md`에 reconcile env 반영
- [x] 문서:
  - `docs/billing-lifecycle.md` 런북/수렴 규칙/CS 체크리스트 정리
- [x] 검증:
  - `cd backend && npm run lint`
  - `cd backend && npm run build`
  - `cd backend && DATABASE_URL=file:./test.db npm run db:migrate -- --name billing_lifecycle_hardening_v1`
  - webhook idempotency + reconcile cron + admin timeline 스모크/테스트 확인

# Step9 Search v1 Plan

- [x] 스캔:
  - `/api/articles` query schema/`listArticles` where/select 경로 확인
  - 프론트 검색 화면(`/search`) 및 기존 `/api/search` 사용 지점 확인
- [x] Backend query 확장:
  - `/api/articles`에 `tags`, `authors`(comma-separated) 지원 추가
  - `q` 길이 제한(`max 80`) 및 sort alias(`latest|oldest`) 반영
  - 기존 단일 `tag`, `author`, legacy sort 값 호환 유지
- [x] Repository 최적화/정책:
  - `ListArticlesQuery`에 다중 필터 필드 추가
  - `q` 매칭을 `title/dek` 메타 검색으로 제한(v1 정책)
  - count/findMany 병렬 + 기존 카드 select 유지(N+1 없음)
- [x] Front 검색 연동:
  - `searchArticles()`를 `/api/articles` 기반으로 전환
  - 검색 UI에 페이지네이션(next/prev) 및 skeleton 강화
  - debounce/empty/error/offline fallback 동작 유지
- [x] 문서:
  - `docs/search.md`를 `/api/articles` 쿼리/제약/v2 계획 기준으로 업데이트
- [x] 테스트:
  - `backend/src/tests/articles-search-query.contract.test.ts` 추가

# Step11 Release Pipeline v1 Plan

- [x] 스캔:
  - Capacitor(`ios/`, `android/`, `capacitor.config.ts`) 및 기존 Fastlane/Workflow 구조 확인
  - 루트 스크립트(`build:web`, `mobile:sync`)와 환경 분기(staging/prod) 확인
- [x] Ruby/Fastlane:
  - 루트 `Gemfile`에서 `fastlane` 버전 범위 고정(`~> 2.225`)
  - `fastlane/Appfile`에 `APP_IDENTIFIER` env override 경로 추가
- [x] CI workflow 정렬:
  - `mobile-staging.yml` preflight에 secret-less dry-run(`npm run build:web` + `npx cap sync android`) 추가
  - `mobile-production.yml` preflight에 동일 dry-run 추가
  - 업로드 job은 기존 secret readiness guard 정책 유지
- [x] 문서 정렬:
  - `docs/mobile-release.md`에 dry-run 성공선/트리거 정책 명시
  - `docs/mobile-secrets.md`에 `APP_IDENTIFIER`/`ANDROID_APPLICATION_ID` 별칭 반영
  - `docs/mobile-first-setup.md` 키 이름을 실제 workflow 변수(`IOS_APP_IDENTIFIER_*`, `ANDROID_PACKAGE_NAME_*`) 기준으로 정렬
  - `docs/env.md`에 mobile release CI 변수/시크릿 섹션 보강
- [x] 검증:
  - `bundle exec fastlane --version`
  - `bundle exec fastlane prepare_web target:staging npm_ci:false`
  - `npm run build:web`

# Step14 Media Quality Pipeline (Images First) Plan

- [x] Discovery:
  - 업로드 엔드포인트 확인: `backend/src/app/api/admin/assets/upload/route.ts`
  - 업로드 처리/메타 추출 확인: `backend/src/lib/admin-assets-upload.ts`, `backend/src/lib/imageMeta.ts`
  - variants 생성 서비스 확인: `backend/src/services/assets/variants.ts`, `backend/src/lib/image/variants.ts`
  - variants 관리 API 확인: `backend/src/app/api/admin/assets/[id]/variants/route.ts`, `backend/src/app/api/admin/assets/[id]/variants/generate/route.ts`
  - 스토리지/서빙 확인: `backend/src/lib/storage/local.ts`, `backend/src/lib/storage/s3.ts`, `backend/src/app/uploads/[...path]/route.ts`
  - Asset contract strict 영향 확인: `backend/src/contracts/content.ts` (`assetSchema` additive-safe, 기존 shape 유지)
  - 프론트 이미지 렌더 경로 확인: `src/components/SmartImage.tsx`, `src/lib/imageUrl.ts`, `src/components/StickyScenesBlock.tsx`
- [x] Backend P0:
  - 기본 variants 폭을 `720,1080,1440`으로 조정
  - 업로드 시 variants 자동 생성 기본값 활성화(`ASSET_VARIANTS_AUTOGEN_ON_UPLOAD=true`)
  - 환경/이미지 문서 기본 정책 동기화
- [x] Front P1:
  - `variant-path` 기반 해상도 선택 유틸 추가
  - `SmartImage`에서 `srcset` 자동 구성(variant-path 모드)
  - 변형 URL 실패 시 원본 URL fallback(투명 픽셀로 바로 붕괴되지 않도록 안전화)
- [x] Docs:
  - `docs/media-quality.md` 신규 작성 (정책/프론트 적용/운영 가이드)
- [x] Validation:
  - backend: `npm run lint`, `npm run build`, `npm run db:migrate`, `npm run db:seed`
  - frontend: `npm run build`
  - upload smoke: `/api/admin/assets/upload` 후 `/api/admin/assets/:id/variants` 확인
    - small asset: `w720` 생성
    - large asset: `w720,w1080,w1440` 생성
