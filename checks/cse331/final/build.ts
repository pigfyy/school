import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import type { Item, Question, Unit, UnitGroup } from "./units.ts";
import { MOCK_FINAL, WALKTHROUGH_VIDEO_URL } from "./mock.ts";
import { EXTRA_MOCK } from "./extra-mock.ts";
import { EXTRA_MOCK_2 } from "./extra-mock-2.ts";
import { EXTRA_MOCK_3 } from "./extra-mock-3.ts";
import type { Exam, ExamItem, ExamPage, ExamPart } from "./mock.ts";

const COURSE = "https://courses.cs.washington.edu/courses/cse331/26au";
const LECTURES = `${COURSE}/lectures`;
const WALKTHROUGH = `${COURSE}/written-practice/midterm-walkthrough/`;
const EXAMS = `${COURSE}/exams/`;
const EXAMS_LIST: Exam[] = [MOCK_FINAL, EXTRA_MOCK_3, EXTRA_MOCK, EXTRA_MOCK_2];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const link = (href: string, text: string) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const itemCount = (qs: Question[]) => qs.reduce((n, q) => n + q.items.length, 0);

type Options = Record<string, string>;
const letters = (names: string[]): Options => Object.fromEntries(names.map((n, i) => [String.fromCharCode(65 + i), n ? `${String.fromCharCode(65 + i)} · ${n}` : String.fromCharCode(65 + i)]));
const PATTERN_NAMES = ["Static factory", "Factory Method", "Singleton", "Interning", "Builder", "Adapter", "Decorator", "Proxy", "Observer"];
const COMPATIBLE: Options = { Y: "Y, compatible", N: "N, not compatible" };
const GOOD_EQUALS: Options = { T: "T, good equals", F: "F, not good" };
const YN_COMPILES: Options = { Y: "Y, compiles", N: "N, fails to compile" };

