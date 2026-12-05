/*
 * A small Markdown subset for the Agent log (src/content/log/). No dependency: the subset is fixed and
 * every input outside it fails loudly, because entries are committed by an unattended job and a silent
 * mis-render would publish.
 *
 * Supported: paragraphs; ## and ### headings; *em* and _em_; **strong**; `code`; [text](url) links
 * (https, http or a site path); - / * / + and 1. lists (one level); > blockquotes; pipe tables with a
 * header separator row; footnotes ([^id] in the text, "[^id]: note" definitions, continuation lines
 * indented by two spaces). Raw HTML is escaped, never passed through.
 *
 * Footnotes become margin notes: the notes cited in a block are rendered in an <aside class="notes">
 * immediately AFTER that block, inside a .with-notes wrapper, so reading and focus order meet the context
 * before its source. At wide widths the wrapper is a two-column grid with the aside in the right margin,
 * top-aligned with its block; a tall note lengthens its own row, so notes never overlap. At narrow widths
 * the aside simply follows its block.
 */

export class MarkdownError extends Error {}

export interface Rendered {
  /** The body as HTML. */
  html: string;
  /** The first paragraph's inline HTML with footnote references removed ("" when there is none). */
  firstParagraph: string;
  /** The first paragraph as plain text. */
  firstText: string;
  /** How many footnotes the body cites. */
  notes: number;
}

export interface MarkdownOptions {
  /** Prefix for footnote ids, so two documents loaded into the same page never share an id. */
  idPrefix?: string;
  /** Used in error messages. */
  source?: string;
}

const esc = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

