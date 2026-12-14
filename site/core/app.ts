/* Shared page engine for every course week (site/<course>/wNN/index.html).

   A week page provides:
     <body data-course="cse332" data-week="w02">, the rail (nav.rail) with its module list, and <section class="page">s.
     week.ts (optional, loaded before this file) sets window.WEEK = { keys, messages, widgets(api) }:
       keys      answer specs by item id (problem parts use "<problem id>.<part>"); see core/grader.ts for types.
                 Anything not in keys is read from the markup: data-type / data-answer / data-miscon / data-points …
       messages  misconception tag -> feedback text, shared by every item on the page
       widgets   function(api) that wires this week's interactive pieces; called once at boot

   Markup the engine understands (same as the house style):
     .check[data-id]               quick check: one text input, or .opts labels (data-option or data-correct).
                                   Add data-custom when the week's own widget grades it instead
     li.cyu[data-id]               quiz question: .opts for multiple choice, otherwise a text input. In ol.cyu-list,
                                   with .cyu-score[data-role=score|summary] around it
     article.task[data-id]         problem: .answer-spec[data-part] boxes, ol.hints, .solution with .steps
     .answer-spec[data-long]       a written self-check answer (data-grader="self") gets a textarea instead of one line.
                                   Add data-template="Let c = __ and n₀ = __.&#10;…" for a proof box: 8+ rows that grow to
                                   fit, monospace, math preview; an empty answer starts as that skeleton to type into.
                                   A task with a proof box keeps its work box folded as "Scratch paper" below the
                                   buttons, and "Show solution" opens every step at once (unless the task has
                                   data-one-step). A task with data-part-checks grades a choice or Enter in that part
                                   only; ITEMS.get(id).check([part, …]) does the same for any parts.
                                   A task whose answers are all buttons has no Check button: a pick checks it.
     article.task[data-hold]       an exam question held until the exam is submitted: a pick or an Enter is saved,
                                   not graded; right and wrong stay hidden, and so does Solution. A week's script
                                   removes data-hold and calls ITEMS.get(id).check() to grade it.
     article.task[data-work]       a compact item that keeps its "Your work" box (and its "Put the code in my work")
     article.task[data-compact]    a short item (a claim and its buttons): no work box or Clear, its Solution opens
                                   every step at once. Put the hints it shares with its neighbors once, above them
     .sheet > .sheet-ref + .sheet-items
                                   one listing that many items read: beside them on wide screens, otherwise inline
                                   with a Code button that opens it once it scrolls away. The ref's aria-label titles
                                   that dialog ("The code"), and its data-btn names the button ("Patterns")
     .answer-spec[data-before]     a blank inside printed text: data-before and data-after are shown around the box
                                   (data-before='pay $' asks only for the number). A quick check does the same with
                                   span.gap > code + input in its .row
     [data-progress-bar]           optional empty div: where the page's problem progress bar goes
     .steps                        step-by-step reveal. li[data-ask="plain text"] puts that question on the button
                                   that reveals the step, then heads the step with it
     .steps.board                  whiteboard lines, one per click: li > .lab + .mth + .note; li.wide spans the row
     .example                      a worked example: .example-head, .example-q, then its .steps, table.vals or .tryit
     .tryit                        tap a choice, see one dot per n: buttons with data-dots="0011…" (1 = holds) and
                                   data-say, plus empty .tryit-dots and .tryit-out; data-from sets the first n (default 1)
     details.more                  optional depth, closed until opened
     .rail details.rail-fold       a rail group that folds: <summary> names it; only the group holding the current page
                                   is open
     nav.pager                     filled with previous / next
   Saved state goes through core/store.ts; it never holds answer keys. */
import type { AnswerSpec, AnswerType, BoundResult, BoundSpec, GradeResult, JavaPart } from "./grader.ts";
import type { AttemptFields, ItemFields, ItemRecord, PartState, StoreNotice } from "./store.ts";

/** Answer specs by item id; a problem's parts are "<problem id>.<part>". */
export type Keys = Record<string, AnswerSpec>;
/** What a week's week.ts and keys.ts put on window.WEEK before this file runs. */
export type WeekConfig = {
  keys?: Keys;
  messages?: Record<string, string>;
  widgets?: (api: StudyApi) => void;
};
export type StudyApi = typeof api;
declare global {
  var WEEK: WeekConfig | undefined;
  var Study: StudyApi;
  var renderMathInElement: ((node: HTMLElement, options: KatexOptions) => void) | undefined;
  var katex: object | undefined;
}
type KatexOptions = { delimiters: { left: string; right: string; display: boolean }[]; throwOnError: boolean; ignoredClasses?: string[] };

const $ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<E>(sel);
const $$ = <E extends Element = HTMLElement>(sel: string, root: ParentNode = document) => [...root.querySelectorAll<E>(sel)];
type Attrs = Record<string, string | number | boolean | null | undefined>;
type Child = Node | string | null | undefined;
function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") node.className = String(v);
    else if (k === "text") node.textContent = String(v);
    else node.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children) if (c != null) node.append(c);
  return node;
}
const reduceMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const isBlank = (s: unknown) => !String(s ?? "").trim();

const COURSE = document.body.dataset.course!;
const WEEK_ID = document.body.dataset.week!;
const WEEK: WeekConfig = window.WEEK || {};
const G = window.Grader;
const script = document.currentScript;
if (!(script instanceof HTMLScriptElement)) throw new Error("core/app.ts runs from a <script src> tag");
const ROOT = new URL("..", script.src).href; // the site root: this file is core/app.ts

