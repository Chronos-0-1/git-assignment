import { expect, test } from "@playwright/test";
import { createUserSession, getE2EBackendUrl } from "./helpers";

type SubscriptionPayload = {
  data?: {
    isPro?: boolean;
  };
};

type AdminExchangePayload = {
  data?: {
    token?: string;
  };
};

const ADMIN_API_KEY = process.env.E2E_ADMIN_API_KEY?.trim() || "";
const ENTITLEMENT_ID = process.env.E2E_ENTITLEMENT_ID?.trim() || "premium";

test.describe("subscription smoke (admin grant)", () => {
  test("admin can grant entitlement and flip /api/me/subscription", async ({
    request,
  }) => {
    test.skip(!ADMIN_API_KEY, "E2E_ADMIN_API_KEY is not configured.");

    const backendBaseUrl = getE2EBackendUrl();
    const user = await createUserSession(request);

    const beforeResponse = await request.get(`${backendBaseUrl}/api/me/subscription`, {
      headers: {
        authorization: `Bearer ${user.token}`,
      },
    });
    expect(beforeResponse.status()).toBe(200);
    const beforePayload = (await beforeResponse.json()) as SubscriptionPayload;
    expect(beforePayload.data?.isPro).toBe(false);

    const exchangeResponse = await request.post(
      `${backendBaseUrl}/api/admin/auth/exchange`,
      {
        headers: {
          authorization: `Bearer ${ADMIN_API_KEY}`,
        },
      },
    );
    expect(exchangeResponse.status()).toBe(200);
    const exchangePayload = (await exchangeResponse.json()) as AdminExchangePayload;
    const adminSessionToken = exchangePayload.data?.token?.trim();
    expect(adminSessionToken).toBeTruthy();

    const adminSummaryResponse = await request.get(
      `${backendBaseUrl}/api/admin/ops/summary`,
      {
        headers: {
          authorization: `Bearer ${adminSessionToken}`,
        },
      },
    );
    expect(adminSummaryResponse.status()).toBe(200);

    const grantResponse = await request.post(
      `${backendBaseUrl}/api/admin/entitlements/grant`,
      {
        headers: {
          authorization: `Bearer ${adminSessionToken}`,
          "content-type": "application/json",
        },
        data: {
          email: user.email,
          entitlementId: ENTITLEMENT_ID,
        },
      },
    );
    expect(grantResponse.status()).toBe(200);

    const afterResponse = await request.get(`${backendBaseUrl}/api/me/subscription`, {
      headers: {
        authorization: `Bearer ${user.token}`,
      },
    });
    expect(afterResponse.status()).toBe(200);
    const afterPayload = (await afterResponse.json()) as SubscriptionPayload;
    expect(afterPayload.data?.isPro).toBe(true);

    const logoutResponse = await request.post(`${backendBaseUrl}/api/admin/auth/logout`, {
      headers: {
        authorization: `Bearer ${adminSessionToken}`,
      },
    });
    expect(logoutResponse.status()).toBe(200);
  });
});
