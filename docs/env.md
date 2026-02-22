# Environment Guide (Frontend + Backend)

This document defines environment variables required to run web, backend, and mobile packaging safely across local/staging/production.

## 1) Frontend (Vite SPA)

### Required

- `VITE_API_BASE_URL`
  - API origin used by `src/lib/apiClient.ts`
  - Dev fallback exists: `http://localhost:3001`
  - **Production/mobile build must set this explicitly**
- `VITE_ENABLE_ADMIN_UI`
  - Store build에서 반드시 `0` 유지 (기본 OFF)
  - 운영자 전용 빌드에서만 `1` 사용

### Mobile Release v1 (Step28)

- 모바일 릴리즈 빌드 기본값:
  - `VITE_ENABLE_ADMIN_UI=0`
  - `VITE_API_BASE_URL`는 `staging`/`production` 환경별로 분리 주입
- 다음 값들은 **CI secret 전용**이며 프론트 번들 변수(`VITE_*`)로 주입하면 안 됩니다:
  - `SENTRY_AUTH_TOKEN`
  - `ASC_KEY_BASE64` / `APP_STORE_CONNECT_API_KEY_BASE64`
  - `PLAY_JSON_KEY_BASE64`
  - `ANDROID_KEYSTORE_BASE64`

### Mobile Release CI variables/secrets (staging/production)

- 공통
  - `VITE_API_BASE_URL`
- iOS identifiers/metadata
  - `IOS_APP_IDENTIFIER_STAGING`
  - `IOS_APP_IDENTIFIER_PRODUCTION`
  - `IOS_DISPLAY_NAME_STAGING`
  - `IOS_DISPLAY_NAME_PRODUCTION`
  - `IOS_APPICON_NAME_STAGING`
  - `IOS_APPICON_NAME_PRODUCTION`
- iOS signing/upload (CI secret only)
  - `MATCH_GIT_URL`
  - `MATCH_PASSWORD`
  - `APPLE_TEAM_ID`
  - `ASC_KEY_ID` (or `APP_STORE_CONNECT_API_KEY_ID`)
  - `ASC_ISSUER_ID` (or `APP_STORE_CONNECT_API_ISSUER_ID`)
  - `ASC_KEY_BASE64` (or `APP_STORE_CONNECT_API_KEY_BASE64`)
- Android identifiers/track
  - `ANDROID_PACKAGE_NAME_STAGING`
  - `ANDROID_PACKAGE_NAME_PRODUCTION`
  - `ANDROID_PLAY_TRACK_STAGING`
  - `ANDROID_PLAY_TRACK_PRODUCTION`
- Android signing/upload (CI secret only)
  - `ANDROID_KEYSTORE_BASE64`
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
  - `PLAY_JSON_KEY_BASE64`

### Vite mode loading (mobile-safe)

- `vite build --mode staging` loads `.env.staging` (or `.env.staging.local`)
- `vite build --mode production` loads `.env.production` (or `.env.production.local`)
- Repository templates:
  - `.env.staging.example`
  - `.env.production.example`
- Mobile packaging should always use mode-specific builds so that `VITE_API_BASE_URL` is embedded per environment.

### Optional

- `VITE_APP_ENV` (`development|staging|production`)
- `VITE_PUBLIC_WEB_ORIGIN` (레거시 키, 웹 origin)
- `VITE_PUBLIC_SHARE_ORIGIN` (공유/OG landing origin, 없으면 `VITE_PUBLIC_WEB_ORIGIN` fallback)
- `VITE_PUBLIC_APP_BASE_URL` (공유 링크 표준 base URL, 예: `https://app.arte.example`)
- `VITE_DEEPLINK_SCHEME` (커스텀 스킴, 기본 `arte`)
  - Deep link / share 구성:
    - canonical article: `${VITE_PUBLIC_WEB_ORIGIN}/articles/:slug`
    - canonical magazine: `${VITE_PUBLIC_WEB_ORIGIN}/magazines/:slug`
    - share article: `${VITE_PUBLIC_SHARE_ORIGIN}/share/articles/:slug`
    - share magazine: `${VITE_PUBLIC_SHARE_ORIGIN}/share/magazines/:slug`
