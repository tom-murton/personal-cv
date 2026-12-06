#!/usr/bin/env node
/*
 * Writes src/content/generated/x.json: the three newest published posts of Tom's build-notes account on X,
 * for the "Build notes on X" block in About. The site build reads that file; it never runs this script and
 * never calls X.
 *
 *   node scripts/x/generate.mjs            read, then write the file
 *   node scripts/x/generate.mjs --dry-run  read and print, write nothing
 *
 * Run by hand or from a scheduled job on Tom's Mac, then commit the file.
 *
 * The posts' source is local configuration, never part of this public repository: a JSON file at
 * $X_SOURCE_FILE, or ~/.config/tommurton-site/x-source.json, shaped
 *   { "posts": "/absolute/path/to/posts.json", "handle": "TomMurtonTweets" }
 * where posts.json is the private record of the X routine ({ "posts": [...] } or a bare list). Only entries
 * with status "published" and a public_url count; the newest three by scheduled_at are kept.
 *
 * The output is public, so it holds only { generated, handle, posts: [{ date, text, url }] }: the post's
 * date, its text with trailing hashtags removed, and its public URL. Nothing else from the source (ids,
 * reasons, evidence, alternatives, reviews, paths) is ever written, and a post whose text carries an email
 * address, a file path, a repository reference, a sum of money or a phrase from the config's optional
 * private "deny" list stops the run. On any failure the script exits
 * non-zero, prints nothing from the source, and leaves the existing file alone.
 */
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { fileURLToPath } from "node:url";

const CONFIG = process.env.X_SOURCE_FILE || join(homedir(), ".config/tommurton-site/x-source.json");
const KEEP = 3;
const out = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/generated/x.json");
const dryRun = process.argv.includes("--dry-run");
/* A plain or quoted local part ("tom"@example.com), then a dotted domain. */
const EMAIL = /(?:[A-Za-z0-9._%+-]+|"[^"\r\n]+")@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
/* Percent-decoding that never throws: each %XX becomes its character, repeated up to 3 times for double encoding. */
function decodePercent(text) {
  let t = text;
  for (let i = 0; i < 3 && /%[0-9A-Fa-f]{2}/.test(t); i++) t = t.replace(/%([0-9A-Fa-f]{2})/g, (_m, h) => String.fromCharCode(parseInt(h, 16)));
  return t;
}

class Refusal extends Error {}

/** The handle as X spells it in a URL: letters, digits and underscores, at most 15. */
const HANDLE = /^[A-Za-z0-9_]{1,15}$/;

