import { readdir, readFile } from "node:fs/promises";
import { basename, join } from "node:path";
import type { PostSummary } from "@koding/shared";
import matter from "gray-matter";

export type PostStore = {
  /** Every Post in the Posts Folder, newest first. */
  listPosts(): Promise<PostSummary[]>;
};

/**
 * Reads Posts from the Posts Folder. Nothing is cached: every call reads the folder again,
 * so a new or changed file shows up on the next request (see ADR 0001).
 */
export function createPostStore(postsFolder: string): PostStore {
  return {
    async listPosts() {
      const names = await readdir(postsFolder);
      const posts = await Promise.all(
        names
          .filter((name) => name.endsWith(".md"))
          .map((name) => readPost(join(postsFolder, name))),
      );
      return posts.sort((a, b) => b.date.localeCompare(a.date));
    },
  };
}

async function readPost(path: string): Promise<PostSummary> {
  const { data } = matter(await readFile(path, "utf8"));
  return {
    slug: basename(path, ".md"),
    title: String(data.title),
    date: toCalendarDay(data.date),
  };
}

/**
 * YAML reads an unquoted `2026-12-03` as a Date at midnight UTC, and a quoted one as a string.
 * Both become the plain calendar day "2026-12-03".
 */
function toCalendarDay(value: unknown): string {
  return value instanceof Date ? value.toISOString().slice(0, 10) : String(value);
}
