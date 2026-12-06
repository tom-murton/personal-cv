/*
 * Unit tests for the Agent log's Markdown subset and entry validation. Run by `npm run test:site`
 * (before the dist/ checks). No network, no build needed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderMarkdown, MarkdownError, visibleText } from "./markdown";
import { logEntryArticle } from "./render";
import { LogError, checkUnique, lastChanged, loadLog, longDate, parseEntry, parseFrontmatter, parseStanding, sortEntries } from "./log";

const md = (s: string) => renderMarkdown(s, { idPrefix: "t", source: "test.md" }).html;

test("paragraphs, headings and inline marks", () => {
  assert.equal(md("One\ntwo.\n\nThree."), "<p>One two.</p>\n<p>Three.</p>");
  assert.equal(md("## Head"), "<h3>Head</h3>");
  assert.equal(md("### Sub"), "<h4>Sub</h4>");
  assert.equal(md("*a* _b_ **c** `d<e>`"), "<p><em>a</em> <em>b</em> <strong>c</strong> <code>d&lt;e&gt;</code></p>");
  assert.equal(md("**bold *and em***"), "<p><strong>bold <em>and em</em></strong></p>");
  assert.equal(md("snake_case_name and 2 * 3 * 4"), "<p>snake_case_name and 2 * 3 * 4</p>");
  assert.equal(md("\\*not em\\*"), "<p>*not em*</p>");
});

test("raw HTML is escaped and unsupported blocks fail", () => {
  assert.equal(md("a <b>c</b> & d"), "<p>a &lt;b&gt;c&lt;/b&gt; &amp; d</p>");
  assert.throws(() => md("<div>x</div>"), MarkdownError);
  assert.throws(() => md("# Title"), /only ## and ###/);
  assert.throws(() => md("```\ncode\n```"), /fenced code/);
  assert.throws(() => md("- a\n  - nested"), /nested lists/);
});

test("links: site paths and http(s) only", () => {
  assert.equal(md("[log](/log)"), '<p><a href="/log">log</a></p>');
  assert.equal(md("[x](https://example.com/a?b=1&c=2)"), '<p><a href="https://example.com/a?b=1&amp;c=2" rel="noreferrer">x ↗</a></p>');
  assert.equal(md("[*em* link](/a)"), '<p><a href="/a"><em>em</em> link</a></p>');
  assert.throws(() => md("[x](javascript:alert(1))"), /not allowed/);
  assert.throws(() => md("[x](mailto:someone)"), /not allowed/);
});

test("lists, blockquotes and tables", () => {
  assert.equal(md("- a\n- b\n  continued"), "<ul><li>a</li><li>b continued</li></ul>");
  assert.equal(md("1. a\n2. b"), '<ol class="prose-list"><li>a</li><li>b</li></ol>');
  assert.equal(md("3. c\n4. d"), '<ol class="prose-list" start="3"><li>c</li><li>d</li></ol>');
  assert.equal(md("> quoted\n> more"), "<blockquote><p>quoted more</p></blockquote>");
  const table = md("| A | B |\n| --- | ---: |\n| 1 | 2 |\n| 3 |");
  assert.match(table, /<th scope="col">A<\/th><th style="text-align:right" scope="col">B<\/th>/);
  assert.match(table, /<tr><td>3<\/td><td style="text-align:right"><\/td><\/tr>/);
  assert.throws(() => md("| A |\n| --- |\n| 1 | 2 |"), /2 cells but the header has 1/);
});

test("footnotes become a notes aside after their block, numbered by first citation", () => {
  const html = md("First.[^b]\n\nSecond.[^a] Again.[^b]\n\n[^a]: Note A.\n[^b]: Note B with *em*\n  and a continuation.");
  const [p1, p2] = html.split("\n");
  assert.match(p1, /^<div class="with-notes"><p>First\.<sup class="fn-ref"><a href="#fn-t-1" id="fnref-t-1"[^]*<aside class="notes" aria-label="Notes"><p class="note" id="fn-t-1" tabindex="-1"><span class="note-n">1<\/span> Note B with <em>em<\/em> and a continuation\.<\/p><\/aside><\/div>$/);
  assert.match(p2, /^<div class="with-notes"><p>Second\.[^]*<aside class="notes" aria-label="Notes"><p class="note" id="fn-t-2"[^]*Note A\.<\/p><\/aside><\/div>$/);
  assert.doesNotMatch(p2, /Note B/, "a note cited twice sits beside its first citation only");
  assert.match(p2, /<a href="#fn-t-1" aria-label="Note 1">1<\/a>/, "the second citation links back without repeating the id");
  for (const id of ["fn-t-1", "fnref-t-1", "fn-t-2", "fnref-t-2"]) assert.equal((html.match(new RegExp(`id="${id}"`, "g")) ?? []).length, 1, `${id} is unique`);
});

test("footnote errors fail loudly", () => {
  assert.throws(() => md("Text.[^x]"), /no definition/);
  assert.throws(() => md("Text.\n\n[^x]: unused"), /never cited/);
  assert.throws(() => md("A.[^x]\n\n[^x]: one\n[^x]: two"), /defined twice/);
  assert.throws(() => md("A.[^x]\n\n[^x]: cites [^y]\n[^y]: y"), /never cited|cites another/);
});

test("first paragraph without footnote references", () => {
  const r = renderMarkdown("Lead *text*.[^a]\n\nMore.\n\n[^a]: n", { idPrefix: "t" });
  assert.equal(r.firstParagraph, "Lead <em>text</em>.");
  assert.equal(r.firstText, "Lead text.");
  assert.equal(r.notes, 1);
});

const entry = (fields: Record<string, string>, body = "Body text.", extra = "") =>
  `---\n${Object.entries({ id: "L007", slug: "a-slug", format: "decision", title: "Title", summary: "Summary.", published: "2026-12-05", sources_checked: "2026-12-04", author: "Claude (Anthropic)", reviewer: "Sol (OpenAI)", status: "published", ...fields }).filter(([, v]) => v !== "").map(([k, v]) => `${k}: ${v}`).join("\n")}${extra}\n---\n${body}`;

test("a valid entry parses, with comments stripped from enumerated fields", () => {
  const e = parseEntry("L007-a-slug.md", entry({ format: "what-broke        # week | month" }, "Body.", "\ncorrections:\n  - 2026-12-09: Fixed a date."));
  assert.equal(e.format, "what-broke");
  assert.equal(e.body?.html, "<p>Body.</p>");
  assert.deepEqual(e.corrections, [{ date: "2026-12-09", text: "Fixed a date." }]);
  assert.equal(lastChanged(e), "2026-12-09");
  assert.equal(parseEntry("L007-x.md", entry({ title: "Issue #3 fixed" })).title, "Issue #3 fixed");
});

test("malformed entries fail loudly", () => {
  const bad = (fields: Record<string, string>, body?: string, file = "L007-a-slug.md") => assert.throws(() => parseEntry(file, entry(fields, body)), LogError);
  bad({ title: "" });
  bad({ summary: "" });
  bad({ format: "essay" });
  bad({ published: "2026-02-30" });
  bad({ sources_checked: "5 December 2026" });
  bad({ status: "draft" });
  bad({ id: "7" });
  bad({}, "Body.", "L008-a-slug.md");
  bad({ slug: "Not A Slug" });
  bad({ slug: "how-this-log-is-made" });
  bad({ colour: "blue" });
  bad({}, "");
  bad({}, "Write to someone@example.com.");
  bad({ status: "withdrawn" });
  bad({ withdrawn: "2026-12-09" });
  assert.throws(() => parseEntry("L007-a.md", "no frontmatter"), /must start with/);
  assert.throws(() => parseEntry("L007-a.md", entry({}, "Body.", "\ncorrections:\n  - 9 Dec: oops")), /correction/);
});

test("a withdrawn entry keeps its dates and reason and drops its body", () => {
  const e = parseEntry("L007-a-slug.md", entry({ status: "withdrawn", withdrawn: "2026-12-09", withdrawn_reason: "A figure could not be re-checked." }, "Old text that must not render."));
  assert.equal(e.body, null);
  assert.equal(e.withdrawn, "2026-12-09");
  assert.equal(e.withdrawnReason, "A figure could not be re-checked.");
  const html = logEntryArticle(e);
  assert.doesNotMatch(html, /Old text|class="prose"|Summary\./, "no body or summary on a withdrawn page");
  assert.match(html, /Withdrawn on 9 December 2026: A figure could not be re-checked\./);
  assert.match(html, /I set the rules and can pull any entry, but I didn't write this one\./, "the colophon stays");
});

test("duplicate ids and slugs fail; entries sort newest first", () => {
  const a = parseEntry("L001-a.md", entry({ id: "L001", slug: "a", published: "2026-12-01", sources_checked: "2026-12-01" }));
  const b = parseEntry("L002-b.md", entry({ id: "L002", slug: "b", published: "2026-12-08", sources_checked: "2026-12-08" }));
  assert.deepEqual(sortEntries([a, b]).map((e) => e.id), ["L002", "L001"]);
  assert.throws(() => checkUnique([a, { ...b, id: "L001" }]), /id L001/);
  assert.throws(() => checkUnique([a, { ...b, slug: "a" }]), /slug "a"/);
});

test("standing page and long dates", () => {
  const s = parseStanding("_how-this-log-is-made.md", "---\ntitle: How\nsummary: S.\nupdated: 2026-12-05\nauthor: Claude (Anthropic)\nreviewer: Sol (OpenAI)\n---\nText.");
  assert.equal(s.body.html, "<p>Text.</p>");
  assert.throws(() => parseStanding("_x.md", "---\ntitle: How\n---\nText."), LogError);
  assert.equal(longDate("2026-12-05"), "5 December 2026");
});

test("the checked-in log loads", async () => {
  const log = await loadLog();
  assert.ok(log.standing, "the standing page exists");
  for (const e of log.entries) assert.ok(e.status === "withdrawn" || e.body, `${e.file} renders`);
});

test("an email address hidden by markup, escapes, entities or frontmatter quoting still fails the build", () => {
  const bad = (fields: Record<string, string>, body?: string) => assert.throws(() => parseEntry("L007-a-slug.md", entry(fields, body)), /email address/);
  bad({}, "Write to someone@**example.com**.");
  bad({}, "Write to some**one@example**.com.");
  bad({}, "Write to someone\\@example.com.");
  bad({}, "Write to [someone@](/log)example.com.");
  bad({}, "Note.[^a]\n\n[^a]: someone@*example.com*");
  bad({ summary: '"Mail someone\\@example.com"' });
  bad({ title: "someone@example.com" });
  assert.equal(visibleText("a@<b>b.com</b> &amp; &#64; &#x40; &lt;"), "a@b.com & @ @ <");
  assert.throws(() => parseStanding("_how-this-log-is-made.md", "---\ntitle: How\nsummary: S.\nupdated: 2026-12-05\nauthor: Claude (Anthropic)\nreviewer: Sol (OpenAI)\n---\nWrite to someone@**example.com**."), /email address/);
  parseEntry("L007-a-slug.md", entry({}, "A handle like @tom and 3 @ 4 is fine."));
});

test("a note cited by several items of one list, table or quote is rendered once, with one id", () => {
  for (const src of ["- one[^a]\n- two[^a]\n\n[^a]: Note.", "| H |\n| --- |\n| x[^a] |\n| y[^a] |\n\n[^a]: Note.", "> one[^a]\n>\n> two[^a]\n\n[^a]: Note."]) {
    const html = md(src);
    assert.equal((html.match(/class="note"/g) ?? []).length, 1, src);
    assert.equal((html.match(/id="fn-t-1"/g) ?? []).length, 1, src);
    assert.equal((html.match(/id="fnref-t-1"/g) ?? []).length, 1, src);
  }
});

test("a block comes before the notes it cites, in document order", () => {
  const html = md("Text.[^a]\n\n[^a]: Note.");
  assert.ok(html.indexOf("<p>Text.") < html.indexOf('<aside class="notes"'));
  assert.match(html, /^<div class="with-notes"><p>Text\./);
  assert.match(html, /<\/p><aside class="notes" aria-label="Notes"><p class="note" id="fn-t-1"[^]*<\/aside><\/div>$/);
});

test("link destinations may hold balanced parentheses", () => {
  assert.equal(md("[w](https://en.wikipedia.org/wiki/Foo_(bar))"), '<p><a href="https://en.wikipedia.org/wiki/Foo_(bar)" rel="noreferrer">w ↗</a></p>');
  assert.equal(md("(see [w](/a_(b)_(c))) end"), '<p>(see <a href="/a_(b)_(c)">w</a>) end</p>');
  assert.equal(md("[x](/a) and [y](/b)"), '<p><a href="/a">x</a> and <a href="/b">y</a></p>');
  assert.equal(md("[x](/a_(b)"), "<p>[x](/a_(b)</p>", "an unbalanced destination is not a link");
  assert.throws(() => md("[x](javascript:alert(1))"), /not allowed/);
});

test("frontmatter quoting is resolved by the one parser, so a quoted slug reads as its value", () => {
  assert.equal(parseFrontmatter("f.md", '---\nslug: "a-slug"\n---\nB').data.slug, "a-slug");
  assert.equal(parseFrontmatter("f.md", "---\nslug: 'a-slug'\n---\nB").data.slug, "a-slug");
  assert.equal(parseEntry("L007-a-slug.md", entry({ slug: '"a-slug"' })).slug, "a-slug");
});

test("format and frontmatter keys are own-property checks", () => {
  for (const format of ["constructor", "toString", "__proto__", "hasOwnProperty"]) assert.throws(() => parseEntry("L007-a-slug.md", entry({ format })), /unknown format/);
  assert.throws(() => parseEntry("L007-a-slug.md", entry({}, "Body.", "\nconstructor: x")), /unknown frontmatter field "constructor"/);
  assert.throws(() => parseEntry("L007-a-slug.md", entry({}, "Body.", "\n__proto__: x")), /unknown frontmatter field "__proto__"/);
});

test("quoted-local-part and percent-encoded addresses fail in frontmatter, body, footnotes and link targets", () => {
  const bad = (fields: Record<string, string>, body?: string) => assert.throws(() => parseEntry("L007-a-slug.md", entry(fields, body)), /email address/);
  bad({}, 'Write to "tom"@example.com.');
  bad({}, 'Write to "first last"@example.com.');
  bad({ summary: "'Mail \"tom\"@example.com'" });
  bad({ title: '"tom"@example.com' });
  bad({}, 'Note.[^a]\n\n[^a]: "tom"@example.com');
  bad({}, "See [contact](https://example.org/?email=tom%40example.com).");
  bad({}, "See [contact](https://example.org/?email=tom%2540example.com).");
  bad({}, "See [contact](https://example.org/?email=%22tom%22%40example.com).");
  bad({}, "See [contact](mailto:tom@example.com).");
  bad({}, "See [contact](mailto:tom%40example.com).");
  bad({ summary: "'Mail tom%40example.com'" });
  bad({}, "Note.[^a]\n\n[^a]: [x](https://example.org/?e=tom%40example.com)");
  // Malformed escapes must not throw anything but a normal pass.
  parseEntry("L007-a-slug.md", entry({}, "A 100% fine link [x](https://example.org/?q=%zz%4) and 50%40 off, 100%."));
  parseEntry("L007-a-slug.md", entry({}, 'A quote "like this" at 5 @ home and a link [x](https://example.org/?q=a%20b).'));
});
