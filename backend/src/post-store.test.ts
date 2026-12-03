import { mkdir } from "node:fs/promises";
import { join } from "node:path";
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

describe("PostStore.listPosts summaries", () => {
  it("includes a Post's summary when its Frontmatter has one, and leaves it out otherwise", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile(
      "with.md",
      postFile(["title: With", "date: 2026-12-03", "summary: A short teaser."]),
    );
    await folder.addFile("without.md", postFile(["title: Without", "date: 2026-12-02"]));

    const posts = await createPostStore(folder.path).listPosts();

    expect(posts).toEqual([
      { slug: "with", title: "With", date: "2026-12-03", summary: "A short teaser." },
      { slug: "without", title: "Without", date: "2026-12-02" },
    ]);
  });
});

describe("PostStore.getPost", () => {
  it("returns a Post's metadata and its body rendered as HTML", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile(
      "hello-world.md",
      postFile(["title: Hello, world", "date: 2026-12-03", "summary: Hi."], "The *first* Post."),
    );

    const post = await createPostStore(folder.path).getPost("hello-world");

    expect(post).toEqual({
      slug: "hello-world",
      title: "Hello, world",
      date: "2026-12-03",
      summary: "Hi.",
      html: "<p>The <em>first</em> Post.</p>",
    });
  });

  it("returns nothing for a Slug with no file", async () => {
    const folder = await tempPostsFolder();

    expect(await createPostStore(folder.path).getPost("missing")).toBeUndefined();
  });

  it("never reads a file outside the Posts Folder", async () => {
    const parent = await tempPostsFolder();
    await parent.addFile("secret.md", postFile(["title: Secret", "date: 2026-12-03"]));
    const postsFolder = join(parent.path, "posts");
    await mkdir(postsFolder);

    const store = createPostStore(postsFolder);

    expect(await store.getPost("../secret")).toBeUndefined();
    expect(await store.getPost("..%2Fsecret")).toBeUndefined();
  });
});
