# Admin Magazines API

All endpoints require `Authorization: Bearer <token>` with `admin` or `editor` role.

- success: `{ data: ... }`
- failure: `{ error: { code, message } }`

## Endpoints

1. `POST /api/admin/magazines`
   - body: `{ slug, title, subtitle?, templateKey, themeKey, coverAssetId? }`
2. `PATCH /api/admin/magazines/:id`
   - partial fields: `slug`, `title`, `subtitle`, `templateKey`, `themeKey`, `coverAssetId`, `featured`
3. `PUT /api/admin/magazines/:id/curation`
   - body:
     - `featured: string[]`
     - `sections: Array<{ title: string, articleSlugs: string[] }>`

## Validation and Errors

- slug unique conflict: `409 CONFLICT`
- unknown article slug in curation: `400 BAD_REQUEST`
- missing/invalid token: `401 UNAUTHORIZED`

`/api/magazines/:slug` reflects curation via `sections[].articleSlugs`.
