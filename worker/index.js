/*
 * The site is static assets (dist/, with _redirects and _headers). wrangler.jsonc routes two kinds of
 * request here first (assets.run_worker_first):
 *  - files over the 25 MiB asset limit, read from R2 under the same path;
 *  - video, because static assets ignore Range headers and Safari will not play a video without 206s.
 *  - /apps/foldlit and everything below it, redirected here because Cloudflare does not reliably apply
 *    overlapping wildcard rules in _redirects in file order.
 * Responses get the headers public/_headers gives everything else.
 */
const siteHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Strict-Transport-Security": "max-age=63072000",
  "Access-Control-Allow-Origin": "*",
};

/* "bytes=a-b", "bytes=a-" or "bytes=-n" against a known size; null if absent, unsatisfiable or multi-range. */
function parseRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!match || (match[1] === "" && match[2] === "")) return null;
  let start = match[1] === "" ? size - Number(match[2]) : Number(match[1]);
  let end = match[1] === "" || match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  start = Math.max(start, 0);
  return start <= end && start < size ? { start, end } : "unsatisfiable";
}

async function fromR2(request, env, key) {
  const head = await env.LARGE_FILES.head(key);
  if (head === null) return null;
  const headers = new Headers(siteHeaders);
  head.writeHttpMetadata(headers);
  headers.set("ETag", head.httpEtag);
  headers.set("Accept-Ranges", "bytes");
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.set("Content-Disposition", `inline; filename="${key.slice(key.lastIndexOf("/") + 1)}"`);
  if (request.headers.get("If-None-Match") === head.httpEtag) return new Response(null, { status: 304, headers });

  const range = parseRange(request.headers.get("Range"), head.size);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${head.size}`);
    return new Response(null, { status: 416, headers });
  }
  const object = request.method === "HEAD" ? null
    : await env.LARGE_FILES.get(key, range ? { range: { offset: range.start, length: range.end - range.start + 1 } } : {});
  if (range) {
    headers.set("Content-Range", `bytes ${range.start}-${range.end}/${head.size}`);
    headers.set("Content-Length", String(range.end - range.start + 1));
    return new Response(object?.body ?? null, { status: 206, headers });
  }
  headers.set("Content-Length", String(head.size));
  return new Response(object?.body ?? null, { headers });
}

async function withRanges(request, env) {
  const response = await env.ASSETS.fetch(request);
  if (response.status !== 200 || !request.headers.has("Range")) {
    const headers = new Headers(response.headers);
    for (const [key, value] of Object.entries(siteHeaders)) headers.set(key, value);
    headers.set("Accept-Ranges", "bytes");
    return new Response(response.body, { status: response.status, headers });
  }
  const body = await response.arrayBuffer(); // video assets are under 25 MiB
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(siteHeaders)) headers.set(key, value);
  headers.set("Accept-Ranges", "bytes");
  const range = parseRange(request.headers.get("Range"), body.byteLength);
  if (range === "unsatisfiable") {
    headers.set("Content-Range", `bytes */${body.byteLength}`);
    headers.delete("Content-Length");
    return new Response(null, { status: 416, headers });
  }
  if (!range) return new Response(body, { headers });
  headers.set("Content-Range", `bytes ${range.start}-${range.end}/${body.byteLength}`);
  headers.set("Content-Length", String(range.end - range.start + 1));
  return new Response(request.method === "HEAD" ? null : body.slice(range.start, range.end + 1), { status: 206, headers });
}

/* Mirrors vercel.json: privacy and support pages first, then the app itself. Query strings are kept. */
function foldLitRedirect(url) {
  const under = (prefix) => url.pathname === prefix || url.pathname.startsWith(`${prefix}/`);
  const target = under("/apps/foldlit/privacy") ? "https://weevolve.app/foldlit/privacy/"
    : under("/apps/foldlit/support") ? "https://foldlit.weevolve.app/support/"
    : under("/apps/foldlit") ? "https://foldlit.weevolve.app/" : null;
  if (!target) return null;
  return new Response(null, { status: 308, headers: { ...siteHeaders, Location: target + url.search } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const redirect = foldLitRedirect(url);
    if (redirect) return redirect;
    if (request.method !== "GET" && request.method !== "HEAD") return env.ASSETS.fetch(request);
    const pathname = url.pathname;
    const r2 = await fromR2(request, env, decodeURIComponent(pathname.slice(1)));
    if (r2) return r2;
    if (pathname.endsWith(".mp4")) return withRanges(request, env);
    return env.ASSETS.fetch(request);
  },
};
