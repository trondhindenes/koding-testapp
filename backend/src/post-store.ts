import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { Post, PostSummary } from "@koding/shared";
import matter from "gray-matter";
import { renderMarkdown } from "./render-markdown.ts";

export type PostStore = {
  /** Every Post readers may see, newest first; Posts sharing a date are sorted by Slug. */
  listPosts(): Promise<PostSummary[]>;
  /** The Post with this Slug, or `undefined` if there is none, or it is a Draft or Broken Post. */
  getPost(slug: string): Promise<Post | undefined>;
};

export type PostStoreOptions = {
  /** Where warnings about Broken Posts go. Defaults to `console.warn`. */
  warn?: (message: string) => void;
};

const POST_EXTENSION = ".md";

/** A Post file whose Frontmatter is readable and complete. */
type PostFile = {
  summary: PostSummary;
  draft: boolean;
  body: string;
};

/**
 * Reads Posts from the Posts Folder. Nothing is cached: every call reads the folder again,
 * so a new or changed file shows up on the next request (see ADR 0001).
 *
 * Drafts and Broken Posts are invisible to readers: left out of the listing, and `getPost`
 * returns `undefined` for them exactly as for a Slug with no file.
 */
export function createPostStore(postsFolder: string, options: PostStoreOptions = {}): PostStore {
  const warn = options.warn ?? console.warn;

  /** The Slug of every file in the Posts Folder. */
  async function listSlugs(): Promise<string[]> {
    const names = await readdir(postsFolder);
    return names
      .filter((name) => name.endsWith(POST_EXTENSION))
      .map((name) => name.slice(0, -POST_EXTENSION.length));
  }

  /** Reads the Post with this Slug, or returns `undefined` (with a warning) if it is broken. */
  async function readPostFile(slug: string): Promise<PostFile | undefined> {
    const fileName = slug + POST_EXTENSION;
    const content = await readFile(join(postsFolder, fileName), "utf8");
    const result = parsePostFile(slug, content);
    if (typeof result === "string") {
      warn(`Broken Post ${fileName} in the Posts Folder: ${result}. It is hidden from readers.`);
      return undefined;
    }
    return result;
  }

  /** Reads the Post with this Slug if readers may see it. */
  async function readVisiblePost(slug: string): Promise<PostFile | undefined> {
    const file = await readPostFile(slug);
    return file && !file.draft ? file : undefined;
  }

  return {
    async listPosts() {
      const files = await Promise.all((await listSlugs()).map(readVisiblePost));
      return files
        .filter((file) => file !== undefined)
        .map((file) => file.summary)
        .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
    },

    async getPost(slug) {
      // Only Slugs of files actually in the folder are read, so a Slug like "../secret"
      // can never reach a file outside it.
      if (!(await listSlugs()).includes(slug)) return undefined;
      const file = await readVisiblePost(slug);
      if (!file) return undefined;
      return { ...file.summary, html: await renderMarkdown(file.body) };
    },
  };
}

/** Parses a Post file, or returns why it is a Broken Post. */
function parsePostFile(slug: string, content: string): PostFile | string {
  let file: matter.GrayMatterFile<string>;
  try {
    file = matter(content);
  } catch (error) {
    return `its Frontmatter can't be read (${error instanceof Error ? error.message.split("\n")[0] : error})`;
  }

  const { title, date, summary, draft } = file.data;
  if (typeof title !== "string" || title.trim() === "") {
    return "its Frontmatter has no title";
  }
  const day = toCalendarDay(date);
  if (!day) {
    return "its Frontmatter has no date in the form YYYY-MM-DD";
  }

  const postSummary: PostSummary = { slug, title, date: day };
  if (typeof summary === "string") postSummary.summary = summary;
  return { summary: postSummary, draft: draft === true, body: file.content };
}

/**
 * Returns the plain calendar day "2026-12-03" for a Frontmatter date, or `undefined` if it isn't
 * one. YAML reads an unquoted `2026-12-03` as a Date at midnight UTC, and a quoted one as a string.
 */
function toCalendarDay(value: unknown): string | undefined {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString().slice(0, 10);
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  // Rejects days that don't exist, such as 2026-02-30.
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
    ? value
    : undefined;
}
