import type { Page } from "@playwright/test";

// A 1×1 PNG.
const tinyPng = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

/** Keeps tests offline: answers the sample Posts' external images with a tiny PNG. */
export async function stubExternalImages(page: Page) {
  await page.route("https://example.com/**", (route) =>
    route.fulfill({ contentType: "image/png", body: tinyPng }),
  );
}
