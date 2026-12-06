/*
 * The Agent log: Markdown entries in src/content/log/, written and published automatically by AI agents
 * (CONTENT_GUIDE.md, "Agent log"). Read at build time only; nothing here touches Sanity.
 *
 * Every entry is validated before anything renders. A missing or unknown field, a bad date, an unknown
 * format, a duplicate id or slug, an email address, or Markdown outside the supported subset throws, so
 * the build fails loudly instead of publishing a malformed entry.
 */
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { MarkdownError, renderMarkdown, visibleText, type Rendered } from "./markdown";

export const LOG_DIR = "src/content/log";
export const STANDING_FILE = "_how-this-log-is-made.md";
export const STANDING_SLUG = "how-this-log-is-made";

export const FORMATS = { week: "Week", month: "Month", decision: "Decision", "what-broke": "What broke" } as const;
export type LogFormat = keyof typeof FORMATS;

export interface Correction { date: string; text: string }
export interface LogEntry {
  file: string;
  id: string;
  slug: string;
  format: LogFormat;
  title: string;
  summary: string;
  published: string;
  sourcesChecked: string;
  author: string;
  reviewer: string;
  status: "published" | "withdrawn";
  withdrawn?: string;
  withdrawnReason?: string;
  corrections: Correction[];
  /** null for a withdrawn entry: its text is never rendered. */
  body: Rendered | null;
}
export interface LogStanding { file: string; title: string; summary: string; updated: string; author: string; reviewer: string; body: Rendered }
export interface Log { entries: LogEntry[]; standing: LogStanding | null }

export class LogError extends Error {}

/** A plain or quoted local part ("tom"@example.com), then a dotted domain. */
const EMAIL = /(?:[A-Za-z0-9._%+-]+|"[^"\r\n]+")@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
/** Percent-decoding that never throws: each %XX becomes its character, repeated for double encoding. */
function decodePercent(text: string) {
  let t = text;
  for (let i = 0; i < 3 && /%[0-9A-Fa-f]{2}/.test(t); i++) t = t.replace(/%([0-9A-Fa-f]{2})/g, (_m, h: string) => String.fromCharCode(parseInt(h, 16)));
  return t;
}
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** A real calendar day as YYYY-MM-DD. */
export function isDay(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}
/** "2026-12-05" -> "5 December 2026". */
export function longDate(day: string) {
  const [y, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}

type Raw = Record<string, string | Correction[]>;
/** Free text keeps a "#"; elsewhere " # ..." is a comment, as in the frontmatter template. */
const FREE_TEXT = new Set(["title", "summary", "withdrawn_reason", "author", "reviewer"]);

function unquote(v: string) {
  const m = /^"((?:[^"\\]|\\.)*)"$/.exec(v) ?? /^'((?:[^']|'')*)'$/.exec(v);
  if (!m) return null;
  return v.startsWith('"') ? m[1].replace(/\\(.)/g, "$1") : m[1].replaceAll("''", "'");
}

