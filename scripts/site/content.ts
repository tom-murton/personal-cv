/*
 * Content for the static render: published Sanity content fetched at build time, falling back to the
 * checked-in copy under src/content/ when Sanity cannot be reached or returns a half-configured set.
 */
import { createClient } from "@sanity/client";
import { localPortfolioContent } from "../../src/content/localPortfolioContent";
import type { PortfolioContent } from "../../src/content/types";
import { mapPortfolioContent, type RawPortfolioContent } from "../../src/sanity/mapPortfolioContent";
import { portfolioContentQuery } from "../../src/sanity/query";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { benchmarkGames, worlds } from "../../src/content/worlds";
import { merge, shortDate } from "../../src/stage/merge.js";
import { fetchAppStore, type StoreFact } from "./fetch-app-store";
import { loadLog, type Log } from "./log";

export const sanityProjectId = process.env.SANITY_PROJECT_ID ?? process.env.VITE_SANITY_PROJECT_ID ?? "jbch6ec7";
export const sanityDataset = process.env.SANITY_DATASET ?? process.env.VITE_SANITY_DATASET ?? "production";

async function fetchSanity(): Promise<PortfolioContent | null> {
  if (process.env.VITE_SANITY_ENABLED === "false" || process.env.SITE_OFFLINE === "1") return null;
  try {
    const client = createClient({ projectId: sanityProjectId, dataset: sanityDataset, apiVersion: "2026-07-01", useCdn: false, perspective: "published", timeout: 15000 });
    const raw = await client.fetch<RawPortfolioContent>(portfolioContentQuery);
    return mapPortfolioContent(raw, localPortfolioContent);
  } catch (error) {
    console.warn(`Sanity fetch failed, using the checked-in content: ${(error as Error).message}`);
    return null;
  }
}

/** The committed count of merged changes, written by scripts/agents/generate.mjs (never by the build). */
export interface AgentsFact { from: string; to: string; merged: number; repositories: number }

const DAY = 86400000;
const isDay = (v: unknown): v is string => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));
const isCount = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;

/**
 * The agents line's figures, or null: the build drops the line when the file is missing, cannot be
 * parsed, has the wrong shape, or its window ended more than 14 days before this build.
 */
export async function loadAgents(now = Date.now()): Promise<AgentsFact | null> {
  try {
    const raw = JSON.parse(await readFile(join(process.cwd(), "src/content/generated/agents.json"), "utf8")) as Record<string, unknown>;
    const { from, to, merged, repositories } = raw;
    if (!isDay(from) || !isDay(to) || !isCount(merged) || !isCount(repositories) || from > to) return null;
    const days = (Date.parse(new Date(now).toISOString().slice(0, 10)) - Date.parse(to)) / DAY;
    if (days > 14 || days < -1) return null;
    return { from, to, merged, repositories };
  } catch {
    return null;
  }
}

/** The newest posts of Tom's build-notes account, written by scripts/x/generate.mjs (never by the build). */
export interface XPost { date: string; text: string; url: string }
export interface XNotes { handle: string; posts: XPost[] }

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const sameKeys = (o: unknown, keys: string[]) => Boolean(o) && typeof o === "object" && !Array.isArray(o) && Object.keys(o as object).sort().join() === [...keys].sort().join();

/**
 * About's "Build notes on X", or null: the build drops the block when src/content/generated/x.json is
 * missing, empty or not exactly the generator's shape ({ generated, handle, posts: [{ date, text, url }] },
 * no other key, each URL a status on that account, no email address anywhere).
 */
export async function loadX(): Promise<XNotes | null> {
  let raw: unknown;
  try { raw = JSON.parse(await readFile(join(process.cwd(), "src/content/generated/x.json"), "utf8")); } catch { return null; }
  const bad = (why: string) => { console.warn(`x.json ignored: ${why}.`); return null; };
  if (!sameKeys(raw, ["generated", "handle", "posts"])) return bad("unexpected keys");
  const { generated, handle, posts } = raw as { generated: unknown; handle: unknown; posts: unknown };
  if (typeof generated !== "string" || Number.isNaN(Date.parse(generated)) || new Date(generated).toISOString() !== generated) return bad("generated is not an ISO timestamp");
  if (typeof handle !== "string" || !/^[A-Za-z0-9_]{1,15}$/.test(handle)) return bad("bad handle");
  if (!Array.isArray(posts) || posts.length > 3) return bad("posts is not a list of at most three");
  for (const p of posts) {
    if (!sameKeys(p, ["date", "text", "url"])) return bad("a post has unexpected keys");
    const { date, text, url } = p as Record<string, unknown>;
    if (!isDay(date) || typeof text !== "string" || !text.trim() || typeof url !== "string") return bad("a post is malformed");
    if (!new RegExp(`^https://x\\.com/${handle}/status/\\d+$`).test(url)) return bad("a post URL is not a status on the account");
    if (EMAIL.test(text)) return bad("a post holds an email address");
  }
  return posts.length ? { handle, posts: posts as XPost[] } : null;
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** A count as a word up to twelve, then as digits. */
export function countWord(n: number) { return NUMBER_WORDS[n] ?? String(n); }
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** "Ten apps and games live on the App Store": the count is the listings this build's lookup returned. */
export function liveLine(n: number) { return `${capital(countWord(n))} ${n === 1 ? "app or game" : "apps and games"} live on the App Store`; }

export interface SiteContent {
  source: "sanity" | "local";
  content: PortfolioContent;
  merged: ReturnType<typeof merge>;
  store: Record<string, StoreFact>;
  /** How many of the listings the stage names this build's App Store lookup returned; 0 when it failed. */
  liveCount: number;
  agents: AgentsFact | null;
  /** About's "Build notes on X"; null drops the block. */
  x: XNotes | null;
  /** The Agent log, from Markdown in src/content/log/ (never Sanity). A malformed entry fails the build. */
  log: Log;
  writingTitle: string;
  talksTitle: string;
  about: { title: string; body: string };
}

export async function loadContent(): Promise<SiteContent> {
  // The log loads first and alone: a malformed entry stops the build before any network call.
  const log = await loadLog();
  const [sanity, lookup, agents, x] = await Promise.all([fetchSanity(), fetchAppStore(), loadAgents(), loadX()]);
  const store = lookup.apps;
  const content = sanity ?? localPortfolioContent;
  console.log(`Content: ${sanity ? `Sanity ${sanityProjectId}/${sanityDataset}` : "checked-in fallback"}.`);
  const writingOrder = content.collections.writing.items;
  const merged = merge({ hero: content.site.hero, projects: content.collections.projects.items.concat(content.projects.filter((p) => !content.collections.projects.items.includes(p))), writing: writingOrder, talks: content.collections.talks.items }, worlds, store, benchmarkGames);
  // Home's eyebrow is a generated fact, not the CMS field: the count of live listings (CONTENT_GUIDE.md).
  const liveCount = lookup.listed.length;
  if (liveCount > 0) merged.hero.eyebrow = `${liveLine(liveCount)} · built and run with AI agents`;
  const section = <K extends string>(kind: K) => content.homeSections.find((s) => s.kind === kind) as { title?: string; body?: string } | undefined;
  return {
    source: sanity ? "sanity" : "local",
    content,
    merged,
    store,
    liveCount,
    agents,
    x,
    log,
    writingTitle: section("writing")?.title ?? content.collections.writing.title,
    talksTitle: section("talks")?.title ?? content.collections.talks.title,
    about: { title: section("about")?.title ?? "About", body: section("about")?.body ?? "" },
  };
}
