# OAuth Login (Apple + Google)

This project supports native OAuth sign-in for Capacitor apps and exchanges provider `idToken` on backend routes:

- `POST /api/auth/oauth/apple`
- `POST /api/auth/oauth/google`
- `POST /api/auth/oauth/link/apple`
- `POST /api/auth/oauth/link/google`

All responses follow Issue02 format and return auth payload shape:

`{ data: { token, refreshToken, expiresIn, user } }`

## 1) Backend env keys (names only)

- `APPLE_AUDIENCES` (comma-separated bundle/client ids)
- `GOOGLE_CLIENT_IDS` (comma-separated Google OAuth client ids)

Backend verifies:

- Apple issuer: `https://appleid.apple.com`
- Google issuer: `https://accounts.google.com` / `accounts.google.com`
- audience matches configured env allowlist

## 2) Frontend env keys (names only)

- `VITE_APPLE_OAUTH_CLIENT_ID`
- `VITE_APPLE_OAUTH_REDIRECT_URI`
- `VITE_GOOGLE_OAUTH_WEB_CLIENT_ID`
- `VITE_GOOGLE_OAUTH_IOS_CLIENT_ID` (optional)

Plugin note:

- Apple: `@capacitor-community/apple-sign-in`
- Google: `@capgo/capacitor-social-login` (Capacitor 8 compatible replacement for `@codetrix-studio/capacitor-google-auth`)

## 3) Account linking policy

- `OAuthAccount(provider, providerUserId)` is unique.
- If OAuth account already exists, user logs in by provider subject (`sub`) even when email is not returned.
- First-time sign-in requires email (`NEED_EMAIL` on missing email).
- Google email-based linking to existing account requires `email_verified=true`.
- Logged-in users can link provider accounts with `/api/auth/oauth/link/*`.

## 4) Native-only behavior

- OAuth buttons are shown only on native runtime (`Capacitor.isNativePlatform()`).
- Web build keeps OAuth buttons hidden to avoid runtime crashes.
- OAuth success path stores access/refresh tokens, updates auth state, then syncs RevenueCat user login.

## 5) Human checklist (Apple)

1. Enable **Sign in with Apple** capability in Xcode target.
2. Create Apple Service ID / Client ID for each environment.
3. Register redirect URI used by native Apple plugin.
4. Ensure bundle ids for staging/production are registered.
5. Add matching values to `APPLE_AUDIENCES`.

## 6) Human checklist (Google)

1. Create OAuth clients for iOS and Android in Google Cloud Console.
2. Register Android SHA-1 / SHA-256 fingerprints.
3. Register iOS bundle ids.
4. Set web client id (`VITE_GOOGLE_OAUTH_WEB_CLIENT_ID`) for native plugin init.
5. Add all allowed client ids to `GOOGLE_CLIENT_IDS`.

## 7) Troubleshooting

- Apple second login may not include email: provider subject mapping (`OAuthAccount`) should still work.
- `NEED_EMAIL`: provide email on first login attempt from client payload.
- `UNAUTHORIZED` on OAuth endpoints: check issuer/audience mismatch in env.
- `CONFLICT` on link endpoint: OAuth provider account is already linked to another user.
