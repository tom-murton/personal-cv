#!/usr/bin/env node
/*
 * Writes src/content/generated/agents.json: how many pull requests were merged across Tom's
 * repositories in the last seven full days. The site build reads that file for the "Agents" line on
 * home; it never runs this script and never queries a repository itself.
 *
 *   node scripts/agents/generate.mjs            count, then write the file
 *   node scripts/agents/generate.mjs --dry-run  count and print, write nothing
 *
 * Run by hand or from a scheduled job on Tom's Mac (it needs the `gh` CLI signed in and the local
 * clones below), then commit the file. The build drops the line once the window is more than 14 days old.
 *
 * The output is public and some of these repositories are private, so the file holds only counts,
 * dates and a sentence about the method: never a title, a branch name or a repository name. If any
 * lookup fails the script exits non-zero and leaves the existing file alone, because an undercount
 * would be worse than no line.
 */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** The fixed allowlist: one repository by name, and the GitHub repositories behind these local clones. */
const REPOSITORIES = ["tom-murton/marketing-content-engine"];
const CLONES = ["fold", "tachoclear", "weevolve-site", "PAT-Log-Book", "levelbest", "cutroof", "Lightscout-site", "personal-cv", "app-monitor", "rest-rise", "ringbloom"].map((name) => `/Users/studio/GitHub/${name}`);

const DAYS = 7;
const ZONE = "Europe/London";
const LIMIT = 1000;
const out = join(dirname(fileURLToPath(import.meta.url)), "../../src/content/generated/agents.json");
const dryRun = process.argv.includes("--dry-run");

const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 32 * 1024 * 1024 }).trim();
/** A date as YYYY-MM-DD in London. */
const londonDay = (date) => new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

/** "git@github.com:owner/name.git" or "https://github.com/owner/name" -> "owner/name". */
function slug(remote) {
  const m = /github\.com[:/]([^/\s]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(remote);
  if (!m) throw new Error("a clone's origin is not a GitHub repository");
  return `${m[1]}/${m[2]}`;
}

try {
  const repositories = [...new Set([...REPOSITORIES, ...CLONES.map((path) => slug(run("git", ["-C", path, "remote", "get-url", "origin"])))].map((r) => r.toLowerCase()))];

  // The last seven full days in London: the window ends yesterday.
  const to = addDays(londonDay(new Date()), -1);
  const from = addDays(to, -(DAYS - 1));
  // GitHub's search reads the date in UTC, so ask from a day earlier and filter each merge by its London date.
  const since = addDays(from, -1);

  let merged = 0, active = 0;
  for (const repository of repositories) {
    const list = JSON.parse(run("gh", ["pr", "list", "--repo", repository, "--state", "merged", "--search", `merged:>=${since}`, "--limit", String(LIMIT), "--json", "number,mergedAt"]));
    if (!Array.isArray(list)) throw new Error("gh returned something other than a list");
    if (list.length >= LIMIT) throw new Error(`a repository returned ${LIMIT} or more pull requests, so the count would be cut short`);
    const inWindow = list.filter((pr) => { const day = pr.mergedAt ? londonDay(new Date(pr.mergedAt)) : ""; return day >= from && day <= to; }).length;
    merged += inWindow;
    if (inWindow > 0) active += 1;
  }

  const data = {
    generated: new Date().toISOString(),
    from,
    to,
    merged,
    repositories: active,
    method: `Pull requests merged on GitHub between ${from} and ${to} inclusive (${DAYS} full days, ${ZONE}), counted with "gh pr list --state merged" across a fixed allowlist of ${repositories.length} repositories. "repositories" is how many of them had at least one. Merged changes are counted whoever or whatever wrote them.`,
  };
  const json = `${JSON.stringify(data, null, 2)}\n`;
  if (dryRun) process.stdout.write(json);
  else { writeFileSync(out, json); console.log(`agents.json: ${merged} merged across ${active} of ${repositories.length} repositories, ${from} to ${to}.`); }
} catch (error) {
  // Only the first line of the message: a failing command's output can name a private repository.
  const message = String(error?.message ?? error).split("\n")[0].replace(/[\w.-]+\/[\w.-]+/g, "<repository>");
  console.error(`agents.json was not written: ${message}`);
  process.exit(1);
}
