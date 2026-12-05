/*
 * Static HTML for every public URL (December 2026 redesign). Each page is complete in the server HTML and
 * reads the same with scripts off: the only script is a few inline lines that drop a stale agents figure
 * and start the diagram's draw on scroll. One stylesheet (src/stage/site.css) is inlined into every page.
 *
 * Wording follows Tom's voice rules (docs/site-refresh-2026-12/tommurton/directions/c/COPY.md in the
 * Marketing-tool repository): first person, plain, no slogans, no em dashes. Every figure and date on a
 * page comes from a generated file or the content loaders, never from this file.
 */
import type { ArticleBlock, Experience, WritingItem } from "../../src/content/types";
import { appGroups, benchmarkGames, worlds, type WorldRecord } from "../../src/content/worlds";
import { films, type Film } from "../../src/content/films";
import { isoDate, shortDate, worldFor } from "./merge.js";
import { capitalCount, countWord, type SiteContent } from "./content";
import { FORMATS, STANDING_SLUG, longDate, newestPublished, type LogEntry } from "./log";

export const origin = "https://tommurton.com";
/** The role under the name, in the top bar and on the CV. Fixed here, not read from the CMS (CONTENT_GUIDE.md). */
export const role = "Product manager";
type Row = SiteContent["merged"]["rows"][number];

/** The pipeline row: its content is home's "How I build them" section, and its page carries the same. */
export const AGENTS_ROW = "the-agents";

export function esc(value: unknown) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/* ---------- Portable Text (Tom's stories, from Sanity) ---------- */
function spans(block: ArticleBlock) {
  return block.children.map((span) => (span.marks ?? []).reduce((html, mark) => {
    if (mark === "strong") return `<strong>${html}</strong>`;
    if (mark === "em") return `<em>${html}</em>`;
    if (mark === "underline") return `<u>${html}</u>`;
    if (mark === "strike-through") return `<s>${html}</s>`;
    const def = (block.markDefs ?? []).find((d) => d._key === mark && d._type === "link");
    if (!def) return html;
    const external = /^https?:\/\//.test(def.href);
    return `<a href="${esc(def.href)}"${external ? ' rel="noreferrer"' : ""}>${html}</a>`;
  }, esc(span.text))).join("");
}
export function portableText(blocks: ArticleBlock[] = []) {
  const out: string[] = [];
  for (let i = 0; i < blocks.length;) {
    const b = blocks[i];
    if (b.listItem) {
      const type = b.listItem, items: string[] = [];
      while (blocks[i]?.listItem === type) { items.push(`<li>${spans(blocks[i])}</li>`); i += 1; }
      out.push(type === "number" ? `<ol class="prose-list">${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
      continue;
    }
    if (b.style === "h2" || b.style === "h3") out.push(`<h3>${spans(b)}</h3>`);
    else if (b.style === "blockquote") out.push(`<blockquote>${spans(b)}</blockquote>`);
    else out.push(`<p>${spans(b)}</p>`);
    i += 1;
  }
  return out.join("\n");
}
function firstParagraph(blocks: ArticleBlock[] = []) {
  const b = blocks.find((x) => !x.style || x.style === "normal");
  return b ? b.children.map((s) => s.text).join("") : "";
}
export function storyDescription(story: WritingItem) {
  return story.description || firstParagraph(story.body);
}

/** A title cut at a word boundary; the link carries the full title. */
export function shortTitle(title: string, max = 40) {
  if (title.length <= max) return title;
  const cut = title.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 12 ? cut.slice(0, at) : title.slice(0, max)).replace(/[\s,;:.\u2013\u2014-]+$/, "")}…`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "June 2025" or "2025-06-10" -> "Jun 2025"; anything else is returned as given. */
function monthYear(value: string) {
  const m = /^(\d{4})-(\d{2})/.exec(isoDate(value));
  return m ? `${MONTHS[+m[2] - 1]} ${m[1]}` : value;
}

/* ---------- the page shell ---------- */
export interface PageMeta { path: string; title: string; description: string; robots?: string; home?: boolean; jsonLd?: object[]; author?: string; ogType?: "article" | "website" | "profile"; theme?: string }

function head(meta: PageMeta, css: string) {
  const canonical = new URL(meta.path, origin).toString();
  const title = meta.home ? meta.title : `${meta.title} · Tom Murton`;
  const desc = esc(meta.description);
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${meta.robots ?? "index,follow"}">
<meta name="author" content="${esc(meta.author ?? "Tom Murton")}">
<meta name="theme-color" content="${meta.theme ?? "#0c0c0d"}">
<link rel="icon" href="/favicon.png" type="image/png">
<link rel="apple-touch-icon" href="/favicon.png">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${desc}">
<meta property="og:type" content="${meta.ogType ?? (meta.path.startsWith("/writing/") ? "article" : "website")}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${origin}/favicon.png">
<meta property="og:image:alt" content="Tom Murton">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${desc}">
<meta name="twitter:image" content="${origin}/favicon.png">
<link rel="preload" href="/stage/fonts/bricolage-grotesque-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/stage/fonts/ahm-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${(meta.jsonLd ?? []).map((ld) => `<script type="application/ld+json">${JSON.stringify(ld).replaceAll("<", "\\u003c")}</script>`).join("\n")}
<script>document.documentElement.classList.add('js')</script>
<style>${css}</style>
</head>`;
}

/*
 * The only script on the site. It drops an agents figure whose window ended more than 14 days ago (the build
 * applies the same rule; this covers a page served after that without a rebuild), and adds .is-drawn to the
 * diagram when it scrolls into view. With scripts off, both are already in their final state.
 */
const tail = `<script>(function(){var d=document,day=864e5,today=Date.parse(new Date().toISOString().slice(0,10));d.querySelectorAll('[data-to]').forEach(function(e){var t=Date.parse(e.getAttribute('data-to'));if(t&&(today-t)/day>14)e.remove()});var g=[].slice.call(d.querySelectorAll('.diagram'));if(!g.length)return;if(!('IntersectionObserver' in window)){g.forEach(function(x){x.classList.add('is-drawn')});return}var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('is-drawn');o.unobserve(e.target)}})},{threshold:.3});g.forEach(function(x){o.observe(x)})})()</script>`;

type NavKey = "apps" | "how" | "marketing" | "log" | "writing" | "about" | "";
/** The top bar (COPY-2.md): six items. CV and talks live under About me; X and WeEvolve sit with the apps. */
function navLinks(home: boolean, current: NavKey) {
  const cur = (k: NavKey) => (k === current ? ' aria-current="page"' : "");
  return [
    `<a href="${home ? "#apps" : "/#apps"}"${cur("apps")}>Apps</a>`,
    `<a href="${home ? "#how" : "/#how"}"${cur("how")}>How I build them</a>`,
    `<a href="${home ? "#marketing" : "/#marketing"}"${cur("marketing")}>Marketing</a>`,
    `<a href="${home ? "#log" : "/log"}"${cur("log")}>Agent log</a>`,
    `<a href="${home ? "#writing" : "/writing"}"${cur("writing")}>Writing</a>`,
    `<a href="/about"${cur("about")}>About me</a>`,
  ];
}
function bar(opts: { home?: boolean; current?: NavKey } = {}) {
  const links = navLinks(Boolean(opts.home), opts.current ?? "");
  return `<header class="bar${opts.home ? " bar-over" : ""}">
  <a class="who" href="/">Tom Murton<span>${esc(role)}</span></a>
  <nav class="nav" aria-label="Site">${links.join("")}</nav>
  <details class="menu"><summary><span class="mk t" aria-hidden="true"></span>Menu</summary><nav aria-label="Site, menu">${links.join("")}</nav></details>
</header>`;
}

