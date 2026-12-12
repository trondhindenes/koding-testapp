# Blog

A small static blog. Posts are Markdown files; a short Node script turns them into HTML, and Netlify builds and hosts the result every time you push.

## Writing a post

Create a file in `posts/`. The file name becomes the address: `posts/my-trip.md` is published at `/posts/my-trip/`.

```markdown
---
title: My trip
date: 2026-12-24
description: One line shown on the front page and in search results (optional).
---

The post itself, in Markdown.
```

- Add `draft: true` to the top block to keep a post out of the site.
- Put images in `public/images/` and link them as `![A description](/images/photo.jpg)`.

Then publish it:

```sh
git add posts/my-trip.md
git commit -m "Post: My trip"
git push
```

Netlify picks up the push and the post is live a minute later.

## Previewing locally

```sh
npm install
npm run preview   # builds and serves dist/ on http://localhost:8080 (set PORT to change)
```

`npm run build` only builds. A post with a missing title or bad date fails the build with a message naming the file, so Netlify keeps the last good version online.

## Settings

`site.json` holds the blog's title, description, author and language. Look and feel is in `public/style.css`. Everything in `public/` is copied to the site as-is.

## Netlify setup (once)

1. Push this repository to GitHub.
2. In Netlify: **Add new site → Import an existing project**, pick the repository.
3. Netlify reads `netlify.toml` (build `npm run build`, publish `dist`, Node 24); no settings needed.

The RSS feed (`/feed.xml`) uses the site address Netlify provides at build time.
