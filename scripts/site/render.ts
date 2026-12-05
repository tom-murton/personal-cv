/*
 * Static HTML for every public URL. The finished page is the default state: a plain, readable list
 * with the headline, the index and all article text. /stage/stage.js upgrades the same markup into
 * the stage; nothing here depends on it running.
 */
import type { ArticleBlock, Experience, WritingItem } from "../../src/content/types";
import { benchmarkGames, madeLine, orbitTokens, worlds, xLink, type WorldTokens } from "../../src/content/worlds";
import { isoDate, shortDate, worldFor } from "../../src/stage/merge.js";
import { liveLine, type SiteContent } from "./content";
import { FORMATS, STANDING_SLUG, longDate, newestPublished, type LogEntry } from "./log";

export const origin = "https://tommurton.com";
/** The role under the name, on the stage and the CV. Fixed here, not read from the CMS (CONTENT_GUIDE.md). */
export const role = "Product manager";
type Row = SiteContent["merged"]["rows"][number];

export function esc(value: unknown) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

/* ---------- Portable Text, as ArticleBody.tsx renders it ---------- */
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

/* ---------- pieces ---------- */
export interface PageMeta { path: string; title: string; description: string; robots?: string; home?: boolean; jsonLd?: object[]; author?: string; ogType?: "article" | "website" }

function head(meta: PageMeta, css: string, tokens: WorldTokens, preloadFonts = true) {
  const canonical = new URL(meta.path, origin).toString();
  const title = meta.home ? meta.title : `${meta.title} — Tom Murton`;
  const desc = esc(meta.description);
  return `<!doctype html>
<html lang="en-GB" style="--w-bg:${tokens.bg};--w-fg:${tokens.fg};--w-dim:${tokens.dim};--w-accent:${tokens.accent}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
<meta name="robots" content="${meta.robots ?? "index,follow"}">
<meta name="author" content="${esc(meta.author ?? "Tom Murton")}">
<meta name="theme-color" content="${tokens.bg}">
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
${preloadFonts ? `<link rel="preload" href="/stage/fonts/bricolage-grotesque-latin-opsz-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/stage/fonts/ahm-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>` : ""}
${(meta.jsonLd ?? []).map((ld) => `<script type="application/ld+json">${JSON.stringify(ld).replaceAll("<", "\\u003c")}</script>`).join("\n")}
<style>${css}</style>
</head>`;
}

/** A title cut at a word boundary to fit a fact line; the link carries the full title. */
export function shortTitle(title: string, max = 40) {
  if (title.length <= max) return title;
  const cut = title.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 12 ? cut.slice(0, at) : title.slice(0, max)).replace(/[\s,;:.\u2013\u2014-]+$/, "")}…`;
}

/** The newest App Store release and Tom's newest story, as two links. On the stage the story link opens in place (data-sheet). */
function shippedLink(c: SiteContent) {
  const s = c.merged.shipped;
  return s ? `<a href="${esc(s.href)}">${esc(s.name)} ${esc(s.version)}</a>, ${esc(s.date)}` : "";
}
function wroteLink(c: SiteContent, sheet = true) {
  const w = c.merged.wrote;
  if (!w) return "";
  const short = shortTitle(w.title);
  const full = short === w.title ? "" : ` title="${esc(w.title)}" aria-label="${esc(w.title)}"`;
  return `<a href="/writing/${esc(w.slug)}"${sheet ? ` data-sheet="story-${esc(w.slug)}"` : ""}${full}>${esc(short)}</a>, ${esc(w.date)}`;
}
function statusFacts(c: SiteContent, sheet = true) {
  const shipped = shippedLink(c), wrote = wroteLink(c, sheet);
  const read = shortDate(c.merged.shipped?.checked);
  return `${shipped ? `<span${read ? ` title="From the App Store, read ${esc(read)}"` : ""}><b>Shipped</b>${shipped}</span>` : ""}
    ${wrote ? `<span><b>Wrote</b>${wrote}</span>` : ""}`;
}

function bar(c: SiteContent) {
  return `<header class="bar">
  <a class="name" href="/" data-world="orbit">Tom Murton <span>${esc(role)}</span></a>
  <p class="status mono">
    <span><b>London</b><time id="clock">GMT</time></span>
    ${statusFacts(c)}
  </p>
</header>`;
}

