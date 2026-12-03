import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

async function expectNotFoundPage() {
  expect(
    await screen.findByRole("heading", { level: 1, name: "This page doesn't exist" }),
  ).toBeVisible();
  expect(screen.getByRole("link", { name: /all posts/i })).toHaveAttribute("href", "/");
}

describe("the not-found page", () => {
  it("shows for an unknown route", async () => {
    stubApi({});

    renderRoute("/nope");

    await expectNotFoundPage();
  });

  it("shows for a Slug the API has no Post for", async () => {
    stubApi({});

    renderRoute("/posts/no-such-post");

    await expectNotFoundPage();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
