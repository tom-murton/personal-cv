#!/usr/bin/env node
// Structural check of the built public site. Run after `npm run build`.
// Verifies, in dist/: every sitemap URL has a rendered page with a title and a self-referencing
// canonical; the sitemap, robots.txt and llms.txt exist; each page's internal links and stage
// assets resolve to files (or to a rule in _redirects); and the page count is not zero.
import { readFile, readdir, access } from "node:fs/promises";
import { join } from "node:path";
import { tsImport } from "tsx/esm/api";

const dist = join(process.cwd(), "dist");
const origin = "https://tommurton.com";
const problems = [];
const fail = (message) => problems.push(message);
const exists = (path) => access(path).then(() => true, () => false);

const sitemap = await readFile(join(dist, "sitemap.xml"), "utf8").catch(() => "");
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (urls.length === 0) fail("sitemap.xml is missing or lists no URLs");

for (const file of ["robots.txt", "llms.txt", "_redirects"]) {
  if (!(await exists(join(dist, file)))) fail(`dist/${file} is missing`);
}

const redirects = (await readFile(join(dist, "_redirects"), "utf8").catch(() => ""))
  .split("\n").map((line) => line.trim().split(/\s+/)[0]).filter((source) => source?.startsWith("/"));

const fileFor = (pathname) => {
  const clean = decodeURIComponent(pathname.replace(/\/$/, ""));
  return clean === "" ? "index.html" : `${clean.slice(1)}/index.html`;
};

for (const url of urls) {
  if (!url.startsWith(origin)) { fail(`${url}: not on ${origin}`); continue; }
  const pathname = new URL(url).pathname;
  const html = await readFile(join(dist, fileFor(pathname)), "utf8").catch(() => null);
  if (html === null) { fail(`${pathname}: no rendered page at dist/${fileFor(pathname)}`); continue; }
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1]?.trim();
  if (!title) fail(`${pathname}: empty or missing <title>`);
  const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  if (canonical !== url) fail(`${pathname}: canonical ${canonical ?? "(none)"} should be ${url}`);

  for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
    if (href.startsWith("//")) continue;
    const target = href.replace(/\/$/, "");
    const ok = (target !== "" && (await exists(join(dist, target)))) || (await exists(join(dist, fileFor(href)))) || redirects.includes(href) || redirects.includes(target);
    if (!ok) fail(`${pathname}: link to ${href} resolves to nothing in dist/`);
  }
}

// The page count is exact. The fixed pages are every page that is not an Agent log entry: home, projects,
// the eleven project pages, writing, the six stories, talks, the CV and /log. Change FIXED_PAGES only when
// one of those changes (a new world or a new Sanity story). Log entries are counted from their source files,
// so the weekly job that adds an entry never edits this test.
const FIXED_PAGES = 23;
const logFiles = (await readdir(join(process.cwd(), "src/content/log")).catch(() => [])).filter((f) => f.endsWith(".md"));
const entryFiles = logFiles.filter((f) => !f.startsWith("_"));
const standing = logFiles.includes("_how-this-log-is-made.md") ? 1 : 0;
const expected = FIXED_PAGES + entryFiles.length + standing;
if (urls.length !== expected) fail(`sitemap lists ${urls.length} pages; expected ${expected} (${FIXED_PAGES} fixed + ${entryFiles.length} log entries + ${standing} standing page)`);

// Every log entry: in the sitemap, its own page carries the colophon inside its own article, and no page of the log holds an email address.
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const { parseFrontmatter } = await tsImport("./site/log.ts", import.meta.url);
const { visibleText } = await tsImport("./site/markdown.ts", import.meta.url);
const logPaths = ["/log", ...(standing ? ["/log/how-this-log-is-made"] : [])];
for (const file of entryFiles) {
  const source = await readFile(join(process.cwd(), "src/content/log", file), "utf8");
  // The canonical frontmatter parser, so a quoted slug ("a-slug") reads exactly as the build reads it.
  const slug = (() => { try { return parseFrontmatter(file, source).data.slug; } catch { return undefined; } })();
  if (!slug) { fail(`${file}: no slug`); continue; }
  const path = `/log/${slug}`;
  logPaths.push(path);
  if (!urls.includes(`${origin}${path}`)) fail(`${path}: not in the sitemap`);
  const html = await readFile(join(dist, fileFor(path)), "utf8").catch(() => "");
  const article = html.match(new RegExp(`<article class="sheet article log-entry[^"]*" id="log-${slug}"[\\s\\S]*?</article>`))?.[0] ?? "";
  if (!article) fail(`${path}: no entry article`);
  else if (!/Agent log · automated\. Written by .+ from Tom's build records; reviewed by .+\. Published \d{1,2} [A-Z][a-z]+ \d{4}; sources checked \d{1,2} [A-Z][a-z]+ \d{4}\. Tom sets the rules and can pull any entry, but did not write this one\./.test(article)) fail(`${path}: the colophon is missing from its article`);
  if (!/<meta name="author" content="[^"]*\(automated\)">/.test(html)) fail(`${path}: author metadata does not name the agent`);
}
for (const path of logPaths) {
  const html = await readFile(join(dist, fileFor(path)), "utf8").catch(() => "");
  const m = EMAIL.exec(html) ?? EMAIL.exec(visibleText(html));   // the markup, then the text as read (tags stripped, entities decoded)
  if (m) fail(`${path}: contains an email address (${m[0]})`);
}
const llms = await readFile(join(dist, "llms.txt"), "utf8").catch(() => "");
for (const path of logPaths) if (!llms.includes(`${origin}${path}`)) fail(`llms.txt does not list ${path}`);

if (problems.length) {
  console.error(`verify-site: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`verify-site: ${urls.length} sitemap URLs (${FIXED_PAGES} fixed + ${entryFiles.length} log entries + ${standing} standing page) rendered with titles, canonicals and resolving internal links; every log entry has its colophon, and no log page holds an email address.`);