function phoneFacts(c: SiteContent) {
  const shipped = shippedLink(c), wrote = wroteLink(c);
  return `<p class="facts mono phone-facts">${shipped ? `<b>Shipped</b> ${shipped}` : ""}${shipped && wrote ? "<br>" : ""}${wrote ? `<b>Wrote</b> ${wrote}` : ""}</p>`;
}

/** "127 changes merged across 8 repositories in the 7 days to 4 Dec 2026", or "" when the build dropped the figures. */
function agentsText(c: SiteContent, verb = true) {
  const a = c.agents;
  if (!a || a.merged < 1 || a.repositories < 1) return "";
  const days = Math.round((Date.parse(a.to) - Date.parse(a.from)) / 86400000) + 1;
  return `${a.merged} ${a.merged === 1 ? "change" : "changes"}${verb ? " merged" : ""} across ${a.repositories} ${a.repositories === 1 ? "repository" : "repositories"} in the ${days} days to ${shortDate(a.to)}`;
}

/**
 * "Agents  31 changes merged across 10 repositories in the 7 days to 4 Dec 2026", from the committed
 * src/content/generated/agents.json. Empty when the build dropped the figures (missing, malformed or stale).
 */
function agentsLine(c: SiteContent) {
  const text = agentsText(c);
  return text ? `<p class="facts mono agents" data-to="${esc(c.agents!.to)}"><a href="/#about" data-sheet="about"><b>Agents</b> ${esc(text)}</a></p>` : "";
}

/** "L004 · 5 Dec 2026": the newest published log entry, for the caption under SHIP in the agents world's scene. */
function shippedLabel(c: SiteContent) {
  const e = newestPublished(c.log);
  return e ? `${e.id} · ${shortDate(e.published)}` : "";
}

/** The agents world (row 06). The Agent log's sheets open over it. */
export const AGENTS_WORLD = "the-agents";

/**
 * The agents world's dated figures, under its fact line: the merged count from agents.json (dropped by the
 * build, and by stage.js in the browser, on the home line's 14-day rule) and the Agent log's newest published
 * entry, named as the work that shipped, with the number of published entries. Both are real and dated;
 * either is left out when its source has nothing to show.
 */
export function agentsFigures(c: SiteContent) {
  const merged = agentsText(c, false);
  const published = c.log.entries.filter((e) => e.status === "published");
  const e = newestPublished(c.log);
  const out: string[] = [];
  if (merged) out.push(`<p class="facts mono figure" data-to="${esc(c.agents!.to)}"><b>Merged</b> ${esc(merged)}</p>`);
  if (e) {
    const short = shortTitle(e.title, 46);
    const full = short === e.title ? "" : ` title="${esc(e.title)}"`;
    out.push(`<p class="facts mono figure" data-log><b>Shipped</b> <a href="/log/${esc(e.slug)}" data-sheet="log-${esc(e.slug)}"${full}>${esc(e.id)} ${esc(short)}</a>, ${esc(shortDate(e.published))}${ring} <span class="sep" aria-hidden="true">·</span> <a href="/log" data-sheet="log">${published.length} log ${published.length === 1 ? "entry" : "entries"}</a></p>`);
  }
  return out.join("");
}

/* ---------- the Agent log (src/content/log/, scripts/site/log.ts) ---------- */

/** The world every log sheet (index, entries, standing page) opens over: the one switch. */
export const LOG_WORLD: string = AGENTS_WORLD;
const logProject = () => (LOG_WORLD === "orbit" ? "" : LOG_WORLD);
const STANDING_PATH = `/log/${STANDING_SLUG}`;
const ring = `<span class="ring" aria-hidden="true"></span>`;
const standingLink = (text = "How this log is made") => `<a href="${STANDING_PATH}" data-sheet="log-${STANDING_SLUG}">${esc(text)}</a>`;
export const logFormat = (e: LogEntry) => FORMATS[e.format];

