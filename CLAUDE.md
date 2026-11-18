# school: one study site for every course week

Dot (the user's ChatGPT agent) sends course materials and asks for weeks to be added or changed. You build the
pages here, check them, commit and deploy. Dot never touches this code or the deploy.
Saved answers go to the site's Neon database on purpose: Dot reads them to make review material (Dot's read access to Neon is
not set up yet). Don't hide or encrypt them.

## Layout

```
site/                       the website's sources, in TypeScript: pages name their .ts files (<script src="week.ts">)
  index.html                landing page, built from courses.ts (home.ts)
  login.html                sign in (name and password; login.ts)
  courses.ts                courses and weeks; the rail's course/week switcher and the landing page read it
  core/                     shared by every week; don't copy any of it into a week
    app.ts                  engine: routing, rail, switcher, quick checks, quiz, problems, hints, solutions, saving
    grader.ts               every answer type (exact math, Big-O, output, yes/no, …); see the header for types
    store.ts                saved answers: localStorage + PUT/GET /api/state/<course>/<week>; the rail's sign-in line
    content.ts, api.ts      types only: content shapes several weeks' sims share, and the API as the browser sees it
    base.css fonts/ katex/  house style (CSE 332 week 2 purple), Fraunces/Public Sans/JetBrains Mono, KaTeX
  <course>/<week>/          one folder per week, e.g. cse332/w03/
    index.html              the content
    week.css                this week's widget styles (base.css tokens only)
    week.ts                 this week's widgets: window.WEEK.widgets = function (api) { … }
    keys.ts / sim.ts / …    optional: answer keys kept out of the markup, simulators
materials/<course>/<week>/  raw course files + text/ (made by tools/ingest.sh)
checks/<course>/<week>/     verify.ts: answers checked against real code (javac, brute force)
server/app.ts               the API: sign-in, sign-out, saved answers (merge + compare-and-swap); tests/save.test.ts
server/db.ts, schema.sql    the database: Neon in production, PGlite on this machine
api/index.ts, vercel.json   Vercel's entry for /api/* and its routing
tools/build.ts              builds dist/, the deployed site: site/ with each .ts compiled to .js (`bun run build`)
tools/serve.ts              the site on this machine, saving included (`bun dev`); compiles each .ts on request
tools/db.ts                 users and the schema: setup, add-user, list-users, import
tests/check.ts              one browser check for the whole site (builds and typechecks first)
```

## TypeScript

Everything is TypeScript, checked strictly (`bun run typecheck`, which `bun check` also runs). Bun runs the server,
tools, tests and checks directly. `site/` holds only sources, and pages name the `.ts` files. `bun dev` compiles a
`.ts` to JavaScript in memory each time a page asks for it. `bun run build` writes `dist/` (not committed): `site/`
copied, each `.ts` compiled to a `.js`, and the pages' script tags pointed at those. `bun check` and the deploy build
it first; `bun check` loads its pages from `dist/`, so it tests what ships. `dist/` also works from file://.

Each site `.ts` builds to a classic script, so files share values only through globals (`window.WEEK`, a sim such as
`window.W5Sim`): a site file may `import type` from another, never import a value. A sim declares its global
(`declare global { var W5Sim: … }`) and its name must differ from every other week's, since one typecheck covers all
weeks. Shapes several weeks use go in `core/content.ts`; answer-spec types are in `core/grader.ts`. Checks import a
week's `.ts` files directly (`import { W5Sim } from "../../../site/cse331/w05/sim.ts"`); `checks/week-config.ts` runs
a `week.ts` for its keys, and `checks/tracer.ts` types what the CSE 331 Tracer.java prints.

## Adding or updating a week

One Claude thread does the whole build (it may use one subagent per course). Don't put a coordinator agent in front of
it. Adding to a week that already exists is the same job: add the new sessions to its `index.html` in place.

1. `tools/ingest.sh <zip or folder> <course> <week>` puts the files in `materials/<course>/<week>/` and text copies in
   `text/`. If the materials are on the course website instead of in a zip, download them into a folder first and
   run the script on it; record each URL in `materials/<course>/<week>/sources.json`. Read `text/`. Open a PDF or
   slide image only when its text is garbled.
2. Use the `course-teaching-site` skill for what the pages contain and how they look. Start from the course's
   previous week: copy its `index.html` as the shape and replace the content. Write the week's scripts as `week.ts`,
   `keys.ts`, `sim.ts`; the page's script tags name those `.ts` files.
3. Add the week to `site/courses.ts` (`posted: true`).
   Every lecture and section gets the full set from the skill, not a summary: modules with quick checks, and one
   practice page of answerable problems with hints and solutions. A quicker or narrower pass may trim widgets, never
   the practice page.
4. Check:
   - Every computed answer against ground truth in `checks/<course>/<week>/verify.ts` (run the lecture's code,
     brute-force counts). Run it: `bun checks/<course>/<week>/verify.ts`.
   - `bun check <course>/<week>` (run `bun install` once). It builds the site, typechecks the repo, loads every page
     at desktop and phone size, answers every item with its key and with a wrong answer, and checks saving.
   - Look at the new pages once at the end (desktop 1280×800, phone 390×844).
5. Commit, then deploy (below).

Keep it simple. New behavior that every week needs goes in `core/` once. A week only adds content and its own
widgets. Don't add per-week stores, graders, test harnesses, export bundles or integration docs.

## Running it locally

`bun dev` serves `site/` at http://localhost:8400/ straight from disk, compiling each `.ts` as it is asked for, so an
edit shows on the next reload with no deploy. `/api/*` runs the same `server/app.ts` as live, on the same Neon database (`DATABASE_URL`, which Bun loads
from `.env.local`). So answers saved locally land in the real database, the one the live site and Dot use, under the
account you sign in with. The startup line says which database it uses.

`bun dev --local` uses a scratch PGlite database in `.scratch/pglite` instead (also the fallback when `DATABASE_URL`
is unset); its first run adds the user dev / dev. `bun test` and `bun check` never touch Neon.

Users: `bun tools/db.ts invite <name>` prints a one-time link, good for a week, where that person chooses their own
password (a new account, or a password reset); send it to them. `add-user <name>` sets a password directly (it asks
for it). `list-users` lists them. Add `--local` for the PGlite database (stop `bun dev --local` first).

## Deploying

`bun check` first: it is what checks the pages. Then, from the repo root, `vercel deploy --prod`. Vercel runs the
build (`bun tools/build.ts`, from `vercel.json`), serves `dist/` and sends `/api/*` to `api/index.ts`. After changing
`server/schema.sql`, run `bun tools/db.ts setup` before the deploy.

Live site: https://cse-study-pigfy.vercel.app (Vercel project `cse-study`, Neon database `cse-study` through the Vercel integration)
