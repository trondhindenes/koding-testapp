# The Posts Folder is the only storage, and the Slug comes from the filename

Posts are markdown files in one folder, with no database, index or cache behind them; the backend reads the folder on every request. A Post's Slug is its filename without `.md`, not a Frontmatter field, so two Posts can never share a Slug and adding a Post is just adding a file. Renaming a file changes the Post's URL, which is the accepted cost.
