# Site admin and content guide

The public site is a long home page in chapters plus ordinary pages for each app, story and log entry (December 2026 redesign, direction C). Its normal editing interface is a private Sanity Studio, while the alternative Codex and Claude designs remain unchanged under `/designs`. Every change reaches the site at the next build: there is no client refresh.

## What the Studio still controls, and what it no longer does

Still editable and used: project names, kinds, years and summaries (each project page's line), project links, the homepage about text (shown on `/about`, as written; its first sentence is home's pointer to About me), stories and their bodies, articles, talks, the CV and collection order for writing, talks and the CV.

No longer used by the public site: the hero headline, accent, introduction and eyebrow; the homepage writing, talks and about titles; the collection page titles and introductions for projects, writing and talks; theme colours, type scale, density, card height, corners, grid gaps, hero backdrop, motion, homepage project rows and artwork presets. The project order, links and each app's plain one-line description on home (`plain`) live in `src/content/worlds.ts`. A project's status and fact line come from the App Store lookup at build whenever the project has a listing, whatever the CMS says.

Fixed in code, whatever the Studio says:

- Home's wording is Tom's (recorded in the Marketing-tool repository, `docs/site-refresh-2026-12/tommurton/directions/c/COPY.md`) and lives in `scripts/site/render.ts`: the opening lines and paragraph, the chapter headings and lines, and the footer. Write any new line in the same plain first-person voice, without slogans or em dashes. `npm run test:site` fails if home shows the design mock's rejected slogans.
- The role under the name ("Product manager") is set in `scripts/site/render.ts` (`role`), for every page and the CV. The Studio's descriptor is not shown.
- Home's counts are generated at build: "ten apps and games" is the number of listings this build's App Store lookup returned (if the lookup fails, the sentence and the caption are left out rather than showing a stale count), the latest release comes from `src/content/generated/app-store.json`, the newest Agent log entry from `src/content/log/` and "I wrote" from the newest story.
- Row 06, **The agents**, is fixed in `src/content/worlds.ts`: its name, kind, year, status, line, fact and note never come from Sanity, even though Sanity still holds the old **Marketing Engine** project. Editing or republishing that Sanity record changes nothing on the public site. Its content is home's "How I build them" section, and `/projects/the-agents` carries the same section with the story linked to it ("Trying to make AI app videos without the AI slop"). The old URL `/projects/marketing-engine` is a static pointer to `/projects/the-agents`.
- The figure in "How I build them" comes from `src/content/generated/agents.json` (see `ARCHITECTURE.md`), not from Sanity, and is dropped once its window ended more than 14 days ago. The repositories it counts live in a local config file, not in this repo.
- **Build notes on X** (at the end of home's Apps chapter, beside WeEvolve and X) come from `src/content/generated/x.json`, written by `node scripts/x/generate.mjs` from a private config (see `ARCHITECTURE.md`), not from Sanity: each post's date, its first sentence and a link to it, then the profile link and the line "These posts are drafted by Tom's agents in his voice and go out under his standing approval." The block and its disclosure always appear together, and disappear together when the file is missing or empty.
- Home's apps sit in Tom's three groups (`appGroups` in `src/content/worlds.ts`: Main apps, Also going, Experiments, with his line for each). Move an app between groups there; the build and `npm run test:site` follow it. The main apps get large scenes built from real screenshots in `src/stage/img/shots/`.
- **Marketing** films are listed in `src/content/films.ts` (source, poster, size, one plain caption) with the files in `public/films/`, each under about 4 MB. They play only when pressed: no autoplay, nothing loads before. An empty list shows the section's text alone.
- `/about` shows every talk from the talks collection and the first five CV roles (titles and years only, no employer); `/talks` and `/cv` keep the full lists.
- Project pages can link directly to a guide on the product site. Set `guide` in `src/content/worlds.ts` with the link text and URL.
- Each project page whose fact line comes from the App Store shows "Store facts checked" with the date its own listing was last returned by a lookup; a listing a lookup did not return keeps its old facts and old date.

TachoClear, CutRoof, PAT Logbook, Come Bye and WeEvolve are not yet Sanity records; their copy is in `src/content/worlds.ts` (`fallback`). Once a Sanity project with the same slug is published and added to the projects collection, Sanity's copy wins.

## Agent log

`/log` is a dated record written and published automatically by AI agents, under Tom's standing approval of 5 December 2026. It is not Tom's writing: it never feeds "Wrote", and every entry says so. It lives in this repository, not in Sanity.

**Drafts never enter this repository.** It is public, so a pushed branch or an open pull request is already publication. Drafting, the cross-company review and the records (`channels/tommurton/log.json`) stay in the private Marketing-tool repository; only the approved text is committed here.

**Files.** One Markdown file per entry in `src/content/log/`, named with its id first (`L003-short-name.md`). The standing page is `src/content/log/_how-this-log-is-made.md` and renders at `/log/how-this-log-is-made`; it is not numbered and not in the dated list. No other file may start with `_`.

**Frontmatter** (every field required unless marked; unknown fields fail the build):

```
---
id: L003                    # L and three or more digits; unique; the file name starts with it
slug: short-name            # lower-case words and hyphens; unique; the URL is /log/<slug>
format: decision            # week | month | decision | what-broke
title: ...
summary: one sentence, used on the index and in the meta description
published: 2026-12-08
sources_checked: 2026-12-07
author: Claude (Anthropic)
reviewer: Sol (OpenAI)
status: published           # published | withdrawn
withdrawn: 2026-12-09       # only when withdrawn
withdrawn_reason: ...       # only when withdrawn
corrections:                # optional
  - 2026-12-09: what changed
---
```

Dates are real days as `YYYY-MM-DD`. A ` # comment` after a value is ignored, except in the free-text fields (title, summary, author, reviewer, withdrawn_reason), which keep any `#`; quote a value with `"..."` if in doubt. The colophon under every title is generated from these fields and cannot be left out: "Agent log · automated. Written by {author} from Tom's build records; reviewed by {reviewer}. Published {published}; sources checked {sources_checked}. Tom sets the rules and can pull any entry, but did not write this one."

**Body.** A Markdown subset: paragraphs, `##` and `###` headings, `*em*`, `**strong**`, `` `code` ``, links to `https://`, `http://` or a site path, one-level `-` and `1.` lists, `>` blockquotes and pipe tables with a `| --- |` separator row. Anything else (a `#` heading, raw HTML, code fences, nested lists, a `mailto:` or other link) fails the build. So does an email address anywhere in the file.

**Notes and sources** are standard footnotes: `[^1]` in the text and `[^1]: the note` on its own line (continue a long note on lines indented by two spaces). At desktop width each note sits in the right-hand margin beside the paragraph, list or table that cites it, stacking under the one before it; on a phone it falls directly under that block. A footnote with no definition, a definition never cited, or a note that cites another note fails the build.

**Correct an entry:** edit the text and add a dated line under `corrections:` saying what changed. Corrections show as a dated list at the foot of the entry and update the sitemap's `lastmod`.

**Withdraw an entry:** set `status: withdrawn` and add `withdrawn:` (the date) and `withdrawn_reason:`. The page then shows only the title, the colophon's dates and "Withdrawn on <date>: <reason>", and the entry stays in the index marked withdrawn. Its body is no longer rendered anywhere, and may be deleted from the file; it stays in Git history, because the repository is public. Never delete the file or reuse its id or slug.

**Checks.** `npm run build` fails on a malformed entry, a duplicate id or slug, or a missing standing page. `npm run test:site` checks every entry page for its colophon, its place in the sitemap and `llms.txt`, and the absence of email addresses. Home shows the newest published entry with its colophon and the next few by title; `/log` lists them all.

## Start the site and admin

Install both sets of dependencies once:

```sh
npm install
npm --prefix studio install
```

Then start both applications:

```sh
npm run dev:all
```

- Vite app (only `/admin` and the archived `/designs` studies): `http://127.0.0.1:8080`
- Admin (the Studio): `http://127.0.0.1:3333/admin`
- `http://127.0.0.1:8080/admin` loads a small page that sends you to the local admin.

The Vite dev server does not render the public site: its public routes show a note. To see the real site, run `npm run build && node scripts/preview-server.mjs 4609` and open `http://127.0.0.1:4609`.

The deployed equivalents are `https://tommurton.com` and `https://tom-murton-site-admin.sanity.studio/admin`.

## First-time Sanity setup

The Studio uses the account-owned **Tom Murton — Personal Site** Sanity project (`jbch6ec7`) and its public `production` dataset. The project ID is configured in the app and Studio files; no private token is needed for the published public site.

Sign in once:

```sh
npm run cms:login
```

Check the migration without changing anything:

```sh
npm run cms:seed
```

Import only missing portfolio records:

```sh
npm run cms:seed:apply
```

The import currently prepares 31 deterministically named portfolio documents. It uses Sanity's `--missing` mode: existing documents are skipped, not replaced. After the three required settings documents exist, the public site automatically starts using Sanity. Until then, it continues to use the complete checked-in content.

## What can be controlled in the admin

### Homepage

Home's structure, order and wording are set in code (`scripts/site/render.ts`, `src/content/worlds.ts`), not in Sanity. From **Homepage** only the about text still appears (on `/about`). Section order, visibility, featured items, project rows, the hero fields and section titles no longer change the public site.

### Projects, writing, talks and CV

Each collection has its own documents. Add, edit or archive entries there. **Collection pages** controls the drag-and-drop order of writing, talks and the CV, and the CV's eyebrow, title and introduction; the project order is set in `src/content/worlds.ts`.

Project statuses use a controlled set: **Shipped**, **Live**, **Launch-staged**, **Building**,
**Testing**, **Running** and **Internal**. Use **Launch-staged** when the build and store
material exist but account or submission work still prevents a public release.

When a hosted writing item has **Related portfolio project** set, its project card automatically shows a primary **Read the story** link. The project's own external link remains available as a secondary action.

New projects can use an uploaded image with a focal point and accessibility description. The initial projects retain their bespoke artwork presets, including Level Best.

### Appearance and navigation

Open **Site settings & appearance** to edit:

- name and homepage hero headline, accent and introduction (the descriptor and the hero eyebrow are no longer shown: see "Fixed in code" above);
- primary navigation and social links, including their order;
Of the Studio's other appearance controls (background, surface, text, accent and divider colours, type scale, density, card height, corners, grid gap, hero backdrop and motion intensity), none changes the public site any more. They are kept for the archived `/designs` studies and for recovery. Only name, the hero headline, accent and introduction, navigation and social links apply.

## Publishing behaviour

Sanity keeps drafts until **Publish** is pressed. A published edit appears on the public site at the next build: the weekly scheduled deploy, or any push to `main`. There is no client refresh from Sanity's CDN any more (it was retired with the stage in December 2026), so previews and production show exactly what the last build rendered. The public site is static HTML, so the Studio's Presentation view does not show unpublished draft text.

`npm run cms:publish:worlds` prints the changes that would bring the project records in line with
the ten project rows of the November 2026 build; `npm run cms:publish:worlds:apply` publishes them (see `DEPLOYMENT.md`). Come Bye, added in December, is not in that script: its copy lives in `src/content/worlds.ts`.

## Local fallback

The checked-in fallback remains useful for offline development and recovery:

| Change | Fallback file |
| --- | --- |
| Projects | `src/content/projects.ts` |
| Homepage composition | `src/content/homepage.ts` |
| Articles and talks | `src/content/writing.ts` |
| Identity, links and theme | `src/content/site.ts` |
| Career history | `src/data/workData.ts` |
| Collection introductions | `src/content/collections.ts` |

Once Sanity is populated, editing those files does not override published CMS content. They are a safety net and the source for a fresh non-destructive seed.

## Configuration

Copy `.env.example` to `.env.local` only when overriding defaults. The Studio preview URL can likewise be set from `studio/.env.example`.

The deployed editor is `https://tom-murton-site-admin.sanity.studio/admin`. The public site's `/admin` route loads a small page that sends you there. The public site is served by a Cloudflare Worker (see `DEPLOYMENT.md`); the private editor uses Sanity's included Studio hosting.

## Checks before publishing code

```sh
npm run lint
npm run build:all
npm run cms:verify
npm run cms:verify:live
npm run test:site
```

`npm run test:site` checks the built `dist/` (see `ARCHITECTURE.md`). Then inspect `/`, a project page, a story, `/log`, a log entry, `/writing` and `/cv` at desktop and phone widths: `node scripts/preview-server.mjs 4609` serves `dist/` with the Worker's `_redirects`, `_headers` and FoldLit rules applied.
`npm run lint` completes without errors; it retains six non-blocking Fast Refresh warnings in shared UI component files.
