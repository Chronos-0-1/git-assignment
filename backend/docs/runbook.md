# Backend Operations Runbook

## 0) Scope and Assumptions

- Deployment target: Render (`render.yaml`)
- Runtime: Next.js backend at `backend/`
- DB mode:
  - local/test: SQLite (`prisma/schema.prisma`)
  - staging/prod: Postgres (`prisma/postgres/schema.prisma`)

## 1) Environment and Secrets

Reference: `docs/env.md`

Critical secrets:

- `DATABASE_URL`
- `ADMIN_API_KEY`
- `EDITOR_API_KEY`
- `CRON_SECRET`
- `STRIPE_WEBHOOK_SECRET`
- `R2_SECRET_ACCESS_KEY`

Rules:

- Never print secrets in logs.
- Rotate secrets on security incident.
- Keep staging/prod secrets isolated.

## 2) Deploy Procedure

### Staging

1. Merge/push to `develop`.
2. Render staging service deploys and runs pre-deploy migration automatically.
3. Smoke test:

```bash
curl -fsS https://arte-backend-staging.onrender.com/api/health
curl -fsS https://arte-backend-staging.onrender.com/api/version
curl -fsS "https://arte-backend-staging.onrender.com/api/articles?page=1&pageSize=2"
```

### Production

1. Promote validated commit to `main`.
2. Trigger manual deploy in Render production service.
3. Pre-deploy migration executes automatically:

```bash
npm run db:migrate:deploy
```

4. Smoke test:

```bash
curl -fsS https://arte-backend-production.onrender.com/api/health
curl -fsS https://arte-backend-production.onrender.com/api/version
curl -fsS "https://arte-backend-production.onrender.com/api/articles?page=1&pageSize=2"
```

## 3) Migration Failure / Rollback

If deploy migration fails:

1. Stop rollout (do not retry blindly).
2. Inspect migration error in Render deploy logs.
3. Validate DB state on staging clone first.
4. If app binary deployed but unhealthy, rollback app version in Render.
5. If migration partially changed schema/data, recover using DB backup/PITR then redeploy.

Prisma deploy command (prod):

```bash
cd backend
npm run db:migrate:deploy
```

## 4) Backup and Restore (Postgres)

Minimum operating policy:

- Automated daily backup enabled.
- PITR enabled.
- Monthly restore drill in staging.

### Restore Drill (Monthly)

1. Create fresh staging DB.
2. Restore latest backup/PITR snapshot.
3. Point staging service `DATABASE_URL` to restored DB.
4. Run smoke tests:

```bash
curl -fsS https://arte-backend-staging.onrender.com/api/health
curl -fsS "https://arte-backend-staging.onrender.com/api/articles?page=1&pageSize=2"
```

5. Record RTO/RPO and issues.

## 5) Scheduled Publish Cron

Endpoint:

- `POST /api/cron/publish-scheduled`

Auth:

- `Authorization: Bearer <CRON_SECRET>` or `X-Cron-Secret: <CRON_SECRET>`

Behavior:

- Publishes articles where `status=SCHEDULED` and `scheduledAt <= now`.
- Idempotent on repeated calls (already-published rows are skipped).

Manual run:

```bash
curl -X POST https://arte-backend-staging.onrender.com/api/cron/publish-scheduled \
  -H "Authorization: Bearer $CRON_SECRET"
```

Expected response:

```json
{ "data": { "now": "2026-02-14T00:00:00.000Z", "publishedCount": 0 } }
```

## 6) Webhook Operations

### Signature / Idempotency Check

```bash
BODY='{"id":"evt-test-001","type":"article.updated","data":{"secret":"hide-me"}}'
SIG=$(printf '%s' "$BODY" | openssl dgst -sha256 -hmac "$WEBHOOK_TEST_SECRET" -hex | sed 's/^.* //')

curl -X POST https://arte-backend-staging.onrender.com/api/webhooks/test \
  -H "Content-Type: application/json" \
  -H "X-Webhook-Signature: $SIG" \
  -H "X-Webhook-Event-Id: evt-test-001" \
  -d "$BODY"
```

### Retry Failed Event (Admin only)

```bash
curl -X POST https://arte-backend-staging.onrender.com/api/admin/webhooks/<webhookEventId>/retry \
  -H "Authorization: Bearer $ADMIN_API_KEY"
```

Error semantics:

- `401`: missing/invalid auth
- `403`: not admin
- `404`: unknown webhook event id

## 7) Incident Response (First 15 Minutes)

1. Assign incident commander.
2. Check `/api/health`, recent deploy logs, DB status.
3. Freeze admin write operations if data consistency is uncertain.
4. Roll back application if issue linked to latest release.
5. Replay failed webhooks after stabilization.

## 8) Observability Baseline

- API responses include `X-Request-Id`.
- Structured JSON request logs are emitted.
- Sensitive fields are masked.
- Rate limiting active for `/api/admin/*`, `/api/webhooks/*`, `/api/auth/*`.

## 9) Account Deletion Policy Note

Current backend has **no end-user account/signup/login feature**.

- Therefore in-app account deletion endpoint is currently not applicable.
- If account features are added later, account deletion initiation API and web deletion request page become P0 requirements before store release.