- `VITE_ENABLE_DEBUG_TOOLS` (`1`이면 DEV/스테이징에서 Diagnostics 화면 노출, production에서는 강제 비노출)
- `VITE_ENABLE_ADMIN_UI` (`1`일 때만 `/admin` 라우트/관리자 번들 활성화, 기본 `0`)
- `VITE_ANALYTICS_ENABLED` (`1`이면 1st-party analytics 이벤트 전송 활성화, 기본값: dev=0/staging/prod=1)
- `VITE_IMAGE_RESIZE_MODE` (`variant-path|none|query`, 기본 `variant-path`)
- `VITE_IMAGE_VARIANT_WIDTHS` (기본 `720,1080,1440`)
- `VITE_IMAGE_WIDTH_PARAM` (리사이즈 width query key, 기본 `w`)
- `VITE_IMAGE_QUALITY_PARAM` (리사이즈 quality query key, 기본 `q`)
- `VITE_IMAGE_DEFAULT_QUALITY` (기본 화질, 기본 `75`)
- `VITE_ENABLE_DEV_IAP` (`1`이면 개발환경에서 Paywall에 DEV unlock 버튼 노출)
- `VITE_PREMIUM_ENTITLEMENT_KEY` (기본값 `premium`)
- `VITE_GATING_MODE` (`articleDetailAll|none`, 기본 `articleDetailAll`)
- `VITE_DEV_APPLE_STORE_PRODUCT_ID` (DEV bypass 테스트용 product id)
- `VITE_IAP_ENABLED` (`1`이면 Capacitor 앱에서 실제 IAP 버튼 표시)
- `VITE_RC_API_KEY_IOS` (RevenueCat iOS public SDK key)
- `VITE_RC_API_KEY_ANDROID` (RevenueCat Android public SDK key)
- `VITE_RC_IOS_API_KEY`, `VITE_RC_ANDROID_API_KEY` (legacy aliases, optional)
- `VITE_RC_ENTITLEMENT_ID` (RevenueCat entitlement id, 기본 `premium`)
- `VITE_RC_OFFERING_ID` (선택 offering id, 기본 `default`)
- `VITE_APPLE_OAUTH_CLIENT_ID` (native Apple Sign-In client id)
- `VITE_APPLE_OAUTH_REDIRECT_URI` (native Apple Sign-In redirect URI)
- `VITE_GOOGLE_OAUTH_WEB_CLIENT_ID` (native Google Sign-In web client id)
- `VITE_GOOGLE_OAUTH_IOS_CLIENT_ID` (optional iOS Google client id)
- `VITE_SUPPORT_EMAIL` (지원 이메일, 기본 `support@example.com`)
- `VITE_SUPPORT_SLA` (지원 응답 SLA 문구)
- `VITE_SUPPORT_URL` (선택: 외부 고객지원 페이지 URL, `VITE_SUPPORT_EXTERNAL_URL` 별칭)
- `VITE_PRIVACY_EXTERNAL_URL` (선택: 외부 공식 privacy 문서 URL)
- `VITE_TERMS_EXTERNAL_URL` (선택: 외부 공식 terms 문서 URL)
- `VITE_SUPPORT_EXTERNAL_URL` (선택: 외부 고객지원 페이지 URL)
- `VITE_SENTRY_DSN` (client runtime DSN; optional)
- `VITE_SENTRY_ENV` (`development|staging|production`, `VITE_SENTRY_ENVIRONMENT` alias)
- `VITE_SENTRY_ENVIRONMENT` (`development|staging|production`)
- `VITE_APP_VERSION` (release version segment, e.g. `1.2.3`)
- `VITE_GIT_SHA` (release sha segment, e.g. `abc1234`)
- `VITE_SENTRY_RELEASE` (release label, e.g. `1.2.3` or `staging-<sha>`)
- `VITE_SENTRY_ENABLED` (`1` to force enable; omitted = DSN presence based)
- `VITE_SENTRY_TRACES_SAMPLE_RATE` (`0.0~1.0`, 기본 `0.05`)
- `VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE` (`0.0~1.0`, 기본 `0`)
- `VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE` (`0.0~1.0`, 기본 `0`)

### Build-time only (do not expose to client code directly)

