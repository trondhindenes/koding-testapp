import { expect, test } from "@playwright/test";
import { stubExternalImages } from "./offline-images.ts";

test.beforeEach(async ({ page }) => {
  await stubExternalImages(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`a code block is highlighted in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto("/posts/code-and-pictures");

    const code = page.locator("pre.shiki");
    await expect(code).toContainText("export function greet");

    // Highlighted code has tokens in more than one colour.
    const colours = await code
      .locator("span span")
      .evaluateAll((spans) => new Set(spans.map((span) => getComputedStyle(span).color)).size);
    expect(colours).toBeGreaterThan(1);
  });
}

test("an external image shows in the Post", async ({ page }) => {
  await page.goto("/posts/code-and-pictures");

  const image = page.getByRole("img", { name: "A placeholder picture" });
  await expect(image).toHaveAttribute("src", "https://example.com/picture.jpg");
  await expect(image).toBeVisible();
});
