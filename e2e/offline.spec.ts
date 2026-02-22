import { expect, test } from "@playwright/test";
import { escapeRegExp, fetchPublicArticle } from "./helpers";

test.describe("offline saved article flow", () => {
  test("save article and open it while offline", async ({ page, request }) => {
    const article = await fetchPublicArticle(request);

    await page.goto(`/articles/${encodeURIComponent(article.slug)}`);
    await expect(
      page.getByRole("button", { name: /오프라인 저장|저장 해제/ }),
    ).toBeVisible({
      timeout: 15_000,
    });

    const saveButton = page.getByRole("button", {
      name: /오프라인 저장|저장 해제/,
    });
    await saveButton.click();
    await expect(page.getByRole("button", { name: "저장 해제" })).toContainText("저장됨", {
      timeout: 30_000,
    });

    await page.evaluate(() => {
      window.history.pushState({}, "", "/saved");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    await expect(page.getByRole("heading", { name: "Saved" })).toBeVisible();
    await expect(page.getByText(article.title)).toBeVisible();

    await page.context().setOffline(true);
    try {
      const openSavedButton = page.getByRole("button", {
        name: `${article.title} 열기`,
      });
      await openSavedButton.click();

      await expect(page).toHaveURL(
        new RegExp(`/articles/${escapeRegExp(article.slug)}$`),
      );
      await expect(
        page.getByRole("button", { name: /오프라인 저장|저장 해제/ }),
      ).toBeVisible({
        timeout: 20_000,
      });
      await expect(page.getByText(/offline content/i)).toBeVisible({ timeout: 20_000 });
    } finally {
      await page.context().setOffline(false);
    }
  });
});
