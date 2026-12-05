import { readFile, stat } from "node:fs/promises";
import type {
  CreatePostErrorResponse,
  CreatePostResponse,
  PostResponse,
  PostsResponse,
} from "@koding/shared";
import { PICTURE_MAX_BYTES, PICTURES_MAX_COUNT } from "@koding/shared";
import { type Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { NewPicture, PostStore } from "./post-store.ts";

export function createApp({ postStore }: { postStore: PostStore }) {
  const app = new Hono();

  app.get("/api/posts", async (c) => {
    const body: PostsResponse = { posts: await postStore.listPosts() };
    return c.json(body);
  });

  const tooLarge = (c: Context) =>
    c.json({ error: "The Post is too large." } satisfies CreatePostErrorResponse, 413);
  const jsonLimit = bodyLimit({ maxSize: 1024 * 1024, onError: tooLarge });
  const multipartLimit = bodyLimit({
    maxSize: PICTURES_MAX_COUNT * PICTURE_MAX_BYTES + 1024 * 1024,
    onError: tooLarge,
  });

  app.post(
    "/api/posts",
    (c, next) =>
      c.req.header("Content-Type")?.toLowerCase().startsWith("multipart/form-data")
        ? multipartLimit(c, next)
        : jsonLimit(c, next),
    async (c) => {
      let input: unknown;
      let pictures: NewPicture[] = [];
      if (c.req.header("Content-Type")?.toLowerCase().startsWith("multipart/form-data")) {
        const form = await c.req.parseBody({ all: true }).catch(() => undefined);
        if (form) {
          const files = [form.pictures ?? []].flat();
          pictures = await Promise.all(
            files
              .filter((file): file is File => typeof file !== "string")
              .map(async (file) => ({
                name: file.name,
                data: new Uint8Array(await file.arrayBuffer()),
              })),
          );
          const text = (key: string) => (typeof form[key] === "string" ? form[key] : undefined);
          input = {
            title: text("title"),
            slug: text("slug"),
            date: text("date"),
            ...(text("summary") !== undefined ? { summary: text("summary") } : {}),
            draft: text("draft") === "true" ? true : text("draft") === "false" ? false : undefined,
            body: text("body"),
          };
        }
      } else {
        input = await c.req.json().catch(() => undefined);
      }
      const result = await postStore.createPost(input, pictures);
      if (result.status === "invalid") {
        return c.json(
          {
            error: "The Post has problems; fix them and save again.",
            fields: result.fields,
          } satisfies CreatePostErrorResponse,
          400,
        );
      }
      if (result.status === "slug-taken") {
        return c.json(
          {
            error: "That slug is already taken. Choose another.",
            fields: { slug: "That slug is already taken. Choose another." },
          } satisfies CreatePostErrorResponse,
          409,
        );
      }
      return c.json({ post: result.post } satisfies CreatePostResponse, 201);
    },
  );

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
