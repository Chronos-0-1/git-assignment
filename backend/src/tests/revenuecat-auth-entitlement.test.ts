import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as meSubscriptionRoute } from "@/app/api/me/subscription/route";
import { POST as grantEntitlementRoute } from "@/app/api/admin/entitlements/grant/route";
import { POST as revokeEntitlementRoute } from "@/app/api/admin/entitlements/revoke/route";
import { POST as revenueCatWebhookRoute } from "@/app/api/webhooks/revenuecat/route";
import { prisma } from "@/lib/prisma";

async function signup(prefix: string) {
  const email = `${prefix}-${randomUUID()}@example.com`;
  const response = await signupRoute(
    new Request("http://localhost:3001/api/auth/signup", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        email,
        password: "Test1234!!",
      }),
    }),
    {} as never,
  );

  expect(response.status).toBe(200);
  const body = await response.json();

  return {
    email,
    userId: String(body.data.user.id),
    token: String(body.data.token),
  };
}

describe("consumer auth + subscription entitlement routes", () => {
  beforeEach(() => {
    process.env.REVENUECAT_ENTITLEMENT_ID = "pro";
    process.env.REVENUECAT_WEBHOOK_AUTH = "test-rc-webhook-secret";
  });

  it("returns 401 for /api/me/subscription without session", async () => {
    const response = await meSubscriptionRoute(
      new Request("http://localhost:3001/api/me/subscription", {
        method: "GET",
      }),
      {} as never,
    );

    expect(response.status).toBe(401);
    const body = await response.json();
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("supports admin grant/revoke and exposes status from /api/me/subscription", async () => {
    const account = await signup("subscription-manual");

    const grantResponse = await grantEntitlementRoute(
      new Request("http://localhost:3001/api/admin/entitlements/grant", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        },
        body: JSON.stringify({
          email: account.email,
          entitlementId: "pro",
        }),
      }),
      {} as never,
    );

    expect(grantResponse.status).toBe(200);

    const activeSubscriptionResponse = await meSubscriptionRoute(
      new Request("http://localhost:3001/api/me/subscription", {
        method: "GET",
        headers: {
          authorization: `Bearer ${account.token}`,
        },
      }),
      {} as never,
    );

    expect(activeSubscriptionResponse.status).toBe(200);
    const activeBody = await activeSubscriptionResponse.json();
    expect(activeBody.data.isPro).toBe(true);
    expect(activeBody.data.source).toBe("manual");

    const revokeResponse = await revokeEntitlementRoute(
      new Request("http://localhost:3001/api/admin/entitlements/revoke", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.ADMIN_API_KEY}`,
        },
        body: JSON.stringify({
          email: account.email,
          entitlementId: "pro",
        }),
      }),
      {} as never,
    );

    expect(revokeResponse.status).toBe(200);

    const revokedSubscriptionResponse = await meSubscriptionRoute(
      new Request("http://localhost:3001/api/me/subscription", {
        method: "GET",
        headers: {
          authorization: `Bearer ${account.token}`,
        },
      }),
      {} as never,
    );

    expect(revokedSubscriptionResponse.status).toBe(200);
    const revokedBody = await revokedSubscriptionResponse.json();
    expect(revokedBody.data.isPro).toBe(false);
  });

  it("keeps webhook idempotent and enqueues one sync job per app_user_id", async () => {
    const account = await signup("subscription-webhook");
    const eventId = `rc_evt_${randomUUID()}`;
    const expirationAtMs = Date.now() + 24 * 60 * 60 * 1000;

    const request = () =>
      new Request("http://localhost:3001/api/webhooks/revenuecat", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.REVENUECAT_WEBHOOK_AUTH}`,
        },
        body: JSON.stringify({
          api_version: "1.0",
          event: {
            id: eventId,
            type: "INITIAL_PURCHASE",
            app_user_id: `u_${account.userId}`,
            entitlement_ids: ["pro"],
            expiration_at_ms: expirationAtMs,
            event_timestamp_ms: Date.now(),
            store: "APP_STORE",
          },
        }),
      });

    const firstResponse = await revenueCatWebhookRoute(request(), {} as never);
    const secondResponse = await revenueCatWebhookRoute(request(), {} as never);

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const firstBody = await firstResponse.json();
    const secondBody = await secondResponse.json();
    expect(firstBody.data.ok).toBe(true);
    expect(firstBody.data.duplicate).toBe(false);
    expect(secondBody.data.ok).toBe(true);
    expect(secondBody.data.duplicate).toBe(true);

    const webhookRows = await prisma.webhookEvent.findMany({
      where: {
        provider: "revenuecat",
        eventId,
      },
      select: {
        id: true,
      },
    });
    expect(webhookRows.length).toBe(1);

    const syncJob = await prisma.subscriptionSyncJob.findUnique({
      where: {
        provider_appUserId: {
          provider: "revenuecat",
          appUserId: `u_${account.userId}`,
        },
      },
      select: {
        status: true,
        attempts: true,
      },
    });

    expect(syncJob).not.toBeNull();
    expect(syncJob?.attempts).toBe(0);
    expect(["pending", "done", "error", "processing"]).toContain(syncJob?.status);
  });
});
