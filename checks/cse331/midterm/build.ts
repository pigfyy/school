// Builds site/cse331/midterm/index.html from the course's six official practice units.
// Every item's answer boxes and key come from the unit's own answer table; its worked answer becomes the solution.
// Run: bun checks/cse331/midterm/build.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import type { Item, Question, Unit } from "./units.ts";

const COURSE_URL = "https://courses.cs.washington.edu/courses/cse331/26au/practice";

const OPTIONS: Record<string, Record<string, string>> = {
  hoare: { T: "T, valid", F: "F, not valid" },
  loops: { Y: "Y, passes", N: "N, fails" },
  adts: { T: "T, always true", F: "F, not always" },
  adtsAF: { A: "A", B: "B", C: "C", D: "D" },
  specs: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" },
  testing: { Y: "Y, yes", N: "N, no" },
  subtyping: { Y: "Y, subtype", N: "N, not a subtype" },
};

const BLURB: Record<string, string> = {
  hoare: "Is each triple valid? Forward and backward reasoning through assignments, sequences, conditionals and a loop.",
  loops: "For each candidate invariant, which of the three loop checks pass?",
  adts: "Which claims are representation invariants of Tally and IntSet, and which is the abstraction function?",
  specs: "Is the first specification stronger, weaker, or incomparable to the second?",
  testing: "Which coverage does each set of tests reach, and does any test catch the mistake?",
  subtyping: "Is the first class a behavioral subtype of the second? Counters and worklists.",
};

const LOOP_COV = "Loop coverage: the body runs zero times, once, and more than once, in some test each, counting only the numbers of runs that some allowed input gives.";

