# Personalized Recommendations v1

This document describes the server-driven v1 personalization flow for ARTE.

## Goals

- Build a lightweight recommendation lane (`For You`) without adding external search/reco infrastructure.
- Support both authenticated users and anonymous clients.
- Keep sensitive identifiers out of storage/logs.

## Data Model

- `ReadingState`
  - Keyed by `(subjectType, subjectId, articleId)`.
  - `subjectType`: `user` or `client`.
  - `subjectId`:
    - user: `userId`
    - client: hashed `X-Client-Id` (`sha256(PERSONALIZATION_SALT + clientId)`).
- `PersonalizationPreference`
  - Keyed by `(subjectType, subjectId)`.
  - `optOut` disables telemetry write + recommendation response for that subject.

## API

- `POST /api/telemetry/reading`
  - Body: `{ slug, event: "open" | "complete", progress?, durationMs? }`
  - Auth optional.
  - Always returns `{ data: { ok: true } }`.
  - Invalid slug / missing article / missing subject are treated as no-op.
- `GET /api/recommendations?limit=10`
  - Auth optional.
  - Returns `{ items: ArticleCardDTO[] }`.
  - Returns `[]` when no subject, opt-out enabled, or kill-switch enabled.
- `GET /api/preferences/personalization`
  - Returns `{ data: { optOut: boolean } }` for current subject.
- `POST /api/preferences/personalization`
  - Body: `{ optOut: boolean }`
  - Upserts subject preference.
- `GET /api/admin/recommendations/preview?subjectType=user|client&subjectId=...&limit=...`
  - Role: `admin`/`editor`
  - Returns profile summary + recommended items.
  - For `subjectType=client`, `subjectId` must be hashed id.

## Recommendation Algorithm (v1)

1. Read latest `ReadingState` rows for subject (max 50).
2. Compute top tag ids from those reads.
3. Query published candidates that overlap top tags and exclude already-read articles.
4. Rank by:
   - tag overlap count (primary)
   - recency (`publishedAt` / `createdAt`) as tie-breaker
5. Fill missing slots with latest published articles (excluding read + already selected).

## Kill Switch

- `KILL_PERSONALIZATION=1`
  - `/api/telemetry/reading`: skip writes, return ok.
  - `/api/recommendations`: return empty items.
  - `/api/public/app-config` includes `personalizationDisabled` for frontend gating.

## Notes for v2

- Add author/magazine affinity weighting.
- Add session-aware “continue reading”.
- Add explainability tags in admin preview only.
