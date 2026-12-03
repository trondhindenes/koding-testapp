import { expect, test } from "@playwright/test";

// The sample Posts include a Draft (unfinished-draft.md) and a Broken Post with no title
// (broken-post.md). Readers must never see either.

test("the listing leaves out the Draft and the Broken Post", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByText("A Draft nobody should see")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /broken/i })).toHaveCount(0);
});

for (const slug of ["unfinished-draft", "broken-post"]) {
  test(`${slug} does not open as a Post`, async ({ page }) => {
    const response = await page.request.get(`/api/posts/${slug}`);
    expect(response.status()).toBe(404);

    await page.goto(`/posts/${slug}`);
    await expect(page.getByRole("heading", { name: "This page doesn't exist" })).toBeVisible();
    await expect(page.getByText("Not ready yet.")).toHaveCount(0);
  });
}