/** The disclosure under every entry's title, generated from its frontmatter and never omitted. */
export function colophon(e: LogEntry) {
  return `Agent log · automated. Written by ${e.author} from Tom's build records; reviewed by ${e.reviewer}. Published ${longDate(e.published)}; sources checked ${longDate(e.sourcesChecked)}. Tom sets the rules and can pull any entry, but did not write this one.`;
}
function colophonLine(e: LogEntry) {
  return `<p class="colophon">${ring}${esc(colophon(e))} ${standingLink()}</p>`;
}
function withdrawnLine(e: LogEntry) {
  return `<p class="withdrawn-note">Withdrawn on ${esc(longDate(e.withdrawn!))}: ${esc(e.withdrawnReason)}</p>`;
}

/** "Agent log  L002 Title · 5 Dec 2026 ○" under the agents line on home; empty when nothing is published. */
function logLine(c: SiteContent) {
  const e = newestPublished(c.log);
  if (!e) return "";
  const short = shortTitle(e.title, 44);
  const label = `Agent log, ${e.id}: ${e.title}, ${shortDate(e.published)}`;
  return `<p class="facts mono log-line" data-log><a href="/log/${esc(e.slug)}" data-sheet="log-${esc(e.slug)}" aria-label="${esc(label)}"><b>Agent log</b> ${esc(e.id)} <u>${esc(short)}</u> · ${esc(shortDate(e.published))}${ring}</a></p>`;
}

function logRow(e: LogEntry) {
  const end = e.status === "withdrawn" ? `<span class="ck wd">Withdrawn ${esc(shortDate(e.withdrawn))}</span>` : `<span class="ck">Sources checked ${esc(shortDate(e.sourcesChecked))}</span>`;
  return `<li${e.status === "withdrawn" ? ' class="is-withdrawn"' : ""}><a class="log-row" href="/log/${esc(e.slug)}" data-sheet="log-${esc(e.slug)}"><span class="id">${esc(e.id)}</span><time datetime="${esc(e.published)}">${esc(shortDate(e.published))}</time><span class="fm">${esc(logFormat(e))}</span><span class="tt">${esc(e.title)}</span>${end}</a></li>`;
}

/** The log's own document: a standing line, the newest entry leading, then dense ruled rows. */
export function logIndexSheet(c: SiteContent, primary: boolean) {
  const H = primary ? "h1" : "h2", h = primary ? "h2" : "h3";
  const entries = c.log.entries;
  const lead = newestPublished(c.log);
  const rest = entries.filter((e) => e !== lead);
  const range = entries.length ? `${entries[entries.length - 1].id}${entries.length > 1 ? `–${entries[0].id}` : ""}` : "";
  return `<section class="sheet log-index" id="log" aria-labelledby="log-h" tabindex="-1" data-project="${esc(logProject())}" data-marker="ring" data-log>
    ${close}
    <p class="sheet-label mono">${ring}${range ? `${esc(range)} · newest first` : "Agent log"}</p>
    <${H} id="log-h">Agent log</${H}>
    <p class="log-standing">This log is written and published automatically by AI agents, from Tom’s build records. Tom sets the rules and can pull any entry; he does not write them. ${c.log.standing ? standingLink("How this log is made →") : ""}</p>
    ${lead ? `<article class="log-lead" aria-labelledby="log-lead-h">
      <p class="mono log-meta">${esc(lead.id)} · ${esc(logFormat(lead))} · <time datetime="${esc(lead.published)}">${esc(shortDate(lead.published))}</time></p>
      <${h} id="log-lead-h"><a href="/log/${esc(lead.slug)}" data-sheet="log-${esc(lead.slug)}">${esc(lead.title)}</a></${h}>
      ${colophonLine(lead)}
      <p>${lead.body!.firstParagraph}</p>
      <p class="log-read"><a href="/log/${esc(lead.slug)}" data-sheet="log-${esc(lead.slug)}">Read ${esc(lead.id)} →</a></p>
    </article>` : entries.length ? "" : `<p>No entries yet.</p>`}
    ${rest.length ? `<ol class="log-rows" aria-label="Earlier entries">
      ${rest.map(logRow).join("\n      ")}
    </ol>` : ""}
  </section>`;
}

function closingLine(links: string[]) {
  return `<p class="closing mono">${links.join('<span class="sep" aria-hidden="true"> · </span>')}</p>`;
}

