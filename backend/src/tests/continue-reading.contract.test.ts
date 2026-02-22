import { ArticleStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { POST as postReadingTelemetry } from "@/app/api/telemetry/reading/route";
import { GET as getContinueReading } from "@/app/api/reading/continue/route";
import { POST as postClearReading } from "@/app/api/reading/clear/route";

describe("continue reading v1 contract", () => {
  it("returns in-progress article items and clears them", async () => {
    const clientId = `continue-client-${Date.now().toString(36)}-abcd1234`;
    const sourceArticle = await prisma.article.findFirst({
      where: { status: ArticleStatus.PUBLISHED },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      select: { slug: true },
    });
    expect(sourceArticle?.slug).toBeTruthy();

    const telemetryResponse = await postReadingTelemetry(
      new Request("http://localhost:3001/api/telemetry/reading", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-client-id": clientId,
        },
        body: JSON.stringify({
          slug: sourceArticle?.slug,
          event: "progress",
          progress: 0.42,
        }),
      }),
      {} as never,
    );
    expect(telemetryResponse.status).toBe(200);

    const continueResponse = await getContinueReading(
      new Request("http://localhost:3001/api/reading/continue?limit=5", {
        method: "GET",
        headers: {
          "x-client-id": clientId,
        },
      }),
      {} as never,
    );
    const continueBody = (await continueResponse.json()) as {
      items?: Array<{ article?: { slug?: string }; progress?: number }>;
    };
    expect(continueResponse.status).toBe(200);
    expect(Array.isArray(continueBody.items)).toBe(true);
    expect(
      continueBody.items?.some(
        (item) =>
          item.article?.slug === sourceArticle?.slug &&
          typeof item.progress === "number" &&
          item.progress >= 0.4,
      ),
    ).toBe(true);

    const clearResponse = await postClearReading(
      new Request("http://localhost:3001/api/reading/clear", {
        method: "POST",
        headers: {
          "x-client-id": clientId,
        },
      }),
      {} as never,
    );
    expect(clearResponse.status).toBe(200);

    const afterClearResponse = await getContinueReading(
      new Request("http://localhost:3001/api/reading/continue?limit=5", {
        method: "GET",
        headers: {
          "x-client-id": clientId,
        },
      }),
      {} as never,
    );
    const afterClearBody = (await afterClearResponse.json()) as { items?: unknown[] };
    expect(afterClearResponse.status).toBe(200);
    expect(Array.isArray(afterClearBody.items)).toBe(true);
    expect(afterClearBody.items?.length).toBe(0);
  });
});
