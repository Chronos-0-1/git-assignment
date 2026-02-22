import { ArticleStatus } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { POST as postCronPublish } from "@/app/api/cron/publish-scheduled/route";
import { prisma } from "@/lib/prisma";

const testSlug = "scheduled-cron-test-article";

describe("scheduled publish cron endpoint", () => {
  beforeEach(async () => {
    process.env.CRON_SECRET = "test-cron-secret";

    await prisma.article.deleteMany({
      where: { slug: testSlug },
    });
  });

  it("returns 401 when cron secret is missing", async () => {
    const request = new Request("http://localhost:3001/api/cron/publish-scheduled", {
      method: "POST",
    });

    const response = await postCronPublish(request, {} as never);
    const body = await response.json();

    expect(response.status).toBe(401);
    expect(body.error?.code).toBe("UNAUTHORIZED");
  });

  it("publishes due scheduled articles idempotently", async () => {
    const scheduledAt = new Date(Date.now() - 60_000);

    const created = await prisma.article.create({
      data: {
        slug: testSlug,
        title: "Scheduled publish test",
        status: ArticleStatus.SCHEDULED,
        scheduledAt,
      },
      select: {
        id: true,
      },
    });

    const requestFactory = () =>
      new Request("http://localhost:3001/api/cron/publish-scheduled", {
        method: "POST",
        headers: {
          authorization: `Bearer ${process.env.CRON_SECRET}`,
        },
      });

    const first = await postCronPublish(requestFactory(), {} as never);
    const firstBody = await first.json();
    const second = await postCronPublish(requestFactory(), {} as never);
    const secondBody = await second.json();

    expect(first.status).toBe(200);
    expect(firstBody.data?.publishedCount).toBeGreaterThanOrEqual(1);
    expect(second.status).toBe(200);
    expect(secondBody.data?.publishedCount).toBe(0);

    const article = await prisma.article.findUnique({
      where: { id: created.id },
      select: {
        status: true,
        scheduledAt: true,
        publishedAt: true,
      },
    });

    expect(article?.status).toBe(ArticleStatus.PUBLISHED);
    expect(article?.scheduledAt).toBeNull();
    expect(article?.publishedAt).not.toBeNull();
  });
});
