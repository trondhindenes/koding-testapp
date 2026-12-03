import { formatPostDate } from "@koding/shared";
import { Link, useParams } from "react-router";
import { fetchPost } from "./api.ts";
import { useApi } from "./use-api.ts";

export function PostPage() {
  const slug = useParams().slug ?? "";
  const state = useApi(() => fetchPost(slug), slug);

  return (
    <main>
      <nav>
        <Link to="/">← All posts</Link>
      </nav>
      {state.status === "loading" && <p>Loading…</p>}
      {state.status === "failed" && <p role="alert">Couldn't load this post. Try again later.</p>}
      {state.status === "loaded" && (
        <article>
          <header>
            <h1>{state.data.post.title}</h1>
            <time dateTime={state.data.post.date}>{formatPostDate(state.data.post.date)}</time>
          </header>
          {/* The backend sanitizes Post HTML before sending it (see render-markdown.ts). */}
          {/* biome-ignore lint/security/noDangerouslySetInnerHtml: sanitized by the backend */}
          <div dangerouslySetInnerHTML={{ __html: state.data.post.html }} />
        </article>
      )}
    </main>
  );
}
