import { describe, expect, it } from "vitest";
import { POST as postTelemetryEvent } from "@/app/api/telemetry/event/route";
import { GET as getAdminAnalyticsEvents } from "@/app/api/admin/analytics/events/route";
import { GET as getAdminAnalyticsSummary } from "@/app/api/admin/analytics/summary/route";
import { POST as postAnalyticsRetentionCron } from "@/app/api/internal/cron/analytics-retention/route";
import { prisma } from "@/lib/prisma";

function makeClientId(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

describe("analytics telemetry v1 contract", () => {
  it("stores sanitized allowlist payload for allowed event", async () => {
    const clientId = makeClientId("analytics-client");
    const request = new Request("http://localhost:3001/api/telemetry/event", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        name: "article_open",
        properties: {
          slug: "asteroid-city-layered-worlds",
          extra: "DROP_ME",
          token: "DROP_ME_TOKEN",
        },
        context: {
          platform: "ios",
          appVersion: "0.1.0",
          locale: "ko-KR",
          timezone: "Asia/Seoul",
          authorization: "DROP_ME_AUTH",
        },
      }),
    });

    const response = await postTelemetryEvent(request, {} as never);
    const body = (await response.json()) as {
      data?: { ok?: boolean };
    };

    expect(response.status).toBe(200);
    expect(body.data?.ok).toBe(true);

    const stored = await prisma.analyticsEvent.findFirst({
      where: {
        name: "article_open",
      },
      orderBy: [{ occurredAt: "desc" }],
      select: {
        subjectType: true,
        subjectIdHash: true,
        properties: true,
        context: true,
      },
    });

    expect(stored).not.toBeNull();
    expect(stored?.subjectType).toBe("client");
    expect(typeof stored?.subjectIdHash).toBe("string");
    expect(stored?.subjectIdHash?.length).toBe(64);

    const properties = stored?.properties as Record<string, unknown> | null | undefined;
    expect(properties?.slug).toBe("asteroid-city-layered-worlds");
    expect(properties?.extra).toBeUndefined();
    expect(properties?.token).toBeUndefined();

    const context = stored?.context as Record<string, unknown> | null | undefined;
    expect(context?.platform).toBe("ios");
    expect(context?.appVersion).toBe("0.1.0");
    expect(context?.locale).toBe("ko-KR");
    expect(context?.timezone).toBe("Asia/Seoul");
    expect(context?.authorization).toBeUndefined();
  });

  it("skips unknown event names with ok response", async () => {
    const clientId = makeClientId("analytics-unknown");
    const beforeCount = await prisma.analyticsEvent.count();

    const request = new Request("http://localhost:3001/api/telemetry/event", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        name: "unknown_event_name",
        properties: {
          foo: "bar",
        },
      }),
    });

    const response = await postTelemetryEvent(request, {} as never);
    const body = (await response.json()) as {
      data?: { ok?: boolean };
    };

    const afterCount = await prisma.analyticsEvent.count();
    expect(response.status).toBe(200);
    expect(body.data?.ok).toBe(true);
    expect(afterCount).toBe(beforeCount);
  });

  it("returns 400 for invalid payload", async () => {
    const request = new Request("http://localhost:3001/api/telemetry/event", {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        properties: {
          slug: "missing-name",
        },
      }),
    });

    const response = await postTelemetryEvent(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("applies rate limit with no-op response", async () => {
    const previousLimit = process.env.RATE_LIMIT_ANALYTICS_EVENT_PER_10M;
    process.env.RATE_LIMIT_ANALYTICS_EVENT_PER_10M = "1";

    const clientId = makeClientId("analytics-rate");
    const beforeCount = await prisma.analyticsEvent.count({
      where: {
        name: "paywall_view",
      },
    });

    try {
      const requestBody = JSON.stringify({
        name: "paywall_view",
        properties: {
          source: "test",
        },
      });

      const first = await postTelemetryEvent(
        new Request("http://localhost:3001/api/telemetry/event", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-client-id": clientId,
          },
          body: requestBody,
        }),
        {} as never,
      );
      const second = await postTelemetryEvent(
        new Request("http://localhost:3001/api/telemetry/event", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-client-id": clientId,
          },
          body: requestBody,
        }),
        {} as never,
      );

      const firstBody = (await first.json()) as { data?: { ok?: boolean } };
      const secondBody = (await second.json()) as { data?: { ok?: boolean } };
      const afterCount = await prisma.analyticsEvent.count({
        where: {
          name: "paywall_view",
        },
      });

      expect(first.status).toBe(200);
      expect(second.status).toBe(200);
      expect(firstBody.data?.ok).toBe(true);
      expect(secondBody.data?.ok).toBe(true);
      expect(afterCount).toBe(beforeCount + 1);
    } finally {
      if (previousLimit === undefined) {
        delete process.env.RATE_LIMIT_ANALYTICS_EVENT_PER_10M;
      } else {
        process.env.RATE_LIMIT_ANALYTICS_EVENT_PER_10M = previousLimit;
      }
    }
  });

  it("enforces admin analytics auth and allows editor", async () => {
    const unauthorizedRequest = new Request(
      "http://localhost:3001/api/admin/analytics/events?page=1&pageSize=20",
      {
        method: "GET",
      },
    );
    const unauthorizedResponse = await getAdminAnalyticsEvents(
      unauthorizedRequest,
      {} as never,
    );
    const unauthorizedBody = (await unauthorizedResponse.json()) as {
      error?: { code?: string };
    };

    expect(unauthorizedResponse.status).toBe(401);
    expect(unauthorizedBody.error?.code).toBe("UNAUTHORIZED");

    const editorEventsRequest = new Request(
      "http://localhost:3001/api/admin/analytics/events?page=1&pageSize=20",
      {
        method: "GET",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
        },
      },
    );
    const editorEventsResponse = await getAdminAnalyticsEvents(
      editorEventsRequest,
      {} as never,
    );
    const editorEventsBody = (await editorEventsResponse.json()) as {
      items?: unknown[];
      pageInfo?: { page?: number; pageSize?: number };
    };

    expect(editorEventsResponse.status).toBe(200);
    expect(Array.isArray(editorEventsBody.items)).toBe(true);
    expect(editorEventsBody.pageInfo?.page).toBe(1);
    expect(editorEventsBody.pageInfo?.pageSize).toBe(20);

    const editorSummaryRequest = new Request(
      "http://localhost:3001/api/admin/analytics/summary",
      {
        method: "GET",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
        },
      },
    );
    const editorSummaryResponse = await getAdminAnalyticsSummary(
      editorSummaryRequest,
      {} as never,
    );
    const editorSummaryBody = (await editorSummaryResponse.json()) as {
      data?: { total?: number; byName?: unknown[]; byDay?: unknown[] };
    };

    expect(editorSummaryResponse.status).toBe(200);
    expect(typeof editorSummaryBody.data?.total).toBe("number");
    expect(Array.isArray(editorSummaryBody.data?.byName)).toBe(true);
    expect(Array.isArray(editorSummaryBody.data?.byDay)).toBe(true);
  });

  it("protects retention cron with secret and deletes expired events", async () => {
    const previousCronSecret = process.env.CRON_SECRET;
    const previousRetentionDays = process.env.ANALYTICS_RETENTION_DAYS;
    process.env.CRON_SECRET = "analytics-retention-test-secret";
    process.env.ANALYTICS_RETENTION_DAYS = "30";

    const oldOccurredAt = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000);
    const oldEvent = await prisma.analyticsEvent.create({
      data: {
        name: "app_open",
        occurredAt: oldOccurredAt,
      },
      select: {
        id: true,
      },
    });

    try {
      const unauthorizedResponse = await postAnalyticsRetentionCron(
        new Request("http://localhost:3001/api/internal/cron/analytics-retention", {
          method: "POST",
        }),
        {} as never,
      );
      const unauthorizedBody = (await unauthorizedResponse.json()) as {
        error?: { code?: string };
      };

      expect(unauthorizedResponse.status).toBe(401);
      expect(unauthorizedBody.error?.code).toBe("UNAUTHORIZED");

      const authorizedResponse = await postAnalyticsRetentionCron(
        new Request("http://localhost:3001/api/internal/cron/analytics-retention", {
          method: "POST",
          headers: {
            "x-cron-secret": "analytics-retention-test-secret",
          },
        }),
        {} as never,
      );
      const authorizedBody = (await authorizedResponse.json()) as {
        data?: { ok?: boolean; deleted?: number };
      };

      expect(authorizedResponse.status).toBe(200);
      expect(authorizedBody.data?.ok).toBe(true);
      expect(typeof authorizedBody.data?.deleted).toBe("number");

      const shouldBeDeleted = await prisma.analyticsEvent.findUnique({
        where: { id: oldEvent.id },
        select: { id: true },
      });
      expect(shouldBeDeleted).toBeNull();
    } finally {
      if (previousCronSecret === undefined) {
        delete process.env.CRON_SECRET;
      } else {
        process.env.CRON_SECRET = previousCronSecret;
      }
      if (previousRetentionDays === undefined) {
        delete process.env.ANALYTICS_RETENTION_DAYS;
      } else {
        process.env.ANALYTICS_RETENTION_DAYS = previousRetentionDays;
      }
    }
  });
});