// Hints by page ("unit-qN") or by part ("unit-qN-pK"). They name the approach and never the answer.
const HINTS: Record<string, string[]> = {
  "hoare-q1": [
    "Reason backward: in the postcondition, put the assigned expression in place of the assigned variable, last line first. Then ask whether the precondition implies what you get.",
    "Suspect F? Find one state the precondition allows that ends outside the postcondition. Try boundary values like 0. If no state satisfies the precondition at all, the triple is valid.",
  ],
  "hoare-q2": [
    "Reason backward through assignments, last line first. For an <code>if</code>, follow each branch on its own with its condition added.",
    "A <code>while</code> body may run zero times. A valid triple asks only about runs that end. To show F, give one starting state and trace it.",
  ],
  "loops-q1": [
    "Check (1): put <code>P</code>'s values (<code>i = 0</code>, <code>s = 0</code>) into <code>I</code>. Check (2): assume <code>I</code> and <code>i &lt; n</code>, run the body once, and ask whether <code>I</code> holds again. Check (3): assume <code>I</code> and <code>n &lt;= i</code>, and ask whether <code>s = 2 * n</code> follows.",
    "A check fails if any state breaks it, even a state no run reaches. Show a failure with concrete values of <code>n</code>, <code>i</code> and <code>s</code>.",
  ],
  "loops-q2": [
    "Check (1): you know only <code>i = 0</code>, for any array, including an empty one. Check (2): assume <code>I</code>, <code>i &lt; n</code> and <code>0 &lt;= a[i]</code>, then add 1 to <code>i</code>. Check (3): the condition is false when <code>i = n</code> or <code>a[i] &lt; 0</code>.",
    "Try tiny arrays: <code>[]</code>, <code>[0]</code>, <code>[-1]</code>, <code>[0, -1]</code>. Zero is nonnegative but not positive.",
  ],
  "adts-q1-p0": [
    "A claim holds of every <code>Tally</code> when the constructor makes it true and every method keeps it true. Track <code>total</code> and <code>lead</code> through a few calls.",
    "Try <code>new Tally()</code> alone, then one <code>yes()</code>, then one <code>no()</code>.",
  ],
  "adts-q1-p1": [
    "Write what the fields hold after <code>y</code> yes votes and <code>n</code> no votes, then solve for <code>y</code> and <code>n</code>.",
    "Test each option on a new <code>Tally</code> after one <code>no()</code>: the right one gives 0 yes votes and 1 no vote.",
  ],
  "adts-q2-p0": [
    "The constructor makes every entry false and <code>size</code> 0. <code>add</code> and <code>remove</code> change <code>size</code> only when they flip an entry.",
    "Try <code>new IntSet(3)</code>, then <code>add(2)</code>, then <code>remove(2)</code>.",
  ],
  "adts-q2-p1": [
    "Ask what <code>add(n)</code> changes in the array, and what <code>remove(n)</code> changes.",
    "Run <code>new IntSet(4)</code>, <code>add(1)</code>, <code>add(3)</code>. The set should be <code>{1, 3}</code>. Which option gives that?",
  ],
  "specs-q1": [
    "Compare preconditions first: a stronger spec requires no more. Then compare postconditions on the calls both allow: a stronger spec allows no more results.",
    "Pick one input, such as <code>n = 4</code>, and list the results each spec allows. If each spec asks or allows something the other does not, they are incomparable.",
  ],
  "specs-q2": [
    "Compare preconditions first: a stronger spec requires no more. Then compare postconditions on the calls both allow: a stronger spec allows no more results.",
    "Pick a small input each spec allows, perfect square or not, and list the results each spec permits. If each spec asks or allows something the other does not, they are incomparable.",
  ],
  "testing-q1": [
    `Trace each array through the code. Statement coverage: every statement runs in some test. Branch coverage: every condition, the loop's included, is true in some test and false in some test. ${LOOP_COV}`,
    "For \"some test fails\": find the mistake by comparing the code with the spec, then ask whether any array in the row shows it.",
  ],
  "testing-q2": [
    `Trace each array through the code with <code>x = 5</code>. Statement coverage: every statement runs in some test. Branch coverage: every condition, the loop's included, is true in some test and false in some test. ${LOOP_COV}`,
    "For \"some test fails\": find the mistake by comparing the code with the spec, then ask whether any array in the row shows it.",
  ],
  "subtyping-q1": [
    "A behavioral subtype keeps every promise of the supertype: every call the supertype permits, it permits too, with at least the same promised result. The class comment is a promise too.",
    "Look for one call the supertype permits and the subtype rejects (a stronger <code>@requires</code>), or a promise the supertype makes and the subtype breaks (a weaker <code>@effects</code> or <code>@return</code>).",
  ],
  "subtyping-q2": [
    "A behavioral subtype keeps every promise of the supertype: every call the supertype permits, it permits too, with at least the same promised result. The class comment is a promise too.",
    "Look for one call the supertype permits and the subtype rejects, or a promise the supertype makes that the subtype breaks. Try a short run, such as two <code>add</code>s and a <code>remove</code>.",
  ],
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const qTitle = (q: Question) => q.title.replace(/^Question \d+:\s*/, "").replace(/^Hoare Triples$/, "Hoare triples");

// The course's code listings become the site's dark code blocks; links to the course open in a new tab.
function adapt(html: string) {
  return html
    .replace(/<div class="(?:stepper )?(?:backward )?highlight"><pre><code>/g, '<pre class="code"><code>')
    .replace(/<\/code><\/pre><\/div>/g, "</code></pre>")
    .replace(/<div class="stepper-captions">/g, '<div class="walk">')
    .replace(/<a href="(https?:[^"]+)">/g, '<a href="$1" target="_blank" rel="noopener">')
    .replace(/<p><strong>(Part \d+)<\/strong><\/p>/g, '<h3 class="part-head">$1</h3>');
}

function optionsFor(unit: Unit, item: Item) {
  if (unit.id === "adts" && item.label === "g") return OPTIONS.adtsAF;
  return OPTIONS[unit.id];
}

// The three loop checks are named by what they ask, so a box reads on its own after the definitions scroll away.
const LOOP_CHECKS: Record<string, string> = {
  "Check (1)": "(1) <code>P</code> implies <code>I</code>",
  "Check (2)": "(2) the body keeps <code>I</code>",
  "Check (3)": "(3) <code>I</code> at exit implies <code>Q</code>",
};

function boxLabel(unit: Unit, item: Item, head: string) {
  if (unit.id === "loops") return LOOP_CHECKS[head];
  if (head !== "Answer") return head;
  if (unit.id === "adts") return item.label === "g" ? "AF(this) = option" : "True of every object?";
  if (unit.id === "specs") return "The first spec is";
  return head;
}

function taskHeading(unit: Unit, item: Item) {
  const h = item.heading.replace(/<br\/?>/g, " ");
  switch (unit.id) {
    case "hoare": return `Triple ${item.label}`;
    case "loops": return `Candidate ${item.label}: <code>I</code> = ${h}`;
    case "testing": return `Row ${item.label}: ${h}`;
    case "specs": return `${item.label}: spec ${item.label[0]} versus spec ${item.label[1]}`;
    default: return `${item.label}. ${h}`;
  }
}

