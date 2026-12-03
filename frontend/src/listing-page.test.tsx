import type { PostsResponse } from "@koding/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRoute } from "./test-support/render-route.tsx";
import { stubApi } from "./test-support/stub-api.ts";

describe("the listing page", () => {
  it("shows each Post's title and date, in the order the API returns them", async () => {
    stubApi({
      "/api/posts": {
        posts: [
          { slug: "newer", title: "Newer Post", date: "2026-12-03" },
          { slug: "older", title: "Older Post", date: "2026-01-10" },
        ],
      } satisfies PostsResponse,
    });

    renderRoute("/");

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByText("Newer Post")).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText("3 December 2026")).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText("Older Post")).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText("10 January 2026")).toBeInTheDocument();
  });

  it("links each title to its Post page", async () => {
    stubApi({
      "/api/posts": {
        posts: [{ slug: "hello-world", title: "Hello, world", date: "2026-12-03" }],
      } satisfies PostsResponse,
    });

    renderRoute("/");

    expect(await screen.findByRole("link", { name: "Hello, world" })).toHaveAttribute(
      "href",
      "/posts/hello-world",
    );
  });

  it("encodes a Slug with special characters in its link", async () => {
    stubApi({
      "/api/posts": {
        posts: [{ slug: "notes #1", title: "Notes", date: "2026-12-03" }],
      } satisfies PostsResponse,
    });

    renderRoute("/");

    expect(await screen.findByRole("link", { name: "Notes" })).toHaveAttribute(
      "href",
      "/posts/notes%20%231",
    );
  });

  it("shows a Post's summary when it has one", async () => {
    stubApi({
      "/api/posts": {
        posts: [
          { slug: "teaser", title: "Teaser", date: "2026-12-03", summary: "A short teaser." },
        ],
      } satisfies PostsResponse,
    });

    renderRoute("/");

    expect(await screen.findByText("A short teaser.")).toBeInTheDocument();
  });

  it("tells the reader when there are no Posts yet", async () => {
    stubApi({ "/api/posts": { posts: [] } satisfies PostsResponse });

    renderRoute("/");

    expect(await screen.findByText(/^No posts yet\./)).toBeInTheDocument();
  });

  it("tells the reader when the Posts can't be loaded", async () => {
    stubApi({});

    renderRoute("/");

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load posts");
  });
});
