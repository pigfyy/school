---
name: course-teaching-site
description: Add or update a course week on the shared study site (site/<course>/<week>/) from that week's raw course materials (lecture notes, slides, section handouts, readings). Use when given a course-materials zip or folder, or asked to add, change or fix a week's pages.
---

# Course week pages

The repo's `CLAUDE.md` has the layout, the commands and the deploy step. This skill covers what a week's pages
contain and how they look. All the machinery (routing, rail, course/week switcher, quick checks, quiz, problems,
hints, solutions, grading, saving) is already in `site/core/`. A week is content plus its own widgets.

## 1. Read first, scope exactly

- Run `tools/ingest.sh` and read everything in `materials/<course>/<week>/text/`: lecture notes, slides, section
  handouts, readings, calendar. Note each lecture's big ideas, the course's notation, and every exercise with its
  official answer.
- **Scope is exactly what was provided.** Don't invent coverage. A session with no posted materials is listed as
  upcoming with "materials not posted yet". Say what was missing in your final report.
- Graded work (problem sets, concept checks) is never reproduced. Practice only.

## 2. What a week has

Start from the same course's latest week (`site/<course>/<previous week>/index.html`): copy it, keep the shell
(rail, `.page` sections, pager, toasts, script tags), replace the content. Typical pages:

- **Week overview** (`#home`): what's covered, a hero widget, the week cards, due dates.
- **Lecture modules**, one short page per big idea in the lecture's order, each ending with a quick check or two.
- **Practice**, one page per lecture or section: problems grouped under the lesson pages they practice, with a few
  quick checks between them. There is no separate "Check your understanding" quiz; the practice page is it.
- **Readings** (when assigned) and a **cheat sheet**.

A practice page is required for every lecture and section, including sessions added later to a week that already
exists. A page with modules and quick checks only is not finished.

The markup the engine understands is listed at the top of `site/core/app.ts`; answer types are listed at the top
of `site/core/grader.ts`. Answer keys go either in the markup (`data-type`, `data-answer`, `data-miscon`) or in a
`keys.ts` that sets `window.WEEK.keys`. Self-check parts are one-line boxes; add `data-long` for a written answer. Feedback text for misconception tags goes in `window.WEEK.messages`.

A week's scripts are TypeScript (`week.ts`, `keys.ts`, `sim.ts`), typed like the previous week's, and the page's
script tags name them. `CLAUDE.md` ("TypeScript") has the rules: types only between site files, one global per sim
with a name no other week uses.

## 3. Look

- Use `core/base.css` as-is: CSE 332 week 2's original purple design (see `house-style/README.md` and
  `house-style/reference/*.png`). A week's own widget styles go in `week.css`, using only base tokens: `--accent`,
  `--s1`/`--s2`/`--s3` for chart series, `--amber`, `--today`, `--right`/`--wrong`, ink, paper, surface, line, night,
  and the fonts `--display` (Fraunces), `--font` (Public Sans), `--mono` (JetBrains Mono).
- **Dates are honest.** Write `<span class="today-chip" data-date="YYYY-MM-DD">Mon Oct 5</span>`; the engine adds
  "Today" on that day only. Upcoming sessions are dashed `.later` items.
- **Widgets are not templated.** Shape each module around its idea: a terminal for a command-line program, a tree
  for a counting argument, a chart for growth rates. Build them around the course's own examples, and only when they
  teach something.
- Save feedback is transient toasts only, for failures. No "Saved" status.

## 4. Content

- Stay faithful to the course: its notation, wording and worked examples. Use its official answers, lightly
  condensed. Vocabulary cards and practice may use tiny made-up code (see below).
- Plain voice: short sentences, no filler.
- **Never point at the slides.** No "slide 14", "the slide's code" or "start from the slide". The student may not
  have the slides open, so every question and explanation carries its own picture or full starting state (draw the
  array or the nodes on the page). Say "the lecture's code" when the source matters.
