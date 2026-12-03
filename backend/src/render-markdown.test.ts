import { describe, expect, it } from "vitest";
import { renderMarkdown } from "./render-markdown.ts";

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

    expect(html).toContain('<img src="https://images.example.com/lake.jpg" alt="A lake at dawn">');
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
