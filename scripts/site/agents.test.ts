/*
 * Unit tests for the agents row (row 06, formerly Marketing Engine) and About's "Build notes on X". Run by
 * `npm run test:site` before the dist/ checks. No network, no build needed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { merge, worldFor } from "../../src/stage/merge.js";
import { worlds } from "../../src/content/worlds";
import { firstSentence } from "./render";
import { select, stripTrailingHashtags, unsafe } from "../x/generate.mjs";

const hostile = {
  hero: { title: "Hostile", accentTitle: "", introduction: "", eyebrow: "" },
  projects: [
    { id: "marketing-engine", name: "Marketing Engine", kind: "Maker tool", year: "2026", status: "Internal", summary: "A review-led system for producing and scheduling visual campaigns across several apps." },
    { id: "the-agents", name: "Marketing Engine", kind: "Maker tool", year: "2025", status: "Internal", summary: "Hostile summary at the new slug." },
  ],
  writing: [{ id: "making-ai-app-videos-without-the-slop", title: "Trying to make AI app videos without the AI slop", date: "19 July 2026", articleType: "project-story", projectId: "marketing-engine", projectName: "Marketing Engine", body: [{}] }],
  talks: [],
};

test("row 06 keeps its own copy whatever Sanity holds at the old or the new slug", () => {
  const m = merge(hostile, worlds, {}, []);
  const row = m.rows.find((r) => r.slug === "the-agents");
  assert.ok(row);
  assert.equal(row.no, "06");
  assert.equal(row.name, "The agents");
  assert.equal(row.year, "Daily");
  assert.equal(row.kind, "AI agents");
  assert.doesNotMatch(`${row.name} ${row.line} ${row.fact}`, /Marketing Engine/);
  assert.ok(!m.rows.some((r) => r.slug === "marketing-engine"), "no row at the old slug");
  assert.ok(!m.rows.some((r) => r.name === "Marketing Engine"), "no row titled Marketing Engine");
});

test("the story tagged with the old slug stays linked from row 06", () => {
  const m = merge(hostile, worlds, {}, []);
  assert.equal(m.rows.find((r) => r.slug === "the-agents")?.story, "making-ai-app-videos-without-the-slop");
  assert.equal(worldFor("marketing-engine", worlds), "the-agents");
  assert.equal(worldFor("the-agents", worlds), "the-agents");
  assert.equal(worldFor("lightscout", worlds), "lightscout");
  assert.equal(worldFor("no-such-row", worlds), "");
  assert.equal(worldFor(undefined, worlds), "");
});

test("the client refresh's merge, on the world records the browser receives, cannot bring the old name back", () => {
  // refresh.js imports merge.js by its site path, so Node cannot load it; this is the shape its toContent() returns.
  const content = {
    hero: hostile.hero,
    projects: [{ id: "marketing-engine", name: "Marketing Engine", summary: "old" }, { id: "the-agents", name: "Marketing Engine", summary: "new" }],
    writing: [{ id: "s", title: "Story", date: "19 July 2026", articleType: "project-story", projectId: "marketing-engine" }],
    talks: [],
  };
  // The browser receives the world records without their tokens and stills (render.ts stageData).
  const clientWorlds = worlds.map(({ tokens: _t, still: _s, ...w }) => w);
  const m = merge(content, clientWorlds, {}, []);
  const row = m.rows.find((r) => r.slug === "the-agents");
  assert.equal(row?.name, "The agents");
  assert.equal(row?.story, "s");
});

test("a post's first sentence: decimals and quoted questions are not ends; long ones are cut at a word", () => {
  assert.equal(firstSentence("Shipped CutRoof 1.5 today. More soon."), "Shipped CutRoof 1.5 today.");
  assert.equal(firstSentence("It asked \"Start again?\" and stopped. Then more."), "It asked \"Start again?\" and stopped.");
  assert.equal(firstSentence("One line only"), "One line only");
  const long = firstSentence(`${"word ".repeat(40)}end.`, 60);
  assert.ok(long.endsWith("…") && long.length <= 61, long);
});

test("the X generator keeps only published posts with a status URL, newest three, without trailing hashtags", () => {
  const p = (n: number, extra: Record<string, unknown> = {}) => ({ id: `secret-${n}`, reason: "private", evidence: ["/private/path"], status: "published", scheduled_at: `2026-11-${String(10 + n).padStart(2, "0")}T10:00:00+00:00`, public_url: `https://x.com/TomMurtonTweets/status/12345678${n}`, text: `Post ${n}. Second sentence. #BuildInPublic #AI`, ...extra });
  const posts = select({ posts: [p(1), p(2), p(3), p(4), p(5, { status: "queued", public_url: "" }), p(6, { public_url: "" })] }, "TomMurtonTweets", new Date("2026-12-05T12:00:00Z"));
  assert.deepEqual(posts.map((x: { text: string }) => x.text), ["Post 4. Second sentence.", "Post 3. Second sentence.", "Post 2. Second sentence."]);
  for (const x of posts) assert.deepEqual(Object.keys(x).sort(), ["date", "text", "url"]);
  assert.equal(posts[0].url, "https://x.com/TomMurtonTweets/status/123456784");
  assert.throws(() => select({ posts: [p(1, { public_url: "https://x.com/someoneelse/status/1234567" })] }, "TomMurtonTweets"));
  assert.throws(() => select({ posts: [p(1, { text: "Mail me at name@example.com" })] }, "TomMurtonTweets", new Date("2026-12-05T12:00:00Z")));
  assert.equal(stripTrailingHashtags("A #mid tag stays. #End #Tags"), "A #mid tag stays.");
  assert.equal(stripTrailingHashtags("#Only #Tags"), "");
  for (const bad of ["see /Users/someone/notes.txt", "it cost £40", "spent $12 on it", "cloned github.com/a/b", "about 30 GBP", "the secret-project build"]) assert.ok(unsafe(bad, ["secret-project"]), bad);
  for (const ok of ["CutRoof 1.5 is out", "a span under 128 mm", "12 to 83 users a week", "and/or"]) assert.equal(unsafe(ok), "", ok);
});
