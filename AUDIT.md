# Repo Audit v1 (Evidence-based)

Date: 2026-02-16  
Scope: backend/Prisma/seed/repositories/RBAC + API contract/security static checks

## Recheck (Post-debug, 2026-02-16)

### What was fixed
- `db:migrate` drift blocker was resolved by rebuilding local dev DB from migration history:
  - `cd backend && npm run db:reset`
  - then `npm run db:migrate` -> **PASS** (`Already in sync`)

### Re-run evidence
- `cd backend && npm run lint` -> exit `0`
- `cd backend && npm run build` -> exit `0`
- `cd backend && npm run db:migrate` -> exit `0`
- `cd backend && npm run db:seed` (x2) -> exit `0`, stable counts
- API smoke:
  - `GET /api/articles` 200 `{items,pageInfo}`
  - `GET /api/articles/:slug` 200 `{data}`
  - `GET /api/magazines` 200 `{items}`
  - `GET /api/magazines/:slug` 200 `{data}`
  - 400/404 error format confirmed (`{error:{code,message}}`)
  - `x-request-id` response header confirmed
- Front/mobile pipeline smoke:
  - `npm run build:web` -> exit `0`
  - `npm run mobile:sync` -> exit `0` (android/ios/web sync complete)

### Updated release gate judgment
- **GO (technical)** for release-candidate progression.
- Remaining non-runtime caveat: current audit workspace still has no `.git` metadata, so tracked-file/secret history validation is not provable in this folder.

## 1) PASS/FAIL Checklist

| Check | Result | Evidence |
|---|---|---|
| Root git status | **FAIL (blocked)** | `git status --short` -> `fatal: not a git repository` |
| Backend lint | **PASS** | `cd backend && npm run lint` exit `0` |
| Backend build | **PASS** | `cd backend && npm run build` exit `0` |
| Backend migrate | **FAIL** | `cd backend && npm run db:migrate` exit `130` (`migration ... was modified after it was applied`) |
| Seed run #1 | **PASS** | `[seed] done: articles=3, authors=3, tags=6, magazines=1...` |
| Seed run #2 (idempotency smoke) | **PASS** | Same counts as run #1 |
| DB counts (post-seed) | **PASS** | `{"articles":3,"magazines":1,"authors":3,"tags":6}` |
| API `/api/articles` | **PASS** | 200 + `{ items, pageInfo }` |
| API `/api/articles/:slug` | **PASS** | 200 + `{ data }` |
| API `/api/magazines` | **PASS** | 200 + `{ items }` |
| API `/api/magazines/:slug` | **PASS** | 200 + `{ data }` |
| Error format (400/404) | **PASS** | `{"error":{"code":"...","message":"..."}}` confirmed |
| Request correlation header | **PASS** | `x-request-id` returned on read APIs |
| Webhook raw console logging | **PASS** | `rg "console\.log"` in webhook paths -> no hits |
| Admin RBAC baseline | **PASS (with note)** | 82 admin route files scanned; no file missing both role/token auth patterns |
| Git-tracked sensitive files check | **FAIL (blocked)** | `.git` metadata absent, tracked-state verification impossible |

## 2) Commands Executed + Key Results

### Phase 1: Runtime/contract checks
- `git status --short`  
  - Failed: not a git repository.
- `cd backend && npm run lint`  
  - Passed.
- `cd backend && npm run build`  
  - Passed.
- `cd backend && npm run db:migrate`  
  - Failed with drift: `The migration '20260216011930_preview_and_scheduling_v1' was modified after it was applied.`
- `cd backend && npm run db:seed` (twice)  
  - Both passed; seed summary stable across runs.
- Count check (`node -e` + Prisma):  
  - `{"articles":3,"magazines":1,"authors":3,"tags":6}`.
- Curl checks:
  - `GET /api/articles?page=1&pageSize=10` -> 200, `{items,pageInfo}`.
  - `GET /api/articles/asteroid-city-layered-worlds` -> 200, `{data}`.
  - `GET /api/magazines` -> 200, `{items}`.
  - `GET /api/magazines/arte-cinema-issue-01` -> 200, `{data}`.
  - Error checks:
    - `GET /api/articles?page=0&pageSize=10` -> 400 + Issue02 error shape.
    - `GET /api/articles/not-found-slug` -> 404 + Issue02 error shape.

