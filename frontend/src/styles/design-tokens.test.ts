// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// Warm minimal is a placeholder until a proper design language arrives, so every design value
// lives in tokens.css. Changing the look should mean changing that one file.

const srcFolder = fileURLToPath(new URL("..", import.meta.url));
const tokensFile = join(srcFolder, "styles", "tokens.css");

function filesIn(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(join(folder, entry.name)) : [join(folder, entry.name)],
  );
}

const styledFiles = filesIn(srcFolder).filter(
  (file) => /\.(css|tsx)$/.test(file) && file !== tokensFile && !file.endsWith(".test.tsx"),
);

const hardCodedValues = [
  { name: "a colour", pattern: /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(/ },
  { name: "a font size", pattern: /font-size:(?!\s*var\()[^;]+;/ },
  { name: "a font family", pattern: /font-family:(?!\s*(?:var\(|inherit))[^;]+;/ },
];

describe("design tokens", () => {
  it("are the only place colours, font sizes and font families are set", () => {
    const problems = styledFiles.flatMap((file) => {
      const content = readFileSync(file, "utf8");
      return hardCodedValues
        .filter(({ pattern }) => pattern.test(content))
        .map(({ name }) => `${relative(srcFolder, file)} hard-codes ${name}`);
    });

    expect(problems).toEqual([]);
  });

  it("exist", () => {
    expect(readFileSync(tokensFile, "utf8")).toContain("--color-accent");
  });
});
