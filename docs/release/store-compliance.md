# Store Compliance Pack

## In-app legal pages
- Privacy Policy: `/legal/privacy`
- Terms of Service: `/legal/terms`
- Support: `/support`

## Account deletion flows
- In-app deletion start:
  - Path: `/settings/delete-account`
  - User path: Settings -> Account -> Delete Account
  - API: `POST /api/account/delete` (login required)
- Web deletion request (Play Console URL):
  - Path: `/account/delete`
  - API: `POST /api/public/account-deletion-request`
  - Anti-enumeration policy: response is always `{ data: { ok: true } }`

## Subscription operations (reviewer trust path)
- Manage subscription button location:
  - Settings -> Subscription -> 구독 관리
  - iOS target: `https://apps.apple.com/account/subscriptions`
  - Android target: `https://play.google.com/store/account/subscriptions`
- Restore purchases button location:
  - Settings -> Subscription -> 구매 복원
  - Native app: real restore flow
  - Web/non-native: safe guidance message (no crash)

## Reviewer notes checklist
- Legal pages reachable in app and web.
- Account deletion reachable both in app and web URL.
- Manage/Restore buttons visible in settings.
- No sensitive data logging (session token, purchase token, receipt, signature, keys).

## Play Console / App Store metadata URLs
- Privacy URL: `https://<YOUR_DOMAIN>/legal/privacy`
- Terms URL: `https://<YOUR_DOMAIN>/legal/terms`
- Account deletion URL: `https://<YOUR_DOMAIN>/account/delete`
- Support URL: `https://<YOUR_DOMAIN>/support`
