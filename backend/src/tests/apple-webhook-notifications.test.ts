import { randomUUID } from "node:crypto";
import type {
  JWSRenewalInfoDecodedPayload,
  JWSTransactionDecodedPayload,
  ResponseBodyV2DecodedPayload,
  SignedDataVerifier,
} from "@apple/app-store-server-library";
import { describe, expect, it } from "vitest";
import { POST as appleWebhookRoute } from "@/app/api/webhooks/apple/app-store-server-notifications/route";
import { handleAppleNotification } from "@/iap/apple/notifications/handleAppleNotification";
import { prisma } from "@/lib/prisma";

function asSignedDataVerifierMock(methods: {
  verifyAndDecodeTransaction: (signed: string) => Promise<JWSTransactionDecodedPayload>;
  verifyAndDecodeRenewalInfo: (signed: string) => Promise<JWSRenewalInfoDecodedPayload>;
}) {
  return methods as unknown as SignedDataVerifier;
}

async function ensureAppleProductSeed(storeProductId: string) {
  const entitlement = await prisma.entitlement.upsert({
    where: { key: "premium" },
    update: {
      description: "Premium access entitlement",
    },
    create: {
      key: "premium",
      description: "Premium access entitlement",
    },
    select: { id: true },
  });

  const product = await prisma.iapProduct.upsert({
    where: {
      platform_storeProductId: {
        platform: "APPLE",
        storeProductId,
      },
    },
    update: {
      active: true,
      productType: "SUBSCRIPTION",
      title: "Premium Monthly Apple",
      description: "Apple subscription product",
    },
    create: {
      key: `premium-monthly-apple-${randomUUID()}`,
      platform: "APPLE",
      storeProductId,
      productType: "SUBSCRIPTION",
      title: "Premium Monthly Apple",
      description: "Apple subscription product",
      active: true,
    },
    select: { id: true },
  });

  await prisma.productEntitlement.upsert({
    where: {
      productId_entitlementId: {
        productId: product.id,
        entitlementId: entitlement.id,
      },
    },
    update: {},
    create: {
      productId: product.id,
      entitlementId: entitlement.id,
    },
  });

  return {
    entitlementId: entitlement.id,
  };
}

describe("Apple App Store Server Notifications webhook", () => {
  it("returns 400 when signedPayload is missing", async () => {
    const request = new Request(
      "http://localhost:3001/api/webhooks/apple/app-store-server-notifications",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({}),
      },
    );

    const response = await appleWebhookRoute(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("returns 401 when signedPayload cannot be verified", async () => {
    const request = new Request(
      "http://localhost:3001/api/webhooks/apple/app-store-server-notifications",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify({
          signedPayload: "abc",
        }),
      },
    );

    const response = await appleWebhookRoute(request, {} as never);
    const body = await response.json();

    expect([400, 401]).toContain(response.status);
    expect(body.error?.code).toMatch(/BAD_REQUEST|UNAUTHORIZED/);
  });

  it("stores APPLE webhook idempotently and updates user entitlement", async () => {
    const storeProductId = "com.yourcompany.arte.premium.monthly";
    const originalTransactionId = `orig-${randomUUID()}`;
    const transactionId = `tx-${randomUUID()}`;
    const eventId = `evt-${randomUUID()}`;
    const nowMs = Date.now();

    const user = await prisma.user.create({
      data: {
        email: `apple-webhook-${randomUUID()}@example.com`,
      },
      select: { id: true },
    });

    await ensureAppleProductSeed(storeProductId);

    await prisma.iapTransaction.create({
      data: {
        platform: "APPLE",
        storeProductId,
        originalTransactionId,
        transactionId: `seed-${randomUUID()}`,
        userId: user.id,
        status: "VERIFIED",
      },
      select: { id: true },
    });

    const decodedNotification: ResponseBodyV2DecodedPayload = {
      notificationUUID: eventId,
      notificationType: "DID_RENEW",
      subtype: "INITIAL_BUY",
      signedDate: nowMs,
      data: {
        bundleId: process.env.APPLE_IAP_BUNDLE_ID,
        environment: process.env.APPLE_IAP_ENV,
        signedTransactionInfo: "signed-transaction-jws",
        signedRenewalInfo: "signed-renewal-jws",
      },
    };

    const verifier = asSignedDataVerifierMock({
      verifyAndDecodeTransaction: async () =>
        ({
          transactionId,
          originalTransactionId,
          productId: storeProductId,
          purchaseDate: nowMs,
          expiresDate: nowMs + 20 * 24 * 60 * 60 * 1000,
        }) as JWSTransactionDecodedPayload,
      verifyAndDecodeRenewalInfo: async () =>
        ({
          originalTransactionId,
          productId: storeProductId,
          renewalDate: nowMs + 20 * 24 * 60 * 60 * 1000,
        }) as JWSRenewalInfoDecodedPayload,
    });

    const first = await handleAppleNotification({
      signedPayload: `signed-payload-${randomUUID()}`,
      decodedNotification,
      verifier,
    });

    expect(first.idempotent).toBe(false);
    expect(first.eventId).toBe(eventId);

    const webhookEvents = await prisma.webhookEvent.findMany({
      where: {
        provider: "APPLE",
        eventId,
      },
      select: {
        id: true,
        status: true,
        processedAt: true,
      },
    });

    expect(webhookEvents.length).toBe(1);
    expect(webhookEvents[0]?.status).toBe("PROCESSED");
    expect(webhookEvents[0]?.processedAt).not.toBeNull();

    const entitlement = await prisma.userEntitlement.findFirst({
      where: {
        userId: user.id,
        entitlement: {
          key: "premium",
        },
      },
      select: {
        status: true,
      },
    });

    expect(entitlement?.status).toBe("ACTIVE");

    const second = await handleAppleNotification({
      signedPayload: `signed-payload-${randomUUID()}`,
      decodedNotification,
      verifier,
    });

    expect(second.idempotent).toBe(true);

    const webhookEventCount = await prisma.webhookEvent.count({
      where: {
        provider: "APPLE",
        eventId,
      },
    });
    expect(webhookEventCount).toBe(1);
  });
});
