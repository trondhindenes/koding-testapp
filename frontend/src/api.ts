import type { PostResponse, PostsResponse } from "@koding/shared";

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) {
    throw new Error(`GET ${path} failed with ${response.status}`);
  }
  return response.json();
}

export function fetchPosts(): Promise<PostsResponse> {
  return getJson("/api/posts");
}

export function fetchPost(slug: string): Promise<PostResponse> {
  return getJson(`/api/posts/${encodeURIComponent(slug)}`);
}
