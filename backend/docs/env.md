# Backend Environment Variables

This file is the backend runtime reference. Use `/Users/ijunseo/Downloads/Arte Codex/docs/env.md` for full frontend+mobile context.

Rules:
- Only put key names in docs and examples.
- Never commit real secrets.
- Use separate values for `staging` and `production`.

## Required for Staging/Production

`✅` means required in both staging and production.

### Runtime / Build

- ✅ `APP_ENV` (`staging` or `production`)
- ✅ `APP_VERSION` (release version, e.g. `1.2.3`)
- ✅ `APP_BASE_URL`
- ✅ `APP_GIT_SHA`
- ✅ `APP_BUILD_TIME`
- ✅ `PUBLIC_WEB_BASE_URL` (store-submitted legal URL base)
- ✅ `SUPPORT_EMAIL`
- ✅ `COMPANY_LEGAL_NAME`
- `COMPANY_ADDRESS`
- `PRIVACY_CONTACT_EMAIL`

### Database

- ✅ `DATABASE_URL`
- `SQLITE_BACKUP_DIR` (local SQLite backup output directory, default `backups`)
- ✅ `BACKUP_S3_BUCKET` (daily backup upload target bucket)
- ✅ `BACKUP_S3_PREFIX` (object key prefix, e.g. `arte/backups`)
- `BACKUP_S3_REGION` (optional override, default `auto`)
- `BACKUP_S3_ENDPOINT` (required for R2/B2/S3-compatible custom endpoint)
- `BACKUP_ENV` (optional backup namespace override, defaults to `APP_ENV`)
- ✅ `AWS_ACCESS_KEY_ID` (or OIDC-issued credentials)
- ✅ `AWS_SECRET_ACCESS_KEY` (or OIDC-issued credentials)
- `AWS_SESSION_TOKEN` (optional temporary credentials)

### Auth / Session / Email

- ✅ `ADMIN_API_KEY`
- `EDITOR_API_KEY`
- ✅ `AUTH_TOKEN_PEPPER`
- ✅ `PII_HASH_PEPPER`
- `PASSWORD_PEPPER` (optional hardening for password hashing; keep stable once enabled)
- ✅ `AUTH_ACCESS_TTL_MINUTES` (access token lifetime)
- ✅ `AUTH_REFRESH_TTL_DAYS` (refresh token lifetime)
- `AUTH_ADMIN_SESSION_TTL_MINUTES` (admin exchange session token TTL, default 60)
- `PASSWORD_RESET_TTL_MINUTES` (password reset token lifetime, default 30)
- `EMAIL_VERIFY_TTL_MINUTES` (email verification token lifetime, default 30)
- ✅ `APPLE_AUDIENCES` (comma-separated Apple Sign-In audiences)
- ✅ `GOOGLE_CLIENT_IDS` (comma-separated Google Sign-In audiences)
- ✅ `AUTH_SESSION_TTL_DAYS`
- ✅ `AUTH_MAGICLINK_TTL_MINUTES`
- ✅ `AUTH_PUBLIC_ORIGIN`
- `AUTH_MAGICLINK_PATH`
- `AUTH_RATE_LIMIT_EMAIL_PER_15M`
- `AUTH_RATE_LIMIT_IP_PER_10M`
- ✅ `RESEND_API_KEY`
- ✅ `EMAIL_FROM`
- `MAIL_ENABLED` (`1` to enable SMTP mailer for password reset/email verification)
- `SMTP_URL` (e.g. `smtp://localhost:1025` for Mailpit)
- `MAIL_FROM` (sender for SMTP mailer)

### Account deletion

- `ACCOUNT_DELETION_CONFIRM_TTL_MINUTES`
- `ACCOUNT_DELETION_CONFIRM_PATH`
- `ACCOUNT_DELETE_GRACE_HOURS` (`/api/me/account-deletion/request` 후 실제 삭제까지 대기 시간)
- `ACCOUNT_DELETE_BATCH_SIZE` (`/api/internal/cron/account-deletions` batch 크기)

### CORS / Security

- `ALLOWED_ORIGINS` (preferred CORS allowlist key; takes precedence over `CORS_ALLOWED_ORIGINS`)
- ✅ `CORS_ALLOWED_ORIGINS`
- `CORS_ALLOW_CAPACITOR_ORIGINS`
- `CORS_ALLOW_LOCALHOST`
- `CORS_ALLOWED_HEADERS`
- `CORS_ALLOWED_METHODS`
- `ADMIN_IP_ALLOWLIST` (optional hardening)

### Webhooks / IAP / Entitlements

