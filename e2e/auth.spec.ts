import { expect, test } from "@playwright/test";
import { createUserSession } from "./helpers";

test.describe("auth smoke", () => {
  test("can login from web login screen with valid credentials", async ({
    page,
    request,
  }) => {
    const user = await createUserSession(request);

    await page.goto("/login");
    await page.getByPlaceholder("email@example.com").fill(user.email);
    await page.getByPlaceholder("••••••••").fill(user.password);
    await page.getByRole("button", { name: "LOGIN" }).click();

    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByText(user.email)).toBeVisible({ timeout: 15_000 });
  });
});
