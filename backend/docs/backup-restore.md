# Backup and Restore Runbook

## Scope

This runbook defines backup/restore for local SQLite and production-grade Postgres.

## 1) Automated backup script (provider-aware)

### Backup (local or remote DB)

```bash
cd backend
npm run db:backup
```

Upload to S3-compatible object storage:

```bash
npm run db:backup:upload
```

Notes:
- `db:backup` auto-detects database provider from `DATABASE_URL`.
- Postgres: generates `.dump` via `pg_dump`.
- SQLite: creates a `.db` snapshot copy.
- Manifest (`*.manifest.json`) is written alongside backup file.

## 2) SQLite (local/dev)

### Restore (local)

1. Stop local backend process.
2. Choose backup file from `backups/`.
3. Replace DB file (usually `backend/prisma/dev.db`) with chosen backup.
4. Start backend and run smoke checks.

## 3) Postgres restore drill (staging/prod backup validation)

```bash
cd backend
npm run db:generate:postgres
npm run db:restore:verify -- --from-s3-latest --backup-env=staging
```

Notes:
- `db:restore:verify` restores into the target `DATABASE_URL`.
- Run it against an isolated temporary DB, never directly on live production DB.
- Smoke check verifies table counts and sample read queries.
## 4) Postgres (manual fallback)

Use managed DB backup features first (PITR/snapshots). If manual dump is needed:

### Backup (example)

```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --file=backup.dump
```

### Restore (example)

```bash
pg_restore --clean --if-exists --no-owner --dbname "$DATABASE_URL" backup.dump
```

Adjust for your managed provider policies and least-privilege roles.

## 5) Release-safe sequence

1. Take backup (`db:backup` for SQLite or managed snapshot/pg_dump for Postgres).
2. `npm run db:validate`
3. `npm run db:deploy`
4. Deploy application.
5. Run release smoke checks.
6. If critical regression occurs, roll back app and restore DB using the selected recovery plan.

## 6) Security notes

- Never print full connection strings in logs.
- Never commit backup artifacts.
- Keep backup retention and access control aligned with policy.
