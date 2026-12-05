# Personal site repository guide

This is Tom Murton's public portfolio. The public site is static HTML rendered at build
time (`scripts/site/`) from published Sanity content, upgraded by a small framework-free
script into the stage: one index of projects and one stage whose worlds are each product's
own hero loop, joined by a travelling dot. Writing, talks and the CV are supporting
collections. React and Vite now serve only `/admin` and the archived `/designs` studies. A private Sanity Studio in `studio/` manages published content
and appearance. The audience is prospective employers and collaborators assessing Tom
through concrete work, outcomes and clear product judgement. Never invent experience or
results to strengthen the story.

Inspect `git status` before editing. Preserve unrelated or untracked work and stage only
files belonging to the task.

## Read on demand

- `README.md` — product structure, routes and local setup.
- `CONTENT_GUIDE.md` — content model, Sanity controls and publishing behaviour.
- `DEPLOYMENT.md` — Vercel, Sanity, environment variables and release behaviour.

Read only the guide relevant to the task. Do not duplicate these documents in this file.

## Sources of truth

- Published Sanity documents are authoritative for normal portfolio content.
- Checked-in content under `src/content/` and `src/data/workData.ts` is the complete
  offline fallback and the source for non-destructive seeding. Editing fallback files
  alone does not update already-published Sanity content.
- Routine project, article, talk, CV, homepage-order and appearance changes normally
  belong in Sanity. Change schemas, mapping code or fallback content only for structural,
  recovery or seed work.
- `scripts/site/` renders every public URL (`render.ts`, `build.ts`), fetches content
  (`content.ts`) and App Store facts (`fetch-app-store.ts`, written to
  `src/content/generated/app-store.json`; each listing carries its own `checked` date, set only
  when a lookup returns it). `src/content/worlds.ts` owns the index order,
  world colours, captions and the copy for rows not yet in Sanity.
- `src/content/generated/agents.json` holds the count behind home's "Agents" line. It is written
  only by `node scripts/agents/generate.mjs`, run by hand or by a scheduled job on Tom's Mac and
  then committed; the site build reads it and never runs the script. The repositories it counts are
  local configuration, not in this public repo: a JSON file at `$AGENTS_REPOS_FILE` or
  `~/.config/tommurton-site/agents-repos.json` (`{ "repositories": [...], "clones": [...] }`); the
  script exits without writing if it is missing. The output may hold counts, dates and the method
  sentence only: never a title, branch name or repository name. The build drops the line when the
  file is missing, malformed or its window ended more than 14 days ago, and `stage.js` hides it
  client-side by the line's `data-to` date on the same rule.
- Row 06 is **The agents** (`/projects/the-agents`, world `src/stage/worlds/the-agents.js`): the review
  pipeline, BUILD / REVIEW / SHIP, with the dot as the work waiting at Review. It replaced Marketing Engine
  in December 2026. Its copy is `fixed` in `src/content/worlds.ts`, so `merge.js` never takes its name,
  kind, year, status or line from Sanity, at the build or in the client refresh, even though Sanity still
  holds the old `marketing-engine` project. Its `aliases: ["marketing-engine"]` keep the Sanity story tagged
  with the old slug linked from the row (`worldFor()` in `merge.js`) and make the build write a static
  pointer page at `/projects/marketing-engine` (canonical to the new URL, `noindex`, an immediate meta
  refresh and a plain link, no script; not in the sitemap or `llms.txt`). The world's dated figures under
  its fact line come from `agents.json` (same 14-day rule, dropped client-side too) and the log (published
  entries; the newest named as the work that shipped). Every log sheet opens over this world:
  `LOG_WORLD` in `scripts/site/render.ts` is the one switch. The checked-in fallback (`projects.ts`,
  `projectArticles.ts`) and the Studio schema keep the old id because they mirror Sanity.
- `src/content/generated/x.json` holds About's "Build notes on X": the three newest published posts of
  @TomMurtonTweets as `{ generated, handle, posts: [{ date, text, url }] }`, text without trailing hashtags.
  It is written only by `node scripts/x/generate.mjs` (`--dry-run` prints instead), run by hand or on a
  schedule on Tom's Mac and committed. The source is private configuration, never in this repo:
  `$X_SOURCE_FILE` or `~/.config/tommurton-site/x-source.json`
  (`{ "posts": "<absolute path to posts.json>", "handle": "TomMurtonTweets" }`); only entries with
  `status: "published"` and a `public_url` on that account count, and nothing else from the source is
  written. On any failure it exits non-zero and leaves the file alone. The build renders the block as plain
  HTML (no embed, no X script) with its disclosure line, and drops it when the file is missing, empty or not
  exactly that shape. `refresh.js` never touches an element inside `[data-x]`, as with `[data-log]`.
