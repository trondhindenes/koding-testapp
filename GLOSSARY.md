# koding-testapp

A simple blog. Posts are written as markdown files in a folder and read through a React frontend.

## Language

**Post**:
One blog entry, stored in the Posts Folder as one markdown file or as a Bundle.
_Avoid_: Article, entry

**Posts Folder**:
The folder holding every Post, flat file or Bundle. Only its top level holds Posts. It is the blog's only storage.
_Avoid_: Database, content directory

**Slug**:
A Post's name in URLs: its filename without `.md`, or its Bundle's folder name.
_Avoid_: ID, permalink, path

**Bundle**:
A Post stored as a folder: its `index.md` plus the files it uses. Everything inside belongs to that Post.
_Avoid_: Post folder

**Frontmatter**:
The metadata block at the top of a Post's file (a Bundle's `index.md`): a required title and date, and an optional summary and draft flag.
_Avoid_: Header, metadata

**Draft**:
A Post marked as not ready. It is never listed or shown to readers.
_Avoid_: Unpublished, hidden post

**Broken Post**:
A file or Bundle in the Posts Folder that can't be read, whose Frontmatter can't be read or lacks a required field, a folder with no `index.md`, or a flat file and a Bundle sharing a Slug. It is treated as if it does not exist.
_Avoid_: Invalid post, corrupt post
