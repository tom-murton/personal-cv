import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { largeAssetLimit } from "./large-assets.mjs";
import { renderPublicSite } from "./site/build";

interface RouteMetadata {
  path: string;
  title: string;
  description: string;
  robots?: "index,follow" | "noindex,nofollow";
}

const origin = "https://tommurton.com";
const outputDirectory = join(process.cwd(), "dist");
const sourceHtml = await readFile(join(outputDirectory, "index.html"), "utf8");

const legacyRedirects = [
  "/home / 308",
  "/about /#about 308",
  "/work /cv 308",
  "/experience /cv 308",
  "/articles /writing 308",
  "/instagram https://www.instagram.com/tom.murton 307",
  "/projects/ship-a-game https://shipagame.weevolve.app/ 308",
];

const levelBestRedirects = [
  "/apps/level-best https://levelbest.weevolve.app/reference/ 308",
  "/apps/level-best/ https://levelbest.weevolve.app/reference/ 308",
  "/apps/level-best/index.html https://levelbest.weevolve.app/reference/ 308",
  "/apps/level-best.html https://levelbest.weevolve.app/reference/ 308",
  "/apps/level-best/15m-bleep-test-levels https://levelbest.weevolve.app/reference/15m-bleep-test-levels/ 308",
  "/apps/level-best/15m-bleep-test-levels/ https://levelbest.weevolve.app/reference/15m-bleep-test-levels/ 308",
  "/apps/level-best/15m-bleep-test-levels/index.html https://levelbest.weevolve.app/reference/15m-bleep-test-levels/ 308",
  "/apps/level-best/15m-bleep-test-levels.html https://levelbest.weevolve.app/reference/15m-bleep-test-levels/ 308",
  "/apps/level-best/army-navy-raf-fitness-test https://levelbest.weevolve.app/reference/army-navy-raf-fitness-test/ 308",
  "/apps/level-best/army-navy-raf-fitness-test/ https://levelbest.weevolve.app/reference/army-navy-raf-fitness-test/ 308",
  "/apps/level-best/army-navy-raf-fitness-test/index.html https://levelbest.weevolve.app/reference/army-navy-raf-fitness-test/ 308",
  "/apps/level-best/army-navy-raf-fitness-test.html https://levelbest.weevolve.app/reference/army-navy-raf-fitness-test/ 308",
  "/apps/level-best/bleep-test-by-age https://levelbest.weevolve.app/reference/bleep-test-by-age/ 308",
  "/apps/level-best/bleep-test-by-age/ https://levelbest.weevolve.app/reference/bleep-test-by-age/ 308",
  "/apps/level-best/bleep-test-by-age/index.html https://levelbest.weevolve.app/reference/bleep-test-by-age/ 308",
  "/apps/level-best/bleep-test-by-age.html https://levelbest.weevolve.app/reference/bleep-test-by-age/ 308",
  "/apps/level-best/bleep-test-levels https://levelbest.weevolve.app/reference/bleep-test-levels/ 308",
  "/apps/level-best/bleep-test-levels/ https://levelbest.weevolve.app/reference/bleep-test-levels/ 308",
  "/apps/level-best/bleep-test-levels/index.html https://levelbest.weevolve.app/reference/bleep-test-levels/ 308",
  "/apps/level-best/bleep-test-levels.html https://levelbest.weevolve.app/reference/bleep-test-levels/ 308",
  "/apps/level-best/bleep-test-vo2-max https://levelbest.weevolve.app/reference/bleep-test-vo2-max/ 308",
  "/apps/level-best/bleep-test-vo2-max/ https://levelbest.weevolve.app/reference/bleep-test-vo2-max/ 308",
  "/apps/level-best/bleep-test-vo2-max/index.html https://levelbest.weevolve.app/reference/bleep-test-vo2-max/ 308",
  "/apps/level-best/bleep-test-vo2-max.html https://levelbest.weevolve.app/reference/bleep-test-vo2-max/ 308",
  "/apps/level-best/fire-service-bleep-test https://levelbest.weevolve.app/reference/fire-service-bleep-test/ 308",
  "/apps/level-best/fire-service-bleep-test/ https://levelbest.weevolve.app/reference/fire-service-bleep-test/ 308",
  "/apps/level-best/fire-service-bleep-test/index.html https://levelbest.weevolve.app/reference/fire-service-bleep-test/ 308",
  "/apps/level-best/fire-service-bleep-test.html https://levelbest.weevolve.app/reference/fire-service-bleep-test/ 308",
  "/apps/level-best/police-bleep-test https://levelbest.weevolve.app/reference/police-bleep-test/ 308",
  "/apps/level-best/police-bleep-test/ https://levelbest.weevolve.app/reference/police-bleep-test/ 308",
  "/apps/level-best/police-bleep-test/index.html https://levelbest.weevolve.app/reference/police-bleep-test/ 308",
  "/apps/level-best/police-bleep-test.html https://levelbest.weevolve.app/reference/police-bleep-test/ 308",
  "/apps/level-best/privacy https://levelbest.weevolve.app/privacy/ 308",
  "/apps/level-best/privacy/ https://levelbest.weevolve.app/privacy/ 308",
  "/apps/level-best/privacy/index.html https://levelbest.weevolve.app/privacy/ 308",
  "/apps/level-best/privacy.html https://levelbest.weevolve.app/privacy/ 308",
  "/apps/level-best/support https://levelbest.weevolve.app/support/ 308",
  "/apps/level-best/support/ https://levelbest.weevolve.app/support/ 308",
  "/apps/level-best/support/index.html https://levelbest.weevolve.app/support/ 308",
  "/apps/level-best/support.html https://levelbest.weevolve.app/support/ 308",
  "/apps/level-best/which-services-use-the-bleep-test https://levelbest.weevolve.app/reference/which-services-use-the-bleep-test/ 308",
  "/apps/level-best/which-services-use-the-bleep-test/ https://levelbest.weevolve.app/reference/which-services-use-the-bleep-test/ 308",
  "/apps/level-best/which-services-use-the-bleep-test/index.html https://levelbest.weevolve.app/reference/which-services-use-the-bleep-test/ 308",
  "/apps/level-best/which-services-use-the-bleep-test.html https://levelbest.weevolve.app/reference/which-services-use-the-bleep-test/ 308",
  "/apps/level-best/yo-yo-test-levels https://levelbest.weevolve.app/reference/yo-yo-test-levels/ 308",
  "/apps/level-best/yo-yo-test-levels/ https://levelbest.weevolve.app/reference/yo-yo-test-levels/ 308",
  "/apps/level-best/yo-yo-test-levels/index.html https://levelbest.weevolve.app/reference/yo-yo-test-levels/ 308",
  "/apps/level-best/yo-yo-test-levels.html https://levelbest.weevolve.app/reference/yo-yo-test-levels/ 308",
  "/apps/level-best/sitemap.xml https://levelbest.weevolve.app/sitemap.xml 308"
];