function footer(c: SiteContent) {
  const social = c.content.site.socialLinks;
  const linkedIn = social.find((s) => /linkedin/i.test(s.href));
  const github = social.find((s) => /github/i.test(s.href));
  const links = [linkedIn && `<a href="${esc(linkedIn.href)}">LinkedIn</a>`, github && `<a href="${esc(github.href)}">GitHub</a>`].filter(Boolean);
  return `<footer class="foot">
  <div class="wrap">
    <a class="nm" href="/">Tom Murton<span class="dot" aria-hidden="true"></span></a>
    <p>Built and looked after by AI agents. I check their work.${links.length ? ` · ${links.join(" · ")}` : ""}</p>
  </div>
</footer>`;
}

function page(meta: PageMeta, css: string, body: string, opts: { bodyClass?: string; skipTo?: string } = {}) {
  return `${head(meta, css)}
<body${opts.bodyClass ? ` class="${opts.bodyClass}"` : ""}>
<a class="skip" href="#${opts.skipTo ?? "main"}">Skip to the content</a>
${body}
${tail}
</body>
</html>
`;
}

/* ---------- shared data ---------- */
const ring = `<span class="ring" aria-hidden="true"></span>`;
const dot = `<span class="dot" aria-hidden="true"></span>`;
const mkT = `<span class="mk t" aria-hidden="true"></span>`;
const mkA = `<span class="mk a" aria-hidden="true"></span>`;

interface AppItem {
  key: string; name: string; href: string; icon?: string; alt: string; plain: string; kind: string;
  version?: string; versionDate?: string; row?: Row; world?: WorldRecord;
}

/** Any app home names, by its group key (a project slug, or a benchmark game's name in lower case), with live store facts where the lookup has them. */
function appItem(c: SiteContent, key: string): AppItem | null {
  const g = benchmarkGames.find((x) => x.name.toLowerCase() === key);
  if (g) {
    const listing = c.store[g.appStoreId];
    if (!listing) return null;
    return { key, name: g.name, href: listing.url, icon: g.icon, alt: `${g.name} app icon`, plain: g.plain, kind: "iOS game", version: listing.version, versionDate: listing.versionDate };
  }
  const row = c.merged.rows.find((r) => r.slug === key), world = worlds.find((w) => w.slug === key);
  if (!row || !world) return null;
  const listing = world.appStoreId ? c.store[world.appStoreId] : undefined;
  // Gaming Benchmark's icon is Ringbloom's, and Ringbloom sits in another group, so the benchmark gets a typographic mark.
  const icon = key === "gaming-benchmark" ? undefined : world.still?.src;
  return { key, name: row.name, href: `/projects/${key}`, icon, alt: world.still?.alt ?? "", plain: world.plain ?? row.line, kind: row.kind, version: listing?.version, versionDate: listing?.versionDate, row, world };
}

/** The three groups (src/content/worlds.ts `appGroups`), each with the apps this build can show. */
function groupedApps(c: SiteContent) {
  return appGroups.map((g) => ({ ...g, items: g.apps.map((k) => appItem(c, k)).filter((x): x is AppItem => Boolean(x)) }));
}

/** The ten apps and games on the App Store, main apps first: the icon row and each project page's "Other apps". */
function appItems(c: SiteContent): AppItem[] {
  return groupedApps(c).flatMap((g) => g.items).filter((a) => a.key !== "gaming-benchmark");
}
const released = (a: AppItem) => (a.version ? `${a.version} · ${shortDate(a.versionDate)}` : "");
const isMain = (a: AppItem) => appGroups[0].apps.includes(a.key);

/** "Ten", from the listings this build's App Store lookup returned; "" when the lookup failed. */
function liveWord(c: SiteContent) { return c.liveCount > 0 ? capitalCount(c.liveCount) : ""; }

/** "127 changes merged across 8 repositories in the 7 days to 4 Dec 2026", or "" when the build dropped the figures. */
function agentsText(c: SiteContent, verb = true) {
  const a = c.agents;
  if (!a || a.merged < 1 || a.repositories < 1) return "";
  const days = Math.round((Date.parse(a.to) - Date.parse(a.from)) / 86400000) + 1;
  return `${a.merged} ${a.merged === 1 ? "change" : "changes"}${verb ? " merged" : ""} across ${a.repositories} ${a.repositories === 1 ? "repository" : "repositories"} in the ${days} days to ${shortDate(a.to)}`;
}

/** The opening paragraph (COPY.md). Its last sentence carries the generated count and is left out without one. */
export function openingParagraph(c: SiteContent) {
  const n = c.liveCount > 0 ? countWord(c.liveCount) : "";
  return `I'm a product manager. In my spare time I build apps as a hobby. It started with LightScout, a photography app I wanted for my own trips, and I've been really interested in AI ever since.${n ? ` There are ${n} apps and games on the App Store now.` : ""}`;
}

/* ---------- 1 · opening ---------- */
function opening(c: SiteContent) {
  const apps = appItems(c);
  const n = liveWord(c);
  const shipped = c.merged.shipped;
  const shippedRow = shipped && c.merged.rows.find((r) => r.name === shipped.name);
  const e = newestPublished(c.log);
  const wrote = c.merged.wrote;
  const items = [
    shipped ? `<li><p class="k mono">Latest release</p><a href="${shippedRow ? `/projects/${esc(shippedRow.slug)}` : esc(shipped.href)}">${esc(shipped.name)} ${esc(shipped.version)}, ${esc(shipped.date)}</a></li>` : "",
    e ? `<li><p class="k mono">${mkA}Agent log</p><a href="/log/${esc(e.slug)}"><span>${esc(e.id)}</span> ${esc(e.title)}</a></li>` : "",
    wrote ? `<li><p class="k mono">${mkT}I wrote</p><a href="/writing/${esc(wrote.slug)}">${esc(wrote.title)}</a></li>` : "",
  ].filter(Boolean);
  // The four main apps first and larger, then the rest smaller (COPY-2.md).
  const icon = (a: AppItem, i: number) => {
    const size = isMain(a) ? 72 : 48;
    return `<li${isMain(a) ? ' class="main"' : ""}><a href="${esc(a.href)}" style="--i:${i}"><img src="${esc(a.icon)}" width="${size}" height="${size}" alt="${esc(a.name)}"></a></li>`;
  };
  return `<section class="open" id="top" aria-labelledby="hello">
  ${bar({ home: true })}
  <figure class="shot">
    <img src="/stage/img/shots/lightscout-hero-dolomites-1200.webp" width="1200" height="798" alt="Evening light on Dolomite peaks above a forest in cloud" fetchpriority="high">
    <figcaption class="mono">LightScout · the first one</figcaption>
  </figure>
  <div class="open-body" id="main">
    <h1 class="hello" id="hello"><span class="l">Tom Murton<span class="dot" aria-hidden="true"></span><span class="vh">.</span></span> <span class="l">Product manager.</span> <span class="l l3">Builds apps for fun<span class="ring" aria-hidden="true"></span><span class="vh">.</span></span></h1>
    <p class="intro">${esc(openingParagraph(c))}</p>
    ${apps.length ? `<ul class="icons" aria-label="The apps">${apps.map(icon).join("")}</ul>` : ""}
    ${n ? `<p class="iconcap mono">${esc(n)} apps and games on the App Store</p>` : ""}
  </div>
  ${items.length ? `<div class="strip"><ul>${items.join("")}</ul></div>` : ""}
</section>`;
}

