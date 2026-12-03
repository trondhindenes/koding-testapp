// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// GLOSSARY.md lists words to avoid for each term. This keeps them out of source code comments
// and strings, test names and UI text, so the language doesn't drift while code is being written.
// Identifiers, import paths and JSX attributes are not scanned: they follow the platform's
// vocabulary (an HTML `<article>`, `node:path`, `className="page"`).

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const sourceFolders = ["shared/src", "backend/src", "frontend/src", "e2e/tests"];

// A word only gets here if it is legitimate somewhere. Each entry says where and why.
const allowed: { word: string; file: RegExp; reason: string }[] = [
  {
    word: "path",
    file: /^(?:backend\/src\/(?:external-images-only|render-markdown\.test)|frontend\/src\/(?:api|test-support\/.*))\.tsx?$/,
    reason:
      "A URL path or route path, which is HTTP vocabulary. A Post's name in URLs is its Slug.",
  },
];

function avoidedWords(): string[] {
  const glossary = readFileSync(join(repoRoot, "GLOSSARY.md"), "utf8");
  return glossary
    .split("\n")
    .filter((line) => line.startsWith("_Avoid_:"))
    .flatMap((line) => line.slice("_Avoid_:".length).split(","))
    .map((word) => word.trim().toLowerCase())
    .filter(Boolean);
}

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(join(folder, entry.name)) : [join(folder, entry.name)],
  );
}

// Comments, string literals and JSX text: the places where words are written for people.
function prose(source: string): string {
  const withoutImports = source
    .replace(/^\s*(?:import|export)\b[^;]*?\bfrom\s+["'][^"']*["'];?/gm, "")
    .replace(/^\s*import\s+["'][^"']*["'];?/gm, "")
    .replace(/\$\{[^}]*\}/g, "")
    .replace(/\b(?:className|id|htmlFor|data-[\w-]+)=("[^"]*"|\{[^}]*\})/g, "");
  const comments = withoutImports.match(/\/\/.*|\/\*[\s\S]*?\*\//g) ?? [];
  const strings = withoutImports.match(/(["'`])(?:\\.|(?!\1)[^\\])*\1/g) ?? [];
  const jsxText = [...withoutImports.matchAll(/>([^<>{}=;]*[A-Za-z][^<>{}=;]*)</g)].map(
    (m) => m[1],
  );
  return [...comments, ...strings, ...jsxText].join("\n").toLowerCase();
}

const files = sourceFolders
  .flatMap((folder) => filesIn(join(repoRoot, folder)))
  .filter((file) => /\.(ts|tsx)$/.test(file) && !file.endsWith("glossary.test.ts"));

describe("the glossary", () => {
  it("lists words to avoid", () => {
    expect(avoidedWords().length).toBeGreaterThan(0);
  });

  it("has none of its avoided words in source code text, test names or UI text", () => {
    const words = avoidedWords();
    const problems = files.flatMap((file) => {
      const name = relative(repoRoot, file);
      const text = prose(readFileSync(file, "utf8"));
      return words
        .filter((word) => new RegExp(`\\b${word.replace(/\s+/g, "\\s+")}s?\\b`).test(text))
        .filter((word) => !allowed.some((a) => a.word === word && a.file.test(name)))
        .map((word) => `${name} uses "${word}", which GLOSSARY.md says to avoid`);
    });

    expect(problems).toEqual([]);
  });
});
