import { realpath, stat } from "node:fs/promises";
import { extname, isAbsolute, relative, resolve } from "node:path";

/** The only file types a Bundle serves, with their fixed content types. */
export const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export type BundleFile =
  | { kind: "ok"; file: string; contentType: string }
  /** The file name leads out of the Bundle, directly or through a symbolic link. */
  | { kind: "outside" }
  /** No such file, not a file, or not an image type that is served. */
  | { kind: "missing" };

function isInside(root: string, target: string): boolean {
  const rel = relative(root, target);
  return rel !== "" && !rel.startsWith("..") && !isAbsolute(rel);
}

/**
 * Finds an image file inside a Bundle by its name relative to the Bundle folder. The real location
 * (after symbolic links) is compared with the Bundle's own real location, so `..`, absolute names
 * and links leading out are all caught by one check.
 */
export async function resolveBundleImage(
  bundleDir: string,
  relativePath: string,
): Promise<BundleFile> {
  if (relativePath === "" || relativePath.includes("\0") || isAbsolute(relativePath)) {
    return { kind: "outside" };
  }
  const lexical = resolve(bundleDir, relativePath);
  if (!isInside(resolve(bundleDir), lexical)) return { kind: "outside" };

  let bundleReal: string;
  let fileReal: string;
  try {
    bundleReal = await realpath(bundleDir);
    fileReal = await realpath(lexical);
  } catch {
    return { kind: "missing" };
  }
  if (!isInside(bundleReal, fileReal)) return { kind: "outside" };

  const contentType = IMAGE_TYPES[extname(fileReal).toLowerCase()];
  const isFile = (await stat(fileReal).catch(() => undefined))?.isFile();
  if (!contentType || !isFile) return { kind: "missing" };
  return { kind: "ok", file: fileReal, contentType };
}