/* ---------- 2 · apps ---------- */
const APPS_SAY = "It started with LightScout. As I made a few more they ended up under one umbrella, WeEvolve. These four are the ones I spend most of my time on.";

const markOf = (a: AppItem, size: number) => (a.icon ? `<img src="${esc(a.icon)}" width="${size}" height="${size}" alt="" loading="lazy">` : `<span class="wev" aria-hidden="true">${a.key === "gaming-benchmark" ? "GB" : "WE"}</span>`);

function appRow(a: AppItem) {
  const meta = a.version ? `<b>${esc(released(a))}</b><br>${esc(a.kind)}` : esc(a.kind);
  const external = /^https?:/.test(a.href) && !a.name.endsWith("↗") ? " ↗" : "";
  return `<li><a class="app-row" href="${esc(a.href)}">${markOf(a, 64)}<span class="n">${esc(a.name)}${external}</span><span class="d">${esc(a.plain)}</span><span class="m mono">${meta}</span></a></li>`;
}
/** One app in a quieter group: icon, name, its plain line and its latest release. */
function appCard(a: AppItem) {
  const external = /^https?:/.test(a.href) ? " ↗" : "";
  return `<li><a class="app-card" href="${esc(a.href)}">${markOf(a, 56)}<span class="n">${esc(a.name)}${external}</span><span class="d">${esc(a.plain)}</span><span class="m mono">${a.version ? `<b>${esc(released(a))}</b><br>` : ""}${esc(a.kind)}</span></a></li>`;
}
function weevolveItem(c: SiteContent): AppItem | null {
  const row = c.merged.rows.find((r) => r.slug === "weevolve"), w = worlds.find((x) => x.slug === "weevolve");
  return row && w ? { key: "weevolve", name: `${row.name} ↗`, href: w.site?.href ?? "/projects/weevolve", alt: "", plain: `${w.plain ?? row.line} weevolve.app`, kind: row.kind } : null;
}

/** A main app's scene from two real screenshots, on its own band. `flip` puts the phones on the left. */
function duoScene(a: AppItem, shots: { src: string; alt: string }[], opts: { cls: string; flip?: boolean }) {
  return `<section class="scene duo ${opts.cls}${opts.flip ? " flip" : ""}" aria-labelledby="sc-${esc(a.key)}">
    <div class="wrap duo-in">
      <div class="dt">
        <img class="app-ic" src="${esc(a.icon)}" width="72" height="72" alt="" loading="lazy">
        <h3 id="sc-${esc(a.key)}"><a href="${esc(a.href)}">${esc(a.name)}</a></h3>
        <p class="line">${esc(a.plain)}</p>
        <span class="meta mono">${esc(a.kind)}${a.version ? ` · <b>${esc(released(a))}</b>` : ""}</span>
        <a class="go" href="${esc(a.href)}">More about ${esc(a.name)}</a>
      </div>
      <div class="duo-phones">
        ${shots.map((s) => `<img src="${esc(s.src)}" width="700" height="1521" alt="${esc(s.alt)}" loading="lazy">`).join("\n        ")}
      </div>
    </div>
  </section>`;
}

/** The four main apps, each a large scene with its real images. */
function mainScenes(c: SiteContent, apps: AppItem[]) {
  const meta = (a: AppItem) => `<span class="meta mono">${esc(a.kind)}${a.version ? ` · <b>${esc(released(a))}</b>` : ""}</span>`;
  const scene: Record<string, (a: AppItem) => string> = {
    "lightscout": (ls) => {
      const story = ls.row?.story ? c.merged.stories.find((s) => s.slug === ls.row!.story) : undefined;
      return `<section class="scene light" aria-labelledby="sc-lightscout">
    <div class="wrap ls">
      <div class="lt">
        <h3 id="sc-lightscout"><a href="${esc(ls.href)}">${esc(ls.name)}</a></h3>
        <p class="line">${esc(ls.plain)}</p>
        ${meta(ls)}
        ${story ? `<a class="cross" href="/writing/${esc(story.slug)}"><span class="k mono">${mkT}I wrote about it · ${esc(shortDate(story.date))}</span><span class="s">${esc(story.title)}</span></a>` : ""}
      </div>
      <div class="ls-phones">
        <img src="/stage/img/shots/lightscout-home-700.webp" width="700" height="1448" alt="LightScout's home screen: photography spots to discover" loading="lazy">
        <img src="/stage/img/shots/lightscout-detail-700.webp" width="700" height="1448" alt="LightScout's detail for a spot: vantage points, points of interest and photographic notes" loading="lazy">
      </div>
    </div>
  </section>`;
    },
    "tachoclear": (a) => duoScene(a, [
      { src: "/stage/img/shots/tachoclear-today-700.webp", alt: "TachoClear's Today screen during a shift: the latest finish, a break due in four hours and driving time left" },
      { src: "/stage/img/shots/tachoclear-planner-700.webp", alt: "TachoClear's planner: the recommended start for the next shift and when to stop" },
    ], { cls: "tc" }),
    "come-bye": (cb) => `<section class="scene" aria-labelledby="sc-come-bye">
    <picture><source type="image/webp" srcset="/stage/img/shots/come-bye-key-art-1280.webp 1280w, /stage/img/shots/come-bye-key-art-1920.webp 1920w" sizes="100vw"><img class="cb-art" src="/stage/img/shots/come-bye-key-art.jpg" width="1280" height="720" alt="Come Bye key art: a snowy Lakeland farmhouse, a sheepdog and a flock" loading="lazy"></picture>
    <div class="wrap cb-strip">
      <div><h3 class="vh" id="sc-come-bye">${esc(cb.name)}</h3><p><b><a href="${esc(cb.href)}">${esc(cb.name)}</a>:</b> ${esc(cb.plain)}</p></div>
      ${meta(cb)}
    </div>
    <div class="wrap cb-shots" aria-hidden="true">
      <img src="/stage/img/shots/come-bye-1-draw-the-line.jpg" width="720" height="1280" alt="" loading="lazy">
      <img src="/stage/img/shots/come-bye-2-penned.jpg" width="720" height="1280" alt="" loading="lazy">
      <img src="/stage/img/shots/come-bye-3-the-season-turns.jpg" width="720" height="1280" alt="" loading="lazy">
    </div>
  </section>`,
    "level-best": (a) => duoScene(a, [
      { src: "/stage/img/shots/level-best-run-700.webp", alt: "Level Best during a run: level 8, shuttle 2 of 11, 12 km/h" },
      { src: "/stage/img/shots/level-best-result-700.webp", alt: "Level Best's result screen: a score of 2.4, a new personal best, against published police standards" },
    ], { cls: "lb", flip: true }),
  };
  return apps.map((a) => scene[a.key]?.(a) ?? "").filter(Boolean).join("\n  ");
}

