import type { PostResponse, PostsResponse } from "@koding/shared";

/** An API request that got an error response. */
export class ApiError extends Error {
  readonly status: number;

  constructor(path: string, status: number) {
    super(`GET ${path} failed with ${status}`);
    this.status = status;
  }
}

export function isNotFound(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new ApiError(path, response.status);
  return response.json();
}

export function fetchPosts(): Promise<PostsResponse> {
  return getJson("/api/posts");
}

/** Fails with a 404 `ApiError` when there is no Post the reader may see with this Slug. */
export function fetchPost(slug: string): Promise<PostResponse> {
  return getJson(`/api/posts/${encodeURIComponent(slug)}`);
}
