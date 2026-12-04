import { expect, type Page, test } from "@playwright/test";
import { expectNoSeriousAccessibilityIssues } from "./accessibility.ts";
import { stubExternalImages } from "./offline-images.ts";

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
    name: "a Post with its own images",
    path: "/posts/a-bundled-post",
    ready: (page: Page) => page.locator("figcaption"),
  },
  {
    name: "the not-found page",
    path: "/nope",
    ready: (page: Page) => page.getByRole("heading", { level: 1 }),
  },
];

test.beforeEach(async ({ page }) => {
  await stubExternalImages(page);
});

for (const colorScheme of ["light", "dark"] as const) {
  for (const { name, path, ready } of pages) {
    test(`${name} has no serious accessibility issues in ${colorScheme} mode`, async ({ page }) => {
      await page.addInitScript((mode) => localStorage.setItem("theme", mode), colorScheme);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await expect(ready(page)).toBeVisible();

      await expectNoSeriousAccessibilityIssues(page);
    });
  }
}

test("auto follows the browser's setting, live, and a saved choice wins", async ({ page }) => {
  const background = () =>
    page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const mode = page.getByRole("combobox", { name: "Colour mode" });

  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(mode).toHaveValue("auto");
  const day = await background();

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(background).not.toBe(day);
  const night = await background();

  await mode.selectOption("day");
  expect(await background()).toBe(day);
  await page.reload();
  expect(await background()).toBe(day);
  await expect(mode).toHaveValue("day");

  await mode.selectOption("night");
  await page.emulateMedia({ colorScheme: "light" });
  await page.reload();
  expect(await background()).toBe(night);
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