/** One entry. A withdrawn entry keeps its title, colophon and dates, and says why; its body is never rendered. */
export function logEntrySheet(c: SiteContent, e: LogEntry, primary: boolean) {
  const H = primary ? "h1" : "h2";
  const id = `log-${e.slug}`;
  const withdrawn = e.status === "withdrawn";
  const corrections = !withdrawn && e.corrections.length ? `<section class="corrections" aria-labelledby="${id}-corr"><h3 id="${id}-corr" class="mono">Corrections</h3><ol>${e.corrections.map((x) => `<li><time datetime="${esc(x.date)}">${esc(shortDate(x.date))}</time> ${esc(x.text)}</li>`).join("")}</ol></section>` : "";
  return `<article class="sheet article log-entry${withdrawn ? " is-withdrawn" : ""}" id="${id}" aria-labelledby="${id}-h" tabindex="-1" data-project="${esc(logProject())}" data-marker="ring" data-log>
    ${close}
    <p class="sheet-label mono">${ring}Agent log / ${esc(e.id)} · ${esc(logFormat(e))} · ${esc(shortDate(e.published))}${withdrawn ? " · Withdrawn" : ""}</p>
    <${H} id="${id}-h">${esc(e.title)}</${H}>
    ${colophonLine(e)}
    ${withdrawn ? withdrawnLine(e) : `<div class="prose">${e.body!.html}</div>`}
    ${corrections}
    ${closingLine([`<a href="/log" data-sheet="log">← Back to the log</a>`, standingLink()])}
  </article>`;
}

/** "How this log is made": the standing page, not numbered and not in the dated list. */
export function logStandingSheet(c: SiteContent, primary: boolean) {
  const s = c.log.standing!;
  const H = primary ? "h1" : "h2";
  const id = `log-${STANDING_SLUG}`;
  return `<article class="sheet article log-entry" id="${id}" aria-labelledby="${id}-h" tabindex="-1" data-project="${esc(logProject())}" data-marker="ring" data-log>
    ${close}
    <p class="sheet-label mono">${ring}Agent log / standing page · updated ${esc(shortDate(s.updated))}</p>
    <${H} id="${id}-h">${esc(s.title)}</${H}>
    <p class="colophon">${ring}${esc(`Agent log · automated. Written by ${s.author}; reviewed by ${s.reviewer}. Updated ${longDate(s.updated)}. Tom sets the rules and can change or pull this page.`)}</p>
    <div class="prose">${s.body.html}</div>
    ${closingLine([`<a href="/log" data-sheet="log">← Back to the log</a>`])}
  </article>`;
}

function homeTitle(c: SiteContent, opts: { sub?: boolean; heading?: string } = {}) {
  const h = c.merged.hero;
  const tag = opts.sub ? "p" : "h1";
  return `<section class="title" id="title"${opts.sub ? " data-sub" : ""}>
    <p class="eyebrow mono">${esc(h.eyebrow)}</p>
    <${tag} class="h1">${esc(h.title)} <em>${esc(h.accent)}</em></${tag}>
    <p class="lede">${esc(h.intro)}</p>
    ${phoneFacts(c)}
    ${agentsLine(c)}
    ${logLine(c)}
  </section>`;
}

/** "Store facts checked 5 Dec 2026", from the row's own listing date, for rows whose fact line came from the App Store. */
export function checkedLine(row: Row) {
  return row.storeFact && row.checked ? `<p class="facts mono checked">Store facts checked ${esc(shortDate(row.checked))}</p>` : "";
}

export function worldTitle(row: Row, figures = "") {
  const links = [
    row.site ? `<a href="${esc(row.site.href)}">${esc(row.site.label)} ↗</a>` : "",
    row.story ? `<a href="/writing/${esc(row.story)}" data-sheet="story-${esc(row.story)}">Read the story →</a>` : "",
  ].join("");
  const world = worlds.find((w) => w.slug === row.slug);
  return `<p class="eyebrow mono">${esc(row.no)} / ${esc(row.kind)} · ${esc(row.year)}</p><h1 class="h1"${row.tokens.titleStyle ? ` style="${esc(row.tokens.titleStyle)}"` : ""}>${esc(row.name)}</h1><p class="lede">${esc(row.line)}</p><p class="facts mono">${esc(row.fact)}</p>${figures}${checkedLine(row)}${row.note ? `<p class="note">${esc(row.note)}</p>` : ""}<p class="links">${links}</p>${world?.still ? `<figure class="still"><img src="${esc(world.still.src)}" width="96" height="96" alt="${esc(world.still.alt)}"></figure>` : ""}`;
}

