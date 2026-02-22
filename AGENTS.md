# AGENTS.md

## Purpose
This document defines **immutable backend rules** for this repository.
When backend code is introduced or modified, these rules take precedence.

## 1) Stack and Conventions (Required)
- Backend baseline: **Next.js (App Router) + TypeScript**.
- API routes must use App Router route handlers: `app/api/**/route.ts`.
- Keep server-only logic in server modules (`lib/server/**`) and avoid leaking secrets to client bundles.
- Use explicit types for request/response DTOs and shared domain types.

## 2) API Response Contract (Unified)
- Success response:
  - Single/object style: `{ data: ... }`
  - List/pagination style: `{ items: ..., pageInfo: ... }`
- Error response:
  - `{ error: { code: string, message: string } }`
- Do not mix response shapes in the same endpoint family.

## 3) Input Validation (Required)
- Validate **all** API inputs (`body`, `query`, `params`) with:
  - `zod`, or
  - repository-standard validator if one already exists.
- Validation must run before business logic and DB access.
- On validation failure, return a typed error response with stable `error.code`.

## 4) Authorization Rules (Required)
- Role model: `admin`, `editor`, `reader` (minimum allowed: `admin`, `reader`).
- Status code policy:
  - `401 Unauthorized`: user is not authenticated (missing/invalid auth context).
  - `403 Forbidden`: user is authenticated but lacks permission for the action.
- Enforce authorization in write/admin endpoints and privileged read endpoints.

## 5) Webhook Rules (Required)
- Must verify provider signature before processing.
- Must enforce idempotency:
  - store and check `event_id` (or provider-equivalent unique id),
  - skip duplicate events safely.
- Must handle retries and out-of-order/duplicate delivery semantics.
- Must persist processing logs (received, verified, handled, failed) with non-sensitive metadata.

## 6) Logging and Security Rules (Required)
- Never log sensitive values:
  - tokens, API keys, secrets, raw signatures/signature headers, passwords, full cookies.
- Redact or hash identifiers when needed.
- Error logs must be safe for production and support traceability (`requestId`, `eventId`, `route`, `code`).

## 7) Testing Rules (Required)
- Core API endpoints and webhook handlers require **integration tests**.
- Any backend change must run lint/test before merge.
- Minimum verification:
  - success case,
  - validation failure case,
  - auth failure (`401`/`403`) case,
  - webhook duplicate event/idempotency case.

## 8) Dependency Change Policy (Required)
- Do **not** add new dependencies immediately.
- First propose:
  - why the dependency is needed,
  - alternatives considered,
  - expected maintenance/security impact.
- Add dependency only after explicit approval.

## 9) Definition of Done for Backend PRs
- Follows unified response shape.
- All inputs validated.
- Authz rules and `401`/`403` semantics implemented.
- Webhooks: signature + idempotency + retry-safe handling.
- Sensitive data not logged.
- Integration tests added/updated and lint/test passing.

