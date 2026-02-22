# ADR 0001: Backend Deployment Target

- Status: Accepted
- Date: 2026-02-14

## Context

The backend is Next.js App Router API-only and must support:

- Prisma migrations during deploy
- webhook ingestion with fast ACK and reliable follow-up processing
- operational observability and predictable rollbacks

Considered options:

1. Vercel serverless
2. Fly.io app platform
3. Render web service

## Decision

Use **Render Web Service** as the primary backend deployment target.

## Why

- Stable long-running Node process model is simple for Prisma + operational tooling.
- Built-in environment separation (staging/prod) and managed deployment workflow.
- Straightforward migration hook support (`prisma migrate deploy`) in release flow.
- Clear path to add cron workers and background workers in same platform.

## Consequences

- Must configure horizontal scaling + sticky concerns explicitly.
- In-memory rate limit is instance-local; move to Redis/KV before high traffic.
- For strict webhook async guarantees, add durable queue worker (not only in-process).
