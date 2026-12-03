import { formatPostDate } from "@koding/shared";
import { Link, useParams } from "react-router";
import { fetchPost, isNotFound } from "./api.ts";
import { NotFoundPage } from "./not-found-page.tsx";
import { useApi } from "./use-api.ts";

export function PostPage() {
  const slug = useParams().slug ?? "";
  const state = useApi(() => fetchPost(slug), slug);

  if (state.status === "failed" && isNotFound(state.error)) return <NotFoundPage />;

  return (
    <main className="page">
      <nav className="page-nav">
        <Link to="/">← All posts</Link>
      </nav>
      {state.status === "loading" && <p className="status">Loading…</p>}
      {state.status === "failed" && (
        <p className="status" role="alert">
          Couldn't load this post. Check that the backend is running, then reload the page.
        </p>
      )}
      {state.status === "loaded" && (
        <article className="post">
          <header className="post-header">
            <h1>{state.data.post.title}</h1>
            <time dateTime={state.data.post.date}>{formatPostDate(state.data.post.date)}</time>
          </header>
          {/* The backend sanitizes Post HTML before sending it (see render-markdown.ts). */}
          <div
            className="prose"
            // biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by the backend
            dangerouslySetInnerHTML={{ __html: state.data.post.html }}
          />
        </article>
      )}
    </main>
  );
}
