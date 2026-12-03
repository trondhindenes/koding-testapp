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

  return app;
}
