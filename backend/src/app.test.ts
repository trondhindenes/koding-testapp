import { symlink } from "node:fs/promises";
import { join } from "node:path";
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

describe("GET /api/posts/:slug/files/*", () => {
  const post = postFile(["title: B", "date: 2026-12-03"], "![x](a.png)");
  const setup = async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("b/index.md", post);
    await folder.addFile("b/a.png", "png");
    await folder.addFile("b/sub/a.jpg", "jpg");
    await folder.addFile("b/a.gif", "gif");
    await folder.addFile("b/a.webp", "webp");
    await folder.addFile("b/a.avif", "avif");
    await folder.addFile("b/a.jpeg", "jpeg");
    await folder.addFile("b/a.svg", "<svg/>");
    await folder.addFile("outside.png", "secret");
    await folder.addFile("d/index.md", postFile(["title: D", "date: 2026-12-03", "draft: true"]));
    await folder.addFile("d/a.png", "png");
    await folder.addFile("broken/a.png", "png");
    const app = createApp({ postStore: createPostStore(folder.path, { warn: () => {} }) });
    return { folder, app };
  };

  it("serves each image format with its content type and no-cache validators", async () => {
    const { app } = await setup();
    for (const [file, type] of [
      ["a.png", "image/png"],
      ["sub/a.jpg", "image/jpeg"],
      ["a.jpeg", "image/jpeg"],
      ["a.gif", "image/gif"],
      ["a.webp", "image/webp"],
      ["a.avif", "image/avif"],
    ]) {
      const response = await app.request(`/api/posts/b/files/${file}`);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe(type);
      expect(response.headers.get("cache-control")).toBe("no-cache");
      expect(response.headers.get("x-content-type-options")).toBe("nosniff");
      expect(response.headers.get("last-modified")).toBeTruthy();
      expect(response.headers.get("etag")).toBeTruthy();
    }
  });

  it("answers 304 to a repeat request for an unchanged image", async () => {
    const { app } = await setup();
    const first = await app.request("/api/posts/b/files/a.png");
    const etag = first.headers.get("etag") ?? "";

    const byTag = await app.request("/api/posts/b/files/a.png", {
      headers: { "If-None-Match": etag },
    });
    const byDate = await app.request("/api/posts/b/files/a.png", {
      headers: { "If-Modified-Since": first.headers.get("last-modified") ?? "" },
    });

    expect(byTag.status).toBe(304);
    expect(byDate.status).toBe(304);
  });

  it("returns 404 for other files, Drafts, Broken Posts and unknown Posts", async () => {
    const { app } = await setup();
    for (const name of [
      "b/files/index.md",
      "b/files/a.svg",
      "b/files/missing.png",
      "b/files/sub",
      "d/files/a.png",
      "broken/files/a.png",
      "nope/files/a.png",
    ]) {
      expect((await app.request(`/api/posts/${name}`)).status, name).toBe(404);
    }
  });

  it("never serves a file outside the Bundle, by name or by symbolic link", async () => {
    const { app, folder } = await setup();
    await symlink(join(folder.path, "outside.png"), join(folder.path, "b/link.png"));
    await symlink(join(folder.path, "b/a.png"), join(folder.path, "b/inner.png"));

    for (const name of [
      "../outside.png",
      "%2e%2e/outside.png",
      "link.png",
      "%2Fetc%2Fpasswd.png",
    ]) {
      expect((await app.request(`/api/posts/b/files/${name}`)).status, name).toBe(404);
    }
    expect((await app.request("/api/posts/b/files/inner.png")).status).toBe(200);
  });
});

describe("POST /api/posts", () => {
  const send = (app: ReturnType<typeof createApp>, body: unknown) =>
    app.request("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
  const valid = { title: "Hi", slug: "hi", date: "2026-12-05", draft: false, body: "Text." };

  it("creates the Post with 201, and 409 for the same Slug again", async () => {
    const folder = await tempPostsFolder();
    const app = createApp({ postStore: createPostStore(folder.path) });

    const first = await send(app, valid);
    expect(first.status).toBe(201);
    expect(await first.json()).toEqual({ post: { slug: "hi", title: "Hi", date: "2026-12-05" } });
    const second = await send(app, valid);
    expect(second.status).toBe(409);
    expect((await second.json()).fields.slug).toMatch(/taken/);
  });

  it("answers 400 with field errors for a bad Post or unreadable JSON", async () => {
    const folder = await tempPostsFolder();
    const app = createApp({ postStore: createPostStore(folder.path) });

    const bad = await send(app, { ...valid, title: "", date: "nope" });
    expect(bad.status).toBe(400);
    expect(Object.keys((await bad.json()).fields)).toEqual(["title", "date"]);
    expect((await send(app, "{not json")).status).toBe(400);
  });

  describe("as multipart/form-data", () => {
    const form = (fields: Record<string, string>, files: File[] = []) => {
      const data = new FormData();
      for (const [key, value] of Object.entries(fields)) data.append(key, value);
      for (const file of files) data.append("pictures", file);
      return data;
    };
    const fields = { ...valid, draft: "false" };
    const picture = (name: string, size = 4) => new File([new Uint8Array(size)], name);

    it("saves a Bundle with several pictures", async () => {
      const folder = await tempPostsFolder();
      const app = createApp({ postStore: createPostStore(folder.path) });

      const response = await app.request("/api/posts", {
        method: "POST",
        body: form(fields, [picture("A b.png"), picture("c.jpg")]),
      });

      expect(response.status).toBe(201);
      expect((await app.request("/api/posts/hi/files/images/a-b.png")).status).toBe(200);
      expect((await app.request("/api/posts/hi/files/images/c.jpg")).status).toBe(200);
    });

    it("saves a flat Post when there are no pictures", async () => {
      const folder = await tempPostsFolder();
      const app = createApp({ postStore: createPostStore(folder.path) });

      const response = await app.request("/api/posts", { method: "POST", body: form(fields) });

      expect(response.status).toBe(201);
      expect((await app.request("/api/posts/hi")).status).toBe(200);
    });

    it("answers 400 naming a picture of the wrong type or size", async () => {
      const folder = await tempPostsFolder();
      const app = createApp({ postStore: createPostStore(folder.path) });

      for (const bad of [picture("x.svg"), picture("big.png", 10 * 1024 * 1024 + 1)]) {
        const response = await app.request("/api/posts", {
          method: "POST",
          body: form(fields, [bad]),
        });
        expect(response.status).toBe(400);
        expect((await response.json()).fields.pictures).toContain(bad.name);
      }
      expect((await app.request("/api/posts/hi")).status).toBe(404);
    });

    it("answers 409 for a taken Slug", async () => {
      const folder = await tempPostsFolder();
      await folder.addFile("hi.md", postFile(["title: x", "date: 2026-01-01"]));
      const app = createApp({ postStore: createPostStore(folder.path) });

      const response = await app.request("/api/posts", {
        method: "POST",
        body: form(fields, [picture("a.png")]),
      });

      expect(response.status).toBe(409);
    });
  });
});
