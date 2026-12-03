import { expect, type Page, test } from "@playwright/test";
import { expectNoSeriousAccessibilityIssues } from "./accessibility.ts";

const pages = [
  { name: "the listing", path: "/", ready: (page: Page) => page.getByRole("listitem").first() },
  {
    name: "a Post",
    path: "/posts/welcome",
    ready: (page: Page) => page.getByRole("heading", { level: 1 }),
  },
  {
    name: "a Post with code and an image",
    path: "/posts/code-and-pictures",
    ready: (page: Page) => page.locator("pre.shiki"),
  },
  {
    name: "the not-found page",
    path: "/nope",
    ready: (page: Page) => page.getByRole("heading", { level: 1 }),
  },
];

test.beforeEach(async ({ page }) => {
  // Keep tests offline: answer the sample Post's external image with a tiny PNG.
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
  for (const { name, path, ready } of pages) {
    test(`${name} has no serious accessibility issues in ${colorScheme} mode`, async ({ page }) => {
      await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
      await page.goto(path);
      await expect(ready(page)).toBeVisible();

      await expectNoSeriousAccessibilityIssues(page);
    });
  }
}

test("light and dark mode follow the system setting", async ({ page }) => {
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  const light = await background();
  await page.emulateMedia({ colorScheme: "dark" });
  const dark = await background();

  expect(light).not.toBe(dark);
});

test("the page animation is turned off when the system asks for reduced motion", async ({
  page,
}) => {
  const animation = () =>
    page.locator("main").evaluate((main) => getComputedStyle(main).animationName);

  await page.goto("/");
  expect(await animation()).not.toBe("none");

  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await animation()).toBe("none");
});

test.describe("on a phone-width screen", () => {
  test.use({ viewport: { width: 375, height: 740 } });

  for (const { name, path, ready } of pages) {
    test(`${name} fits without scrolling sideways`, async ({ page }) => {
      await page.goto(path);
      await expect(ready(page)).toBeVisible();

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    });
  }
});