function task(unit: Unit, q: Question, item: Item) {
  const id = `cse331-mt-${unit.id}-q${q.n}-${item.label.toLowerCase()}`;
  const opts = optionsFor(unit, item);
  const specs = item.keys.map((k, i: number) => {
    if (!(k.value in opts)) throw new Error(`${id}: key ${k.value} is not an option`);
    const optStr = Object.entries(opts).map(([v, l]) => `${v}:${l}`).join("|");
    return `    <div class="answer-spec" data-part="p${i + 1}" data-type="choice" data-answer="${k.value}" data-options="${esc(optStr)}" data-label="${esc(boxLabel(unit, item, k.head))}"></div>`;
  });
  if (unit.id === "subtyping") specs.push('    <div class="answer-spec" data-part="why" data-type="self" data-long data-label="Your justification" data-placeholder="A call or a promise that shows it: …"></div>');
  const keyLine = item.keys.map((k) => `${boxLabel(unit, item, k.head)} <b>${k.value}</b>`).join(" · ");
  return `  <article class="task" data-id="${id}" data-part-checks data-compact>
    <h2>${taskHeading(unit, item)}</h2>
${item.prompt ? `    ${adapt(item.prompt)}\n` : ""}${specs.join("\n")}
    <div class="solution"><div class="steps"><ol>
${item.steps.map((s: string) => `      <li>${adapt(s)}</li>`).join("\n")}
      <li class="answer"><p>${keyLine}</p>${adapt(item.summary)}</li>
    </ol></div></div>
  </article>`;
}

// The first part's listing (and the sentences that introduce it) is what every item reads, so it becomes the sheet's
// reference column. A "Part 1" heading inside it moves over to the items.
const PART_HEAD = /<h3 class="part-head">[^<]*<\/h3>/g;
function splitListing(intro: string): [listing: string | null, rest: string] {
  const end = intro.lastIndexOf("</pre>");
  if (end < 0) return [null, intro];
  const listing = intro.slice(0, end + 6);
  return [listing.replace(PART_HEAD, "").trim(), ((listing.match(PART_HEAD) || []).join("\n") + intro.slice(end + 6)).trim()];
}

function page(unit: Unit, q: Question, qCount: number) {
  const id = `${unit.id}-q${q.n}`;
  let listing: string | null = null;
  const body = q.parts.map((part, pi: number) => {
    let intro = adapt(part.intro);
    if (pi === 0) [listing, intro] = splitListing(intro);
    const hints = HINTS[`${id}-p${pi}`] || (pi === 0 ? HINTS[id] : null);
    return [
      intro && `  <div class="prose part-intro">\n${intro}\n  </div>`,
      hints && `  <details class="more hints-once"><summary>Stuck? Hints for these</summary><ol>${hints.map((h) => `<li>${h}</li>`).join("")}</ol></details>`,
      ...part.items.map((it) => task(unit, q, it)),
    ].filter(Boolean).join("\n");
  }).join("\n\n");
  const items = `  <div data-progress-bar></div>\n${body}`;
  return `<section class="page" id="${id}" data-title="${esc(unit.title)} Q${q.n}: ${esc(qTitle(q))}">
  <p class="where">${unit.title} · question ${q.n} of ${qCount} · <a href="${COURSE_URL}/${unit.file}/" target="_blank" rel="noopener">the course's page</a></p>
  <h1>${qTitle(q)}</h1>
  <p class="lede">The course's official practice, with its own wording and worked answers. Pick an answer and it's checked at once. Solution opens the course's worked answer.</p>
${listing ? `  <div class="sheet">\n  <aside class="sheet-ref" aria-label="The code">\n${listing}\n  </aside>\n  <div class="sheet-items">\n${items}\n  </div>\n  </div>` : items}

  <nav class="pager"></nav>
</section>`;
}

const units = UNITS.map((u) => ({ ...u, questions: parseUnit(u) }));
const count = units.reduce((n, u) => n + u.questions.reduce((m, q) => m + q.items.length, 0), 0);

const rail = units.map((u) => `    <div>
      <h2>${u.title}</h2>
      <ol class="modules">
${u.questions.map((q) => `        <li><a href="#${u.id}-q${q.n}">Q${q.n}: ${qTitle(q)}</a></li>`).join("\n")}
      </ol>
    </div>`).join("\n");

