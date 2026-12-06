#!/usr/bin/env node
/*
 * Serves dist/ the way the Cloudflare Worker does for this project: the FoldLit redirects from
 * worker/index.js, then dist/_redirects in order (exact rules before wildcards, query strings kept, a 200
 * rule serves its target file), then the file system, then the real 404 page with a 404 status, with
 * dist/_headers applied. `vite preview` does none of that, so use this to check redirects and routes
 * locally without Wrangler. `npx wrangler dev` runs the real Worker; R2 files and video ranges only work there.
 *
 *   node scripts/preview-server.mjs [port]      (default 4609)
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const root = join(process.cwd(), "dist");
const port = Number(process.argv[2] || process.env.PORT || 4609);
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".xml": "application/xml", ".txt": "text/plain; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".woff2": "font/woff2", ".ttf": "font/ttf", ".ico": "image/vnd.microsoft.icon", ".mp4": "video/mp4", ".zip": "application/zip", ".pdf": "application/pdf" };

/* A Cloudflare pattern: ":name" captures one segment, "*" captures the rest (as :splat). */
function compile(source) {
  const names = [];
  const re = source.split(/(\*|:[A-Za-z]+)/).map((part) => {
    if (part === "*") { names.push("splat"); return "(.*)"; }
    if (/^:[A-Za-z]+$/.test(part)) { names.push(part.slice(1)); return "([^/]+)"; }
    return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }).join("");
  return { re: new RegExp(`^${re}$`), names };
}
function apply(rule, path) {
  const m = rule.re.exec(path); if (!m) return null;
  let dest = rule.to;
  rule.names.forEach((n, i) => { dest = dest.replaceAll(`:${n}`, m[i + 1]); });
  return dest;
}

const redirects = (await readFile(join(root, "_redirects"), "utf8")).split("\n").map((l) => l.trim().split(/\s+/))
  .filter(([from, to]) => from && to && !from.startsWith("#"))
  .map(([from, to, status = "302"]) => ({ ...compile(from), to, status: Number(status) }));

/* _headers: an unindented path pattern, then indented "Name: value" lines. Every matching block applies. */
const headerBlocks = [];
for (const line of (await readFile(join(root, "_headers"), "utf8")).split("\n")) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  if (!/^\s/.test(line)) headerBlocks.push({ ...compile(line.trim()), headers: {} });
  else { const i = line.indexOf(":"); headerBlocks.at(-1).headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim(); }
}
const headersFor = (path) => Object.assign({}, ...headerBlocks.filter((b) => b.re.test(path)).map((b) => b.headers));

/* Mirrors foldLitRedirect in worker/index.js. */
function foldLit(path) {
  const under = (prefix) => path === prefix || path.startsWith(`${prefix}/`);
  return under("/apps/foldlit/privacy") ? "https://weevolve.app/foldlit/privacy/"
    : under("/apps/foldlit/support") ? "https://foldlit.weevolve.app/support/"
    : under("/apps/foldlit") ? "https://foldlit.weevolve.app/" : null;
}

async function file(path) {
  let decoded;
  try { decoded = decodeURIComponent(path); } catch { return null; }
  const full = normalize(join(root, decoded));
  if (!full.startsWith(root) || /^\/(_redirects|_headers|\.assetsignore)$/.test(decoded)) return null; // config, not content
  return (await stat(full).catch(() => null))?.isFile() ? full : null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const path = url.pathname;
  const send = (status, headers, body) => { res.writeHead(status, { "cache-control": "public, max-age=0, must-revalidate", ...headersFor(path), ...headers }); res.end(req.method === "HEAD" ? undefined : body); };

  const fold = foldLit(path);
  if (fold) { res.writeHead(308, { ...headersFor("/*"), location: fold + url.search }); return res.end(); } // as the Worker: no Cache-Control

  let found = null;
  for (const rule of redirects) {
    const dest = apply(rule, path);
    if (dest === null) continue;
    if (rule.status === 200) { found = await file(dest); if (found) break; continue; }
    const target = new URL(dest, "http://localhost");
    const own = new Set(target.searchParams.keys());
    for (const [k, v] of url.searchParams) if (!own.has(k)) target.searchParams.append(k, v);
    const location = /^https?:/.test(dest) ? target.toString() : target.pathname + target.search + target.hash;
    return send(rule.status, { location });
  }
  found ??= await file(path);
  const status = found ? 200 : 404;
  found ??= join(root, "404.html");
  send(status, { "content-type": types[extname(found)] ?? "application/octet-stream" }, await readFile(found));
}).listen(port, () => console.log(`Preview of dist/ with the Worker's _redirects, _headers and FoldLit rules on http://localhost:${port}`));
