import { mkdir, readdir, readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { PICTURE_EXTENSIONS } from "@koding/shared";
import { describe, expect, it, vi } from "vitest";
import { IMAGE_TYPES } from "./bundle-files.ts";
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
  it("returns a Post's Slug, Frontmatter fields and body rendered as HTML", async () => {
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

describe("Drafts", () => {
  it("leaves a Draft out of the listing and never returns it", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("ready.md", postFile(["title: Ready", "date: 2026-12-03"]));
    await folder.addFile("wip.md", postFile(["title: WIP", "date: 2026-12-03", "draft: true"]));
    const store = createPostStore(folder.path);

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["ready"]);
    expect(await store.getPost("wip")).toBeUndefined();
  });

  it("treats `draft: false` as a normal Post", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("done.md", postFile(["title: Done", "date: 2026-12-03", "draft: false"]));

    expect((await createPostStore(folder.path).listPosts()).map((post) => post.slug)).toEqual([
      "done",
    ]);
  });
});

describe("Broken Posts", () => {
  const brokenFiles: Record<string, string> = {
    "unreadable Frontmatter": "---\ntitle: [unclosed\ndate: 2026-12-03\n---\n\nBody.\n",
    "a missing title": postFile(["date: 2026-12-03"]),
    "a missing date": postFile(["title: No date"]),
    "a date that is not a calendar day": postFile(["title: Vague", "date: next tuesday"]),
    "a date with a time of day": postFile(["title: Timed", "date: 2026-12-03 01:00:00 +03:00"]),
    "a date that doesn't exist": postFile(["title: Impossible", "date: 2026-02-30"]),
    "no Frontmatter at all": "Just a body.\n",
  };

  for (const [problem, content] of Object.entries(brokenFiles)) {
    it(`leaves out a Post with ${problem}, never returns it, and warns naming the file`, async () => {
      const folder = await tempPostsFolder();
      await folder.addFile("good.md", postFile(["title: Good", "date: 2026-12-03"]));
      await folder.addFile("broken.md", content);
      const warn = vi.fn();
      const store = createPostStore(folder.path, { warn });

      expect((await store.listPosts()).map((post) => post.slug)).toEqual(["good"]);
      expect(await store.getPost("broken")).toBeUndefined();
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("broken.md"));
    });
  }
});

describe("listing order", () => {
  it("shows a Post dated in the future like any other", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("today.md", postFile(["title: Today", "date: 2026-12-03"]));
    await folder.addFile("future.md", postFile(["title: Future", "date: 2099-01-01"]));
    const store = createPostStore(folder.path);

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["future", "today"]);
    expect(await store.getPost("future")).toBeDefined();
  });

  it("sorts Posts that share a date by Slug, alphabetically", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("cherry.md", postFile(["title: Cherry", "date: 2026-12-03"]));
    await folder.addFile("apple.md", postFile(["title: Apple", "date: 2026-12-03"]));
    await folder.addFile("banana.md", postFile(["title: Banana", "date: 2026-12-03"]));
    await folder.addFile("older.md", postFile(["title: Older", "date: 2026-01-01"]));

    expect((await createPostStore(folder.path).listPosts()).map((post) => post.slug)).toEqual([
      "apple",
      "banana",
      "cherry",
      "older",
    ]);
  });
});