type Box = { unit: string; q?: number; heads: string[]; items?: string; options: Options; label?: (head: string) => string };
const LOOP_CHECKS: Record<string, string> = {
  "Check (1)": "(1) <code>P</code> implies <code>I</code>",
  "Check (2)": "(2) the body keeps <code>I</code>",
  "Check (3)": "(3) <code>I</code> at exit implies <code>Q</code>",
};
const BOXES: Box[] = [
  { unit: "equalities", q: 1, heads: ["E1", "E2", "E3", "E4"], options: COMPATIBLE, label: (h) => `Compatible with ${h}?` },
  { unit: "equalities", q: 2, heads: ["Good equals?"], options: GOOD_EQUALS },
  { unit: "equalities", q: 3, heads: ["Good equals?"], options: GOOD_EQUALS },
  { unit: "equalities", q: 3, heads: ["Equal hash codes?"], options: COMPATIBLE },
  { unit: "generics", q: 1, heads: ["Legal?"], options: { Y: "Y, legal", N: "N, illegal" } },
  { unit: "generics", q: 2, heads: ["Compiles?"], options: { T: "T, compiles", F: "F, fails to compile" } },
  { unit: "generics", q: 3, heads: ["Body", "Call 1", "Call 2", "Call 3"], options: YN_COMPILES },
  { unit: "patterns", q: 1, heads: ["Pattern"], options: letters(PATTERN_NAMES.slice(0, 8)) },
  { unit: "patterns", q: 2, heads: ["Pattern"], options: letters(PATTERN_NAMES) },
  { unit: "patterns", q: 3, heads: ["Pattern"], options: letters(["Adapter", "Decorator", "Proxy"]) },
  { unit: "patterns", q: 4, heads: ["Refused?"], options: { T: "T, javac refuses", F: "F, javac accepts" } },
  { unit: "web", q: 1, heads: ["Snippet"], options: letters(Array(10).fill("")) },
  { unit: "web", heads: ["Choice"], options: letters(Array(4).fill("")) },
  { unit: "web", heads: ["Bug?"], options: { Y: "Y, bug", N: "N, no bug" } },
  { unit: "web", q: 4, heads: ["Status"], options: { 200: "200", 400: "400", 404: "404" } },
  { unit: "specs", heads: ["Answer"], options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" }, label: () => "The first spec is" },
  { unit: "subtyping", heads: ["Behavioral subtype?", "Subtype?"], options: { Y: "Y, subtype", N: "N, not a subtype" } },
  { unit: "testing", heads: ["Statement coverage?", "Branch coverage?", "Loop coverage?", "Some test fails?"], options: { Y: "Y, yes", N: "N, no" } },
  { unit: "hoare", heads: ["Valid?"], options: { T: "T, valid", F: "F, not valid" } },
  { unit: "loops", heads: Object.keys(LOOP_CHECKS), options: { Y: "Y, passes", N: "N, fails" }, label: (h) => LOOP_CHECKS[h] },
  { unit: "adts", heads: ["Answer"], items: "abcdef", options: { T: "T, always true", F: "F, not always" }, label: () => "True of every object?" },
  { unit: "adts", heads: ["Answer"], items: "g", options: letters(Array(4).fill("")), label: () => "AF(this) = option" },
];

function boxFor(unit: Unit, q: Question, item: Item, head: string, value: string) {
  const found = BOXES.filter((b) => b.unit === unit.id && (b.q === undefined || b.q === q.n) && b.heads.includes(head) && (!b.items || b.items.includes(item.label)));
  const where = `${unit.id} Q${q.n} ${item.label} "${head}"`;
  if (found.length !== 1) throw new Error(`${where}: ${found.length} box rules match`);
  if (!(value in found[0].options)) throw new Error(`${where}: the course's key ${value} is not one of ${Object.keys(found[0].options).join(", ")}`);
  return { options: found[0].options, label: found[0].label ? found[0].label(head) : head };
}

type HeadingRule = { format: (item: Item, text: string) => string; keepLines?: boolean; moveToPrompt?: boolean };
const named = (noun: string, extra: Partial<HeadingRule> = {}): HeadingRule => ({ format: (it) => `${noun} ${it.label}`, ...extra });
const HEADINGS: Record<string, HeadingRule> = {
  "equalities-q2": named("Proposal"),
  "patterns-q1": named("Scenario", { moveToPrompt: true }),
  "patterns-q2": named("Scenario", { moveToPrompt: true }),
  "patterns-q3": named("Scenario"),
  "patterns-q4": named("Claim"),
  "web-q1": { format: (_, h) => h },
  "web-q2": { format: (_, h) => h },
  hoare: named("Triple"),
  loops: { format: (it, h) => `Candidate ${it.label}: <code>I</code> = ${h}` },
  testing: { format: (it, h) => `Row ${it.label}: ${h}`, keepLines: true },
  specs: { format: (it) => `${it.label}: spec ${it.label[0]} versus spec ${it.label[1]}` },
};

function headingAndPrompt(unit: Unit, q: Question, item: Item) {
  const id = `${unit.id}-q${q.n}`;
  const rule = HEADINGS[id] || HEADINGS[unit.id];
  const joined = rule?.keepLines ? item.heading : item.heading.replace(/<\/code><br\/?><code>/g, " ").replace(/\( /g, "(");
  const text = joined.replace(/<br\/?>/g, " ");
  if (!rule && !text) throw new Error(`${id} ${item.label}: the course gives no heading and no formatter names one`);
  const heading = rule ? rule.format(item, text) : `${item.label}. ${text}`;
  const prompt = rule?.moveToPrompt ? `<p>${text}</p>${item.prompt}` : item.prompt;
  return { heading, prompt };
}

type Sheet = { label: string; btn?: string; start?: RegExp; end?: RegExp };
const CODE_SHEET: Sheet = { label: "The code" };
const EQUALS_LIST_END = /<\/ul>/;
const PATTERN_LIST_START = /<ul>/;
const PATTERN_LIST_END = /<\/ul>\s*$/;
const BEFORE_PART_1 = /<\/div>(?=\s*<h3 class="part-head">Part 1)/;
const SHEETS: Record<string, Sheet> = {
  "equalities-q1": { ...CODE_SHEET, end: EQUALS_LIST_END },
  "patterns-q1": { label: "Patterns", btn: "Patterns", start: PATTERN_LIST_START, end: PATTERN_LIST_END },
  "patterns-q2": { label: "Patterns", btn: "Patterns", start: PATTERN_LIST_START, end: PATTERN_LIST_END },
  "web-q1": { ...CODE_SHEET, end: BEFORE_PART_1 },
};
const PART_HEAD = /<h3 class="part-head">[^<]*<\/h3>/g;
const divBalance = (s: string) => (s.match(/<div[\s>]/g) || []).length - (s.match(/<\/div>/g) || []).length;

function splitSheet(id: string, intro: string): { sheet: Sheet; ref: string; rest: string } | null {
  const sheet = SHEETS[id] || CODE_SHEET;
  let start = 0, end: number;
  if (sheet.start) {
    const m = sheet.start.exec(intro);
    if (!m) throw new Error(`${id}: the reference column's start is not in the intro`);
    start = m.index;
  }
  if (sheet.end) {
    const m = sheet.end.exec(intro.slice(start));
    if (!m) throw new Error(`${id}: the reference column's end is not in the intro`);
    end = start + m.index + m[0].length;
  } else {
    const last = intro.lastIndexOf("</pre>");
    if (last < 0) return null;
    end = last + 6;
    const close = /^\s*<\/div>/.exec(intro.slice(end));
    if (close && divBalance(intro.slice(0, end)) > 0) end += close[0].length;
  }
  const ref = intro.slice(start, end);
  const heads = (ref.match(PART_HEAD) || []).join("\n");
  const rest = [intro.slice(0, start), heads, intro.slice(end)].map((s) => s.trim()).filter(Boolean).join("\n");
  if (divBalance(ref) || divBalance(rest)) throw new Error(`${id}: the reference column splits a div`);
  return { sheet, ref: ref.replace(PART_HEAD, "").trim(), rest };
}

const LOOP_COV = "Loop coverage: the body runs zero times, once, and more than once, in some test each, counting only the numbers of runs that some allowed input gives.";
const SPEC_HINT = "Compare preconditions first: a stronger spec requires no more. Then compare postconditions on the calls both allow: a stronger spec allows no more results.";
const SUBTYPE_HINT = "A behavioral subtype keeps every promise of the supertype: every call the supertype permits, it permits too, with at least the same promised result. The class comment is a promise too.";
const PATTERN_GROUPS = "First ask what the problem is about: making objects (letters A to E) or wrapping one object in another (F to H)";
const WRAPPERS = "For a wrapper, ask whether it changes the interface (Adapter), keeps it and changes what calls do (Decorator), or keeps it and controls whether calls get through (Proxy). For making objects, ask how many there are and who decides: one in all (Singleton), one per value (Interning), parts set by name (Builder), a subclass deciding (Factory method), or one static method deciding (Static factory).";
const STATUS_HINT = "A status in the 200s means success, 400 a bad request, 404 no such path, and 500 a failure in the server.";
const HINTS: Record<string, string[]> = {
  "equalities-q1": [
    "For each column, list the fields its equals compares. A compatible hash code uses only fields that equal objects must share.",
    "To show N, find two Parts that the column's equals calls equal but whose hash codes differ. Change one field at a time, starting from <code>(\"nail\", 1.0, 1)</code>.",
  ],
  "equalities-q2": [
    "Check each requirement: true for the same set in any order, false for a different set, symmetric, false for <code>null</code> or a non-<code>IntSet</code>, ends normally, and leaves both arrays unchanged.",
    "Try small pairs: <code>[1, 2]</code> with <code>[2, 1]</code>, <code>[1]</code> with <code>[1, 2]</code> both ways round, and two separate objects for one set.",
  ],
  "equalities-q3-p0": [
    "Two Courses stand for the same value when their departments match ignoring case and their numbers match. For each change, ask whether it still answers true for every such pair and false for every other argument, <code>null</code> included.",
    "Try <code>(\"cse\", 331)</code> with <code>(\"CSE\", 331)</code>, and <code>(\"CSE\", 331)</code> with <code>(\"CHEM\", 331)</code>. For an added method, ask which <code>equals</code> a call runs when the argument is declared a <code>Course</code>, and when it is declared an <code>Object</code>.",
  ],
  "equalities-q3-p1": [
    "A hash code may use only what every two equal Courses share: the department ignoring case, and the number.",
    "Try two equal Courses that differ in what <code>equals</code> ignores: <code>\"cse\"</code> against <code>\"CSE\"</code>, or two titles.",
  ],
  "generics-q1-p0": [
    "A list takes an element only if every list its type could stand for takes it. <code>List&lt;? extends X&gt;</code> could be a list of X or of any subtype of X; <code>List&lt;? super X&gt;</code> a list of X or of any supertype of X.",
    "Ask whether some list the variable could hold would refuse this element.",
  ],
  "generics-q1-p1": [
    "What <code>get</code> returns has the list's element type. With <code>? extends X</code> you know it is an X; with <code>? super X</code> only that it is an Object.",
    "Then ask whether that type fits the variable without a cast: a subtype fits a supertype's variable, not the other way round.",
  ],
  "generics-q2": [
    "An assignment compiles when every list the right side could hold is a list the left side allows.",
    "Write each type as the set of element types it allows (<code>? super Trumpet</code>: Trumpet and each of its supertypes), then ask whether the right side's set is inside the left side's.",
  ],
  "generics-q3": [
    "Body: under the signature, what type do <code>x.get(0)</code> and <code>y.get(0)</code> have? The body calls <code>seats()</code> on both and returns one of them, so both must be Boats and each must fit the return type.",
    "Each call: look for one type for <code>T</code>, within its bound, that makes both arguments fit their parameters and the result fit the variable it is stored in.",
  ],
  "patterns-q1": [`${PATTERN_GROUPS}. Then pick within the group.`, WRAPPERS],
  "patterns-q2": [`${PATTERN_GROUPS}, or being told of changes (I). Then pick within the group.`, WRAPPERS],
  "patterns-q3": [
    "Ask whether the request needs an interface the class lacks (Adapter), adds behavior while keeping <code>FleaMarket</code> (Decorator), or decides whether a call reaches the market at all (Proxy).",
    "Compare each request with the classes printed beside it, one per pattern.",
  ],
  "patterns-q4": [
    "<code>javac</code> checks types: that each method called exists and takes those arguments, that a class that is not abstract implements every abstract method, and that an override declares no new checked exception.",
    "It never checks what a comment promises or what happens when the program runs. Ask whether each claim is about a type or about a promise.",
  ],
  "web-q1-p0": [
    "Read each blank's line and the line after it: what kind of value goes there, a string, the result of a promise, or a function for the browser to call?",
    "Check names against the comment atop <code>PartyServer.java</code> (which field it reads) and against <code>index.html</code> (which element holds what the visitor typed).",
  ],
  "web-q1-p1": [
    "Read the comment atop <code>PartyServer.java</code>: each request's method, path and field, and what it sends back.",
    STATUS_HINT,
  ],
  "web-q2-p0": [
    "Match each blank with the comment atop <code>SongServer.java</code>: the path, the method, the field it reads, and the reply's JSON.",
    "<code>fetch</code> gives a promise of a response, and <code>response.json()</code> a promise of its body.",
  ],
  "web-q2-p1": [
    "Read the comment atop <code>SongServer.java</code>: what the request carries and what each case must send back.",
    STATUS_HINT,
  ],
  "web-q3": [
    "Compare each line of <code>app.js</code> with the comment atop <code>PollServer.java</code>: the path, the field's name, and the reply's shape. The Network tab shows what the page sent.",
    "Ask of each line: if every other line were right, would this one still have to change?",
  ],
  "web-q4-p0": [
    "Compare each line with the comments atop <code>ListServer.java</code>: the path, the query parameter or body field, the JSON key, and the status for a missing item.",
    "The Network tab shows what each request got back. Follow each request through <code>handle</code> into the method it reaches.",
  ],
  "web-q4-p1": [
    "Run each request through <code>handle</code> as printed: first its method and path, then the checks in the method it reaches.",
    "<code>getRawQuery()</code> is <code>null</code> when the URL has no <code>?</code>, and <code>parseForm(null)</code> is an empty map. Notice where each method reads its fields from.",
  ],
  "specs-q1": [SPEC_HINT, "Pick one input, such as <code>n = 4</code>, and list the results each spec allows. If each spec asks or allows something the other does not, they are incomparable."],
  "specs-q2": [SPEC_HINT, "Pick a small input each spec allows, perfect square or not, and list the results each spec permits. If each spec asks or allows something the other does not, they are incomparable."],
  "specs-q3": [SPEC_HINT, "Take one title of each kind (on a shelf, on loan, not owned) and write what each spec requires and promises for it. If each spec asks or allows something the other does not, they are incomparable."],
  "subtyping-q1": [
    "For each method of the second type, compare the two specs: the first type's <code>@requires</code> must be no stronger, and its <code>@effects</code> must promise at least as much. Methods only the first type has don't matter.",
    "An interface that declares a method again gives it a new spec; one that doesn't keeps the spec it inherits. Write out each type's <code>sit</code> and <code>recline</code> before you compare.",
  ],
  "subtyping-q2": [SUBTYPE_HINT, "Look for one call the supertype permits and the subtype rejects (a stronger <code>@requires</code>), or a promise the supertype makes and the subtype breaks (a weaker <code>@effects</code> or <code>@return</code>)."],
  "subtyping-q3": [SUBTYPE_HINT, "Look for one call the supertype permits and the subtype rejects, or a promise the supertype makes that the subtype breaks. Try a short run, such as two <code>add</code>s and a <code>remove</code>."],
  "testing-q1": [
    `Trace each array through the code. Statement coverage: every statement runs in some test. Branch coverage: every condition, the loop's included, is true in some test and false in some test. ${LOOP_COV}`,
    "For \"some test fails\": find the mistake by comparing the code with the spec, then ask whether any array in the row shows it.",
  ],
  "testing-q2": [
    `Trace each array through the code with <code>x = 5</code>. Statement coverage: every statement runs in some test. Branch coverage: every condition, the loop's included, is true in some test and false in some test. ${LOOP_COV}`,
    "For \"some test fails\": find the mistake by comparing the code with the spec, then ask whether any array in the row shows it.",
  ],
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
};

const BLURB: Record<string, string> = {
  equalities: "Which hash codes fit which equals, which equals methods are good: furniture parts, a set of integers, a course code.",
  generics: "Which lines compile with wildcards and bounds: food in lists, instruments, and one method under five signatures.",
  patterns: "Name the pattern for each problem, tell adapter from decorator from proxy, and say what javac checks.",
  web: "Fill the blanks of two small web apps, find the buggy lines of two more, and give the status each request gets.",
  specs: "Is the first specification stronger, weaker, or incomparable to the second? New since the midterm: Find a shelf.",
  subtyping: "Is the first type a behavioral subtype of the second? New since the midterm: Chairs. Then counters and worklists.",
  testing: "Which coverage does each set of tests reach, and does any test catch the mistake?",
  hoare: "Is each triple valid? Forward and backward reasoning through assignments, sequences, conditionals and a loop.",
  loops: "For each candidate invariant, which of the three loop checks pass?",
  adts: "Which claims are representation invariants of Tally and IntSet, and which is the abstraction function?",
};

function adapt(html: string) {
  return html
    .replace(/<div class="(?:stepper )?(?:backward )?highlight"><pre><code>/g, '<pre class="code"><code>')
    .replace(/<\/code><\/pre><\/div>/g, "</code></pre>")
    .replace(/<div class="stepper-captions">/g, '<div class="walk">')
    .replace(/<a href="(https?:[^"]+)">/g, '<a href="$1" target="_blank" rel="noopener">')
    .replace(/<p><strong>(Part \d+)<\/strong><\/p>/g, '<h3 class="part-head">$1</h3>');
}

type Spec = { part: string; answer: string; options: Options; label: string };
function specHtml(s: Spec) {
  const opts = Object.entries(s.options).map(([v, l]) => `${v}:${l}`).join("|");
  return `    <div class="answer-spec" data-part="${s.part}" data-type="choice" data-answer="${s.answer}" data-options="${esc(opts)}" data-label="${esc(s.label)}"></div>`;
}

function taskHtml(unit: Unit, q: Question, item: Item) {
  const boxes = item.keys.map((k) => ({ ...boxFor(unit, q, item, k.head, k.value), answer: k.value }));
  const specs = boxes.map((b, i) => specHtml({ part: `p${i + 1}`, answer: b.answer, options: b.options, label: b.label }));
  if (unit.id === "subtyping") specs.push(`    <div class="answer-spec" data-part="why" data-type="self" data-long data-label="Your justification" data-placeholder="A call or a promise that shows it: …"></div>`);
  const { heading, prompt } = headingAndPrompt(unit, q, item);
  const keyLine = boxes.map((b) => `${b.label} <b>${b.answer}</b>`).join(" · ");
  const steps = [item.summary, ...item.steps].map(adapt);
  return `  <article class="task" data-id="cse331-fn-${unit.id}-q${q.n}-${item.label.toLowerCase()}" data-part-checks data-compact${unit.id === "hoare" ? " data-work" : ""}>
    <h2>${heading}</h2>
${prompt ? `    ${adapt(prompt)}\n` : ""}${specs.join("\n")}
    <div class="solution"><div class="steps"><ol>
${steps.map((s) => `      <li>${s}</li>`).join("\n")}
      <li class="answer"><p>${keyLine}</p></li>
    </ol></div></div>
  </article>`;
}

const qTitle = (q: Question) => q.title.replace(/^Question \d+:\s*/, "").replace(/^Hoare Triples$/, "Hoare triples");

/* ---------------------------------------------------------------- mock.ts's markup to HTML */
function inline(s: string) {
  return s.split(/«([^»]*)»/).map((part, i) => (i % 2 ? `<code>${esc(part)}</code>` : esc(part)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, text: string, url: string) => link(url.replace(/^L\//, `${LECTURES}/`), text)))).join("");
}

function md(src: string) {
  const out: string[] = [];
  const lists: { tag: "ul" | "ol"; indent: number }[] = [];
  const close = (indent: number) => { while (lists.length && lists[lists.length - 1].indent >= indent) out.push(`</li></${lists.pop()!.tag}>`); };
  let code: { lines: string[]; listing: string | null } | null = null;
  for (const line of src.trim().split("\n")) {
    if (code) {
      if (line.trim() === "~~~") {
        if (code.listing !== null) {
          const rows = code.lines.map((l, i) => `<div class="ln"><span class="no">${i + 1}</span><span class="src">${esc(l)}</span></div>`).join("");
          out.push(`${code.listing ? `<p class="code-label">${esc(code.listing)}</p>` : ""}<pre class="code listing">${rows}</pre>`);
        } else {
          out.push(`<pre class="code"><code>${esc(code.lines.join("\n"))}\n</code></pre>`);
        }
        code = null;
      } else code.lines.push(line);
      continue;
    }
    const fence = /^~~~(?:listing(?:\s+(.*))?)?$/.exec(line.trim());
    if (fence) { close(0); code = { lines: [], listing: line.trim().startsWith("~~~listing") ? (fence[1] ?? "").trim() : null }; continue; }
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

function examTask(e: Exam, page: ExamPage, part: ExamPart, item: ExamItem) {
  const { boxes } = part;
  if (item.key.length !== boxes.length) throw new Error(`exam ${page.id} ${item.label}: ${item.key.length} keys for ${boxes.length} boxes`);
  const specs = boxes.map((b, i) => {
    if (!(item.key[i] in b.options)) throw new Error(`exam ${page.id} ${item.label}: key ${item.key[i]} is not an option`);
    return specHtml({ part: `p${i + 1}`, answer: item.key[i], options: b.options, label: inline(b.label) });
  });
  const keyLine = boxes.map((b, i) => `${inline(b.label)} <b>${item.key[i]}</b>`).join(" · ");
  const heading = /^(?:Triple|Candidate|Row)\s/.test(item.heading) ? inline(item.heading) : `${item.label}. ${inline(item.heading)}`;
  return `  <article class="task" data-id="cse331-fn-${page.id}-${item.label.toLowerCase()}" data-part-checks data-compact${e.submit ? " data-hold" : ""}${part.work ? " data-work" : ""}>
    <h2>${heading}</h2>
${item.prompt ? `    ${md(item.prompt)}\n` : ""}${specs.join("\n")}
    <div class="solution"><div class="steps"><ol>
${item.steps.map((s) => `      <li>${md(s)}</li>`).join("\n")}
      <li class="answer"><p>${keyLine}</p>${md(item.summary)}</li>
    </ol></div></div>
  </article>`;
}

const examItems = (e: Exam) => e.pages.flatMap((p) => p.parts.flatMap((part) => part.items));
const examBoxes = (e: Exam) => examItems(e).reduce((n, it) => n + it.key.length, 0);

function examPage(e: Exam, p: ExamPage) {
  const key = p.id.split("-")[0];
  const bar = e.submit ? `  <div class="exam-bar" data-exam="${key}"></div>\n` : "";
  const blocks = p.parts.flatMap((part) => [
    part.intro ? `  <div class="prose part-intro">\n${md(part.intro)}\n  </div>` : "",
    ...part.items.map((it) => examTask(e, p, part, it)),
  ]).filter(Boolean);
  const items = `${bar}  <div data-progress-bar></div>\n${blocks.join("\n\n")}`;
  const ref = [p.rawListingPrefix, p.listing ? md(p.listing) : ""].filter(Boolean).join("\n");
  const refLabel = p.refLabel ?? "The code";
  const body = ref
    ? `  <div class="sheet">\n  <aside class="sheet-ref" aria-label="${esc(refLabel)}"${p.refLabel ? ` data-btn="${esc(p.refLabel)}"` : ""}>\n${ref}\n  </aside>\n  <div class="sheet-items">\n${items}\n  </div>\n  </div>`
    : items;
  const examAttrs = e.submit ? ` data-exam="${key}" data-exam-name="${esc(e.name)}" data-submit="${e.submit}"${e.submit === "exam" ? ` data-minutes="${e.minutes}"` : ""}` : "";
  const lede = `${e.about} ${e.submit === "exam"
    ? `Take it like the exam: press Start and you have ${e.minutes} minutes, timed question by question. Nothing is checked until you submit at the end of Q${e.pages.length}; then every answer shows right or wrong and Solution opens ${e.solution}.`
    : e.submit === "page"
      ? `Nothing is checked until you press Submit for this question; then every answer shows right or wrong and Solution opens ${e.solution}.`
      : `Pick an answer and it's checked at once. Solution opens ${e.solution}.`}`;
  return `<section class="page" id="${p.id}" data-title="${esc(`${e.name} Q${p.q}: ${p.title}`)}"${examAttrs}>
  <p class="where">${[`${e.name} · question ${p.q} of ${e.pages.length}`, p.points, ...e.links.map(([text, url]) => link(url, text))].join(" · ")}</p>
  <h1>${esc(p.title)}</h1>
  <p class="lede">${lede}</p>
${body}

  <nav class="pager"></nav>
</section>`;
}

function practicePage(unit: Unit, q: Question, qCount: number) {
  const id = `${unit.id}-q${q.n}`;
  const firstIntro = adapt(q.parts[0].intro);
  const sheet = splitSheet(id, firstIntro);
  const blocks = q.parts.map((part, pi) => {
    const text = pi ? adapt(part.intro) : sheet ? sheet.rest : firstIntro;
    const hints = HINTS[`${id}-p${pi}`] || (pi === 0 ? HINTS[id] : null);
    return [
      text && `  <div class="prose part-intro">\n${text}\n  </div>`,
      hints && `  <details class="more hints-once"><summary>Stuck? Hints for these</summary><ol>${hints.map((h) => `<li>${h}</li>`).join("")}</ol></details>`,
      ...part.items.map((it) => taskHtml(unit, q, it)),
    ].filter(Boolean).join("\n");
  });
  if (!HINTS[id] && !HINTS[`${id}-p0`]) throw new Error(`${id}: no hints`);
  const items = `  <div data-progress-bar></div>\n${blocks.join("\n\n")}`;
  const body = sheet
    ? `  <div class="sheet">\n  <aside class="sheet-ref" aria-label="${sheet.sheet.label}"${sheet.sheet.btn ? ` data-btn="${sheet.sheet.btn}"` : ""}>\n${sheet.ref}\n  </aside>\n  <div class="sheet-items">\n${items}\n  </div>\n  </div>`
    : items;
  return `<section class="page" id="${id}" data-title="${esc(`${unit.title} Q${q.n}: ${qTitle(q)}`)}">
  <p class="where">${unit.title} · question ${q.n} of ${qCount} · ${link(`${COURSE}/practice/${unit.file}/`, "the course's page")}</p>
  <h1>${qTitle(q)}</h1>
  <p class="lede">The course's official practice, with its own wording and worked answers. Pick an answer and it's checked at once. Solution opens the course's worked answer.</p>
${body}

  <nav class="pager"></nav>
</section>`;
}

const units = UNITS.map((u) => ({ ...u, questions: parseUnit(u) }));
const GROUPS: Record<UnitGroup, { title: string; verb: [string, string] }> = {
  new: { title: "New for the final", verb: ["Start here", "Next"] },
  cumulative: { title: "Cumulative review", verb: ["Review", "Review"] },
};
const group = (g: UnitGroup) => units.filter((u) => u.group === g);
const groupStats = (g: UnitGroup) => {
  const us = group(g);
  return { units: us.length, questions: us.reduce((n, u) => n + u.questions.length, 0), items: us.reduce((n, u) => n + itemCount(u.questions), 0) };
};
const stats = { new: groupStats("new"), cumulative: groupStats("cumulative") };
const total = stats.new.items + stats.cumulative.items;
const mockItemCount = examItems(MOCK_FINAL).length;
const mockBoxCount = examBoxes(MOCK_FINAL);
const extraItemCount = examItems(EXTRA_MOCK).length;
const extraBoxCount = examBoxes(EXTRA_MOCK);
const extra2ItemCount = examItems(EXTRA_MOCK_2).length;
const extra2BoxCount = examBoxes(EXTRA_MOCK_2);
const extra3ItemCount = examItems(EXTRA_MOCK_3).length;
const extra3BoxCount = examBoxes(EXTRA_MOCK_3);

const cards = (g: UnitGroup) => group(g).map((u, i) =>
  `    <a class="day" href="#${u.id}-q1"><strong>${i ? GROUPS[g].verb[1] : GROUPS[g].verb[0]}</strong><span>${u.title} · ${u.questions.length} questions · ${itemCount(u.questions)} items</span><span>${BLURB[u.id]}</span></a>`).join("\n");

// One folding row per exam or unit (core/app.ts opens the one holding the current page); the list numbers the questions.
const fold = (name: string, links: [href: string, title: string][]) => `        <details class="rail-fold">
          <summary>${name}<small>${links.length} Qs</small></summary>
          <ol class="modules">
${links.map(([href, title]) => `            <li><a href="#${href}">${title}</a></li>`).join("\n")}
          </ol>
        </details>`;
const railGroup = (heading: string, folds: string[]) => `    <div>
      <h2>${heading}</h2>
      <div class="rail-folds">
${folds.join("\n")}
      </div>
    </div>`;
// Under "Generics", "Generics: Food in Lists" reads as "Food in Lists".
const unitFolds = (g: UnitGroup) => group(g).map((u) => fold(u.title, u.questions.map((q) =>
  [`${u.id}-q${q.n}`, qTitle(q).replace(new RegExp(`^${u.title}: `, "i"), "")])));

const rail = [
  railGroup("Mock finals", EXAMS_LIST.map((e) => fold(e.name, e.pages.map((p) => [p.id, esc(p.title)])))),
  railGroup(GROUPS.new.title, unitFolds("new")),
  railGroup(GROUPS.cumulative.title, unitFolds("cumulative")),
].join("\n");

const statLine = (g: UnitGroup) => `${stats[g].units} units, ${stats[g].questions} questions, ${stats[g].items} items`;

const html = `<!doctype html>
<!--
  CSE 331 (26au) · final practice. Built by checks/cse331/final/build.ts from the course's ten official practice units
  (materials/cse331/final/practice/*.html; URLs in materials/cse331/final/sources.json). Don't edit by hand: change
  build.ts and rerun it. checks/cse331/final/verify.ts checks every key against the course's answers and rechecks the
  computable ones with javac, Java runs and brute force.
-->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CSE 331 final practice</title>
<link rel="stylesheet" href="../../core/fonts.css">
<link rel="stylesheet" href="../../core/base.css">
<link rel="stylesheet" href="week.css">
<link rel="icon" href="../../favicon.ico" sizes="16x16 32x32 48x48">
<link rel="icon" type="image/png" href="../../favicon.png" sizes="512x512">
<link rel="apple-touch-icon" href="../../apple-touch-icon.png" sizes="180x180">
</head>
<body data-course="cse331" data-week="final">
<a class="skip" href="#main">Skip to content</a>
<div class="shell">

<nav class="rail" aria-label="Final practice">
  <div class="rail-top">
    <a class="brand" href="#home"><span class="brand-kicker">CSE 331 · final</span>Final practice<small>four mock finals and ten practice units</small></a>
    <button class="menu-btn" id="menu-btn" aria-expanded="false" aria-controls="rail-body">Menu</button>
  </div>
  <div class="rail-body" id="rail-body">
    <ul class="plain-links">
      <li><a href="#home">Final overview</a></li>
    </ul>
${rail}
    <div>
      <h2>Reference</h2>
      <ul class="plain-links">
        <li><a href="../midterm/">Midterm practice: the midterm and five mocks</a></li>
        <li>${link(WALKTHROUGH_VIDEO_URL, "TA mock final video walkthrough ↗")}</li>
        <li>${link(WALKTHROUGH, "The course's midterm walk-through ↗")}</li>
        <li>${link(EXAMS, "The course's exams page ↗")}</li>
      </ul>
    </div>
    <p class="rail-foot"><kbd>←</kbd> <kbd>→</kbd> pages · <kbd>N</kbd> next step · <kbd>H</kbd> next hint</p>
  </div>
</nav>

<main id="main">

<section class="page" id="home" data-title="Final overview">
  <div class="hero">
    <p class="kicker">Final · <span data-date="2026-12-15" data-plain>Tue Dec 15</span></p>
    <h1>Final <em>practice</em></h1>
    <p class="lede">Four 110-minute timed mock finals — the course's official 26au mock final (${MOCK_FINAL.pages.length} questions, ${mockItemCount} items, ${mockBoxCount} boxes), the 12-question Gap-Boxer mock (${EXTRA_MOCK_3.pages.length} questions, ${extra3ItemCount} items, ${extra3BoxCount} boxes) targeting every practice format and lecture topic the official mock skipped, and two fresh extra mocks matched to the official mock (${EXTRA_MOCK.pages.length} questions, ${extraItemCount} items, ${extraBoxCount} boxes each) — plus all ten official practice units (${total} items: ${stats.new.items} new since the midterm, ${stats.cumulative.items} cumulative).</p>
  </div>

  <h2>The exam</h2>
  <div class="table-wrap">
  <table class="plain due">
    <tr><th>When</th><td><span class="today-chip" data-date="2026-12-15">Tue Dec 15</span>, 12:30–2:20, in BAG 131 and BAG 154.</td></tr>
    <tr><th>Covers</th><td>Everything through Lecture 26 (Dec 4): the midterm's topics, plus equality and hash codes, generics, design patterns and web apps.</td></tr>
    <tr><th>Notes</th><td>One two-sided letter-size sheet of handwritten notes.</td></tr>
    <tr><th>Format</th><td>The midterm's: T or F, Y or N, and letter choices in boxes.</td></tr>
  </table>
  </div>

  <h2>The mock finals</h2>
  <div class="week">
    <a class="day" href="#mock-q1"><strong>Take it</strong><span>${MOCK_FINAL.name} · ${MOCK_FINAL.pages.length} questions · ${mockItemCount} items (${mockBoxCount} boxes)</span><span>Timed like the real final: 110 minutes, one Submit at the end of Q11. Covers Hoare triples, spec strength, binary-search loop checks and termination, Time RI/AF, NoteStore subtyping, Waitlist web app, inOrder coverage, generics, Theater wrappers, Dogs in lists, and Range equals/hashCode.</span></a>
    <a class="day" href="#emock3-q1"><strong>Gap-Boxer</strong><span>${EXTRA_MOCK_3.name} · ${EXTRA_MOCK_3.pages.length} questions · ${extra3ItemCount} items (${extra3BoxCount} boxes)</span><span>Anti-clone 110-minute mock targeting every blind spot the other mocks skipped: Concepts T/F, nondeterministic/@throws/@modifies specs, mixed Hoare triples, linear-flag loop checks &amp; two-pointer termination, Map/List ADT + rep exposure, class-invariant &amp; unchecked-exception subtyping, while(true)+break coverage, equals overloading &amp; E×H grid, erasure &amp; signature matrix, all 9 design patterns, javac/Visitor dispatch, and Network Tab debugging + auth/upgrades.</span></a>
    <a class="day" href="#emock-q1"><strong>More</strong><span>${EXTRA_MOCK.name} · ${EXTRA_MOCK.pages.length} questions · ${extraItemCount} items (${extraBoxCount} boxes)</span><span>A fresh 110-minute mock final matched to the official mock and practice units, reviewed blind by a 3-model council (GPT 6.2 Sol, Opus 5.5, Gemini 4 Neon). Fresh code in every question, keys verified by javac, Java runs, and brute force.</span></a>
    <a class="day" href="#emock2-q1"><strong>More</strong><span>${EXTRA_MOCK_2.name} · ${EXTRA_MOCK_2.pages.length} questions · ${extra2ItemCount} items (${extra2BoxCount} boxes)</span><span>A second fresh 110-minute mock final matched to the official mock and practice units, calibrated blind by a 3-model council (GPT 6.2 Sol, Opus 5.5, Gemini 4 Neon). Covers Hoare triples, replace spec strength, right-biased binary search, FixedQueue RI/AF, Playlist subtyping, Task Board web app, allEven coverage, Shapes/Books generics, CouponRegistry wrappers, and Angle equals/hashCode.</span></a>
  </div>

  <h2>${GROUPS.new.title}</h2>
  <p>${statLine("new")}.</p>
  <div class="week">
${cards("new")}
  </div>

  <h2>${GROUPS.cumulative.title}</h2>
  <p>${statLine("cumulative")}. The midterm's six units, with two questions added since: Find a shelf in Specifications and Chairs in Subtyping.</p>
  <div class="week">
${cards("cumulative")}
  </div>

  <h2>Also</h2>
  <div class="prose"><ul>
    <li>${link(WALKTHROUGH_VIDEO_URL, "TA mock final video walkthrough")}: full 2-hour video walkthrough of Q1–Q11 posted on Ed #264.</li>
    <li><a href="../midterm/">Midterm practice</a>: this quarter's midterm with its key, the course's mock and four more mocks.</li>
    <li>${link(WALKTHROUGH, "The course's midterm walk-through")}: the midterm's hardest rows, worked through.</li>
    <li>${link(EXAMS, "The course's exams page")}: the exams and their keys as PDFs.</li>
  </ul></div>

  <h2>How these pages work</h2>
  <div class="prose"><ul>
    <li>All four mock finals run in timed exam mode (110 minutes): press Start, the clock tracks your time on each question, and nothing is graded until you submit at the end of the last question. Then every box shows right or wrong, you see your score by question, and Solution opens the worked answer.</li>
    <li>Each practice unit page is one question from the course's practice pages, in the course's own wording, checked as soon as you pick, with hints above its items.</li>
    <li>On a wide screen the code (or the list of patterns) stays beside the items. On a narrow one, a button brings it back once it scrolls away.</li>
    <li>Subtyping asks for a written justification too. Write yours in its box, open the solution, and mark how it went.</li>
    <li>Your answers save to your account like every other week's.</li>
  </ul></div>
</section>

${EXAMS_LIST.flatMap((e) => e.pages.map((p) => examPage(e, p))).join("\n\n")}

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

writeFileSync(join(ROOT, "site/cse331/final/index.html"), html);
console.log(`wrote site/cse331/final/index.html: mock final (${mockItemCount} items, ${mockBoxCount} boxes); extra mock 3 (${extra3ItemCount} items, ${extra3BoxCount} boxes); extra mock 1 (${extraItemCount} items, ${extraBoxCount} boxes); extra mock 2 (${extra2ItemCount} items, ${extra2BoxCount} boxes); new ${statLine("new")}; cumulative ${statLine("cumulative")}; ${total + mockItemCount + extraItemCount + extra2ItemCount + extra3ItemCount} items total`);
