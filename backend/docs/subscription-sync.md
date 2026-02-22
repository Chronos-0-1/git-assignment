# RevenueCat Subscription Sync Hardening

## Overview

This project uses a queue-based sync pipeline for RevenueCat entitlement consistency:

1. `POST /api/webhooks/revenuecat` verifies webhook authorization.
2. Webhook payload is stored idempotently in `WebhookEvent` (`provider + eventId` unique).
3. `app_user_id` is upserted into `SubscriptionSyncJob` (`provider + appUserId` unique).
4. `POST /api/ops/cron/revenuecat-sync` claims due jobs and calls RevenueCat `GET /subscribers/{app_user_id}`.
5. Sync updates entitlement state in DB (`UserEntitlement` and `SubscriptionEntitlement`).

This prevents entitlement drift when webhook retries, duplicates, or out-of-order delivery happen.

## Data Flow

- Webhook route: **save + queue + fast ack**
- Cron route: **fetch canonical subscriber data + reconcile DB**
- Admin endpoints:
  - `POST /api/admin/revenuecat/enqueue-sync`
  - `POST /api/admin/revenuecat/sync-now`

## appUserId Mapping Rule

- Recommended app user id format: `u_<userId>`.
- Sync processor extracts `userId` from `u_` prefix.
- If resolved user exists and is active, entitlement is updated.
- If user cannot be mapped, job is marked done/error safely without leaking sensitive data.

## Required Environment Variables (Backend)

- `REVENUECAT_WEBHOOK_AUTH`
- `REVENUECAT_SECRET_API_KEY`
- `REVENUECAT_ENTITLEMENT_ID`
- `CRON_SECRET`
- optional: `REVENUECAT_API_BASE`

## Local Test

1. Start backend: `npm run dev`
2. Send the same webhook event twice (same `event.id`).
3. Confirm `WebhookEvent` is not duplicated.
4. Confirm `SubscriptionSyncJob` is upserted for the `app_user_id`.
5. Trigger cron sync endpoint with `x-cron-secret`.
6. Verify job status transitions (`pending/error -> processing -> done/error`).
7. Verify entitlement rows are updated from subscriber response.

## Deployment / Cron

Use scheduled job (GitHub Actions schedule, Render cron, Cloud Scheduler, etc.) to call:

- `POST /api/ops/cron/revenuecat-sync`
- Header: `x-cron-secret: <CRON_SECRET>`

Recommended cadence: every 1-5 minutes.

## Security Notes

- Never log `Authorization`, API keys, webhook secrets, tokens, or raw cookies.
- Never expose `REVENUECAT_SECRET_API_KEY` to frontend/mobile.
- Keep webhook and cron secrets different.
