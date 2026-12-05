#!/usr/bin/env node
/*
 * Probes a deployed host route by route: every rendered page (bare, trailing slash and /index.html),
 * every redirect in vercel.json and dist/_redirects (plain, trailing slash and with a query string), 404s
 * and the files with their own headers. Prints one JSON line per request, so two hosts can be diffed:
 *
 *   npm run build
 *   node scripts/check-host.mjs https://tommurton.com > a.jsonl
 *   node scripts/check-host.mjs https://tom-murton-site.<subdomain>.workers.dev > b.jsonl
 *   diff a.jsonl b.jsonl
 *
 * Bodies are compared by SHA-256 only for non-HTML files; rendered HTML embeds build-time content.
 */
import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const base = (process.argv[2] || "").replace(/\/$/, "");
if (!base) { console.error("usage: node scripts/check-host.mjs <base-url>"); process.exit(2); }

async function pageDirs(dir, prefix = "") {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const path = `${prefix}/${entry.name}`;
    const children = await readdir(join(dir, entry.name));
    if (children.includes("index.html")) out.push(path);
    out.push(...await pageDirs(join(dir, entry.name), path));
  }
  return out;
}

const paths = new Set(["/", "/index.html"]);
for (const page of await pageDirs("dist")) for (const p of [page, `${page}/`, `${page}/index.html`]) paths.add(p);

const redirects = (await readFile("dist/_redirects", "utf8")).split("\n").map((l) => l.trim().split(/\s+/))
  .filter(([from, , status]) => from && status && status !== "200").map(([from]) => from);
const vercel = JSON.parse(await readFile("vercel.json", "utf8").catch(() => "{}"));
for (const { source } of vercel.redirects ?? []) redirects.push(source.replace("(.*)", "*"));
for (const from of new Set(redirects)) {
  const concrete = from.replace(/:[a-z]+/g, "some-game").replace(/\*$/, "deeper/path");
  paths.add(concrete); paths.add(`${concrete}?utm_source=check`);
  if (!concrete.endsWith("/") && !concrete.includes(".")) paths.add(`${concrete}/`);
}

const assets = (await readdir("dist/assets")).filter((f) => f.endsWith(".js")).slice(0, 2).map((f) => `/assets/${f}`);
for (const p of [
  ...assets, "/sw.js", "/registerSW.js", "/robots.txt", "/sitemap.xml", "/llms.txt", "/favicon.ico", "/favicon.png",
  "/404.html", "/stage/fonts/bricolage-grotesque-latin-opsz-normal.woff2", "/apps/come-bye/press/come-bye-press-kit.zip", "/apps/come-bye/press/come-bye-icon-256.png",
  "/Screenshot%2001.png", "/Screenshot 07.png",
  "/no-such-page", "/no-such-page/", "/projects/no-such-project", "/writing/no-such-story/", "/assets/no-such.js",
  "/no-such.html", "/designs/no-such-study", "/cv/extra", "/apps/come-bye", "/apps/come-bye/",
]) paths.add(p);

const keys = ["strict-transport-security", "access-control-allow-origin", "content-range", "content-type", "cache-control", "x-content-type-options", "referrer-policy", "permissions-policy", "service-worker-allowed"];
for (const path of [...paths].sort()) {
  const big = path.endsWith(".zip");
  const res = await fetch(base + path, { redirect: "manual", method: big ? "HEAD" : "GET" });
  const row = { path, status: res.status };
  const location = res.headers.get("location");
  if (location) row.location = location.replace(base, "");
  for (const k of keys) { const v = res.headers.get(k); if (v) row[k] = v.replace(/;\s*charset=utf-8/i, "").toLowerCase(); }
  if (big) row.length = res.headers.get("content-length");
  else {
    const body = Buffer.from(await res.arrayBuffer());
    if (!(row["content-type"] || "").includes("html")) row.sha = createHash("sha256").update(body).digest("hex").slice(0, 12);
    else row.title = (/<title>([^<]*)<\/title>/.exec(body.toString()) || [])[1];
  }
  console.log(JSON.stringify(row));
}

// Byte ranges (video seeking, resumed downloads) on a static mp4 and on the R2-served zip.
for (const path of ["/apps/come-bye/press/come-bye-trailer-16x9.mp4", "/apps/come-bye/press/come-bye-press-kit.zip"]) {
  const res = await fetch(base + path, { headers: { range: "bytes=100-199" } });
  const body = Buffer.from(await res.arrayBuffer());
  console.log(JSON.stringify({ path: `${path} [range 100-199]`, status: res.status, "content-range": res.headers.get("content-range"),
    bytes: body.length, sha: createHash("sha256").update(body).digest("hex").slice(0, 12) }));
}
