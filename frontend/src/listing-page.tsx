import { formatPostDate } from "@koding/shared";
import { Link } from "react-router";
import { fetchPosts } from "./api.ts";
import { useApi } from "./use-api.ts";

export function ListingPage() {
  const state = useApi(fetchPosts, "posts");

  return (
    <main>
      <h1>koding-testapp</h1>
      {state.status === "loading" && <p>Loading posts…</p>}
      {state.status === "failed" && <p role="alert">Couldn't load posts. Try again later.</p>}
      {state.status === "loaded" && state.data.posts.length === 0 && <p>No posts yet.</p>}
      {state.status === "loaded" && state.data.posts.length > 0 && (
        <ul>
          {state.data.posts.map((post) => (
            <li key={post.slug}>
              <h2>
                <Link to={`/posts/${post.slug}`}>{post.title}</Link>
              </h2>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              {post.summary && <p>{post.summary}</p>}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
