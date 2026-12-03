import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Keep the test offline: answer the external image with a tiny PNG.
  await page.route("https://example.com/**", (route) =>
    route.fulfill({
      contentType: "image/png",
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
        "base64",
      ),
    }),
  );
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