- **Every exercise and quiz question stands on its own.** A student who opens only that problem can answer it
  without scrolling back:
  - Show the code it's about in the problem itself, even when a module page already showed it. A link back is extra,
    not a substitute.
  - Draw the starting state (the array, the nodes, the tree).
  - Define every name it uses. Never write "`contains`", "Example 2", "the ArrayList code" or "the summary's choice"
    without saying what that is.
  - Letter and number names don't travel. "Spec D", "implementation 4", "check B" or "Lecture 2's A" mean nothing on
    another page. Prefer a descriptive name ("the some-match spec", "the back-to-front search"); if the course's
    letter matters, restate what it stands for in the same problem or paragraph. Within a week, never use one letter
    for two different things (spec A on one page, test A on the next).
  - Open with one plain line on what it practices and how it connects to the lecture ("This is the lecture's
    second counting example: two nested loops.").
  - All parts of one problem are about one thing, and each part's label says exactly what to enter. Don't tack an
    unrelated question onto the end (binary search iterations, then suddenly linear search comparisons).
  - Write all math in KaTeX, answer labels included: \(\frac{n}{2^x} = 1\), not "n/2^x = 1".
- **Keep the algebra light.** A problem tests the lecture's idea, not algebra stamina. Answers land on whole numbers
  (or simple fractions), reachable with a step or two of ordinary algebra or by plugging in values. No quadratic
  formula, square roots or messy decimals. If the course's own numbers make that impossible, change what's asked
  (compare with a simpler function, plug in given values) and state the messy result as a fact instead.
- **Every check asks something new.** A quick check that repeats a widget or check right above it is noise. Test
  the next idea instead: why a line exists, what breaks if it changes, what stays the same when you swap structures.
- **No instructor-facing notes** ("ask the room…", `<details class="notes">`). Anything worth knowing, like a common
  mistake or an edge case, is said to the student on the page, for example in a `.rule.warn` "Common mistakes" box.
- **Teach through one worked example per idea, with little text.** The student learns by seeing a problem solved,
  and loses focus in long prose. CSE 331 w05's Lecture 14 (`#l14-goals` to `#l14-practice`) is the reference: read it
  before writing a lecture.
  - **The goals page** asks the one question the lecture answers, in a sentence (`p.lede`), then 3 to 5 short "what
    to come out knowing" cards (`ul.takeaways`: a bold name, one sentence), then the linked list of its pages. No
    "The point" paragraph that packs the whole lecture into one box.
  - **Each idea page opens on a problem.** The worked example's first line is the problem it solves ("The receipt
    prints the m&ms at full price, the total at half. Find the bug."), then the example solves it. Without the problem
    up front the student can't tell what the steps are working toward.
  - **One thread per page.** Ask the questions a student would ask, in order, as reveal buttons (`.steps` with
    `li[data-ask]`: "Is contains wrong?" "Is ScanAssuming wrong?" "Then what is?"). Don't give a template, a second
    example and a long example that never connect. The rule comes once, after the example, as a short list. Never
    restate it at the bottom.
  - **Vocabulary gets tiny code, one card per term.** When a lecture defines several related words (inheritance,
    Java subtyping, dispatch), give each its own card (`.words > .word`): the definition in one sentence and two or
    three lines of made-up code that show it. Never several definitions inlined in one paragraph or box; put each on
    its own line at least.
  - **Each example draws its own picture.** A step-through shows the thing the idea is about (an object with whose
    code each method runs, a square drawn as it is widened, the page's tree, hash buckets). Week 5's `.walk` lights
    parts of any picture per step. Don't force every example into one template; `api.trace` is for runs with a call
    stack.
  - **Every question stands alone.** A check or practice problem shows, on the spot, everything needed to answer
    it: a small made-up program (or the few lines of state it asks about) and one plain question. It never leans on
    an app set up on another page, a lecture's big example, or anything from an earlier week. When a lecture works
    on one big app (the guestbook, a server), shrink the idea into a miniature for each question and name the
    lecture's version in one line with a link to the code page. Test: could a student who opened only this question
    answer it?
  - **Explain every library call on first use.** A page that uses `Optional`, `Map.of`, `Collections`, `fetch` or any
    API the course hasn't taught gives it a vocabulary card first (what it is, that it's Java's or the browser's own,
    each method the page calls). "Is `isEmpty` built in or made up?" must never come up.
  - **Questions test the lecture's decisions, not tracing.** Most checks and practice parts ask what the lecture is
    about: why a change escapes an ADT, what can be trusted, where a check must live, what a new requirement changes.
    Start from the lecture's own half-sheet questions and end-of-notes exercises. "What does this println print" is
    for steppers and the odd near miss, not the bulk of a page.
  - **Cut background the student already has.** A side topic (how password sign-in works) goes in one
    `details.more`, not a page of cards and a walkthrough.
  - **Say it once, plainly.** "Does it compile?", not "Does javac accept it?". No sentence that repeats the one
    before it. When the course has a template (a proof shape, pseudocode), fill it in on the example itself.
  - Optional depth goes in `details.more`. Pages must still work for someone who never saw the lecture: define
    every term before using it.
- **Quick checks are quick.** Tap an option, yes/no, or fill a blank inside printed text (`span.gap` in a quick
  check; `data-before`/`data-after` on an `.answer-spec`: `"pay $[   ]"` asks only for the number). Never make the
  student type a whole output line.
- **Show whole small programs, never slices.** Every example and check shows code the student can read in seconds,
  whole: no "..." gaps, no "a copy of the lecture's X" with removed and added lines, no class or method it doesn't show
  on the spot (`LinkedQueue`, `waiting()`, Product). When the lecture's own code is too big to show whole, use a made-up
  miniature of the same idea (Point and ColorPoint for NanoDuration; a `List<Object>` for the lecture's ObjectQueue), or
  Java's own types (Integer, Number, String), and name the lecture's version in one line with a link to the code page.
  Under each program, show what happened: its calls with results (`p.equals(red) → true`), or the terminal
  (`pre.wp-term`: `$ javac Main.java` / `error at: <the line>` / the message, or `$ java Main` and the output).
  `verify.ts` compiles and runs each one (w06's `data-run` / `data-out` runner on Lecture 17).
- **Practice tests the idea, not reading stamina.** Prefer small made-up programs, one concept each (a 10-line
  Ticket/ChildTicket instead of the lecture's 80-line Products.java with "..." gaps), with one-line prompts. The lecture
  code page is the reference for the lecture's own code; a problem uses lecture code only when it is short and the
  point. Answers must not need long tracing or careful rereading of instructions. Made-up classes go in
  `pre.code[data-not-lecture][data-java="Name"]`, and `verify.ts` reads them off the page and compiles or runs them
  for every key (w05's "made-up programs" block).
- **A code page per lecture.** When a lecture works from code, give it one reference page (`#lN-code`, after the
  cheat sheet) with the lecture's files, line-numbered as the lecture numbers them (`pre.code.listing[data-file]`),
  short headings and an index, its specs and tests, and any shape the student must keep in mind (an HTTP request).
  List it first under its lecture in the rail as "Lecture N code ↗", and put "Open the Lecture N code in a new tab"
  (`target="_blank" rel="noopener"`) at the top of each of that lecture's pages. It is for reference: the lesson pages
  and problems teach with whole small programs (above), so nothing there depends on having read it.
- **Code gets a stepper.** Walk the lecture's code one line or one step at a time (see CSE 332 w01/w02
  `setupStepper` / `setupHeapStepper`). Keep the step logic pure in `sim.ts`, narrate arithmetic and comparisons in a
  fixed form ("10/2 = 5", "1.5 < 7 is true"), and have `verify.ts` recheck every narrated claim and end state against
  the real code.
- **A step runs in one method.** Never jump from a caller's line straight into the method it calls. First a step on
  the caller's line ("main, line 33, calls open"), then a step inside the callee, then a step back in the caller
  when it does more with the result (prints it, calls the next thing). Each note says where it is ("Inside open:",
  "Back in main:"). verify.ts enforces it (w08's fitRun: one method per step, and a step back into the caller takes
  no trace events).
- **One stepper per example, stepped one way.** When an example has a step-through, it is the example: the code shows
  once, inside it (the pre[data-run] and its terminal sit inside the .code-step as its source), and the explanation is
  its step notes, written as the questions a student would ask, answered at the step they come up. Don't add reveal
  questions (.steps li[data-ask]) or a second copy of the code beside a stepper. When the story spans several runs,
  one stepper follows them all, with a step for each run's end (CSE 331 w07's #l18-forgets: memory gone, the file
  left as it was).
- **A run of code is a trace, not a list of rows.** When an example follows a program as it runs (calls, returns,
  throws, awaits, printed output), use core's debugger view, `api.trace(box, { pre, steps, intro, cmd })` (see
  `core/app.ts`; CSE 331 w05's `.code-step[data-trace]` wires one). It shows one state per step: the listing with the
  current line lit and each waiting frame's line tagged, the call stack as frames (ended ones struck out), carried-over
  values, and a console that fills as the run prints. Never write a run as `.steps.board` rows or prose like "stack:
  g(0) at 27, f(0) at 21", and never dump the whole output below the steps. Walk the whole run, including the normal
  case the interesting one contrasts with.
- Problems: a short prompt, answer boxes, work box (automatic), 1–3 hints (the first names the approach, none gives
  the answer), a step-by-step `.solution` ending in `li.answer`. Pick the answer type that fits: exact numbers by
  value, formulas at several points, exact text for program output, yes/no, self-check for proofs and explanations.
  Yes/no and `data-options` parts render as buttons, and each part can be checked on its own, so prefer several small
  parts over one big one. For trees, arrays and traces, draw the state after each solution step
  (`svg.htree[data-step]`, with `data-cmp` circling the moving item) and have `verify.ts` match the pictures to the
  real algorithm. Wrong-answer feedback never reveals the answer. No "check by brute force" buttons.
- No per-problem source lines; say where problems come from once, in the page intro.
- **Teach the edges, not only the center.** The student lost exam points on questions that change one condition the
  lecture took for granted (duplicates, a negative weight, a node already done, n replaced by 2ⁿ). So, on every lecture:
  - **A near miss per idea** where one exists: two small cases side by side (`.pair`, each with a `.verdict`) that
    differ in one thing and get opposite answers, shown with the example, before the rule (CSE 332 w06's two
    triangles: an edge to a done node vs. to a waiting one).
  - **Conditions in every rule box**: say what it assumes and when it fails ("final, *if no weight is negative*";
    "Θ(|V| + |E|) with an adjacency list; Θ(|V|²) with a matrix").
  - **One "Guess first" check on the goals page**, answered on a later page that it links to.
  - **Every practice page ends with traps**: almost-true statements as `article.task[data-compact]` with an
    always / sometimes / never choice, each solution naming the smallest case that decides it.
- **Answer the follow-up as a check, not a reveal.** After a stepper, the natural next question ("so what is the path
  to 7?") is a quick check the student answers from the finished state, not a `.steps` reveal.
- **CSE 332 graphs** (weeks 6 onward): `site/cse332/w06/sim.ts` (graphs by name, BFS, DFS, hasCycle, Dijkstra's,
  Prim's, Kruskal's) and `graph.ts` (`.gx` pictures, `.gx-step` steppers, `.gx-pic` still steps) are loaded by later
  weeks' pages with `../w06/` paths; add new graphs there. `checks/cse332/graphs.ts` holds the independent algorithms
  and the page-key checks each week's `verify.ts` calls.

## 5. Verify, once, at the end

- Every computed answer against ground truth in `checks/<course>/<week>/verify.ts`: run the lecture's code,
  brute-force small counting spaces. Don't trust mental arithmetic. Time-box this: check the answer keys, not
  the edge cases of the runtime.
- `bun check <course>/<week>`, then look at the new pages once at desktop and phone size (`bun dev` serves them).
- Then commit and hand the deploy to Codex as `CLAUDE.md` says.

## Working efficiently

- One agent per course is enough; don't add a coordinator or review rounds for a routine week.
- Settle requirements before you start. If someone sends findings mid-build, batch them.
- Don't rebuild shared machinery. If every week needs something new, add it to `core/` once.
