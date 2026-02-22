import { expect, test } from "@playwright/test";
import { fetchPublicArticle } from "./helpers";

test.describe("deeplink(web): direct route entry", () => {
  test("can open article route directly with https path", async ({ page, request }) => {
    const article = await fetchPublicArticle(request);
    await page.goto(`/articles/${encodeURIComponent(article.slug)}`);
    await expect(page.getByRole("heading", { name: article.title })).toBeVisible({
      timeout: 15_000,
    });
  });

  test("invalid slug does not crash and shows safe fallback message", async ({ page }) => {
    await page.goto("/articles/THIS_IS_INVALID!!!");
    await expect(page.getByText("글을 불러올 수 없습니다.")).toBeVisible({
      timeout: 15_000,
    });
  });
});