const HEADING = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
const BULLET = /^([-*+])\s+(.*)$/;
const ORDERED = /^(\d{1,3})[.)]\s+(.*)$/;
const QUOTE = /^>\s?(.*)$/;
const TABLE_SEP = /^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/;
const FENCE = /^(```|~~~)/;
const DEF = /^\[\^([^\]\s]+)\]:\s*(.*)$/;

interface Ctx {
  prefix: string;
  source: string;
  defs: Map<string, string>;
  /** footnote id -> number, in order of first citation */
  order: Map<string, number>;
  used: Set<string>;
  /** the numbers cited by the run of text being rendered, in order */
  cites?: number[];
  /** numbers whose reference already carries its id (ids must be unique in the page) */
  refIds: Set<number>;
}

function fail(ctx: Ctx, message: string): never {
  throw new MarkdownError(`${ctx.source}: ${message}`);
}

/* ---------- inline ---------- */

const PUNCT = /[!-/:-@[-`{-~]/;

function safeHref(ctx: Ctx, url: string) {
  if (/^https?:\/\/[^\s]+$/i.test(url) || /^\/(?!\/)[^\s]*$/.test(url) || /^#[A-Za-z0-9-]+$/.test(url)) return url;
  return fail(ctx, `link "${url}" is not allowed: use https://, http:// or a site path starting with /`);
}

/** Finds the closing delimiter for emphasis that opened at `from` (exclusive), or -1. */
function closing(text: string, from: number, delim: string) {
  for (let i = from; i < text.length; i += 1) {
    const c = text[i];
    if (c === "\\") { i += 1; continue; }
    if (c === "`") { const end = text.indexOf("`", i + 1); if (end > 0) { i = end; continue; } }
    if (text.startsWith(delim, i) && i > from && !/\s/.test(text[i - 1])) {
      let run = 0;
      while (text[i + run] === delim[0]) run += 1;
      if (delim.length === 1 && run === 2) { i += 1; continue; }   // a ** run closes strong, not em
      if (run > delim.length) return i + run - delim.length;      // "***": the outer delimiter is the last one
      if (delim[0] === "_" && /[A-Za-z0-9]/.test(text[i + delim.length] ?? "")) continue;   // snake_case
      return i;
    }
  }
  return -1;
}

function inline(ctx: Ctx, text: string, refs: boolean): string {
  let out = "";
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === "\\" && PUNCT.test(text[i + 1] ?? "")) { out += esc(text[i + 1]); i += 2; continue; }
    if (c === "\n") { out += " "; i += 1; continue; }
    if (c === "`") {
      const end = text.indexOf("`", i + 1);
      if (end > i) { out += `<code>${esc(text.slice(i + 1, end))}</code>`; i = end + 1; continue; }
    }
    if (c === "[" && text[i + 1] === "^") {
      const end = text.indexOf("]", i);
      const id = end > 0 ? text.slice(i + 2, end) : "";
      if (id && !/\s/.test(id)) {
        if (!ctx.defs.has(id)) fail(ctx, `footnote [^${id}] has no definition`);
        if (!ctx.order.has(id)) ctx.order.set(id, ctx.order.size + 1);
        ctx.used.add(id);
        const n = ctx.order.get(id)!;
        if (ctx.cites && !ctx.cites.includes(n)) ctx.cites.push(n);
        if (refs) {
          const idAttr = ctx.refIds.has(n) ? "" : ` id="fnref-${ctx.prefix}${n}"`;
          ctx.refIds.add(n);
          out += `<sup class="fn-ref"><a href="#fn-${ctx.prefix}${n}"${idAttr} aria-label="Note ${n}">${n}</a></sup>`;
        }
        i = end + 1;
        continue;
      }
    }
    if (c === "[") {
      // [text](url): find the matching ] (nesting allowed), then a (url) straight after it.
      let depth = 0, j = i;
      for (; j < text.length; j += 1) {
        if (text[j] === "\\") { j += 1; continue; }
        if (text[j] === "[") depth += 1;
        else if (text[j] === "]" && --depth === 0) break;
      }
      if (j < text.length && text[j + 1] === "(") {
        // The destination ends at the ")" that balances the opening "(", so https://x.org/a_(b) survives.
        let close = -1, parens = 1;
        for (let k = j + 2; k < text.length; k += 1) {
          if (text[k] === "\\") { k += 1; continue; }
          if (text[k] === "(") parens += 1;
          else if (text[k] === ")" && --parens === 0) { close = k; break; }
        }
        const url = close > 0 ? text.slice(j + 2, close).trim() : "";
        if (url && !/\s/.test(url)) {
          const href = safeHref(ctx, url);
          const external = /^https?:/i.test(href);
          out += `<a href="${esc(href)}"${external ? ' rel="noreferrer"' : ""}>${inline(ctx, text.slice(i + 1, j), refs)}${external ? " ↗" : ""}</a>`;
          i = close + 1;
          continue;
        }
      }
    }
    if ((c === "*" || c === "_") && !/\s/.test(text[i + 1] ?? " ")) {
      const strong = text[i + 1] === c;
      const delim = strong ? c + c : c;
      const opensWord = c === "_" ? !/[A-Za-z0-9]/.test(text[i - 1] ?? "") : true;
      if (opensWord && !/\s/.test(text[i + delim.length] ?? " ")) {
        const end = closing(text, i + delim.length, delim);
        if (end > 0) {
          const tag = strong ? "strong" : "em";
          out += `<${tag}>${inline(ctx, text.slice(i + delim.length, end), refs)}</${tag}>`;
          i = end + delim.length;
          continue;
        }
      }
    }
    out += esc(c);
    i += 1;
  }
  return out;
}

/* ---------- blocks ---------- */

interface Block { html: string; cites: number[]; text?: string; inlineHtml?: string }

function cells(row: string) {
  let s = row.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const out: string[] = [];
  let cur = "";
  for (let i = 0; i < s.length; i += 1) {
    if (s[i] === "\\" && s[i + 1] === "|") { cur += "|"; i += 1; continue; }
    if (s[i] === "|") { out.push(cur.trim()); cur = ""; continue; }
    cur += s[i];
  }
  out.push(cur.trim());
  return out;
}

const isBlank = (line: string) => line.trim() === "";
const startsBlock = (line: string, next: string | undefined) =>
  HEADING.test(line) || QUOTE.test(line) || BULLET.test(line) || ORDERED.test(line) || FENCE.test(line) || (line.includes("|") && next !== undefined && TABLE_SEP.test(next));

/** Renders one run of inline text and reports the footnotes it cited, in order. */
function cite(ctx: Ctx, text: string) {
  ctx.cites = [];
  const html = inline(ctx, text, true);
  const cites = ctx.cites;
  ctx.cites = undefined;
  return { html, cites };
}

