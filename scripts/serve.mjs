// Serves dist/ locally for previewing: npm run preview (PORT=8080 by default).
import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";

const dist = new URL("../dist", import.meta.url).pathname;
const port = Number(process.env.PORT) || 8080;
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".xml": "application/rss+xml",
  ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };

createServer((req, res) => {
  let file = join(dist, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!file.startsWith(dist)) file = join(dist, "404.html");
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, "index.html");
  const found = existsSync(file);
  if (!found) file = join(dist, "404.html");
  res.writeHead(found ? 200 : 404, { "content-type": types[extname(file)] || "application/octet-stream" });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Previewing on http://localhost:${port}`));