- `SENTRY_UPLOAD` (`1`이면 sourcemap 생성 + 업로드 시도)
- `SENTRY_AUTH_TOKEN` (CI secret only)
- `SENTRY_ORG`
- `SENTRY_PROJECT` (optional alias; if set this can map to web project slug)
- `SENTRY_PROJECT_WEB`
- `SENTRY_URL` (optional, default `https://sentry.io/`)
- `SENTRY_NATIVE_UPLOAD_STRICT_PRODUCTION` (optional, 기본 `true`)

### E2E (Playwright smoke)

- `E2E_BASE_URL` (default `http://127.0.0.1:4173`)
- `E2E_BACKEND_URL` (default `http://127.0.0.1:3001`)
- `E2E_ADMIN_API_KEY` (optional; 없으면 subscription/admin smoke 자동 skip)
- `E2E_ENTITLEMENT_ID` (optional; default `premium`)

### Example values

Local:

```env
VITE_API_BASE_URL="http://localhost:3001"
VITE_APP_ENV="development"
VITE_PUBLIC_WEB_ORIGIN="http://localhost:3000"
VITE_PUBLIC_SHARE_ORIGIN="http://localhost:3000"
VITE_ENABLE_DEBUG_TOOLS="1"
VITE_ENABLE_ADMIN_UI="0"
VITE_ANALYTICS_ENABLED="0"
VITE_IMAGE_RESIZE_MODE="variant-path"
VITE_IMAGE_VARIANT_WIDTHS="720,1080,1440"
VITE_IMAGE_WIDTH_PARAM="w"
VITE_IMAGE_QUALITY_PARAM="q"
VITE_IMAGE_DEFAULT_QUALITY="75"
VITE_ENABLE_DEV_IAP="1"
VITE_PREMIUM_ENTITLEMENT_KEY="premium"
VITE_GATING_MODE="articleDetailAll"
VITE_DEV_APPLE_STORE_PRODUCT_ID="com.yourcompany.arte.premium.monthly"
VITE_IAP_ENABLED="1"
VITE_RC_API_KEY_IOS="appl_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_API_KEY_ANDROID="goog_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_ENTITLEMENT_ID="premium"
VITE_RC_OFFERING_ID="default"
VITE_SUPPORT_EMAIL="support@example.com"
VITE_SUPPORT_SLA="영업일 기준 1~2일"
VITE_SENTRY_ENABLED="0"
VITE_SENTRY_ENV="development"
VITE_APP_VERSION="0.1.0"
VITE_GIT_SHA="dev"
VITE_SENTRY_TRACES_SAMPLE_RATE="0.05"
VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE="0"
VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE="0"
```

Staging:

```env
VITE_API_BASE_URL="https://arte-backend-staging.onrender.com"
VITE_APP_ENV="staging"
VITE_PUBLIC_WEB_ORIGIN="https://staging.app.arte.example"
VITE_PUBLIC_SHARE_ORIGIN="https://staging.app.arte.example"
VITE_PUBLIC_APP_BASE_URL="https://staging.app.arte.example"
VITE_DEEPLINK_SCHEME="arte"
VITE_ENABLE_DEBUG_TOOLS="1"
VITE_ENABLE_ADMIN_UI="0"
VITE_ANALYTICS_ENABLED="1"
VITE_IMAGE_RESIZE_MODE="variant-path"
VITE_IMAGE_VARIANT_WIDTHS="720,1080,1440"
VITE_IMAGE_WIDTH_PARAM="w"
VITE_IMAGE_QUALITY_PARAM="q"
VITE_IMAGE_DEFAULT_QUALITY="75"
VITE_ENABLE_DEV_IAP="0"
VITE_PREMIUM_ENTITLEMENT_KEY="premium"
VITE_GATING_MODE="articleDetailAll"
VITE_IAP_ENABLED="1"
VITE_RC_API_KEY_IOS="appl_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_API_KEY_ANDROID="goog_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_ENTITLEMENT_ID="premium"
VITE_RC_OFFERING_ID="default"
VITE_SUPPORT_EMAIL="support@staging.example.com"
VITE_SUPPORT_SLA="영업일 기준 1~2일"
VITE_SENTRY_ENVIRONMENT="staging"
VITE_SENTRY_ENV="staging"
VITE_APP_VERSION="0.1.0"
VITE_GIT_SHA="<sha>"
VITE_SENTRY_RELEASE="0.1.0-<sha>"
VITE_SENTRY_TRACES_SAMPLE_RATE="0.05"
VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE="0"
VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE="0"
```

