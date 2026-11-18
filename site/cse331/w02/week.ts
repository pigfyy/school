/* CSE 331 week 2: this week's widgets. The shared engine (core/app.js) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code[data-src]      a numbered listing: "sum" is Lecture 3's Sum.java (script#src-sum), any other name is a
                             method from methods-sim.js. data-from / data-to keep a range of lines.
     .code-step              the code stepper: a listing, then an ol whose li[data-line="2-3,7"] are the steps.
                             .code-step[data-trace="pow 2 3"] builds both from MethodsSim.trace; li.wide in its ol
                             are added after the traced steps.
     .term[data-session]     a terminal showing fixed runs of the Sum simulator; data-checks="nocount" blanks lines 73-75
     .sh-widget[data-shell]      a terminal that runs data-script one line per click, or whatever is typed
     #prime-try              the home page's isPrime: type n, see which lines run and whether the answer is right */
import type { BoardStep } from "../../core/content.ts";
import type { Checks, Entry, Shell } from "./sum-sim.ts";
/** A traced method of methods-sim.ts, called with the numbers and arrays a stepper's data-trace names. */
type TraceFn = (...args: (number | number[])[]) => { steps: BoardStep[] };
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, REDRAW }) {
  const S = window.W2SumSim, M = window.MethodsSim;
  const SOURCES: Record<string, string[]> = { sum: $("#src-sum")!.textContent.replace(/^\n/, "").replace(/\n$/, "").split("\n") };
  for (const [name, text] of Object.entries(M.SRC)) SOURCES[name] = text.split("\n");

  /* =========================================================== listings */
  function renderListing(pre: HTMLElement, name: string, from = 1, to = Infinity) {
    const src = SOURCES[name];
    const rows = [];
    for (let n = from; n <= Math.min(to, src.length); n++) {
      rows.push(el("div", { class: "ln", "data-line": String(n) }, el("span", { class: "no", text: String(n) }), el("span", { class: "src", text: src[n - 1] || " " })));
    }
    pre.replaceChildren(...rows);
    pre.tabIndex = 0;
  }
  $$("pre.code[data-src]").forEach((pre) => renderListing(pre, pre.dataset.src!, Number(pre.dataset.from || 1), Number(pre.dataset.to || Infinity)));

  /* =========================================================== code stepper */
  const lineSet = (spec: string | number) => new Set(String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); }));
  // Scroll a tall listing so the highlighted lines show, with the line before them for context.
  function fitHighlight(pre: HTMLElement) {
    const hls = pre.querySelectorAll<HTMLElement>(".hl");
    pre.style.maxHeight = "";
    if (!hls.length || getComputedStyle(pre).maxHeight === "none") return;
    const cs = getComputedStyle(pre), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const base = (pre.firstElementChild as HTMLElement).offsetTop, first = hls[0], last = hls[hls.length - 1];
    const top = ((first.previousElementSibling as HTMLElement | null) || first).offsetTop - base;
    const bottom = last.offsetTop + last.offsetHeight - base;
    if (bottom - top + pad > pre.clientHeight) pre.style.maxHeight = `${bottom - top + pad}px`;
    pre.scrollTop = top;
  }
  function buildTraced(box: HTMLElement) {
    const [name, ...args] = box.dataset.trace!.split(" ");
    const parsed = args.map((a: string) => (a.includes(",") ? a.split(",").map(Number) : Number(a)));
    const { steps } = (M.trace[name as keyof typeof M.trace] as TraceFn)(...parsed);
    const pre = el("pre", { class: "code" });
    renderListing(pre, name);
    const extra = $$(":scope > ol > li", box);
    const ol = el("ol", {}, ...steps.map((s: BoardStep) => el("li", { "data-line": s.line },
      el("span", { class: "lab", text: s.lab }), el("span", { class: "mth" }, el("code", { text: s.mth })), el("span", { class: "note", text: s.note }))), ...extra);
    box.replaceChildren(pre, ol);
  }
  function setupCodeStepper(box: HTMLElement) {
    if (box.dataset.trace) buildTraced(box);
    const code = $("pre.code", box)!, lines = $$(".ln", code), items = $$(":scope > ol > li", box);
    const board = $(":scope > ol", box)!;
    board.className = "cs-board";
    code.classList.toggle("long", lines.length > 9);
    const lit = items.map((li) => (li.dataset.line ? lineSet(li.dataset.line) : new Set(lines.map((ln) => Number(ln.dataset.line)))));
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "split stepper cs" }, code, el("div", { class: "pic" }, el("div", { class: "controls" }, back, next, count), board)));
    let k = 0;
    function show() { if (k) fitHighlight(code); else { code.style.maxHeight = ""; code.scrollTop = 0; } }
    function paint() {
      lines.forEach((ln) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(Number(ln.dataset.line))));
      items.forEach((li, i) => { li.hidden = i >= k; li.classList.toggle("now", i === k - 1); });
      show();
      back.disabled = k === 0;
      next.disabled = k === items.length;
      count.textContent = k === 0 ? "Press Next step." : k === items.length ? "Done." : `Step ${k} of ${items.length}.`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < items.length) { k++; paint(); } });
    REDRAW.add((pid) => { if (box.closest(".page")!.id === pid) show(); });
    paint();
  }
  $$(".code-step").forEach(setupCodeStepper);

  /* =========================================================== terminals */
  // A shell entry list from the simulator: the command, what was typed (then Control-D), standard output, standard
  // error, and the exit status as a badge on the command line (a real terminal doesn't show it).
  function drawEntries(pre: HTMLElement, entries: Entry[], { append = false } = {}) {
    if (!append) pre.replaceChildren();
    let cmdLine = null;
    for (const e of entries) {
      if (e.kind === "cmd") {
        cmdLine = el("span", { class: "tl cmd" }, el("span", { class: "ps1", "aria-hidden": "true", text: "$ " }), e.text);
        pre.append(cmdLine, "\n");
      } else if (e.kind === "typed") {
        const t = e.text.replace(/\n$/, "");
        if (t) for (const l of t.split("\n")) pre.append(el("span", { class: "tl typed", text: l || " " }), "\n");
        pre.append(el("span", { class: "tl eof", text: t ? "⌃D" : "⌃D  (nothing typed)" }), "\n");
      } else if (e.kind === "out" || e.kind === "err") {
        pre.append(el("span", { class: `tl ${e.kind}`, text: e.text || " " }), "\n");
      } else if (e.kind === "note") {
        pre.append(el("span", { class: "tl note", text: e.text }), "\n");
      } else if (e.kind === "status" && cmdLine) {
        const s = Number(e.text);
        cmdLine.append(el("span", { class: `st-badge ${s === 0 ? "zero" : "nonzero"}`, title: "Exit status. A real terminal doesn't show it; echo $? prints it.", text: `status ${e.text}` }));
      }
    }
    return pre;
  }
  function termFrame(box: HTMLElement, title: string) {
    box.classList.add("term");
    const pre = el("pre", { class: "term-body", tabindex: "0" });
    box.replaceChildren(el("div", { class: "term-head" }, el("span", { class: "dots", "aria-hidden": "true" }, el("i"), el("i"), el("i")), el("span", { class: "term-title", text: title })), pre);
    return pre;
  }
  const CHECKS: Record<string, Partial<Checks>> = { nocount: { count: false }, noneg: { neg: false } };
  $$(".term[data-session]").forEach((box) => {
    const sh = S.createShell({ checks: CHECKS[box.dataset.checks as string] || {} });
    const entries = (JSON.parse(box.dataset.session!) as [string, string?][]).flatMap(([line, kb]) => sh.exec(line, kb ?? "").entries);
    drawEntries(termFrame(box, box.dataset.title || "bash"), entries);
  });

  $$(".sh-widget[data-shell]").forEach((box) => {
    const script: string[] = JSON.parse(box.dataset.script || "[]");
    let sh: Shell, k = 0;
    const pre = el("pre", { class: "term-body", "aria-live": "polite" });
    const prompt = el("input", { type: "text", class: "sh-input", spellcheck: "false", autocomplete: "off", "aria-label": "Type a shell command, then Enter" });
    const nextBtn = el("button", { class: "btn primary", type: "button" });
    const resetBtn = el("button", { class: "btn quiet", type: "button", text: "Start over" });
    const filesBox = el("div", { class: "sh-files" });
    const term = el("div", { class: "term sh-term" },
      el("div", { class: "term-head" }, el("span", { class: "dots", "aria-hidden": "true" }, el("i"), el("i"), el("i")), el("span", { class: "term-title", text: "bash" })),
      pre, el("label", { class: "sh-prompt" }, el("span", { class: "ps1", "aria-hidden": "true", text: "$" }), prompt));
    box.replaceChildren(term, el("div", { class: "sh-side" }, el("div", { class: "sh-next" }, nextBtn, resetBtn), el("p", { class: "rn-label", text: "Files" }), filesBox));
    let changed = new Set<string>();
    function drawFiles() {
      filesBox.replaceChildren(...Object.keys(sh.files).sort().map((name) => {
        const body = sh.files[name];
        return el("div", { class: `sh-file${changed.has(name) ? " changed" : ""}` }, el("code", { class: "fname", text: name }), el("pre", { class: body ? "" : "empty", text: body ? body.replace(/\n$/, "") : "(empty)" }));
      }));
    }
    function drawNext() {
      nextBtn.disabled = k >= script.length;
      nextBtn.replaceChildren(k < script.length ? "Run next line: " : "All lines run", k < script.length ? el("code", { text: script[k] }) : "");
    }
    function exec(line: string) {
      const before = { ...sh.files };
      const r = sh.exec(line, "");
      if (r.cleared) pre.replaceChildren();
      drawEntries(pre, r.entries, { append: true });
      changed = new Set(Object.keys(sh.files).filter((f) => before[f] !== sh.files[f]));
      drawFiles();
      pre.scrollTop = pre.scrollHeight;
    }
    function reset() {
      sh = S.createShell();
      k = 0;
      changed = new Set();
      pre.replaceChildren();
      drawFiles(); drawNext();
    }
    nextBtn.addEventListener("click", () => { if (k < script.length) { exec(script[k]); k++; drawNext(); } });
    resetBtn.addEventListener("click", reset);
    prompt.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !prompt.value.trim()) return;
      exec(prompt.value);
      prompt.value = "";
    });
    reset();
  });

  /* =========================================================== isPrime on any n (home) */
  const tryBox = $("#prime-try");
  if (tryBox) {
    const pre = el("pre", { class: "code" });
    renderListing(pre, "isPrime");
    const tests = el("div", { class: "pt-tests", "aria-label": "The eleven tests" },
      ...Array.from({ length: 11 }, (_, i) => i + 2).map((n) => el("span", { class: `pt-test ${M.isPrime(n) === M.primeTrue(n) ? "pass" : "fail"}`, text: String(n) })));
    const input = el("input", { type: "text", inputmode: "numeric", value: "7", "aria-label": "n", class: "short mono", autocomplete: "off" });
    const out = el("div", { class: "pt-out", role: "status" });
    tryBox.replaceChildren(el("div", { class: "split pt-split" }, pre, el("div", {},
      el("p", { class: "rn-label", text: "The eleven tests: all pass" }), tests,
      el("label", { class: "pt-n" }, el("span", { class: "rn-label", text: "Your n" }), input), out)));
    function go() {
      const v = input.value.trim().replace(/[,_]/g, "");
      $$(".ln", pre).forEach((ln) => ln.classList.remove("hl"));
      if (!/^-?\d+$/.test(v)) { out.replaceChildren(el("p", { text: "Type a whole number, like 121." })); return; }
      const n = Number(v);
      if (n < 1) { out.replaceChildren(el("p", { text: "The spec requires 0 < n, so a test may not call isPrime on that." })); return; }
      if (n > 10000000) { out.replaceChildren(el("p", { text: "Try a number up to 10,000,000." })); return; }
      const got = M.isPrime(n), truth = M.primeTrue(n);
      const { steps } = M.trace.isPrime(n);
      const runs = steps.filter((s) => /^k = /.test(s.lab) && s.line !== "5").length;
      const hl = new Set(steps.flatMap((s) => [...lineSet(s.line)]));
      $$(".ln", pre).forEach((ln) => ln.classList.toggle("hl", hl.has(Number(ln.dataset.line))));
      out.replaceChildren(
        el("p", {}, el("code", { text: `isPrime(${n})` }), ` returns `, el("b", { text: String(got) }), "."),
        el("p", { class: "note", text: n < 100 ? "Answered from the table on line 3. The loop never ran." : `The loop body ran ${runs} time${runs === 1 ? "" : "s"}.` }),
        el("p", { class: `verdict ${got === truth ? "yes" : "no"}` }, el("b", { text: got === truth ? "Right. " : "Wrong. " }), `${n} is ${truth ? "" : "not "}prime.`));
    }
    input.addEventListener("input", go);
    go();
  }
};
