import { describe, expect, it } from "vitest";
import { createPostStore } from "./post-store.ts";
import { postFile, tempPostsFolder } from "./test-support/posts-folder.ts";

describe("PostStore.listPosts", () => {
  it("lists a Post with its Slug from the filename and its title and date from the Frontmatter", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("hello-world.md", postFile(["title: Hello, world", "date: 2026-12-03"]));

    const posts = await createPostStore(folder.path).listPosts();

    expect(posts).toEqual([{ slug: "hello-world", title: "Hello, world", date: "2026-12-03" }]);
  });

  it("lists Posts newest first", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("middle.md", postFile(["title: Middle", "date: 2026-06-15"]));
    await folder.addFile("newest.md", postFile(["title: Newest", "date: 2026-12-03"]));
    await folder.addFile("oldest.md", postFile(["title: Oldest", "date: 2025-01-20"]));

    const posts = await createPostStore(folder.path).listPosts();

    expect(posts.map((post) => post.slug)).toEqual(["newest", "middle", "oldest"]);
  });

  it("reads a quoted date the same as an unquoted one", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("quoted.md", postFile(["title: Quoted", 'date: "2026-12-03"']));

    const [post] = await createPostStore(folder.path).listPosts();

    expect(post?.date).toBe("2026-12-03");
  });

  it("ignores files in the Posts Folder that are not markdown", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("a-post.md", postFile(["title: A Post", "date: 2026-12-03"]));
    await folder.addFile("notes.txt", "not a Post");

    const posts = await createPostStore(folder.path).listPosts();

    expect(posts.map((post) => post.slug)).toEqual(["a-post"]);
  });

  it("shows a Post added after the store was created on the next read", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);
    expect(await store.listPosts()).toEqual([]);

    await folder.addFile("later.md", postFile(["title: Later", "date: 2026-12-03"]));

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["later"]);
  });
});
