import type { PostsResponse } from "@koding/shared";
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ListingPage } from "./listing-page.tsx";
import { stubApi } from "./test-support/stub-api.ts";

describe("ListingPage", () => {
  it("shows each Post's title and date, in the order the API returns them", async () => {
    stubApi({
      "/api/posts": {
        posts: [
          { slug: "newer", title: "Newer Post", date: "2026-12-03" },
          { slug: "older", title: "Older Post", date: "2026-01-10" },
        ],
      } satisfies PostsResponse,
    });

    render(<ListingPage />);

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0] as HTMLElement).getByText("Newer Post")).toBeInTheDocument();
    expect(within(items[0] as HTMLElement).getByText("3 December 2026")).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText("Older Post")).toBeInTheDocument();
    expect(within(items[1] as HTMLElement).getByText("10 January 2026")).toBeInTheDocument();
  });

  it("tells the reader when there are no Posts yet", async () => {
    stubApi({ "/api/posts": { posts: [] } satisfies PostsResponse });

    render(<ListingPage />);

    expect(await screen.findByText("No posts yet.")).toBeInTheDocument();
  });

  it("tells the reader when the Posts can't be loaded", async () => {
    stubApi({});

    render(<ListingPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load posts");
  });
});