Production:

```env
VITE_API_BASE_URL="https://arte-backend-production.onrender.com"
VITE_APP_ENV="production"
VITE_PUBLIC_WEB_ORIGIN="https://app.arte.example"
VITE_PUBLIC_SHARE_ORIGIN="https://app.arte.example"
VITE_PUBLIC_APP_BASE_URL="https://app.arte.example"
VITE_DEEPLINK_SCHEME="arte"
VITE_ENABLE_DEBUG_TOOLS="0"
VITE_ENABLE_ADMIN_UI="0"
VITE_ANALYTICS_ENABLED="1"
VITE_IMAGE_RESIZE_MODE="variant-path"
VITE_IMAGE_VARIANT_WIDTHS="720,1080,1440"
VITE_IMAGE_WIDTH_PARAM="w"
VITE_IMAGE_QUALITY_PARAM="q"
VITE_IMAGE_DEFAULT_QUALITY="75"
VITE_ENABLE_DEV_IAP="0"
VITE_PREMIUM_ENTITLEMENT_KEY="premium"
VITE_GATING_MODE="articleDetailAll"
VITE_IAP_ENABLED="1"
VITE_RC_API_KEY_IOS="appl_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_API_KEY_ANDROID="goog_XXXXXXXXXXXXXXXXXXXX"
VITE_RC_ENTITLEMENT_ID="premium"
VITE_RC_OFFERING_ID="default"
VITE_SUPPORT_EMAIL="support@example.com"
VITE_SUPPORT_SLA="영업일 기준 1~2일"
VITE_PRIVACY_EXTERNAL_URL="https://example.com/privacy"
VITE_TERMS_EXTERNAL_URL="https://example.com/terms"
VITE_SUPPORT_EXTERNAL_URL="https://example.com/support"
VITE_SENTRY_ENVIRONMENT="production"
VITE_SENTRY_ENV="production"
VITE_APP_VERSION="1.2.3"
VITE_GIT_SHA="<sha>"
VITE_SENTRY_RELEASE="1.2.3-<sha>"
VITE_SENTRY_TRACES_SAMPLE_RATE="0.05"
VITE_SENTRY_REPLAYS_SESSION_SAMPLE_RATE="0"
VITE_SENTRY_REPLAYS_ON_ERROR_SAMPLE_RATE="0"
```

### Mobile local secret file

- Use `.env.mobile.local` for local mobile release prep only.
- Start from template:

```bash
cp .env.mobile.example .env.mobile.local
```

- `.env.mobile.local` is local-only and must never be committed.
- CI release jobs must use GitHub Environments (`staging`, `production`) instead of local env files.

### CI release injection (Sentry)

- Staging dispatch release:
  - `VITE_APP_VERSION=<app-version>`
  - `VITE_GIT_SHA=<sha>`
  - `VITE_SENTRY_RELEASE=<app-version>-<sha>`
- Production tag release (`v1.2.3`):
  - `VITE_APP_VERSION=1.2.3` (from tag)
  - `VITE_GIT_SHA=<sha>`
  - `VITE_SENTRY_RELEASE=1.2.3-<sha>`
- 모든 release workflow:
  - `SENTRY_UPLOAD=1`

If `SENTRY_UPLOAD=1` and any of `SENTRY_AUTH_TOKEN`/`SENTRY_ORG`/`SENTRY_PROJECT_WEB` is missing, CI fails fast with key names only.

`OTEL_EXPORTER_OTLP_HEADERS`는 backend runtime 전용 민감값이며, Vite `VITE_*` 변수로 주입하면 안 됩니다.

## 2) Backend (Next API)

Detailed backend variables: `backend/docs/env.md`

### Core required

