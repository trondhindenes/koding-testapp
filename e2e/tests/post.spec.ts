import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityIssues } from "./accessibility.ts";

test("a reader opens a Post from the listing and reads it", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("What this blog is, and how Posts get here.")).toBeVisible();

  await page.getByRole("link", { name: "Welcome to koding-testapp" }).click();

  await expect(page).toHaveURL("/posts/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to koding-testapp");
  await expect(page.getByText("3 December 2026")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "How it works" })).toBeVisible();
  await expect(page.locator("strong", { hasText: "first" })).toBeVisible();
});

test("a Post opens directly from its address", async ({ page }) => {
  await page.goto("/posts/an-older-post");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("An older Post");
});

test("the Post page has no serious accessibility issues", async ({ page }) => {
  await page.goto("/posts/welcome");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await expectNoSeriousAccessibilityIssues(page);
});