function rowLink(r: Row) {
  return `<li><a class="row" href="/projects/${esc(r.slug)}" data-world="${esc(r.slug)}"><span class="n">${esc(r.no)}</span><span class="nm">${esc(r.name)}</span><span class="kd">${esc(r.kind)}</span><span class="yr">${esc(r.year)}</span><span class="st">${esc(r.status)}</span></a><p class="line">${esc(r.line)}</p></li>`;
}

/** Talks earn their own row and sheet from the second talk; with one, About carries it as "Spoken" and /talks still renders. */
function hasTalks(c: SiteContent) { return c.merged.talks.length > 1; }

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** "June 2025" or "2025-06-10" -> "Jun 2025"; anything else is returned as given. */
function monthYear(value: string) {
  const m = /^(\d{4})-(\d{2})/.exec(isoDate(value));
  return m ? `${MONTHS[+m[2] - 1]} ${m[1]}` : value;
}

function index(c: SiteContent, heading = "Index") {
  const m = c.merged;
  return `<nav class="index" id="index" aria-label="Index">
    <h2 class="mono">${esc(heading)}</h2>
    <div class="index-scroll">
    <ol>
      <li class="row-home"><a class="row" href="/" data-world="orbit"><span class="n">00</span><span class="nm">Home</span><span class="kd">Orbit</span><span class="yr"></span><span class="st">Home</span></a></li>
      ${m.rows.map(rowLink).join("\n      ")}
    </ol>
    </div>
    <ul class="more">
      <li><a class="row" href="/writing" data-sheet="writing"><span class="n">W</span><span class="nm">Writing</span><span class="kd">${m.stories.length} build stories</span><span class="yr">${m.stories.length}</span><span class="st">Open</span></a></li>
      <li><a class="row" href="/log" data-sheet="log"><span class="n">L</span><span class="nm">Agent log${ring}</span><span class="kd">${c.log.entries.length} ${c.log.entries.length === 1 ? "entry" : "entries"} · automated</span><span class="yr">${c.log.entries.length}</span><span class="st">Open</span></a></li>
      ${hasTalks(c) ? `<li><a class="row" href="/talks" data-sheet="talks"><span class="n">T</span><span class="nm">Talks</span><span class="kd">${esc(m.talks[0]?.event ?? "")}</span><span class="yr">${m.talks.length}</span><span class="st">Open</span></a></li>` : ""}
      <li><a class="row" href="/#about" data-sheet="about"><span class="n">A</span><span class="nm">About</span><span class="kd">${esc(role)}</span><span class="yr"></span><span class="st">Open</span></a></li>
      <li><a class="row" href="/cv"><span class="n">CV</span><span class="nm">CV ↗</span><span class="kd">Plain and printable</span><span class="yr"></span><span class="st">Open</span></a></li>
    </ul>
    <p class="hint mono" aria-hidden="true">← → · 1 to 0 · H home · drag the dot</p>
  </nav>`;
}

const close = `<button class="sheet-close mono" type="button">Close ✕</button>`;

function writingSheet(c: SiteContent, primary: boolean) {
  const m = c.merged, H = primary ? "h1" : "h2";
  const stories = m.stories.map((s) => `<li><time datetime="${esc(isoDate(s.date))}">${esc(shortDate(s.date))}</time><div><a href="/writing/${esc(s.slug)}" data-sheet="story-${esc(s.slug)}">${esc(s.title)}</a><span>${esc(s.description)}</span></div></li>`);
  const articles = m.articles.map((a) => `<li><time datetime="${esc(isoDate(a.date))}">${esc(shortDate(a.date))}</time><div><a href="${esc(a.href)}">${esc(a.title)} ↗</a></div></li>`);
  return `<section class="sheet" id="writing" aria-labelledby="writing-h" tabindex="-1">
    ${close}
    <p class="sheet-label mono">Field notes</p>
    <${H} id="writing-h">${esc(c.writingTitle)}</${H}>
    <ol class="stories" data-stories>
      ${stories.join("\n      ")}
      ${articles.join("\n      ")}
    </ol>
  </section>`;
}

