import type { PostsResponse } from "@koding/shared";

export async function fetchPosts(): Promise<PostsResponse> {
  const response = await fetch("/api/posts");
  if (!response.ok) {
    throw new Error(`GET /api/posts failed with ${response.status}`);
  }
  return response.json();
}
