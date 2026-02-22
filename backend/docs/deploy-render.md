# Deploy Guide (Render: Staging / Production)

Deployment target is fixed to **Render** (see ADR 0001).

## 1) Services and Base URLs

- Staging API: `https://arte-backend-staging.onrender.com`
- Production API: `https://arte-backend-production.onrender.com`

Blueprint file:

- `/Users/ijunseo/Downloads/Arte Codex/render.yaml`

It defines:

- 2 web services (`arte-backend-staging`, `arte-backend-production`)
- 2 cron jobs for scheduled publish

## 2) Required Secrets per Environment

- `DATABASE_URL` (managed Postgres)
- `ADMIN_API_KEY`
- `EDITOR_API_KEY`
- `CRON_SECRET`
- `R2_ENDPOINT`
- `R2_BUCKET`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`
- `ASSET_PUBLIC_BASE_URL`
- `STRIPE_WEBHOOK_SECRET`
- `WEBHOOK_TEST_SECRET`

Non-secret env examples are in:

- `.env.staging.example`
- `.env.production.example`

## 3) Deploy Steps

### One-time setup

1. Create Render Blueprint from `render.yaml`.
2. Bind staging service to `develop` branch.
3. Bind production service to `main` branch.
4. Set all required secrets in Render dashboard.

### Staging deploy

- Push to `develop` (auto deploy enabled), or trigger manual deploy in dashboard.

### Production deploy

- Manual deploy from `main` in Render dashboard (auto deploy disabled by design).

## 4) CI-triggered Deploy (optional)

If you use deploy hooks:

- `RENDER_STAGING_DEPLOY_HOOK_URL`
- `RENDER_PRODUCTION_DEPLOY_HOOK_URL`

Example command:

```bash
curl -fsS -X POST "$RENDER_STAGING_DEPLOY_HOOK_URL"
```

## 5) Migration Path (Production-safe)

Render pre-deploy command runs:

```bash
npm run db:migrate:deploy
```

This uses Postgres schema:

```bash
prisma migrate deploy --schema prisma/postgres/schema.prisma
```

Build command runs:

```bash
npm run db:generate:postgres && npm run build
```

## 6) Post-Deploy Smoke Test

```bash
# staging
curl -fsS https://arte-backend-staging.onrender.com/api/health
curl -fsS https://arte-backend-staging.onrender.com/api/version
curl -fsS "https://arte-backend-staging.onrender.com/api/articles?page=1&pageSize=2"

# production
curl -fsS https://arte-backend-production.onrender.com/api/health
curl -fsS https://arte-backend-production.onrender.com/api/version
curl -fsS "https://arte-backend-production.onrender.com/api/articles?page=1&pageSize=2"
```
