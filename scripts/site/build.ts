/*
 * Writes the public site into dist/: one complete HTML document per URL (and the 404 page), the fonts and
 * images under /stage/, the sitemap and llms.txt. Called by scripts/generate-route-html.ts after the Vite
 * build, which keeps serving /admin and /designs only. There is no client-side code beyond a few inline
 * lines in each page (render.ts), so content changes reach the site at the next build.
 */
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { loadContent } from "./content";
import {
  AGENTS_ROW, colophon, esc, logFormat, openingParagraph, origin, renderAbout, renderCv, renderHome, renderHowPage, renderLogEntry,
  renderLogIndex, renderLogStanding, renderMoved, renderNotFound, renderProject, renderProjectsIndex, renderStory,
  renderTalks, renderWriting, role, storyDescription,
} from "./render";
import { STANDING_SLUG, lastChanged, longDate } from "./log";
import { isoDate } from "./merge.js";
import { appGroups, benchmarkGames, worlds } from "../../src/content/worlds";
import { films } from "../../src/content/films";

const root = process.cwd();

function minifyCss(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>])\s*/g, "$1").replace(/;}/g, "}").trim();
}

/** The fonts and images the pages use. Nothing else under src/stage/ is published. */
async function copyAssets(out: string) {
  await cp(join(root, "src/stage/fonts"), join(out, "stage/fonts"), { recursive: true });
  await cp(join(root, "src/stage/img"), join(out, "stage/img"), { recursive: true });
}

async function writePage(out: string, path: string, html: string) {
  const dir = join(out, path === "/" ? "" : path.slice(1));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html);
}