/** WeEvolve and X, after the groups, with the newest posts on X (moved here from Elsewhere, December 2026). */
function homeOfApps(c: SiteContent) {
  const we = worlds.find((x) => x.slug === "weevolve");
  const handle = c.x?.handle ?? "TomMurtonTweets";
  return `<div class="wrap umbrella">
    <ul class="um-rows">
      <li><a href="${esc(we?.site?.href ?? "https://weevolve.app/")}"><span class="w">WeEvolve ↗</span><span class="x">Where the apps live. weevolve.app</span></a></li>
      <li><a href="https://x.com/${esc(handle)}"><span class="w">X ↗</span><span class="x">@${esc(handle)}, where I post about building them</span></a></li>
    </ul>
    ${xBlock(c)}
  </div>`;
}

function appsChapter(c: SiteContent) {
  const groups = groupedApps(c);
  const [main, ...quiet] = groups;
  return `<section class="dark" id="apps" aria-labelledby="apps-h">
  <div class="wrap apps-head">
    <p class="chead mono"><b>01</b></p>
    <h2 class="h2" id="apps-h">Apps</h2>
    <p class="say">${esc(APPS_SAY)}</p>
  </div>
  <div class="group group-main" data-group="main">
    <div class="wrap"><h3 class="glabel mono" id="g-main">${esc(main.label)}</h3></div>
    ${mainScenes(c, main.items)}
  </div>
  <div class="quiet">
    ${quiet.map((g) => `<section class="wrap group group-${g.key}" data-group="${g.key}" aria-labelledby="g-${g.key}">
      <div class="ghead"><h3 class="glabel mono" id="g-${g.key}">${esc(g.label)}</h3>${g.line ? `<p class="gline">${esc(g.line)}</p>` : ""}</div>
      <ul class="cards n${g.items.length}">${g.items.map(appCard).join("")}</ul>
    </section>`).join("\n    ")}
    ${homeOfApps(c)}
  </div>
</section>`;
}

/* ---------- 3 · how I build them ---------- */
/** The diagram: Tom's dot fans out to the agents' rings (one per repository the figure counts), the work comes together at a review by another company's model, goes back to Tom and then ships. */
function diagram(c: SiteContent) {
  const n = c.agents && c.agents.repositories > 0 ? Math.min(12, Math.max(3, c.agents.repositories)) : 6;
  const ys = Array.from({ length: n }, (_, i) => Math.round(24 + (i * 212) / (n - 1)));
  // One drawing, laid out twice: wide for desktop (the nodes sit over the four step labels) and compact for phones.
  const svg = (cls: string, w: number, x: { ring: number; rev: number; ship: number; tomR: number; ringR: number; revR: number; box: number }) => {
    const t = 22, out = t + x.tomR + 2, rin = x.ring - x.ringR, rout = x.ring + x.ringR, rev0 = x.rev - x.revR, rev2 = x.rev + 22, shipFrom = rev2 + x.revR + 2, shipTo = x.ship - 10;
    const mid1 = (out + rin) / 2, mid2 = (rout + rev0) / 2;
    const fanOut = ys.map((y) => `<path class="ln draw" pathLength="1" d="M${out} 130 C${mid1} 130 ${mid1} ${y} ${rin} ${y}"/>`).join("");
    const fanIn = ys.map((y) => `<path class="ln draw fan-in" pathLength="1" d="M${rout} ${y} C${mid2} ${y} ${mid2} 130 ${rev0} 130"/>`).join("");
    const rings = ys.map((y) => `<circle class="agent" cx="${x.ring}" cy="${y}" r="${x.ringR}"/>`).join("");
    return `<svg class="${cls}" viewBox="0 0 ${w} 300" aria-hidden="true" focusable="false">
      <g>${fanOut}${fanIn}</g>
      <path class="back" d="M${rev2} ${130 + x.revR + 1} C${rev2} 300 ${t} 300 ${t} ${130 + x.tomR + 2}"/>
      <path class="back" d="M${t - 7} ${130 + x.tomR + 14} L${t} ${130 + x.tomR + 1} L${t + 7} ${130 + x.tomR + 14}" style="stroke-dasharray:none"/>
      <path class="ship draw to-ship" pathLength="1" d="M${shipFrom} 130 L${shipTo} 130"/>
      <path class="ship draw to-ship" pathLength="1" d="M${shipTo - 12} 121 L${shipTo + 2} 130 L${shipTo - 12} 139"/>
      <circle class="hand pop" cx="${t}" cy="130" r="${x.tomR}"/>
      <g class="pop p2">${rings}</g>
      <g class="pop p3"><circle class="agent" cx="${x.rev}" cy="130" r="${x.revR}"/><circle class="agent" cx="${rev2}" cy="130" r="${x.revR}" style="fill:none"/></g>
      <rect class="box pop p4" x="${x.ship}" y="${130 - x.box / 2}" width="${x.box}" height="${x.box}"/>
    </svg>`;
  };
  return `<figure class="diagram" role="img" aria-label="I decide, agents build, another model reviews, the work comes back to me, then it ships">
    ${svg("d-wide", 1000, { ring: 258, rev: 521, ship: 752, tomR: 22, ringR: 8, revR: 21, box: 60 })}
    ${svg("d-narrow", 480, { ring: 160, rev: 300, ship: 420, tomR: 18, ringR: 9, revR: 20, box: 46 })}
  </figure>
  <ol class="steps" id="how-steps">
    <li><p class="k mono">${mkT}01</p><h3>I decide</h3></li>
    <li><p class="k mono">${mkA}02</p><h3>Agents build</h3></li>
    <li><p class="k mono">${mkA}${mkA}03</p><h3>Another model reviews</h3></li>
    <li><p class="k mono"><span class="mk s" aria-hidden="true"></span>04</p><h3>It ships</h3></li>
  </ol>`;
}

function howBody(c: SiteContent, opts: { level: "h1" | "h2"; extra?: string }) {
  const text = agentsText(c);
  const a = c.agents;
  const H = opts.level;
  return `<div class="how-top">
      <div>
        <${H} class="${H === "h1" ? "h1" : "h2"}" id="how-h">How I build them</${H}>
        <p class="say">I decide what to build and I check what comes back. AI agents write most of the code. A model from a different company reviews it before anything ships. They look after this site as well.</p>
        ${opts.extra ?? ""}
      </div>
      ${text && a ? `<p class="fig" data-to="${esc(a.to)}"><span class="num">${esc(a.merged)}</span><span class="lab">${esc(text.replace(/^\d+ /, ""))}</span></p>` : ""}
    </div>
    ${diagram(c)}`;
}

function howChapter(c: SiteContent) {
  return `<section class="light chapter" id="how" aria-labelledby="how-h">
  <div class="wrap">
    <p class="chead mono"><b>02</b></p>
    ${howBody(c, { level: "h2" })}
  </div>
</section>`;
}

/* ---------- 3 · marketing ---------- */
const MARKETING_SAY = "Building is a lot easier than it used to be. Marketing is much, much harder. I started with the typical AI videos. More recently I've used motion graphics with real footage and images. Now I'm making videos with code, building whole scenes in Blender. Here are a couple.";

/** One film: a native player that loads nothing until pressed (no autoplay, no sound on load) and works with scripts off. */
export function filmFigure(f: Film) {
  return `<figure class="film${f.height > f.width ? " tall" : ""}">
        <video controls preload="none" playsinline poster="${esc(f.poster)}" width="${f.width}" height="${f.height}" aria-label="${esc(f.label)}"><source src="${esc(f.src)}" type="video/mp4"><a href="${esc(f.src)}">${esc(f.label)}</a></video>
        <figcaption>${esc(f.caption)}</figcaption>
      </figure>`;
}

