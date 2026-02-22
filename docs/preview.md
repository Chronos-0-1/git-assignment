# Preview Links v1

## Link structure

- Admin issues preview URL with:
  - `POST /api/admin/articles/:slug/preview-link`
- Response:
  - `{ data: { url: "https://<PUBLIC_WEB_ORIGIN>/preview/articles/:slug?token=..." } }`

The raw token is returned only at issuance time and is not stored in plaintext.

## Token security model

- DB stores only `tokenHash` (`ArticlePreviewToken.tokenHash`).
- Raw token is hashed with `PREVIEW_TOKEN_SALT` before persistence.
- Issuing a new token revokes previous active tokens for the same article.
- Token validity checks:
  - missing token => `401 UNAUTHORIZED`
  - invalid / expired / revoked token => `403 FORBIDDEN`

## Public preview fetch

- `GET /api/preview/articles/:slug?token=...`
- Valid token allows rendering draft/scheduled article detail data.
- Article DTO remains identical to existing article detail response shape.

## Expiration and rotation

- Default TTL is controlled by `PREVIEW_TOKEN_TTL_HOURS` (default `72`).
- Rotate by issuing a new preview link; previous links are revoked.

## Operational notes

- Treat preview URLs as sensitive.
- Do not paste preview URLs into public channels.
- Do not log preview token query values in server logs/analytics.
