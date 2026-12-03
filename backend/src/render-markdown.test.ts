import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./render-markdown.ts";
import { tempPostsFolder } from "./test-support/posts-folder.ts";

describe("renderMarkdown", () => {
  it("renders markdown to HTML", async () => {
    const html = await renderMarkdown(
      "## A heading\n\nSome *emphasis* and a [link](https://example.com).",
    );

    expect(html).toContain("<h2>A heading</h2>");
    expect(html).toContain("<em>emphasis</em>");
    expect(html).toContain('<a href="https://example.com">link</a>');
  });

  it("never lets a script through", async () => {
    const html = await renderMarkdown('Hi\n\n<script>alert("x")</script>\n');

    expect(html).not.toContain("<script");
    expect(html).not.toContain("alert");
  });

  it("never lets an event handler attribute through", async () => {
    const html = await renderMarkdown(
      '<img src="x" onerror="alert(1)">\n\n<p onclick="alert(2)">hi</p>',
    );

    expect(html).not.toMatch(/onerror|onclick/);
  });

  it("never keeps a javascript: link", async () => {
    const html = await renderMarkdown("[click me](javascript:alert(1))");

    expect(html).not.toContain("javascript:");
    expect(html).toContain("click me");
  });
});

describe("renderMarkdown code blocks", () => {
  it("highlights a fenced code block with a language, with colours for light and dark mode", async () => {
    const html = await renderMarkdown("```ts\nconst answer: number = 42;\n```");

    expect(html).toContain('class="shiki');
    expect(html).toMatch(/--shiki-light:#[0-9a-fA-F]{6}/);
    expect(html).toMatch(/--shiki-dark:#[0-9a-fA-F]{6}/);
    expect(html).toContain("answer");
  });

  it("renders a code block without a language as plain code", async () => {
    const html = await renderMarkdown("```\nplain text here\n```");

    expect(html).toContain("<pre><code>plain text here\n</code></pre>");
  });

  it("renders a code block with an unknown language as plain code instead of failing", async () => {
    const html = await renderMarkdown("```not-a-real-language\nstill shown\n```");

    expect(html).toContain("still shown");
    expect(html).not.toContain("shiki");
  });

  it("escapes markup inside code instead of running it", async () => {
    const html = await renderMarkdown('```html\n<script>alert("x")</script>\n```');

    expect(html).not.toContain("<script");
    expect(html).toContain("&#x3C;");
  });
});

describe("renderMarkdown images", () => {
  it("renders an image with an external https URL", async () => {
    const html = await renderMarkdown("![A lake at dawn](https://images.example.com/lake.jpg)");

    expect(html).toContain('src="https://images.example.com/lake.jpg"');
    expect(html).toContain('alt="A lake at dawn"');
  });

  it("never lets a javascript: image source through", async () => {
    const html = await renderMarkdown("![x](javascript:alert(1))");

    expect(html).not.toContain("javascript:");
  });
});

describe("renderMarkdown non-external images", () => {
  for (const [kind, src] of [
    ["a relative path", "picture.png"],
    ["an absolute path on this site", "/picture.png"],
    ["plain http", "http://images.example.com/lake.jpg"],
  ]) {
    it(`leaves out an image from ${kind}, keeping its alt text`, async () => {
      const html = await renderMarkdown(`Look: ![A lake at dawn](${src})`);

      expect(html).not.toContain("<img");
      expect(html).toContain("A lake at dawn");
    });
  }
});

describe("renderMarkdown Bundle images", () => {
  async function bundle(files: Record<string, string> = { "a.png": "x", "images/b.webp": "x" }) {
    const folder = await tempPostsFolder();
    for (const [name, content] of Object.entries(files))
      await folder.addFile(`post/${name}`, content);
    const warnings: string[] = [];
    const images = {
      slug: "post",
      bundleDir: `${folder.path}/post`,
      warn: (m: string) => warnings.push(m),
    };
    return { folder, warnings, images };
  }

  it("rewrites a relative image, in a subfolder too, and loads it lazily", async () => {
    const { images } = await bundle();
    const html = await renderMarkdown("![A](a.png)\n\n![B](images/b.webp)", images);

    expect(html).toContain('src="/api/posts/post/files/a.png"');
    expect(html).toContain('src="/api/posts/post/files/images/b.webp"');
    expect(html).toContain('loading="lazy"');
  });

  it("captions an image that has a title, and only that one", async () => {
    const { images } = await bundle();
    const html = await renderMarkdown('![A](a.png "Nice")\n\n![B](images/b.webp)', images);

    expect(html).toContain("<figure>");
    expect(html).toContain("<figcaption>Nice</figcaption>");
    expect(html.match(/<figure>/g)).toHaveLength(1);
  });

  it("shows alt text for a path leading out of the Bundle", async () => {
    const { images, warnings } = await bundle({ "a.png": "x", "../secret.png": "x" });
    const html = await renderMarkdown("![Out](../secret.png) ![Abs](/etc/passwd.png)", images);

    expect(html).not.toContain("<img");
    expect(html).toContain("Out");
    expect(warnings).toEqual([]);
  });

  it("shows alt text and warns for a missing file", async () => {
    const { images, warnings } = await bundle();
    const html = await renderMarkdown("![Gone](gone.png)", images);

    expect(html).not.toContain("<img");
    expect(html).toContain("Gone");
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("post");
    expect(warnings[0]).toContain("gone.png");
  });

  it("shows alt text for a relative image in a flat Post", async () => {
    const html = await renderMarkdown("![Flat](a.png)", { slug: "flat", warn: () => {} });

    expect(html).not.toContain("<img");
    expect(html).toContain("Flat");
  });
});