function blocks(ctx: Ctx, lines: string[], startLine: number): Block[] {
  const out: Block[] = [];
  let i = 0;
  const where = (k: number) => `line ${startLine + k + 1}`;
  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) { i += 1; continue; }

    if (FENCE.test(line)) fail(ctx, `${where(i)}: fenced code blocks are not supported`);
    if (/^( {4}|\t)/.test(line)) fail(ctx, `${where(i)}: indented code blocks are not supported (remove the indentation)`);
    if (/^<[A-Za-z!/]/.test(line)) fail(ctx, `${where(i)}: raw HTML is not supported`);

    const h = HEADING.exec(line);
    if (h) {
      if (h[1].length !== 2 && h[1].length !== 3) fail(ctx, `${where(i)}: only ## and ### headings are allowed (the title comes from the frontmatter)`);
      // ## and ### sit under the page title, as the stories' headings do: h3 and h4.
      const tag = h[1].length === 2 ? "h3" : "h4";
      const { html, cites } = cite(ctx, h[2]);
      out.push({ html: `<${tag}>${html}</${tag}>`, cites });
      i += 1;
      continue;
    }

    if (QUOTE.test(line)) {
      const inner: string[] = [];
      while (i < lines.length && QUOTE.test(lines[i])) { inner.push(QUOTE.exec(lines[i])![1]); i += 1; }
      const sub = blocks(ctx, inner, startLine + i - inner.length);
      out.push({ html: `<blockquote>${sub.map((b) => b.html).join("")}</blockquote>`, cites: sub.flatMap((b) => b.cites) });
      continue;
    }

    const bullet = BULLET.exec(line), ordered = ORDERED.exec(line);
    if (bullet || ordered) {
      const isOrdered = Boolean(ordered);
      const re = isOrdered ? ORDERED : BULLET;
      const items: string[] = [];
      const start = ordered ? Number(ordered[1]) : 1;
      while (i < lines.length) {
        const m = re.exec(lines[i]);
        if (m) { items.push(m[2]); i += 1; continue; }
        if (!isBlank(lines[i]) && /^\s{2,}\S/.test(lines[i]) && items.length) {
          const t = lines[i].trim();
          if (BULLET.test(t) || ORDERED.test(t)) fail(ctx, `${where(i)}: nested lists are not supported`);
          items[items.length - 1] += `\n${t}`;
          i += 1;
          continue;
        }
        if (isBlank(lines[i]) && i + 1 < lines.length && re.test(lines[i + 1])) { i += 1; continue; }
        if (!isBlank(lines[i]) && !startsBlock(lines[i], lines[i + 1])) { items[items.length - 1] += `\n${lines[i].trim()}`; i += 1; continue; }
        break;
      }
      const rendered = items.map((t) => cite(ctx, t));
      const tag = isOrdered ? "ol" : "ul";
      out.push({ html: `<${tag}${isOrdered ? ` class="prose-list"${start !== 1 ? ` start="${start}"` : ""}` : ""}>${rendered.map((r) => `<li>${r.html}</li>`).join("")}</${tag}>`, cites: rendered.flatMap((r) => r.cites) });
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && TABLE_SEP.test(lines[i + 1])) {
      const head = cells(line);
      const align = cells(lines[i + 1]).map((s) => (s.startsWith(":") && s.endsWith(":") ? "center" : s.endsWith(":") ? "right" : ""));
      if (align.length !== head.length) fail(ctx, `${where(i + 1)}: the table's separator row has ${align.length} columns, its header ${head.length}`);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && !isBlank(lines[i]) && lines[i].includes("|")) {
        const r = cells(lines[i]);
        if (r.length > head.length) fail(ctx, `${where(i)}: a table row has ${r.length} cells but the header has ${head.length}`);
        while (r.length < head.length) r.push("");
        rows.push(r);
        i += 1;
      }
      const cites: number[] = [];
      const cell = (tag: string, text: string, k: number) => {
        const r = cite(ctx, text);
        cites.push(...r.cites);
        return `<${tag}${align[k] ? ` style="text-align:${align[k]}"` : ""}${tag === "th" ? ' scope="col"' : ""}>${r.html}</${tag}>`;
      };
      const thead = `<thead><tr>${head.map((t, k) => cell("th", t, k)).join("")}</tr></thead>`;
      const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((t, k) => cell("td", t, k)).join("")}</tr>`).join("")}</tbody>`;
      out.push({ html: `<div class="table-wrap" tabindex="0" role="region" aria-label="Table"><table>${thead}${tbody}</table></div>`, cites });
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && !isBlank(lines[i]) && (para.length === 0 || !startsBlock(lines[i], lines[i + 1]))) { para.push(lines[i].trim()); i += 1; }
    const text = para.join("\n");
    const { html, cites } = cite(ctx, text);
    out.push({ html: `<p>${html}</p>`, cites, text, inlineHtml: html });
  }
  return out;
}

