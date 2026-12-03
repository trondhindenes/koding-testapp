import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Post, PostSummary } from "@koding/shared";
import matter from "gray-matter";
import { renderMarkdown } from "./render-markdown.ts";

export type PostStore = {
  /** Every Post in the Posts Folder, newest first. */
  listPosts(): Promise<PostSummary[]>;
  /** The Post with this Slug, or `undefined` if there is none. */
  getPost(slug: string): Promise<Post | undefined>;
};

const POST_EXTENSION = ".md";

/**
 * Reads Posts from the Posts Folder. Nothing is cached: every call reads the folder again,
 * so a new or changed file shows up on the next request (see ADR 0001).
 */
export function createPostStore(postsFolder: string): PostStore {
  /** The Slug of every file in the Posts Folder. */
  async function listSlugs(): Promise<string[]> {
    const names = await readdir(postsFolder);
    return names
      .filter((name) => name.endsWith(POST_EXTENSION))
      .map((name) => name.slice(0, -POST_EXTENSION.length));
  }

  async function readPostFile(slug: string) {
    const file = matter(await readFile(join(postsFolder, slug + POST_EXTENSION), "utf8"));
    const summary: PostSummary = {
      slug,
      title: String(file.data.title),
      date: toCalendarDay(file.data.date),
    };
    if (typeof file.data.summary === "string") summary.summary = file.data.summary;
    return { summary, body: file.content };
  }

  return {
    async listPosts() {
      const posts = await Promise.all(
        (await listSlugs()).map(async (slug) => (await readPostFile(slug)).summary),
      );
      return posts.sort((a, b) => b.date.localeCompare(a.date));
    },

    async getPost(slug) {
      // Only Slugs of files actually in the folder are read, so a Slug like "../secret"
      // can never reach a file outside it.
      if (!(await listSlugs()).includes(slug)) return undefined;
      const { summary, body } = await readPostFile(slug);
      return { ...summary, html: await renderMarkdown(body) };
    },
  };
}

/**
 * YAML reads an unquoted `2026-12-03` as a Date at midnight UTC, and a quoted one as a string.
 * Both become the plain calendar day "2026-12-03".
 */
function toCalendarDay(value: unknown): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
}
