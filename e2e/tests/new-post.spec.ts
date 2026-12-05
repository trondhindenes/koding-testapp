import { rm } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityIssues } from "./accessibility.ts";

// Saved Posts go into the backend's copy of the fixtures; each test removes what it wrote.
const sunrise = join(
  import.meta.dirname,
  "..",
  "fixtures",
  "posts",
  "a-bundled-post",
  "images",
  "sunrise.png",
);
const copy = join(import.meta.dirname, "..", ".posts-copy");
const written: string[] = [];
test.afterEach(async () => {
  for (const name of written.splice(0))
    await rm(join(copy, name), { force: true, recursive: true });
});

test("writes a Post, opens it, and shows it on the listing", async ({ page }) => {
  written.push("saved-from-e2e.md");
  await page.goto("/");
  await page.getByRole("link", { name: "New post" }).click();
  await expect(page).toHaveURL("/new");
  await expectNoSeriousAccessibilityIssues(page);

  await page.getByLabel("Title").fill('Saved: "from" #e2e');
  await expect(page.getByLabel("Slug")).toHaveValue("saved-from-e2e");
  await page.getByLabel("Body (markdown)").fill("Written in the **browser**.");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL("/posts/saved-from-e2e");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText('Saved: "from" #e2e');
  await expect(page.locator("strong", { hasText: "browser" })).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: 'Saved: "from" #e2e' })).toBeVisible();
});

test("refuses a taken Slug and keeps what was typed", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Title").fill("Another welcome");
  await page.getByLabel("Slug").fill("welcome");
  await page.getByLabel("Body (markdown)").fill("Keep me");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByText("already taken").first()).toBeVisible();
  await expect(page.getByLabel("Body (markdown)")).toHaveValue("Keep me");
  await expectNoSeriousAccessibilityIssues(page);
});

test("a Draft goes back to the listing with a message", async ({ page }) => {
  written.push("a-draft-from-e2e.md");
  await page.goto("/new");
  await page.getByLabel("Title").fill("A draft from e2e");
  await page.getByLabel(/Draft/).check();
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("status")).toContainText("Draft saved");
  await expect(page.getByRole("link", { name: "A draft from e2e" })).toHaveCount(0);
});

test("the form refuses a bad date before sending, in night mode too", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel("Colour mode").selectOption("night");
  await page.getByLabel("Title").fill("Bad date");
  await page.getByLabel("Date").fill("2026-02-30");
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page.getByRole("alert")).toContainText("not saved");
  await expect(page.getByText("Enter a real date")).toBeVisible();
  await expect(page.getByRole("link", { name: "New post" })).toBeVisible();
  await expectNoSeriousAccessibilityIssues(page);
});

test("writes a Post with a picture, saved as a Bundle", async ({ page }) => {
  written.push("with-a-picture");
  await page.goto("/new");
  await page.getByLabel("Title").fill("With a picture");
  await page.getByLabel("Body (markdown)").fill("Before. After.");
  await page.getByLabel(/Add pictures/).setInputFiles(sunrise);
  await expect(page.getByLabel("Alt text for sunrise.png")).toBeVisible();
  await expectNoSeriousAccessibilityIssues(page);

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Enter alt text for sunrise.png.")).toBeVisible();
  await expectNoSeriousAccessibilityIssues(page);

  await page.getByLabel("Alt text for sunrise.png").fill("A sunrise");
  await page.getByLabel("Body (markdown)").evaluate((el: HTMLTextAreaElement) => {
    el.setSelectionRange(8, 8);
  });
  await page.getByRole("button", { name: "Insert sunrise.png" }).click();
  await expect(page.getByLabel("Body (markdown)")).toHaveValue(
    "Before. ![A sunrise](images/sunrise.png)After.",
  );
  await page.getByRole("button", { name: "Save" }).click();

  await expect(page).toHaveURL("/posts/with-a-picture");
  const image = page.getByRole("img", { name: "A sunrise" });
  await expect(image).toBeVisible();
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth))
    .toBeGreaterThan(0);
});

test("removes a picture before saving", async ({ page }) => {
  await page.goto("/new");
  await page.getByLabel(/Add pictures/).setInputFiles(sunrise);
  await page.getByRole("button", { name: "Remove sunrise.png" }).click();
  await expect(page.getByLabel("Alt text for sunrise.png")).toHaveCount(0);
});