- `APP_ENV`
- `APP_VERSION`
- `APP_GIT_SHA`
- `APP_BUILD_TIME`
- `APP_BASE_URL`
- `PUBLIC_WEB_ORIGIN` (share canonical용 웹 origin)
- `PUBLIC_SHARE_ORIGIN` (`/share/*` OG landing origin)
- `PUBLIC_DEFAULT_OG_IMAGE_URL` (share 기본 OG 이미지 절대 URL)
- `DATABASE_URL`
- `ADMIN_API_KEY`
- `CRON_SECRET`
- `PREVIEW_TOKEN_SALT`
- `ACCOUNT_DELETE_GRACE_HOURS`
- `ACCOUNT_DELETE_BATCH_SIZE`
- `ALLOWED_ORIGINS` (preferred CORS allowlist key)
- `CORS_ALLOWED_ORIGINS`
- `REVENUECAT_WEBHOOK_AUTH`
- `REVENUECAT_WEBHOOK_SECRET` (optional alias; `REVENUECAT_WEBHOOK_AUTH` 우선)
- `REVENUECAT_ENTITLEMENT_ID`
- `REVENUECAT_SECRET_API_KEY`

### Backup / DR (staging, production)

- `BACKUP_S3_BUCKET`
- `BACKUP_S3_PREFIX`
- `BACKUP_S3_REGION`
- `BACKUP_S3_ENDPOINT` (optional for R2/B2/S3-compatible)
- `AWS_ACCESS_KEY_ID` (or OIDC role credentials)
- `AWS_SECRET_ACCESS_KEY` (or OIDC role credentials)
- `AWS_SESSION_TOKEN` (optional, temporary credentials)

### Ops Kill-switch Overrides (Backend, optional)

- `KILL_PUSH_SEND` (`1`이면 `/api/ops/cron/push-send` 발송 스킵)
- `KILL_PURCHASE` (`1`이면 결제/구독 검증 API 일시 중단)
- `KILL_SIGNUP` (`1`이면 회원가입 일시 중단)
- `KILL_ANALYTICS` (`1`이면 `/api/telemetry/event` 저장 스킵)
- `KILL_BILLING_REFRESH` (`1`이면 entitlement refresh API 일시 중단)
- `KILL_BILLING_RECONCILE` (`1`이면 billing reconcile cron 스킵)
- `KILL_PERSONALIZATION` (`1`이면 개인화 추천/읽기 telemetry 저장 스킵)
- `KILL_ACCOUNT_DELETION` (`1`이면 계정 삭제 요청 저장/처리 중단)
- `MAINTENANCE_MODE` (`1`이면 앱 점검 배너 노출용 플래그)
- `MAINTENANCE_MESSAGE` (점검 안내 문구)
- `ANALYTICS_RETENTION_DAYS` (`/api/internal/cron/analytics-retention` 보관일수, 기본 30)

운영 기본값은 DB `AppConfig`(admin ops config)이며, 같은 키가 env에 있으면 env가 우선합니다.

### Backend auth hardening options

