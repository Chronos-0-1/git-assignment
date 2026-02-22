# Assets Upload Pipeline

This backend supports two storage drivers for image assets:

- `local`: filesystem storage for local development.
- `s3`: S3-compatible storage for staging/production (AWS S3 or Cloudflare R2).

## Required Env Keys

Set keys in `backend/.env` (names only shown here):

- `ASSET_STORAGE_DRIVER`
- `ASSET_PUBLIC_BASE_URL`
- `ASSET_LOCAL_DIR`
- `ASSET_MAX_BYTES`
- `ASSET_ALLOWED_MIME`
- `S3_ENDPOINT`
- `S3_REGION`
- `S3_BUCKET`
- `S3_ACCESS_KEY_ID`
- `S3_SECRET_ACCESS_KEY`
- `S3_PUBLIC_BASE_URL`

Do not log secrets or authorization headers.

## URL Rules

- Local driver public URL:
  - `{ASSET_PUBLIC_BASE_URL}/uploads/<key>`
- S3 driver public URL:
  - `{S3_PUBLIC_BASE_URL}/<key>`

When `ASSET_LOCAL_DIR=.uploads`, uploaded files are written under:

- `backend/.uploads/`

## Admin APIs

All admin routes require `Authorization: Bearer <admin|editor token>` and use Issue02 response format.

1. Upload file
   - `POST /api/admin/assets/upload`
   - Content-Type: `multipart/form-data`
   - Fields:
     - `file` (required)
     - `alt` (required)
     - `caption` (optional)
     - `credit` (optional)

   Success response:

   ```json
   {
     "data": {
       "id": "...",
       "url": "https://...",
       "alt": "...",
       "caption": "...",
       "credit": "...",
       "width": 1200,
       "height": 800,
       "createdAt": "2026-02-15T12:00:00.000Z"
     }
   }
   ```

2. List assets
   - `GET /api/admin/assets?page=1&pageSize=20&q=cover&includeDeleted=false`
   - `includeDeleted=true|1` to include soft-deleted assets.

3. Soft delete asset
   - `DELETE /api/admin/assets/:id`
   - `admin` role required.

## Local Public Serving

For local driver, uploaded files are served by:

- `GET /uploads/[...path]`

This route rejects path traversal and only serves files from `ASSET_LOCAL_DIR`.

## Smoke Test

Use the script:

```bash
cd backend
bash scripts/assets-smoke.sh
```

You can override:

- `BASE_URL` (default `http://127.0.0.1:3001`)
- `ADMIN_TOKEN` (required)
- `TEST_IMAGE_PATH` (optional, auto-generates a tiny PNG if omitted)

## Operational Recommendations

- Use `ASSET_STORAGE_DRIVER=s3` in staging/production.
- Put `S3_PUBLIC_BASE_URL` behind CDN.
- Keep `ASSET_MAX_BYTES` conservative to protect API latency.
- Restrict `ASSET_ALLOWED_MIME` to image formats only.
