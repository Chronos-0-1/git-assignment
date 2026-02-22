import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as meEntitlementsRoute } from "@/app/api/me/entitlements/route";
import { prisma } from "@/lib/prisma";

async function signupAndGetSession(prefix: string) {
  const email = `${prefix}-${randomUUID()}@example.com`;
  const signupRequest = new Request("http://localhost:3001/api/auth/signup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email,
      password: "Test1234!!",
    }),
  });

  const response = await signupRoute(signupRequest, {} as never);
  const body = await response.json();

  expect(response.status).toBe(200);

  return {
    userId: String(body.data.user.id),
    token: String(body.data.token),
  };
}

async function ensureApplePremiumSeed(storeProductId: string) {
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

  return { entitlementId: entitlement.id };
}

describe("/api/me/entitlements on-demand reconcile", () => {
  beforeEach(() => {
    process.env.ENTITLEMENTS_SYNC_ENABLED = "1";
    process.env.ENTITLEMENTS_SYNC_MIN_INTERVAL_SECONDS = "3600";
    process.env.ENTITLEMENTS_SYNC_LOCK_SECONDS = "60";
    process.env.ENTITLEMENTS_SYNC_FAIL_BACKOFF_SECONDS = "120";
    process.env.ENTITLEMENTS_SYNC_MAX_CALLS_PER_REQUEST = "3";
    process.env.APPLE_IAP_ENV = "SANDBOX";

    // Force missing Apple credentials so reconcile fails safely and degrades.
    delete process.env.APPLE_IAP_ISSUER_ID;
    delete process.env.APPLE_IAP_KEY_ID;
    delete process.env.APPLE_IAP_PRIVATE_KEY_BASE64;
  });

  it("keeps response stable when sync fails, then applies cooldown on next request", async () => {
    const storeProductId = "com.yourcompany.arte.premium.monthly";
    const { entitlementId } = await ensureApplePremiumSeed(storeProductId);
    const { userId, token } = await signupAndGetSession("reconcile-failure");

    await prisma.userEntitlement.upsert({
      where: {
        userId_entitlementId: {
          userId,
          entitlementId,
        },
      },
      update: {
        status: "ACTIVE",
      },
      create: {
        userId,
        entitlementId,
        status: "ACTIVE",
        startedAt: new Date(),
      },
    });

    await prisma.iapTransaction.create({
      data: {
        platform: "APPLE",
        storeProductId,
        userId,
        status: "VERIFIED",
        originalTransactionId: `orig-${randomUUID()}`,
      },
    });

    const first = await meEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements?legacy=1&sync=1", {
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const firstBody = await first.json();

    expect(first.status).toBe(200);
    expect(firstBody.items?.length).toBeGreaterThanOrEqual(1);
    expect(first.headers.get("x-entitlements-sync")).toBe("attempted");
    expect(first.headers.get("x-entitlements-sync-reason")).toBe("error");

    const second = await meEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements?legacy=1&sync=1", {
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const secondBody = await second.json();

    expect(second.status).toBe(200);
    expect(secondBody.items?.length).toBeGreaterThanOrEqual(1);
    expect(second.headers.get("x-entitlements-sync")).toBe("skipped");
    expect(second.headers.get("x-entitlements-sync-reason")).toBe("cooldown");
  });

  it("skips sync when lock is already held", async () => {
    const storeProductId = "com.yourcompany.arte.premium.monthly";
    const { entitlementId } = await ensureApplePremiumSeed(storeProductId);
    const { userId, token } = await signupAndGetSession("reconcile-lock");

    await prisma.userEntitlement.create({
      data: {
        userId,
        entitlementId,
        status: "ACTIVE",
        startedAt: new Date(),
      },
    });

    await prisma.iapTransaction.create({
      data: {
        platform: "APPLE",
        storeProductId,
        userId,
        status: "VERIFIED",
        originalTransactionId: `orig-lock-${randomUUID()}`,
      },
    });

    await prisma.userEntitlementSyncState.upsert({
      where: { userId },
      update: {
        lockUntil: new Date(Date.now() + 5 * 60 * 1000),
      },
      create: {
        userId,
        lockUntil: new Date(Date.now() + 5 * 60 * 1000),
      },
    });

    const response = await meEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements?legacy=1&sync=1", {
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.items?.length).toBeGreaterThanOrEqual(1);
    expect(response.headers.get("x-entitlements-sync")).toBe("skipped");
    expect(response.headers.get("x-entitlements-sync-reason")).toBe("locked");
  });
});
