# koding-testapp

A simple blog. Posts are markdown files in a folder (the Posts Folder); a [Hono](https://hono.dev) backend serves them and a React frontend shows them. Domain terms are defined in [`GLOSSARY.md`](GLOSSARY.md), and decisions are recorded in [`docs/adr/`](docs/adr/).

## Layout

| Folder      | What it is                                                                                       |
| ----------- | ------------------------------------------------------------------------------------------------ |
| `backend/`  | Hono API that reads the Posts Folder. Runs on Node straight from TypeScript, with no build step. |
| `frontend/` | Vite + React single-page app.                                                                    |
| `shared/`   | Types and helpers used by both sides.                                                            |
| `e2e/`      | Playwright end-to-end tests and their sample Posts.                                              |

The look is a warm minimal placeholder until a proper design language arrives. Every colour, typeface, size, space and timing lives in [`frontend/src/styles/tokens.css`](frontend/src/styles/tokens.css), and a test fails if any other stylesheet or component hard-codes a colour, font size or font family.

## Getting started

Needs Node 24 or newer (see `.nvmrc`).

```sh
npm install
npx playwright install chromium   # once, for the e2e tests
```

## Writing a Post

In the browser: click **New post** in the header (or open `/new`), fill in the title, slug, date and body, and click **Save**. The site writes `<slug>.md` into the Posts Folder, exactly as if you had added the file by hand, and opens the Post. A slug that is already in use is refused; nothing is ever overwritten. A Draft is saved too, but not shown, so you go back to the listing instead.

By hand, add a markdown file to the Posts Folder. The filename, without `.md`, becomes the Post's address (`hello-world.md` → `/posts/hello-world`). Start the file with Frontmatter:

```markdown
---
title: Hello, world
date: 2026-12-03
---

The body, in markdown.
```

`title` and `date` (a calendar day, `YYYY-MM-DD`) are required. Optional fields:

- `summary:` a sentence shown under the title on the listing.
- `draft: true` hides the Post from readers until you remove it.

A file whose Frontmatter can't be read, or lacks `title` or `date`, is a Broken Post: readers never see it, and the backend logs a warning naming the file. Posts are listed newest first; Posts sharing a date are sorted by filename.

Images can link to an external `https` URL (`![Alt text](https://…)`), or to a file in the Post's own Bundle (`![Alt text](images/photo.png)`); any other image is replaced by its alt text. A Bundle serves `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp` and `.avif` files.

On the **New post** page you can add pictures (up to 10 MB each, types as above). Each gets alt text and an **Insert** button that puts its Markdown at the cursor. A Post with pictures is saved as a Bundle, `<slug>/index.md` with the pictures in `<slug>/images/`; without pictures it is saved as a flat `<slug>.md`. File names are lowercased and anything but letters, digits, `-`, `_` and `.` becomes `-`; a repeated name gets a number (`photo-2.png`). Code blocks with a language (` ```ts `) are highlighted.

New and changed files show up on the next page load, with no restart.

## Developing

```sh
POSTS_FOLDER=e2e/fixtures/posts npm run dev
```

Starts the backend on port 3000 (`PORT` changes it) and the Vite dev server on port 5173, which passes `/api` through to the backend (`BACKEND_URL` changes where).

## Previewing on a boat.dev sandbox

```sh
scripts/boat-preview.sh
```

Creates a small [boat.dev](https://docs.boat.dev) sandbox, builds the app from `main`, starts it against the sample Posts, and prints a private preview URL to open in your browser. The sandbox stops by itself after an hour. Options: `--branch NAME` previews a branch, `--local` previews your working copy, `--hours N` keeps it longer, `--public` drops the access token, and `--help` lists the rest. Needs the `boat` CLI (signed in) and `jq`.

## Checks

| Command             | What it runs                                                                                                                                  |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`      | Biome linting and formatting checks (`npm run format` fixes them).                                                                            |
| `npm run typecheck` | `tsc` in every workspace.                                                                                                                     |
| `npm test`          | Vitest unit, API and component tests.                                                                                                         |
| `npm run check`     | Lint, typecheck and the unit and component tests in one go. CI runs the same three separately.                                                |
| `npm run test:e2e`  | Builds the frontend, starts the backend against `e2e/fixtures/posts/` and `vite preview`, then runs Playwright with axe accessibility checks. |

The e2e servers use ports 3100 and 4173 by default; set `E2E_BACKEND_PORT` and `E2E_FRONTEND_PORT` to change them. `npm run test:e2e:local` runs e2e on ports claimed with [`whamming`](https://github.com/trondhindenes/whamming) when it is installed, so parallel sessions don't collide, and on the default ports otherwise. GitHub Actions runs lint, typecheck and the unit tests on every pull request; its e2e job is off for now to keep CI light, so run e2e locally.

This repo is a test bed for koding.
