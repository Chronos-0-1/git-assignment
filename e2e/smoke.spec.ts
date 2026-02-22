import { expect, test } from "@playwright/test";
import { escapeRegExp, fetchPublicArticle, getE2EBackendUrl } from "./helpers";

test.describe("smoke: backend and web shell", () => {
  test("backend health responds with data.ok=true", async ({ request }) => {
    const response = await request.get(`${getE2EBackendUrl()}/api/health`);
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as { data?: { ok?: boolean } };
    expect(payload.data?.ok).toBe(true);
  });

  test("backend articles list returns items", async ({ request }) => {
    const response = await request.get(
      `${getE2EBackendUrl()}/api/articles?page=1&pageSize=20&sort=newest`,
    );
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as { items?: unknown[] };
    expect(Array.isArray(payload.items)).toBe(true);
    expect((payload.items ?? []).length).toBeGreaterThan(0);
  });

  test("backend article detail works for at least one slug", async ({ request }) => {
    const article = await fetchPublicArticle(request);
    const response = await request.get(
      `${getE2EBackendUrl()}/api/articles/${encodeURIComponent(article.slug)}`,
    );
    expect(response.status()).toBe(200);

    const payload = (await response.json()) as { data?: { slug?: string; title?: string } };
    expect(payload.data?.slug).toBe(article.slug);
    expect(payload.data?.title).toBe(article.title);
  });

  test("front home/list renders", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByText("TRENDING")).toBeVisible({ timeout: 20_000 });
  });

  test("front can open article detail route for a known slug", async ({ page }) => {
    const article = await fetchPublicArticle(page.request);
    await page.goto("/");
    await expect(page.getByText("TRENDING")).toBeVisible({ timeout: 20_000 });

    await page.goto(`/articles/${encodeURIComponent(article.slug)}`);

    await expect(page).toHaveURL(
      new RegExp(`/articles/${escapeRegExp(article.slug)}$`),
    );
    await expect(
      page.getByRole("button", { name: /오프라인 저장|저장 해제/ }),
    ).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText("글을 불러올 수 없습니다.")).toHaveCount(0);
  });
});
