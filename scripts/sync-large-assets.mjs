#!/usr/bin/env node
/*
 * Uploads every file listed in dist/.assetsignore (the files over 25 MiB that Workers Static Assets
 * refuses) to R2, keyed by its path, so worker/index.js can serve it at the same URL. Run after
 * `npm run build` and before `wrangler deploy`; `npm run deploy` does both. It also checks that each
 * file is routed to the Worker in wrangler.jsonc, because otherwise it would 404.
 */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { largeAssetBucket } from "./large-assets.mjs";

const list = (await readFile("dist/.assetsignore", "utf8").catch(() => "")).split("\n").map((l) => l.trim()).filter(Boolean);
const config = JSON.parse((await readFile("wrangler.jsonc", "utf8")).replace(/^\s*\/\/.*$/gm, ""));
const routed = new Set(config.assets?.run_worker_first ?? []);
const types = { ".zip": "application/zip", ".mp4": "video/mp4", ".mov": "video/quicktime", ".pdf": "application/pdf" };

for (const key of list) {
  if (!routed.has(`/${key}`)) {
    console.error(`/${key} is over 25 MiB but not in assets.run_worker_first in wrangler.jsonc; add it.`);
    process.exit(1);
  }
  const type = types[key.slice(key.lastIndexOf("."))] ?? "application/octet-stream";
  console.log(`R2: uploading ${key}`);
  execFileSync("npx", ["wrangler", "r2", "object", "put", `${largeAssetBucket}/${key}`, "--file", `dist/${key}`, "--content-type", type, "--remote"], { stdio: "inherit" });
}
console.log(`R2: ${list.length} large file(s) in ${largeAssetBucket}.`);
