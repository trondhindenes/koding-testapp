import type { PostResponse, PostsResponse } from "@koding/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.ts";
import { createPostStore } from "./post-store.ts";
import { postFile, tempPostsFolder } from "./test-support/posts-folder.ts";

describe("GET /api/posts", () => {
  it("returns the listing of Posts in the Posts Folder, newest first", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("older.md", postFile(["title: Older", "date: 2026-01-10"]));
    await folder.addFile("newer.md", postFile(["title: Newer", "date: 2026-12-03"]));
    const app = createApp({ postStore: createPostStore(folder.path) });

    const response = await app.request("/api/posts");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      posts: [
        { slug: "newer", title: "Newer", date: "2026-12-03" },
        { slug: "older", title: "Older", date: "2026-01-10" },
      ],
    } satisfies PostsResponse);
  });
});

describe("GET /api/posts/:slug", () => {
  it("returns the Post with its body rendered as HTML", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("hello.md", postFile(["title: Hello", "date: 2026-12-03"], "Hi there."));
    const app = createApp({ postStore: createPostStore(folder.path) });

    const response = await app.request("/api/posts/hello");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      post: { slug: "hello", title: "Hello", date: "2026-12-03", html: "<p>Hi there.</p>" },
    } satisfies PostResponse);
  });

  it("returns 404 for a Slug with no Post", async () => {
    const folder = await tempPostsFolder();
    const app = createApp({ postStore: createPostStore(folder.path) });

    const response = await app.request("/api/posts/missing");

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Post not found" });
  });
});

describe("Drafts and Broken Posts over the API", () => {
  async function appWithHiddenPosts() {
    const folder = await tempPostsFolder();
    await folder.addFile("visible.md", postFile(["title: Visible", "date: 2026-12-03"]));
    await folder.addFile("wip.md", postFile(["title: WIP", "date: 2026-12-03", "draft: true"]));
    await folder.addFile("broken.md", postFile(["date: 2026-12-03"]));
    return createApp({ postStore: createPostStore(folder.path, { warn: () => {} }) });
  }

  it("leaves them out of the listing", async () => {
    const app = await appWithHiddenPosts();

    const body = (await (await app.request("/api/posts")).json()) as PostsResponse;

    expect(body.posts.map((post) => post.slug)).toEqual(["visible"]);
  });

  it("answers for them exactly as for a Post that doesn't exist", async () => {
    const app = await appWithHiddenPosts();
    const missing = await app.request("/api/posts/missing");
    const missingBody = await missing.json();

    for (const slug of ["wip", "broken"]) {
      const response = await app.request(`/api/posts/${slug}`);
      expect(response.status).toBe(missing.status);
      expect(await response.json()).toEqual(missingBody);
    }
  });
});
