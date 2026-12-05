import {
  link,
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rename,
  rm,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";
import {
  checkPicture,
  cleanPictureNames,
  type FieldErrors,
  type NewPost,
  PICTURES_MAX_COUNT,
  type Post,
  type PostSummary,
  toCalendarDay,
  validateNewPost,
} from "@koding/shared";
import matter from "gray-matter";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { type BundleFile, resolveBundleImage } from "./bundle-files.ts";
import { renderMarkdown } from "./render-markdown.ts";

export type PostStore = {
  /** Every Post readers may see, newest first; Posts sharing a date are sorted by Slug. */
  listPosts(): Promise<PostSummary[]>;
  /** The Post with this Slug, or `undefined` if there is none, or it is a Draft or Broken Post. */
  getPost(slug: string): Promise<Post | undefined>;
  /**
   * An image file in the Bundle of the visible Post with this Slug, or `undefined` if there is
   * none: no such Post, a Draft, a Broken Post, a flat Post, or no such image file.
   */
  getImage(slug: string, name: string): Promise<{ file: string; contentType: string } | undefined>;
  /**
   * Writes a new Post: a flat file, `<slug>.md`, or with pictures a Bundle, `<slug>/index.md` and
   * `<slug>/images/`. Never overwrites: if any top-level item already uses the Slug, nothing is
   * written and the result says so. A Bundle is written whole or not at all.
   */
  createPost(input: unknown, pictures?: NewPicture[]): Promise<CreatePostResult>;
};

/** A picture file sent with a new Post, under the name it had on the sender's computer. */
export type NewPicture = { name: string; data: Uint8Array };

export type CreatePostResult =
  | { status: "created"; post: PostSummary }
  | { status: "invalid"; fields: FieldErrors }
  | { status: "slug-taken" };

export type PostStoreOptions = {
  /** Where warnings about Broken Posts go. Defaults to `console.warn`. */
  warn?: (message: string) => void;
};

const POST_EXTENSION = ".md";
/** The file in a Bundle that holds the Post. Matched exactly, in lowercase. */
const BUNDLE_INDEX = "index.md";

/**
 * Frontmatter is parsed with YAML's core schema, which has no timestamps: `date: 2026-12-03`
 * stays the text "2026-12-03". The default schema turns dates into JavaScript Dates, which
 * shifts a date with a time zone to another day and quietly rolls 2026-02-30 into March.
 */
const FRONTMATTER_OPTIONS = {
  engines: { yaml: (source: string) => parseYaml(source, { schema: "core" }) as object },
};

/** Why a file in the Posts Folder is a Broken Post. */
type BrokenPost = { brokenBecause: string };

/** A top-level item of the Posts Folder: a flat Post or Bundle `file`, or why it is broken. */
type Listed = { label: string } & ({ file: string; bundleDir?: string } | BrokenPost);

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

  /**
   * Looks at the top level of the Posts Folder: each Slug maps to a Post file (flat or Bundle),
   * or to the reason it is a Broken Post. Anything inside a Bundle is never looked at here.
   */
  async function listTopLevel(): Promise<Map<string, Listed>> {
    const names = await readdir(postsFolder);
    const flat = new Map<string, Listed>();
    const bundles = new Map<string, Listed>();
    await Promise.all(
      names.map(async (name) => {
        const info = await stat(join(postsFolder, name)).catch(() => undefined);
        if (!info) return;
        if (info.isFile() && name.endsWith(POST_EXTENSION)) {
          const slug = name.slice(0, -POST_EXTENSION.length);
          flat.set(slug, { file: join(postsFolder, name), label: name });
        } else if (info.isDirectory() && !name.startsWith(".") && !name.startsWith("_")) {
          const label = `${name}/`;
          // Matched against the real directory listing so the name is exact, lowercase.
          const inside = await readdir(join(postsFolder, name)).catch(() => [] as string[]);
          const indexFile = join(postsFolder, name, BUNDLE_INDEX);
          const hasIndex =
            inside.includes(BUNDLE_INDEX) &&
            (await stat(indexFile).catch(() => undefined))?.isFile();
          bundles.set(
            name,
            hasIndex
              ? { file: indexFile, bundleDir: join(postsFolder, name), label }
              : { label, brokenBecause: `the Bundle folder has no ${BUNDLE_INDEX}` },
          );
        }
      }),
    );

    const listed = new Map(flat);
    for (const [slug, bundle] of bundles) {
      const clash = flat.get(slug);
      if ("brokenBecause" in bundle || !clash) {
        listed.set(slug, bundle);
      } else {
        listed.set(slug, {
          label: `${clash.label} and ${bundle.label}`,
          brokenBecause: `the flat Post and the Bundle share the Slug "${slug}"`,
        });
      }
    }
    return listed;
  }

  /** Reads the Post with this Slug, or returns `undefined` (with a warning) if it is broken. */
  async function readPostFile(slug: string, item: Listed): Promise<PostFile | undefined> {
    const result =
      "brokenBecause" in item
        ? item
        : await readFile(item.file, "utf8").then(
            (content) => parsePostFile(slug, content),
            (error: unknown): BrokenPost => ({
              brokenBecause: `the file can't be read (${errorSummary(error)})`,
            }),
          );
    if ("brokenBecause" in result) {
      warn(
        `Broken Post ${item.label} in the Posts Folder: ${result.brokenBecause}. It is hidden from readers.`,
      );
      return undefined;
    }
    return result;
  }

  /** Reads the Post with this Slug if readers may see it. */
  async function readVisiblePost(slug: string, item: Listed): Promise<PostFile | undefined> {
    const file = await readPostFile(slug, item);
    return file && !file.draft ? file : undefined;
  }

  /** Written under a name the store ignores, then hard-linked into place: `link` fails if the
   * name exists, so two saves racing for one Slug cannot both win, and nothing is overwritten. */
  async function writeFlatPost(slug: string, content: string): Promise<"ok" | "slug-taken"> {
    const temp = join(postsFolder, `.${slug}${POST_EXTENSION}.tmp`);
    const target = join(postsFolder, `${slug}${POST_EXTENSION}`);
    let wroteTemp = false;
    try {
      await writeFile(temp, content, { flag: "wx" });
      wroteTemp = true;
      await link(temp, target);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return "slug-taken";
      throw error;
    } finally {
      // Only remove the temporary file this save wrote, not another save's.
      if (wroteTemp) await unlink(temp).catch(() => undefined);
    }
    return "ok";
  }

  /**
   * Builds the whole Bundle in a hidden folder (which the store ignores), then renames it to the
   * Slug in one step. The hidden folder is removed if anything fails.
   */
  async function writeBundle(
    slug: string,
    content: string,
    pictures: NewPicture[],
  ): Promise<"ok" | "slug-taken"> {
    const building = await mkdtemp(join(postsFolder, ".new-"));
    try {
      const images = join(building, "images");
      await mkdir(images);
      const names = cleanPictureNames(pictures.map((picture) => picture.name));
      await Promise.all(
        pictures.map((picture, i) => writeFile(join(images, names[i] as string), picture.data)),
      );
      await writeFile(join(building, BUNDLE_INDEX), content);
      // Checked again just before the rename; the rename itself refuses a folder that is there.
      if ((await listTopLevel()).has(slug)) return "slug-taken";
      await rename(building, join(postsFolder, slug));
      return "ok";
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === "EEXIST" || code === "ENOTEMPTY") return "slug-taken";
      throw error;
    } finally {
      await rm(building, { recursive: true, force: true });
    }
  }

  return {
    async createPost(input, pictures = []) {
      const fields = validateNewPost(input);
      const pictureProblem =
        pictures.length > PICTURES_MAX_COUNT
          ? `Add at most ${PICTURES_MAX_COUNT} pictures.`
          : pictures
              .map((picture) => checkPicture({ name: picture.name, size: picture.data.byteLength }))
              .find((problem) => problem !== undefined);
      if (pictureProblem) fields.pictures = pictureProblem;
      if (Object.keys(fields).length > 0) return { status: "invalid", fields };
      const post = input as NewPost;
      const title = post.title.trim();
      const summary = post.summary?.trim();

      if ((await listTopLevel()).has(post.slug)) return { status: "slug-taken" };

      const frontmatter: Record<string, unknown> = { title, date: post.date };
      if (summary) frontmatter.summary = summary;
      if (post.draft) frontmatter.draft = true;
      const content = `---\n${stringifyYaml(frontmatter, { lineWidth: 0 })}---\n\n${post.body.replace(/^\n+/, "")}\n`;

      const written =
        pictures.length > 0
          ? await writeBundle(post.slug, content, pictures)
          : await writeFlatPost(post.slug, content);
      if (written === "slug-taken") return { status: "slug-taken" };
      return {
        status: "created",
        post: { slug: post.slug, title, date: post.date, ...(summary ? { summary } : {}) },
      };
    },

    async listPosts() {
      const files = await Promise.all(
        [...(await listTopLevel())].map(([slug, item]) => readVisiblePost(slug, item)),
      );
      return files
        .filter((file) => file !== undefined)
        .map((file) => file.summary)
        .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
    },

    async getPost(slug) {
      // Only Slugs found by listing the folder are read, so a Slug like "../secret"
      // can never reach a file outside it.
      const item = (await listTopLevel()).get(slug);
      if (!item) return undefined;
      const file = await readVisiblePost(slug, item);
      if (!file) return undefined;
      const bundleDir = "bundleDir" in item ? item.bundleDir : undefined;
      const html = await renderMarkdown(file.body, { slug, bundleDir, warn });
      return { ...file.summary, html };
    },

    async getImage(slug, name) {
      const item = (await listTopLevel()).get(slug);
      if (!item || !("bundleDir" in item) || !item.bundleDir) return undefined;
      if (!(await readVisiblePost(slug, item))) return undefined;
      const found: BundleFile = await resolveBundleImage(item.bundleDir, name);
      return found.kind === "ok" ? found : undefined;
    },
  };
}

/** Parses a Post file, or says why it is a Broken Post. */
function parsePostFile(slug: string, content: string): PostFile | BrokenPost {
  let file: matter.GrayMatterFile<string>;
  try {
    file = matter(content, FRONTMATTER_OPTIONS);
  } catch (error) {
    return { brokenBecause: `its Frontmatter can't be read (${errorSummary(error)})` };
  }

  const { title, date, summary, draft } = file.data;
  if (typeof title !== "string" || title.trim() === "") {
    return { brokenBecause: "its Frontmatter has no title" };
  }
  const day = toCalendarDay(date);
  if (!day) {
    return { brokenBecause: "its Frontmatter has no date in the form YYYY-MM-DD" };
  }

  const postSummary: PostSummary = { slug, title, date: day };
  if (typeof summary === "string") postSummary.summary = summary;
  return { summary: postSummary, draft: draft === true, body: file.content };
}

function errorSummary(error: unknown): string {
  return error instanceof Error ? (error.message.split("\n")[0] ?? error.name) : String(error);
}
