import { Link } from "react-router";

/** Shown for unknown routes, and for Post pages whose Slug has no Post readers may see. */
export function NotFoundPage() {
  return (
    <main>
      <h1>This page doesn't exist</h1>
      <p>The link may be old, or the post may have moved.</p>
      <p>
        <Link to="/">← All posts</Link>
      </p>
    </main>
  );
}
