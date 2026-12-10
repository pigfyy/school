// Builds site/cse331/midterm/index.html from six exams (this quarter's midterm in exam.ts, the course's mock in
// mock.ts, four new mocks in extra-mock.ts, extra-mock-2.ts, extra-mock-3.ts and extra-mock-4.ts) and the course's six official practice units. A practice item's boxes and key come from the unit's own answer table; its worked answer becomes the solution.
// Run: bun checks/cse331/midterm/build.ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import type { Item, Question, Unit } from "./units.ts";
import { MIDTERM } from "./exam.ts";
import { MOCK } from "./mock.ts";
import { EXTRA_MOCK } from "./extra-mock.ts";
import { EXTRA_MOCK_2 } from "./extra-mock-2.ts";
import { EXTRA_MOCK_3 } from "./extra-mock-3.ts";
import { EXTRA_MOCK_4 } from "./extra-mock-4.ts";
import type { Exam, ExamItem, ExamPage, ExamPart } from "./exam.ts";

const EXAMS = [MIDTERM, MOCK, EXTRA_MOCK, EXTRA_MOCK_2, EXTRA_MOCK_3, EXTRA_MOCK_4];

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
const LECTURES = "https://courses.cs.washington.edu/courses/cse331/26au/lectures";
const link = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;

/* ---------------------------------------------------------------- exam.ts's markup to HTML */
// «code», **bold**, [text](url) with L/ for the lectures; everything else is escaped.
function inline(s: string) {
  return s.split(/«([^»]*)»/).map((part, i) => (i % 2 ? `<code>${esc(part)}</code>` : esc(part)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text: string, url: string) => link(url.replace(/^L\//, `${LECTURES}/`), text)))).join("");
}
// Paragraphs, "- " and "1. " lists (two spaces nest one level), and ~~~ code fences.
function md(src: string) {
  const out: string[] = [];
  const lists: { tag: "ul" | "ol"; indent: number }[] = [];
  const close = (indent: number) => { while (lists.length && lists[lists.length - 1].indent >= indent) out.push(`</li></${lists.pop()!.tag}>`); };
  let code: string[] | null = null;
  for (const line of src.trim().split("\n")) {
    if (code) {
      if (line.trim() === "~~~") { out.push(`<pre class="code"><code>${esc(code.join("\n"))}\n</code></pre>`); code = null; }
      else code.push(line);
      continue;
    }
    if (line.trim() === "~~~") { close(0); code = []; continue; }
    const li = /^( *)(-|\d+\.) (.*)$/.exec(line);
    if (li) {
      const indent = li[1].length, tag = li[2] === "-" ? "ul" : "ol";
      close(indent + 1);
      const top = lists[lists.length - 1];
      if (top && top.indent === indent) out.push(`</li><li>${inline(li[3])}`);
      else { out.push(`<${tag}><li>${inline(li[3])}`); lists.push({ tag, indent }); }
      continue;
    }
    close(0);
    if (line.trim()) out.push(`<p>${inline(line.trim())}</p>`);
  }
  if (code) throw new Error(`unclosed ~~~ in: ${src.slice(0, 60)}`);
  close(0);
  return out.join("\n");
}

/* ---------------------------------------------------------------- one task, one page: both sources render through these */
type Spec = { part: string; answer: string; options: Record<string, string>; label: string };
// hold: an exam question that waits for the exam's Submit (core's data-hold). exam: the page belongs to an exam taken
// as a whole, which week.ts gives a Submit bar.
type TaskView = { id: string; heading: string; prompt: string; specs: Spec[]; written?: { label: string; placeholder: string }; steps: string[]; answer: string; hold?: boolean; work?: boolean };
type PageView = { id: string; dataTitle: string; where: string; h1: string; lede: string; listing: string | null; blocks: string[]; exam?: { key: string; name: string; submit: "page" | "exam"; minutes?: number } };

function taskHtml(t: TaskView) {
  const specs = t.specs.map((s) => {
    if (!(s.answer in s.options)) throw new Error(`${t.id}: key ${s.answer} is not an option`);
    const optStr = Object.entries(s.options).map(([v, l]) => `${v}:${l}`).join("|");
    return `    <div class="answer-spec" data-part="${s.part}" data-type="choice" data-answer="${s.answer}" data-options="${esc(optStr)}" data-label="${esc(s.label)}"></div>`;
  });
  if (t.written) specs.push(`    <div class="answer-spec" data-part="why" data-type="self" data-long data-label="${esc(t.written.label)}" data-placeholder="${esc(t.written.placeholder)}"></div>`);
  return `  <article class="task" data-id="${t.id}" data-part-checks data-compact${t.hold ? " data-hold" : ""}${t.work ? " data-work" : ""}>
    <h2>${t.heading}</h2>
${t.prompt ? `    ${t.prompt}\n` : ""}${specs.join("\n")}
    <div class="solution"><div class="steps"><ol>
${t.steps.map((s) => `      <li>${s}</li>`).join("\n")}
      <li class="answer">${t.answer}</li>
    </ol></div></div>
  </article>`;
}

function pageHtml(p: PageView) {
  const bar = p.exam ? `  <div class="exam-bar" data-exam="${p.exam.key}"></div>\n` : "";
  const items = `${bar}  <div data-progress-bar></div>\n${p.blocks.filter(Boolean).join("\n")}`;
  const exam = p.exam ? ` data-exam="${p.exam.key}" data-exam-name="${esc(p.exam.name)}" data-submit="${p.exam.submit}"${p.exam.minutes ? ` data-minutes="${p.exam.minutes}"` : ""}` : "";
  return `<section class="page" id="${p.id}" data-title="${esc(p.dataTitle)}"${exam}>
  <p class="where">${p.where}</p>
  <h1>${p.h1}</h1>
  <p class="lede">${p.lede}</p>
${p.listing ? `  <div class="sheet">\n  <aside class="sheet-ref" aria-label="The code">\n${p.listing}\n  </aside>\n  <div class="sheet-items">\n${items}\n  </div>\n  </div>` : items}

  <nav class="pager"></nav>
</section>`;
}
const intro = (html: string) => html && `  <div class="prose part-intro">\n${html}\n  </div>`;

/* ---------------------------------------------------------------- the practice units */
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

function practiceTask(unit: Unit, q: Question, item: Item) {
  const opts = optionsFor(unit, item);
  const keyLine = item.keys.map((k) => `${boxLabel(unit, item, k.head)} <b>${k.value}</b>`).join(" · ");
  return taskHtml({
    id: `cse331-mt-${unit.id}-q${q.n}-${item.label.toLowerCase()}`,
    heading: taskHeading(unit, item),
    prompt: item.prompt ? adapt(item.prompt) : "",
    specs: item.keys.map((k, i) => ({ part: `p${i + 1}`, answer: k.value, options: opts, label: boxLabel(unit, item, k.head) })),
    written: unit.id === "subtyping" ? { label: "Your justification", placeholder: "A call or a promise that shows it: …" } : undefined,
    work: unit.id === "hoare",
    steps: item.steps.map(adapt),
    answer: `<p>${keyLine}</p>${adapt(item.summary)}`,
  });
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

function practicePage(unit: Unit, q: Question, qCount: number) {
  const id = `${unit.id}-q${q.n}`;
  let listing: string | null = null;
  const parts = q.parts.map((part, pi: number) => {
    let text = adapt(part.intro);
    if (pi === 0) [listing, text] = splitListing(text);
    const hints = HINTS[`${id}-p${pi}`] || (pi === 0 ? HINTS[id] : null);
    return [
      intro(text),
      hints ? `  <details class="more hints-once"><summary>Stuck? Hints for these</summary><ol>${hints.map((h) => `<li>${h}</li>`).join("")}</ol></details>` : "",
      ...part.items.map((it) => practiceTask(unit, q, it)),
    ].filter(Boolean).join("\n");
  });
  return pageHtml({
    id, listing, blocks: [parts.join("\n\n")],
    dataTitle: `${unit.title} Q${q.n}: ${qTitle(q)}`,
    where: `${unit.title} · question ${q.n} of ${qCount} · ${link(`${COURSE_URL}/${unit.file}/`, "the course's page")}`,
    h1: qTitle(q),
    lede: "The course's official practice, with its own wording and worked answers. Pick an answer and it's checked at once. Solution opens the course's worked answer.",
  });
}

/* ---------------------------------------------------------------- the exams */
const examName = (p: ExamPage) => (p.q === "ec" ? "Extra credit" : `Q${p.q}`);

function examTask(e: Exam, page: ExamPage, part: ExamPart, item: ExamItem) {
  const { boxes } = part;
  if (item.key.length !== boxes.length) throw new Error(`exam ${item.label}: ${item.key.length} keys for ${boxes.length} boxes`);
  const keyLine = boxes.map((b, i) => `${inline(b.label)} <b>${item.key[i]}</b>`).join(" · ");
  return taskHtml({
    id: `cse331-mt-${page.id}-${item.label}`,
    heading: `${item.label}. ${inline(item.heading)}`,
    prompt: item.prompt ? md(item.prompt) : "",
    specs: boxes.map((b, i) => ({ part: `p${i + 1}`, answer: item.key[i], options: b.options, label: inline(b.label) })),
    written: part.written ? { label: "Your answer", placeholder: "Write it as you would on the exam: …" } : undefined,
    work: part.work,
    steps: item.steps.map(md),
    answer: `${keyLine ? `<p>${keyLine}</p>` : ""}${md(item.summary)}`,
    hold: Boolean(e.submit) && page.q !== "ec",
  });
}

const graded = (e: Exam) => e.pages.filter((p) => p.q !== "ec").flatMap((p) => p.parts.flatMap((part) => part.items));

function examPage(e: Exam, p: ExamPage) {
  const where = p.q === "ec" ? "extra credit" : `question ${p.q} of ${e.pages.filter((x) => x.q !== "ec").length}`;
  return pageHtml({
    id: p.id,
    dataTitle: `${e.name} ${examName(p)}: ${p.title}`,
    where: [`${e.name} · ${where}`, p.points, ...e.links.map(([text, url]) => link(url, text))].join(" · "),
    h1: p.title,
    lede: `${e.about} ${p.q === "ec"
      ? "Write each answer, then open the solution: the official answer and how the points were given."
      : e.submit === "page"
        ? `Nothing is checked until you press Submit for this question; then every answer shows right or wrong and Solution opens ${e.solution}.`
        : e.submit === "exam"
          ? `Take it like the exam: press Start and you have ${e.minutes} minutes, timed question by question. Nothing is checked until you submit at the end of the last question; then every answer shows right or wrong and Solution opens ${e.solution}.`
          : `Pick an answer and it's checked at once. Solution opens ${e.solution}.`}`,
    listing: p.listing ? md(p.listing) : null,
    blocks: p.parts.flatMap((part) => [intro(md(part.intro)), ...part.items.map((it) => examTask(e, p, part, it))]),
    exam: e.submit && p.q !== "ec" ? { key: p.id.split("-")[0], name: e.name, submit: e.submit, minutes: e.submit === "exam" ? e.minutes : undefined } : undefined,
  });
}

/* ---------------------------------------------------------------- the whole page */
const units = UNITS.map((u) => ({ ...u, questions: parseUnit(u) }));
const count = units.reduce((n, u) => n + u.questions.reduce((m, q) => m + q.items.length, 0), 0);
const examRails = EXAMS.map((e) => `    <div>
      <h2>${e.name}</h2>
      <ol class="modules">
${e.pages.map((p) => `        <li><a href="#${p.id}">${examName(p)}: ${esc(p.title)}</a></li>`).join("\n")}
      </ol>
    </div>`);
const rail = [...examRails, ...units.map((u) => `    <div>
      <h2>${u.title}</h2>
      <ol class="modules">
${u.questions.map((q) => `        <li><a href="#${u.id}-q${q.n}">Q${q.n}: ${qTitle(q)}</a></li>`).join("\n")}
      </ol>
    </div>`)].join("\n");

const EXAM_CARDS: [verb: string, blurb: string][] = [
  ["Take it", "All eight questions as they were printed: true or false, spec strength, Hoare triples, loop checks, a list kept in a map, souptyping, hash codes and test coverage."],
  ["Then", "The course's mock, posted the week before: spec strength, coverage, Hoare triples, loop checks, a deli line's RI and AF, polygons, and a polyline's equals."],
  ["More", "A new exam in the same eight-question format, with new code in every question. Its keys are checked by brute force."],
  ["Another", "A second new exam, written to match the real midterm's difficulty and checked blind against it. Keys checked by brute force."],
  ["And one more", "A third new exam at the real midterm's difficulty, with harder RI and subtyping questions: a lazy set and a lockable playlist. Keys checked by brute force."],
  ["And a fourth", "A fourth new exam, timed like the real one: 50 minutes and one Submit at the end. Tuned to the real midterm's sharpest edge cases: overlapping spec domains and a throw, two <code>if</code>s in a row, both halves of a flag invariant, a claim false of the empty list, and checked and unchecked exceptions in subtypes. Keys checked by brute force."],
];
const examCards = EXAMS.map((e, i) => {
  const ec = e.pages.some((p) => p.q === "ec") ? " + extra credit" : "";
  return `    <a class="day" href="#${e.pages[0].id}"><strong>${EXAM_CARDS[i][0]}</strong><span>${e.name} · ${graded(e).length} items${ec}</span><span>${EXAM_CARDS[i][1]}</span></a>`;
}).join("\n");
const examCount = EXAMS.reduce((n, e) => n + graded(e).length, 0);

const cards = units.map((u, i) => `    <a class="day" href="#${u.id}-q1"><strong>${i < 2 ? "Start here" : i < 5 ? "Next" : "Then"}</strong><span>${u.title} · ${u.questions.reduce((m, q) => m + q.items.length, 0)} items</span><span>${BLURB[u.id]}</span></a>`).join("\n");

const html = `<!doctype html>
<!--
  CSE 331 (26au) · midterm practice. Built by checks/cse331/midterm/build.ts from six exams (this quarter's midterm
  and its key in exam.ts, the course's mock in mock.ts, four new mocks in extra-mock.ts, extra-mock-2.ts, extra-mock-3.ts and extra-mock-4.ts; sources in
  materials/cse331/midterm/actual/ and mock/) and the course's six official practice units
  (materials/cse331/midterm/practice/*.html). URLs are in materials/cse331/midterm/sources.json. Don't edit by hand:
  change build.ts or the exam files and rerun build.ts. verify.ts checks every key against the course's answers and
  rechecks the computable ones by brute force.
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
    <a class="brand" href="#home"><span class="brand-kicker">CSE 331 · midterm</span>Midterm practice<small>six exams and six practice units</small></a>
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
    <p class="lede">This quarter's midterm with its official key, the course's mock midterm, and four new mocks in the same format: ${examCount} items. Then the course's six official practice units, ${count} more in the exam's format. Pick an answer in each box, check it, and open the worked answer.</p>
  </div>

  <h2>The exam</h2>
  <div class="table-wrap">
  <table class="plain due">
    <tr><th>When</th><td><span class="today-chip" data-date="2026-11-13">Fri Nov 13</span>, in lecture. 50 minutes, one letter-size sheet of handwritten notes.</td></tr>
    <tr><th>Covers</th><td>Lectures 1–16: specifications, testing, reasoning and loops, ADTs, exceptions, subtyping, equality. Not generics, readings or web code.</td></tr>
    <tr><th>Points</th><td>264: Question 1 is 12, Questions 2–8 are 36 each. Extra credit adds up to 6.</td></tr>
  </table>
  </div>

  <h2>The exams</h2>
  <div class="week">
${examCards}
  </div>

  <h2>The practice units</h2>
  <div class="week">
${cards}
  </div>

  <h2>How these pages work</h2>
  <div class="prose"><ul>
    <li>Each page is one question from an exam or from the course's practice page. The real exam and the course's mock keep the course's wording; the new mock is written for this site in the same style. The answer boxes are the exam's boxes: T or F, Y or N, S, W or I, or a letter.</li>
    <li>The practice units check each box as soon as you pick. The exams don't: on the course's mock and the first three new mocks you submit one question page at a time. The real exam and extra mock midterm 4 are timed, 50 minutes each: press Start, the clock keeps your time on each question, and you submit once at the end of the last question. Then every answer shows right or wrong, you get your score by question, and every sitting's score is kept. Solution opens the worked answer, ending with the key. The practice pages have hints above their items; the exams have none.</li>
    <li>On a wide screen the code stays beside the items. On a narrow one, the Code button brings it back once it scrolls away.</li>
    <li>Subtyping practice and the exam's extra credit ask for written answers. Write yours in its box, open the solution, and mark how it went.</li>
    <li>Your answers save to your account like every other week's.</li>
  </ul></div>
</section>

${EXAMS.flatMap((e) => e.pages.map((p) => examPage(e, p))).join("\n\n")}

${units.flatMap((u) => u.questions.map((q) => practicePage(u, q, u.questions.length))).join("\n\n")}

</main>
</div>

<div class="toasts" id="toasts" aria-live="polite" aria-atomic="false"></div>

<script src="../../courses.ts"></script>
<script src="../../core/grader.ts"></script>
<script src="../../core/store.ts"></script>
<script src="week.ts"></script>
<script src="../../core/app.ts"></script>
</body>
</html>
`;

writeFileSync(join(ROOT, "site/cse331/midterm/index.html"), html);
console.log(`wrote site/cse331/midterm/index.html: ${EXAMS.map((e) => `${e.name} (${graded(e).length} items)`).join(", ")}, ${units.length} units (${count} items)`);
