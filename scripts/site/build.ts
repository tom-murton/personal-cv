/*
 * Writes the public site into dist/: one complete HTML document per URL, the stage engine and its
 * worlds under /stage/, the sitemap and llms.txt. Called by scripts/generate-route-html.ts after the
 * Vite build, which keeps serving /admin and /designs only.
 */
import { cp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join, relative } from "node:path";
import { minify } from "terser";
import { loadContent } from "./content";
import { LOG_WORLD, colophon, esc, logFormat, origin, renderCv, renderMoved, renderStagePage, role, storyDescription, type StagePage } from "./render";
import { STANDING_SLUG, lastChanged, longDate } from "./log";
import { isoDate, worldFor } from "../../src/stage/merge.js";
import { benchmarkGames, worlds } from "../../src/content/worlds";

const root = process.cwd();

function minifyCss(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{}:;,>])\s*/g, "$1").replace(/;}/g, "}").trim();
}

async function copyStage(out: string) {
  const src = join(root, "src/stage"), dest = join(out, "stage");
  const walk = async (dir: string): Promise<string[]> => (await Promise.all((await readdir(dir, { withFileTypes: true })).map((e) => e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]))).flat();
  for (const file of await walk(src)) {
    const rel = relative(src, file), target = join(dest, rel);
    await mkdir(dirname(target), { recursive: true });
    if (file.endsWith(".js")) {
      const code = await readFile(file, "utf8");
      const result = await minify(code, { module: true, compress: { passes: 2 }, mangle: true, format: { comments: false } });
      await writeFile(target, result.code ?? code);
    } else if (!file.endsWith(".css")) await cp(file, target);
  }
  // Sibling sites' loop modules, vendored byte for byte with their source commits (src/worlds/vendor/README.md).
  await cp(join(root, "src/worlds/vendor"), join(dest, "vendor"), { recursive: true, filter: (p) => !p.endsWith(".md") });
}

async function writePage(out: string, path: string, html: string) {
  const dir = join(out, path === "/" ? "" : path.slice(1));
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, "index.html"), html);
}

