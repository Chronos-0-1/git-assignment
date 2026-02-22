import { ArticleStatus } from "@prisma/client";
import { describe, expect, it } from "vitest";
import { POST as createPreviewLinkRoute } from "@/app/api/admin/articles/[id]/preview-link/route";
import { PUT as scheduleArticleRoute } from "@/app/api/admin/articles/[id]/schedule/route";
import { GET as previewArticleRoute } from "@/app/api/preview/articles/[slug]/route";
import { POST as publishDueInternalCronRoute } from "@/app/api/internal/cron/publish-due/route";
import { prisma } from "@/lib/prisma";
import { hashPreviewToken } from "@/security/previewToken";

function randomSlug(prefix: string) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

describe("preview + scheduled publishing v1 contract", () => {
  it("creates hashed preview token and revokes previous token", async () => {
    process.env.PUBLIC_WEB_ORIGIN = "https://app.example.com";

    const article = await prisma.article.create({
      data: {
        slug: randomSlug("preview-token"),
        title: "Preview token contract test",
        status: ArticleStatus.DRAFT,
      },
      select: { id: true, slug: true },
    });

    const createRequest = () =>
      new Request(
        `http://localhost:3001/api/admin/articles/${encodeURIComponent(article.slug)}/preview-link`,
        {
          method: "POST",
          headers: {
            authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
          },
        },
      );

    const firstResponse = await createPreviewLinkRoute(createRequest(), {
      params: Promise.resolve({ id: article.slug }),
    });
    const firstBody = (await firstResponse.json()) as { data?: { url?: string } };

    const secondResponse = await createPreviewLinkRoute(createRequest(), {
      params: Promise.resolve({ id: article.slug }),
    });
    const secondBody = (await secondResponse.json()) as { data?: { url?: string } };

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);

    const firstUrl = firstBody.data?.url ?? "";
    const secondUrl = secondBody.data?.url ?? "";

    const firstToken = new URL(firstUrl).searchParams.get("token") ?? "";
    const secondToken = new URL(secondUrl).searchParams.get("token") ?? "";

    expect(firstUrl.startsWith("https://app.example.com/preview/articles/")).toBe(true);
    expect(secondUrl.startsWith("https://app.example.com/preview/articles/")).toBe(true);
    expect(firstToken).not.toBe("");
    expect(secondToken).not.toBe("");
    expect(firstToken).not.toBe(secondToken);

    const rows = await prisma.articlePreviewToken.findMany({
      where: { articleId: article.id },
      orderBy: [{ createdAt: "asc" }],
      select: {
        tokenHash: true,
        revokedAt: true,
      },
    });

    expect(rows).toHaveLength(2);
    expect(rows[0]?.tokenHash).toBe(hashPreviewToken(firstToken));
    expect(rows[1]?.tokenHash).toBe(hashPreviewToken(secondToken));
    expect(rows[0]?.revokedAt).not.toBeNull();
    expect(rows[1]?.revokedAt).toBeNull();
  });

  it("returns 401 when preview token is missing and 403 when invalid", async () => {
    const slug = randomSlug("preview-access");
    await prisma.article.create({
      data: {
        slug,
        title: "Preview access contract test",
        status: ArticleStatus.DRAFT,
      },
      select: { id: true },
    });

    const missingTokenResponse = await previewArticleRoute(
      new Request(`http://localhost:3001/api/preview/articles/${encodeURIComponent(slug)}`),
      {
        params: Promise.resolve({ slug }),
      },
    );
    const missingBody = (await missingTokenResponse.json()) as { error?: { code?: string } };

    expect(missingTokenResponse.status).toBe(401);
    expect(missingBody.error?.code).toBe("UNAUTHORIZED");

    const invalidTokenResponse = await previewArticleRoute(
      new Request(
        `http://localhost:3001/api/preview/articles/${encodeURIComponent(slug)}?token=invalid-token`,
      ),
      {
        params: Promise.resolve({ slug }),
      },
    );
    const invalidBody = (await invalidTokenResponse.json()) as { error?: { code?: string } };

    expect(invalidTokenResponse.status).toBe(403);
    expect(invalidBody.error?.code).toBe("FORBIDDEN");
  });

  it("supports schedule clear with PUT and publishes due via internal cron endpoint", async () => {
    process.env.CRON_SECRET = "test-cron-secret";

    const slug = randomSlug("schedule-contract");
    const article = await prisma.article.create({
      data: {
        slug,
        title: "Schedule contract test",
        status: ArticleStatus.DRAFT,
      },
      select: { id: true },
    });

    const scheduleAt = new Date(Date.now() - 5 * 60 * 1000).toISOString();

    const scheduleResponse = await scheduleArticleRoute(
      new Request(`http://localhost:3001/api/admin/articles/${encodeURIComponent(slug)}/schedule`, {
        method: "PUT",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ scheduledAt: scheduleAt }),
      }),
      {
        params: Promise.resolve({ id: slug }),
      },
    );
    const scheduleBody = (await scheduleResponse.json()) as { data?: { status?: string } };

    expect(scheduleResponse.status).toBe(200);
    expect(scheduleBody.data?.status).toBe("scheduled");

    const unauthorizedCronResponse = await publishDueInternalCronRoute(
      new Request("http://localhost:3001/api/internal/cron/publish-due", {
        method: "POST",
      }),
      {} as never,
    );
    expect(unauthorizedCronResponse.status).toBe(401);

    const cronResponse = await publishDueInternalCronRoute(
      new Request("http://localhost:3001/api/internal/cron/publish-due", {
        method: "POST",
        headers: {
          "x-cron-secret": "test-cron-secret",
        },
      }),
      {} as never,
    );
    const cronBody = (await cronResponse.json()) as {
      data?: { ok?: boolean; processed?: number };
    };

    expect(cronResponse.status).toBe(200);
    expect(cronBody.data?.ok).toBe(true);
    expect((cronBody.data?.processed ?? 0) >= 1).toBe(true);

    const published = await prisma.article.findUnique({
      where: { id: article.id },
      select: {
        status: true,
        scheduledAt: true,
        publishedAt: true,
      },
    });

    expect(published?.status).toBe(ArticleStatus.PUBLISHED);
    expect(published?.scheduledAt).toBeNull();
    expect(published?.publishedAt).not.toBeNull();

    const clearResponse = await scheduleArticleRoute(
      new Request(`http://localhost:3001/api/admin/articles/${encodeURIComponent(slug)}/schedule`, {
        method: "PUT",
        headers: {
          authorization: `Bearer ${process.env.EDITOR_API_KEY}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({ scheduledAt: null }),
      }),
      {
        params: Promise.resolve({ id: slug }),
      },
    );
    const clearBody = (await clearResponse.json()) as { data?: { status?: string; scheduledAt?: string | null } };

    expect(clearResponse.status).toBe(200);
    expect(clearBody.data?.status).toBe("draft");
    expect(clearBody.data?.scheduledAt).toBeNull();
  });
});
