# Store Submission Links

These URLs must be publicly reachable without authentication and return HTTP 200.

Base URL:

- `PUBLIC_WEB_BASE_URL` (example: `https://api.example.com`)

Store-facing URLs:

- Privacy Policy: `{PUBLIC_WEB_BASE_URL}/privacy`
- Terms of Service: `{PUBLIC_WEB_BASE_URL}/terms`
- Account Deletion (web link): `{PUBLIC_WEB_BASE_URL}/account-delete`

## App Store Connect

- Privacy Policy URL: `{PUBLIC_WEB_BASE_URL}/privacy`
- Support URL/email: use your support contact and optionally `{PUBLIC_WEB_BASE_URL}/terms`

## Google Play Console (Data Safety / Account Deletion)

- Account deletion web link: `{PUBLIC_WEB_BASE_URL}/account-delete`
- Privacy policy link: `{PUBLIC_WEB_BASE_URL}/privacy`

## In-app deletion path

- App settings path: `Settings -> Account -> Delete Account`
- Web path: `/account-delete`

## Verification before submission

```bash
cd backend
bash scripts/store-compliance-smoke.sh
```
