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
