-- Drop legacy unique index on eventId only.
DROP INDEX "WebhookEvent_eventId_key";

-- Enforce provider-scoped idempotency key.
CREATE UNIQUE INDEX "WebhookEvent_provider_eventId_key" ON "WebhookEvent"("provider", "eventId");
