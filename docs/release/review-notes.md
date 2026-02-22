# Review Notes (Template)

## App review flow
1. Open app and sign in with reviewer test account.
2. Open an article and verify paywall/entitlement flow.
3. Open Settings (`/settings`).
4. Verify legal links:
   - Privacy (`/legal/privacy`)
   - Terms (`/legal/terms`)
   - Support (`/support`)
5. Verify subscription operations:
   - Manage subscription
   - Restore purchases
6. Verify account deletion:
   - In-app delete start (`/settings/delete-account`)
   - Web delete request (`/account/delete`)

## Reviewer account placeholder
- Email: `<REVIEWER_TEST_EMAIL>`
- Password: `<REVIEWER_TEST_PASSWORD>`

## Policy notes
- Digital subscription is handled through in-app purchase flow.
- There is no external web checkout path inside the app.
- Account deletion is available both in-app and as a public web URL.

## Deep link checks
- `arte://article/:slug`
- `arte-staging://article/:slug`
- `https://app.arte.example/articles/:slug`
- `https://staging.app.arte.example/articles/:slug`
