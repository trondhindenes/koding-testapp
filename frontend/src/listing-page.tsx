import { formatPostDate, type PostSummary } from "@koding/shared";
import { useEffect, useState } from "react";
import { fetchPosts } from "./api.ts";

type State =
  | { status: "loading" }
  | { status: "loaded"; posts: PostSummary[] }
  | { status: "failed" };

export function ListingPage() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let current = true;
    fetchPosts().then(
      ({ posts }) => current && setState({ status: "loaded", posts }),
      () => current && setState({ status: "failed" }),
    );
    return () => {
      current = false;
    };
  }, []);

  return (
    <main>
      <h1>koding-testapp</h1>
      {state.status === "loading" && <p>Loading posts…</p>}
      {state.status === "failed" && <p role="alert">Couldn't load posts. Try again later.</p>}
      {state.status === "loaded" && state.posts.length === 0 && <p>No posts yet.</p>}
      {state.status === "loaded" && state.posts.length > 0 && (
        <ul>
          {state.posts.map((post) => (
            <li key={post.slug}>
              <h2>{post.title}</h2>
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
