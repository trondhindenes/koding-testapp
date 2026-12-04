import { expect, test } from "@playwright/test";
import { stubExternalImages } from "./offline-images.ts";

test.beforeEach(async ({ page }) => {
  await stubExternalImages(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`a code block is highlighted in ${colorScheme} mode`, async ({ page }) => {
    await page.addInitScript((mode) => localStorage.setItem("theme", mode), colorScheme);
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

test.describe("a Bundle's own images", () => {
  test("show in the Post, scaled to the text column and loaded lazily", async ({ page }) => {
    await page.goto("/posts/a-bundled-post");

    const diagram = page.getByRole("img", { name: "A blue gradient diagram" });
    await expect(diagram).toHaveAttribute("src", "/api/posts/a-bundled-post/files/diagram.png");
    await expect(diagram).toHaveAttribute("loading", "lazy");
    await expect
      .poll(() => diagram.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(1600);
    const widths = await page.evaluate(() => {
      const img = document.querySelector<HTMLImageElement>("img[alt='A blue gradient diagram']");
      const column = img?.closest(".prose");
      return [img?.clientWidth ?? 0, column?.clientWidth ?? 0];
    });
    expect(widths[0]).toBeGreaterThan(0);
    expect(widths[0]).toBeLessThanOrEqual(widths[1] ?? 0);
  });

  test("an image with a title gets a caption, one without gets none", async ({ page }) => {
    await page.goto("/posts/a-bundled-post");

    const figure = page.locator("figure");
    await expect(figure).toHaveCount(1);
    await expect(figure.locator("figcaption")).toHaveText("Sunrise, in gradient form");
    await expect(figure.getByRole("img", { name: "A warm gradient" })).toHaveAttribute(
      "src",
      "/api/posts/a-bundled-post/files/images/sunrise.png",
    );
    await expect
      .poll(() => figure.getByRole("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(800);
  });

  test("the image is served as a PNG, and index.md is not served", async ({ request }) => {
    const image = await request.get("/api/posts/a-bundled-post/files/diagram.png");
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    expect(image.headers()["cache-control"]).toBe("no-cache");

    const index = await request.get("/api/posts/a-bundled-post/files/index.md");
    expect(index.status()).toBe(404);
  });
});
