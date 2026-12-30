#!/usr/bin/env node
// Structural check of the built public site. Run after `npm run build`.
// Verifies, in dist/: every sitemap URL has a rendered page with a title and a self-referencing
// canonical; the sitemap, robots.txt and llms.txt exist; each page's internal links and stage
// assets resolve to files (or to a rule in _redirects); and the page count is not zero.
import { readFile, readdir, access } from "node:fs/promises";
import { join } from "node:path";
import { load } from "cheerio";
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

  for (const [, href] of html.matchAll(/(?:href|src|poster)="(\/[^"#?]*)/g)) {
    if (href.startsWith("//")) continue;
    const target = href.replace(/\/$/, "");
    const ok = (target !== "" && (await exists(join(dist, target)))) || (await exists(join(dist, fileFor(href)))) || redirects.includes(href) || redirects.includes(target);
    if (!ok) fail(`${pathname}: link to ${href} resolves to nothing in dist/`);
  }
}

// These routes need direct, labelled links in the rendered content, even without scripts.
for (const [from, section, href] of [
  ["/", "#apps", "/projects"],
  ["/projects", ".roll", "/projects/weevolve"],
  ["/about", "#talks", "/talks"],
  ["/projects/level-best", ".proj", "https://levelbest.weevolve.app/reference/bleep-test-levels/"],
  ["/projects/pat-logbook", ".proj", "https://patbook.weevolve.app/guides/pat-certificate-records"],
]) {
  const $ = load(await readFile(join(dist, fileFor(from)), "utf8"));
  const links = $(section).find(`a[href="${href}"]`);
  const visible = links.filter((_, a) => $(a).text().trim() && !$(a).closest('[hidden], [aria-hidden="true"]').length);
  if (!visible.length) fail(`${from}: missing visible link to ${href} in ${section}`);
}