- `AUTH_TOKEN_PEPPER` (recommended)
- `PASSWORD_PEPPER` (optional, keep stable once set)
- `AUTH_ACCESS_TTL_MINUTES` (default 15)
- `AUTH_REFRESH_TTL_DAYS` (default 30)
- `AUTH_ADMIN_SESSION_TTL_MINUTES` (default 60, admin exchange session)
- `PASSWORD_RESET_TTL_MINUTES` (default 30)
- `EMAIL_VERIFY_TTL_MINUTES` (default 30)
- `PREVIEW_TOKEN_TTL_HOURS` (default 72)
- `APPLE_AUDIENCES` (Apple idToken audience allowlist, comma-separated)
- `GOOGLE_CLIENT_IDS` (Google idToken audience allowlist, comma-separated)
- `MAIL_ENABLED` (`1` to enable SMTP mail sending for password reset/email verification)
- `SMTP_URL` (e.g. `smtp://localhost:1025` for Mailpit)
- `MAIL_FROM` (password reset sender)
- `RATE_LIMIT_PASSWORD_FORGOT_EMAIL_PER_1H`
- `RATE_LIMIT_PASSWORD_FORGOT_IP_PER_10M`
- `RATE_LIMIT_EMAIL_VERIFY_USER_PER_1H`
- `RATE_LIMIT_EMAIL_VERIFY_IP_PER_10M`
- `RATE_LIMIT_EVENTS_PER_MINUTE`
- `RATE_LIMIT_ANALYTICS_EVENT_PER_10M`
- `RATE_LIMIT_ANALYTICS_EVENT_WINDOW_SEC`
- `RATE_LIMIT_ENABLED`
- `RATE_LIMIT_SALT`
- `EXPERIMENT_SALT` (A/B variant deterministic bucketing salt)
- `PERSONALIZATION_SALT` (익명 `X-Client-Id` 해시 salt)
- `ANALYTICS_SALT` (`/api/telemetry/event` subject hash salt)
- `RATE_LIMIT_TELEMETRY_READING_PER_10M`
- `RATE_LIMIT_TELEMETRY_READING_PROGRESS_PER_10M`
- `RATE_LIMIT_TELEMETRY_READING_WINDOW_SEC`
- `RATE_LIMIT_RECOMMENDATIONS_PER_MINUTE`
- `RATE_LIMIT_RECOMMENDATIONS_WINDOW_SEC`
- `RATE_LIMIT_READING_CLEAR_PER_DAY`
- `RATE_LIMIT_READING_CLEAR_WINDOW_SEC`
- `RATE_LIMIT_ACCOUNT_DELETE_REQUEST_PER_DAY`
- `RATE_LIMIT_OPS_MAX`
- `RATE_LIMIT_OPS_WINDOW_SEC`
- `ALERTS_ENABLED`
- `ALERTS_MIN_INTERVAL_MINUTES`
- `ALERTS_WINDOW_MINUTES`
- `ALERTS_WEBHOOK_UNAUTH_THRESHOLD`
- `ALERTS_SYNCJOB_ERROR_THRESHOLD`
- `ALERTS_PROCESSING_STUCK_MINUTES`
- `SLACK_WEBHOOK_URL`
- `PUSH_SEND_BATCH_SIZE` (cron 1회 처리 디바이스 수, 기본 250)
- `PUSH_SEND_CONCURRENCY` (병렬 발송 수, 기본 20)
- `PUSH_SENDING_STALE_SECONDS` (`sending` 상태 stale reclaim 기준)
- `PUSH_PREMIUM_ENTITLEMENT_ID` (`premium` audience 필터 기준 entitlement key)
- `RATE_LIMIT_PUSH_REGISTER_PER_MINUTE`
- `RATE_LIMIT_PUSH_UNREGISTER_PER_MINUTE`
- `REVENUECAT_APP_USER_ID_PREFIX` (기본 `u_`)
- `BILLING_REFRESH_MIN_INTERVAL_SEC`
- `BILLING_REFRESH_RATE_LIMIT_PER_HOUR`
- `BILLING_STALE_AFTER_SEC`
- `BILLING_RECONCILE_BATCH_SIZE`
- `BILLING_RECONCILE_STALE_HOURS`
- `BILLING_RECONCILE_GRACE_MIN`
- `REVENUECAT_MOCK`
- `REVENUECAT_MOCK_ACTIVE`
- `REVENUECAT_MOCK_EXPIRES_AT`
- `REVENUECAT_MOCK_PRODUCT_ID`
- `REVENUECAT_MOCK_STORE`
- `SENTRY_DSN`
- `SENTRY_ENV` (`SENTRY_ENVIRONMENT` alias)
- `SENTRY_ENVIRONMENT`
- `SENTRY_RELEASE`
- `SENTRY_TRACES_SAMPLE_RATE`
- `OTEL_ENABLED`
- `OTEL_SERVICE_NAME`
- `OTEL_ENVIRONMENT`
- `OTEL_EXPORTER_OTLP_ENDPOINT`
- `OTEL_EXPORTER_OTLP_HEADERS` (sensitive, backend only)
- `OTEL_SAMPLE_RATIO`
- `OTEL_EXPORTER_CONSOLE`
- `OTEL_LOG_LEVEL`
- `FCM_SERVICE_ACCOUNT_BASE64` (Firebase service account JSON base64)
- `APNS_KEY_ID`
- `APNS_TEAM_ID`
- `APNS_AUTH_KEY_BASE64` (APNs Auth Key `.p8` base64)
- `APNS_TOPIC` (보통 iOS bundle id)
- `APNS_PRODUCTION` (`1`=production APNs, `0`=sandbox)

### Example values

Local (`backend/.env`):

