import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as meEntitlementsRoute } from "@/app/api/me/entitlements/route";
import { POST as iapVerifyRoute } from "@/app/api/iap/verify/route";
import { prisma } from "@/lib/prisma";

async function ensureIapSeed() {
  const entitlement = await prisma.entitlement.upsert({
    where: { key: "premium" },
    update: {
      description: "Premium test entitlement",
    },
    create: {
      key: "premium",
      description: "Premium test entitlement",
    },
    select: { id: true },
  });

  const product = await prisma.iapProduct.upsert({
    where: {
      platform_storeProductId: {
        platform: "GOOGLE",
        storeProductId: "premium_monthly",
      },
    },
    update: {
      active: true,
      productType: "SUBSCRIPTION",
      title: "Premium Monthly",
      description: "Test product",
    },
    create: {
      key: "premium_monthly_google",
      platform: "GOOGLE",
      storeProductId: "premium_monthly",
      productType: "SUBSCRIPTION",
      title: "Premium Monthly",
      description: "Test product",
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

async function signupAndGetToken(prefix: string) {
  const email = `${prefix}-${Date.now()}-${randomUUID()}@example.com`;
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

  const signupResponse = await signupRoute(signupRequest, {} as never);
  const signupBody = await signupResponse.json();

  expect(signupResponse.status).toBe(200);
  expect(typeof signupBody.data?.token).toBe("string");

  return String(signupBody.data?.token);
}

function createVerifyRequest(token: string, purchaseToken: string) {
  return new Request("http://localhost:3001/api/iap/verify", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      platform: "GOOGLE",
      storeProductId: "premium_monthly",
      purchaseToken,
    }),
  });
}

describe("/api/iap/verify", () => {
  beforeEach(async () => {
    process.env.IAP_DEV_BYPASS = "1";
    process.env.APP_ENV = "development";
    await ensureIapSeed();
  });

  it("returns 401 when request is unauthenticated", async () => {
    const request = new Request("http://localhost:3001/api/iap/verify", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        platform: "GOOGLE",
        storeProductId: "premium_monthly",
        purchaseToken: "token-unauthenticated",
      }),
    });

    const response = await iapVerifyRoute(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("grants premium entitlement and is idempotent for same user", async () => {
    const token = await signupAndGetToken("iap-idempotent");
    const purchaseToken = `purchase-${randomUUID()}`;

    const firstResponse = await iapVerifyRoute(
      createVerifyRequest(token, purchaseToken),
      {} as never,
    );
    const firstBody = await firstResponse.json();

    expect(firstResponse.status).toBe(200);
    expect(firstBody.data?.ok).toBe(true);
    expect(firstBody.data?.entitlements?.some((item: { key: string; status: string }) => item.key === "premium" && item.status === "ACTIVE")).toBe(true);
    expect(firstBody.data?.transaction?.status).toBe("VERIFIED");
    expect(firstBody.data?.transaction?.isActive).toBe(true);

    const secondResponse = await iapVerifyRoute(
      createVerifyRequest(token, purchaseToken),
      {} as never,
    );
    const secondBody = await secondResponse.json();

    expect(secondResponse.status).toBe(200);
    expect(secondBody.data?.transaction?.status).toBe("VERIFIED");
    expect(secondBody.data?.transaction?.id).toBe(firstBody.data?.transaction?.id);

    const entitlementResponse = await meEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements?legacy=1", {
        method: "GET",
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const entitlementBody = await entitlementResponse.json();

    expect(entitlementResponse.status).toBe(200);
    expect(entitlementBody.items?.some((item: { key: string; status: string }) => item.key === "premium" && item.status === "ACTIVE")).toBe(true);
  });

  it("returns 409 when a different user reuses the same purchase token", async () => {
    const firstUserToken = await signupAndGetToken("iap-user-a");
    const secondUserToken = await signupAndGetToken("iap-user-b");
    const purchaseToken = `reuse-${randomUUID()}`;

    const firstVerify = await iapVerifyRoute(
      createVerifyRequest(firstUserToken, purchaseToken),
      {} as never,
    );
    expect(firstVerify.status).toBe(200);

    const secondVerify = await iapVerifyRoute(
      createVerifyRequest(secondUserToken, purchaseToken),
      {} as never,
    );
    const body = await secondVerify.json();

    expect(secondVerify.status).toBe(409);
    expect(body.error?.code).toBe("CONFLICT");
  });
});