export function marketingChapter(list: Film[] = films) {
  return `<section class="dark chapter mkt-ch" id="marketing" aria-labelledby="marketing-h">
  <div class="wrap">
    <p class="chead mono"><b>03</b></p>
    <div class="mkt${list.length ? " has-films" : ""}">
      <div><h2 class="h2" id="marketing-h">Marketing</h2>
      <p class="say">${esc(MARKETING_SAY)}</p></div>
      ${list.length ? `<div class="films n${list.length}">
      ${list.map(filmFigure).join("\n      ")}
      </div>` : ""}
    </div>
  </div>
</section>`;
}

/* ---------- 4 · the Agent log ---------- */
const STANDING_PATH = `/log/${STANDING_SLUG}`;
export const logFormat = (e: LogEntry) => FORMATS[e.format];
const LOG_SAY = "I don't write this part. My agents write it from the build records: what shipped, what changed and what broke. Another company's model checks each entry before it goes up. I set the rules and can pull anything.";

/** The disclosure under every entry's title, generated from its frontmatter and never omitted. */
export function colophon(e: LogEntry) {
  return `Agent log · automated. Written by ${e.author} from my build records; reviewed by ${e.reviewer}. Published ${longDate(e.published)}; sources checked ${longDate(e.sourcesChecked)}. I set the rules and can pull any entry, but I didn't write this one.`;
}
function colophonLine(e: LogEntry, standing = true) {
  return `<p class="colophon">${esc(colophon(e))}${standing ? ` <a href="${STANDING_PATH}">How this log is made</a>` : ""}</p>`;
}
const entryMeta = (e: LogEntry) => `<p class="lmeta">${mkA}${esc(e.id)} · ${esc(logFormat(e))} · <time datetime="${esc(e.published)}">${esc(shortDate(e.published))}</time>${e.status === "withdrawn" ? ` · <span class="withdrawn-tag">Withdrawn</span>` : ""}</p>`;

function logLead(c: SiteContent, H: "h2" | "h3") {
  const lead = newestPublished(c.log);
  if (!lead) return "";
  return `<article class="log-lead" aria-labelledby="log-lead-h">
      ${entryMeta(lead)}
      <${H} id="log-lead-h"><a href="/log/${esc(lead.slug)}">${esc(lead.title)}</a></${H}>
      <p class="first">${lead.body!.firstParagraph}</p>
      ${colophonLine(lead, false)}
    </article>`;
}

function logChapter(c: SiteContent) {
  const lead = newestPublished(c.log);
  const rest = c.log.entries.filter((e) => e !== lead).slice(0, 4);
  return `<section class="dark chapter log-ch" id="log" aria-labelledby="log-h" data-log>
  <div class="wrap">
    <p class="chead mono"><b>04</b></p>
    <h2 class="log-h" id="log-h">Agent log${ring}</h2>
    <p class="log-say">${esc(LOG_SAY)}</p>
    <div class="log-grid">
      ${logLead(c, "h3") || `<p class="log-say">No entries yet.</p>`}
      <div class="log-side">
        ${rest.length ? `<ul class="log-list">${rest.map((e) => `<li><a href="/log/${esc(e.slug)}">${entryMeta(e)}<h4>${esc(e.title)}</h4></a></li>`).join("")}</ul>` : ""}
        <p class="how">${mkA}<span>${c.log.standing ? `<a href="${STANDING_PATH}">How this log is made →</a> · ` : ""}<a href="/log">All ${c.log.entries.length} ${c.log.entries.length === 1 ? "entry" : "entries"}</a></span></p>
      </div>
    </div>
  </div>
</section>`;
}

/* ---------- 5 · writing (Tom's own) ---------- */
const WRITE_SAY = "Things I've written myself, mostly about building these apps.";
function projectLabel(story: { project?: string; projectName?: string; projectId?: string }) {
  const slug = story.project ?? story.projectId ?? "";
  const fixed = worlds.find((w) => w.slug === worldFor(slug, worlds))?.fixed?.name;
  return fixed ?? story.projectName ?? "";
}
function writingChapter(c: SiteContent) {
  const [feat, ...rest] = c.merged.stories;
  const articles = c.merged.articles;
  return `<section class="light chapter write-ch" id="writing" aria-labelledby="writing-h">
  <div class="wrap">
    <p class="chead mono"><b>05</b></p>
    <h2 class="h2" id="writing-h">Writing</h2>
    <p class="write-say">${esc(WRITE_SAY)}</p>
    ${feat ? `<article class="feat" aria-labelledby="feat-h">
      <h3 id="feat-h"><a href="/writing/${esc(feat.slug)}">${esc(feat.title)}</a>${dot}</h3>
      <div><span class="meta mono">Tom Murton · ${esc(shortDate(feat.date))}${projectLabel(feat) ? ` · ${esc(projectLabel(feat))}` : ""}</span><p class="d">${esc(feat.description)}</p></div>
    </article>` : ""}
    ${rest.length ? `<ul class="stories">${rest.map((s) => `<li><a href="/writing/${esc(s.slug)}">${mkT}<span><span class="t">${esc(s.title)}</span><time class="mono" datetime="${esc(isoDate(s.date))}">${esc(shortDate(s.date))}</time></span></a></li>`).join("")}</ul>` : ""}
    ${articles.length ? `<div class="older"><p class="k mono">Older pieces on other sites</p><ul>${articles.map((a) => `<li><a href="${esc(a.href)}">${esc(a.title)} ↗</a></li>`).join("")}</ul></div>` : ""}
  </div>
</section>`;
}

