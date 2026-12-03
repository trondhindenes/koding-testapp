import { expect, test } from "@playwright/test";

test("the listing shows the sample Posts, newest first", async ({ page }) => {
  await page.goto("/");

  const items = page.getByRole("listitem");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0)).toContainText("Welcome to koding-testapp");
  await expect(items.nth(0)).toContainText("3 December 2026");
  await expect(items.nth(1)).toContainText("Code and pictures");
  await expect(items.nth(1)).toContainText("20 November 2026");
  await expect(items.nth(2)).toContainText("An older Post");
  await expect(items.nth(2)).toContainText("15 June 2026");
});