const cards = units.map((u, i) => `    <a class="day" href="#${u.id}-q1"><strong>${i < 2 ? "Start here" : i < 5 ? "Next" : "Then"}</strong><span>${u.title} · ${u.questions.reduce((m, q) => m + q.items.length, 0)} items</span><span>${BLURB[u.id]}</span></a>`).join("\n");

const html = `<!doctype html>
<!--
  CSE 331 (26au) · midterm practice. Built by checks/cse331/midterm/build.mjs from the course's six official practice
  units (materials/cse331/midterm/practice/*.html; URLs in materials/cse331/midterm/sources.json). Don't edit by hand:
  change build.mjs and rerun it. verify.mjs checks every key against the course's answer tables and rechecks the
  Hoare triples and loop checks by brute force. Lecture 16 (equality) is not covered here.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CSE 331 midterm practice</title>
<link rel="stylesheet" href="../../core/fonts.css">
<link rel="stylesheet" href="../../core/base.css">
<link rel="stylesheet" href="week.css">
<link rel="icon" href="../../favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" href="../../favicon.png" sizes="512x512">
<link rel="apple-touch-icon" href="../../apple-touch-icon.png" sizes="180x180">
</head>
<body data-course="cse331" data-week="midterm">
<a class="skip" href="#main">Skip to content</a>
<div class="shell">

<nav class="rail" aria-label="Midterm practice">
  <div class="rail-top">
    <a class="brand" href="#home"><span class="brand-kicker">CSE 331 · midterm</span>Midterm practice<small>the six official practice units</small></a>
    <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="rail-body">Menu</button>
  </div>
  <div class="rail-body" id="rail-body">
${rail}
    <div>
      <h2>Reference</h2>
      <ul class="plain-links">
        <li><a href="#home">Midterm overview</a></li>
      </ul>
    </div>
    <p class="rail-foot"><kbd>←</kbd> <kbd>→</kbd> pages · <kbd>N</kbd> next step · <kbd>H</kbd> next hint</p>
  </div>
</nav>

<main id="main">

<section class="page" id="home" data-title="Midterm overview">
  <div class="hero">
    <p class="kicker">Midterm · <span data-date="2026-11-13" data-plain>Fri Nov 13</span></p>
    <h1>Midterm <em>practice</em></h1>
    <p class="lede">The course's six official practice units, ${count} items in the exam's format. Pick an answer in each box, check it, and open the official worked answer.</p>
  </div>

  <h2>The exam</h2>
  <div class="table-wrap">
  <table class="plain due">
    <tr><th>When</th><td><span class="today-chip" data-date="2026-11-13">Fri Nov 13</span>, in lecture.</td></tr>
    <tr><th>Covers</th><td>Lectures 1–16: specifications, testing, reasoning and loops, ADTs, exceptions, subtyping, equality. Not generics, readings or web code.</td></tr>
  </table>
  </div>

  <h2>The units</h2>
  <div class="week">
${cards}
  </div>

  <h2>How these pages work</h2>
  <div class="prose"><ul>
    <li>Each page is one question from the course's practice page, with the course's wording. The answer boxes are the exam's boxes: T or F, Y or N, S, W or I, or a letter.</li>
    <li>Each box is checked as soon as you pick. A question's hints sit once above its items and name the approach. Solution opens the course's own worked answer, ending with the key.</li>
    <li>On a wide screen the code stays beside the items. On a narrow one, the Code button brings it back once it scrolls away.</li>
    <li>Subtyping asks for a justification too. Write it in its box, open the solution, and mark how it went.</li>
    <li>Your answers save to your account like every other week's.</li>
  </ul></div>
</section>

${units.flatMap((u) => u.questions.map((q) => page(u, q, u.questions.length))).join("\n\n")}

</main>
</div>

<div class="toasts" id="toasts" aria-live="polite" aria-atomic="false"></div>

<script src="../../courses.js"></script>
<script src="../../core/grader.js"></script>
<script src="../../core/store.js"></script>
<script src="../../core/app.js"></script>
</body>
</html>
`;

writeFileSync(join(ROOT, "site/cse331/midterm/index.html"), html);
console.log(`wrote site/cse331/midterm/index.html: ${units.length} units, ${count} items`);
