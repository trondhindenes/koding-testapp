import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";

/**
 * Creates an empty temporary Posts Folder that is deleted after the test.
 * Call it inside a test; `addFile` writes a file into the folder.
 */
export async function tempPostsFolder() {
  const path = await mkdtemp(join(tmpdir(), "koding-posts-"));
  afterEach(() => rm(path, { recursive: true, force: true }));
  return {
    path,
    addFile: (name: string, content: string) => writeFile(join(path, name), content),
  };
}

/** Markdown for a Post file with the given Frontmatter lines and body. */
export function postFile(frontmatter: string[], body = "Some text."): string {
  return `---\n${frontmatter.join("\n")}\n---\n\n${body}\n`;
}
