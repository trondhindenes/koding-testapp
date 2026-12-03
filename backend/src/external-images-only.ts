import type { Element, ElementContent, Root, RootContent } from "hast";
import type { VFile } from "vfile";
import { resolveBundleImage } from "./bundle-files.ts";

/** What the image step needs to know about the Post being rendered. */
export type ImageContext = {
  slug: string;
  /** The Bundle's folder, or `undefined` for a flat Post (which has no images of its own). */
  bundleDir?: string;
  warn: (message: string) => void;
};

/**
 * A rehype step, the one rule for images in a Post:
 * - an external `https` image is kept;
 * - a relative image in a Bundle that points at an existing image file inside it is rewritten
 *   to `/api/posts/<slug>/files/<path>`;
 * - everything else (plain `http`, site paths, a relative image in a flat Post, a path leading
 *   out of the Bundle, a missing file) is replaced by its alt text, so the reader still sees
 *   what it was. A missing file also logs a warning.
 * Kept images load lazily; one with a markdown title gets a caption (`<figure>`).
 *
 * It runs after sanitizing, so the rewritten site path is ours and not the author's.
 */
export function imageRules() {
  return async (tree: Root, file: VFile) => {
    const context = file.data.imageContext as ImageContext | undefined;
    await visit(tree, context);
  };
}

async function visit(parent: Root | Element, context: ImageContext | undefined) {
  const children: RootContent[] = [];
  for (const child of parent.children as RootContent[]) {
    if (child.type !== "element") {
      children.push(child);
      continue;
    }
    if (child.tagName === "img") {
      children.push((await handleImage(child, context)) ?? child);
      continue;
    }
    await visit(child, context);
    children.push(child);
  }
  parent.children = children as typeof parent.children;
  if (parent.type === "element" && parent.tagName === "p") captionLoneImage(parent);
}

/** Returns the replacement for an image, or `undefined` to keep the (updated) element. */
async function handleImage(
  img: Element,
  context: ImageContext | undefined,
): Promise<RootContent | undefined> {
  const alt: RootContent = { type: "text", value: String(img.properties.alt ?? "") };
  const src = img.properties.src;
  if (typeof src !== "string") return alt;

  if (isExternalHttps(src)) {
    markLazy(img);
    return undefined;
  }
  if (!context?.bundleDir || hasScheme(src) || src.startsWith("/")) return alt;

  const path = decode(src);
  const found = await resolveBundleImage(context.bundleDir, path);
  if (found.kind === "outside") return alt;
  if (found.kind === "missing") {
    context.warn(
      `Post ${context.slug} refers to the image ${path}, which is not an image file in its Bundle. It shows as alt text.`,
    );
    return alt;
  }
  const encoded = path
    .split("/")
    .filter((part) => part !== "" && part !== ".")
    .map(encodeURIComponent)
    .join("/");
  img.properties.src = `/api/posts/${encodeURIComponent(context.slug)}/files/${encoded}`;
  markLazy(img);
  return undefined;
}

function markLazy(img: Element) {
  img.properties.loading = "lazy";
}

/** A paragraph holding only an image with a title becomes a `<figure>` captioned by the title. */
function captionLoneImage(p: Element) {
  const content = p.children.filter((c) => !(c.type === "text" && c.value.trim() === ""));
  const img = content[0];
  if (content.length !== 1 || img?.type !== "element" || img.tagName !== "img") return;
  const title = img.properties.title;
  if (typeof title !== "string" || title === "") return;
  delete img.properties.title;
  p.tagName = "figure";
  p.children = [
    img,
    {
      type: "element",
      tagName: "figcaption",
      properties: {},
      children: [{ type: "text", value: title }],
    },
  ] satisfies ElementContent[];
}

function decode(src: string): string {
  try {
    return decodeURIComponent(src);
  } catch {
    return src;
  }
}

function hasScheme(src: string): boolean {
  return /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith("//");
}

function isExternalHttps(src: string): boolean {
  try {
    return new URL(src).protocol === "https:";
  } catch {
    return false; // Not an absolute URL.
  }
}
