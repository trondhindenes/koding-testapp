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
