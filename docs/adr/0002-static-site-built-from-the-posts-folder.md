# The blog is a static site built from the Posts Folder, and a broken Post fails the Build

Supersedes [ADR-0001](0001-posts-folder-is-the-only-storage.md).

The blog has no server: `scripts/build.mjs` reads `posts/` and writes plain HTML, an RSS feed and a 404 page to `dist/`, which Netlify serves. Publishing is a Git push to `main`; there is no editor or admin page. The Posts Folder is still the only storage and a Post's Slug is still its filename without `.md`, so renaming a file changes the Post's URL. Posts are flat Markdown files only, with no Bundles: images live in `public/images/` and are shared by all Posts, which keeps the build one short script with a single dependency (`marked`). Where the old backend skipped a Broken Post, the Build now stops with an error naming the file, because a failed Netlify build keeps the last good site online and the mistake is seen at once instead of a Post silently missing.
