# Backup and Disaster Recovery (DR) Runbook

## 1) Architecture

- Daily backup workflow (`backup-staging.yml`, `backup-production.yml`) runs once per day.
- Backup artifact is uploaded to S3-compatible object storage with filename:
  - `db-<env>-<YYYYMMDD-HHmmss>-<gitSha>.dump` (Postgres)
  - `db-<env>-<YYYYMMDD-HHmmss>-<gitSha>.db` (SQLite)
- Manifest is uploaded with the same base name:
  - `*.manifest.json` (provider, timestamp, gitSha, row counts summary)
- Weekly restore drill workflow (`restore-drill-*.yml`) restores latest backup into ephemeral Postgres and runs smoke verification.

## 2) Retention Policy

- Do not implement retention deletion in application code.
- Configure **Bucket Lifecycle Rule** at storage level (recommended):
  - Staging backups: keep 14~30 days.
  - Production backups: keep 30~90 days (policy/legal requirements first).
- Restrict bucket access to minimum required principals only.

## 3) Required Secrets (GitHub Environment)

- `DATABASE_URL`
- `BACKUP_S3_BUCKET`
- `BACKUP_S3_PREFIX`
- `BACKUP_S3_REGION`
- `BACKUP_S3_ENDPOINT` (optional, required for non-AWS S3 endpoint)
- `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` (or OIDC-equivalent credentials)
- `AWS_SESSION_TOKEN` (optional)
- `SLACK_WEBHOOK_URL` (optional alerting)

## 4) Manual Backup Commands (Backend)

```bash
cd backend
npm run db:backup
npm run db:backup:upload
```

Notes:
- Script detects provider using `DATABASE_URL`.
- Postgres uses `pg_dump` custom format.
- SQLite creates file snapshot copy.
- Never print or share `DATABASE_URL` or credentials.

## 5) Restore Drill (Manual)

```bash
cd backend
npm run db:generate:postgres
npm run db:restore:verify -- --from-s3-latest --backup-env=staging
```

Notes:
- Target `DATABASE_URL` must point to an isolated temporary DB.
- Script restores latest backup object from configured S3 prefix.
- Script performs smoke checks (table count queries + sample article read).

## 6) Incident Recovery Checklist (Human Steps)

1. Identify outage type: corruption, accidental deletion, bad migration, provider outage.
2. Freeze writes (maintenance mode or operational freeze) to prevent further divergence.
3. Select the most recent **verified** backup (prefer latest successful restore drill).
4. Create a fresh target database instance (never restore directly over unknown live state first).
5. Restore backup into the new target DB.
6. Run smoke verification (`db:restore:verify` or equivalent checks).
7. Validate critical API health (`/api/health`, `/api/ready`, `/api/articles`).
8. Validate auth/session and subscription flows on staging-like environment.
9. Switch application `DATABASE_URL` to recovered DB using controlled deploy.
10. Run post-cutover smoke and monitor errors for at least 30 minutes.
11. Communicate recovery status internally (and status page externally if used).
12. Open postmortem: root cause, time to detect/recover, prevention tasks.

## 7) Restore Drill Success Criteria

- Restore command completes without DB errors.
- Smoke verification queries execute successfully.
- Workflow exits 0 and records run logs/artifacts as expected.

## 8) Local SQLite Backup/Restore

Backup:

```bash
cd backend
npm run db:backup:local
```

Restore:

1. Stop backend dev server.
2. Replace `backend/prisma/dev.db` with selected backup file.
3. Restart backend and run smoke endpoints.

## 9) Security Rules

- Never commit backup files to git.
- Never log secrets, DB URLs, tokens, or webhook URLs.
- Never share raw backup contents in tickets/chat.
