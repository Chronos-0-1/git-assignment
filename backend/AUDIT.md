# AUDIT — P0 Stabilization (Real Git Repo)

Date: 2026-02-16  
Repo: `/Users/ijunseo/Downloads/Arte Codex/backend`

## Summary
- Goal status: **PASS** (migration drift resolved in dev workflow)
- Result: `db:migrate` now passes after clean reset and remains stable on re-run.
- Tracked secrets check: **PASS** (`.env`, `prisma/dev.db*` not tracked)

## Phase 0) Real git repo verification

Executed:
- `ls -la` (repo root)
- `git status --short`

Evidence:
- `.git` exists at repo root.
- `git status --short` executed successfully (non-empty dirty tree is expected in current working branch).

## Phase 1) Prisma migration drift stabilization

Executed:
- `ls -la prisma | rg 'dev\.db|dev\.db-journal|dev_shadow\.db'`
- `npm run db:reset`
- `npm run db:migrate`
- Re-run gate bundle:
  - `npm run lint`
  - `npm run build`
  - `npm run db:migrate`
  - `npm run db:seed` (x2)
  - Prisma count check (articles/magazines)

Key evidence:
- `npm run db:migrate` output: `Already in sync, no schema change or pending migration was found.`
- Exit codes: `lint=0 build=0 migrate=0 seed1=0 seed2=0 count=0`
- Counts: `{"articles":3,"magazines":1}`

API smoke evidence (after `npm run dev`):
- `GET /api/articles?page=1&pageSize=10` -> 200, `{items,pageInfo}`
- `GET /api/articles/:slug` -> 200, `{data}`
- `GET /api/magazines` -> 200, `{items}`
- `GET /api/magazines/:slug` -> 200, `{data}`
- `GET /api/articles?page=0&pageSize=10` -> 400, Issue02 error shape
- `GET /api/articles/not-found-slug` -> 404, Issue02 error shape
- Response headers include `x-request-id`

## Phase 2) Guard rails

Changes applied:
1. `.gitignore` hardened:
   - `prisma/dev.db*` ignored (covers `dev.db`, journal/wal variants)
2. New script:
   - `scripts/check-forbidden-tracked.sh`
   - Fails if any forbidden file is tracked:
     - `.env`
     - `prisma/dev.db*`
3. `package.json` script added:
   - `guard:tracked-forbidden`
4. CI wired:
   - `.github/workflows/backend-ci.yml` now runs `npm run guard:tracked-forbidden`

Verification:
- `npm run guard:tracked-forbidden` -> `OK: no forbidden tracked files (.env, prisma/dev.db*)`
- `git ls-files '.env' 'prisma/dev.db*'` -> no output

## PASS/FAIL Checklist

| Check | Result |
|---|---|
| Real git repo detected | PASS |
| `git status --short` works | PASS |
| `db:reset` succeeds | PASS |
| `db:migrate` succeeds (post-reset) | PASS |
| `db:migrate` re-run remains clean | PASS |
| `db:seed` idempotency smoke (2x) | PASS |
| Issue02 response shape (200/400/404) | PASS |
| tracked forbidden files check | PASS |
| CI guard for forbidden tracked files | PASS |

## Drift root cause and prevention

Root cause (1 line):
- Existing local `prisma/dev.db` contained migration history that no longer matched an edited-applied migration file, causing Prisma drift detection.

Prevention rules (3 lines):
1. Never edit an already-applied migration SQL; use forward-only new migrations.
2. When drift appears locally, reset/recreate dev DB first, then re-run `db:migrate`.
3. Keep `.env` and `prisma/dev.db*` untracked and enforce via guard script/CI.

## Release gate (backend P0)
- **GO** for backend stabilization scope.
- Remaining operational caveat: run full app-store submission checklist separately (legal links, account deletion URL, restore UX on real devices).
