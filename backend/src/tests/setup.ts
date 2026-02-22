import { afterAll, beforeEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { resetRateLimitStoreForTests } from "@/lib/rate-limit";

process.env.ADMIN_API_KEY = process.env.ADMIN_API_KEY ?? "test-admin-key";
process.env.EDITOR_API_KEY = process.env.EDITOR_API_KEY ?? "test-editor-key";
process.env.WEBHOOK_TEST_SECRET = process.env.WEBHOOK_TEST_SECRET ?? "test-webhook-secret";
process.env.WEBHOOK_SYNC_PROCESSING = process.env.WEBHOOK_SYNC_PROCESSING ?? "true";
process.env.APPLE_IAP_ENV = process.env.APPLE_IAP_ENV ?? "SANDBOX";
process.env.APPLE_IAP_BUNDLE_ID =
  process.env.APPLE_IAP_BUNDLE_ID ?? "com.yourcompany.arte";
process.env.APPLE_IAP_ENABLE_ONLINE_CHECKS =
  process.env.APPLE_IAP_ENABLE_ONLINE_CHECKS ?? "0";

beforeEach(async () => {
  await resetRateLimitStoreForTests();
});

afterAll(async () => {
  await prisma.$disconnect();
});
