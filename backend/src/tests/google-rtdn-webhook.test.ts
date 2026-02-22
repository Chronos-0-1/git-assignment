import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as googleRtdnRoute } from "@/app/api/webhooks/google/rtdn/route";
import { prisma } from "@/lib/prisma";

function makePubSubBody(payload: Record<string, unknown>, messageId?: string) {
  return JSON.stringify({
    message: {
      data: Buffer.from(JSON.stringify(payload), "utf8").toString("base64"),
      messageId: messageId ?? `msg-${randomUUID()}`,
    },
    subscription: "projects/test-project/subscriptions/rtdn-subscription",
  });
}

function makeRequest(
  body: string,
  options?: {
    authHeader?: string;
  },
) {
  const headers = new Headers({
    "content-type": "application/json",
  });

  if (options?.authHeader) {
    headers.set("authorization", options.authHeader);
  }

  return new Request("http://localhost:3001/api/webhooks/google/rtdn", {
    method: "POST",
    headers,
    body,
  });
}

async function ensureGoogleProductSeed(storeProductId: string) {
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
        platform: "GOOGLE",
        storeProductId,
      },
    },
    update: {
      active: true,
      productType: "SUBSCRIPTION",
      title: "Google Premium Monthly",
      description: "Google subscription product",
    },
    create: {
      key: `google-premium-${randomUUID()}`,
      platform: "GOOGLE",
      storeProductId,
      productType: "SUBSCRIPTION",
      title: "Google Premium Monthly",
      description: "Google subscription product",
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
}

describe("Google RTDN webhook", () => {
  beforeEach(() => {
    process.env.APP_ENV = "development";
    process.env.GOOGLE_RTDN_REQUIRE_AUTH = "1";
    process.env.GOOGLE_RTDN_DEV_NO_EXTERNAL_CALLS = "0";
    process.env.GOOGLE_PLAY_PACKAGE_NAME =
      process.env.GOOGLE_PLAY_PACKAGE_NAME ?? "com.yourcompany.arte";
  });

  it("returns 400 when message payload is missing", async () => {
    process.env.GOOGLE_RTDN_REQUIRE_AUTH = "0";

    const response = await googleRtdnRoute(
      makeRequest(JSON.stringify({})),
      {} as never,
    );
    const body = await response.json();

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("returns 401 when auth is required but authorization header is missing", async () => {
    const response = await googleRtdnRoute(
      makeRequest(
        makePubSubBody({
          packageName: "com.yourcompany.arte",
          testNotification: {},
        }),
      ),
      {} as never,
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("processes testNotification idempotently when auth check is disabled in development", async () => {
    const eventId = `msg-google-test-${randomUUID()}`;
    process.env.GOOGLE_RTDN_REQUIRE_AUTH = "0";

    const firstResponse = await googleRtdnRoute(
      makeRequest(
        makePubSubBody(
          {
            packageName: "com.yourcompany.arte",
            testNotification: {},
          },
          eventId,
        ),
      ),
      {} as never,
    );
    const firstBody = await firstResponse.json();

    expect(firstResponse.status).toBe(200);
    expect(firstBody.data?.ok).toBe(true);
    expect(firstBody.data?.deduped).toBe(false);

    const secondResponse = await googleRtdnRoute(
      makeRequest(
        makePubSubBody(
          {
            packageName: "com.yourcompany.arte",
            testNotification: {},
          },
          eventId,
        ),
      ),
      {} as never,
    );
    const secondBody = await secondResponse.json();

    expect(secondResponse.status).toBe(200);
    expect(secondBody.data?.ok).toBe(true);
    expect(secondBody.data?.deduped).toBe(true);

    const events = await prisma.webhookEvent.findMany({
      where: {
        provider: "GOOGLE",
        eventId,
      },
      select: {
        status: true,
        processedAt: true,
      },
    });

    expect(events).toHaveLength(1);
    expect(events[0]?.status).toBe("PROCESSED");
    expect(events[0]?.processedAt).not.toBeNull();
  });

  it("updates user entitlement from subscriptionNotification in dev no-external mode", async () => {
    process.env.GOOGLE_RTDN_REQUIRE_AUTH = "0";
    process.env.GOOGLE_RTDN_DEV_NO_EXTERNAL_CALLS = "1";

    const storeProductId = "premium_monthly";
    const purchaseToken = `token-${randomUUID()}`;
    await ensureGoogleProductSeed(storeProductId);

    const user = await prisma.user.create({
      data: {
        email: `google-rtdn-${randomUUID()}@example.com`,
      },
      select: { id: true },
    });

    await prisma.iapTransaction.create({
      data: {
        platform: "GOOGLE",
        storeProductId,
        purchaseToken,
        userId: user.id,
        status: "VERIFIED",
      },
      select: { id: true },
    });

    const eventId = `msg-google-subscription-${randomUUID()}`;
    const response = await googleRtdnRoute(
      makeRequest(
        makePubSubBody(
          {
            packageName: "com.yourcompany.arte",
            subscriptionNotification: {
              version: "1.0",
              notificationType: 4,
              purchaseToken,
              subscriptionId: storeProductId,
            },
          },
          eventId,
        ),
      ),
      {} as never,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.data?.ok).toBe(true);
    expect(body.data?.deduped).toBe(false);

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

    const transaction = await prisma.iapTransaction.findFirst({
      where: {
        platform: "GOOGLE",
        purchaseToken,
      },
      select: {
        status: true,
      },
    });

    expect(transaction?.status).toBe("WEBHOOK_VERIFIED");
  });
});
