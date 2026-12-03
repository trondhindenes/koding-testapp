import { expect, test } from "@playwright/test";
import { expectNoSeriousAccessibilityIssues } from "./accessibility.ts";

const notFoundHeading = { level: 1, name: "This page doesn't exist" } as const;

test("an unknown address shows the not-found page, which leads back to the listing", async ({
  page,
}) => {
  await page.goto("/nope");
  await expect(page.getByRole("heading", notFoundHeading)).toBeVisible();

  await page.getByRole("link", { name: /all posts/i }).click();

  await expect(page).toHaveURL("/");
  await expect(page.getByRole("listitem").first()).toBeVisible();
});

test("a Post address with no Post shows the not-found page", async ({ page }) => {
  await page.goto("/posts/no-such-post");

  await expect(page.getByRole("heading", notFoundHeading)).toBeVisible();
});

test("the not-found page has no serious accessibility issues", async ({ page }) => {
  await page.goto("/nope");
  await expect(page.getByRole("heading", notFoundHeading)).toBeVisible();

  await expectNoSeriousAccessibilityIssues(page);
});