describe("Bundles", () => {
  const bundle = (title: string, extra: string[] = []) =>
    postFile([`title: ${title}`, "date: 2026-12-03", ...extra]);

  it("lists and opens a Bundle with the folder name as its Slug, next to a flat Post", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("flat.md", bundle("Flat"));
    await folder.addFile("pictured/index.md", bundle("Pictured", []));
    const store = createPostStore(folder.path);

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["flat", "pictured"]);
    expect((await store.getPost("pictured"))?.title).toBe("Pictured");
    expect((await store.getPost("flat"))?.title).toBe("Flat");
  });

  it("never treats anything inside a Bundle as a Post of its own", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("pictured/index.md", bundle("Pictured"));
    await folder.addFile("pictured/other.md", bundle("Other"));
    await folder.addFile("pictured/nested/index.md", bundle("Nested"));
    const store = createPostStore(folder.path);

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["pictured"]);
    expect(await store.getPost("pictured/other")).toBeUndefined();
    expect(await store.getPost("pictured/nested")).toBeUndefined();
  });

  it("hides a Bundle folder with no index.md, or only Index.md, and warns naming the folder", async () => {
    const folder = await tempPostsFolder();
    await mkdir(join(folder.path, "empty"));
    await folder.addFile("shouting/Index.md", bundle("Shouting"));
    const warn = vi.fn();
    const store = createPostStore(folder.path, { warn });

    expect(await store.listPosts()).toEqual([]);
    expect(await store.getPost("shouting")).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("empty/"));
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("shouting/"));
  });

  it("hides a flat Post and a Bundle that share a Slug, and warns naming both", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("clash.md", bundle("Flat clash"));
    await folder.addFile("clash/index.md", bundle("Bundle clash"));
    await folder.addFile("fine.md", bundle("Fine"));
    const warn = vi.fn();
    const store = createPostStore(folder.path, { warn });

    expect((await store.listPosts()).map((post) => post.slug)).toEqual(["fine"]);
    expect(await store.getPost("clash")).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(
      expect.stringMatching(/clash\.md.*clash\/|clash\/.*clash\.md/),
    );
  });

  it("ignores folders starting with . or _ without a warning", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile(".git/index.md", bundle("Git"));
    await folder.addFile("_drafts/index.md", bundle("Hidden"));
    await mkdir(join(folder.path, "_assets"));
    const warn = vi.fn();
    const store = createPostStore(folder.path, { warn });

    expect(await store.listPosts()).toEqual([]);
    expect(await store.getPost("_drafts")).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it("hides a Draft Bundle from the listing and returns undefined for it", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("wip/index.md", bundle("WIP", ["draft: true"]));
    const store = createPostStore(folder.path);

    expect(await store.listPosts()).toEqual([]);
    expect(await store.getPost("wip")).toBeUndefined();
  });

  it("never lets a Slug reach a file outside the Posts Folder", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("../outside.md", bundle("Outside"));
    await folder.addFile("pictured/index.md", bundle("Pictured"));
    const store = createPostStore(folder.path);

    expect(await store.getPost("../outside")).toBeUndefined();
    expect(await store.getPost("pictured/../../outside")).toBeUndefined();
    await rm(join(folder.path, "..", "outside.md"));
  });
});

describe("PostStore.createPost", () => {
  const valid = { title: "Hi", slug: "hi", date: "2026-12-05", draft: false, body: "Text." };

  it("round-trips YAML-special titles and summaries through getPost", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);
    const title = `- A: "quoted" # not a comment 'x'`;
    const summary = `#1: it's - "fine"`;

    const result = await store.createPost({ ...valid, title, summary, body: "Hello **there**" });

    expect(result.status).toBe("created");
    const post = await store.getPost("hi");
    expect(post).toMatchObject({ slug: "hi", title, summary, date: "2026-12-05" });
    expect(post?.html).toContain("<strong>there</strong>");
    expect((await store.listPosts()).map((p) => p.slug)).toEqual(["hi"]);
    expect(await readdir(folder.path)).toEqual(["hi.md"]);
  });

  it("writes draft: true for a Draft, which readers don't see", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);

    await store.createPost({ ...valid, draft: true });

    expect(await readFile(join(folder.path, "hi.md"), "utf8")).toContain("draft: true");
    expect(await store.getPost("hi")).toBeUndefined();
  });

  it.each([
    ["a flat Post", "hi.md", "x"],
    ["a Bundle", "hi/index.md", "x"],
    ["a Broken Post", "hi/notes.txt", "x"],
  ])("refuses a Slug used by %s and changes nothing", async (_name, file, content) => {
    const folder = await tempPostsFolder();
    await folder.addFile(file, content);
    const store = createPostStore(folder.path);

    expect(await store.createPost(valid)).toEqual({ status: "slug-taken" });
    expect(await readdir(folder.path)).toEqual([file.split("/")[0]]);
    expect(await readFile(join(folder.path, file), "utf8")).toBe(content);
  });

  it("lets only one of two saves racing for a Slug win", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);

    const results = await Promise.all([store.createPost(valid), store.createPost(valid)]);

    expect(results.map((r) => r.status).sort()).toEqual(["created", "slug-taken"]);
    expect(await readdir(folder.path)).toEqual(["hi.md"]);
  });

  it.each([
    [{ title: " " }, "title"],
    [{ slug: "Bad Slug" }, "slug"],
    [{ slug: "a--b" }, "slug"],
    [{ slug: "../x" }, "slug"],
    [{ date: "2026-02-30" }, "date"],
    [{ date: "2026-12-05T10:00:00Z" }, "date"],
    [{ draft: "yes" }, "draft"],
    [{ body: 3 }, "body"],
  ])("refuses %j", async (change, field) => {
    const folder = await tempPostsFolder();

    const result = await createPostStore(folder.path).createPost({ ...valid, ...change });

    expect(result).toMatchObject({ status: "invalid" });
    expect(result.status === "invalid" && Object.keys(result.fields)).toEqual([field]);
    expect(await readdir(folder.path)).toEqual([]);
  });
});

