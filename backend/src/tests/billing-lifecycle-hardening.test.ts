import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as signupRoute } from "@/app/api/auth/signup/route";
import { GET as adminBillingRoute } from "@/app/api/admin/billing/users/[userId]/route";
import { POST as reconcileRoute } from "@/app/api/internal/cron/billing-reconcile/route";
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
    userId: String(body.data.user.id),
  };
}

describe("billing lifecycle hardening", () => {
  beforeEach(() => {
    process.env.REVENUECAT_ENTITLEMENT_ID = "premium";
    process.env.REVENUECAT_WEBHOOK_AUTH = "test-rc-webhook-secret";
    process.env.REVENUECAT_MOCK = "1";
    process.env.REVENUECAT_MOCK_ACTIVE = "1";
    process.env.REVENUECAT_MOCK_PRODUCT_ID = "mock.premium.monthly";
    process.env.REVENUECAT_MOCK_STORE = "APP_STORE";
    process.env.CRON_SECRET = "test-cron-secret";
    process.env.KILL_BILLING_RECONCILE = "0";
    process.env.BILLING_RECONCILE_BATCH_SIZE = "200";
    process.env.BILLING_RECONCILE_STALE_HOURS = "1";
    process.env.BILLING_RECONCILE_GRACE_MIN = "0";
  });

  it("converges webhook via RevenueCat REST and keeps duplicate idempotent", async () => {
    const account = await signup("billing-webhook-converge");
    const eventId = `rc_evt_${randomUUID()}`;

    const requestFactory = () =>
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
            type: "CANCELLATION",
            app_user_id: `u_${account.userId}`,
            entitlement_ids: ["premium"],
            event_timestamp_ms: Date.now(),
          },
        }),
      });

    const first = await revenueCatWebhookRoute(requestFactory(), {} as never);
    const second = await revenueCatWebhookRoute(requestFactory(), {} as never);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);

    const firstBody = await first.json();
    const secondBody = await second.json();

    expect(firstBody.data?.duplicate).toBe(false);
    expect(firstBody.data?.synced).toBe(true);
    expect(secondBody.data?.duplicate).toBe(true);

    const webhookRows = await prisma.webhookEvent.findMany({
      where: {
        provider: "revenuecat",
        eventId,
      },
      select: {
        id: true,
        status: true,
      },
    });

    expect(webhookRows).toHaveLength(1);
    expect(webhookRows[0].status).toBe("PROCESSED");

    const state = await prisma.subscriptionEntitlement.findUnique({
      where: {
        appUserId_entitlementId: {
          appUserId: `u_${account.userId}`,
          entitlementId: "premium",
        },
      },
      select: {
        active: true,
        source: true,
      },
    });

    expect(state?.active).toBe(true);
    expect(state?.source).toBe("webhook");

    const timeline = await prisma.billingEvent.findMany({
      where: {
        provider: "revenuecat",
        source: "webhook",
        providerEventId: eventId,
      },
      select: {
        id: true,
      },
    });

    expect(timeline).toHaveLength(1);
  });

  it("reconcile cron converges expired active entitlement to inactive", async () => {
    const account = await signup("billing-reconcile");

    await prisma.subscriptionEntitlement.upsert({
      where: {
        appUserId_entitlementId: {
          appUserId: `u_${account.userId}`,
          entitlementId: "premium",
        },
      },
      create: {
        appUserId: `u_${account.userId}`,
        entitlementId: "premium",
        active: true,
        expiresAt: new Date(Date.now() - 10 * 60 * 1000),
        source: "webhook",
        lastSyncedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
      },
      update: {
        active: true,
        expiresAt: new Date(Date.now() - 10 * 60 * 1000),
        source: "webhook",
        lastSyncedAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
      },
    });

    process.env.REVENUECAT_MOCK_ACTIVE = "0";

    const response = await reconcileRoute(
      new Request("http://localhost:3001/api/internal/cron/billing-reconcile", {
        method: "POST",
        headers: {
          "x-cron-secret": String(process.env.CRON_SECRET),
        },
      }),
      {} as never,
    );

    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.data?.ok).toBe(true);
    expect(body.data?.processed).toBeGreaterThanOrEqual(1);

    const state = await prisma.subscriptionEntitlement.findUnique({
      where: {
        appUserId_entitlementId: {
          appUserId: `u_${account.userId}`,
          entitlementId: "premium",
        },
      },
      select: {
        active: true,
        source: true,
      },
    });

    expect(state?.active).toBe(false);
    expect(state?.source).toBe("reconcile");
  });

  it("returns billing timeline in admin billing debug endpoint", async () => {
    const account = await signup("billing-admin-view");

    await prisma.billingEvent.create({
      data: {
        provider: "revenuecat",
        source: "refresh",
        userId: account.userId,
        rcAppUserId: `u_${account.userId}`,
        eventType: "MANUAL_REFRESH",
        isActive: true,
        entitlementId: "premium",
        note: "test_event",
      },
      select: {
        id: true,
      },
    });

    const unauthorized = await adminBillingRoute(
      new Request(`http://localhost:3001/api/admin/billing/users/${account.userId}`),
      { params: Promise.resolve({ userId: account.userId }) } as never,
    );

    expect(unauthorized.status).toBe(401);

    const authorized = await adminBillingRoute(
      new Request(`http://localhost:3001/api/admin/billing/users/${account.userId}`, {
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
        },
      }),
      { params: Promise.resolve({ userId: account.userId }) } as never,
    );

    expect(authorized.status).toBe(200);
    const body = await authorized.json();
    expect(Array.isArray(body.data?.recentBillingEvents)).toBe(true);
    expect(body.data?.recentBillingEvents.length).toBeGreaterThanOrEqual(1);
  });
});
