# ADR 0002: Production Database Selection

- Status: Accepted
- Date: 2026-02-14

## Context

Current local development uses SQLite for speed. Production needs:

- safe concurrent writes
- backup/PITR
- multi-environment branching
- Prisma compatibility

Considered options:

1. Supabase Postgres
2. Neon Postgres
3. AWS RDS Postgres

## Decision

Use **Neon Postgres** for staging and production.

## Why

- Native Postgres with Prisma support.
- Branch-based workflow supports safe staging preview and migration validation.
- Managed backups/PITR and operational maturity suitable for startup stage.
- Good cost profile for early launch while keeping Postgres portability.

## Consequences

- Network/connectivity limits must be monitored during traffic growth.
- Need explicit backup retention policy and restore drill schedule.
- Schema changes must go through `prisma migrate deploy` gate in CI/CD.
