import { Link } from "react-router";

/** Shown for unknown routes, and for Post pages whose Slug has no Post readers may see. */
export function NotFoundPage() {
  return (
    <main className="page">
      <nav className="page-nav">
        <Link to="/">← All posts</Link>
      </nav>
      <article className="post">
        <header className="post-header">
          <h1>This page doesn't exist</h1>
        </header>
        <p>The link may be old, or the post may have been renamed or unpublished.</p>
      </article>
    </main>
  );
}