export function parseFrontmatter(file: string, source: string): { data: Raw; body: string; bodyLine: number } {
  const text = source.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const lines = text.split("\n");
  if (lines[0] !== "---") throw new LogError(`${file}: must start with a --- frontmatter block`);
  const end = lines.indexOf("---", 1);
  if (end < 0) throw new LogError(`${file}: the frontmatter block is not closed with ---`);
  const data: Raw = Object.create(null);
  for (let i = 1; i < end; i += 1) {
    const line = lines[i];
    if (!line.trim() || /^\s*#/.test(line)) continue;
    const m = /^([a-z_]+):(?:\s+(.*))?$/.exec(line);
    if (!m) throw new LogError(`${file}: frontmatter line ${i + 1} is not "key: value": ${line}`);
    const key = m[1];
    if (Object.hasOwn(data, key)) throw new LogError(`${file}: "${key}" appears twice in the frontmatter`);
    let value = (m[2] ?? "").trim();
    const quoted = unquote(value);
    if (quoted !== null) value = quoted;
    else if (!FREE_TEXT.has(key)) value = value.replace(/\s+#.*$/, "").trim();
    if (key === "corrections" && value === "") {
      const list: Correction[] = [];
      while (i + 1 < end && /^\s+-\s/.test(lines[i + 1])) {
        i += 1;
        const c = /^\s+-\s+(\d{4}-\d{2}-\d{2}):\s+(.+)$/.exec(lines[i]);
        if (!c || !isDay(c[1])) throw new LogError(`${file}: correction on line ${i + 1} must read "  - YYYY-MM-DD: what changed"`);
        list.push({ date: c[1], text: unquote(c[2].trim()) ?? c[2].trim() });
      }
      data[key] = list;
      continue;
    }
    data[key] = value;
  }
  return { data, body: lines.slice(end + 1).join("\n"), bodyLine: end + 2 };
}

const ENTRY_KEYS = ["id", "slug", "format", "title", "summary", "published", "sources_checked", "author", "reviewer", "status", "withdrawn", "withdrawn_reason", "corrections"];
const STANDING_KEYS = ["title", "summary", "updated", "author", "reviewer"];

function str(file: string, data: Raw, key: string) {
  const v = data[key];
  if (typeof v !== "string" || !v.trim()) throw new LogError(`${file}: "${key}" is missing or empty`);
  return v.trim();
}
function day(file: string, data: Raw, key: string) {
  const v = str(file, data, key);
  if (!isDay(v)) throw new LogError(`${file}: "${key}" must be a real date as YYYY-MM-DD, not "${v}"`);
  return v;
}
function noEmail(file: string, text: string) {
  // The text as written, and with percent-encoding undone (an address in a link target or mailto: URL).
  const m = EMAIL.exec(text) ?? EMAIL.exec(decodePercent(text));
  if (m) throw new LogError(`${file}: contains an email address (${m[0]}); the log never publishes one`);
}
/** Every decoded frontmatter value (quotes and escapes resolved), checked as the reader would see it. */
function noEmailInData(file: string, data: Raw) {
  for (const v of Object.values(data)) {
    // Frontmatter is plain text: check the value as written, with backslashes dropped, and tag-stripped too.
    const check = (t: string) => { noEmail(file, t.replace(/\\/g, "")); noEmail(file, visibleText(t)); };
    if (typeof v === "string") check(v);
    else for (const c of v) check(c.text);
  }
}
function unknownKeys(file: string, data: Raw, allowed: string[]) {
  for (const k of Object.keys(data)) if (!allowed.includes(k)) throw new LogError(`${file}: unknown frontmatter field "${k}" (allowed: ${allowed.join(", ")})`);
}
function markdown(file: string, body: string, idPrefix: string) {
  try {
    const rendered = renderMarkdown(body, { idPrefix, source: file });
    noEmail(file, visibleText(rendered.html));   // markup inside an address ("a@**b.com**") does not hide it
    return rendered;
  } catch (e) {
    if (e instanceof MarkdownError) throw new LogError(e.message);
    throw e;
  }
}

/** One entry from its file name and text. Throws LogError on anything malformed. */
export function parseEntry(file: string, source: string): LogEntry {
  noEmail(file, source);
  const { data, body } = parseFrontmatter(file, source);
  noEmailInData(file, data);
  unknownKeys(file, data, ENTRY_KEYS);
  const id = str(file, data, "id");
  if (!/^L\d{3,}$/.test(id)) throw new LogError(`${file}: id "${id}" must be L followed by three or more digits (L001)`);
  if (!file.startsWith(`${id}-`) || !file.endsWith(".md")) throw new LogError(`${file}: the file name must start with its id ("${id}-…md")`);
  const slug = str(file, data, "slug");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new LogError(`${file}: slug "${slug}" must be lower-case words joined by hyphens`);
  if (slug === STANDING_SLUG) throw new LogError(`${file}: slug "${slug}" is reserved for the standing page`);
  const format = str(file, data, "format");
  if (!Object.hasOwn(FORMATS, format)) throw new LogError(`${file}: unknown format "${format}" (use ${Object.keys(FORMATS).join(", ")})`);
  const status = str(file, data, "status");
  if (status !== "published" && status !== "withdrawn") throw new LogError(`${file}: status must be "published" or "withdrawn", not "${status}"`);
  const published = day(file, data, "published");
  const sourcesChecked = day(file, data, "sources_checked");
  const corrections = (data.corrections ?? []) as Correction[];
  if (typeof data.corrections === "string") throw new LogError(`${file}: "corrections" must be a list of "  - YYYY-MM-DD: what changed" lines`);
  for (const c of corrections) if (c.date < published) throw new LogError(`${file}: correction dated ${c.date} is before the entry was published (${published})`);

  const entry: LogEntry = {
    file, id, slug, format: format as LogFormat,
    title: str(file, data, "title"), summary: str(file, data, "summary"),
    published, sourcesChecked,
    author: str(file, data, "author"), reviewer: str(file, data, "reviewer"),
    status, corrections, body: null,
  };
  if (status === "withdrawn") {
    entry.withdrawn = day(file, data, "withdrawn");
    entry.withdrawnReason = str(file, data, "withdrawn_reason");
    if (entry.withdrawn < published) throw new LogError(`${file}: withdrawn (${entry.withdrawn}) is before published (${published})`);
  } else {
    if ("withdrawn" in data || "withdrawn_reason" in data) throw new LogError(`${file}: "withdrawn" and "withdrawn_reason" belong only to an entry whose status is withdrawn`);
    if (!body.trim()) throw new LogError(`${file}: a published entry needs a body`);
    entry.body = markdown(file, body, id.toLowerCase());
  }
  return entry;
}

export function parseStanding(file: string, source: string): LogStanding {
  noEmail(file, source);
  const { data, body } = parseFrontmatter(file, source);
  noEmailInData(file, data);
  unknownKeys(file, data, STANDING_KEYS);
  if (!body.trim()) throw new LogError(`${file}: the standing page needs a body`);
  return { file, title: str(file, data, "title"), summary: str(file, data, "summary"), updated: day(file, data, "updated"), author: str(file, data, "author"), reviewer: str(file, data, "reviewer"), body: markdown(file, body, "how") };
}

/** Newest first: by published date, then by id. */
export function sortEntries(entries: LogEntry[]) {
  return [...entries].sort((a, b) => b.published.localeCompare(a.published) || Number(b.id.slice(1)) - Number(a.id.slice(1)));
}

export function checkUnique(entries: LogEntry[]) {
  const ids = new Map<string, string>(), slugs = new Map<string, string>();
  for (const e of entries) {
    if (ids.has(e.id)) throw new LogError(`${e.file}: id ${e.id} is already used by ${ids.get(e.id)}`);
    if (slugs.has(e.slug)) throw new LogError(`${e.file}: slug "${e.slug}" is already used by ${slugs.get(e.slug)}`);
    ids.set(e.id, e.file); slugs.set(e.slug, e.file);
  }
}

/** The newest entry that is still published, for home's "Agent log" line. */
export function newestPublished(log: Log) { return log.entries.find((e) => e.status === "published") ?? null; }

/** The date a log page last changed: publication, a correction or a withdrawal, whichever is latest. */
export function lastChanged(e: LogEntry) {
  return [e.published, e.withdrawn ?? "", ...e.corrections.map((c) => c.date)].sort().pop()!;
}

export async function loadLog(root = process.cwd()): Promise<Log> {
  const dir = join(root, LOG_DIR);
  const names = await readdir(dir).catch(() => [] as string[]);
  const entries: LogEntry[] = [];
  let standing: LogStanding | null = null;
  for (const name of names.sort()) {
    if (!name.endsWith(".md")) continue;
    const source = await readFile(join(dir, name), "utf8");
    if (name === STANDING_FILE) standing = parseStanding(name, source);
    else if (name.startsWith("_")) throw new LogError(`${name}: only ${STANDING_FILE} may start with "_"`);
    else entries.push(parseEntry(name, source));
  }
  checkUnique(entries);
  if (entries.length && !standing) throw new LogError(`${LOG_DIR}/${STANDING_FILE} is missing: every entry's colophon links to it`);
  return { entries: sortEntries(entries), standing };
}
