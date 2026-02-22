# Privacy Data Notes (Personalization v1)

This page defines what personalization stores and what is explicitly excluded.

## Stored

- Subject-scoped reading state:
  - article id
  - open/complete state
  - progress (0..1)
  - timestamps (`openedAt`, `lastSeenAt`, `completedAt`)
- Subject preference:
  - `optOut` flag

## Subject identity policy

- Logged-in user: `subjectType=user`, `subjectId=userId`.
- Anonymous client: `subjectType=client`, `subjectId=clientIdHash`.
  - Raw `X-Client-Id` is never persisted.
  - Hash uses `PERSONALIZATION_SALT`.

## Not stored

- Raw `X-Client-Id`
- Raw IP address for personalization identity
- Authorization token / cookie / receipt / API key / signature
- Password, email, or user profile fields as personalization features

## Endpoint behavior for privacy

- `POST /api/telemetry/reading` always returns `{ data: { ok: true } }`.
  - Unknown slug, missing subject, invalid body shape are handled as safe no-op.
  - `event="progress"`는 진행률(0..1)만 반영하고 subject/slug 유추를 허용하지 않습니다.
- `POST /api/preferences/personalization`
  - Stores only `optOut` for resolved subject.
- `POST /api/reading/clear`
  - Resolved subject의 읽기 기록을 삭제하고 항상 `{ data: { ok: true } }`를 반환합니다.

## Deletion policy (recommended)

- On account deletion for authenticated users:
  - Remove `ReadingState` rows where `subjectType=user` and `subjectId=userId`.
  - Remove `PersonalizationPreference` rows for that user subject.
- Anonymous client records are decoupled from account identity and only map to hashed client subject.

## Continue Reading

- `GET /api/reading/continue`는 진행 중(`progress < 0.98`, 미완독) 상태만 반환합니다.
- 앱 Settings에서 “읽기 기록 삭제”를 통해 Continue Reading 목록을 즉시 제거할 수 있습니다.
