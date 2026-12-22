# Personal site repository guide

Tom Murton's public portfolio, for prospective employers and collaborators assessing Tom through
concrete work, outcomes and clear product judgement. Static HTML rendered at build time
(`scripts/site/`) from published Sanity content and a few generated files. This repository is
public: a pushed branch or pull request is already publication.

## Read before you start

| When you are about to | Read |
|---|---|
| Set up locally, or find a route | [README.md](README.md) |
| Change the build, pages, home's groups or tests; refresh or publish the agents or X feeds; handle their private source files | [ARCHITECTURE.md](ARCHITECTURE.md) |
| Edit content, Sanity schemas or the Agent log | [CONTENT_GUIDE.md](CONTENT_GUIDE.md) |
| Deploy, or change hosting or environment variables | [DEPLOYMENT.md](DEPLOYMENT.md) |

Update the relevant guide when setup, content or deployment behaviour changes.

## Copy

Never invent experience or results to strengthen the story.

Copy is in Tom's own plain voice: first person, short sentences, no slogans, no three-beat or paired
lines, no selling, no em dashes, British English, no employer named outside the CV and no personal
email address. The wording Tom chose is recorded in the Marketing-tool repository
(`docs/site-refresh-2026-12/tommurton/directions/c/COPY.md`); write any new line the same way.
`scripts/verify-site.mjs` fails if home shows any of the mock's rejected slogans.

## Rules

- Published Sanity documents are authoritative for normal portfolio content. Checked-in files under
  `src/content/` and `src/data/workData.ts` are the fallback, for structural,
  recovery or seed work; editing them does not update Sanity. Home's order and wording live in code
  ([CONTENT_GUIDE.md](CONTENT_GUIDE.md) lists what the Studio still controls).
- Home's numbers are generated, never written in. `src/content/generated/` is written only by its
  scripts, and the weekly Sunday job's four commands must keep working unchanged
  ([ARCHITECTURE.md](ARCHITECTURE.md)).
- Agent log drafts and reviews never enter this repository.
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

The `/designs` directory contains deliberately preserved design experiments. The
standalone pages under `public/apps/` are independent artefacts. Do not delete, restyle
or rewrite either area unless the task explicitly includes it.

Ship a Game is a separate product at `https://shipagame.weevolve.app`. Keep the legacy
benchmark fallback for compatibility, but publish new reports in the Ship a Game
repository rather than recreating the benchmark here. Level Best product content, reference guides, support and privacy now belong at
`https://levelbest.weevolve.app`; preserve the permanent redirects from `/apps/level-best/`.
Personal portfolio/build stories remain here.

## Checks

- All code changes: `npm run lint`, then `npm run build` and `npm run test:site`.
- Site and Studio structural changes: run `npm run build:all`.
- CMS mapping or seed changes: run `npm run cms:verify`.
- Run `npm run cms:verify:live` when the task affects live CMS behaviour and live access
  is appropriate.
- User-facing changes: inspect the affected routes at 1280, 1440, 1920 and 390 px, with scripts off and
  with reduced motion, plus keyboard access, readable contrast and image alt text.
  `npm run build` then `node scripts/preview-server.mjs 4609` serves `dist/`.

## Services

- Production site: `https://www.tommurton.com`
- Cloudflare Worker: `tom-murton-site` (custom domains `tommurton.com`, `www.tommurton.com`)
- Sanity project and dataset: `jbch6ec7` / `production`
- Sanity Studio: `https://tom-murton-site-admin.sanity.studio/admin`

These identifiers are not secrets. Verify current external state before changing content,
configuration or deployments.

## Publishing

Follow `DEPLOYMENT.md` and verify the destination: a generic `deploy` script is not proof
that it targets the current production host. Pushing `main` deploys the production Worker
through Cloudflare Workers Builds; other branches upload preview versions. Publishing a Sanity document can update the live site without a code deployment.

Push, preview or deploy when the requested task calls for it. Do not publish Sanity drafts,
change Cloudflare, Sanity, DNS or account settings, or merge to `main` unless the task explicitly
includes that action. Verify the resulting deployment or published content in the destination
system and report whether the work is local, pushed, previewed, deployed or published.