describe("PostStore.createPost with pictures", () => {
  const valid = {
    title: "Hi",
    slug: "hi",
    date: "2026-12-05",
    draft: false,
    body: "![A cat](images/cat.png)",
  };
  const png = (name: string) => ({ name, data: new Uint8Array([137, 80, 78, 71]) });

  it("serves the same picture types as Bundles", () => {
    expect([...PICTURE_EXTENSIONS].sort()).toEqual(Object.keys(IMAGE_TYPES).sort());
  });

  it("writes a Bundle that reads back with its picture", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);

    const result = await store.createPost(valid, [png("Cat.PNG")]);

    expect(result.status).toBe("created");
    expect(await readdir(folder.path)).toEqual(["hi"]);
    expect((await readdir(join(folder.path, "hi"))).sort()).toEqual(["images", "index.md"]);
    const post = await store.getPost("hi");
    expect(post?.html).toContain('src="/api/posts/hi/files/images/cat.png"');
    const image = await store.getImage("hi", "images/cat.png");
    expect(image?.contentType).toBe("image/png");
    expect(await readFile(image?.file ?? "")).toEqual(Buffer.from([137, 80, 78, 71]));
  });

  it("cleans picture names and numbers a repeated name", async () => {
    const folder = await tempPostsFolder();
    await createPostStore(folder.path).createPost(valid, [
      png("My Photo!.png"),
      png("my-photo-.PNG"),
      png("my-photo-.png"),
    ]);
    expect((await readdir(join(folder.path, "hi", "images"))).sort()).toEqual([
      "my-photo--2.png",
      "my-photo--3.png",
      "my-photo-.png",
    ]);
  });

  it.each([
    [{ name: "notes.txt", data: new Uint8Array(1) }, "notes.txt"],
    [{ name: "huge.png", data: new Uint8Array(10 * 1024 * 1024 + 1) }, "huge.png"],
  ])("refuses a bad picture by name and writes nothing", async (picture, name) => {
    const folder = await tempPostsFolder();

    const result = await createPostStore(folder.path).createPost(valid, [png("ok.png"), picture]);

    expect(result.status === "invalid" && result.fields.pictures).toContain(name);
    expect(await readdir(folder.path)).toEqual([]);
  });

  it("refuses a Slug used by a flat file, a Bundle or a Broken Post", async () => {
    const folder = await tempPostsFolder();
    await folder.addFile("hi.md", postFile(["title: x", "date: 2026-01-01"]));
    await folder.addFile("other/index.md", postFile(["title: x", "date: 2026-01-01"]));
    await mkdir(join(folder.path, "empty"));
    const store = createPostStore(folder.path);

    for (const slug of ["hi", "other", "empty"]) {
      expect(await store.createPost({ ...valid, slug }, [png("a.png")])).toEqual({
        status: "slug-taken",
      });
    }
    expect((await readdir(folder.path)).sort()).toEqual(["empty", "hi.md", "other"]);
  });

  it("leaves no partial Bundle when a write fails", async () => {
    const folder = await tempPostsFolder();
    const store = createPostStore(folder.path);
    // Not a Uint8Array, so writing it fails after the folder was started.
    const broken = { name: "b.png", data: 5 as unknown as Uint8Array };

    await expect(store.createPost(valid, [png("a.png"), broken])).rejects.toThrow();

    expect(await readdir(folder.path)).toEqual([]);
  });
});
