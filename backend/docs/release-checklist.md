# Backend Release Checklist

This checklist is for staging/production releases with Prisma migrations.

## A) Pre-release

- [ ] Confirm environment values are set (`backend/docs/env.md`)
- [ ] Confirm `APP_ENV`, `APP_GIT_SHA`, `APP_BUILD_TIME` are correct
- [ ] Confirm `CORS_ALLOWED_ORIGINS` matches target web domains
- [ ] Confirm `CRON_SECRET` and admin keys are rotated/valid
- [ ] Confirm storage values (`ASSET_STORAGE_DRIVER`, S3/R2 keys, public base URL)
- [ ] Confirm RevenueCat webhook values are present
- [ ] (Recommended) Run backup:
  - SQLite: `npm run db:backup`
  - Postgres: managed snapshot or `pg_dump`

## B) Deploy sequence

- [ ] `npm run db:validate`
- [ ] `npm run db:deploy`
- [ ] Deploy application artifact/container
- [ ] Verify startup logs show no migration/runtime errors

## C) Post-release smoke

- [ ] `bash scripts/release-smoke.sh` (or `npm run test:release`)
- [ ] `GET /api/health` -> 200
- [ ] `GET /api/ready` -> 200
- [ ] `GET /api/version` -> expected `gitSha/buildTime`
- [ ] `GET /api/admin/ops/summary` with admin auth -> 200
- [ ] `POST /api/webhooks/revenuecat` with invalid auth -> 401
- [ ] Confirm dev-only endpoints hidden in production (`/api/admin/dev/*` -> 404)

## D) Incident response quick actions

- [ ] Correlate issue via `x-request-id`
- [ ] Check failed webhooks (`/api/admin/ops/webhooks`)
- [ ] Retry single webhook (`/api/admin/ops/webhooks/:id/retry`)
- [ ] Run entitlement sync/override playbook if premium access incident
- [ ] Use account deletion runbook for deletion incident handling

## E) Human setup reminders (store + infra)

- [ ] HTTPS + domain DNS are healthy
- [ ] CORS allowlist includes only approved origins
- [ ] S3/R2 bucket and CDN public URL validated
- [ ] RevenueCat secret and webhook auth configured
- [ ] App Store Connect integration verified
- [ ] Play Console integration verified
- [ ] Alert channels/on-call receiver confirmed
