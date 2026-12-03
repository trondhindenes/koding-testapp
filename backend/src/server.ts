import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createPostStore } from "./post-store.ts";
import { prepareMarkdownRenderer } from "./render-markdown.ts";

const postsFolder = process.env.POSTS_FOLDER;
if (!postsFolder) {
  console.error("POSTS_FOLDER must be set to the folder holding the Posts.");
  process.exit(1);
}
const port = Number(process.env.PORT ?? 3000);

// Start the code highlighter before taking requests, so the first reader doesn't wait for it.
await prepareMarkdownRenderer();

const app = createApp({ postStore: createPostStore(resolve(postsFolder)) });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Backend listening on http://localhost:${info.port}, Posts Folder ${postsFolder}`);
});
