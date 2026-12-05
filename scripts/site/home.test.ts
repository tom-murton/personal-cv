/*
 * Unit tests for home's December 2026 second round (Marketing-tool docs COPY-2.md): the three app groups,
 * the Marketing section's film players and the About me CV summary. Run by `npm run test:site` before the
 * dist/ checks. No network, no build needed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { appGroups, benchmarkGames, worlds } from "../../src/content/worlds";
import { films } from "../../src/content/films";
import { filmFigure, marketingChapter, roleYears } from "./render";

test("the three groups are labelled as Tom wrote them and hold every app exactly once", () => {
  assert.deepEqual(appGroups.map((g) => g.label), ["Main apps", "Also going", "Experiments"]);
  assert.deepEqual([...appGroups[0].apps].sort(), ["come-bye", "level-best", "lightscout", "tachoclear"]);
  assert.deepEqual([...appGroups[1].apps].sort(), ["cutroof", "pat-logbook", "rest-rise", "ringbloom"]);
  assert.deepEqual([...appGroups[2].apps].sort(), ["brinkball", "gaming-benchmark", "warden"]);
  const all = appGroups.flatMap((g) => g.apps);
  assert.equal(new Set(all).size, all.length, "no app in two groups");
  const known = new Set([...worlds.map((w) => w.slug), ...benchmarkGames.map((g) => g.name.toLowerCase())]);
  for (const key of all) assert.ok(known.has(key), `${key} is a project row or a benchmark game`);
  const apps = [...worlds.filter((w) => w.appStoreId).map((w) => w.slug), ...benchmarkGames.map((g) => g.name.toLowerCase())];
  for (const key of apps) assert.ok(all.includes(key), `${key} (on the App Store) is in a group`);
  for (const g of appGroups) assert.doesNotMatch(`${g.label} ${g.line}`, /—/, "no em dash");
});

test("a film renders as a lazy native player: poster, preload none, controls, playsinline, size, never autoplay", () => {
  const html = filmFigure({ src: "/films/x.mp4", poster: "/films/x.jpg", width: 1080, height: 1920, caption: "A film.", label: "A film" });
  const tag = html.match(/<video\b[^>]*>/)?.[0] ?? "";
  assert.match(tag, /\bposter="\/films\/x\.jpg"/);
  assert.match(tag, /\bpreload="none"/);
  assert.match(tag, /\bcontrols\b/);
  assert.match(tag, /\bplaysinline\b/);
  assert.match(tag, /\bwidth="1080" height="1920"/);
  assert.doesNotMatch(tag, /autoplay/i);
  assert.match(html, /<source src="\/films\/x\.mp4" type="video\/mp4">/);
  assert.match(html, /<figcaption>A film\.<\/figcaption>/);
});

test("Marketing with no films shows its text and no player or placeholder", () => {
  const html = marketingChapter([]);
  assert.match(html, /id="marketing"/);
  assert.match(html, /Building is a lot easier than it used to be\./);
  assert.doesNotMatch(html, /<video|class="films/);
});

test("every listed film has its files' paths and a caption", () => {
  for (const f of films) {
    assert.match(f.src, /^\/films\/[\w.-]+\.mp4$/);
    assert.match(f.poster, /^\/films\/[\w.-]+\.(jpg|webp|png)$/);
    assert.ok(f.width > 0 && f.height > 0 && f.caption && f.label);
    assert.doesNotMatch(f.caption, /—/, "no em dash in a caption");
  }
});

test("the CV summary on About me shows years only, never the period's em dash", () => {
  assert.equal(roleYears("JUNE 2026 — PRESENT"), "2026 to now");
  assert.equal(roleYears("APRIL 2022 — DECEMBER 2023"), "2022 to 2023");
  assert.equal(roleYears("MAY 2025 — SEPTEMBER 2025"), "2025");
  assert.equal(roleYears("Someday"), "");
});
