/* CSE 331 week 6: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing/.excerpt  the code pages and their excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-trace]     a real run (W6Sim.TRACES) in core's debugger view (api.trace), on rows copied from the
                                code page of the session it is on (the page id's prefix: l15, s5, l16, l17)
     .code-step[data-program]   a Lecture 17 program (W6Sim.PROGRAMS) in the same view, on rows numbered from the page's
                                own pre[data-run] and the pre[data-java] it uses
     .walk                      a worked example's own picture (the page and the data behind it, hash buckets, a type
                                ladder, …), lit one step at a time
     .dur-versions              the home page's four versions of Duration (W6Sim.VERSIONS): pick one, see its methods
                                and the four lines its main prints */
import type { Stepper, Version } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, trace }) {
  const W = window.W6Sim;

  // Each row's leading spaces in a span.ind, which week.css draws at half width on a phone. The text is unchanged.
  const splitIndent = (root: ParentNode) => $$("pre.code.listing .src, pre.code.excerpt .src", root).forEach((src) => {
    if (src.querySelector(".ind")) return;
    const first = document.createTreeWalker(src, NodeFilter.SHOW_TEXT).nextNode() as Text | null;
    const ws = first && /^ +/.exec(first.data)?.[0];
    if (!ws || !src.textContent.trim()) return;
    first.splitText(ws.length);
    first.replaceWith(el("span", { class: "ind", text: ws }));
  });
  splitIndent(document);

  $$(".code-index a[data-to]").forEach((a) => a.addEventListener("click", (e) => {
    const to = document.getElementById(a.dataset.to!);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView({ block: "start" });
  }));

  /* =========================================================== real runs, in core's debugger view */
  const codePageOf = (box: HTMLElement) => `${box.closest(".page")!.id.split("-")[0]}-code`;
  function traceRows(box: HTMLElement, T: Stepper) {
    const listing = $$(`#${codePageOf(box)} pre.code.listing[data-file="${T.file}"] .ln`);
    const byNo = new Map(listing.map((r) => [Number(r.querySelector(".no")!.textContent), r]));
    const rows: HTMLElement[] = [];
    String(T.show).split(",").forEach((range, k) => {
      if (k) rows.push(el("div", { class: "ln elide" }, el("span", { class: "no" }), el("span", { class: "src", text: "..." })));
      const [a, b = a] = range.split("-").map(Number);
      for (let n = a; n <= b; n++) {
        const r = byNo.get(n)!.cloneNode(true) as HTMLElement;
        r.dataset.line = String(n);
        rows.push(r);
      }
    });
    const pre = el("pre", { class: "code excerpt", "data-file": T.file }, ...rows);
    splitIndent(pre);
    return pre;
  }
  // "step at 66" -> { name: "step", at: 66 }
  const frame = (f: string) => { const [, name, at] = /^(.+?) at (\d+)$/.exec(f)!; return { name, at: Number(at) }; };
  $$(".code-step[data-trace]").forEach((box) => {
    const T = W.TRACES[box.dataset.trace!];
    trace(box, {
      pre: traceRows(box, T), intro: T.start, cmd: T.cmd,
      steps: T.steps.map((s) => ({
        lines: W.lineList(s.line), state: s.state, cmp: s.cmp, note: s.note, flight: s.threw,
        out: s.out === undefined ? undefined : [s.out], frames: s.stack?.map(frame),
      })),
    });
  });

  // .code-step[data-program]: a Lecture 17 program (W6Sim.PROGRAMS), its rows built from the page's own code: the
  // pre[data-java] its pre[data-run] names in data-with, each followed by a blank row, then the run, numbered from 1.
  $$(".code-step[data-program]").forEach((box) => {
    const name = box.dataset.program!, P = W.PROGRAMS[name];
    const run = $(`pre[data-run="${name}"]`)!;
    // core has split each pre into highlighted span.line rows by now; a row is a copy of one, or blank between pieces
    const linesOf = (p: HTMLElement): Node[][] => {
      const spans = $$(":scope > .line", p);
      return spans.length ? spans.map((l) => [...l.cloneNode(true).childNodes]) : p.textContent.split("\n").map((t) => [document.createTextNode(t)]);
    };
    const pieces = (run.dataset.with ? run.dataset.with.split(" ") : []).flatMap((n) => [...linesOf($(`pre[data-java="${n}"]`)!), []]);
    const rows = [...pieces, ...linesOf(run)].map((nodes, i) =>
      el("div", { class: "ln", "data-line": String(i + 1) }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src" }, ...(nodes.length ? nodes : [" "]))));
    const pre = el("pre", { class: "code excerpt" }, ...rows);
    splitIndent(pre);
    trace(box, {
      pre, intro: P.start, cmd: P.javac ? "$ javac Main.java" : "$ java Main", valuesTitle: P.javac ? "What javac knows" : undefined,
      steps: P.steps.map((s) => ({
        lines: W.lineList(s.line), state: s.state, note: s.note, flight: s.threw, err: s.err,
        out: s.out === undefined ? undefined : [s.out], frames: s.stack?.map(frame),
      })),
    });
  });

  /* =========================================================== a worked example's own picture, one step at a time */
  // .walk holds any picture and ol.walk-steps. A step li may carry
  //   data-on="k1 k2"   lights [data-k] parts with one of those keys, and shows [data-when] parts that name one
  //                     ("start" names the state before the first step)
  //   data-ln="20 58"   lights the listing rows with those numbers; "app:18-29" only rows of the pre whose
  //                     data-file is app (two listings in one picture can share numbers)
  //   data-vars="w:5"   sets --w on the box; values carry to later steps (the box's own data-vars is the start)
  // [data-from="n"] parts appear at step n and stay.
  // "app:18-20" -> ["app:18", "app:19", "app:20"]; "58" -> [":58"]
  const lineKeys = (t: string) => {
    const [file, r] = t.includes(":") ? t.split(":") : ["", t];
    const [a, b = a] = r.split("-").map(Number);
    return Array.from({ length: b - a + 1 }, (_, i) => `${file}:${a + i}`);
  };
  $$(".walk").forEach((box) => {
    const items = $$(":scope > ol.walk-steps > li", box);
    const note = el("p", { class: "walk-note", "aria-live": "polite" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button" });
    const count = el("span", { class: "walk-count" });
    box.prepend(el("div", { class: "walk-say" }, el("div", { class: "walk-bar" }, back, next, count), note));
    const words = (s?: string) => (s || "").split(/\s+/).filter(Boolean);
    const vars = (s?: string) => words(s).map((kv) => kv.split(":"));
    let k = 0;
    function paint() {
      const step = items[k - 1];
      const on = new Set(k ? words(step.dataset.on) : ["start"]);
      $$("[data-k]", box).forEach((p) => p.classList.toggle("on", words(p.dataset.k).some((x) => on.has(x))));
      $$("[data-when]", box).forEach((p) => { p.hidden = !words(p.dataset.when).some((x) => on.has(x)); });
      $$("[data-from]", box).forEach((p) => { p.hidden = k < Number(p.dataset.from); });
      const lit = new Set(k ? words(step.dataset.ln).flatMap(lineKeys) : []);
      $$(".walk-code .ln", box).forEach((r) => {
        const n = $(".no", r)?.textContent;
        r.classList.toggle("hl", Boolean(n) && (lit.has(`:${n}`) || lit.has(`${r.closest("pre")?.dataset.file}:${n}`)));
      });
      for (const [n, v] of [box, ...items.slice(0, k)].flatMap((x) => vars(x.dataset.vars))) box.style.setProperty(`--${n}`, v);
      note.innerHTML = k ? step.innerHTML : box.dataset.start || "";
      back.disabled = k === 0;
      next.disabled = k === items.length;
      next.textContent = k === 0 ? "Start →" : k === items.length ? "Done" : "Next step →";
      count.textContent = k ? `Step ${k} of ${items.length}` : `${items.length} steps`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < items.length) { k++; paint(); } });
    paint();
  });

  /* =========================================================== the home page: four versions of Duration */
  $$(".dur-versions").forEach((box) => {
    const file = $$('#l16-code pre.code.listing[data-file="Duration"] .ln').map((r) => r.querySelector(".src")!.textContent);
    const chips = el("div", { class: "choice-btns dv-chips", role: "group", "aria-label": "Which version of Duration" });
    const code = el("pre", { class: "code dv-code" });
    const term = el("pre", { class: "dv-term", "aria-live": "polite" });
    const say = el("p", { class: "note dv-say" });
    function pick(v: Version) {
      $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.v === v.id)));
      const lines = v.with ? W.applyVariant(file, v.with) : file;
      const methods = lines.slice(31, 44).join("\n").split("\n").filter((l, i, a) => l.trim() || (a[i - 1] || "").trim());
      code.textContent = methods.join("\n").trim() ? methods.map((l) => l.slice(4)).join("\n").trim() : "(no equals, no hashCode: Duration inherits Object's)";
      term.replaceChildren(el("span", { class: "tl cmd", text: "$ java Duration" }), ...v.out.map((o) => el("span", { class: `tl ${/true$/.test(o) ? "yes" : "no"}`, text: o })));
      say.textContent = v.say;
    }
    W.VERSIONS.forEach((v) => {
      const b = el("button", { class: "chip", type: "button", "data-v": v.id, "aria-pressed": "false", text: v.label });
      b.addEventListener("click", () => pick(v));
      chips.append(b);
    });
    box.replaceChildren(chips, el("div", { class: "dv-grid" }, el("div", {}, el("p", { class: "dv-head", text: "What Duration declares, besides seconds()" }), code), el("div", {}, el("p", { class: "dv-head", text: "What main prints" }), term)), say);
    pick(W.VERSIONS[0]);
  });
};
