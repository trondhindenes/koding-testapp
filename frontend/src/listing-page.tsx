import { formatPostDate } from "@koding/shared";
import { Link, useLocation } from "react-router";
import { fetchPosts } from "./api.ts";
import { useApi } from "./use-api.ts";

export function ListingPage() {
  const state = useApi(fetchPosts, "posts");
  const notice = (useLocation().state as { notice?: string } | null)?.notice;

  return (
    <main className="page">
      <h1 className="site-title">
        <img className="site-icon" src="/icon.svg" alt="" width="48" height="48" />
        koding-testapp
        <span>A small blog, written in markdown.</span>
      </h1>
      {notice && (
        <p className="notice" role="status">
          {notice}
        </p>
      )}
      {state.status === "loading" && <p className="status">Loading posts…</p>}
      {state.status === "failed" && (
        <p className="status" role="alert">
          Couldn't load posts. Check that the backend is running, then reload the page.
        </p>
      )}
      {state.status === "loaded" && state.data.posts.length === 0 && (
        <p className="status">
          No posts yet. Add a markdown file to the Posts Folder to publish one.
        </p>
      )}
      {state.status === "loaded" && state.data.posts.length > 0 && (
        <ul className="post-list">
          {state.data.posts.map((post) => (
            <li key={post.slug} className="post-list-item">
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              <h2>
                <Link to={`/posts/${encodeURIComponent(post.slug)}`}>{post.title}</Link>
              </h2>
              {post.summary && <p>{post.summary}</p>}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
