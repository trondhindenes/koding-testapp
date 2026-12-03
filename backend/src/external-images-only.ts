import type { Element, Root, RootContent } from "hast";

/**
 * A rehype step: Posts may only show images from external `https` URLs. Any other image
 * (a relative or site path, or plain `http`) is replaced by its alt text, so the reader still
 * sees what it was.
 */
export function externalImagesOnly() {
  return (tree: Root) => {
    replaceImages(tree);
  };
}

function replaceImages(parent: Root | Element) {
  parent.children = parent.children.map((child): RootContent => {
    if (child.type !== "element") return child;
    if (child.tagName === "img" && !isExternalHttps(child.properties.src)) {
      return { type: "text", value: String(child.properties.alt ?? "") };
    }
    replaceImages(child);
    return child;
  });
}

function isExternalHttps(src: unknown): boolean {
  if (typeof src !== "string") return false;
  try {
    return new URL(src).protocol === "https:";
  } catch {
    return false; // Not an absolute URL.
  }
}
