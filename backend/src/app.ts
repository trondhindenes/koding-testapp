import type { PostsResponse } from "@koding/shared";
import { Hono } from "hono";
import type { PostStore } from "./post-store.ts";

export function createApp({ postStore }: { postStore: PostStore }) {
  const app = new Hono();

  app.get("/api/posts", async (c) => {
    const body: PostsResponse = { posts: await postStore.listPosts() };
    return c.json(body);
  });

  return app;
}