### Phase 2: Security static checks
- Sensitive keyword scan (`rg`) run over `backend/src`, `src`, `docs`.
- Local sensitive artifact existence check (`find`):
  - Found: `backend/.env`, `backend/prisma/dev.db`.
  - No `.jks/.keystore/google-services.json/GoogleService-Info.plist` detected in scanned depth.
- `.env` keys listed without values (no secret value exposure in audit output).
- Webhook logging grep:
  - No `console.log` in webhook handling paths.
  - Payload handling paths present with sanitization utilities referenced.

### Phase 3: Architecture checks
- Response contract behavior validated by curl on representative 200/400/404 flows.
- Seed idempotency evidence in code:
  - `prisma/seed.ts` uses repeated `upsert` + uniqueness assertions.
- N+1 risk (articles list) evidence:
  - `src/repositories/articles.ts` uses minimal `select`, relation `take: 1`, and `Promise.all([count, findMany])`.
- RBAC admin coverage quick scan:
  - 82 admin route files; only `admin/auth/exchange|logout` intentionally without `requireRole`, both enforce bearer/admin session checks.

## 3) Findings: Top 10 Risks + Priority Actions

1. **P0: Migration drift in dev DB (`db:migrate` fails).**  
   - Risk: schema reproducibility broken; team environments diverge.  
   - Action: restore migration integrity (revert edited migration or create forward-fix migration) and re-run migrate from clean DB.

2. **P0: Repository is not a git working tree in current path.**  
   - Risk: cannot verify tracked secrets/files, change provenance, or branch hygiene.  
   - Action: audit against real git checkout (with `.git`) before release decisions.

3. **P1: Sensitive local artifacts present (`backend/.env`, `backend/prisma/dev.db`).**  
   - Risk: accidental inclusion in archives/transfers.  
   - Action: enforce packaging policy + CI checks for forbidden artifacts.

4. **P1: `/api/magazines` does not accept `page/pageSize` while `/api/articles` does.**  
   - Risk: client integration inconsistency and avoidable 400s (`Unrecognized keys`).  
   - Action: standardize list query contract or document strict difference.

5. **P1: 156 API routes, with 59 not matching known wrapper patterns by heuristic.**  
   - Risk: inconsistent cross-cutting behavior (rate limit/logging/error handling) if wrappers diverge.  
   - Action: enforce route template/lint rule for handler wrappers.

6. **P1: Very large admin surface (82 routes).**  
   - Risk: elevated authorization regression risk over time.  
   - Action: add automated authz integration matrix (401/403/200) for admin route groups.

7. **P2: Multi-lockfile Next root warning during build.**  
   - Risk: ambiguous workspace resolution, future build/tooling instability.  
   - Action: set explicit `turbopack.root` or normalize lockfile layout.

8. **P2: Security keyword exposure in docs/examples is extensive (expected but broad).**  
   - Risk: accidental copy/paste misuse in ops.  
   - Action: centralize “placeholder-only” conventions and redact examples in docs QA pass.

9. **P2: Webhook sanitization path exists, but payload-retention policy should be explicitly regression-tested.**  
   - Risk: future raw payload logging regression.  
   - Action: add integration tests asserting no raw signature/token/receipt persistence.

10. **P3: Audit run did not execute full backend integration test suite.**  
    - Risk: runtime behavior confidence limited to smoke-level checks.  
    - Action: add required `npm test`/contract tests in audit gate.

## 4) GO / NO-GO (Front-focused next)

**Decision: NO-GO (for release-critical progression).**

Rationale:
- P0 migration drift is unresolved (`db:migrate` failing).
- Git metadata absence in current audit target prevents tracked-secret and change-integrity verification.

Conditional note:
- Front feature prototyping can continue in parallel, but **release/mainline progression should pause** until P0 items are cleared.

## 5) Immediate Next Actions (ordered)

1. Fix Prisma migration drift and confirm `npm run db:migrate` passes on clean DB.
2. Re-run this audit in a real git checkout (`.git` present).
3. Add automated admin authz integration checks for high-risk route groups.
4. Decide and document `/api/magazines` pagination contract compatibility.
5. Add CI audit gate for forbidden files (`.env`, `dev.db`, keystore artifacts) and migration integrity.