/** The text a reader sees: tags stripped (so "a@<b>b.com</b>" reads as an address), entities decoded. */
export function visibleText(html: string) {
  return html.replace(/<[^>]*>/g, "").replace(/&(#x[0-9a-f]+|#\d+|lt|gt|quot|amp);/gi, (m, e: string) => {
    if (e[0] === "#") { const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m; }
    return { lt: "<", gt: ">", quot: '"', amp: "&" }[e.toLowerCase() as "lt"];
  });
}

/** Strips tags and decodes the entities esc() writes, for plain-text uses (meta descriptions). */
export function plainText(html: string) {
  return html.replace(/<sup class="fn-ref">.*?<\/sup>/g, "").replace(/<[^>]+>/g, "").replace(/ ↗/g, "")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&amp;", "&").replace(/\s+/g, " ").trim();
}

export function renderMarkdown(src: string, opts: MarkdownOptions = {}): Rendered {
  const ctx: Ctx = { prefix: opts.idPrefix ? `${opts.idPrefix}-` : "", source: opts.source ?? "markdown", defs: new Map(), order: new Map(), used: new Set(), refIds: new Set() };
  const lines = src.replace(/\r\n?/g, "\n").split("\n");

  // Footnote definitions come out first, wherever they sit; continuation lines are indented.
  const body: string[] = [];
  for (let i = 0; i < lines.length; i += 1) {
    const m = DEF.exec(lines[i]);
    if (!m) { body.push(lines[i]); continue; }
    if (ctx.defs.has(m[1])) fail(ctx, `line ${i + 1}: footnote [^${m[1]}] is defined twice`);
    let text = m[2];
    while (i + 1 < lines.length && /^\s{2,}\S/.test(lines[i + 1])) { text += ` ${lines[i + 1].trim()}`; i += 1; }
    if (!text.trim()) fail(ctx, `line ${i + 1}: footnote [^${m[1]}] is empty`);
    ctx.defs.set(m[1], text.trim());
    body.push("");
  }

  const out = blocks(ctx, body, 0);
  for (const id of ctx.defs.keys()) if (!ctx.used.has(id)) fail(ctx, `footnote [^${id}] is defined but never cited`);

  // Notes are rendered once all numbers are known; a note's own text may not cite another note.
  const noteHtml = new Map<number, string>();
  for (const [id, n] of ctx.order) {
    const text = ctx.defs.get(id)!;
    if (/\[\^[^\]\s]+\]/.test(text)) fail(ctx, `footnote [^${id}] cites another footnote`);
    noteHtml.set(n, inline(ctx, text, false));
  }

  // A note sits beside the first block that cites it; a later citation links back to it.
  const shown = new Set<number>();
  const html = out.map((b) => {
    const fresh = [...new Set(b.cites)].filter((n) => !shown.has(n));
    fresh.forEach((n) => shown.add(n));
    if (!fresh.length) return b.html;
    const notes = fresh.map((n) => `<p class="note" id="fn-${ctx.prefix}${n}" tabindex="-1"><span class="note-n">${n}</span> ${noteHtml.get(n)}</p>`).join("");
    return `<div class="with-notes">${b.html}<aside class="notes" aria-label="Notes">${notes}</aside></div>`;
  }).join("\n");

  const first = out.find((b) => b.inlineHtml !== undefined);
  const firstParagraph = first ? inline({ ...ctx, used: new Set(), order: new Map(ctx.order), cites: undefined, refIds: new Set() }, first.text!, false) : "";
  return { html, firstParagraph, firstText: plainText(firstParagraph), notes: ctx.order.size };
}
