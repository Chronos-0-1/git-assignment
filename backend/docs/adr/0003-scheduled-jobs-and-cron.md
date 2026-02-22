# ADR 0003: Scheduled Publishing / Cron Execution

- Status: Accepted
- Date: 2026-02-14

## Context

The platform needs scheduled operations (e.g., publish queued articles, maintenance checks). We need:

- deterministic execution
- retry/alert visibility
- environment separation

Considered options:

1. GitHub Actions scheduled workflow
2. Cloud Scheduler invoking API endpoints
3. Platform-native Cron (same deployment platform)

## Decision

Use **platform-native Cron jobs** (Render Cron) that call internal protected endpoints.

## Why

- Keeps operational ownership in same runtime and secret boundary.
- Lower moving parts than external scheduler for MVP-to-production transition.
- Easier coupling to backend deploy version and environment variables.

## Consequences

- Cron endpoints must enforce strict authentication and idempotency.
- Failure alerts and replay tooling are mandatory.
- If job volume grows, migrate heavy work to dedicated queue workers.