const parameterisedRedirects = [
  "/projects/ship-a-game/:game https://shipagame.weevolve.app/games/:game 308",
];

const archivedDesignPaths = [
  "/admin",
  "/designs",
  "/designs/workbench",
  "/designs/log",
  "/designs/magazine",
  "/designs/gallery",
  "/designs/index",
  "/designs/universe",
  "/designs/reel",
  "/designs/desk",
  "/designs/claude-aurora",
  "/designs/claude-kinetic",
  "/designs/claude-terminal",
  "/designs/claude-afterglow",
  "/designs/claude-workbench",
  "/designs/claude-journal",
  "/designs/claude-index",
  "/designs/claude-playground",
  "/designs/claude-poster",
];

const privateRoutes: RouteMetadata[] = archivedDesignPaths.map((path) => ({
  path,
  title: path === "/admin" ? "Admin" : "Archived design study",
  description: path === "/admin"
    ? "Private portfolio administration."
    : "An archived design study from the development of Tom Murton's portfolio.",
  robots: "noindex,nofollow",
}));

function escapeAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function replaceMeta(html: string, route: RouteMetadata) {
  const documentTitle = `${route.title} — Tom Murton`;
  const canonical = new URL(route.path, origin).toString();
  const description = escapeAttribute(route.description);
  const title = escapeAttribute(documentTitle);
  const robots = route.robots ?? "index,follow";

  return html
    .replace(/<title>.*?<\/title>/, `<title>${title}</title>`)
    .replace(/<link rel="canonical" href="[^"]*" \/>/, `<link rel="canonical" href="${canonical}" />`)
    .replace(/<meta name="description" content="[^"]*" \/>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta name="robots" content="[^"]*" \/>/, `<meta name="robots" content="${robots}" />`)
    .replace(/<meta property="og:title" content="[^"]*" \/>/, `<meta property="og:title" content="${title}" />`)
    .replace(/<meta property="og:description" content="[^"]*" \/>/, `<meta property="og:description" content="${description}" />`)
    .replace(/<meta property="og:url" content="[^"]*" \/>/, `<meta property="og:url" content="${canonical}" />`)
    .replace(/<meta name="twitter:title" content="[^"]*" \/>/, `<meta name="twitter:title" content="${title}" />`)
    .replace(/<meta name="twitter:description" content="[^"]*" \/>/, `<meta name="twitter:description" content="${description}" />`);
}

