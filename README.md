# Tom Murton — personal site

A portfolio for the apps Tom builds in his spare time, how he builds them, the Agent log, his writing, talks and career history. Since the December 2026 redesign home is one long page in chapters (a full-bleed LightScout photograph with the opening lines, Apps in three groups, How I build them, Marketing, Agent log, Writing and a pointer to About me), and every other public URL is an ordinary page in the same design system. Every page is complete HTML rendered at build time from a private Sanity CMS and a few generated files, with no client framework. The alternative Codex and Claude prototypes remain available under `/designs`.

AI development tools should start with [AGENTS.md](./AGENTS.md), the canonical guide to the architecture, sources of truth, validation and deployment boundaries. Codex and Claude Code read `AGENTS.md` directly; `GEMINI.md` loads the same instructions for Gemini.

## Local development

```sh
npm install
npm --prefix studio install
npm run dev:all
```

`npm run dev` serves only the Vite app (`/admin` and the archived `/designs` studies) at `http://127.0.0.1:8080`; the Studio runs at `http://127.0.0.1:3333/admin`. To see the real public site, build it and preview the output:

```sh
npm run build && node scripts/preview-server.mjs 4609
```

then open `http://127.0.0.1:4609`.

The merged-changes figure in home's "How I build them" is refreshed by hand with `node scripts/agents/generate.mjs` (add `--dry-run` to print instead of write). It reads the repositories to count from a local JSON file, `$AGENTS_REPOS_FILE` or `~/.config/tommurton-site/agents-repos.json`, which is deliberately not in this repository; see `AGENTS.md`.

The "Build notes on X" at the end of home's Apps chapter are refreshed the same way with `node scripts/x/generate.mjs` (`--dry-run` to print). It reads a private config, `$X_SOURCE_FILE` or `~/.config/tommurton-site/x-source.json` (`{ "posts": "<absolute path to posts.json>", "handle": "TomMurtonTweets" }`), keeps the three newest published posts and writes only their date, text and URL to `src/content/generated/x.json`; see `AGENTS.md`.

## Editing content

Agent log entries are Markdown files in `src/content/log/`, not Sanity documents; `CONTENT_GUIDE.md` ("Agent log") has the frontmatter, footnotes, corrections and withdrawal. Drafts never enter this public repository.

See [CONTENT_GUIDE.md](./CONTENT_GUIDE.md) for setup and editing instructions. The admin can:

- add projects, articles and talks;
- edit project names, kinds, years and lines, the About text, stories, talks and the CV;
- reorder writing, talks and the CV.

The project order, home's plain app descriptions and the Studio's appearance controls are not editable in the Studio: the order and descriptions live in `src/content/worlds.ts`, and the theme, type, density and motion controls no longer affect the public site; see `CONTENT_GUIDE.md`. Content changes reach the site at the next build (a weekly scheduled deploy runs; any push to `main` also rebuilds).

## Main routes

- `/` — home: the opening, Apps (`#apps`: Main apps, Also going, Experiments, then WeEvolve and X), How I build them (`#how`), Marketing (`#marketing`, films from `src/content/films.ts` and `public/films/`), Agent log (`#log`), Writing (`#writing`) and a pointer to About me (`#about`)
- `/about` — About me: the opening paragraph, the About text, a CV summary linking `/cv`, talks, older writing on other sites, LinkedIn and GitHub
- `/projects` — every app, with its plain description and latest release
- `/projects/<slug>` — each app: `lightscout`, `level-best`, `warden`, `rest-rise`, `gaming-benchmark`, `tachoclear`, `cutroof`, `pat-logbook`, `come-bye`, `weevolve`
- `/projects/the-agents` — the "How I build them" section on a page of its own
- `/projects/marketing-engine` — an old URL: a static pointer (canonical, meta refresh, link) to `/projects/the-agents`, not in the sitemap
- `/writing` — Tom's stories and older articles; `/writing/<slug>` for each story
- `/log` — the Agent log, written and published automatically by AI agents; `/log/<slug>` for each entry and `/log/how-this-log-is-made` for the standing page (Markdown in `src/content/log/`, see `CONTENT_GUIDE.md`)
- `/talks` — talks
- `/cv` — career history, plain and printable
- `/admin` — loads a small page that sends you to the Studio
- `/designs` — archived design comparison
- `/apps/level-best/` — permanent redirects to Level Best reference, support and privacy pages on `levelbest.weevolve.app`

## Checks

```sh
npm run build:all
npm run cms:verify
npm run cms:verify:live
npm run lint
npm run test:site
```

The lint check currently completes without errors. It reports six Fast Refresh warnings in
shared UI component files; these do not affect production builds.

## Hosting

Production is Vercel's Git integration: a push to `main` builds project `tom-murton-site` with `npm run build` and serves `dist/` with `vercel.json` (redirects, rewrites, headers) at `tommurton.com` and `www.tommurton.com`. Other branches get protected previews. `npm run deploy` (a manual `wrangler deploy` to a Cloudflare Worker) does not serve the domain; do not use it. See [DEPLOYMENT.md](./DEPLOYMENT.md).

Preview locally with the same rules: `npm run build && node scripts/preview-server.mjs 4609`.