export async function renderPublicSite(out: string): Promise<string[]> {
  const c = await loadContent();
  const css = minifyCss(await readFile(join(root, "src/stage/site.css"), "utf8"));
  const cvCss = minifyCss(await readFile(join(root, "src/stage/cv.css"), "utf8"));
  const homeDescription = "Projects, writing and talks from product manager and solo builder Tom Murton.";
  const person = { "@context": "https://schema.org", "@type": "Person", name: "Tom Murton", url: `${origin}/`, jobTitle: role, sameAs: c.content.site.socialLinks.map((l) => l.href) };
  const website = { "@context": "https://schema.org", "@type": "WebSite", name: "Tom Murton", url: `${origin}/` };

  const pages: StagePage[] = [
    { meta: { path: "/", title: "Tom Murton — Products, tools and experiments", description: homeDescription, home: true, jsonLd: [person, website] }, world: "orbit", title: "home" },
    { meta: { path: "/projects", title: "Projects", description: c.content.collections.projects.description }, world: "orbit", title: "projects" },
    ...c.merged.rows.map((r) => ({ meta: { path: `/projects/${r.slug}`, title: r.name, description: r.line }, world: r.slug, title: "world" as const })),
    { meta: { path: "/writing", title: "Writing", description: c.content.collections.writing.description }, world: "orbit", sheet: "writing" as const },
    { meta: { path: "/talks", title: "Talks", description: c.content.collections.talks.description }, world: "orbit", sheet: "talks" as const },
  ];
  // Every published story with a body keeps its URL, whether or not the writing collection lists it.
  for (const story of c.content.writing) {
    if (!story?.body?.length) continue;
    const ld = { "@context": "https://schema.org", "@type": "BlogPosting", headline: story.title, description: storyDescription(story), author: { "@type": "Person", name: "Tom Murton", url: `${origin}/` }, url: `${origin}/writing/${story.id}`, mainEntityOfPage: `${origin}/writing/${story.id}` };
    pages.push({ meta: { path: `/writing/${story.id}`, title: story.title, description: storyDescription(story), jsonLd: [ld] }, world: worldFor(story.projectId, worlds) || "orbit", sheet: "story", story });
  }

  // The Agent log: its index, one page per entry (withdrawn ones too, saying so) and the standing page.
  // The agents wrote these, so the author metadata names them, never Tom.
  const log = c.log;
  const logDescription = "A dated record of what Tom Murton’s one-person studio shipped, decided and broke, written and published automatically by AI agents.";
  const blog = { "@type": "Blog", name: "Agent log", url: `${origin}/log` };
  pages.push({ meta: { path: "/log", title: "Agent log", description: logDescription, author: "AI agents (automated)", jsonLd: [{ "@context": "https://schema.org", ...blog, description: logDescription, publisher: { "@type": "Person", name: "Tom Murton", url: `${origin}/` } }] }, world: LOG_WORLD, sheet: "log" });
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
    pages.push({ meta: { path: `/log/${e.slug}`, title: `${e.id}: ${e.title}`, description, author: `${e.author} (automated)`, ogType: "article", jsonLd: [ld] }, world: LOG_WORLD, sheet: "log-entry", entry: e });
  }
  if (log.standing) pages.push({ meta: { path: `/log/${STANDING_SLUG}`, title: log.standing.title, description: log.standing.summary, author: `${log.standing.author} (automated)` }, world: LOG_WORLD, sheet: "log-standing" });

  for (const page of pages) await writePage(out, page.meta.path, renderStagePage(c, css, page));
  await writePage(out, "/cv", renderCv(c, cvCss));
  // A row's older slugs keep resolving: /projects/marketing-engine points to /projects/the-agents. These pointer
  // pages are not in `paths`, so they stay out of the sitemap and llms.txt (scripts/verify-site.mjs counts them).
  const moved: string[] = [];
  for (const w of worlds) for (const old of w.aliases ?? []) {
    const row = c.merged.rows.find((r) => r.slug === w.slug);
    if (!row || c.merged.rows.some((r) => r.slug === old)) continue;
    await writePage(out, `/projects/${old}`, renderMoved(row));
    moved.push(`/projects/${old}`);
  }
  await copyStage(out);

  const paths = [...pages.map((p) => p.meta.path), "/cv"];
  const sitemapOrder = ["/", "/projects", "/writing", ...paths.filter((p) => p.startsWith("/writing/")), "/log", ...paths.filter((p) => p.startsWith("/log/")), "/talks", "/cv", ...paths.filter((p) => p.startsWith("/projects/"))];
  const missing = paths.filter((p) => !sitemapOrder.includes(p));
  if (missing.length) throw new Error(`Pages missing from the sitemap order: ${missing.join(", ")}`);
  // <lastmod> only where a real date exists: a story's own date, and for a project page the release
  // date of the App Store version its facts describe. Every other URL goes without one.
  const lastmod = new Map<string, string>();
  const day = (value: string | undefined) => (/^\d{4}-\d{2}-\d{2}$/.test(value ?? "") ? value! : "");
  for (const page of pages) if (page.story) { const d = day(isoDate(page.story.date)); if (d) lastmod.set(page.meta.path, d); }
  for (const e of log.entries) lastmod.set(`/log/${e.slug}`, lastChanged(e));
  if (log.entries.length) lastmod.set("/log", log.entries.map(lastChanged).concat(log.standing ? [log.standing.updated] : []).sort().pop()!);
  if (log.standing) lastmod.set(`/log/${STANDING_SLUG}`, log.standing.updated);
  for (const w of worlds) {
    const ids = w.slug === "gaming-benchmark" ? benchmarkGames.map((g) => g.appStoreId) : w.appStoreId ? [w.appStoreId] : [];
    const d = ids.map((id) => day(c.store[id]?.versionDate)).filter(Boolean).sort().pop();
    if (d) lastmod.set(`/projects/${w.slug}`, d);
  }
  await writeFile(join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapOrder.map((p) => `  <url><loc>${origin}${p === "/" ? "/" : p}</loc>${lastmod.has(p) ? `<lastmod>${lastmod.get(p)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);

  const llms = [
    "# Tom Murton", "",
    `> ${c.merged.hero.intro}`, "",
    "Product manager with an engineering background. Builds native apps, games and tools with AI agents.", "",
    "## Projects", "",
    ...c.merged.rows.map((r) => `- [${r.name}](${origin}/projects/${r.slug}): ${r.line} ${r.fact}.`), "",
    "## Writing", "",
    ...c.merged.stories.map((s) => `- [${s.title}](${origin}/writing/${s.slug}): ${s.description}`),
    ...c.merged.articles.map((a) => `- [${a.title}](${a.href})`), "",
    "## Agent log", "",
    `> Written and published automatically by AI agents from Tom's build records; each entry is reviewed by a model from another company. Tom sets the rules and can pull any entry, but did not write them. Index: ${origin}/log`, "",
    ...log.entries.map((e) => e.status === "withdrawn"
      ? `- [${e.id}: ${e.title}](${origin}/log/${e.slug}) (${logFormat(e)}, ${e.published}): withdrawn on ${e.withdrawn}.`
      : `- [${e.id}: ${e.title}](${origin}/log/${e.slug}) (${logFormat(e)}, ${e.published}): ${e.summary}`),
    ...(log.standing ? [`- [${log.standing.title}](${origin}/log/${STANDING_SLUG}): ${log.standing.summary}`] : []), "",
    "## More", "",
    `- [Talks](${origin}/talks)`, `- [CV](${origin}/cv)`, "",
  ].join("\n");
  await writeFile(join(out, "llms.txt"), llms);
  console.log(`Public site: ${paths.length} pages from ${c.source} content; ${esc(c.merged.rows.length)} worlds; ${moved.length} moved-page ${moved.length === 1 ? "pointer" : "pointers"} (${moved.join(", ") || "none"}).`);
  return paths;
}
