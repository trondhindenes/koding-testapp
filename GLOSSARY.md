# koding-testapp

A simple blog. Posts are written as markdown files in a folder and read through a React frontend.

## Language

**Post**:
One blog entry, stored as one markdown file in the Posts Folder.
_Avoid_: Article, entry, page

**Posts Folder**:
The folder holding every Post's file. It is the blog's only storage.
_Avoid_: Database, content directory

**Slug**:
A Post's name in URLs, taken from its filename without `.md`.
_Avoid_: ID, permalink, path

**Frontmatter**:
The metadata block at the top of a Post's file: a required title and date, and an optional summary and draft flag.
_Avoid_: Header, metadata

**Draft**:
A Post marked as not ready. It is never listed or shown to readers.
_Avoid_: Unpublished, hidden post

**Broken Post**:
A file in the Posts Folder that can't be read, or whose Frontmatter can't be read or lacks a required field. It is treated as if it does not exist.
_Avoid_: Invalid post, corrupt post