/* ---------- 6 · about me (a pointer on home; the X block sits with the apps) ---------- */
/** The first sentence of a post, cut at a word boundary if it is still long. A full stop inside "1.5" is not an end. */
export function firstSentence(text: string, max = 120) {
  const first = text.split(/(?<=[.!?])\s+(?=["“‘'(]?[A-Z0-9])/)[0].trim();
  if (first.length <= max) return first;
  const cut = first.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 40 ? cut.slice(0, at) : first.slice(0, max)).replace(/[\s,;:.\u2013\u2014-]+$/, "")}…`;
}
/** The disclosure that always travels with the posts. */
export const X_DISCLOSURE = "My agents draft these posts and they go out under rules I set.";

/** "Build notes on X": plain HTML from src/content/generated/x.json, no embed and no X script; the posts, the profile link and the disclosure always together. */
function xBlock(c: SiteContent) {
  const x = c.x;
  if (!x || !x.posts.length) return "";
  return `<section class="x-notes" aria-labelledby="x-notes-h" data-x>
      <h3 class="k mono" id="x-notes-h">${mkA}Build notes on X</h3>
      <ol>
        ${x.posts.map((p) => `<li><time class="mono" datetime="${esc(p.date)}">${esc(shortDate(p.date))}</time><span>${esc(firstSentence(p.text))} <a href="${esc(p.url)}" aria-label="${esc(`Read the post of ${shortDate(p.date)} on X`)}">on X ↗</a></span></li>`).join("\n        ")}
      </ol>
      <a class="profile mono" href="https://x.com/${esc(x.handle)}">@${esc(x.handle)} on X ↗</a>
      <p class="x-disclosure">${esc(X_DISCLOSURE)}</p>
    </section>`;
}

/** The first sentence of Tom's About text (Sanity), for home's pointer to About me. */
function aboutFirst(c: SiteContent) {
  return c.about.body ? firstSentence(c.about.body, 160) : "";
}

/** Home's last chapter: a short pointer to About me (the CV side). Keeps the #about anchor that /#about links rely on. */
function aboutPointer(c: SiteContent) {
  const first = aboutFirst(c);
  return `<section class="dark chapter about-ch" id="about" aria-labelledby="about-h">
  <div class="wrap">
    <p class="chead mono"><b>06</b></p>
    <h2 class="h2" id="about-h"><a href="/about">About me<span class="ar" aria-hidden="true"> →</span></a></h2>
    ${first ? `<p class="say">${esc(first)}</p>` : ""}
    <p class="links about-links"><a href="/about">About me</a><a href="/cv">CV</a><a href="/about#talks">Talks</a>${socialLinks(c).map((s) => `<a href="${esc(s.href)}">${esc(s.label)}</a>`).join("")}</p>
  </div>
</section>`;
}

/** LinkedIn and GitHub, from the site's social links. */
function socialLinks(c: SiteContent) {
  const social = c.content.site.socialLinks;
  return [social.find((s) => /linkedin/i.test(s.href)), social.find((s) => /github/i.test(s.href))]
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({ href: s.href, label: /linkedin/i.test(s.href) ? "LinkedIn" : "GitHub" }));
}

export function renderHome(c: SiteContent, css: string, meta: PageMeta) {
  return page(meta, css, `${opening(c)}
<main>
${appsChapter(c)}
${howChapter(c)}
${marketingChapter()}
${logChapter(c)}
${writingChapter(c)}
${aboutPointer(c)}
</main>
${footer(c)}`);
}

/* ---------- About me (/about): the CV side ---------- */
/** "JUNE 2026 — PRESENT" -> "2026 to now"; "APRIL 2022 — DECEMBER 2023" -> "2022 to 2023". Years only, no dashes. */
export function roleYears(period: string) {
  const years = period.match(/\d{4}/g) ?? [];
  const now = /present|now|current/i.test(period);
  if (!years.length) return "";
  const from = years[0], to = now ? "now" : years[years.length - 1];
  return from === to ? from : `${from} to ${to}`;
}

export function renderAbout(c: SiteContent, css: string, meta: PageMeta) {
  const roles = (c.content.collections.cv.items as Experience[]);
  const shown = roles.slice(0, 5);
  const talks = c.merged.talks;
  const articles = c.merged.articles;
  const social = socialLinks(c);
  return page(meta, css, `${bar({ current: "about" })}
<main id="main" class="dark about-page">
  <div class="wrap page-head">
    ${crumb("/", "Home")}
    <h1 class="h1">About me${dot}</h1>
    <p class="lede">${esc(openingParagraph(c))}</p>
    ${c.about.body ? `<div class="about"><p>${esc(c.about.body)}</p></div>` : ""}
  </div>
  <section class="wrap about-sec" id="cv" aria-labelledby="cv-h">
    <h2 class="sec-h" id="cv-h">CV</h2>
    <div class="sec-body">
      <ol class="cv-sum">
        ${shown.map((r) => `<li><span class="yr mono">${esc(roleYears(r.period))}</span><span class="rt">${esc(r.title)}</span></li>`).join("\n        ")}
      </ol>
      <p class="links"><a href="/cv">The full CV →</a></p>
    </div>
  </section>
  ${talks.length ? `<section class="wrap about-sec" id="talks" aria-labelledby="talks-h">
    <h2 class="sec-h" id="talks-h">Talks</h2>
    <div class="sec-body">
      <ol class="index-list">
        ${talks.map((t) => `<li><a href="${esc(t.href)}"><time class="mono" datetime="${esc(isoDate(t.date))}">${esc(monthYear(t.date))}</time><span class="t"><span>${esc(t.title)} ↗</span></span><span class="s">${esc(t.event)}. ${esc(t.description)}</span></a></li>`).join("\n        ")}
      </ol>
    </div>
  </section>` : ""}
  ${articles.length ? `<section class="wrap about-sec" id="older" aria-labelledby="older-h">
    <h2 class="sec-h" id="older-h">Older writing on other sites</h2>
    <div class="sec-body">
      <ol class="index-list">
        ${articles.map((a) => `<li><a href="${esc(a.href)}"><time class="mono" datetime="${esc(isoDate(a.date))}">${esc(shortDate(a.date))}</time><span class="t"><span>${esc(a.title)} ↗</span></span></a></li>`).join("\n        ")}
      </ol>
    </div>
  </section>` : ""}
  ${social.length ? `<section class="wrap about-sec last" id="elsewhere" aria-labelledby="else-h">
    <h2 class="sec-h" id="else-h">Elsewhere</h2>
    <div class="sec-body"><ul class="um-rows">${social.map((s) => `<li><a href="${esc(s.href)}"><span class="w">${esc(s.label)} ↗</span><span class="x">${esc(s.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))}</span></a></li>`).join("")}</ul></div>
  </section>` : ""}
</main>
${footer(c)}`);
}

/* ---------- inner pages ---------- */
function crumb(href: string, text: string) { return `<a class="crumb mono" href="${href}">← ${esc(text)}</a>`; }

export function renderProjectsIndex(c: SiteContent, css: string, meta: PageMeta) {
  const we = weevolveItem(c);
  return page(meta, css, `${bar({ current: "apps" })}
<main id="main" class="dark">
  <div class="wrap page-head">
    ${crumb("/", "Home")}
    <h1 class="h1">Apps</h1>
    <p class="lede">${esc(APPS_SAY)}</p>
  </div>
  <div class="wrap roll" style="padding-top:0">
    ${groupedApps(c).map((g) => `<section class="roll-group" data-group="${g.key}" aria-labelledby="pg-${g.key}">
      <h2 class="glabel mono" id="pg-${g.key}">${esc(g.label)}</h2>
      ${g.line ? `<p class="gline">${esc(g.line)}</p>` : ""}
      <ul class="roll-list">
        ${g.items.map(appRow).join("\n        ")}
      </ul>
    </section>`).join("\n    ")}
    ${we ? `<ul class="roll-list roll-we">${appRow(we)}</ul>` : ""}
    <p class="roll-foot"><a href="/projects/${AGENTS_ROW}">How I build them</a></p>
  </div>
</main>
${footer(c)}`);
}

/** "Store facts checked 5 Dec 2026", from the row's own listing date, for rows whose fact line came from the App Store. */
export function checkedLine(row: Row) {
  return row.storeFact && row.checked ? `<p class="mono meta">Store facts checked ${esc(shortDate(row.checked))}</p>` : "";
}

function projectArt(row: Row, world: WorldRecord | undefined) {
  switch (row.slug) {
    case "lightscout": return `<figure class="proj-art phones framed"><img src="/stage/img/shots/lightscout-home-700.webp" width="700" height="1448" alt="LightScout's home screen: photography spots to discover"><img src="/stage/img/shots/lightscout-detail-700.webp" width="700" height="1448" alt="LightScout's detail for a spot: vantage points, points of interest and photographic notes"></figure>`;
    case "come-bye": return `<figure class="proj-art wide"><picture><source type="image/webp" srcset="/stage/img/shots/come-bye-key-art-1280.webp 1280w, /stage/img/shots/come-bye-key-art-1920.webp 1920w" sizes="(max-width:820px) 100vw, 50vw"><img src="/stage/img/shots/come-bye-key-art.jpg" width="1280" height="720" alt="Come Bye key art: a snowy Lakeland farmhouse, a sheepdog and a flock"></picture></figure>`;
    case "warden": return `<figure class="proj-art tall"><img src="/stage/img/shots/warden-social.webp" width="600" height="1300" alt="Warden: a chamber floor with every enemy move shown before it happens"></figure>`;
    case "gaming-benchmark": return `<figure class="proj-art phones raw"><img src="/stage/img/shots/ringbloom-rotate-660.webp" width="660" height="1434" alt="Ringbloom, one of the two benchmark games: turning the rings"><img src="/stage/img/shots/ringbloom-chain-660.webp" width="660" height="1434" alt="Ringbloom: a chain of blooms"></figure>`;
    default: return world?.still ? `<figure class="proj-art icon"><img src="${esc(world.still.src)}" width="144" height="144" alt="${esc(world.still.alt)}"></figure>` : `<figure class="proj-art icon"><span class="wev" aria-hidden="true">WE</span></figure>`;
  }
}

export function renderProject(c: SiteContent, css: string, meta: PageMeta, row: Row) {
  const world = worlds.find((w) => w.slug === row.slug);
  const links = [
    row.site ? `<a href="${esc(row.site.href)}">${esc(row.site.label)} ↗</a>` : "",
    row.story ? `<a href="/writing/${esc(row.story)}">Read the story →</a>` : "",
  ].filter(Boolean).join("");
  const others = appItems(c).filter((a) => a.key !== row.slug);
  return page(meta, css, `${bar({ current: "apps" })}
<main id="main" class="dark">
  <div class="wrap page-head proj">
    <div>
      ${crumb("/#apps", "Apps")}
      <p class="mono meta" style="margin-top:20px">${esc(row.kind)} · ${esc(row.year)}</p>
      <h1 class="h1">${esc(row.name)}</h1>
      <p class="lede">${esc(appItems(c).find((a) => a.key === row.slug)?.plain ?? row.line)}</p>
      <div class="facts"><p class="mono">${esc(row.fact)}</p>${checkedLine(row)}</div>
      ${row.note ? `<p class="note">${esc(row.note)}</p>` : ""}
      ${links ? `<p class="links">${links}</p>` : ""}
    </div>
    ${projectArt(row, world)}
  </div>
  <div class="wrap roll">
    <p class="chead mono"><b>Other apps</b></p>
    <ul class="roll-list">
      ${others.map(appRow).join("\n      ")}
    </ul>
  </div>
</main>
${footer(c)}`);
}

/** /projects/the-agents: the "How I build them" section on a page of its own, with the row's story and note. */
export function renderHowPage(c: SiteContent, css: string, meta: PageMeta, row: Row) {
  const extra = `${row.note ? `<p class="note meta" style="margin-top:18px;max-width:40em">${esc(row.note)}</p>` : ""}<p class="links" style="margin-top:12px">${row.story ? `<a href="/writing/${esc(row.story)}">Read the story →</a>` : ""}<a href="/log">The Agent log →</a></p>`;
  return page({ ...meta, theme: "#efebe2" }, css, `${bar({ current: "how" })}
<main id="main" class="light chapter">
  <div class="wrap">
    ${crumb("/", "Home")}
    <div style="margin-top:20px">${howBody(c, { level: "h1", extra })}</div>
  </div>
</main>
${footer(c)}`);
}

export function renderWriting(c: SiteContent, css: string, meta: PageMeta) {
  const m = c.merged;
  return page({ ...meta, theme: "#f2ede3" }, css, `${bar({ current: "writing" })}
<main id="main" class="light write-ch">
  <div class="wrap page-head">
    ${crumb("/", "Home")}
    <h1 class="h1">Writing</h1>
    <p class="write-say">${esc(WRITE_SAY)}</p>
  </div>
  <div class="wrap" style="padding-bottom:clamp(64px,8vw,112px)">
    <ol class="index-list">
      ${m.stories.map((s) => `<li><a href="/writing/${esc(s.slug)}"><time class="mono" datetime="${esc(isoDate(s.date))}">${esc(shortDate(s.date))}</time><span class="t">${mkT}<span>${esc(s.title)}</span></span><span class="s">${esc(s.description)}</span></a></li>`).join("\n      ")}
    </ol>
    ${m.articles.length ? `<h2 class="sub-h mono">Older pieces on other sites</h2>
    <ol class="index-list" style="margin-top:16px">
      ${m.articles.map((a) => `<li><a href="${esc(a.href)}"><time class="mono" datetime="${esc(isoDate(a.date))}">${esc(shortDate(a.date))}</time><span class="t"><span>${esc(a.title)} ↗</span></span></a></li>`).join("\n      ")}
    </ol>` : ""}
  </div>
</main>
${footer(c)}`);
}

export function renderStory(c: SiteContent, css: string, meta: PageMeta, story: WritingItem) {
  const label = projectLabel(story);
  return page({ ...meta, theme: "#f2ede3" }, css, `${bar({ current: "writing" })}
<main id="main" class="light write-ch">
  <article class="wrap article story" aria-labelledby="story-h">
    ${crumb("/writing", "Writing")}
    <h1 class="h1" id="story-h">${esc(story.title)}${dot}</h1>
    <p class="byline mono">${mkT}Tom Murton · <time datetime="${esc(isoDate(story.date))}">${esc(shortDate(story.date))}</time>${label ? ` · ${esc(label)}` : ""}</p>
    <div class="prose">
    ${portableText(story.body)}
    ${(story.links ?? []).length ? `<p>${story.links!.map((l) => `<a href="${esc(l.href)}">${esc(l.label)} ↗</a>`).join(" · ")}</p>` : ""}
    </div>
    <p class="closing mono"><a href="/writing">← All writing</a></p>
  </article>
</main>
${footer(c)}`);
}

export function renderTalks(c: SiteContent, css: string, meta: PageMeta) {
  return page(meta, css, `${bar({ current: "about" })}
<main id="main" class="dark">
  <div class="wrap page-head">
    ${crumb("/about", "About me")}
    <h1 class="h1">Talks</h1>
  </div>
  <div class="wrap" style="padding-bottom:clamp(64px,8vw,112px)">
    <ol class="index-list">
      ${c.merged.talks.map((t) => `<li><a href="${esc(t.href)}"><time class="mono" datetime="${esc(isoDate(t.date))}">${esc(monthYear(t.date))}</time><span class="t"><span>${esc(t.title)} ↗</span></span><span class="s">${esc(t.event)}. ${esc(t.description)}</span></a></li>`).join("\n      ")}
    </ol>
  </div>
</main>
${footer(c)}`);
}

/* the Agent log's own pages */
function logRow(e: LogEntry) {
  const end = e.status === "withdrawn" ? `<span class="ck">Withdrawn ${esc(shortDate(e.withdrawn))}</span>` : `<span class="ck">Sources checked ${esc(shortDate(e.sourcesChecked))}</span>`;
  return `<li${e.status === "withdrawn" ? ' class="is-withdrawn"' : ""}><a class="log-row" href="/log/${esc(e.slug)}"><span class="id">${esc(e.id)}</span><time datetime="${esc(e.published)}">${esc(shortDate(e.published))}</time><span class="fm">${esc(logFormat(e))}</span><span class="tt">${esc(e.title)}</span>${end}</a></li>`;
}

export function renderLogIndex(c: SiteContent, css: string, meta: PageMeta) {
  const lead = newestPublished(c.log);
  const rest = c.log.entries.filter((e) => e !== lead);
  return page({ ...meta, theme: "#0a0b0c" }, css, `${bar({ current: "log" })}
<main id="main" class="logpage log-ch" data-log>
  <div class="wrap page-head">
    ${crumb("/", "Home")}
    <h1 class="log-h">Agent log${ring}</h1>
    <p class="log-say">${esc(LOG_SAY)}${c.log.standing ? ` <a href="${STANDING_PATH}">How this log is made →</a>` : ""}</p>
  </div>
  <div class="wrap" style="padding-bottom:clamp(64px,8vw,112px)">
    ${logLead(c, "h2") || (c.log.entries.length ? "" : `<p class="log-say">No entries yet.</p>`)}
    ${rest.length ? `<ol class="log-rows" aria-label="Earlier entries">
      ${rest.map(logRow).join("\n      ")}
    </ol>` : ""}
  </div>
</main>
${footer(c)}`);
}

function withdrawnLine(e: LogEntry) {
  return `<p class="withdrawn-note">Withdrawn on ${esc(longDate(e.withdrawn!))}: ${esc(e.withdrawnReason)}</p>`;
}

/** One entry's article. A withdrawn entry keeps its title, colophon and dates, and says why; its body is never rendered. */
export function logEntryArticle(e: LogEntry) {
  const id = `log-${e.slug}`;
  const withdrawn = e.status === "withdrawn";
  const corrections = !withdrawn && e.corrections.length ? `<section class="corrections" aria-labelledby="${id}-corr"><h2 id="${id}-corr" class="mono">Corrections</h2><ol>${e.corrections.map((x) => `<li><time datetime="${esc(x.date)}">${esc(shortDate(x.date))}</time>${esc(x.text)}</li>`).join("")}</ol></section>` : "";
  return `<article class="wrap article log-entry${withdrawn ? " is-withdrawn" : ""}" id="${id}" aria-labelledby="${id}-h">
    ${crumb("/log", "Agent log")}
    <div style="margin-top:20px">${entryMeta(e)}</div>
    <h1 class="h1" id="${id}-h">${esc(e.title)}</h1>
    ${colophonLine(e)}
    ${withdrawn ? withdrawnLine(e) : `<div class="prose">${e.body!.html}</div>`}
    ${corrections}
    <p class="closing mono"><a href="/log">← Back to the log</a><a href="${STANDING_PATH}">How this log is made</a></p>
  </article>`;
}

export function renderLogEntry(c: SiteContent, css: string, meta: PageMeta, e: LogEntry) {
  return page({ ...meta, theme: "#0a0b0c" }, css, `${bar({ current: "log" })}
<main id="main" class="logpage" data-log>
  ${logEntryArticle(e)}
</main>
${footer(c)}`);
}

/** "How this log is made": the standing page, not numbered and not in the dated list. */
export function renderLogStanding(c: SiteContent, css: string, meta: PageMeta) {
  const s = c.log.standing!;
  const id = `log-${STANDING_SLUG}`;
  return page({ ...meta, theme: "#0a0b0c" }, css, `${bar({ current: "log" })}
<main id="main" class="logpage" data-log>
  <article class="wrap article log-entry" id="${id}" aria-labelledby="${id}-h">
    ${crumb("/log", "Agent log")}
    <p class="lmeta" style="margin-top:20px">${mkA}Standing page · updated <time datetime="${esc(s.updated)}">${esc(shortDate(s.updated))}</time></p>
    <h1 class="h1" id="${id}-h">${esc(s.title)}</h1>
    <p class="colophon">${esc(`Agent log · automated. Written by ${s.author}; reviewed by ${s.reviewer}. Updated ${longDate(s.updated)}. I set the rules and can change or pull this page.`)}</p>
    <div class="prose">${s.body.html}</div>
    <p class="closing mono"><a href="/log">← Back to the log</a></p>
  </article>
</main>
${footer(c)}`);
}

/**
 * A project page that moved (an older slug in a row's `aliases`): a small static page at the old URL that
 * names the new one as canonical, is kept out of search, and sends the visitor on at once without script
 * (a meta refresh, plus a plain link for anything that ignores it). Not in the sitemap or llms.txt.
 */
export function renderMoved(row: Row, css: string) {
  const path = `/projects/${row.slug}`;
  const url = new URL(path, origin).toString();
  const name = row.slug === AGENTS_ROW ? "How I build them" : row.name;
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(name)} · Tom Murton</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0; url=${path}">
<meta name="theme-color" content="#0c0c0d">
<link rel="icon" href="/favicon.png" type="image/png">
<style>${css}</style>
</head>
<body>
<main class="dark wrap lost" style="min-height:100svh">
<div>
<h1 class="h1"><a href="${path}">${esc(name)}</a></h1>
<p>This page has moved to <a href="${path}">${esc(url.replace(/^https:\/\//, ""))}</a>.</p>
</div>
</main>
</body>
</html>
`;
}

