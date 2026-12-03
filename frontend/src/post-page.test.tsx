import type { PostResponse, PostsResponse } from "@koding/shared";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { serverError, stubApi } from "./test-support/stub-api.ts";

const hello: PostResponse = {
  post: {
    slug: "hello-world",
    title: "Hello, world",
    date: "2026-12-03",
    html: "<p>The <em>first</em> Post.</p>",
  },
};

describe("the Post page", () => {
  it("shows the Post's title, date and rendered body", async () => {
    stubApi({ "/api/posts/hello-world": hello });

    renderRoute("/posts/hello-world");

    expect(await screen.findByRole("heading", { level: 1, name: "Hello, world" })).toBeVisible();
    expect(screen.getByText("3 December 2026")).toBeInTheDocument();
    expect(screen.getByText("first").tagName).toBe("EM");
  });

  it("opens from the listing when the reader clicks a title", async () => {
    stubApi({
      "/api/posts": {
        posts: [{ slug: "hello-world", title: "Hello, world", date: "2026-12-03" }],
      } satisfies PostsResponse,
      "/api/posts/hello-world": hello,
    });
    renderRoute("/");

    await userEvent.click(await screen.findByRole("link", { name: "Hello, world" }));

    expect(await screen.findByText("first")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "Hello, world" })).toBeVisible();
  });

  it("links back to the listing", async () => {
    stubApi({ "/api/posts/hello-world": hello });

    renderRoute("/posts/hello-world");

    expect(await screen.findByRole("link", { name: /all posts/i })).toHaveAttribute("href", "/");
  });

  it("tells the reader when the Post can't be loaded", async () => {
    stubApi({ "/api/posts/hello-world": serverError });

    renderRoute("/posts/hello-world");

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load this post");
  });
});
