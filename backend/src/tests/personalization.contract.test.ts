import { ArticleStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { GET as getRecommendations } from "@/app/api/recommendations/route";
import { POST as postReadingTelemetry } from "@/app/api/telemetry/reading/route";
import {
  GET as getPersonalizationPreference,
  POST as postPersonalizationPreference,
} from "@/app/api/preferences/personalization/route";
import { GET as getAdminRecommendationsPreview } from "@/app/api/admin/recommendations/preview/route";

describe("personalization v1 contract", () => {
  it("stores reading telemetry as no-op-safe and excludes read article from recommendations", async () => {
    const clientId = "test-client-12345678";
    const sourceArticle = await prisma.article.findFirst({
      where: {
        status: ArticleStatus.PUBLISHED,
      },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: {
        slug: true,
      },
    });

    expect(sourceArticle?.slug).toBeTruthy();

    const telemetryRequest = new Request("http://localhost:3001/api/telemetry/reading", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        slug: sourceArticle?.slug,
        event: "open",
      }),
    });

    const telemetryResponse = await postReadingTelemetry(telemetryRequest, {} as never);
    const telemetryBody = (await telemetryResponse.json()) as {
      data?: { ok?: boolean };
    };

    expect(telemetryResponse.status).toBe(200);
    expect(telemetryBody.data?.ok).toBe(true);

    const recommendationsRequest = new Request(
      "http://localhost:3001/api/recommendations?limit=6",
      {
        method: "GET",
        headers: {
          "x-client-id": clientId,
        },
      },
    );

    const recommendationsResponse = await getRecommendations(recommendationsRequest, {} as never);
    const recommendationsBody = (await recommendationsResponse.json()) as {
      items?: Array<{ slug?: string }>;
    };

    expect(recommendationsResponse.status).toBe(200);
    expect(Array.isArray(recommendationsBody.items)).toBe(true);

    if (sourceArticle?.slug) {
      expect(
        recommendationsBody.items?.some((item) => item.slug === sourceArticle.slug),
      ).toBe(false);
    }
  });

  it("returns BAD_REQUEST for invalid recommendations query", async () => {
    const request = new Request("http://localhost:3001/api/recommendations?limit=999", {
      method: "GET",
      headers: {
        "x-client-id": "test-client-12345678",
      },
    });

    const response = await getRecommendations(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(400);
    expect(body.error?.code).toBe("BAD_REQUEST");
  });

  it("supports subject-level personalization opt-out", async () => {
    const clientId = `test-client-optout-${Date.now().toString(36)}`;

    const initialGetRequest = new Request(
      "http://localhost:3001/api/preferences/personalization",
      {
        method: "GET",
        headers: {
          "x-client-id": clientId,
        },
      },
    );

    const initialGetResponse = await getPersonalizationPreference(initialGetRequest, {} as never);
    const initialGetBody = (await initialGetResponse.json()) as {
      data?: { optOut?: boolean };
    };
    expect(initialGetResponse.status).toBe(200);
    expect(initialGetBody.data?.optOut).toBe(false);

    const optOutRequest = new Request("http://localhost:3001/api/preferences/personalization", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-client-id": clientId,
      },
      body: JSON.stringify({
        optOut: true,
      }),
    });

    const optOutResponse = await postPersonalizationPreference(optOutRequest, {} as never);
    const optOutBody = (await optOutResponse.json()) as {
      data?: { ok?: boolean };
    };
    expect(optOutResponse.status).toBe(200);
    expect(optOutBody.data?.ok).toBe(true);

    const recommendationsRequest = new Request(
      "http://localhost:3001/api/recommendations?limit=6",
      {
        method: "GET",
        headers: {
          "x-client-id": clientId,
        },
      },
    );

    const recommendationsResponse = await getRecommendations(recommendationsRequest, {} as never);
    const recommendationsBody = (await recommendationsResponse.json()) as {
      items?: unknown[];
    };

    expect(recommendationsResponse.status).toBe(200);
    expect(Array.isArray(recommendationsBody.items)).toBe(true);
    expect(recommendationsBody.items?.length).toBe(0);
  });

  it("returns 401 for admin recommendations preview without auth", async () => {
    const request = new Request(
      "http://localhost:3001/api/admin/recommendations/preview?subjectType=client&subjectId=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa&limit=5",
      {
        method: "GET",
      },
    );

    const response = await getAdminRecommendationsPreview(request, {} as never);
    const body = (await response.json()) as {
      error?: { code?: string };
    };

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });
});
