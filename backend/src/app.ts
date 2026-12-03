import { readFile, stat } from "node:fs/promises";
import type { PostResponse, PostsResponse } from "@koding/shared";
import { Hono } from "hono";
import type { PostStore } from "./post-store.ts";

export function createApp({ postStore }: { postStore: PostStore }) {
  const app = new Hono();

  app.get("/api/posts", async (c) => {
    const body: PostsResponse = { posts: await postStore.listPosts() };
    return c.json(body);
  });

  app.get("/api/posts/:slug", async (c) => {
    const post = await postStore.getPost(c.req.param("slug"));
    if (!post) return c.json({ error: "Post not found" }, 404);
    const body: PostResponse = { post };
    return c.json(body);
  });

  app.get("/api/posts/:slug/files/*", async (c) => {
    const prefix = `/api/posts/${c.req.param("slug")}/files/`;
    let path: string;
    try {
      path = decodeURIComponent(c.req.path.slice(prefix.length));
    } catch {
      return notFound();
    }
    const image = await postStore.getImage(c.req.param("slug"), path);
    const info = image && (await stat(image.file).catch(() => undefined));
    if (!image || !info) return notFound();

    const etag = `"${info.size.toString(16)}-${Math.floor(info.mtimeMs).toString(16)}"`;
    const lastModified = new Date(Math.floor(info.mtimeMs / 1000) * 1000);
    const headers = {
      "Cache-Control": "no-cache",
      "Last-Modified": lastModified.toUTCString(),
      ETag: etag,
      "X-Content-Type-Options": "nosniff",
    };

    const ifNoneMatch = c.req.header("If-None-Match");
    const since = Date.parse(c.req.header("If-Modified-Since") ?? "");
    const unchanged = ifNoneMatch
      ? ifNoneMatch
          .split(",")
          .some((tag) => tag.trim().replace(/^W\//, "") === etag || tag.trim() === "*")
      : !Number.isNaN(since) && lastModified.getTime() <= since;
    if (unchanged) return new Response(null, { status: 304, headers });

    const body = await readFile(image.file).catch(() => undefined);
    if (!body) return notFound();
    return new Response(body, { headers: { ...headers, "Content-Type": image.contentType } });
  });

  return app;
}

function notFound() {
  return new Response("Not found", { status: 404 });
}
