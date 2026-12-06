# Personal site repository guide

This is Tom Murton's public portfolio. The public site is static HTML rendered at build time
(`scripts/site/`) from published Sanity content and a few generated files. Since the December 2026
redesign (direction C) it is a long home page in chapters that alternate dark and paper: a full-bleed
LightScout photograph with the opening lines, Apps, How I build them, Marketing, the Agent log, Writing and
a short pointer to About me, then ordinary server-rendered pages in the same system for each project,
story, log entry, `/about`, `/writing`, `/log`, `/talks` and `/cv`. The top bar is Apps · How I build them ·
Marketing · Agent log · Writing · About me (second round, 5 Dec 2026, recorded in the Marketing-tool
repository as `docs/site-refresh-2026-12/tommurton/directions/c/COPY-2.md`). Apps sits in Tom's three
groups, `appGroups` in `src/content/worlds.ts`: Main apps (LightScout, TachoClear, Come Bye, Level Best)
as large real-image scenes, then the quieter Also going (PAT Logbook, CutRoof, Ringbloom, and Rest + Rise,
which Tom has not placed yet) and Experiments (Brinkball, Warden, Gaming Benchmark), then WeEvolve, X and
the latest X posts. Marketing reads its films from `src/content/films.ts` and `public/films/` (an empty list
renders the text only); every film is `<video controls preload="none" playsinline poster>`, never autoplay.
`/about` carries the opening paragraph, Tom's About text, a CV summary (role titles and years only, no
employer) linking `/cv`, the talks, older writing on other sites, LinkedIn and GitHub. One accent (`--hand`, #4251ff) marks Tom: a solid blue dot is Tom,
a hollow ring is an agent. Bricolage Grotesque for statements, Atkinson Hyperlegible Mono for labels and
everything the agents write, a system serif for Tom's own writing. React and Vite serve only `/admin` and
the archived `/designs` studies. A private Sanity Studio in `studio/` manages published content. The
audience is prospective employers and collaborators assessing Tom through concrete work, outcomes and
clear product judgement. Never invent experience or results to strengthen the story.

Copy is in Tom's own plain voice: first person, short sentences, no slogans, no three-beat or paired
lines, no selling, no em dashes, British English, no employer named outside the CV and no personal
email address. The wording Tom chose is recorded in the Marketing-tool repository
(`docs/site-refresh-2026-12/tommurton/directions/c/COPY.md`); write any new line the same way.
`scripts/verify-site.mjs` fails if home shows any of the mock's rejected slogans.

Inspect `git status` before editing. Preserve unrelated or untracked work and stage only
files belonging to the task.

## Read on demand

- `README.md` — product structure, routes and local setup.
- `CONTENT_GUIDE.md` — content model, Sanity controls and publishing behaviour.
- `DEPLOYMENT.md` — Cloudflare Worker hosting, Sanity, environment variables and release behaviour.

Read only the guide relevant to the task. Do not duplicate these documents in this file.

## Sources of truth

- Published Sanity documents are authoritative for normal portfolio content.
- Checked-in content under `src/content/` and `src/data/workData.ts` is the complete
  offline fallback and the source for non-destructive seeding. Editing fallback files
  alone does not update already-published Sanity content.
- Routine project, article, talk, CV, homepage-order and appearance changes normally
  belong in Sanity. Change schemas, mapping code or fallback content only for structural,
  recovery or seed work.
- `scripts/site/` renders every public URL (`render.ts`, one function per page type on a shared shell;
  `build.ts` writes the pages, the 404, the sitemap and `llms.txt`), fetches content (`content.ts`), applies
  the content rules (`merge.js`: row order, App Store status, the agents row's fixed copy) and fetches App
  Store facts (`fetch-app-store.ts`, written to `src/content/generated/app-store.json`; each listing carries
  its own `checked` date, set only when a lookup returns it). `src/content/worlds.ts` (named for the
  retired stage's "worlds") owns the project rows' order, links, App Store ids, the copy for rows not yet in
  Sanity and each app's plain one-line description (`plain`) used on home.
- `src/stage/` now holds only `site.css` (the one stylesheet, inlined into every page), `fonts/`
  (Bricolage Grotesque and Atkinson Hyperlegible Mono, self-hosted) and `img/` (real app icons, screenshots,
  key art and the LightScout photograph; the WebP files are resized copies of the originals in `public/`).
  They are published at `/stage/fonts` and `/stage/img`. There is no client-side code beyond a few inline
  lines per page: one drops a stale agents figure (`data-to`, the 14-day rule below), one adds `.is-drawn` to
  the How diagram when it scrolls into view. With scripts off every page is complete and in its rest state.
  The stage engine, its worlds, the client refresh from Sanity and the world fonts were removed in December
  2026; `src/worlds/vendor/` (sibling sites' loops) is no longer published but is kept untouched.
- Home's numbers are generated, never written in: "ten apps and games" is the count of listings this
  build's App Store lookup returned (left out when the lookup fails), the latest release comes from
  `app-store.json`, the merged-changes figure from `agents.json`, the newest log entry from
  `src/content/log/` and "I wrote" from the newest Sanity story.
- `src/content/generated/agents.json` holds the figure in How I build them ("127 changes merged across 8
  repositories in the 7 days to 4 Dec 2026"; the diagram draws one ring per repository). It is written
  only by `node scripts/agents/generate.mjs`, run by hand or by a scheduled job on Tom's Mac and then
  committed; the site build reads it and never runs the script. The repositories it counts are local
  configuration, not in this public repo: a JSON file at `$AGENTS_REPOS_FILE` or
  `~/.config/tommurton-site/agents-repos.json` (`{ "repositories": [...], "clones": [...] }`); the script
  exits without writing if it is missing. The output may hold counts, dates and the method sentence only:
  never a title, branch name or repository name. The build drops the figure when the file is missing,
  malformed or its window ended more than 14 days ago, and the inline script removes it client-side by its
  `data-to` date on the same rule.
- Row 06, **The agents** (`/projects/the-agents`), is no longer a project row: its content is home's
  "How I build them" section, and `/projects/the-agents` is a small page carrying the same section, the
  row's note and its story link. Its copy is `fixed` in `src/content/worlds.ts`, so `merge.js` never takes
  its name, kind, year, status or line from Sanity, even though Sanity still holds the old
  `marketing-engine` project. Its `aliases: ["marketing-engine"]` keep the Sanity story tagged with the old
  slug attached to it and make the build write a static pointer page at `/projects/marketing-engine`
  (canonical to `/projects/the-agents`, `noindex`, an immediate meta refresh and a plain link, no script;
  not in the sitemap or `llms.txt`). The checked-in fallback (`projects.ts`, `projectArticles.ts`) and the
  Studio schema keep the old id because they mirror Sanity.
- `src/content/generated/x.json` holds "Build notes on X" at the end of home's Apps chapter: the three newest
  published posts of @TomMurtonTweets as `{ generated, handle, posts: [{ date, text, url }] }`, text without
  trailing hashtags. It is written only by `node scripts/x/generate.mjs` (`--dry-run` prints instead), run by
  hand or on a schedule on Tom's Mac and committed. The source is private configuration, never in this repo:
  `$X_SOURCE_FILE` or `~/.config/tommurton-site/x-source.json`
  (`{ "posts": "<absolute path to posts.json>", "handle": "TomMurtonTweets" }`); only entries with
  `status: "published"` and a `public_url` on that account count, and nothing else from the source is
  written. On any failure it exits non-zero and leaves the file alone. The build renders the block as plain
  HTML (no embed, no X script) with its disclosure line, and drops it when the file is missing, empty or not
  exactly that shape.
- The weekly Sunday job on Tom's Mac runs only `node scripts/agents/generate.mjs`,
  `node scripts/x/generate.mjs`, `npm run build` and `npm run test:site`. Those four must keep
  working unchanged; content now refreshes only at build.
- The Agent log (`/log`) is Markdown in `src/content/log/`, never Sanity: one file per entry plus the
  standing page `_how-this-log-is-made.md`. `scripts/site/log.ts` validates every entry and fails the build
  on anything malformed; `scripts/site/markdown.ts` renders the supported Markdown subset (no dependency).
  Entries are written and published automatically by AI agents under Tom's standing approval of 5 Dec
  2026; drafts and reviews stay in the private Marketing-tool repository and never enter this public
  repo, because a pushed branch or PR here is already publication. Format, frontmatter, footnotes,
  corrections and withdrawal: `CONTENT_GUIDE.md`, "Agent log". Log pages are set in the mono face with the
  hollow ring; each entry's colophon is generated and never omitted, and footnotes sit in the right margin
  at desktop width and under their block on a phone.
- `sitemap.xml` and `llms.txt` are generated by `scripts/site/build.ts` into `dist/`; `public/robots.txt`
  is hand-written and served as is. `/about` is a real page (it no longer redirects to `/#about`); home's last chapter,
  `#about`, is a short pointer to it, so `/#about` still lands somewhere that links About me.
- `src/App.tsx` owns the `/admin` and `/designs` routes; the old gallery components under
  `src/components/site/` are no longer rendered on public URLs.
- `studio/schemaTypes/` and `studio/structure.ts` own the Studio schema and navigation.

The `/designs` directory contains deliberately preserved design experiments. The
standalone pages under `public/apps/` are independent artefacts. Do not delete, restyle
or rewrite either area unless the task explicitly includes it.

Ship a Game is a separate product at `https://shipagame.weevolve.app`. Keep the legacy
benchmark fallback for compatibility, but publish new reports in the Ship a Game
repository rather than recreating the benchmark here. Level Best product content, reference guides, support and privacy now belong at
`https://levelbest.weevolve.app`; preserve the permanent redirects from `/apps/level-best/`.
Personal portfolio/build stories remain here.

## Implementation rules

- Follow existing React, TypeScript, Sanity and CSS patterns before introducing
  abstractions or dependencies.
- Prefer the controlled design system over page-specific styling. Keep content, layout
  configuration and rendering logic separate.
- Do not add another database, authentication layer or CMS; Sanity already provides the
  private content-management system.
- Do not edit generated `dist/`, `studio/dist/` or dependency folders.
- Use British English in user-facing copy and documentation.
- Never commit tokens, passwords, private keys or local environment-file contents. Use
  `.env.example` and `studio/.env.example` as templates.
- For user-facing changes, verify desktop and mobile layouts, keyboard access, readable
  contrast, reduced motion and image alt text.
- Update the relevant guide when setup, content or deployment behaviour changes.

## Services

- Production site: `https://www.tommurton.com`
- Cloudflare Worker: `tom-murton-site` (custom domains `tommurton.com`, `www.tommurton.com`)
- Sanity project and dataset: `jbch6ec7` / `production`
- Sanity Studio: `https://tom-murton-site-admin.sanity.studio/admin`

These identifiers are not secrets. Verify current external state before changing content,
configuration or deployments.

## Validation

- All code changes: run `npm run lint`, then `npm run build` (which prints the page count) and
  `npm run test:site`. `test:site` first runs the unit tests for the log's Markdown and entry validation and
  the agents row (`scripts/site/log.test.ts`, `scripts/site/agents.test.ts`, via `tsx --test`), then
  `scripts/verify-site.mjs` checks the built `dist/`: every sitemap URL has a rendered page with a title and
  self-referencing canonical, internal links resolve, the page count is exact, every log entry is in the
  sitemap and `llms.txt` with its colophon inside its own article, and no page or generated file holds an
  email address. It also checks the moved-page pointer at `/projects/marketing-engine`, that no page shows
  "Marketing Engine" as a page title, that `x.json` holds only its allowed keys and that home shows its X
  posts with the disclosure; that no title or site-written description has an em dash, no page references
  the retired stage, every image has an alt and a size; and that home holds none of the rejected wording
  and keeps its `#about`, `#apps`, `#how`, `#marketing`, `#log` and `#writing` anchors. The count is
  `FIXED_PAGES` (25: 24 pages in the sitemap plus the one moved-page pointer; update it when a project row, a Sanity story or
  an alias is added) plus one per entry file plus the standing page, so adding a log entry never needs a
  test edit. The same run (with `scripts/site/home.test.ts`) checks that every page's top bar is exactly the
  six items, that home's three groups carry their labels, lines and exactly their apps with the main apps as
  scenes, that the WeEvolve and X row is in Apps, that every `<video>` has a poster, `preload="none"`,
  controls, `playsinline` and a size and never autoplays, and that `/about` is in the sitemap and
  `llms.txt`, links `/cv`, lists the talks and is not redirected by `_redirects`.
  `node scripts/verify-levelbest-migration.mjs` checks the `/apps/level-best/` redirects.
- Site and Studio structural changes: run `npm run build:all`.
- CMS mapping or seed changes: run `npm run cms:verify`.
- Run `npm run cms:verify:live` when the task affects live CMS behaviour and live access
  is appropriate.
- For visual changes, inspect the affected routes rather than relying on compilation alone, at desktop
  (1280, 1440, 1920) and phone (390) widths, with scripts off and with reduced motion.
  `npm run build` then `node scripts/preview-server.mjs 4609` serves `dist/` with the Worker's
  `_redirects`, `_headers`, FoldLit redirects and 404 applied (no R2 or video ranges); `npx wrangler dev` serves it with the production Worker rules
  (`_redirects`, `_headers`, `worker/index.js`).

## Publishing and deployment

Follow `DEPLOYMENT.md` and verify the destination: a generic `deploy` script is not proof
that it targets the current production host. Pushing `main` deploys the production Worker
through Cloudflare Workers Builds; other branches upload preview versions. Publishing a Sanity document can update the live site without a code deployment.

Push, preview or deploy when the requested task calls for it. Do not publish Sanity drafts,
change Cloudflare, Sanity, DNS or account settings, or merge to `main` unless the task explicitly
includes that action. Verify the resulting deployment or published content in the destination
system and report whether the work is local, pushed, previewed, deployed or published.

## Working agreements

Use a task branch; reuse an existing branch/worktree only for the same task and preserve
unrelated changes. Complete the requested scope and appropriate checks without routine
approval pauses. Keep current work in the existing tracker; update an instruction only
when this task changes its meaning or invalidates its references. Skills are optional
sources of relevant expertise, not a mandatory sequence for every change.
