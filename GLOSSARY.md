# Blog

A static blog. Posts are Markdown files in a folder, built into a static site and hosted on Netlify.

## Language

**Post**:
One blog entry: one Markdown file at the top level of the Posts Folder.
_Avoid_: Article, entry

**Posts Folder**:
`posts/`, the folder holding every Post. It is the blog's only storage.
_Avoid_: Database, content directory

**Slug**:
A Post's name in URLs: its filename without `.md`. `posts/my-trip.md` is published at `/posts/my-trip/`.
_Avoid_: ID, permalink, path

**Front matter**:
The block between `---` lines at the top of a Post: a required `title` and `date` (`YYYY-MM-DD`), and an optional `description` and `draft`.
_Avoid_: Header, metadata

**Draft**:
A Post with `draft: true` in its Front matter. It is left out of the site and the feed.
_Avoid_: Unpublished, hidden post

**Public Folder**:
`public/`, files copied to the site as they are: the stylesheet, and images under `public/images/`, which Posts link as `/images/<file>`.
_Avoid_: Assets, static folder

**Build**:
Running `npm run build`, which turns the Posts Folder and the Public Folder into the finished site in `dist/`. Netlify runs it on every push to `main`. A Post whose Front matter lacks a title or has an invalid date fails the Build.
_Avoid_: Compile, deploy
