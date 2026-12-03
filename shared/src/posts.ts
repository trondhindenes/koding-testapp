/** A Post as it appears in the listing: its metadata, without the body. */
export type PostSummary = {
  slug: string;
  title: string;
  /** A plain calendar day, "YYYY-MM-DD". */
  date: string;
};

/** Response body of `GET /api/posts`: the listing, newest first. */
export type PostsResponse = {
  posts: PostSummary[];
};