- The Agent log (`/log`) is Markdown in `src/content/log/`, never Sanity: one file per entry plus the
  standing page `_how-this-log-is-made.md`. `scripts/site/log.ts` validates every entry and fails the build
  on anything malformed; `scripts/site/markdown.ts` renders the supported Markdown subset (no dependency).
  Entries are written and published automatically by AI agents under Tom's standing approval of 5 Dec
  2026; drafts and reviews stay in the private Marketing-tool repository and never enter this public
  repo, because a pushed branch or PR here is already publication. Format, frontmatter, footnotes,
  corrections and withdrawal: `CONTENT_GUIDE.md`, "Agent log". `refresh.js` must never touch an element
  inside `[data-log]`.
- `src/stage/` is the browser code and stylesheet: `stage.js` (engine), `merge.js` (shared
  content rules, also used by the build), `refresh.js` (client refresh from Sanity's CDN) and
  `worlds/` (one module per world). Sibling sites' loops are vendored, unedited, in
  `src/worlds/vendor/` with their sources in `SOURCES.json`; its README has the re-vendoring procedure.
  `sitemap.xml` and `llms.txt` are generated by `scripts/site/build.ts` into `dist/`; `public/robots.txt`
  is hand-written and served as is.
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
- Vercel project: `tom-murton-site`
- Sanity project and dataset: `jbch6ec7` / `production`
- Sanity Studio: `https://tom-murton-site-admin.sanity.studio/admin`

These identifiers are not secrets. Verify current external state before changing content,
configuration or deployments.

## Validation

- All code changes: run `npm run lint`, then `npm run build` (which prints the page and world counts)
  and `npm run test:site`. `test:site` first runs the unit tests for the log's Markdown and entry
  validation (`scripts/site/log.test.ts`, via `tsx --test`), then `scripts/verify-site.mjs` checks the
  built `dist/`: every sitemap URL has a rendered page with a title and self-referencing canonical,
  internal links resolve, the page count is exact, every log entry is in the sitemap and `llms.txt` with
  its colophon, and no log page holds an email address. It also checks the moved-page pointer at
  `/projects/marketing-engine`, that no page shows "Marketing Engine" as a row or page title, that no file in
  `src/content/generated/` holds an email address and that `x.json` holds only its allowed keys; the unit
  tests in `scripts/site/agents.test.ts` feed `merge()` hostile Sanity rows at both slugs. The count is
  `FIXED_PAGES` (24 at the time of writing: 22 pages plus `/log`, all in the sitemap, plus the one moved-page
  pointer, which is not; update it when a world, a Sanity story or an alias is added) plus one per entry
  file plus the standing page, so adding a log entry never needs a test edit. `node scripts/verify-levelbest-migration.mjs` checks the `/apps/level-best/`
  redirects.
- Site and Studio structural changes: run `npm run build:all`.
- CMS mapping or seed changes: run `npm run cms:verify`.
- Run `npm run cms:verify:live` when the task affects live CMS behaviour and live access
  is appropriate.
- For visual changes, inspect the affected routes rather than relying on compilation alone.
  `npm run build` then `node scripts/preview-server.mjs 4609` serves `dist/` with the
  `vercel.json` redirects, rewrites and 404 applied. Review aids: `?w=<world>&t=<seconds>`
  freezes a world, `?sheet=writing|log|about` opens a sheet (`talks` too once there is a second talk;
  until then it sends you to `/talks`), `?static=1` skips the CMS refresh.

## Publishing and deployment

Follow `DEPLOYMENT.md` and verify the destination: a generic `deploy` script is not proof
that it targets the current production host. Pushing `main` creates a production Vercel
deployment; other branches create protected previews. Publishing a Sanity document can update the live site without a code deployment.

Push, preview or deploy when the requested task calls for it. Do not publish Sanity drafts,
change Vercel, Sanity, DNS or account settings, or merge to `main` unless the task explicitly
includes that action. Verify the resulting deployment or published content in the destination
system and report whether the work is local, pushed, previewed, deployed or published.

## Working agreements

Use a task branch; reuse an existing branch/worktree only for the same task and preserve
unrelated changes. Complete the requested scope and appropriate checks without routine
approval pauses. Keep current work in the existing tracker; update an instruction only
when this task changes its meaning or invalidates its references. Skills are optional
sources of relevant expertise, not a mandatory sequence for every change.