/* =========================================================== math */
const KATEX_OPTS = { delimiters: [{ left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false };
// Keep punctuation that touches short inline math on the same line as the math, e.g. "(\(A\))" or "\(c = 10\),".
function glueMath(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>(".katex").forEach((k) => {
    if (k.closest(".katex-display, .math-glue")) return;
    const tex = k.querySelector("annotation");
    if (!tex || tex.textContent.length > 16) return;
    const parent = k.parentElement!;
    if (parent.tagName === "SPAN" && !parent.className && parent.childNodes.length === 1) k = parent;
    const nx = k.nextSibling, pv = k.previousSibling;
    const tail = nx instanceof Text && /^[,.;:!?)\]’”]+/.exec(nx.data);
    const head = pv instanceof Text && /[(\[‘“]+$/.exec(pv.data);
    if (!tail && !head) return;
    const span = el("span", { class: "math-glue" });
    k.before(span);
    if (head && pv instanceof Text) span.append(pv.splitText(pv.data.length - head[0].length));
    span.append(k);
    if (tail && nx instanceof Text) { nx.splitText(tail[0].length); span.append(nx); }
  });
}
const renderMath = (node: HTMLElement, ignoredClasses: string[] = []) => {
  if (window.renderMathInElement) { window.renderMathInElement(node, { ...KATEX_OPTS, ignoredClasses }); glueMath(node); }
};
// A page's math renders the first time it shows. Rendering every page at boot froze the practice midterms,
// whose 125 pages hold over 6,000 formulas.
const MATH_DONE = new WeakSet<HTMLElement>();
function renderPageMath(page: HTMLElement) {
  if (MATH_DONE.has(page)) return;
  MATH_DONE.add(page);
  renderMath(page);
}

/* =========================================================== toasts (transient; only for save trouble) */
type ToastKind = "info" | "ok" | "error";
function toast(message: string, kind: ToastKind = "info", ms = 6000) {
  const t = el("div", { class: `toast ${kind}`, role: kind === "error" ? "alert" : "status" }, el("span", { text: message }));
  const close = el("button", { class: "toast-x", "aria-label": "Dismiss", text: "×" });
  close.addEventListener("click", () => t.remove());
  t.append(close);
  $("#toasts")!.append(t);
  setTimeout(() => t.remove(), ms);
}
const NOTICES: Record<StoreNotice, [string, ToastKind]> = {
  "save-failed": ["Couldn't save to the server. Your work is kept in this browser; retrying.", "error"],
  recovered: ["Saving works again. Nothing was lost.", "ok"],
  "load-failed": ["Couldn't load your saved work from the server. Showing this browser's copy.", "error"],
};

/* =========================================================== store */
type Item = { restore(): void; check?(only?: string[] | null): void };
const ITEMS = new Map<string, Item>();
const store = window.CourseStore.create({
  course: COURSE, week: WEEK_ID,
  onError: (kind) => { const n = NOTICES[kind]; if (n) toast(n[0], n[1]); },
  onRemote: () => { ITEMS.forEach((it) => it.restore()); refreshCounts(); },
});
addEventListener("pagehide", () => store.flush());
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") store.flush(); });

/* =========================================================== answer specs: keys from week.ts, else the markup */
const KIND_TYPES: Record<string, AnswerType> = { num: "exact", bigo: "bigo" };
const markupType = (t: string | undefined) => (G.isAnswerType(t) ? t : undefined);
function specFor(id: string, node?: HTMLElement | null): AnswerSpec {
  const key = (WEEK.keys || {})[id];
  const d: DOMStringMap = node ? node.dataset : {};
  const spec: AnswerSpec = key ? { ...key } : {};
  // 332-style quiz items say data-kind="num" | "bigo"; "num" is an exact number
  spec.type = spec.type || markupType(d.type) || markupType(d.grader) || KIND_TYPES[d.kind!];
  if (spec.answer === undefined && d.answer !== undefined) spec.answer = d.answer;
  if (!spec.miscon && d.miscon) spec.miscon = JSON.parse(d.miscon);
  if (!spec.points && d.points) spec.points = JSON.parse(d.points);
  if (!spec.choices && d.choices) spec.choices = JSON.parse(d.choices);
  if (spec.tol === undefined && d.tol) spec.tol = d.tol;
  if (spec.allowed === undefined && d.allowed) spec.allowed = d.allowed;
  spec.messages = spec.messages ? { ...WEEK.messages, ...spec.messages } : WEEK.messages || {};
  return spec;
}
const titleOf = (node: HTMLElement) => (($(".q, h2, p", node) || node).textContent || "").replace(/\s+/g, " ").trim().slice(0, 160);

/* =========================================================== routing */
const PAGES = $$(".page").map((p) => ({ id: p.id, title: p.dataset.title || $("h1", p)?.textContent || p.id }));
const WEEK_TITLE = `${COURSE.toUpperCase().replace(/(\D)(\d)/, "$1 $2")} ${WEEK_ID.replace(/^w0?/, "week ")}`;
const REDRAW = new Set<(pageId: string) => void>(); // widgets that need a visible page to measure themselves
const SCROLL = new Map<string, number>(); // page id -> where the reader left it, so coming back doesn't jump to the top
let shownId: string | null = null;
function show(id: string) {
  if (!PAGES.some((p) => p.id === id)) id = PAGES[0].id;
  if (shownId) SCROLL.set(shownId, window.scrollY);
  shownId = id;
  const y = SCROLL.get(id) || 0;
  $$(".page").forEach((p) => { p.classList.toggle("is-active", p.id === id); if (p.id === id) renderPageMath(p); });
  $$(".rail a[href^='#']").forEach((a) => {
    if (a.classList.contains("brand")) return;
    if (a.getAttribute("href") === `#${id}`) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  // A rail with many groups (the practice finals) folds each into <details class="rail-fold">: only the current one opens.
  $$<HTMLDetailsElement>(".rail details.rail-fold").forEach((d) => { d.open = !!$(`a[href="#${id}"]`, d); });
  document.title = `${PAGES.find((p) => p.id === id)!.title} · ${WEEK_TITLE}`;
  closeMenu();
  window.scrollTo(0, y);
  requestAnimationFrame(() => window.scrollTo(0, y));
  REDRAW.forEach((fn) => fn(id));
}
const currentId = () => location.hash.slice(1) || PAGES[0].id;
const currentIndex = () => Math.max(0, PAGES.findIndex((p) => p.id === currentId()));
function go(delta: number) { const i = currentIndex() + delta; if (i >= 0 && i < PAGES.length) location.hash = PAGES[i].id; }
function buildPagers() {
  $$(".page").forEach((page) => {
    const nav = $(".pager", page);
    if (!nav) return;
    const i = PAGES.findIndex((p) => p.id === page.id);
    const prev = PAGES[i - 1], next = PAGES[i + 1];
    if (prev) nav.append(el("a", { href: `#${prev.id}` }, el("span", { text: "Previous" }), prev.title));
    if (next) nav.append(el("a", { href: `#${next.id}`, class: "next" }, el("span", { text: "Next" }), next.title));
  });
}
function closeMenu() { const b = $("#menu-btn"); if (b) { b.setAttribute("aria-expanded", "false"); $(".rail")!.classList.remove("open"); } }
function setupMenu() {
  const b = $("#menu-btn");
  if (!b) return;
  b.addEventListener("click", () => {
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    $(".rail")!.classList.toggle("open", open);
  });
}

/* =========================================================== course + week switcher (built from site/courses.ts)
   The first block of the rail body: the courses, then this course's weeks. */
function buildSwitcher() {
  const cat = window.COURSES;
  const body = $(".rail-body");
  if (!cat || !body) return;
  const course = cat.courses.find((c) => c.id === COURSE);
  const courses = el("ul", { class: "switch-courses", "aria-label": "Course" });
  for (const c of cat.courses) {
    // Same week in the other course if it's posted, else that course's latest week.
    const posted = c.weeks.filter((w) => w.posted);
    const target = posted.find((w) => w.id === WEEK_ID) || posted[posted.length - 1];
    const a = el("a", { href: target ? `${ROOT}${c.id}/${target.id}/` : ROOT, text: c.id });
    if (c.id === COURSE) a.setAttribute("aria-current", "page");
    courses.append(el("li", {}, a));
  }
  const weeks = el("ul", { class: "switch-weeks", "aria-label": "Weeks" });
  for (const w of course ? course.weeks : []) {
    const n = w.id.replace(/^w0?/, "");
    const node = w.posted
      ? el("a", { href: `${ROOT}${COURSE}/${w.id}/`, title: `Week ${n}${w.title ? `: ${w.title}` : ""}`, text: n })
      : el("span", { title: `Week ${n}: not posted yet`, text: n });
    if (w.id === WEEK_ID) node.setAttribute("aria-current", "page");
    weeks.append(el("li", {}, node));
  }
  body.prepend(el("div", { class: "switcher" }, el("h2", {}, el("a", { href: ROOT, text: "Courses" })), courses, el("h2", { text: "Week" }), weeks));
}

/* =========================================================== date labels
   Write <span class="today-chip" data-date="2026-10-05">Mon Oct 5</span> (or class "today" in the rail): it reads
   "Today · Mon Oct 5" on that day and just the date otherwise, so an old week never claims to be today.
   .tag-today shows Today / Past / Upcoming. */
function setupDates() {
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  $$("[data-date]").forEach((n) => {
    const date = n.dataset.date!;
    const when = date === today ? "today" : date < today ? "past" : "later";
    n.dataset.when = when;
    if (n.classList.contains("tag-today")) n.textContent = when === "today" ? "Today" : when === "past" ? "Past" : "Upcoming";
    else if (when === "today") n.textContent = n.hasAttribute("data-plain") ? `Today, ${n.textContent}` : `Today · ${n.textContent}`;

  });
}

/* =========================================================== keys */
// What the N key and a task's Solution button can do to a .trace or a .steps on the page.
const TRACE_NEXT = new WeakMap<Element, () => boolean>();
type Reveal = { reveal(): void; shown(): number; all(): void };
const REVEALS = new WeakMap<Element, Reveal>();
function nextStepOnPage() {
  for (const tr of $$(".page.is-active .trace")) if (TRACE_NEXT.get(tr)?.()) return;
  for (const steps of $$(".page.is-active .steps")) {
    if (steps.closest(".solution[hidden], details:not([open])")) continue;
    const hidden = $(":scope > ol > li[hidden]", steps);
    if (hidden) { REVEALS.get(steps)?.reveal(); hidden.scrollIntoView({ block: "center", behavior: reduceMotion() ? "auto" : "smooth" }); return; }
  }
}
function nextHintOnPage() {
  const mid = innerHeight / 2;
  const cands = $$(".page.is-active .task[data-id]").flatMap((task) => { const btn = $(".task-actions .hint-btn:not([disabled])", task); return btn ? [{ task, btn }] : []; });
  if (!cands.length) return;
  const dist = (t: HTMLElement) => { const r = t.getBoundingClientRect(); return Math.abs((r.top + r.bottom) / 2 - mid); };
  cands.sort((a, b) => dist(a.task) - dist(b.task));
  cands[0].btn.click();
}
document.addEventListener("keydown", (e) => {
  if ((e.target instanceof Element && e.target.closest("input, textarea, select, button, [role=button], [contenteditable], .no-keys")) || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === "ArrowRight") go(1);
  else if (e.key === "ArrowLeft") go(-1);
  else if (e.key === "n" || e.key === "N") nextStepOnPage();
  else if (e.key === "h" || e.key === "H") nextHintOnPage();
});

/* =========================================================== step reveals */
function setupSteps() {
  $$(".steps").forEach((steps) => {
    const items = $$(":scope > ol > li", steps);
    items.forEach((li) => { if (li.dataset.ask) li.prepend(el("p", { class: "step-q", text: li.dataset.ask })); });
    let shown = 0;
    const board = steps.classList.contains("board");
    const next = el("button", { class: "btn primary", type: "button" });
    const all = el("button", { class: "btn", type: "button", text: "Show all" });
    const reset = el("button", { class: "btn", type: "button", text: board ? "Start over" : "Hide steps" });
    const count = el("span", { class: "count", hidden: board });
    steps.append(el("div", { class: "step-bar" }, next, all, reset, count));
    function render(just: number) {
      items.forEach((li, i) => { li.hidden = i >= shown; li.classList.toggle("just-shown", i === just); });
      next.disabled = shown >= items.length;
      all.hidden = shown >= items.length;
      reset.hidden = shown === 0;
      const ask = items[shown]?.dataset.ask;
      next.textContent = shown >= items.length ? (board ? "Done" : "All steps shown") : ask ? `${ask} →` : board ? "Next line" : shown === 0 ? "Show first step" : "Show next step";
      count.textContent = `${shown} of ${items.length} steps shown`;
    }
    const reveal = () => { if (shown < items.length) { shown++; render(shown - 1); } };
    const showAll = () => { shown = items.length; render(-1); };
    REVEALS.set(steps, { reveal, shown: () => shown, all: showAll });
    next.addEventListener("click", reveal);
    all.addEventListener("click", showAll);
    reset.addEventListener("click", () => { shown = 0; render(-1); });
    render(-1);
  });
}
/* =========================================================== code traces */
// api.trace(box, { pre, steps, intro, cmd }): one run of real code, shown like a debugger, one state per step.
// pre is the listing: pre.code with .ln[data-line] rows. Each step:
//   lines   the lines it runs, in order; the last is where it stops (unless frames says otherwise)
//   frames  the call stack after it, top first: [{ name, at, tag }]; at is the frame's line, tag its handler
//   flight  the exception thrown and not caught yet          ev   the event that starts the step
//   state   [[name, value], …] values it changes; the others keep their last value
//   out     lines it prints; err lines it prints to standard error; cmd is the console's first line ("$ java Trace")
//   cmp     a test it decides ("n == 0 is true")            note  what to see, in a sentence or two
/** One line's worth of a run: see the comment above trace(). */
export type TraceFrame = { name: string; at: number; tag?: string };
export type TraceStep = {
  lines: number[];
  frames?: TraceFrame[];
  flight?: string;
  ev?: string;
  state?: [name: string, value: string][];
  out?: string[];
  err?: string[];
  cmp?: string;
  note: string;
};
/** valuesTitle names the values panel ("Values" by default; "What javac knows" for a compile). */
export type TraceOptions = { pre: HTMLElement; steps: TraceStep[]; intro?: string; cmd?: string; valuesTitle?: string };
function trace(box: HTMLElement, { pre, steps, intro, cmd, valuesTitle = "Values" }: TraceOptions) {
  const rows = new Map($$(".ln[data-line]", pre).map((r) => [Number(r.dataset.line), r]));
  const back = el("button", { class: "btn", type: "button", text: "← Back" });
  const next = el("button", { class: "btn primary", type: "button" });
  const dots = steps.map((_, i) => el("button", { class: "tr-dot", type: "button", "aria-label": `Step ${i + 1}` }));
  const head = el("p", { class: "tr-head" });
  const note = el("p", { class: "tr-note", "aria-live": "polite" });
  const has = (key: "frames" | "state" | "out" | "err") => steps.some((s) => s[key]?.length);
  const stack = has("frames") ? el("ol", { class: "tr-frames" }) : null;
  const state = has("state") ? el("dl", { class: "tr-state" }) : null;
  const con = has("out") || has("err") ? el("pre", { class: "tr-console" }) : null;
  const panel = (title: string, body: HTMLElement | null, cls = "") => body && el("div", { class: `tr-panel ${cls}` }, el("p", { class: "tr-title", text: title }), body);
  pre.classList.add("tr-code");
  box.classList.add("trace");
  box.replaceChildren(...(intro ? [el("p", { class: "tr-intro", text: intro })] : []),
    el("div", { class: "tr-grid" }, pre,
      el("div", { class: "tr-side" }, panel("Call stack", stack), panel(valuesTitle, state)),
      el("div", { class: "tr-say" }, el("div", { class: "tr-bar" }, back, next, el("span", { class: "tr-dots" }, ...dots)), head, note),
      panel("Console", con, "tr-con")));
  TRACE_NEXT.set(box, () => { if (k === steps.length) return false; next.click(); return true; });

  const parts = (s: TraceStep | undefined) => (s?.frames || []).map((f) => f.name);
  const atOf = (s: Pick<TraceStep, "lines" | "frames">) => s.frames?.length ? s.frames[0].at : s.frames ? null : s.lines.at(-1);
  let k = 0;
  function paint() {
    const s = steps[k - 1], prev = steps[k - 2];
    rows.forEach((r) => { r.classList.remove("hl", "ran", "throw"); delete $(".src", r)!.dataset.wait; });
    if (s) {
      s.lines.forEach((n) => rows.get(n)?.classList.add("ran"));
      const at = atOf(s), now = at == null ? undefined : rows.get(at);
      if (now) now.classList.add("hl", ...(s.flight ? ["throw"] : []));
      (s.frames || []).slice(1).forEach((f) => { const row = rows.get(f.at), src = row && $(".src", row); if (src) src.dataset.wait = src.dataset.wait ? `${f.name}, ${src.dataset.wait}` : `${f.name} waits here`; });
      fit(now ?? null);
    } else fit(null);

    head.replaceChildren(...(!s ? [`Before the run · ${steps.length} steps`]
      : [`Step ${k} of ${steps.length}`, s.ev && el("strong", { text: ` · ${s.ev}` }), s.cmp && el("code", { class: "tr-cmp", text: s.cmp })].filter((x): x is string | HTMLElement => Boolean(x))));
    note.textContent = s ? s.note : "Press Next step to run the first line.";

    if (stack) {
      // frames below the first difference from the bottom are the same calls; the rest ended or are new
      const a = parts(prev), b = parts(s);
      let same = 0;
      while (same < a.length && same < b.length && a[a.length - 1 - same] === b[b.length - 1 - same]) same++;
      const ended = k ? a.slice(0, a.length - same) : [];
      const fresh = b.length - same;
      const how = prev?.flight ? "ended by the exception" : "returned";
      stack.replaceChildren(
        ...ended.map((name) => el("li", { class: "tr-frame gone" }, el("span", { class: "tr-fn", text: name }), el("span", { class: "tr-at", text: how }))),
        ...(s?.frames || []).map((f, i) => el("li", { class: `tr-frame${i === 0 ? " top" : ""}${i < fresh ? " new" : ""}` },
          el("span", { class: "tr-fn", text: f.name }), el("span", { class: "tr-at", text: `line ${f.at}` }), f.tag ? el("span", { class: "tr-tag", text: f.tag }) : null)),
        ...(s?.flight ? [el("li", { class: "tr-flight" }, el("span", { text: "thrown, looking for a catch" }), el("code", { text: s.flight }))] : []),
        ...(s && !s.frames?.length ? [el("li", { class: "tr-empty", text: "empty" })] : []));
    }
    if (state) {
      const vals = new Map<string, string>(), changed = new Set(s?.state?.map(([n]) => n));
      steps.slice(0, k).forEach((t) => (t.state || []).forEach(([n, v]) => vals.set(n, v)));
      state.replaceChildren(...(vals.size ? [...vals].flatMap(([n, v]) => [el("dt", { class: changed.has(n) ? "new" : null, text: n }), el("dd", { class: changed.has(n) ? "new" : null }, el("code", { text: v }))]) : [el("dd", { class: "tr-empty", text: "nothing yet" })]));
    }
    if (con) {
      const lines = steps.slice(0, k).flatMap((t, i) => [...(t.out || []).map((x) => [x, "", i] as const), ...(t.err || []).map((x) => [x, "err", i] as const)]);
      con.replaceChildren(...(cmd ? [el("span", { class: "tr-cmd", text: cmd })] : []),
        ...lines.map(([x, cls, i]) => el("span", { class: `${x.startsWith("$ ") ? "tr-cmd" : cls}${i === k - 1 ? " new" : ""}`, text: x || " " })),
        ...(lines.length ? [] : [el("span", { class: "tr-empty", text: "nothing printed yet" })]));
    }
    dots.forEach((d, i) => { d.classList.toggle("done", i < k); d.setAttribute("aria-current", String(i === k - 1)); });
    back.disabled = k === 0;
    next.disabled = k === steps.length;
    next.textContent = k === 0 ? "Run the first line →" : k === steps.length ? "Done" : "Next step →";
  }
  // a listing taller than its window scrolls so the current line shows, with two lines above it
  function fit(row: HTMLElement | null) {
    if (!row) { pre.scrollTop = 0; return; }
    if (pre.scrollHeight <= pre.clientHeight) return;
    const above = row.previousElementSibling?.previousElementSibling || row;
    if (!(above instanceof HTMLElement) || !(pre.firstElementChild instanceof HTMLElement)) return;
    pre.scrollTo({ top: above.offsetTop - pre.firstElementChild.offsetTop, behavior: reduceMotion() ? "auto" : "smooth" });
  }
  back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
  next.addEventListener("click", () => { if (k < steps.length) { k++; paint(); } });
  dots.forEach((d, i) => d.addEventListener("click", () => { k = i + 1; paint(); }));
  REDRAW.add((pid) => { if (box.closest(".page")?.id === pid) { const at = atOf(steps[k - 1] || { lines: [] }); fit((at == null ? undefined : rows.get(at)) ?? null); } });
  paint();
}

function setupTryIts() {
  $$(".tryit").forEach((box) => {
    const dots = $(".tryit-dots", box)!, out = $(".tryit-out", box)!, from = Number(box.dataset.from || 1);
    const chips = $$("[data-dots]", box);
    chips.forEach((chip) => chip.addEventListener("click", () => {
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      dots.replaceChildren(...[...chip.dataset.dots!].map((d, i) => el("span", { class: `try-dot ${d === "1" ? "yes" : "no"}`, text: String(from + i), title: d === "1" ? "holds" : "fails" })));
      out.textContent = chip.dataset.say || "";
    }));
  });
}

/* =========================================================== multiple-choice helpers (quick checks and quiz) */
// Options are labels with data-option="<id>" (correct one named in keys) or a bare data-correct marker.
type McOption = { label: HTMLElement; input: HTMLInputElement; id: string; correct: boolean; misconception: string | null; text: string };
function mcOptions(node: HTMLElement): McOption[] {
  return $$(".opts label", node).map((l, i) => ({
    label: l, input: $<HTMLInputElement>("input", l)!, id: l.dataset.option || String(i), correct: l.hasAttribute("data-correct"),
    misconception: l.dataset.misconception || null, text: l.textContent.replace($(".why", l)?.textContent || "", "").trim(),
  }));
}
function gradeChoice(id: string, opt: McOption): GradeResult {
  const spec = (WEEK.keys || {})[id];
  const ok = spec && spec.answer !== undefined ? String(spec.answer).split("|").includes(opt.id) : opt.correct;
  return { status: ok ? "correct" : "incorrect", normalized: opt.id, feedbackKind: ok ? "correct" : opt.misconception || `chose-${opt.id}`, message: ok ? "Correct." : "Not this one. Read why, then try another." };
}
const isRightOption = (id: string, opt: McOption) => { const s = (WEEK.keys || {})[id]; return s && s.answer !== undefined ? String(s.answer).split("|").includes(opt.id) : opt.correct; };

/* =========================================================== quick checks */
function setupChecks() {
  $$(".check[data-id]:not([data-custom])").forEach((box) => {
    const id = box.dataset.id!;
    const opts = mcOptions(box);
    const isMc = opts.length > 0;
    const input = isMc ? null : $<HTMLInputElement>("input[type=text], input:not([type])", box);
    const fb = $(".feedback", box) || box.appendChild(el("p", { class: "feedback", role: "status" }));
    const btn = $("button.primary", box) || $(".row", box)?.appendChild(el("button", { class: "btn primary", type: "button", text: "Check" }));
    const title = titleOf(box);
    let yn: ChoiceButtons | null = null;
    if (input && specFor(id, box).type === "yesno") {
      yn = choiceButtons(YES_NO, (v) => { input.value = v; check(); });
      input.hidden = true;
      if (btn) btn.hidden = true;
      input.parentNode!.insertBefore(yn.group, input);
    }

    function paint(s: ItemRecord | null) {
      fb.className = "feedback"; fb.textContent = "";
      if (yn) yn.paint(s?.raw || "", s?.correct ?? null);
      if (input) input.classList.remove("ok", "bad");
      opts.forEach((o) => { o.label.classList.remove("right", "wrong"); const w = $(".why", o.label); if (w) w.hidden = true; });
      if (!s || s.correct == null) return;
      fb.className = `feedback ${s.correct ? "ok" : "bad"}`;
      fb.textContent = s.message || (s.correct ? "Correct." : "Not quite.");
      if (input) input.classList.add(s.correct ? "ok" : "bad");
      const o = opts.find((x) => x.id === s.choice);
      if (o) { o.label.classList.add(s.correct ? "right" : "wrong"); const w = $(".why", o.label); if (w) w.hidden = false; }
    }
    function restore() {
      const s = store.get(id);
      if (input && document.activeElement !== input) input.value = s?.raw || "";
      opts.forEach((o) => { o.input.checked = s?.choice === o.id; });
      paint(s);
    }
    const edit = () => { // an edit keeps the draft and clears the grade
      const choice = opts.find((o) => o.input.checked)?.id ?? null;
      store.put(id, "quickcheck", { title, raw: input ? input.value : "", choice, normalized: null, correct: null, message: null });
      paint(null);
    };
    if (input) input.addEventListener("input", edit); else opts.forEach((o) => o.input.addEventListener("change", edit));

    function check() {
      let g: GradeResult, answer: Answer;
      if (isMc) {
        const o = opts.find((x) => x.input.checked);
        if (!o) { fb.className = "feedback"; fb.textContent = "Pick an option first."; return; }
        g = gradeChoice(id, o);
        answer = { choice: o.id, text: o.text };
      } else {
        const value = input!.value;
        if (isBlank(value)) { fb.className = "feedback"; fb.textContent = "Type an answer first."; return; }
        g = G.grade(specFor(id, box), value);
        answer = { raw: value };
        if (g.status === "unreadable") { fb.className = "feedback bad"; fb.textContent = `Couldn't read that. ${g.message}`; return; }
      }
      const correct = g.status === "correct";
      store.attempt(id, "quickcheck", { answer: { ...answer, normalized: g.normalized }, correct, feedback: g.feedbackKind });
      store.put(id, "quickcheck", { title, raw: answer.raw ?? "", choice: answer.choice ?? null, normalized: g.normalized, correct, message: g.message });
      restore();
    }
    if (btn) btn.addEventListener("click", check);
    if (input) input.addEventListener("keydown", (e) => { if (e.key === "Enter") check(); });
    ITEMS.set(id, { restore });
    restore();
  });
}

/* =========================================================== check your understanding */
// A quick check's or quiz question's answer: a choice (with its label's text) or typed text.
type Answer = { choice: string; text: string; raw?: undefined } | { raw: string; choice?: undefined };
// A problem's state before its first save has no history yet.
type Saved = ItemFields & Partial<Pick<ItemRecord, "attempts" | "events">>;
const firstTryCorrect = (s: Saved | null) => {
  if (!s) return false;
  const since = (s.events || []).filter((e) => e.type === "clear").map((e) => e.at).sort().pop() || "";
  const live = (s.attempts || []).filter((a) => a.at >= since);
  const revealedFirst = (s.events || []).some((e) => e.type === "reveal" && e.at >= since && (!live[0] || e.at < live[0].at));
  return Boolean(live[0] && live[0].correct && !revealedFirst);
};
const liveAttempts = (s: Saved | null) => {
  if (!s) return [];
  const since = (s.events || []).filter((e) => e.type === "clear").map((e) => e.at).sort().pop() || "";
  return (s.attempts || []).filter((a) => a.at >= since);
};
function setupQuizzes() {
  $$(".cyu-list").forEach((list) => {
    const page = list.closest<HTMLElement>(".page")!;
    const items = $$(".cyu[data-id]", list);
    const score = $('[data-role="score"]', page) || $("[data-quiz-score]", page);
    const summary = $('[data-role="summary"]', page) || $("[data-quiz-summary]", page);
    const update = () => {
      const recs = items.map((li) => store.get(li.dataset.id!));
      const answered = recs.filter((r) => liveAttempts(r).length).length;
      const first = recs.filter(firstTryCorrect).length;
      if (score) score.textContent = `Answered ${answered} of ${items.length} · ${first} correct on the first try`;
      if (!summary) return;
      summary.replaceChildren();
      const done = recs.filter((r) => r && (liveAttempts(r).length || r.revealed)).length;
      if (done < items.length) { summary.textContent = `Answer or reveal all ${items.length} to see what to review.`; return; }
      const missed = [...new Set(items.filter((_, k) => !firstTryCorrect(recs[k])).map((li) => li.dataset.topic).filter(Boolean))];
      summary.append(el("strong", { text: `You got ${first} of ${items.length} on the first try. ` }));
      if (!missed.length) summary.append("Nothing to review.");
      else {
        summary.append("Worth another look: ");
        missed.forEach((tid, k) => { const p = PAGES.find((x) => x.id === tid); summary.append(el("a", { href: `#${tid}`, text: p ? p.title : tid })); if (k < missed.length - 1) summary.append(", "); });
        summary.append(".");
      }
      const again = el("button", { class: "btn", type: "button", text: "Start over" });
      again.addEventListener("click", () => {
        items.forEach((li) => { store.clear(li.dataset.id!); ITEMS.get(li.dataset.id!)!.restore(); });
        update();
        window.scrollTo(0, page.offsetTop);
      });
      summary.append(" ", again);
    };
    items.forEach((li, idx) => {
      const id = li.dataset.id!;
      const opts = mcOptions(li);
      const isMc = opts.length > 0;
      const why = $(":scope > .why", li);
      const title = titleOf(li);
      const bar = el("div", { class: "row" });
      const checkBtn = el("button", { class: "btn primary check-btn", type: "button", text: "Check" });
      const showBtn = el("button", { class: "btn", type: "button", text: "Show answer" });
      const fb = el("p", { class: "feedback", role: "status" });
      let input: HTMLInputElement | null = null;
      if (!isMc) {
        input = el("input", { type: "text", "aria-label": `Answer to question ${idx + 1}`, autocomplete: "off" });
        bar.append(input);
        input.addEventListener("keydown", (e) => { if (e.key === "Enter") checkBtn.click(); });
      }
      bar.append(checkBtn, showBtn);
      li.insertBefore(bar, why || null);
      li.insertBefore(fb, why || null);

      function paint() {
        const s = store.get(id);
        if (input && document.activeElement !== input) input.value = s?.raw || "";
        li.classList.toggle("is-right", s?.correct === true);
        opts.forEach((o) => {
          o.input.checked = s?.choice === o.id;
          const mine = s?.choice === o.id && s.correct != null;
          const shownRight = s?.revealed && isRightOption(id, o);
          o.label.classList.toggle("right", Boolean(mine && s.correct) || Boolean(shownRight));
          o.label.classList.toggle("wrong", Boolean(mine && !s.correct));
          const w = $(".why", o.label); if (w) w.hidden = !(mine || shownRight);
        });
        if (why) why.hidden = !(s?.revealed || s?.correct);
        fb.className = "feedback"; fb.textContent = "";
        if (s?.correct === true) { fb.className = "feedback ok"; fb.textContent = s.message && s.message !== "Correct." ? s.message : "Correct."; }
        else if (s?.correct === false) { fb.className = "feedback bad"; fb.textContent = isMc ? "Not this one. Read why, then try another." : s.message || "Not quite. Try again, or press Show answer."; }
        else if (s?.revealed) { fb.textContent = !isMc && !why ? `Answer: ${specFor(id, li).answer}.` : "Answer shown. A Check after this won't count as a first try."; }
      }
      const edit = () => {
        const s = store.get(id);
        store.put(id, "quiz", { title, raw: input ? input.value : "", choice: opts.find((o) => o.input.checked)?.id ?? null, normalized: null, correct: null, message: null, revealed: s?.revealed || false });
        paint();
      };
      if (input) input.addEventListener("input", edit); else opts.forEach((o) => o.input.addEventListener("change", edit));

      checkBtn.addEventListener("click", () => {
        let g: GradeResult, answer: Answer;
        if (isMc) {
          const o = opts.find((x) => x.input.checked);
          if (!o) { fb.className = "feedback"; fb.textContent = "Pick an option first."; return; }
          g = gradeChoice(id, o); answer = { choice: o.id, text: o.text };
        } else {
          const value = input!.value;
          if (isBlank(value)) { fb.className = "feedback"; fb.textContent = "Type an answer first."; return; }
          g = G.grade(specFor(id, li), value); answer = { raw: value };
          if (g.status === "unreadable") { fb.className = "feedback bad"; fb.textContent = `Couldn't read that. ${g.message}`; return; }
        }
        const correct = g.status === "correct";
        const s = store.get(id);
        store.attempt(id, "quiz", { answer: { ...answer, normalized: g.normalized }, correct, feedback: g.feedbackKind });
        store.put(id, "quiz", { title, raw: answer.raw ?? "", choice: answer.choice ?? null, normalized: g.normalized, correct, message: g.message, revealed: s?.revealed || false });
        paint(); update();
      });
      showBtn.addEventListener("click", () => {
        store.event(id, "quiz", "reveal");
        store.put(id, "quiz", { ...(store.get(id) || {}), title, revealed: true });
        paint(); update();
      });
      ITEMS.set(id, { restore: () => { paint(); update(); } });
      paint();
    });
    update();
  });
}

/* =========================================================== problems */
const PLACEHOLDER: Partial<Record<AnswerType, string>> = { exact: "a number", decimal: "e.g. 12.34", formula: "a formula, e.g. 3n+2", bigo: "e.g. n log n", yesno: "yes or no", int: "a whole number", output: "exactly as printed", stream: "standard output or standard error", strength: "stronger, weaker or incomparable", java: "a Java type", bound: "a positive number", self: "your answer" };
type Status = [label: string, cls: string];
function statusOf(s: ItemRecord | null, hasAuto: boolean, hasSelf: boolean): Status {
  if (!s) return ["Not started", ""];
  if (s.result === "wrong" || s.selfMark === "missed") return ["Not yet", "bad"];
  if ((!hasAuto || s.result === "right") && (!hasSelf || s.selfMark === "got")) return ["Correct", "ok"];
  if (s.solutionViewed) return ["Solution viewed", "seen"];
  if (s.result === "right") return ["Answers right · mark the rest", "prog"];
  if (Object.values(s.parts || {}).some((p) => !isBlank(p.raw)) || !isBlank(s.work) || s.hintsRevealed) return ["In progress", "prog"];
  return ["Not started", ""];
}
const TASKS = new Map<string, { hasAuto: boolean; hasSelf: boolean }>();
// Yes/no and data-options answers are buttons over a hidden input that holds the chosen value.
// data-options is value:label|value:label; it splits only at a | that starts the next value:, so labels may hold |V|.
type ChoiceButtons = { group: HTMLElement; paint(value: string, correct: boolean | null | undefined): void };
function choiceButtons(choices: [value: string, label: string][], onPick: (value: string) => void): ChoiceButtons {
  const group = el("div", { class: "choice-btns", role: "group" });
  const btns = choices.map(([v, t]) => {
    const b = el("button", { class: "chip", type: "button", "aria-pressed": "false", "data-value": v }, ...withCode(t));
    b.addEventListener("click", () => onPick(v));
    group.append(b);
    return b;
  });
  const paint = (value: string, correct: boolean | null | undefined) => btns.forEach((b) => {
    const on = b.dataset.value === value;
    b.setAttribute("aria-pressed", String(on));
    b.classList.toggle("ok", on && correct === true);
    b.classList.toggle("bad", on && correct === false);
  });
  return { group, paint };
}
const YES_NO: [string, string][] = [["yes", "Yes"], ["no", "No"]];
// Labels and options from data- attributes stay text (one label shows <b> on purpose) except <code>…</code>.
const withCode = (s: string) => s.split(/<code>(.*?)<\/code>/).map((t, k) => (k % 2 ? el("code", { text: t }) : t));
// Under a textarea: its text with the \( \) and \[ \] math typeset, shown only while it has some.
function mathPreview(area: HTMLTextAreaElement | HTMLInputElement) {
  const box = el("div", { class: "work-preview", "aria-live": "polite", hidden: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const has = Boolean(window.renderMathInElement) && /\\\(|\\\[/.test(area.value);
      box.hidden = !has;
      if (has) { box.textContent = area.value; renderMath(box); }
    }, 300);
  };
  area.addEventListener("input", update);
  return { box, update };
}
/* =========================================================== the work box: Markdown source, styled as you type
   The textarea's text is transparent; a copy of it, styled line by line, sits behind it in the same font and wrap.
   The copy sets the height, so the box grows with what you write. */
const MD_INLINE = /(`[^`\n]+`)|(\{\{.*?\}\})|(\\\(.*?\\\)|\$[^$\n]+\$)|(\*\*[^*\n]+\*\*)|((?<![\w*])\*[^*\s][^*\n]*\*(?!\w))/g;
function mdInline(text: string) {
  let out = "", last = 0;
  for (const m of text.matchAll(MD_INLINE)) {
    out += escapeHtml(text.slice(last, m.index));
    const cls = m[1] ? "md-ic" : m[2] ? "md-as" : m[3] ? "md-math" : m[4] ? "md-b" : "md-i";
    out += `<span class="${cls}">${escapeHtml(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + escapeHtml(text.slice(last));
}
const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// A fence's language picks the listings' lexer; Java, JavaScript, C and unlabeled fences share the C-family one.
const fenceLexer = (lang: string): Lexer => ({ html: LEXERS.html, xml: LEXERS.html, http: LEXERS.http, text: LEXERS.text, txt: LEXERS.text, plain: LEXERS.text, md: LEXERS.text, markdown: LEXERS.text })[lang.toLowerCase()] || LEXERS.c;
const tokenHtml = (kind: TokenKind | null, text: string) => !kind ? escapeHtml(text)
  : `<span class="tk-${kind}">${kind === "com" ? escapeHtml(text).replace(/@\w+/g, (t) => `<span class="tk-tag">${t}</span>`) : escapeHtml(text)}</span>`;
// A claim runs on past its line only if its }} comes, inside the code block, before the next {{.
function claimCloses(lines: string[], from: number) {
  const rest: string[] = [];
  for (const l of lines.slice(from)) { if (/^\s*(?:```|~~~)/.test(l)) break; rest.push(l); }
  const text = rest.join("\n"), close = text.indexOf("}}"), open = text.indexOf("{{");
  return close >= 0 && (open < 0 || close < open);
}
function mdLines(src: string) {
  let lex: Lexer | null = null, state: LexState = null;
  const lines = src.split("\n");
  return lines.map((line, n) => {
    let cls = "", html: string;
    const fence = /^(\s*(?:```|~~~))(.*)$/.exec(line);
    if (fence) {
      cls = "md-code md-fence";
      html = `${escapeHtml(fence[1])}<span class="md-lang">${escapeHtml(fence[2])}</span>`;
      lex = lex ? null : fenceLexer(fence[2].trim());
      state = null;
    } else if (lex) {
      cls = "md-code";
      let [toks, next] = lex(line, state);
      if (next === "assert" && lex === LEXERS.c && !claimCloses(lines, n + 1)) [toks, next] = lexCOneLineClaims(line, state);
      state = next;
      html = toks.map(([kind, text]) => tokenHtml(kind, text)).join("");
    } else {
      const h = /^(#{1,6} )(.*)$/.exec(line), li = /^(\s*)([-*+]|\d+[.)])( .*)?$/.exec(line), q = /^(>\s?)(.*)$/.exec(line);
      if (h) { cls = "md-h"; html = `<span class="md-mk">${h[1]}</span>${mdInline(h[2])}`; }
      else if (li) html = `${li[1]}<span class="md-li">${escapeHtml(li[2])}</span>${mdInline(li[3] || "")}`;
      else if (q) { cls = "md-q"; html = `<span class="md-mk">${escapeHtml(q[1])}</span>${mdInline(q[2])}`; }
      else html = mdInline(line);
    }
    return `<div class="md-l ${cls}">${html || "​"}</div>`;
  }).join("");
}
// Typed edits go through insertText so the browser's undo still works.
function typeInto(area: HTMLTextAreaElement, text: string, from = area.selectionStart, to = area.selectionEnd) {
  area.focus();
  area.setSelectionRange(from, to);
  const done = text ? document.execCommand?.("insertText", false, text) : from === to || document.execCommand?.("delete");
  if (!done) {
    area.setRangeText(text, from, to, "end");
    area.dispatchEvent(new Event("input", { bubbles: true }));
  }
}
const TAB = 4; // spaces per indent step in the work box
function mdEditor(area: HTMLTextAreaElement) {
  const layer = el("div", { class: "md-layer", "aria-hidden": "true" });
  const box = el("div", { class: "md-editor" }, layer);
  area.classList.add("md-area");
  area.spellcheck = false;
  const paint = () => { layer.innerHTML = mdLines(area.value); };
  area.addEventListener("input", paint);
  area.addEventListener("keydown", (e) => {
    const v = area.value, s = area.selectionStart, end = area.selectionEnd;
    const lineStart = v.lastIndexOf("\n", s - 1) + 1;
    if (e.key === "Escape") { area.blur(); return; }
    if (e.key === "Tab") {
      e.preventDefault();
      const blockEnd = v.indexOf("\n", end) < 0 ? v.length : v.indexOf("\n", end);
      const block = v.slice(lineStart, blockEnd);
      if (!e.shiftKey && s === end) { typeInto(area, " ".repeat(TAB - ((s - lineStart) % TAB))); return; }
      const moved = e.shiftKey ? block.replace(/^ {1,4}/gm, "") : block.replace(/^/gm, " ".repeat(TAB));
      typeInto(area, moved, lineStart, blockEnd);
      if (s !== end) area.setSelectionRange(lineStart, lineStart + moved.length); // keep the block selected for the next Tab
      return;
    }
    // Backspace in a line's leading spaces goes back one whole indent step.
    if (e.key === "Backspace" && s === end && s > lineStart && /^ +$/.test(v.slice(lineStart, s))) {
      e.preventDefault();
      typeInto(area, "", s - ((s - lineStart) % TAB || TAB), s);
      return;
    }
    if (e.key !== "Enter" || e.shiftKey || e.isComposing || s !== end) return;
    const line = v.slice(lineStart, s);
    const inFence = (v.slice(0, lineStart).match(/^\s*(```|~~~)/gm) || []).length % 2 === 1;
    const li = inFence ? null : /^(\s*)([-*+]|(\d+)([.)]))( +)(.*)$/.exec(line);
    e.preventDefault();
    if (li && !li[6]) { typeInto(area, li[1], lineStart, s); return; } // Enter on an empty item ends the list
    const marker = li ? (li[3] ? `${Number(li[3]) + 1}${li[4]}` : li[2]) + li[5] : "";
    typeInto(area, `\n${(li ? li[1] : /^\s*/.exec(line)![0])}${marker}`);
  });
  box.append(area);
  paint();
  return { box, paint };
}
// The problem's own code, as plain text: numbered listings keep only their source column.
function taskCode(task: HTMLElement) {
  const own = $$("pre.code", task).filter((p) => !p.closest(".solution, .hints, details"));
  const blocks = own.length ? own : $$("details.setup pre.code", task);
  return blocks.map((pre) => {
    const ln = $$(".ln .src", pre);
    return (ln.length ? ln.map((s) => s.textContent).join("\n") : pre.textContent).replace(/\s+$/, "");
  }).filter(Boolean).join("\n\n");
}
// One answer box of a problem: its .answer-spec, the part id, and the pieces buildTask hangs on it.
type Part = {
  spec: HTMLElement; part: string; pid: string; type: AnswerType | undefined; template: string; fb: HTMLElement;
  choice?: ChoiceButtons; preview?: ReturnType<typeof mathPreview>; fit?: () => void;
};
// data-choices, data-accept and data-java-params hold JSON lists of strings.
const parseList = (json: string): string[] => JSON.parse(json);
type PartResult = { ok: boolean | null; blank?: boolean; skip?: boolean; normalized?: string | null; tag?: string | null; note?: string };
function buildTask(task: HTMLElement) {
  const id = task.dataset.id!;
  const title = $("h2", task)!.textContent.trim();
  const specs = $$(".answer-spec", task);
  const parts: Part[] = specs.map((spec) => {
    const part = spec.dataset.part!, pid = `${id}.${part}`;
    return { spec, part, pid, type: specFor(pid, spec).type, template: spec.dataset.template || "", fb: el("p", { class: "part-fb", role: "status" }) };
  });
  const auto = parts.filter((p) => p.type !== "self"), self = parts.filter((p) => p.type === "self");
  const hasAuto = auto.length > 0, hasSelf = self.length > 0;
  const hintList = $(".hints", task);
  const hintItems = hintList ? $$("li", hintList) : [];
  const solution = $(".solution", task);
  const get = (): Saved => store.get(id) || { parts: {}, work: "", hintsRevealed: 0 };
  const held = () => task.hasAttribute("data-hold");

  const pill = el("span", { class: "pill" });
  $("h2", task)!.append(" ", pill);
  const myWork = el("div", { class: "my-work" });
  task.insertBefore(myWork, specs[0] || hintList || solution);
  const rows = el("div", { class: "ans-rows" });
  myWork.append(rows);
  const fb = el("p", { class: "feedback", role: "status" });

  const inputs = parts.map((p, i) => {
    const domId = `${p.pid}-input`.replace(/\./g, "--");
    const d = p.spec.dataset;
    let input: HTMLInputElement | HTMLTextAreaElement;
    const choices = p.type === "yesno" ? YES_NO : d.options ? d.options.split(/\|(?=[\w-]+:)/).map((o): [string, string] => { const [v = "", ...t] = o.split(":"); return [v, t.join(":") || v]; }) : null;
    // Short self-check answers are one line, like the other rows; data-long gives a written one a textarea.
    if (p.type === "self" && p.spec.hasAttribute("data-long")) {
      const rows = p.template ? Math.max(8, p.template.split("\n").length + 1) : 3;
      input = el("textarea", { id: domId, rows: String(rows), spellcheck: p.template ? "false" : "true", class: p.template ? "proof-box" : null, placeholder: d.placeholder || "your answer" });
    } else if (choices) {
      const hidden = el("input", { type: "hidden", id: domId });
      input = hidden;
      p.choice = choiceButtons(choices, (v) => { hidden.value = v; hidden.dispatchEvent(new Event("input")); if (!held()) check(own(p)); });
    } else input = el("input", { type: "text", id: domId, autocomplete: "off", spellcheck: "false", placeholder: d.placeholder || (p.type && PLACEHOLDER[p.type]) || (d.choices ? parseList(d.choices).join(" or ") : ""), class: p.type === "java" ? "mono" : null });
    p.spec.classList.add("ans-row");
    if (p.type === "self" && input.tagName === "TEXTAREA") p.spec.classList.add("self");
    if (p.type === "output") p.spec.classList.add("mono-answer");
    p.spec.dataset.itemId = p.pid;
    // data-before / data-after: text printed around the box, so the answer is only the blank in it
    const field = d.before || d.after ? el("span", { class: "gap" }, d.before ? el("code", { text: d.before }) : null, input, d.after ? el("code", { text: d.after }) : null) : input;
    p.spec.append(el("label", { for: domId }, ...withCode(d.label || (parts.length === 1 ? "Your answer" : `Part ${i + 1}`))), field);
    if (p.template) {
      p.preview = mathPreview(input);
      p.spec.append(p.preview.box);
      // grow to fit the text, so no line of the proof hides below the box's edge (narrow screens wrap lines)
      const fit = () => { input.style.height = ""; if (input.scrollHeight > input.clientHeight) input.style.height = `${input.scrollHeight + 4}px`; };
      p.fit = fit;
      input.addEventListener("input", fit);
      REDRAW.add(fit);
    }
    if (p.choice) p.spec.append(p.choice.group);
    if (p.type === "self") p.spec.append(el("span", { class: "where", text: "check against the solution" }));
    p.spec.append(p.fb);
    rows.append(p.spec);
    input.addEventListener(input.tagName === "SELECT" ? "change" : "input", () => {
      const s = get();
      s.parts = { ...s.parts, [p.part]: { raw: input.value, normalized: null, correct: null } };
      store.put(id, "problem", { ...s, title, result: null, selfMark: p.type === "self" ? null : s.selfMark });
      input.classList.remove("ok", "bad");
      if (p.choice) p.choice.paint(input.value, null);
      p.fb.textContent = ""; p.fb.className = "part-fb";
      fb.textContent = ""; fb.className = "feedback";
      render();
    });
    if (p.type !== "self" && input instanceof HTMLInputElement) input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !held()) check(own(p)); });
    return input;
  });

  const compact = task.hasAttribute("data-compact");
  const checkBtn = el("button", { class: "btn primary check-btn", type: "button", text: auto.length > 1 ? "Check answers" : "Check" });
  // A pick already checks its part, so a task answered only by buttons keeps its Check out of sight.
  if (hasAuto) myWork.append(el("div", { class: "row", hidden: auto.every((p) => p.choice) }, checkBtn));
  fb.hidden = compact && auto.length < 2; // a compact item's one button already shows right or wrong
  myWork.append(fb);
  const workId = `${id}--work`;
  const work = el("textarea", { id: workId, rows: "4", placeholder: task.dataset.workPlaceholder || (window.katex ? "Explain how you got your answer. Math works too, e.g. \\( 10n+100 \\le 10n^2 \\)" : "Your reasoning: the lines you followed, the runs you predicted, what you'd change.") });
  const preview = mathPreview(work);
  const editor = mdEditor(work);
  const code = taskCode(task);
  const codeBtn = code ? el("button", { class: "btn quiet code-in", type: "button", text: "Put the code in my work" }) : null;
  if (codeBtn) codeBtn.addEventListener("click", () => {
    const v = work.value, at = work.dataset.touched ? work.selectionStart : v.length;
    const before = v.slice(0, at), lead = !before || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    typeInto(work, `${lead}\`\`\`java\n${code}\n\`\`\`\n`, at, at);
  });
  work.addEventListener("focus", () => { work.dataset.touched = "1"; });
  // With a proof box, the proof is the answer: the work box folds away as scratch paper below the buttons.
  const proof = parts.some((p) => p.template);
  const scratch = proof ? el("details", { class: "scratch" }, el("summary", { text: "Scratch paper" }), codeBtn, editor.box, preview.box) : null;
  if (proof) work.setAttribute("aria-label", "Scratch paper");
  else if (!compact || task.hasAttribute("data-work")) myWork.append(el("div", { class: "work-head" }, el("label", { class: "work-label", for: workId, text: "Your work" }), codeBtn), editor.box, preview.box);
  work.addEventListener("input", () => { store.put(id, "problem", { ...get(), title, work: work.value }); render(); });
  // What the student wrote in a part: an untouched proof skeleton counts as nothing.
  const written = (p: Part) => { const v = inputs[parts.indexOf(p)].value; return v === p.template ? "" : v; };

  const actions = el("div", { class: "task-actions" });
  const hintBtn = el("button", { class: "btn hint-btn", type: "button" });
  const solBtn = el("button", { class: "btn sol-btn", type: "button" });
  const clearBtn = el("button", { class: "btn quiet", type: "button", text: "Clear my work" });
  // "Not sure" marks a problem for review; pressing it opens an optional box for why.
  const unsureBtn = el("button", { class: "btn quiet unsure-btn", type: "button", text: "Not sure", "aria-pressed": "false" });
  const unsureWhy = el("textarea", { class: "unsure-why", rows: "2", placeholder: "Why not? (optional)", "aria-label": "Why you're not sure" });
  const unsureBox = el("div", { class: "unsure-box", hidden: true }, unsureWhy);
  if (hintItems.length) actions.append(hintBtn);
  actions.append(unsureBtn);
  if (solution) actions.append(solBtn);
  if (!compact) actions.append(clearBtn);
  if (scratch) myWork.append(actions, scratch);
  else task.insertBefore(actions, hintList || solution || null);
  task.insertBefore(unsureBox, hintList || solution || null);
  const selfMark = el("div", { class: "self-mark" });
  const gotBtn = el("button", { class: "chip", type: "button", text: "I got it" });
  const missBtn = el("button", { class: "chip", type: "button", text: "I missed something" });
  selfMark.append(el("span", { text: hasAuto ? "How did your written answers go? " : "How did you do? " }), gotBtn, missBtn);
  if (hasSelf && solution) solution.after(selfMark);
  let solutionOpen = false;

  function render() {
    const s = store.get(id);
    const [label, cls] = statusOf(s, hasAuto, hasSelf);
    pill.textContent = label; pill.className = `pill ${cls}`;
    const k = s?.hintsRevealed || 0, n = hintItems.length;
    hintItems.forEach((li, i) => { li.hidden = i >= k; });
    if (hintList) hintList.hidden = k === 0;
    hintBtn.textContent = k === 0 ? `Need a hint? (${n} available)` : k < n ? `Another hint (${k} of ${n} shown)` : `All ${n} hints shown`;
    hintBtn.disabled = k >= n;
    if (solution) solution.hidden = !solutionOpen;
    solBtn.textContent = compact ? (solutionOpen ? "Hide solution" : "Solution") : solutionOpen ? "Hide solution" : "Show solution";
    selfMark.hidden = !solutionOpen;
    unsureBtn.setAttribute("aria-pressed", String(s?.unsure != null));
    unsureBox.hidden = s?.unsure == null;
    gotBtn.setAttribute("aria-pressed", String(s?.selfMark === "got"));
    missBtn.setAttribute("aria-pressed", String(s?.selfMark === "missed"));
    refreshCounts();
  }

  // Grade every auto part. c/n0 pairs (type "bound") and Java types (type "java") are graded together.
  function gradeParts() {
    const results = new Map<string, PartResult>();
    const val = (p: Part) => inputs[parts.indexOf(p)].value;
    const java = auto.filter((p) => p.type === "java");
    if (java.some((p) => isBlank(val(p)))) java.forEach((p) => results.set(p.part, { ok: null, blank: true }));
    else if (java.length) {
      const out = G.checkJavaParts(java.map((p): JavaPart => {
        const sp = specFor(p.pid, p.spec);
        return { id: p.part, raw: val(p), header: p.spec.hasAttribute("data-header"), accept: sp.accept || parseList(p.spec.dataset.accept!), miscon: sp.miscon || {} };
      }), parseList(task.dataset.javaParams || "[]"));
      out.forEach((r) => results.set(r.id, r));
    }
    const groups = new Map<string, Part[]>();
    for (const p of auto.filter((x) => x.type === "bound")) { const k = p.spec.dataset.pair || "_"; if (!groups.has(k)) groups.set(k, []); groups.get(k)!.push(p); }
    for (const group of groups.values()) {
      const cP = group.find((p) => p.spec.dataset.role === "c")!, nP = group.find((p) => p.spec.dataset.role === "n0")!;
      if (isBlank(val(cP)) || isBlank(val(nP))) { results.set(cP.part, { ok: null, blank: true }); results.set(nP.part, { ok: null, blank: true }); continue; }
      const bound: BoundSpec = specFor(cP.pid, cP.spec).bound || JSON.parse(cP.spec.dataset.bound!);
      const b = G.checkBound(bound, val(cP), val(nP));
      if (b.unreadable) { results.set(cP.part, { ok: null }); results.set(nP.part, { ok: null }); continue; }
      const detail = boundDetail(b, bound);
      const verdict: [boolean, boolean | "skip"] = b.holds ? [true, true] : b.tag === "n0-too-small" || b.tag === "n0-not-positive" ? [true, false] : [false, "skip"];
      const mk = (v: boolean | "skip", norm: string | null): PartResult => (v === "skip" ? { ok: null, skip: true, normalized: norm, note: detail } : { ok: v, normalized: norm, tag: b.tag || null, note: detail });
      results.set(cP.part, mk(verdict[0], b.normalized.c));
      results.set(nP.part, mk(verdict[1], b.normalized.n0));
    }
    for (const p of auto) {
      if (results.has(p.part)) continue;
      const v = val(p);
      if (isBlank(v)) { results.set(p.part, { ok: null, blank: true }); continue; }
      const g = G.grade(specFor(p.pid, p.spec), v);
      results.set(p.part, { ok: g.status === "unreadable" ? null : g.status === "correct", normalized: g.normalized, tag: g.feedbackKind, note: g.message });
    }
    return results;
  }
  // A task with data-part-checks grades a choice or an Enter in one part alone; elsewhere they check the whole task.
  function own(p: Part) { return task.hasAttribute("data-part-checks") ? [p.part] : null; }
  // only: the parts to grade and save (a part's own Check); the other parts keep what they had.
  function check(only?: string[] | null) {
    const scope = only ? auto.filter((p) => only.includes(p.part)) : auto;
    if (!scope.length) return;
    if (scope.every((p) => isBlank(inputs[parts.indexOf(p)].value))) {
      const say = only ? scope[scope.length - 1].fb : fb; // a part's own Check answers under that part
      say.className = only ? "part-fb" : "feedback"; say.textContent = scope.length > 1 ? "Answer at least one part first." : "Type an answer first.";
      return;
    }
    const results = gradeParts();
    const unread = scope.filter((p) => { const r = results.get(p.part)!; return r.ok === null && !r.skip && !r.blank; });
    if (unread.length) {
      unread.forEach((p) => { p.fb.className = "part-fb bad"; p.fb.textContent = results.get(p.part)!.note || (p.type && G.UNREADABLE[p.type]) || "Couldn't read that."; inputs[parts.indexOf(p)].classList.add("bad"); });
      if (!only) { fb.className = "feedback bad"; fb.textContent = "Some boxes couldn't be read. See the notes under them."; }
      return;
    }
    const s = get();
    const answer: Record<string, { raw: string; normalized: string | null; correct: boolean | null; feedback: string | null }> = {};
    const partsOut: Record<string, PartState> = { ...s.parts };
    for (const p of only ? scope : parts) {
      const r = results.get(p.part);
      const a = { raw: inputs[parts.indexOf(p)].value, normalized: r ? r.normalized ?? null : null, correct: r ? r.ok : null, feedback: r && r.ok !== true ? r.tag || null : null };
      answer[p.part] = a;
      partsOut[p.part] = { raw: a.raw, normalized: a.normalized, correct: a.correct, note: r ? r.note || null : null, tag: r ? r.tag || null : null };
    }
    const all = auto.every((p) => partsOut[p.part]?.correct === true), anyWrong = auto.some((p) => partsOut[p.part]?.correct === false);
    store.attempt(id, "problem", { type: "check", answer, correct: only ? scope.every((p) => answer[p.part].correct === true) : all, hintsShown: s.hintsRevealed || 0, solutionSeen: Boolean(s.solutionViewed) });
    store.put(id, "problem", { ...s, title, parts: partsOut, result: all ? "right" : anyWrong ? "wrong" : null });
    restore();
  }
  function markSelf(mark: "got" | "missed") {
    const s = get();
    const answer: Record<string, { raw: string }> = {};
    self.forEach((p) => { answer[p.part] = { raw: written(p) }; });
    store.attempt(id, "problem", { type: "self-mark", answer, correct: mark === "got", hintsShown: s.hintsRevealed || 0, solutionSeen: true });
    store.put(id, "problem", { ...s, title, selfMark: mark });
    render();
  }
  checkBtn.addEventListener("click", () => check());
  hintBtn.addEventListener("click", () => {
    const s = get();
    const k = Math.min(hintItems.length, (s.hintsRevealed || 0) + 1);
    store.event(id, "problem", "hint", { level: k });
    store.put(id, "problem", { ...s, title, hintsRevealed: k });
    render();
    hintItems[k - 1].classList.add("just-shown");
  });
  solBtn.addEventListener("click", () => {
    if (solutionOpen) { solutionOpen = false; render(); return; }
    const s = get();
    const tried = parts.some((p) => !isBlank(written(p))) || !isBlank(work.value) || liveAttempts(s).length > 0;
    solutionOpen = true;
    const allAtOnce = (proof || compact) && !task.hasAttribute("data-one-step");
    if (solution) $$(".steps", solution).forEach((st) => { const r = REVEALS.get(st)!; if (allAtOnce) r.all(); else if (r.shown() === 0) r.reveal(); });
    store.event(id, "problem", "solution", { answeredFirst: Boolean(tried) });
    store.put(id, "problem", { ...s, title, solutionViewed: true });
    render();
  });
  unsureBtn.addEventListener("click", () => {
    const marking = get().unsure == null;
    store.put(id, "problem", { ...get(), title, unsure: marking ? unsureWhy.value : null });
    if (!marking) unsureWhy.value = "";
    render();
    if (marking) unsureWhy.focus();
  });
  unsureWhy.addEventListener("input", () => { store.put(id, "problem", { ...get(), title, unsure: unsureWhy.value }); });
  gotBtn.addEventListener("click", () => markSelf("got"));
  missBtn.addEventListener("click", () => markSelf("missed"));
  clearBtn.addEventListener("click", () => {
    if (!confirm(`Clear your answers, work and hints for "${title}"? Your past checks stay in your history.`)) return;
    store.clear(id);
    solutionOpen = false;
    restore();
  });

  function restore() {
    const s = store.get(id);
    parts.forEach((p, i) => {
      const saved: Partial<PartState> = s?.parts?.[p.part] || {};
      const r: Partial<PartState> = held() ? { raw: saved.raw } : saved;
      const input = inputs[i];
      if (document.activeElement !== input) input.value = r.raw || p.template;
      if (p.preview) { p.preview.update(); p.fit!(); }
      input.classList.toggle("ok", r.correct === true);
      input.classList.toggle("bad", r.correct === false);
      if (p.choice) p.choice.paint(input.value, r.correct);
      p.fb.className = "part-fb"; p.fb.textContent = "";
      if (r.correct === false || (r.correct === true && r.tag && r.tag !== "correct")) {
        p.fb.className = `part-fb ${r.correct ? "ok" : "bad"}`;
        p.fb.textContent = r.note || (r.correct ? "" : "Not right yet.");
      } else if (r.correct == null && r.note && s?.result) { p.fb.textContent = r.note; }
    });
    if (document.activeElement !== work) { work.value = s?.work || ""; editor.paint(); }
    if (document.activeElement !== unsureWhy) unsureWhy.value = s?.unsure || "";
    fb.className = "feedback"; fb.textContent = "";
    const n = held() ? 0 : auto.filter((p) => s?.parts?.[p.part]?.correct === true).length;
    if (s?.result && !held()) {
      fb.className = `feedback ${s.result === "right" ? "ok" : "bad"}`;
      fb.textContent = s.result === "right"
        ? (hasSelf ? "Correct. Compare your written parts with the solution." : auto.length > 1 ? "All correct." : "Correct.")
        : auto.length > 1 ? `${n} of ${auto.length} right. The red ones need another look.` : "Not quite. Try again, or ask for a hint.";
    } else if (n) { fb.className = "feedback ok"; fb.textContent = `${n} of ${auto.length} right so far.`; }
    preview.update();
    render();
  }
  TASKS.set(id, { hasAuto, hasSelf });
  ITEMS.set(id, { restore, check });
  restore();
}
function boundDetail(b: BoundResult, spec: BoundSpec) {
  const rel = spec.rel === "O" ? "≤" : "≥";
  if (b.holds) return `Works: f(n) ${rel} c·g(n) for every integer n ≥ ${b.normalized.n0}.`;
  if (b.tag === "c-not-positive") return "c has to be greater than 0.";
  if (b.tag === "n0-not-positive") return "n₀ has to be greater than 0.";
  const ce = b.counterexample!;
  if (b.tag === "n0-too-small") return `Fails at n = ${ce.n}: f(n) = ${ce.f} but c·g(n) = ${ce.cg}. This c can work; try a larger n₀.`;
  return `Fails at n = ${ce.n} (f(n) = ${ce.f}, c·g(n) = ${ce.cg}), and with this c it keeps failing for every larger n. Change c.`;
}
function setupSheets() {
  $$(".sheet > .sheet-ref").forEach((ref) => {
    const close = el("button", { class: "btn quiet", type: "button", text: "Close" });
    const title = ref.getAttribute("aria-label") || "The code";
    const head = el("div", { class: "ref-dialog-head" }, el("span", { text: title }), close);
    const dlg = el("dialog", { class: "ref-dialog", "aria-label": title }, head, ...[...ref.childNodes].map((n) => n.cloneNode(true)));
    const btn = el("button", { class: "btn primary ref-btn", type: "button", text: ref.dataset.btn || "Code", hidden: true });
    btn.addEventListener("click", () => dlg.showModal());
    close.addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });
    ref.parentElement!.append(btn, dlg);
    new IntersectionObserver(([e]) => { btn.hidden = e.isIntersecting || e.boundingClientRect.top > 0; }).observe(ref);
  });
}
function setupTasks() {
  $$(".task[data-id]").forEach(buildTask);
  $$(".page").forEach((page) => {
    const first = $(".task[data-id]", page);
    if (!first) return;
    const clearAll = el("button", { class: "btn quiet", type: "button", text: "Clear all on this page" });
    clearAll.addEventListener("click", () => {
      if (!confirm("Clear every answer and all work on this page? Your past checks stay in your history.")) return;
      $$(".task[data-id]", page).forEach((t) => { store.clear(t.dataset.id!); ITEMS.get(t.dataset.id!)!.restore(); });
    });
    // A page can say where its progress bar goes with an empty <div data-progress-bar>; otherwise it sits above the first problem.
    const bar = el("div", { class: "task-progress" }, el("p", { class: "progress-text", role: "status" }), el("div", { class: "row" }, clearAll));
    ($("[data-progress-bar]", page) || first).before(bar);
  });
}
// Every task's render asks for this, and it reads every task on the site, so calls in one task paint once at its end.
let countsQueued = false;
function refreshCounts() {
  if (countsQueued) return;
  countsQueued = true;
  queueMicrotask(() => { countsQueued = false; paintCounts(); });
}
function paintCounts() {
  $$(".task-progress").forEach((bar) => {
    const tasks = $$(".task[data-id]", bar.closest(".page")!);
    const ids = tasks.map((t) => t.dataset.id!);
    const recs = ids.map((tid) => store.get(tid));
    const unsure = recs.filter((r) => r?.unsure != null).length;
    const notSure = unsure ? ` · ${unsure} not sure` : "";
    if (tasks.some((t) => t.hasAttribute("data-hold"))) {
      const picked = recs.filter((r) => Object.values(r?.parts || {}).some((p) => !isBlank(p.raw))).length;
      $(".progress-text", bar)!.textContent = `${picked} of ${ids.length} answered · checked when you submit${notSure}`;
      return;
    }
    const submitted = recs.filter((r) => liveAttempts(r).length).length;
    const correct = ids.filter((tid, k) => { const t = TASKS.get(tid); return t && statusOf(recs[k], t.hasAuto, t.hasSelf)[0] === "Correct"; }).length;
    const seen = recs.filter((r) => r && r.solutionViewed).length;
    $(".progress-text", bar)!.textContent = `${submitted} of ${ids.length} answered · ${correct} correct now · ${seen} solution${seen === 1 ? "" : "s"} viewed${notSure}`;
  });
}

/* =========================================================== code blocks */
// Weeks put plain text in pre.code (or .ln rows, or .code-lines items); this colors it and gives every line its own
// block, so a long line wraps under its own indent instead of scrolling off a phone. Listings a widget redraws later
// are formatted again by the observer in boot().
const CODE_BLOCKS = "pre.code, .code-lines";
const KEYWORDS = new Set(("abstract assert async await boolean break byte case catch char class const continue default do " +
  "double else enum export extends false final finally float for function if implements import instanceof int interface " +
  "let long new null package private protected public return short static super switch this throw throws true try " +
  "typeof undefined var void while yield").split(" "));

// lexer(line, state) -> [[kind | null, text], ...] and the state the next line starts in (an open comment, say).
// rules: [sticky regex, kind or (match, rest of line) => kind, state it opens, only at the start of the line]
const TOKEN_KINDS = ["com", "kw", "type", "str", "num", "fn", "tag", "assert"] as const;
type TokenKind = (typeof TOKEN_KINDS)[number];
const isTokenKind = (s: string): s is TokenKind => TOKEN_KINDS.some((k) => k === s);
type LexState = string | null;
type LexToken = [kind: TokenKind | null, text: string];
type Lexer = (line: string, state: LexState) => [LexToken[], LexState];
type LexRule = [re: RegExp, kind: TokenKind | ((word: string, rest: string) => TokenKind | null), opens?: TokenKind | null, atStart?: boolean];
function lexer(rules: LexRule[], closers: Record<string, RegExp> = {}): Lexer {
  return (line, state) => {
    const toks: LexToken[] = [];
    let i = 0, plain = "";
    const push = (kind: TokenKind | null, text: string) => {
      if (!kind) { plain += text; return; }
      if (plain) toks.push([null, plain]);
      plain = "";
      toks.push([kind, text]);
    };
    if (state) {
      const re = closers[state];
      if (!re || !isTokenKind(state)) throw new Error(`this lexer has no closer for ${state}`);
      re.lastIndex = 0;
      const m = re.exec(line);
      if (!m) return [[[state, line]], state];
      push(state, m[0]);
      i = m[0].length;
      state = null;
    }
    scan: while (i < line.length) {
      for (const [re, kind, opens, atStart] of rules) {
        if (atStart && i) continue;
        re.lastIndex = i;
        const m = re.exec(line);
        if (!m || !m[0]) continue;
        push(typeof kind === "function" ? kind(m[0], line.slice(re.lastIndex)) : kind, m[0]);
        i = re.lastIndex;
        if (opens) state = opens;
        continue scan;
      }
      plain += line[i++];
    }
    if (plain) toks.push([null, plain]);
    return [toks, state];
  };
}
const wordKind = (w: string, rest: string): TokenKind | null => KEYWORDS.has(w) ? "kw" : /^[A-Z]/.test(w) ? "type" : /^\s*\(/.test(rest) ? "fn" : null;
const lexHtml = lexer([
  [/<!--.*?-->/y, "com"], [/<!--.*/y, "com", "com"],
  [/<\/?[A-Za-z][\w-]*|<![A-Za-z]+|\/?>/y, "kw"],
  [/[\w-]+(?==)/y, "type"],
  [/"[^"]*"|'[^']*'/y, "str"],
], { com: /.*?-->/y });
const lexHttpHead = lexer([
  [/\b(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)\b|HTTP\/[\d.]+/y, "kw"],
  [/[\w-]+(?=:)/y, "type", null, true],
  [/\d+/y, "num"],
]);
// Java, JavaScript and the lectures' pseudocode. A claim left open ({{ with no }} on its line) runs on to later lines.
const cRules = (claimRunsOn: boolean): LexRule[] => [
  [/\s*\*(?:[\s/].*)?$/y, "com", null, true], // the middle or end of a /** comment
  [/\/\*.*?\*\//y, "com"], [/\/\*.*/y, "com", "com"],
  [/\/\/.*/y, "com"],
  [/\{\{.*?\}\}/y, "assert"], [/\{\{.*/y, "assert", claimRunsOn ? "assert" : null],
  [/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/y, "str"],
  [/@\w+/y, "tag"],
  [/[A-Za-z_$][\w$]*/y, wordKind],
  [/\d+(?:\.\d+)?/y, "num"],
];
const C_CLOSERS = { com: /.*?\*\//y, assert: /.*?\}\}/y };
// The work box's half-typed claims: an open {{ colors only the rest of its own line.
const lexCOneLineClaims = lexer(cRules(false), C_CLOSERS);
const LEXERS: Record<string, Lexer> = {
  c: lexer(cRules(true), C_CLOSERS),
  html: lexHtml,
  // the request or status line, headers, then an HTML body after the blank line
  http: (line, state) => {
    if (state && state.startsWith("body")) {
      const [toks, next] = lexHtml(line, state.slice(5) || null);
      return [toks, "body:" + (next || "")];
    }
    if (!line.trim() && state === "head") return [[[null, line]], "body:"];
    return [lexHttpHead(line, null)[0], "head"];
  },
  text: (line) => [[[null, line]], null],
};

function codeLines(block: HTMLElement): HTMLElement[] {
  if (block.matches(".code-lines")) return $$(":scope > li > span:first-child", block);
  const rows = $$(".ln", block);
  if (rows.length) return rows.map((r) => $(".src", r) || r);
  const box = $(":scope > code", block) || block;
  if (!$(":scope > .line", box)) {
    const lines = [el("span", { class: "line" })];
    const last = () => lines[lines.length - 1];
    for (const node of [...box.childNodes]) {
      if (!(node instanceof Text)) { last().append(node); continue; }
      node.data.split("\n").forEach((part, k) => {
        if (k) lines.push(el("span", { class: "line" }));
        if (part) last().append(part);
      });
    }
    if (lines.length > 1 && !last().textContent) lines.pop();
    box.replaceChildren(...lines);
  }
  return $$(":scope > .line", box);
}

function tokenEl(kind: TokenKind, text: string) {
  const span = el("span", { class: `tk-${kind}` });
  if (kind === "com") text.split(/(@\w+)/).forEach((p, k) => p && span.append(k % 2 ? el("span", { class: "tk-tag", text: p }) : p));
  else span.textContent = text;
  return span;
}

// Safe to run again on a block it already formatted: text already in a token is left alone.
function formatCode(block: HTMLElement) {
  const lines = codeLines(block);
  const text = lines.map((l) => l.textContent).join("\n").trimStart();
  const lang = block.dataset.lang || (text.startsWith("<") ? "html" : /^(?:GET|POST|PUT|PATCH|DELETE|HTTP\/)/.test(text) ? "http" : "c");
  const lex = LEXERS[lang] || LEXERS.text;
  let state: LexState = null;
  for (const line of lines) {
    const indent = line.textContent.match(/^[ \t]*/)![0].replace(/\t/g, "    ").length;
    if (indent) line.style.setProperty("--ind", String(indent));
    const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const texts: Text[] = [];
    for (let n; (n = walk.nextNode());) if (n instanceof Text) texts.push(n);
    for (const node of texts) {
      if (node.parentElement!.closest(".no, .cm, .assertion, .tally, [class*='tk-']")) continue;
      const [toks, next] = lex(node.data, state);
      state = next;
      if (toks.some(([kind]) => kind)) node.replaceWith(...toks.map(([kind, t]) => kind ? tokenEl(kind, t) : t));
    }
  }
}

function watchCode() {
  const opts = { childList: true, subtree: true };
  const obs = new MutationObserver((records) => {
    const blocks = new Set<HTMLElement>();
    for (const r of records) {
      const hit = r.target instanceof Element && r.target.closest<HTMLElement>(CODE_BLOCKS);
      if (hit) blocks.add(hit);
      for (const n of r.addedNodes) if (n instanceof Element) $$(CODE_BLOCKS, n).concat(n instanceof HTMLElement && n.matches(CODE_BLOCKS) ? [n] : []).forEach((b) => blocks.add(b));
    }
    if (!blocks.size) return;
    obs.disconnect();
    blocks.forEach(formatCode);
    obs.observe(document.body, opts);
  });
  obs.observe(document.body, opts);
}

/* =========================================================== what widgets get */
const api = { $, $$, el, store, G, show, go, renderMath, toast, REDRAW, currentId, reduceMotion, specFor, ITEMS, refreshCounts, trace, boundDetail };
window.Study = api;

/* =========================================================== boot */
function boot() {
  if (!$("#toasts")) document.body.append(el("div", { class: "toasts", id: "toasts", "aria-live": "polite" }));
  buildSwitcher();
  setupDates();
  setupMenu();
  buildPagers();
  setupTasks();
  setupSteps();
  setupTryIts();
  setupChecks();
  setupQuizzes();
  // Math outside the pages, and on the page that opens, before widgets measure text; show() renders the rest.
  renderMath(document.body, ["page"]);
  renderPageMath($(`.page#${CSS.escape(currentId())}`) || $(".page")!);
  $$(CODE_BLOCKS).forEach(formatCode);
  watchCode();
  setupSheets();
  if (WEEK.widgets) WEEK.widgets(api);
  addEventListener("hashchange", () => show(location.hash.slice(1)));
  // A fresh load with #page lets the browser jump to that section after math and fonts change the layout.
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  addEventListener("load", () => window.scrollTo(0, 0), { once: true });
  addEventListener("resize", () => REDRAW.forEach((fn) => fn(currentId())));
  show(currentId());
  refreshCounts();
  store.load();
  window.CourseStore.account({ rail: $(".rail"), root: ROOT, beforeSignOut: () => store.flush() });
  document.documentElement.dataset.ready = "true";
}
boot();