// The page count is exact. The fixed pages are every page that is not an Agent log entry: home, /projects,
// the eleven project pages (/projects/the-agents is the "How I build them" page), /about, writing, the six
// stories, talks, the CV and /log (24, all in the sitemap), plus the moved-page pointer at
// /projects/marketing-engine (not in the sitemap): 25. Change FIXED_PAGES only when
// one of those changes (a new world, a new Sanity story or a new alias). Log entries are counted from their
// source files, so the weekly job that adds an entry never edits this test.
const FIXED_PAGES = 25;
// Moved-page pointers: one per older slug in a world's `aliases` (src/content/worlds.ts).
const { worlds } = await tsImport("../src/content/worlds.ts", import.meta.url);
const pointers = worlds.flatMap((w) => (w.aliases ?? []).map((old) => ({ from: `/projects/${old}`, to: `/projects/${w.slug}` })));
for (const { from, to } of pointers) {
  const html = await readFile(join(dist, fileFor(from)), "utf8").catch(() => null);
  if (html === null) { fail(`${from}: the moved-page pointer is missing`); continue; }
  if (!html.includes(`<link rel="canonical" href="${origin}${to}">`)) fail(`${from}: its canonical should be ${origin}${to}`);
  if (!html.includes(`<meta http-equiv="refresh" content="0; url=${to}">`)) fail(`${from}: no immediate meta refresh to ${to}`);
  if (!html.includes(`href="${to}"`)) fail(`${from}: no plain link to ${to}`);
  if (!/<meta name="robots" content="noindex/.test(html)) fail(`${from}: the pointer should be noindex`);
  if (/<script/i.test(html)) fail(`${from}: the pointer should need no script`);
  if (urls.includes(`${origin}${from}`)) fail(`${from}: a moved page should not be in the sitemap`);
}
const logFiles = (await readdir(join(process.cwd(), "src/content/log")).catch(() => [])).filter((f) => f.endsWith(".md"));
const entryFiles = logFiles.filter((f) => !f.startsWith("_"));
const standing = logFiles.includes("_how-this-log-is-made.md") ? 1 : 0;
const expected = FIXED_PAGES + entryFiles.length + standing;
const rendered = urls.length + pointers.length;
if (rendered !== expected) fail(`${urls.length} sitemap pages + ${pointers.length} moved-page pointers = ${rendered}; expected ${expected} (${FIXED_PAGES} fixed + ${entryFiles.length} log entries + ${standing} standing page)`);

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
  const article = html.match(new RegExp(`<article class="[^"]*\\blog-entry\\b[^"]*" id="log-${slug}"[\\s\\S]*?</article>`))?.[0] ?? "";
  if (!article) fail(`${path}: no entry article`);
  else if (!/Agent log · automated\. Written by .+ from my build records; reviewed by .+\. Published \d{1,2} [A-Z][a-z]+ \d{4}; sources checked \d{1,2} [A-Z][a-z]+ \d{4}\. I set the rules and can pull any entry, but I didn't write this one\./.test(article)) fail(`${path}: the colophon is missing from its article`);
  if (!/<meta name="author" content="[^"]*\(automated\)">/.test(html)) fail(`${path}: author metadata does not name the agent`);
}
for (const path of logPaths) {
  const html = await readFile(join(dist, fileFor(path)), "utf8").catch(() => "");
  const m = EMAIL.exec(html) ?? EMAIL.exec(visibleText(html));   // the markup, then the text as read (tags stripped, entities decoded)
  if (m) fail(`${path}: contains an email address (${m[0]})`);
}
const llms = await readFile(join(dist, "llms.txt"), "utf8").catch(() => "");
for (const path of logPaths) if (!llms.includes(`${origin}${path}`)) fail(`llms.txt does not list ${path}`);
for (const { from } of pointers) if (llms.includes(`${origin}${from})`)) fail(`llms.txt lists the moved page ${from}`);

// Row 06 is "The agents": no page may show "Marketing Engine" as a row's name, a world's title or a page title,
// and llms.txt may not list a project under it. (A story's own label and body may still mention it.)
const OLD_TITLE = [/class="nm">Marketing Engine</, /<h1[^>]*>Marketing Engine<\/h1>/, /<title>Marketing Engine/, /data-world="marketing-engine"/];
for (const path of [...urls.map((u) => new URL(u).pathname), ...pointers.map((p) => p.from)]) {
  const html = await readFile(join(dist, fileFor(path)), "utf8").catch(() => "");
  for (const re of OLD_TITLE) if (re.test(html)) fail(`${path}: shows "Marketing Engine" as a row or page title (${re})`);
}
if (/^- \[Marketing Engine\]/m.test(llms)) fail("llms.txt lists a project called Marketing Engine");

// Generated files are public: none may hold an email address, and x.json holds only the generator's keys.
const generatedDir = join(process.cwd(), "src/content/generated");
for (const file of (await readdir(generatedDir).catch(() => [])).filter((f) => f.endsWith(".json"))) {
  const text = await readFile(join(generatedDir, file), "utf8");
  const m = EMAIL.exec(text);
  if (m) fail(`src/content/generated/${file}: contains an email address (${m[0]})`);
}
const xRaw = await readFile(join(generatedDir, "x.json"), "utf8").catch(() => null);
if (xRaw !== null) {
  let x = null;
  try { x = JSON.parse(xRaw); } catch { fail("x.json is not JSON"); }
  if (x) {
    const extra = Object.keys(x).filter((k) => !["generated", "handle", "posts"].includes(k));
    if (extra.length) fail(`x.json has keys the generator never writes: ${extra.join(", ")}`);
    for (const [i, post] of (Array.isArray(x.posts) ? x.posts : []).entries()) {
      const keys = Object.keys(post ?? {}).sort().join();
      if (keys !== "date,text,url") fail(`x.json post ${i + 1} has keys ${keys || "(none)"}; only date, text and url are allowed`);
    }
    if (!Array.isArray(x.posts)) fail("x.json has no posts list");
    if (typeof x.generated !== "string" || Number.isNaN(Date.parse(x.generated)) || new Date(x.generated).toISOString() !== x.generated) fail("x.json's generated is not an ISO timestamp");
    // The block is on home, beside About: each post's link, the profile and the disclosure, always together.
    const home = await readFile(join(dist, "index.html"), "utf8").catch(() => "");
    if (Array.isArray(x.posts) && x.posts.length) {
      for (const post of x.posts) if (!home.includes(`href="${post.url}"`)) fail(`About does not link the X post ${post.url}`);
      if (!home.includes("My agents draft these posts and they go out under rules I set.")) fail("About's X block is missing its disclosure");
      if (/platform\.twitter\.com|widgets\.js/.test(home)) fail("About loads an X script or embed");
    }
  }
}

// The December 2026 redesign. Every public page: no em dash in its title or description, no trace of the
// retired stage, every image with an alt and its size, no email address anywhere in the page.
const allPaths = [...urls.map((u) => new URL(u).pathname), ...pointers.map((p) => p.from), "/404"];
for (const path of allPaths) {
  const file = path === "/404" ? "404.html" : fileFor(path);
  const html = await readFile(join(dist, file), "utf8").catch(() => null);
  if (html === null) { fail(`${path}: missing (dist/${file})`); continue; }
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
  const description = html.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? "";
  // A story's description is Tom's own text from Sanity, quoted as written; every other description is the site's.
  if (/\u2014/.test(title) || (!path.startsWith("/writing/") && /\u2014/.test(description))) fail(`${path}: em dash in the title or meta description`);
  if (/stage\.js|stage-data|refresh\.js|data-sheet=|data-world=/.test(html)) fail(`${path}: still references the retired stage`);
  if (/Archivo/i.test(html)) fail(`${path}: uses Archivo`);
  for (const [img] of html.matchAll(/<img\b[^>]*>/g)) {
    if (!/\balt="/.test(img)) fail(`${path}: an image has no alt (${img.slice(0, 80)})`);
    if (!/\bwidth="\d+"/.test(img) || !/\bheight="\d+"/.test(img)) fail(`${path}: an image has no width and height (${img.slice(0, 80)})`);
  }
  const m = EMAIL.exec(html) ?? EMAIL.exec(visibleText(html));
  if (m) fail(`${path}: contains an email address (${m[0]})`);
  // Films (home's Marketing section, or anywhere): a native player that loads nothing until pressed. Never autoplay or muted autoplay.
  for (const [tag] of html.matchAll(/<video\b[^>]*>/g)) {
    if (!/\bposter="\/[^"]+"/.test(tag)) fail(`${path}: a <video> has no poster (${tag.slice(0, 80)})`);
    if (!/\bpreload="none"/.test(tag)) fail(`${path}: a <video> is not preload="none" (${tag.slice(0, 80)})`);
    if (/\bautoplay\b/i.test(tag)) fail(`${path}: a <video> autoplays (${tag.slice(0, 80)})`);
    if (!/\bcontrols\b/.test(tag) || !/\bplaysinline\b/.test(tag)) fail(`${path}: a <video> lacks controls or playsinline (${tag.slice(0, 80)})`);
    if (!/\bwidth="\d+"/.test(tag) || !/\bheight="\d+"/.test(tag)) fail(`${path}: a <video> has no width and height (${tag.slice(0, 80)})`);
  }
}

// Home: none of the wording Tom rejected in the design mock, and the anchors other URLs rely on
// (/#about lands on home's pointer to the About me page; the nav and inner pages point at #apps, #how and #marketing).
const homeHtml = await readFile(join(dist, "index.html"), "utf8").catch(() => "");
const homeText = visibleText(homeHtml);
const REJECTED = ["One person", "Ten apps.", "Many hands", "I decide. Many hands build", "In their own words", "In my own words", "The working apps", "No dice. No ads", "Every death is your fault", "instincts honest", "the machine", "How it's made", "Field notes", "keep those instincts"];
for (const phrase of REJECTED) if (homeText.toLowerCase().includes(phrase.toLowerCase())) fail(`home: contains the rejected wording "${phrase}"`);
for (const id of ["about", "apps", "how", "marketing", "log", "writing"]) if (!homeHtml.includes(`id="${id}"`)) fail(`home: no #${id} anchor`);

// The top bar (COPY-2.md): exactly these six items, in this order, on every page; CV, talks, X and WeEvolve are not in it.
const NAV = ["Apps", "How I build them", "Marketing", "Agent log", "Writing", "About me"];
for (const path of [...urls.map((u) => new URL(u).pathname), "/404"]) {
  const html = await readFile(join(dist, path === "/404" ? "404.html" : fileFor(path)), "utf8").catch(() => "");
  const nav = html.match(/<nav class="nav" aria-label="Site">([\s\S]*?)<\/nav>/)?.[1];
  if (nav === undefined) { fail(`${path}: no top bar`); continue; }
  const items = [...nav.matchAll(/<a [^>]*>([^<]*)<\/a>/g)].map((x) => x[1]);
  if (items.join("|") !== NAV.join("|")) fail(`${path}: top bar is ${items.join(", ")}; expected ${NAV.join(", ")}`);
  if (!nav.includes('href="/about"')) fail(`${path}: the top bar's About me does not link /about`);
}

// Home's Apps section: the three group labels, each holding exactly its apps (src/content/worlds.ts appGroups),
// the main apps as large scenes and no app in two groups.
const { appGroups, benchmarkGames } = await tsImport("../src/content/worlds.ts", import.meta.url);
const appsHtml = homeHtml.match(/<section class="dark" id="apps"[\s\S]*?<\/section>\s*<section class="light chapter" id="how"/)?.[0] ?? "";
if (!appsHtml) fail("home: no Apps section before How I build them");
const groupHtml = (key) => appsHtml.split(/data-group="/).find((part) => part.startsWith(`${key}"`)) ?? "";
const marker = (key) => {
  const game = benchmarkGames.find((g) => g.name.toLowerCase() === key);
  return game ? `>${game.name} ↗<` : `href="/projects/${key}"`;
};
for (const g of appGroups) {
  const part = groupHtml(g.key);
  if (!part) { fail(`home: no "${g.label}" group`); continue; }
  if (!part.includes(`>${g.label}</h3>`)) fail(`home: the ${g.key} group is not labelled "${g.label}"`);
  if (g.line && !visibleText(part).includes(g.line)) fail(`home: the "${g.label}" group is missing its line`);
  for (const key of g.apps) {
    if (!part.includes(marker(key))) fail(`home: ${key} is not in the "${g.label}" group`);
    if (g.key === "main" && !part.includes(`id="sc-${key}"`)) fail(`home: main app ${key} has no large scene`);
    for (const other of appGroups.filter((o) => o.key !== g.key)) if (groupHtml(other.key).includes(marker(key))) fail(`home: ${key} also shows in "${other.label}"`);
  }
}
for (const needle of ['href="https://weevolve.app/"', "Where the apps live. weevolve.app", "where I post about building them"]) if (!appsHtml.includes(needle)) fail(`home: the Apps section is missing the WeEvolve and X row (${needle})`);

// About me: a real page (no longer a redirect) with the About text's section, a link to the full CV and the talks.
const aboutHtml = await readFile(join(dist, "about/index.html"), "utf8").catch(() => "");
if (!urls.includes(`${origin}/about`)) fail("/about: not in the sitemap");
if (!aboutHtml.includes('href="/cv"')) fail("/about: no link to the full CV");
if (!aboutHtml.includes('id="talks"')) fail("/about: no talks");
if (!homeHtml.includes('<section class="dark chapter about-ch" id="about"') || !homeHtml.includes('href="/about"')) fail("home: #about is not a pointer to /about");
if ((await readFile(join(dist, "_redirects"), "utf8")).split("\n").some((rule) => { const [from, to, status = "302"] = rule.trim().split(/\s+/); return /^\/about\/?$/.test(from ?? "") && to && status !== "200"; })) fail("_redirects redirects /about, so the About me page is unreachable");
if (!llms.includes(`${origin}/about`)) fail("llms.txt does not list /about");
if (/\u2014/.test(llms.split("## Writing")[0])) fail("llms.txt: em dash in the site's own introduction");

if (problems.length) {
  console.error(`verify-site: ${problems.length} problem(s)\n- ${problems.join("\n- ")}`);
  process.exit(1);
}
console.log(`verify-site: ${urls.length} sitemap URLs and ${pointers.length} moved-page pointer(s) (${FIXED_PAGES} fixed + ${entryFiles.length} log entries + ${standing} standing page) rendered with titles, canonicals and resolving internal links; every log entry has its colophon, no log page or generated file holds an email address, no page titles a row "Marketing Engine", and x.json holds only its allowed keys; every page is free of em dashes in its title and description, of the retired stage and of images without alt or size, and home holds none of the rejected wording (${allPaths.length} pages checked).`);
