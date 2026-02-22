# Curation v1

## Scope
- Magazine curation uses `Magazine.sections` JSON as the source of truth.
- Public rendering resolves section article slugs to published article cards at request time.
- Editor updates are applied via admin API and reflected without front redeploy.

## Section Shape
Each section follows the existing contracts schema plus optional layout metadata.

```json
{
  "key": "editor-picks",
  "title": "Editor Picks",
  "description": "이번 주 추천",
  "layout": "list",
  "articleSlugs": ["slug-a", "slug-b"]
}
```

- `layout`: `list | grid | carousel` (default `list`)
- `articleSlugs`: lower-case slug array

## Public Rules
- Only published magazines and published articles are exposed.
- Missing/unpublished slugs are skipped safely.
- Section item order follows the slug order in `articleSlugs`.
- Empty sections are omitted in public output.

## Admin Validation Rules
- Max sections: 20
- Max slugs per section: 50
- No duplicate section keys
- No duplicate slugs in one section
- No duplicate slugs across sections

## Operations Notes
- Prefer slug input in editor UI (one slug per line) for low-risk updates.
- If content status changes to draft/archived, public curation output updates automatically.

## v2 Migration Path
If JSON editing reaches limits, migrate to normalized section/item tables while preserving:
- `GET /api/magazines/:slug/curation` response shape
- admin PUT payload compatibility with a translation layer
