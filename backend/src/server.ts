import { stat } from "node:fs/promises";
import { resolve } from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "./app.ts";
import { createPostStore } from "./post-store.ts";
import { prepareMarkdownRenderer } from "./render-markdown.ts";

if (!process.env.POSTS_FOLDER) {
  console.error("POSTS_FOLDER must be set to the folder holding the Posts.");
  process.exit(1);
}

// `npm run dev` and `npm run start -w …` run this from inside backend/, but a relative
// POSTS_FOLDER is meant relative to where you typed the command. npm records that folder in
// INIT_CWD; running `node` directly leaves it unset, so the current folder is used.
const postsFolder = resolve(process.env.INIT_CWD ?? process.cwd(), process.env.POSTS_FOLDER);

const isFolder = await stat(postsFolder).then(
  (info) => info.isDirectory(),
  () => false,
);
if (!isFolder) {
  console.error(`POSTS_FOLDER ${postsFolder} is not a folder.`);
  process.exit(1);
}

const port = Number(process.env.PORT ?? 3000);

// Start the code highlighter before taking requests, so the first reader doesn't wait for it.
await prepareMarkdownRenderer();

const app = createApp({ postStore: createPostStore(postsFolder) });

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`Backend listening on http://localhost:${info.port}, Posts Folder ${postsFolder}`);
});