export async function renderPublicSite(out: string): Promise<string[]> {
  const c = await loadContent();
  const css = minifyCss(await readFile(join(root, "src/stage/site.css"), "utf8"));
  const social = c.content.site.socialLinks.map((l) => l.href);
  const person = { "@type": "Person", name: "Tom Murton", url: `${origin}/`, jobTitle: role, sameAs: social };
  const homeDescription = "I'm Tom Murton, a product manager. In my spare time I build apps and games for the App Store, with a lot of help from AI agents.";

  const pages: { path: string; html: string }[] = [];
  const add = (path: string, html: string) => pages.push({ path, html });

  add("/", renderHome(c, css, { path: "/", title: "Tom Murton · Product manager", description: homeDescription, home: true, jsonLd: [{ "@context": "https://schema.org", ...person }, { "@context": "https://schema.org", "@type": "WebSite", name: "Tom Murton", url: `${origin}/` }] }));
  add("/projects", renderProjectsIndex(c, css, { path: "/projects", title: "Apps", description: "The apps and games I've built in my spare time: what each one does and its latest release." }));
  for (const r of c.merged.rows) {
    const w = worlds.find((x) => x.slug === r.slug);
    if (r.slug === AGENTS_ROW) add(`/projects/${r.slug}`, renderHowPage(c, css, { path: `/projects/${r.slug}`, title: "How I build them", description: "How I build my apps: I decide what to build and check what comes back, AI agents write most of the code, and a model from another company reviews it." }, r));
    else add(`/projects/${r.slug}`, renderProject(c, css, { path: `/projects/${r.slug}`, title: r.name, description: w?.plain ?? r.line }, r));
  }
  add("/about", renderAbout(c, css, { path: "/about", title: "About me", description: "About me: I'm a product manager and I build apps in my spare time. My CV, my talks and older writing on other sites.", ogType: "profile", jsonLd: [{ "@context": "https://schema.org", "@type": "ProfilePage", url: `${origin}/about`, mainEntity: person }] }));
  add("/writing", renderWriting(c, css, { path: "/writing", title: "Writing", description: "Things I've written myself, mostly about building my apps." }));
  add("/talks", renderTalks(c, css, { path: "/talks", title: "Talks", description: "Talks I've given, with where and when." }));
  // Every published story with a body keeps its URL, whether or not the writing collection lists it.
  for (const story of c.content.writing) {
    if (!story?.body?.length) continue;
    const url = `${origin}/writing/${story.id}`;
    const date = isoDate(story.date);
    const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: story.title, description: storyDescription(story), author: person, url, mainEntityOfPage: url, ...(/^\d{4}-\d{2}-\d{2}$/.test(date) ? { datePublished: date } : {}) };
    add(`/writing/${story.id}`, renderStory(c, css, { path: `/writing/${story.id}`, title: story.title, description: storyDescription(story), jsonLd: [ld] }, story));
  }

  // The Agent log: its index, one page per entry (withdrawn ones too, saying so) and the standing page.
  // The agents wrote these, so the author metadata names them, never Tom.
  const log = c.log;
  const logDescription = "A dated record of what shipped, changed and broke in my apps, written and published automatically by AI agents from my build records.";
  const blog = { "@type": "Blog", name: "Agent log", url: `${origin}/log` };
  add("/log", renderLogIndex(c, css, { path: "/log", title: "Agent log", description: logDescription, author: "AI agents (automated)", jsonLd: [{ "@context": "https://schema.org", ...blog, description: logDescription, publisher: { "@type": "Person", name: "Tom Murton", url: `${origin}/` }, blogPost: log.entries.map((e) => ({ "@type": "Article", headline: e.title, url: `${origin}/log/${e.slug}`, datePublished: e.published })) }] }));
  for (const e of log.entries) {
    const url = `${origin}/log/${e.slug}`;
    const withdrawn = e.status === "withdrawn";
    const description = withdrawn ? `Withdrawn on ${longDate(e.withdrawn!)}: ${e.withdrawnReason}` : e.summary;
    const ld = {
      "@context": "https://schema.org", "@type": "Article",
      headline: e.title, description, url, mainEntityOfPage: url,
      datePublished: e.published, dateModified: lastChanged(e),
      author: { "@type": "Organization", name: e.author, description: "AI agent. This entry was written and published automatically; Tom Murton did not write it." },
      publisher: { "@type": "Person", name: "Tom Murton", url: `${origin}/` },
      isPartOf: blog,
      ...(withdrawn ? {} : { abstract: colophon(e) }),
    };
    add(`/log/${e.slug}`, renderLogEntry(c, css, { path: `/log/${e.slug}`, title: `${e.id}: ${e.title}`, description, author: `${e.author} (automated)`, ogType: "article", jsonLd: [ld] }, e));
  }
  if (log.standing) add(`/log/${STANDING_SLUG}`, renderLogStanding(c, css, { path: `/log/${STANDING_SLUG}`, title: log.standing.title, description: log.standing.summary, author: `${log.standing.author} (automated)` }));
  add("/cv", renderCv(c, css));

  for (const p of pages) await writePage(out, p.path, p.html);
  await writeFile(join(out, "404.html"), renderNotFound(c, css));
  // A row's older slugs keep resolving: /projects/marketing-engine points to /projects/the-agents. These pointer
  // pages are not in `paths`, so they stay out of the sitemap and llms.txt (scripts/verify-site.mjs counts them).
  const moved: string[] = [];
  for (const w of worlds) for (const old of w.aliases ?? []) {
    const row = c.merged.rows.find((r) => r.slug === w.slug);
    if (!row || c.merged.rows.some((r) => r.slug === old)) continue;
    await writePage(out, `/projects/${old}`, renderMoved(row, css));
    moved.push(`/projects/${old}`);
  }
  await copyAssets(out);

  const paths = pages.map((p) => p.path);
  const sitemapOrder = ["/", "/about", "/projects", "/writing", ...paths.filter((p) => p.startsWith("/writing/")), "/log", ...paths.filter((p) => p.startsWith("/log/")), "/talks", "/cv", ...paths.filter((p) => p.startsWith("/projects/"))];
  const missing = paths.filter((p) => !sitemapOrder.includes(p));
  if (missing.length) throw new Error(`Pages missing from the sitemap order: ${missing.join(", ")}`);
  // <lastmod> only where a real date exists: a story's own date, a log entry's last change, and for a project
  // page the release date of the App Store version its facts describe. Every other URL goes without one.
  const lastmod = new Map<string, string>();
  const day = (value: string | undefined) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value! : "");
  for (const story of c.content.writing) { const d = day(isoDate(story?.date ?? "")); if (story?.body?.length && d) lastmod.set(`/writing/${story.id}`, d); }
  for (const e of log.entries) lastmod.set(`/log/${e.slug}`, lastChanged(e));
  if (log.entries.length) lastmod.set("/log", log.entries.map(lastChanged).concat(log.standing ? [log.standing.updated] : []).sort().pop()!);
  if (log.standing) lastmod.set(`/log/${STANDING_SLUG}`, log.standing.updated);
  for (const w of worlds) {
    const ids = w.slug === "gaming-benchmark" ? benchmarkGames.map((g) => g.appStoreId) : w.appStoreId ? [w.appStoreId] : [];
    const d = ids.map((id) => day(c.store[id]?.versionDate)).filter(Boolean).sort().pop();
    if (d) lastmod.set(`/projects/${w.slug}`, d);
  }
  await writeFile(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapOrder.map((p) => `  <url><loc>${origin}${p === "/" ? "/" : p}</loc>${lastmod.has(p) ? `<lastmod>${lastmod.get(p)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);

  // Apps in Tom's three groups (appGroups); the benchmark games have no project page, so they link to the store.
  const appLine = (key: string) => {
    const g = benchmarkGames.find((x) => x.name.toLowerCase() === key);
    if (g) { const l = c.store[g.appStoreId]; return l ? `- [${g.name}](${l.url}): ${g.plain}` : ""; }
    const r = c.merged.rows.find((x) => x.slug === key); const w = worlds.find((x) => x.slug === key);
    return r ? `- [${r.name}](${origin}/projects/${r.slug}): ${w?.plain ?? r.line} ${r.fact}.` : "";
  };
  const we = c.merged.rows.find((r) => r.slug === "weevolve");
  const llms = [
    "# Tom Murton", "",
    `> ${openingParagraph(c)}`, "",
    "I'm a product manager. I build iOS apps and games in my spare time, with AI agents writing most of the code.", "",
    "## Apps", "",
    "It started with LightScout. As I made a few more they ended up under one umbrella, WeEvolve. These four are the ones I spend most of my time on.", "",
    ...appGroups.flatMap((g) => [`### ${g.label}`, "", ...(g.line ? [g.line, ""] : []), ...g.apps.map(appLine).filter(Boolean), ""]),
    ...(we ? [`- [${we.name}](${origin}/projects/weevolve): Where the apps live. weevolve.app`, ""] : []),
    "## How I build them", "",
    `- [How I build them](${origin}/projects/${AGENTS_ROW}): I decide what to build and check what comes back. AI agents write most of the code, and a model from a different company reviews it before anything ships.`, "",
    "## Marketing", "",
    "Building is a lot easier than it used to be. Marketing is much, much harder. I started with the typical AI videos. More recently I've used motion graphics with real footage and images. Now I'm making videos with code, building whole scenes in Blender.", "",
    ...(films.length ? [...films.map((f) => `- [${f.label}](${origin}${f.src}): ${f.caption}`), ""] : []),
    "## Writing", "",
    ...c.merged.stories.map((s) => `- [${s.title}](${origin}/writing/${s.slug}): ${s.description}`),
    ...c.merged.articles.map((a) => `- [${a.title}](${a.href})`), "",
    "## Agent log", "",
    `> Written and published automatically by AI agents from my build records; each entry is reviewed by a model from another company. I set the rules and can pull any entry, but I don't write them. Index: ${origin}/log`, "",
    ...log.entries.map((e) => e.status === "withdrawn"
      ? `- [${e.id}: ${e.title}](${origin}/log/${e.slug}) (${logFormat(e)}, ${e.published}): withdrawn on ${e.withdrawn}.`
      : `- [${e.id}: ${e.title}](${origin}/log/${e.slug}) (${logFormat(e)}, ${e.published}): ${e.summary}`),
    ...(log.standing ? [`- [${log.standing.title}](${origin}/log/${STANDING_SLUG}): ${log.standing.summary}`] : []), "",
    "## More", "",
    `- [About me](${origin}/about): my CV, talks and older writing on other sites`, `- [Talks](${origin}/talks)`, `- [CV](${origin}/cv)`, "",
  ].join("\n");
  await writeFile(join(out, "llms.txt"), llms);
  console.log(`Public site: ${paths.length} pages from ${c.source} content; ${esc(c.merged.rows.length)} project rows; ${moved.length} moved-page ${moved.length === 1 ? "pointer" : "pointers"} (${moved.join(", ") || "none"}).`);
  return paths;
}
