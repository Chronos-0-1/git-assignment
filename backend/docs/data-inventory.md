# Data Inventory

This inventory is for store-compliance and ops alignment.

| Data Item | Storage (Table/Area) | Purpose | Retention Basis | Third-Party Processor | Sensitive/PII |
|---|---|---|---|---|---|
| Email / User ID | `User` | Login/account identity | Until deletion or legal/security need | Email provider (delivery only) | PII |
| Session token hash | `UserSession` | Auth session validation | TTL + revocation lifecycle | None | Sensitive auth metadata |
| Magic link token hash | `MagicLinkToken` | One-time login flow | Short TTL, consumed tokens invalidated | Email provider (link delivery) | Sensitive auth metadata |
| Deletion confirm token hash | `DeletionConfirmToken` | Web deletion confirmation | Short TTL, one-time use | Email provider (confirmation delivery) | Sensitive auth metadata |
| Account deletion request | `AccountDeletionRequest` | Deletion workflow tracking | Until workflow completion + policy window | Email provider (confirm mail) | PII |
| Deletion audit events | `AccountDeletionAudit` | Compliance/operations evidence | Policy retention window | None | Low/PII-adjacent |
| Subscription entitlement | `SubscriptionEntitlement` | Premium access control | Active account + reconciliation policy | RevenueCat | PII-adjacent |
| Webhook events | `WebhookEvent` | Idempotency + reconciliation trace | Cleanup window (for example 30-90 days) | RevenueCat / store systems | Low (payload must be sanitized) |
| Audit logs | `AuditLog` | Security/ops investigation | Cleanup window (for example 90 days) | None | Low (sanitized) |
| Rate-limit counters | `RateLimitBucket`, `RateLimitCounter` | Abuse prevention | Short cleanup window (for example 7 days) | None | Low (hashed keys) |
| Bookmarks | `Bookmark` | User library feature | Until user deletion | None | PII-adjacent |
| Reading progress | `ReadingProgress` | Continue reading feature | Until user deletion | None | PII-adjacent |
| Uploaded asset metadata | `Asset`, `AssetVariant` | Content operations/CDN delivery | Content lifecycle | S3/R2/CDN providers | Low |
| Error events | Sentry (optional) | Error monitoring | Provider retention policy | Sentry (if enabled) | Low (sanitized only) |

## Notes

- Raw secrets/tokens/authorization headers must never be logged.
- Token material is stored as hashes where applicable.
- Webhook payload handling must remain sanitized and idempotent.
