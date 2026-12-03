import rehypeShikiFromHighlighter from "@shikijs/rehype/core";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import remarkParse from "remark-parse";
import remarkRehype from "remark-rehype";
import { createHighlighter, createJavaScriptRegexEngine } from "shiki";
import { unified } from "unified";
import { type ImageContext, imageRules } from "./external-images-only.ts";

// Sanitizing also keeps what captions need: an image title, and `figure`/`figcaption` (which this
// pipeline only creates itself, since raw HTML is dropped). `loading` is added after sanitizing.
const SCHEMA = {
  ...defaultSchema,
  tagNames: [...(defaultSchema.tagNames ?? []), "figure", "figcaption"],
  attributes: {
    ...defaultSchema.attributes,
    img: [...(defaultSchema.attributes?.img ?? []), "title"],
  },
};

const THEMES = { light: "github-light-default", dark: "github-dark-default" } as const;

let processorPromise: ReturnType<typeof buildProcessor> | undefined;

/**
 * Builds the markdown pipeline once. Starting the highlighter is the slow part, so the server
 * calls `prepareMarkdownRenderer` at start-up and readers never wait for it.
 *
 * Order matters:
 * 1. Raw HTML in a Post's markdown is dropped (remark-rehype's default).
 * 2. The result is sanitized, so nothing a Post contains can run script in the reader's browser.
 *    Sanitizing keeps `language-*` classes on code, which tell Shiki the language.
 * 3. Images are checked: external `https` ones stay, a Bundle's own are rewritten to a site address
 *    (so this must come after sanitizing), and all others become alt text.
 * 4. Shiki highlights code blocks last. Its output is trusted: it escapes the code text and only
 *    adds its own spans and colour styles, which sanitizing would otherwise strip.
 *
 * `defaultColor: false` makes Shiki emit both themes as CSS variables (--shiki-light and
 * --shiki-dark) instead of fixed colours, so the frontend's theme picks one per colour scheme.
 */
export function prepareMarkdownRenderer() {
  processorPromise ??= buildProcessor();
  return processorPromise;
}

async function buildProcessor() {
  const highlighter = await createHighlighter({
    themes: Object.values(THEMES),
    langs: [],
    // The JavaScript regex engine starts much faster than the default WebAssembly one.
    engine: createJavaScriptRegexEngine(),
  });
  return unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeSanitize, SCHEMA)
    .use(imageRules)
    .use(rehypeShikiFromHighlighter, highlighter, {
      themes: THEMES,
      defaultColor: false,
      // Languages load the first time a Post uses them.
      lazy: true,
      // A code block with no language is left alone. One with a language Shiki doesn't know
      // is left as plain code too, instead of failing the whole Post.
      onError: (error) => {
        if (!isUnknownLanguage(error)) throw error;
      },
    })
    .use(rehypeStringify);
}

function isUnknownLanguage(error: unknown): boolean {
  return error instanceof Error && /Language `.*` is not included/.test(error.message);
}

/**
 * Renders a Post's markdown body to sanitized HTML, with highlighted code blocks. `images` says
 * which Post this is and where its Bundle is, so its relative images can be shown.
 */
export async function renderMarkdown(markdown: string, images?: ImageContext): Promise<string> {
  const processor = await prepareMarkdownRenderer();
  return String(await processor.process({ value: markdown, data: { imageContext: images } }));
}