```env
APP_ENV="development"
APP_BASE_URL="http://127.0.0.1:3001"
PUBLIC_WEB_ORIGIN="http://127.0.0.1:3001"
PUBLIC_SHARE_ORIGIN="http://127.0.0.1:3001"
PUBLIC_DEFAULT_OG_IMAGE_URL="http://127.0.0.1:3001/og-default.jpg"
PREVIEW_TOKEN_TTL_HOURS="72"
DATABASE_URL="file:./dev.db"
ALLOWED_ORIGINS="http://127.0.0.1:3000,http://localhost:3000,capacitor://localhost,ionic://localhost"
CORS_ALLOWED_ORIGINS="http://127.0.0.1:3000,http://localhost:3000,capacitor://localhost,ionic://localhost"
```

Staging (`backend/.env.staging.example`):

```env
APP_ENV="staging"
APP_BASE_URL="https://arte-backend-staging.onrender.com"
PUBLIC_WEB_ORIGIN="https://staging.app.arte.example"
PUBLIC_SHARE_ORIGIN="https://staging.app.arte.example"
PUBLIC_DEFAULT_OG_IMAGE_URL="https://staging.app.arte.example/og-default.jpg"
PREVIEW_TOKEN_TTL_HOURS="72"
DATABASE_URL="postgresql://.../arte_staging?schema=public"
CORS_ALLOWED_ORIGINS="https://staging-app.example.com,capacitor://localhost,ionic://localhost"
ALLOWED_ORIGINS="https://staging-app.example.com,capacitor://localhost,ionic://localhost"
```

Production (`backend/.env.production.example`):

```env
APP_ENV="production"
APP_BASE_URL="https://arte-backend-production.onrender.com"
PUBLIC_WEB_ORIGIN="https://app.arte.example"
PUBLIC_SHARE_ORIGIN="https://app.arte.example"
PUBLIC_DEFAULT_OG_IMAGE_URL="https://app.arte.example/og-default.jpg"
PREVIEW_TOKEN_TTL_HOURS="72"
DATABASE_URL="postgresql://.../arte_prod?schema=public"
ALLOWED_ORIGINS="https://app.example.com,capacitor://localhost,ionic://localhost"
CORS_ALLOWED_ORIGINS="https://app.example.com,capacitor://localhost,ionic://localhost"
```

## 3) CORS Strategy for Mobile Packaging

### Recommended (more secure)

1. Web: serve SPA and API under same site boundary (reverse proxy) to minimize CORS exposure.
2. Mobile: use native HTTP bridge (Capacitor native HTTP path) where possible; this avoids webview CORS limitations.
3. Backend: keep strict allowlist (`ALLOWED_ORIGINS` 권장, `CORS_ALLOWED_ORIGINS` 호환), never `*` in staging/prod.

### Compatibility mode (webview fetch)

If app uses webview `fetch` directly, include:

- `capacitor://localhost`
- `ionic://localhost`

in `ALLOWED_ORIGINS` (or `CORS_ALLOWED_ORIGINS` for compatibility).

## 4) Build/Run Commands

Frontend local:

```bash
npm run dev:frontend
```

Backend local:

```bash
npm run dev:backend
```

Production build check (frontend):

```bash
VITE_API_BASE_URL="https://arte-backend-production.onrender.com" npm run build
```

## 5) Mobile Store Ops (CI Names Only)

Android metadata/promote/rollout:

- `ANDROID_VERSION_CODE`
- `ANDROID_PLAY_TRACK_STAGING`
- `ANDROID_PLAY_TRACK_PRODUCTION`
- `ANDROID_PROMOTE_FROM_TRACK`
- `ANDROID_PROMOTE_TO_TRACK`
- `ANDROID_ROLLOUT`
- `ANDROID_RELEASE_STATUS`

Store metadata validation:

- `STORE_METADATA_REQUIRED` (`1`이면 placeholder 검증 강제)
- `SCREENSHOTS_REQUIRED` (`1`이면 screenshot scaffold 검증 강제)

iOS phased release:

- `IOS_PHASED_RELEASE_AUTOMATION` (`true`/`false`)

Post-release smoke:

- `PUBLIC_APP_BASE_URL`
- `API_BASE_URL`