- ✅ `REVENUECAT_WEBHOOK_AUTH` (header format: `Authorization: Bearer <REVENUECAT_WEBHOOK_AUTH>`)
- `REVENUECAT_WEBHOOK_SECRET` (optional alias; `REVENUECAT_WEBHOOK_AUTH` 우선)
- ✅ `REVENUECAT_ENTITLEMENT_ID`
- ✅ `REVENUECAT_SECRET_API_KEY`
- `REVENUECAT_API_BASE`
- `REVENUECAT_APP_USER_ID_PREFIX` (default `u_`)
- `BILLING_REFRESH_MIN_INTERVAL_SEC` (default `30`)
- `BILLING_REFRESH_RATE_LIMIT_PER_HOUR` (default `20`)
- `BILLING_STALE_AFTER_SEC` (default `900`)
- `BILLING_RECONCILE_BATCH_SIZE` (default `50`)
- `BILLING_RECONCILE_STALE_HOURS` (default `24`)
- `BILLING_RECONCILE_GRACE_MIN` (default `0`)
- `REVENUECAT_MOCK` (`1`이면 RevenueCat API 대신 mock fixture 사용)
- `REVENUECAT_MOCK_ACTIVE`
- `REVENUECAT_MOCK_EXPIRES_AT`
- `REVENUECAT_MOCK_PRODUCT_ID`
- `REVENUECAT_MOCK_STORE`
- ✅ `CRON_SECRET` (required for `POST /api/ops/cron/revenuecat-sync` via `x-cron-secret`)
- ✅ `PREVIEW_TOKEN_SALT`
- `PREVIEW_TOKEN_TTL_HOURS` (default 72)
- `PREMIUM_TAG_SLUG`
- `PAYWALL_HTTP_STATUS`
- `PAYWALL_ERROR_CODE`
- `ENTITLEMENT_OVERRIDE_ENABLED`

### Storage

- ✅ `ASSET_STORAGE_DRIVER` (`local` or `s3`)
- ✅ `ASSET_PUBLIC_BASE_URL`
- `ASSET_LOCAL_DIR`
- `ASSET_MAX_BYTES`
- `ASSET_ALLOWED_MIME`
- `ASSET_VARIANTS_ENABLED`
- `ASSET_VARIANTS_FORMATS`
- `ASSET_VARIANTS_WIDTHS` (recommended: `720,1080,1440`)
- `ASSET_VARIANTS_QUALITY`
- `ASSET_VARIANTS_AUTOGEN_ON_UPLOAD` (recommended: `true`)
- `ASSET_VARIANTS_MAX_SOURCE_BYTES`

### S3 / R2 (required when `ASSET_STORAGE_DRIVER=s3`)

- ✅ `S3_ENDPOINT`
- ✅ `S3_REGION`
- ✅ `S3_BUCKET`
- ✅ `S3_ACCESS_KEY_ID`
- ✅ `S3_SECRET_ACCESS_KEY`
- ✅ `S3_PUBLIC_BASE_URL`

### Observability

- `SENTRY_ENABLED`
- `SENTRY_DSN`
- `SENTRY_ENV` (`SENTRY_ENVIRONMENT` alias supported)
- `SENTRY_ENVIRONMENT`
- `SENTRY_RELEASE`
- `SENTRY_TRACES_SAMPLE_RATE`
- `OTEL_ENABLED`
- `OTEL_SERVICE_NAME`
- `OTEL_ENVIRONMENT`
- `OTEL_EXPORTER_OTLP_ENDPOINT`
- `OTEL_EXPORTER_OTLP_HEADERS` (sensitive, do not print/log)
- `OTEL_SAMPLE_RATIO`
- `OTEL_EXPORTER_CONSOLE`
- `OTEL_LOG_LEVEL`

### Cron / Cleanup / Ops

- ✅ `CRON_SECRET`
- `CRON_ENABLED`
- `CRON_JOB_TIMEOUT_SECONDS`
- `CRON_RATELIMIT_RETENTION_DAYS`
- `CRON_AUDITLOG_RETENTION_DAYS`
- `CRON_WEBHOOK_RETENTION_DAYS`
- `CRON_RECONCILE_ENABLED`
- `CRON_RECONCILE_LIMIT_USERS`
- `CRON_RECONCILE_MAX_EXTERNAL_CALLS`
- `ALERTS_ENABLED` (`1` to enable Slack alerts cron)
- `ALERTS_MIN_INTERVAL_MINUTES` (dedupe window per alert key)
- `ALERTS_WINDOW_MINUTES` (metrics lookback window)
- `ALERTS_WEBHOOK_UNAUTH_THRESHOLD`
- `ALERTS_SYNCJOB_ERROR_THRESHOLD`
- `ALERTS_PROCESSING_STUCK_MINUTES`
- `SLACK_WEBHOOK_URL`
- `KILL_PUSH_SEND` (`1`이면 push cron 발송 스킵)
- `KILL_PURCHASE` (`1`이면 결제/구독 검증 API 중단)
- `KILL_SIGNUP` (`1`이면 회원가입 중단)
- `KILL_ANALYTICS` (`1`이면 analytics 이벤트 저장 중단)
- `KILL_BILLING_REFRESH` (`1`이면 entitlement refresh API 중단)
- `KILL_BILLING_RECONCILE` (`1`이면 billing reconcile cron 스킵)
- `KILL_PERSONALIZATION` (`1`이면 개인화 추천/읽기 telemetry 저장 중단)
- `KILL_ACCOUNT_DELETION` (`1`이면 계정 삭제 요청/크론 처리 중단)
- `MAINTENANCE_MODE`
- `MAINTENANCE_MESSAGE`
- `ANALYTICS_RETENTION_DAYS` (`/api/internal/cron/analytics-retention` 보관일수, 기본 30)
- `PUSH_SEND_BATCH_SIZE`
- `PUSH_SEND_CONCURRENCY`
- `PUSH_SENDING_STALE_SECONDS`
- `PUSH_PREMIUM_ENTITLEMENT_ID`
- `RECONCILE_MAX_USERS_PER_RUN`
- `RECONCILE_STALE_MINUTES`

