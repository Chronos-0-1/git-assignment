# Database Baseline (Prisma: SQLite local + Postgres deploy)

This backend uses two Prisma schema entry points:

- local/test: SQLite (`prisma/schema.prisma`)
- staging/prod deploy: Postgres (`prisma/postgres/schema.prisma`)

## Environment

`DATABASE_URL` is configured in:

- `.env`
- `.env.example`

Value:

```env
DATABASE_URL="file:./dev.db"
```

With this setting and `prisma/schema.prisma`, local DB file is created at `backend/prisma/dev.db`.

## Schema Notes

- `Article.blocks` uses `Json` (Option A) to store `BlockDTO[]` as-is.
  - Goal: keep current contracts/repository mapping simple during file-data -> DB migration.
  - SQLite + Prisma(v6)에서 현재 정상 동작을 확인했기 때문에 String fallback은 적용하지 않았습니다.
- Magazine curation uses `MagazineArticle` join table with `order` + `sectionKey`.
  - Goal: preserve SQL-level ordering/filtering of curated articles from day one.
- `Magazine.sections` remains `Json` for DTO-compatible section metadata.

## Data Source Policy

- Runtime API repositories now read from Prisma DB.
- `src/data/*` is intentionally kept as seed source and contract fixture data.
  - Reason: deterministic local bootstrap and DTO regression checks during seed.

## Commands

Run from `backend/` (local SQLite):

```bash
npm run db:generate
npm run db:migrate -- --name init
npm run db:seed
```

Deploy-time Postgres commands:

```bash
npm run db:generate:postgres
npm run db:migrate:deploy
```

Release-hardened commands (auto schema selection):

```bash
npm run db:validate
npm run db:deploy
```

Rules:

- Use `db:migrate` (`migrate dev`) for local development only.
- Use `db:deploy` (`migrate deploy`) for staging/production releases.
- Never run `migrate dev` directly in production.

Optional:

```bash
npm run db:studio
npm run db:reset
```

`db:seed` runs `prisma/seed.ts` via `tsx` to execute TypeScript seed code directly.

## Expected Result

- Prisma client is generated.
- Migration files are created under `prisma/migrations`.
- SQLite DB file is created and migrated (`prisma/dev.db`).
- Seed inserts/upserts sample content (`articles`, `authors`, `tags`, `magazines`).
- Runtime DB access should use `src/lib/prisma.ts` singleton only.
