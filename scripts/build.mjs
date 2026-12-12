// Builds the blog: posts/*.md -> dist/, plus public/ copied as-is.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { marked } from "marked";

const root = new URL("..", import.meta.url).pathname;
const out = join(root, "dist");
const site = JSON.parse(readFileSync(join(root, "site.json"), "utf8"));
// Netlify sets URL to the site's main address during builds.
const siteUrl = (process.env.URL || site.url || "http://localhost:8080").replace(/\/$/, "");

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Reads the "---" block at the top of a post: simple "key: value" lines.
function parseFrontMatter(text, file) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!match) throw new Error(`${file}: missing front matter (--- title/date ---)`);
  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (m) data[m[1]] = m[2].replace(/^(["'])(.*)\1$/, "$2").trim();
  }
  return { data, body: text.slice(match[0].length) };
}

function loadPosts() {
  const dir = join(root, "posts");
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((file) => {
      const { data, body } = parseFrontMatter(readFileSync(join(dir, file), "utf8"), file);
      if (!data.title) throw new Error(`posts/${file}: missing "title"`);
      const date = new Date(data.date);
      if (Number.isNaN(date.getTime())) throw new Error(`posts/${file}: missing or invalid "date" (use YYYY-MM-DD)`);
      return {
        slug: file.replace(/\.md$/, ""),
        title: data.title,
        description: data.description || "",
        draft: data.draft === "true",
        date,
        html: marked.parse(body),
      };
    })
    .filter((p) => !p.draft)
    .sort((a, b) => b.date - a.date);
}

const formatDate = (d) =>
  d.toLocaleDateString(site.language || "en", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
const isoDate = (d) => d.toISOString().slice(0, 10);

const layout = ({ title, description, content }) => `<!DOCTYPE html>
<html lang="${escape(site.language || "en")}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title ? `${title} · ${site.title}` : site.title)}</title>
<meta name="description" content="${escape(description || site.description)}">
<link rel="stylesheet" href="/style.css">
<link rel="alternate" type="application/rss+xml" title="${escape(site.title)}" href="/feed.xml">
</head>
<body>
<header class="site-header"><a href="/" class="site-title">${escape(site.title)}</a></header>
<main>
${content}
</main>
<footer class="site-footer">© ${new Date().getUTCFullYear()} ${escape(site.author)} · <a href="/feed.xml">RSS</a></footer>
</body>
</html>
`;

const indexPage = (posts) =>
  layout({
    content: `<p class="intro">${escape(site.description)}</p>
<ul class="post-list">
${posts
  .map(
    (p) => `<li>
  <time datetime="${isoDate(p.date)}">${formatDate(p.date)}</time>
  <a href="/posts/${p.slug}/">${escape(p.title)}</a>
  ${p.description ? `<p>${escape(p.description)}</p>` : ""}
</li>`,
  )
  .join("\n")}
</ul>`,
  });

const postPage = (p) =>
  layout({
    title: p.title,
    description: p.description,
    content: `<article>
<h1>${escape(p.title)}</h1>
<time datetime="${isoDate(p.date)}">${formatDate(p.date)}</time>
${p.html}
</article>
<p class="back"><a href="/">← All posts</a></p>`,
  });

const notFoundPage = () =>
  layout({ title: "Not found", content: `<h1>Page not found</h1><p><a href="/">Go to the front page</a></p>` });

const feed = (posts) => `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${escape(site.title)}</title>
<link>${siteUrl}/</link>
<description>${escape(site.description)}</description>
<atom:link href="${siteUrl}/feed.xml" rel="self" type="application/rss+xml"/>
${posts
  .slice(0, 20)
  .map(
    (p) => `<item>
<title>${escape(p.title)}</title>
<link>${siteUrl}/posts/${p.slug}/</link>
<guid>${siteUrl}/posts/${p.slug}/</guid>
<pubDate>${p.date.toUTCString()}</pubDate>
<description>${escape(p.html)}</description>
</item>`,
  )
  .join("\n")}
</channel>
</rss>
`;

function write(path, content) {
  mkdirSync(join(path, ".."), { recursive: true });
  writeFileSync(path, content);
}

const posts = loadPosts();
rmSync(out, { recursive: true, force: true });
if (existsSync(join(root, "public"))) cpSync(join(root, "public"), out, { recursive: true });
write(join(out, "index.html"), indexPage(posts));
write(join(out, "404.html"), notFoundPage());
write(join(out, "feed.xml"), feed(posts));
for (const p of posts) write(join(out, "posts", p.slug, "index.html"), postPage(p));
console.log(`Built ${posts.length} post(s) into dist/`);
