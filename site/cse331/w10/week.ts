/* CSE 331 week 10: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing           the code page, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     the code page's index: scrolls to the element with that id
     .task.side                 a practice problem: its code in a column beside its prompt and answers
     .code-step[data-program]   a page's program (W10Sim.PROGRAMS) in core's debugger view (api.trace), on rows numbered
                                from the pre[data-java] its pre[data-run] names in data-with, each followed by a blank
                                row, then the run itself. The console starts with the terminal command the steps follow
     .walk                      a worked example's own picture, lit one step at a time; a step may hold a terminal
     .stackpick                 where an app runs (W10Sim.STACK): pick a place, see who acts on each event */
import type { Place, ProgramTrace } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, trace }) {
  const W = window.W10Sim;

  // Each row's leading spaces in a span.ind, which week.css draws at half width on a phone. The text is unchanged.
  const splitIndent = (root: ParentNode) => $$("pre.code.listing .src, pre.code.excerpt .src, pre.code > .line", root).forEach((src) => {
    if (src.querySelector(".ind")) return;
    const first = document.createTreeWalker(src, NodeFilter.SHOW_TEXT).nextNode() as Text | null;
    const ws = first && /^ +/.exec(first.data)?.[0];
    if (!ws || !src.textContent.trim()) return;
    first.splitText(ws.length);
    first.replaceWith(el("span", { class: "ind", text: ws }));
  });
  splitIndent(document);

  // A practice problem's code goes in one column beside its prompt and answers (week.css keeps it in view)
  $$(".task.side").forEach((t) => { const pres = $$(":scope > pre.code", t); if (pres.length) $(":scope > h2", t)!.after(el("div", { class: "side-code" }, ...pres)); });

  $$(".code-index a[data-to]").forEach((a) => a.addEventListener("click", (e) => {
    const to = document.getElementById(a.dataset.to!);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView({ block: "start" });
  }));

  /* =========================================================== a program, run in core's debugger view */
  // "save at 26" -> { name: "save", at: 26 }
  const frame = (f: string) => { const [, name, at] = /^(.+?) at (\d+)$/.exec(f)!; return { name, at: Number(at) }; };
  $$(".code-step[data-program]").forEach((box) => {
    const name = box.dataset.program!, P: ProgramTrace = W.PROGRAMS[name];
    const page = box.closest(".page")!;
    const run = $(`pre[data-run="${name}"]`, page)!;
    // core has split each pre into highlighted span.line rows by now; a row is a copy of one, or blank between pieces
    const linesOf = (p: HTMLElement): Node[][] => {
      const spans = $$(":scope > .line", p);
      return spans.length ? spans.map((l) => [...l.cloneNode(true).childNodes]) : p.textContent.split("\n").map((t) => [document.createTextNode(t)]);
    };
    const pieces = (run.dataset.with ? run.dataset.with.split(" ") : []).flatMap((n) => [...linesOf($(`pre[data-java="${n}"]`, page)!), []]);
    const rows = [...pieces, ...linesOf(run)].map((nodes, i) =>
      el("div", { class: "ln", "data-line": String(i + 1) }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src" }, ...(nodes.length ? nodes : [" "]))));
    const pre = el("pre", { class: "code excerpt" }, ...rows);
    splitIndent(pre);
    const term = $(`pre.wp-term[data-out="${name}"]`, page);
    const cmds = term ? term.textContent.split("\n").filter((l) => l.startsWith("$ ")) : [];
    trace(box, {
      pre, intro: P.start, cmd: cmds[P.run ?? 0], valuesTitle: P.values,
      steps: P.steps.map((s) => ({ lines: s.line ? W.lineList(s.line) : [], state: s.state, note: s.note, out: s.out, flight: s.threw, frames: s.stack?.map(frame) })),
    });
  });

  /* =========================================================== a worked example's own picture, one step at a time */
  // .walk holds a picture and ol.walk-steps. A step li's data-on="k1 k2" lights [data-k] parts with one of those keys,
  // and shows [data-when] parts that name one ("start" names the state before the first step).
  const words = (s?: string) => (s || "").split(/\s+/).filter(Boolean);
  $$(".walk").forEach((box) => {
    const items = $$(":scope > ol.walk-steps > li", box);
    const note = el("div", { class: "walk-note", "aria-live": "polite" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button" });
    const label = el("span", { class: "walk-count" });
    let k = 0;
    const show = () => {
      const on = new Set(k ? words(items[k - 1].dataset.on) : ["start"]);
      $$("[data-k]", box).forEach((p) => p.classList.toggle("on", words(p.dataset.k).some((x) => on.has(x))));
      $$("[data-when]", box).forEach((p) => { p.hidden = !words(p.dataset.when).some((x) => on.has(x)); });
      note.innerHTML = k ? items[k - 1].innerHTML : box.dataset.start || "";
      back.disabled = k === 0;
      next.disabled = k === items.length;
      next.textContent = k === 0 ? "Start →" : k === items.length ? "Done" : "Next step →";
      label.textContent = k ? `Step ${k} of ${items.length}` : `${items.length} steps`;
    };
    back.addEventListener("click", () => { if (k > 0) { k--; show(); } });
    next.addEventListener("click", () => { if (k < items.length) { k++; show(); } });
    box.prepend(el("div", { class: "walk-say" }, el("div", { class: "walk-bar" }, back, next, label), note));
    show();
  });

  /* =========================================================== where an app runs: who acts */
  $$(".stackpick").forEach((box) => {
    const S = W.STACK;
    const chips = el("div", { class: "choice-btns pick-chips", role: "group", "aria-label": "Where the app runs" });
    const rows = el("div", { class: "stack-rows" });
    const say = el("p", { class: "stack-say", "aria-live": "polite" });
    const pick = (id: Place) => {
      $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.v === id)));
      say.textContent = S.options.find((o) => o.id === id)!.say;
      rows.replaceChildren(...S.events.map((e) => el("div", { class: `stack-row ${e.who[id]}` },
        el("span", { class: "stack-layer", text: e.layer }), el("span", { class: "stack-event", text: e.event }),
        el("strong", { class: "stack-who", text: e.who[id] === "we" ? "we act" : "the provider acts" }))));
    };
    S.options.forEach((o) => {
      const b = el("button", { class: "chip", type: "button", "data-v": o.id, "aria-pressed": "false", text: o.label });
      b.addEventListener("click", () => pick(o.id));
      chips.append(b);
    });
    box.append(chips, rows, say);
    pick(S.options[0].id);
  });
};