### Push providers (Android FCM / iOS APNs)

- `FCM_SERVICE_ACCOUNT_BASE64`
- `APNS_KEY_ID`
- `APNS_TEAM_ID`
- `APNS_AUTH_KEY_BASE64`
- `APNS_TOPIC`
- `APNS_PRODUCTION`

### Rate limits

- `RATE_LIMIT_AUTH_EMAIL_PER_15M`
- `RATE_LIMIT_AUTH_IP_PER_10M`
- `RATE_LIMIT_LOGIN_IP_PER_10M`
- `RATE_LIMIT_LOGIN_EMAIL_PER_10M`
- `RATE_LIMIT_LOGIN_FAILED_EMAIL_PER_15M`
- `RATE_LIMIT_LOGIN_FAILED_IP_PER_15M`
- `RATE_LIMIT_SIGNUP_IP_PER_1H`
- `RATE_LIMIT_VERIFY_IP_PER_5M`
- `RATE_LIMIT_VERIFY_TOKEN_PER_5M`
- `RATE_LIMIT_PUBLIC_DELETE_EMAIL_PER_1H`
- `RATE_LIMIT_PUBLIC_DELETE_IP_PER_10M`
- `RATE_LIMIT_PUBLIC_DELETE_CONFIRM_IP_PER_10M`
- `RATE_LIMIT_ACCOUNT_DELETE_REQUEST_PER_DAY`
- `RATE_LIMIT_PASSWORD_FORGOT_EMAIL_PER_1H`
- `RATE_LIMIT_PASSWORD_FORGOT_IP_PER_10M`
- `RATE_LIMIT_EMAIL_VERIFY_USER_PER_1H`
- `RATE_LIMIT_EMAIL_VERIFY_IP_PER_10M`
- `RATE_LIMIT_PUSH_REGISTER_PER_MINUTE`
- `RATE_LIMIT_PUSH_UNREGISTER_PER_MINUTE`
- `RATE_LIMIT_EVENTS_PER_MINUTE`
- `RATE_LIMIT_ANALYTICS_EVENT_PER_10M`
- `RATE_LIMIT_ANALYTICS_EVENT_WINDOW_SEC`
- `RATE_LIMIT_ENABLED`
- `RATE_LIMIT_SALT`
- `EXPERIMENT_SALT` (deterministic experiment bucketing salt)
- `PERSONALIZATION_SALT` (익명 `X-Client-Id` 해시 salt, 원문 저장 금지)
- `SUPPORT_SALT` (`/api/support/tickets` subject 해시 salt)
- `ANALYTICS_SALT` (`/api/telemetry/event` subject 해시 salt)
- `RATE_LIMIT_ADMIN_MAX`
- `RATE_LIMIT_ADMIN_WINDOW_SEC`
- `RATE_LIMIT_OPS_MAX`
- `RATE_LIMIT_OPS_WINDOW_SEC`
- `RATE_LIMIT_WEBHOOK_MAX`
- `RATE_LIMIT_WEBHOOK_WINDOW_SEC`
- `RATE_LIMIT_TELEMETRY_READING_PER_10M`
- `RATE_LIMIT_TELEMETRY_READING_PROGRESS_PER_10M`
- `RATE_LIMIT_TELEMETRY_READING_WINDOW_SEC`
- `RATE_LIMIT_RECOMMENDATIONS_PER_MINUTE`
- `RATE_LIMIT_RECOMMENDATIONS_WINDOW_SEC`
- `RATE_LIMIT_READING_CLEAR_PER_DAY`
- `RATE_LIMIT_READING_CLEAR_WINDOW_SEC`
- `RATE_LIMIT_SUPPORT_TICKET_PER_HOUR`
- `RATE_LIMIT_SUPPORT_TICKET_PER_DAY`

## Migration Policy

- Local development: `npm run db:migrate` (`prisma migrate dev`)
- Staging/production deploy: `npm run db:deploy` (`prisma migrate deploy`)
- Validation before deploy: `npm run db:validate`

Never run `prisma migrate dev` directly in production.

## Minimal Deployment Sequence

1. Set/update environment values.
2. `npm run db:validate`
3. `npm run db:deploy`
4. Deploy backend app.
5. Run smoke checks (`/api/health`, `/api/ready`, `/api/version`).
