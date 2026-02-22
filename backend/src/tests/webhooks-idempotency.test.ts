import crypto from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postWebhook } from "@/app/api/webhooks/[provider]/route";
import { prisma } from "@/lib/prisma";

function signTestWebhook(rawBody: string) {
  return crypto
    .createHmac("sha256", process.env.WEBHOOK_TEST_SECRET!)
    .update(rawBody)
    .digest("hex");
}

describe("webhook signature + idempotency", () => {
  const providerContext = {
    params: Promise.resolve({ provider: "test" }),
  } as never;

  const eventId = "evt-test-idempotency-001";
  const payload = JSON.stringify({
    id: eventId,
    type: "article.updated",
    data: {
      secret: "should-be-redacted",
      slug: "asteroid-city-layered-worlds",
    },
  });

  beforeEach(async () => {
    await prisma.webhookEvent.deleteMany({
      where: {
        provider: "test",
        eventId,
      },
    });
  });

  it("rejects invalid signature", async () => {
    const request = new Request("http://localhost:3001/api/webhooks/test", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-webhook-signature": "invalid",
        "x-webhook-event-id": eventId,
      },
      body: payload,
    });

    const response = await postWebhook(request, providerContext);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("processes one event once even when sent 3 times", async () => {
    const signature = signTestWebhook(payload);

    const requestFactory = () =>
      new Request("http://localhost:3001/api/webhooks/test", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-webhook-signature": signature,
          "x-webhook-event-id": eventId,
        },
        body: payload,
      });

    const response1 = await postWebhook(requestFactory(), providerContext);
    const response2 = await postWebhook(requestFactory(), providerContext);
    const response3 = await postWebhook(requestFactory(), providerContext);

    const body1 = await response1.json();
    const body2 = await response2.json();
    const body3 = await response3.json();

    expect(response1.status).toBeGreaterThanOrEqual(200);
    expect(response1.status).toBeLessThan(300);
    expect(response2.status).toBeGreaterThanOrEqual(200);
    expect(response2.status).toBeLessThan(300);
    expect(response3.status).toBeGreaterThanOrEqual(200);
    expect(response3.status).toBeLessThan(300);

    expect(body1.data?.idempotent).toBe(false);
    expect(body2.data?.idempotent).toBe(true);
    expect(body3.data?.idempotent).toBe(true);

    const rows = await prisma.webhookEvent.findMany({
      where: {
        provider: "test",
        eventId,
      },
      select: {
        id: true,
        status: true,
        payload: true,
        processedAt: true,
      },
    });

    expect(rows).toHaveLength(1);
    expect(rows[0].status).toBe("PROCESSED");
    expect(rows[0].processedAt).not.toBeNull();

    const payloadObject = rows[0].payload as Record<string, unknown>;
    const data = payloadObject.data as Record<string, unknown>;
    expect(data.secret).toBe("[redacted]");
  });
});