/* ---------- the CV: plain, fast and printable ---------- */
export function renderCv(c: SiteContent, css: string) {
  const cv = c.content.collections.cv;
  const items = cv.items as Experience[];
  const row = (e: Experience) => `<li class="role">
      <p class="period">${esc(e.period)}</p>
      <div>
        <h2>${esc(e.title)}</h2>
        <p class="co"><a href="${esc(e.companyLink)}">${esc(e.company)}</a><span class="print-url"> (${esc(e.companyLink.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))})</span></p>
        <p>${esc(e.description)}</p>
        ${e.achievements?.length ? `<ul>${e.achievements.map((a) => `<li>${esc(a)}</li>`).join("")}</ul>` : ""}
        ${e.skills?.length ? `<p class="skills">${e.skills.map(esc).join(" · ")}</p>` : ""}
      </div>
    </li>`;
  const social = c.content.site.socialLinks.filter((s) => /linkedin|github/i.test(s.href));
  return page({ path: "/cv", title: "CV", description: cv.description }, css, `${bar({ current: "about" })}
<main id="main" class="dark">
  <div class="wrap cv-main">
    <p class="eyebrow">${esc(cv.eyebrow)}</p>
    <h1>${esc(cv.title)}</h1>
    <p class="lede">${esc(cv.description)}</p>
    <p class="contact">${social.map((s) => `<a href="${esc(s.href)}">${esc(s.label)}</a><span class="print-url"> (${esc(s.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))})</span>`).join(" · ")}</p>
    <ol class="roles">
      ${items.map(row).join("\n      ")}
    </ol>
  </div>
</main>
${footer(c)}`, { bodyClass: "cv" });
}

/* ---------- 404 ---------- */
export function renderNotFound(c: SiteContent, css: string) {
  return page({ path: "/404", title: "Page not found", description: "There is nothing at this address.", robots: "noindex,nofollow" }, css, `${bar()}
<main id="main" class="dark">
  <div class="wrap lost">
    <div>
      <p class="mono meta">404</p>
      <h1 class="h1">Nothing here.${dot}</h1>
      <p>The link may be out of date, or the page has moved.</p>
      <p class="links"><a href="/">Home</a><a href="/#apps">Apps</a><a href="/writing">Writing</a><a href="/log">Agent log</a></p>
    </div>
  </div>
</main>
${footer(c)}`);
}
