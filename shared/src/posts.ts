/** A Post as it appears in the listing: its Slug and Frontmatter fields, without the body. */
export type PostSummary = {
  slug: string;
  title: string;
  /** A plain calendar day, "YYYY-MM-DD". */
  date: string;
  /** Left out when the Post's Frontmatter has no summary. */
  summary?: string;
};

/** A whole Post: its Slug and Frontmatter fields, plus its body rendered to sanitized HTML. */
export type Post = PostSummary & {
  html: string;
};

/** Response body of `GET /api/posts`: the listing, newest first. */
export type PostsResponse = {
  posts: PostSummary[];
};

/** Response body of `GET /api/posts/:slug`. */
export type PostResponse = {
  post: Post;
};

/** The one pattern a Slug must match: lowercase letters and digits, joined by single hyphens. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SLUG_MAX_LENGTH = 100;

/** What a person fills in on the New post page. */
export type NewPost = {
  title: string;
  slug: string;
  /** A plain calendar day, "YYYY-MM-DD". */
  date: string;
  summary?: string;
  draft: boolean;
  body: string;
};

/** Request body of `POST /api/posts`. */
export type CreatePostRequest = NewPost;

/** Response body of `POST /api/posts` (201). */
export type CreatePostResponse = {
  post: PostSummary;
};

export type NewPostField = "title" | "slug" | "date" | "summary" | "draft" | "body" | "pictures";

/** A message per field that is wrong. */
export type FieldErrors = Partial<Record<NewPostField, string>>;

/** Response body of `POST /api/posts` when it fails with 400 or 409. */
export type CreatePostErrorResponse = {
  error: string;
  fields?: FieldErrors;
};

/**
 * Returns the plain calendar day "2026-12-03" if `value` is one, or `undefined`: a date with a
 * time of day, or a day that doesn't exist such as 2026-02-30.
 */
export function toCalendarDay(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
    ? value
    : undefined;
}

/** Turns a title into a Slug: `Hello, world!` → `hello-world`. */
export function slugFromTitle(title: string): string {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/, "");
}

/**
 * Checks an untrusted value as a `NewPost`. Used by the form before sending and by the backend
 * again on arrival. Returns the field errors; an empty object means the value is valid.
 */
export function validateNewPost(input: unknown): FieldErrors {
  const errors: FieldErrors = {};
  const value = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;
  if (typeof value.title !== "string" || value.title.trim() === "") {
    errors.title = "Enter a title.";
  }
  if (typeof value.slug !== "string" || value.slug === "") {
    errors.slug = "Enter a slug.";
  } else if (value.slug.length > SLUG_MAX_LENGTH || !SLUG_PATTERN.test(value.slug)) {
    errors.slug =
      "The slug may contain only lowercase letters, digits and single hyphens, and up to 100 characters.";
  }
  if (!toCalendarDay(value.date)) {
    errors.date = "Enter a real date in the form YYYY-MM-DD.";
  }
  if (value.summary !== undefined && typeof value.summary !== "string") {
    errors.summary = "The summary must be text.";
  }
  if (typeof value.draft !== "boolean") errors.draft = "Draft must be true or false.";
  if (typeof value.body !== "string") errors.body = "The body must be text.";
  return errors;
}

/** The picture file types a Bundle serves. The backend's content types are keyed by these. */
export const PICTURE_EXTENSIONS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".avif"] as const;
export const PICTURE_MAX_BYTES = 10 * 1024 * 1024;
export const PICTURES_MAX_COUNT = 20;

/** Why a picture can't be added, naming the file, or `undefined` if it is fine. */
export function checkPicture(file: { name: string; size: number }): string | undefined {
  const lower = file.name.toLowerCase();
  if (!PICTURE_EXTENSIONS.some((extension) => lower.endsWith(extension))) {
    return `${file.name} is not a picture type that can be used. Use ${PICTURE_EXTENSIONS.join(", ")}.`;
  }
  if (file.size > PICTURE_MAX_BYTES) {
    return `${file.name} is larger than ${PICTURE_MAX_BYTES / 1024 / 1024} MB.`;
  }
  return undefined;
}

/**
 * Cleans picture file names: lowercase, and anything but letters, digits, `-`, `_` and `.`
 * becomes `-`. A name that an earlier picture already has gets a number: `photo-2.png`.
 */
export function cleanPictureNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((original) => {
    const cleaned = original.toLowerCase().replace(/[^a-z0-9._-]/g, "-");
    const dot = cleaned.lastIndexOf(".");
    const extension = dot >= 0 ? cleaned.slice(dot) : "";
    const stem = (dot >= 0 ? cleaned.slice(0, dot) : cleaned).replace(/^\.+/, "") || "picture";
    let name = `${stem}${extension}`;
    for (let n = 2; used.has(name); n++) name = `${stem}-${n}${extension}`;
    used.add(name);
    return name;
  });
}
