# Arte Backend (Next.js App Router)

## Local Development

```bash
cd backend
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

- API base URL (local): `http://127.0.0.1:3001`
- Health check: `GET /api/health`
- Version info: `GET /api/version`

## Test / CI

```bash
cd backend
npm run lint
npm run test:prepare
npm run test
```

## Database Modes

- Local/test (SQLite): `prisma/schema.prisma`
- Staging/production (Postgres): `prisma/postgres/schema.prisma`

Generate clients:

```bash
# local/test
npm run db:generate

# staging/prod deploy build
npm run db:generate:postgres
```

Apply migrations:

```bash
# staging/prod deploy
npm run db:migrate:deploy

# local sqlite deploy-style
npm run db:migrate:deploy:sqlite
```

## Deployment (Render)

- Blueprint: `/Users/ijunseo/Downloads/Arte Codex/render.yaml`
- Staging URL: `https://arte-backend-staging.onrender.com`
- Production URL: `https://arte-backend-production.onrender.com`

Detailed procedure:

- `docs/deploy-render.md`
- `docs/runbook.md`
- `docs/env.md`
