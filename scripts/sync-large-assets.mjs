#!/usr/bin/env node
/*
 * Uploads the files over 25 MiB listed in worker/large-assets.json (written by the build) to R2 under
 * their content-addressed keys, so worker/index.js can serve them at their usual URLs. Keys never get
 * overwritten with different bytes, so a failed deploy or a rollback keeps serving the matching file.
 * Run after `npm run build` and before `wrangler deploy`; `npm run deploy` does both. Also checks that
 * each file is routed to the Worker in wrangler.jsonc, because otherwise it would 404.
 */
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { largeAssetBucket } from "./large-assets.mjs";

const files = JSON.parse(await readFile("worker/large-assets.json", "utf8"));
const config = JSON.parse((await readFile("wrangler.jsonc", "utf8")).replace(/^\s*\/\/.*$/gm, ""));
const routed = new Set(config.assets?.run_worker_first ?? []);
const types = { ".zip": "application/zip", ".mp4": "video/mp4", ".mov": "video/quicktime", ".pdf": "application/pdf" };

for (const [path, { key }] of Object.entries(files)) {
  if (!routed.has(path)) {
    console.error(`${path} is over 25 MiB but not in assets.run_worker_first in wrangler.jsonc; add it.`);
    process.exit(1);
  }
  const type = types[path.slice(path.lastIndexOf("."))] ?? "application/octet-stream";
  console.log(`R2: uploading ${key}`);
  execFileSync("npx", ["wrangler", "r2", "object", "put", `${largeAssetBucket}/${key}`, "--file", `dist${path}`, "--content-type", type, "--remote"], { stdio: "inherit" });
}
console.log(`R2: ${Object.keys(files).length} large file(s) in ${largeAssetBucket}.`);
