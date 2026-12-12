# The Posts Folder is the only storage, and the Slug comes from the filename

**Status:** Superseded by [ADR-0002](0002-static-site-built-from-the-posts-folder.md). This described the earlier app, with a backend and React frontend.

Posts live in one folder, with no database, index or cache behind them; the backend reads the folder on every request. A Post is a markdown file (`hello-world.md`) or a Bundle, a folder holding the Post's `index.md` and the files it uses (`hello-world/index.md`). Only the top level of the Posts Folder holds Posts; anything inside a Bundle belongs to that Post, and a Post's images live in its Bundle, served from there. A Post's Slug is its filename without `.md`, or its Bundle's folder name, not a Frontmatter field, so two Posts can never share a Slug (a flat file and a Bundle with the same Slug are both Broken Posts) and adding a Post is just adding a file or folder. Renaming a file or folder changes the Post's URL, which is the accepted cost.