for (const route of privateRoutes) {
  const routeDirectory = join(outputDirectory, route.path.slice(1));
  await mkdir(routeDirectory, { recursive: true });
  await writeFile(join(routeDirectory, "index.html"), replaceMeta(sourceHtml, route));
}

// Every public URL is its own complete HTML document, rendered here from content fetched at build time.
const publicPaths = await renderPublicSite(outputDirectory);

// The FoldLit redirects (/apps/foldlit, /privacy and /support, each with anything below them) are in
// worker/index.js: Cloudflare does not reliably apply overlapping wildcard rules in file order.

const files = (await readdir(outputDirectory, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile());

// Every directory with an index.html is served at its bare path and with a trailing slash, as Vercel
// does. Scanning dist/ also covers pages copied from public/ (such as /apps/come-bye/press) and pages
// the renderer writes but does not list (such as /projects/level-best).
const pageDirectories = files
  .filter((entry) => entry.name === "index.html" && entry.parentPath !== outputDirectory)
  .map((entry) => `/${relative(outputDirectory, entry.parentPath).split(sep).join("/")}`)
  .sort();
const routeRewrites = pageDirectories.flatMap((path) => [`${path} ${path}/index.html 200`, `${path}/ ${path}/index.html 200`]);

// Workers Static Assets refuses files over 25 MiB. Those are left out of the upload (dist/.assetsignore)
// and served from R2 by worker/index.js under a content-addressed key, so each deploy serves its own
// copy. worker/large-assets.json (generated, not committed) is the Worker's list of them;
// scripts/sync-large-assets.mjs uploads them during deploy.
const largeAssets: Record<string, { key: string; etag: string; size: number }> = {};
for (const entry of files) {
  const full = join(entry.parentPath, entry.name);
  const { size } = await stat(full);
  if (size <= largeAssetLimit) continue;
  const path = `/${relative(outputDirectory, full).split(sep).join("/")}`;
  const md5 = createHash("md5").update(await readFile(full)).digest("hex");
  largeAssets[path] = { key: `${md5}${path}`, etag: `"${md5}"`, size };
}
await writeFile(join(outputDirectory, ".assetsignore"), Object.keys(largeAssets).map((path) => `${path.slice(1)}\n`).join(""));
await writeFile(join(process.cwd(), "worker", "large-assets.json"), `${JSON.stringify(largeAssets, null, 2)}\n`);

// Cloudflare treats every rule after the first wildcard or placeholder as dynamic (at most 100, matched
// after the exact rules). So exact rules come first and wildcards last.
const allRules = [...legacyRedirects, ...parameterisedRedirects, ...levelBestRedirects, "/ /index.html 200", ...routeRewrites];
const isDynamic = (rule: string) => /[*:]/.test(rule.split(" ")[0]);
await writeFile(join(outputDirectory, "_redirects"), `${[...allRules.filter((rule) => !isDynamic(rule)), ...allRules.filter(isDynamic)].join("\n")}\n`);

console.log(`Generated ${publicPaths.length} public pages and ${privateRoutes.length} private route shells; ${pageDirectories.length} page directories routed; ${Object.keys(largeAssets).length} large file(s) for R2.`);