/** The text as posted, without the run of hashtags at its end (and the space before them). */
export function stripTrailingHashtags(text) {
  return text.replace(/(?:(?:^|\s+)#[\p{L}\p{N}_]+)+\s*$/u, "").trim();
}

/* What a public post may never carry onto the site: a file path, a repository reference or a sum of money.
   The config may add a private "deny" list (case-insensitive phrases, e.g. private repository names). */
const PATH = /(?:^|[\s("'`])(?:~[A-Za-z_][\w.-]*\/|~\/|\/(?:Users|Volumes|home|private|tmp|var|opt|etc|srv|usr|Library|Applications)\/|[A-Za-z]:[\\/])/;
const REPO = /github\.com\/|\b[\w.-]+\/[\w.-]+\.git\b/i;
const MONEY = /[£$€¥]\s?\d|\b(?:GBP|USD|EUR)\s?\d|\b\d[\d,.]*\s?(?:GBP|USD|EUR|quid|pounds?|dollars?|euros?|pence)\b/i;
/* A bare "40p" is pence, unless it is a video resolution or a time ("4 p.m.", "4p.m.", "4 p. m."). A resolution
   number is still money straight after a paying word ("Paid 720p for it"). */
const RESOLUTIONS = new Set([144, 240, 360, 480, 540, 576, 720, 1080, 1440, 2160, 2880, 4320]);
const PENCE = /\b(\d[\d,.]*)\s?p\b(?!\.?\s?m\b)/gi;
const PAYING = /\b(?:paid|pay|pays|cost|costs|spent|spend|charged|priced)(?:\s+(?:me|us|about|around|only|just))*\s*$/i;
function hasPence(text) {
  for (const m of text.matchAll(PENCE)) {
    const n = Number.parseFloat(m[1].replace(/,/g, ""));
    if (!RESOLUTIONS.has(n) || PAYING.test(text.slice(0, m.index))) return true;
  }
  return false;
}
export function unsafe(text, deny = []) {
  if (EMAIL.test(text) || EMAIL.test(decodePercent(text))) return "an email address";
  if (PATH.test(text)) return "a file path";
  if (REPO.test(text)) return "a repository reference";
  if (MONEY.test(text) || hasPence(text)) return "a sum of money";
  if (deny.some((d) => text.toLowerCase().includes(d.toLowerCase()))) return "a phrase on the private deny list";
  return "";
}

function loadConfig() {
  let raw;
  try { raw = JSON.parse(readFileSync(CONFIG, "utf8")); } catch { throw new Refusal("the source config is missing or unreadable (set X_SOURCE_FILE, or create the default file described at the top of this script)"); }
  if (!raw || typeof raw.posts !== "string" || !isAbsolute(raw.posts)) throw new Refusal("the source config needs \"posts\", an absolute path");
  if (typeof raw.handle !== "string" || !HANDLE.test(raw.handle)) throw new Refusal("the source config needs a valid \"handle\"");
  const deny = raw.deny === undefined ? [] : raw.deny;
  if (!Array.isArray(deny) || !deny.every((d) => typeof d === "string" && d.trim())) throw new Refusal("the source config's \"deny\" must be a list of phrases");
  return { posts: raw.posts, handle: raw.handle, deny };
}

export function select(source, handle, now = new Date(), deny = []) {
  const list = Array.isArray(source) ? source : source?.posts;
  if (!Array.isArray(list)) throw new Refusal("the posts file holds no list of posts");
  const status = new RegExp(`^https://(?:www\\.)?(?:x|twitter)\\.com/${handle}/status/(\\d{5,25})$`, "i");
  const posts = [];
  for (const p of list) {
    if (!p || p.status !== "published" || typeof p.public_url !== "string" || !p.public_url) continue;
    const m = status.exec(p.public_url.trim());
    if (!m) throw new Refusal("a published post's public_url is not a status URL on the configured account");
    const when = Date.parse(p.scheduled_at);
    if (typeof p.scheduled_at !== "string" || Number.isNaN(when)) throw new Refusal("a published post has no readable scheduled_at");
    if (when > now.getTime() + 3600000) throw new Refusal("a post marked published is scheduled in the future");
    posts.push({ when, p, id: m[1] });
  }
  // Only what will be exported is checked, so an old post can never block newer clean ones.
  posts.sort((a, b) => b.when - a.when);
  return posts.slice(0, KEEP).map(({ when, p, id }) => {
    if (typeof p.text !== "string" || !p.text.trim()) throw new Refusal("a published post has no text");
    const text = stripTrailingHashtags(p.text.replace(/\s+/g, " ").trim());
    if (!text) throw new Refusal("a published post is only hashtags");
    const why = unsafe(text, deny);
    if (why) throw new Refusal(`a published post's text holds ${why}`);
    // The date as London reads it, so a late-evening post keeps its own day.
    const date = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(when));
    return { date, text, url: `https://x.com/${handle}/status/${id}` };
  });
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  try {
    const config = loadConfig();
    let source;
    try { source = JSON.parse(readFileSync(config.posts, "utf8")); } catch { throw new Refusal("the posts file is missing or unreadable"); }
    const posts = select(source, config.handle, new Date(), config.deny);
    if (posts.length === 0) throw new Refusal("no published post with a public URL");
    const data = { generated: new Date().toISOString(), handle: config.handle, posts };
    const json = `${JSON.stringify(data, null, 2)}\n`;
    if (dryRun) process.stdout.write(json);
    else {
      // Write beside the file, then rename over it, so a failed write never leaves a truncated x.json.
      const tmp = `${out}.${process.pid}.tmp`;
      try { writeFileSync(tmp, json); renameSync(tmp, out); } catch (e) { rmSync(tmp, { force: true }); throw new Refusal("the output file could not be written"); }
      console.log(`x.json: ${posts.length} posts, newest ${posts[0].date}.`);
    }
  } catch (error) {
    // Only our own refusal messages are printed: a parse error could quote the private source.
    console.error(`x.json was not written: ${error instanceof Refusal ? error.message : "unexpected error"}`);
    process.exit(1);
  }
}
