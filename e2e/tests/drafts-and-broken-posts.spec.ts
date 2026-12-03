import { expect, test } from "@playwright/test";

// Also hidden: a folder with no index.md (no-index-folder) and a flat Post and a Bundle sharing
// a Slug (same-name).
// The sample Posts include a Draft (unfinished-draft.md) and a Broken Post with no title
// (broken-post.md). Readers must never see either.

test("the listing leaves out the Draft and the Broken Post", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("listitem")).toHaveCount(4);
  await expect(page.getByText("A Draft nobody should see")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /broken/i })).toHaveCount(0);
});

for (const slug of ["unfinished-draft", "broken-post", "no-index-folder", "same-name"]) {
  test(`${slug} does not open as a Post`, async ({ page }) => {
    const response = await page.request.get(`/api/posts/${slug}`);
    expect(response.status()).toBe(404);

    await page.goto(`/posts/${slug}`);
    await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
    await expect(page.getByText("Not ready yet.")).toHaveCount(0);
  });
}

test("a Bundle opens as a Post, with the folder name as its Slug", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "A bundled Post" }).click();

  await expect(page).toHaveURL("/posts/a-bundled-post");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("A bundled Post");
  await expect(page.getByText("This Post lives in a Bundle")).toBeVisible();
});

test("the listing leaves out the Broken Posts from a folder with no index.md and a Slug clash", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page.getByText("Same name")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /no-index/i })).toHaveCount(0);
});
