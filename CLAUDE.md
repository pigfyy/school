# school: one study site for every course week

Dot (the user's ChatGPT agent) sends course materials and asks for weeks to be added or changed. You build the
pages here, check them, commit and deploy. Dot never touches this code or the deploy.
Saved answers go to the site's Neon database on purpose: Dot reads them to make review material (Dot's read access to Neon is
not set up yet). Don't hide or encrypt them.

## Layout

```
site/                       the website, served as-is (no build step; also works from file://)
  index.html                landing page, built from courses.js
  login.html                sign in (name and password)
  courses.js                courses and weeks; the rail's course/week switcher and the landing page read it
  core/                     shared by every week; don't copy any of it into a week
    app.js                  engine: routing, rail, switcher, quick checks, quiz, problems, hints, solutions, saving
    grader.js               every answer type (exact math, Big-O, output, yes/no, …); see the header for types
    store.js                saved answers: localStorage + PUT/GET /api/state/<course>/<week>; the rail's sign-in line
    base.css fonts/ katex/  house style (CSE 332 week 2 purple), Fraunces/Public Sans/JetBrains Mono, KaTeX
  <course>/<week>/          one folder per week, e.g. cse332/w03/
    index.html              the content
    week.css                this week's widget styles (base.css tokens only)
    week.js                 this week's widgets: window.WEEK.widgets = function (api) { … }
    keys.js / sim.js / …    optional: answer keys kept out of the markup, simulators
materials/<course>/<week>/  raw course files + text/ (made by tools/ingest.sh)
checks/<course>/<week>/     verify.mjs: answers checked against real code (javac, brute force)
server/app.mjs              the API: sign-in, sign-out, saved answers (merge + compare-and-swap); tests/save.test.mjs
server/db.mjs, schema.sql   the database: Neon in production, PGlite on this machine
api/index.mjs, vercel.json  Vercel's entry for /api/* and its routing
tools/serve.mjs             the site on this machine, saving included (`bun dev`)
tools/db.mjs                users and the schema: setup, add-user, list-users, import
tests/check.mjs             one browser check for the whole site
```

## Adding or updating a week

One Claude thread does the whole build (it may use one subagent per course). Don't put a coordinator agent in front of
it. Adding to a week that already exists is the same job: add the new sessions to its `index.html` in place.

1. `tools/ingest.sh <zip or folder> <course> <week>` puts the files in `materials/<course>/<week>/` and text copies in
   `text/`. If the materials are on the course website instead of in a zip, download them into a folder first and
   run the script on it; record each URL in `materials/<course>/<week>/sources.json`. Read `text/`. Open a PDF or
   slide image only when its text is garbled.
2. Use the `course-teaching-site` skill for what the pages contain and how they look. Start from the course's
   previous week: copy its `index.html` as the shape and replace the content.
3. Add the week to `site/courses.js` (`posted: true`).
   Every lecture and section gets the full set from the skill, not a summary: modules with quick checks, and one
   practice page of answerable problems with hints and solutions. A quicker or narrower pass may trim widgets, never
   the practice page.
4. Check:
   - Every computed answer against ground truth in `checks/<course>/<week>/verify.mjs` (run the lecture's code,
     brute-force counts). Run it: `bun checks/<course>/<week>/verify.mjs`.
   - `bun check <course>/<week>` (run `bun install` once). It loads every page at desktop and
     phone size, answers every item with its key and with a wrong answer, and checks saving.
   - Look at the new pages once at the end (desktop 1280×800, phone 390×844).
5. Commit, then deploy (below).

Keep it simple. New behavior that every week needs goes in `core/` once. A week only adds content and its own
widgets. Don't add per-week stores, graders, test harnesses, export bundles or integration docs.

## Running it locally

`bun dev` serves `site/` at http://localhost:8400/ straight from disk, so an edit shows on the next reload with no
deploy. `/api/*` runs the same `server/app.mjs` as live, on the same Neon database (`DATABASE_URL`, which Bun loads
from `.env.local`). So answers saved locally land in the real database, the one the live site and Dot use, under the
account you sign in with. The startup line says which database it uses.

`bun dev --local` uses a scratch PGlite database in `.scratch/pglite` instead (also the fallback when `DATABASE_URL`
is unset); its first run adds the user dev / dev. `bun test` and `bun check` never touch Neon.

Users: `bun tools/db.mjs invite <name>` prints a one-time link, good for a week, where that person chooses their own
password (a new account, or a password reset); send it to them. `add-user <name>` sets a password directly (it asks
for it). `list-users` lists them. Add `--local` for the PGlite database (stop `bun dev --local` first).

## Deploying

`bun check` first: it is what checks the pages. Then, from the repo root, `vercel deploy --prod`. There is no build
step. Vercel serves `site/` as-is and sends `/api/*` to `api/index.mjs`. After changing `server/schema.sql`, run
`bun tools/db.mjs setup` before the deploy.

Live site: https://cse-study-pigfy.vercel.app (Vercel project `cse-study`, Neon database `cse-study` through the Vercel integration)