function talksSheet(c: SiteContent, primary: boolean) {
  const H = primary ? "h1" : "h2";
  return `<section class="sheet" id="talks" aria-labelledby="talks-h" tabindex="-1">
    ${close}
    <p class="sheet-label mono">On stage</p>
    <${H} id="talks-h">${esc(c.talksTitle)}</${H}>
    <ol class="stories">
      ${c.merged.talks.map((t) => `<li><time datetime="${esc(isoDate(t.date))}">${esc(t.date)}</time><div><a href="${esc(t.href)}">${esc(t.title)} ↗</a><span>${esc(t.event)}. ${esc(t.description)}</span></div></li>`).join("\n      ")}
    </ol>
  </section>`;
}

/** The first sentence of a post, cut at a word boundary if it is still long. A full stop inside "1.5" is not an end. */
export function firstSentence(text: string, max = 120) {
  const first = text.split(/(?<=[.!?])\s+(?=["“‘'(]?[A-Z0-9])/)[0].trim();
  if (first.length <= max) return first;
  const cut = first.slice(0, max + 1);
  const at = cut.lastIndexOf(" ");
  return `${(at > 40 ? cut.slice(0, at) : first.slice(0, max)).replace(/[\s,;:.\u2013\u2014-]+$/, "")}…`;
}

/** The disclosure that always travels with the posts. */
export const X_DISCLOSURE = "These posts are drafted by Tom's agents in his voice and go out under his standing approval.";

/**
 * "Build notes on X" in About: plain server HTML from src/content/generated/x.json, no embed and no X script.
 * Each post: its date, its first sentence and "on X ↗"; then the profile link and the disclosure, always
 * together. data-x keeps the client refresh away from it, as data-log does for the log.
 */
function xBlock(c: SiteContent) {
  const x = c.x;
  if (!x || !x.posts.length) return "";
  const profile = `https://x.com/${x.handle}`;
  return `<section class="x-notes" aria-labelledby="x-notes-h" data-x>
      <h3 id="x-notes-h" class="mono">Build notes on X</h3>
      <ol>
        ${x.posts.map((p) => `<li><time class="mono" datetime="${esc(p.date)}">${esc(shortDate(p.date))}</time><span>${esc(firstSentence(p.text))} <a href="${esc(p.url)}" aria-label="${esc(`Read the post of ${shortDate(p.date)} on X`)}">on X ↗</a></span></li>`).join("\n        ")}
      </ol>
      <p class="facts mono"><a href="${esc(profile)}">@${esc(x.handle)} on X ↗</a></p>
      <p class="x-disclosure">${esc(X_DISCLOSURE)}</p>
    </section>`;
}

function aboutSheet(c: SiteContent) {
  const social = c.content.site.socialLinks;
  const linkedIn = social.find((s) => /linkedin/i.test(s.href));
  const github = social.find((s) => /github/i.test(s.href));
  const notes = xBlock(c);
  // With the block shown, its own profile link replaces the "Build notes on X" link, so the label appears once.
  const links = [{ label: "Read the CV", href: "/cv" }, linkedIn, notes ? null : xLink, github].filter(Boolean) as { label: string; href: string }[];
  return `<section class="sheet" id="about" aria-labelledby="about-h" tabindex="-1">
    ${close}
    <p class="sheet-label mono">About</p>
    <h2 id="about-h">${esc(c.about.title)}</h2>
    <p>${esc(c.about.body)}</p>
    <p>${esc(madeLine)}</p>
    ${c.liveCount > 0 ? `<p class="facts mono">${esc(liveLine(c.liveCount))} · their home is <a href="https://weevolve.app/">WeEvolve ↗</a></p>` : ""}
    ${(hasTalks(c) ? [] : c.merged.talks).map((t) => `<p class="facts mono"><b>Spoken</b> ${esc(t.event)}, ${esc(monthYear(t.date))} · <a href="${esc(t.href)}">${esc(t.title)} ↗</a></p>`).join("\n    ")}
    ${notes}
    <p>${links.map((l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`).join(" · ")}</p>
  </section>`;
}

export function storySheet(c: SiteContent, story: WritingItem, primary: boolean) {
  const H = primary ? "h1" : "h2";
  // A story tagged with a row's older slug takes that row's current name (the agents, not Marketing Engine).
  const fixedName = worlds.find((w) => w.slug === worldFor(story.projectId, worlds))?.fixed?.name;
  const projectName = fixedName ?? story.projectName;
  const label = projectName ? `Project story / ${projectName} · ${shortDate(story.date)}` : `Project story · ${shortDate(story.date)}`;
  return `<article class="sheet article" id="story-${esc(story.id)}" aria-labelledby="story-${esc(story.id)}-h" tabindex="-1" data-project="${esc(worldFor(story.projectId, worlds))}">
    ${close}
    <p class="sheet-label mono">${esc(label)}</p>
    <${H} id="story-${esc(story.id)}-h">${esc(story.title)}</${H}>
    <div class="prose">
    ${portableText(story.body)}
    ${(story.links ?? []).length ? `<p>${story.links!.map((l) => `<a href="${esc(l.href)}">${esc(l.label)} ↗</a>`).join(" · ")}</p>` : ""}
    </div>
    ${closingLine([`<a href="/writing" data-sheet="writing">← All writing</a>`])}
  </article>`;
}

/* The data the engine reads: colours and title faces per world. Content stays in the HTML. */
function stageData(c: SiteContent, page: { world: string; sheet?: string }) {
  const data = {
    world: page.world,
    sheet: page.sheet ?? "",
    tokens: Object.fromEntries([["orbit", orbitTokens], ...c.merged.rows.map((r) => [r.slug, r.tokens])]),
    store: c.store,
    wrote: c.merged.wrote?.slug ?? "",
    rows: Object.fromEntries(c.merged.rows.map((r) => [r.slug, { fact: r.fact, storeFact: r.storeFact, checked: shortDate(r.checked), note: r.note, site: r.site, story: r.story, ...(r.slug === AGENTS_WORLD ? { figures: agentsFigures(c), shipped: shippedLabel(c) } : {}) }])),
    worlds: worlds.map(({ tokens: _t, still: _s, ...w }) => w),
    games: benchmarkGames,
    sanity: { projectId: "jbch6ec7", dataset: "production" },
  };
  return `<script type="application/json" id="stage-data">${JSON.stringify(data).replaceAll("<", "\\u003c")}</script>`;
}

const boot = `<script>if('noModule' in HTMLScriptElement.prototype)document.documentElement.classList.add('js')</script>`;

export interface StagePage {
  meta: PageMeta;
  world: string;
  /** which sheet is this URL's own content */
  sheet?: "writing" | "talks" | "story" | "log" | "log-entry" | "log-standing";
  story?: WritingItem;
  entry?: LogEntry;
  title?: "home" | "projects" | "world";
}

export function renderStagePage(c: SiteContent, css: string, page: StagePage) {
  const row = c.merged.rows.find((r) => r.slug === page.world);
  const tokens = row?.tokens ?? orbitTokens;
  const own = page.sheet === "writing" ? writingSheet(c, true)
    : page.sheet === "talks" ? talksSheet(c, true)
    : page.sheet === "story" && page.story ? storySheet(c, page.story, true)
    : page.sheet === "log" ? logIndexSheet(c, true)
    : page.sheet === "log-entry" && page.entry ? logEntrySheet(c, page.entry, true)
    : page.sheet === "log-standing" ? logStandingSheet(c, true)
    : "";
  let title: string;
  if (page.title === "world" && row) title = `<section class="title" id="title">${worldTitle(row, row.slug === AGENTS_WORLD ? agentsFigures(c) : "")}</section>`;
  else if (page.title === "projects") {
    const p = c.content.collections.projects;
    title = `<section class="title" id="title"><p class="eyebrow mono">${esc(p.eyebrow)}</p><h1 class="h1">${esc(p.title)}</h1><p class="lede">${esc(p.description)}</p>${phoneFacts(c)}</section>`;
  } else title = homeTitle(c, { sub: Boolean(page.sheet) });
  // Every page carries the writing, log index and about sheets, so they open in place; stories and log entries load on demand.
  const others = [page.sheet === "writing" ? "" : writingSheet(c, false), page.sheet === "log" ? "" : logIndexSheet(c, false), page.sheet === "talks" || !hasTalks(c) ? "" : talksSheet(c, false), aboutSheet(c)].join("\n  ");
  return `${head(page.meta, css, tokens)}
<body${page.world !== "orbit" ? ` data-world="${esc(page.world)}"` : ""}>
${boot}
<a class="skip" href="${own ? "#main" : "#index"}">${own ? "Skip to the article" : "Skip to the index"}</a>
${bar(c)}
<main id="main">
  ${own}
  ${title}
  ${`<template id="home-title">${homeTitle(c).replace(/^<section[^>]*>|<\/section>$/g, "")}</template>`}
  ${index(c)}
  ${others}
  <div class="stage" style="background:${tokens.bg}"></div>
  <div class="dot" id="dot" aria-hidden="true"></div>
  <p class="vh" id="announce" aria-live="polite"></p>
</main>
${stageData(c, { world: page.world, sheet: page.sheet === "story" && page.story ? `story-${page.story.id}` : page.sheet === "log-entry" && page.entry ? `log-${page.entry.slug}` : page.sheet === "log-standing" ? `log-${STANDING_SLUG}` : page.sheet })}
<script type="module" src="/stage/stage.js"></script>
</body>
</html>
`;
}

export function storyDescription(story: WritingItem) {
  return story.description || firstParagraph(story.body);
}

/**
 * A project page that moved (an older slug in a world's `aliases`): a small static page at the old URL
 * that names the new one as canonical, is kept out of search, and sends the visitor on at once without
 * script (a meta refresh, plus a plain link for anything that ignores it). Not in the sitemap or llms.txt.
 */
export function renderMoved(row: Row) {
  const path = `/projects/${row.slug}`;
  const url = new URL(path, origin).toString();
  return `<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(row.name)} — Tom Murton</title>
<link rel="canonical" href="${url}">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0; url=${path}">
<meta name="theme-color" content="${orbitTokens.bg}">
<link rel="icon" href="/favicon.png" type="image/png">
<style>@font-face{font-family:"Bricolage Grotesque";src:url("/stage/fonts/bricolage-grotesque-latin-opsz-normal.woff2") format("woff2");font-weight:200 800;font-display:swap}html{background:${orbitTokens.bg};color:${orbitTokens.fg};font:400 1.1rem/1.5 "Bricolage Grotesque",system-ui,sans-serif}body{margin:0;padding:clamp(2rem,8vw,6rem) clamp(1rem,6vw,4rem)}a{color:${orbitTokens.fg};text-underline-offset:.2em}a:focus-visible{outline:2px solid ${orbitTokens.accent};outline-offset:3px}h1{font-weight:600;font-size:clamp(2rem,7vw,4rem);line-height:1;letter-spacing:-.04em;margin:0 0 1rem}p{max-width:34em;margin:0 0 .8rem;color:${orbitTokens.dim}}</style>
</head>
<body>
<main>
<h1><a href="${path}">${esc(row.name)}</a></h1>
<p>This page has moved to <a href="${path}">${esc(url.replace(/^https:\/\//, ""))}</a>.${row.note ? ` ${esc(row.note)}` : ""}</p>
</main>
</body>
</html>
`;
}

/* ---------- the CV: plain, fast and printable, with no stage and no script ---------- */
export function renderCv(c: SiteContent, cvCss: string) {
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
  return `${head({ path: "/cv", title: "CV", description: cv.description }, cvCss, orbitTokens)}
<body class="cv">
<header class="cv-bar">
  <a class="name" href="/">Tom Murton <span>${esc(role)}</span></a>
  <p class="status">
    ${statusFacts(c, false)}
  </p>
  <nav aria-label="Site"><a href="/projects">Projects</a> <a href="/writing">Writing</a> <a href="/log">Agent log</a>${hasTalks(c) ? ' <a href="/talks">Talks</a>' : ""} <a href="/#about">About</a></nav>
</header>
<main class="cv-main">
  <p class="eyebrow">${esc(cv.eyebrow)}</p>
  <h1>${esc(cv.title)}</h1>
  <p class="lede">${esc(cv.description)}</p>
  <p class="contact">${social.map((s) => `<a href="${esc(s.href)}">${esc(s.label)}</a><span class="print-url"> (${esc(s.href.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""))})</span>`).join(" · ")}</p>
  <ol class="roles">
    ${items.map(row).join("\n    ")}
  </ol>
</main>
</body>
</html>
`;
}
