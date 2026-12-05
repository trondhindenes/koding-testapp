import type {
  CreatePostErrorResponse,
  CreatePostResponse,
  FieldErrors,
  NewPost,
  PostResponse,
  PostsResponse,
} from "@koding/shared";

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

/** Saving a Post failed. `fields` has a message for each field the backend refused. */
export class CreatePostError extends Error {
  readonly status: number;
  readonly fields: FieldErrors;

  constructor(message: string, status: number, fields: FieldErrors = {}) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

/**
 * Saves a new Post, with its pictures in the same request. Without pictures it is sent as JSON,
 * with them as a form. Fails with a `CreatePostError`, which also covers a backend that is down.
 */
export async function createPost(
  post: NewPost,
  pictures: File[] = [],
): Promise<CreatePostResponse> {
  let response: Response;
  try {
    if (pictures.length === 0) {
      response = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(post),
      });
    } else {
      const form = new FormData();
      for (const [key, value] of Object.entries(post)) form.append(key, String(value));
      for (const picture of pictures) form.append("pictures", picture, picture.name);
      response = await fetch("/api/posts", { method: "POST", body: form });
    }
  } catch {
    throw new CreatePostError("Couldn't reach the backend. Your Post was not saved.", 0);
  }
  if (response.ok) return response.json();
  const body: Partial<CreatePostErrorResponse> = await response.json().catch(() => ({}));
  throw new CreatePostError(
    body.error ?? `Saving failed with error ${response.status}. Your Post was not saved.`,
    response.status,
    body.fields,
  );
}
