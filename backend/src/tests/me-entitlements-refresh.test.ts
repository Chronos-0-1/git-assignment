import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as meEntitlementsRoute } from "@/app/api/me/entitlements/route";
import { POST as refreshEntitlementsRoute } from "@/app/api/me/entitlements/refresh/route";

async function signupAndGetSession(prefix: string) {
  const email = `${prefix}-${randomUUID()}@example.com`;
  const request = new Request("http://localhost:3001/api/auth/signup", {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      email,
      password: "Test1234!!",
    }),
  });

  const response = await signupRoute(request, {} as never);
  const body = await response.json();

  expect(response.status).toBe(200);
  return {
    token: String(body.data?.token),
  };
}

describe("/api/me/entitlements refresh", () => {
  beforeEach(() => {
    process.env.REVENUECAT_ENTITLEMENT_ID = "premium";
    process.env.REVENUECAT_MOCK = "1";
    process.env.REVENUECAT_MOCK_ACTIVE = "1";
    process.env.BILLING_REFRESH_MIN_INTERVAL_SEC = "1";
    process.env.BILLING_REFRESH_RATE_LIMIT_PER_HOUR = "100";
    process.env.KILL_BILLING_REFRESH = "0";
  });

  it("returns cached entitlement state and refreshes from RevenueCat mock", async () => {
    const { token } = await signupAndGetSession("ent-refresh");

    const initial = await meEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements", {
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const initialBody = await initial.json();

    expect(initial.status).toBe(200);
    expect(initialBody.data?.isActive).toBe(false);

    const refreshed = await refreshEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements/refresh", {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
        },
      }),
      {} as never,
    );
    const refreshedBody = await refreshed.json();

    expect(refreshed.status).toBe(200);
    expect(refreshedBody.data?.isActive).toBe(true);
    expect(refreshedBody.data?.entitlementId).toBe("premium");
  });

  it("returns 401 when unauthenticated", async () => {
    const response = await refreshEntitlementsRoute(
      new Request("http://localhost:3001/api/me/entitlements/refresh", {
        method: "POST",
      }),
      {} as never,
    );
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });
});
