import rehypeShiki from "@shikijs/rehype";
import rehypeSanitize from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { unified } from "unified";

// Order matters:
// 1. Raw HTML in a Post's markdown is dropped (remark-rehype's default).
// 2. The result is sanitized, so nothing a Post contains can run script in the reader's browser.
//    Sanitizing keeps `language-*` classes on code, which tell Shiki the language.
// 3. Shiki highlights code blocks last. Its output is trusted: it escapes the code text and only
//    adds its own spans and colour styles, which sanitizing would otherwise strip.
//
// `defaultColor: false` makes Shiki emit both themes as CSS variables (--shiki-light and
// --shiki-dark) instead of fixed colours, so the frontend's theme picks one per colour scheme.
const processor = unified()
  .use(remarkParse)
  .use(remarkRehype)
  .use(rehypeSanitize)
  .use(rehypeShiki, {
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
    lazy: true,
    // A code block with no language is left alone. One with a language Shiki doesn't know is
    // left as plain code too, instead of failing the whole Post.
    onError: (error) => {
      if (!isUnknownLanguage(error)) throw error;
    },
  })
  .use(rehypeStringify);

function isUnknownLanguage(error: unknown): boolean {
  return error instanceof Error && /Language `.*` is not included/.test(error.message);
}

/** Renders a Post's markdown body to sanitized HTML, with highlighted code blocks. */
export async function renderMarkdown(markdown: string): Promise<string> {
  return String(await processor.process(markdown));
}
