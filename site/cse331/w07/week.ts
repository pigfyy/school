/* CSE 331 week 7: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing           the code page, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     the code page's index: scrolls to the element with that id
     .code-step[data-program]   a page's program (W7Sim.PROGRAMS) in core's debugger view (api.trace), on rows numbered
                                from the pre[data-java] its pre[data-run] names in data-with, then the run itself; the
                                console starts with the terminal command the steps follow
     .walk                      a worked example's own picture, lit one step at a time (as week 6's)
     .save-versions             the home page's two saves (W7Sim.SAVES): pick one, see its save and the terminal
     .hash-picker               Section 6's five hashCodes (W7Sim.HASHES): pick one, see four rectangles' codes */
import type { HashChoice, Save } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, trace }) {
  const W = window.W7Sim;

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
    const name = box.dataset.program!, P = W.PROGRAMS[name];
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
    const cmds = $(`pre.wp-term[data-out="${name}"]`, page)!.textContent.split("\n").filter((l) => l.startsWith("$ "));
    // a session prints each command in the console as its run starts
    const session = P.steps.some((s) => s.cmd !== undefined);
    trace(box, {
      pre, intro: P.start, cmd: session ? undefined : cmds[P.run ?? 0], valuesTitle: P.files ? "Variables and files" : undefined,
      steps: P.steps.map((s, i) => {
        const starts = session && !s.ended && s.cmd !== P.steps[i - 1]?.cmd;
        return { lines: s.line ? W.lineList(s.line) : [], state: s.state, note: s.note, out: starts ? [cmds[s.cmd!], ...(s.out || [])] : s.out, frames: s.stack?.map(frame) };
      }),
    });
    if (P.files) box.classList.add("has-files");
  });

  /* =========================================================== a worked example's own picture, one step at a time */
  // .walk holds a picture and ol.walk-steps. A step li's data-on="k1 k2" lights [data-k] parts with one of those keys,
  // and shows [data-when] parts that name one ("start" names the state before the first step).
  $$(".walk").forEach((box) => {
    const items = $$(":scope > ol.walk-steps > li", box);
    const note = el("p", { class: "walk-note", "aria-live": "polite" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button" });
    const count = el("span", { class: "walk-count" });
    box.prepend(el("div", { class: "walk-say" }, el("div", { class: "walk-bar" }, back, next, count), note));
    const words = (s?: string) => (s || "").split(/\s+/).filter(Boolean);
    let k = 0;
    function paint() {
      const step = items[k - 1];
      const on = new Set(k ? words(step.dataset.on) : ["start"]);
      $$("[data-k]", box).forEach((p) => p.classList.toggle("on", words(p.dataset.k).some((x) => on.has(x))));
      $$("[data-when]", box).forEach((p) => { p.hidden = !words(p.dataset.when).some((x) => on.has(x)); });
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

  /* =========================================================== a row of chips that picks one version */
  function picker<T extends { id: string }>(box: HTMLElement, label: string, all: T[], chipText: (v: T) => Node | string, show: (v: T) => void) {
    const chips = el("div", { class: "choice-btns pick-chips", role: "group", "aria-label": label });
    const pick = (v: T) => { $$(".chip", chips).forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.v === v.id))); show(v); };
    all.forEach((v) => {
      const b = el("button", { class: "chip", type: "button", "data-v": v.id, "aria-pressed": "false" }, chipText(v));
      b.addEventListener("click", () => pick(v));
      chips.append(b);
    });
    box.prepend(chips);
    pick(all[0]);
  }

  /* =========================================================== the home page: two ways to save */
  $$(".save-versions").forEach((box) => {
    const code = el("pre", { class: "code pick-code" });
    const term = el("pre", { class: "pick-term", "aria-live": "polite" });
    const say = el("p", { class: "note pick-say" });
    box.append(el("div", { class: "pick-grid" },
      el("div", {}, el("p", { class: "pick-head", text: "Book's save" }), code),
      el("div", {}, el("p", { class: "pick-head", text: "The terminal" }), term)), say);
    picker<Save>(box, "Which save", W.SAVES, (s) => s.label, (s) => {
      code.textContent = s.save.join("\n");
      term.replaceChildren(...s.term.map((l, i) => el("span", { class: `tl${l.startsWith("$") ? " cmd" : ""}${i === s.term.length - 1 ? (l === "[]" ? " no" : " yes") : ""}`, text: l })));
      say.textContent = s.say;
    });
  });

  /* =========================================================== Section 6: five hash codes */
  $$(".hash-picker").forEach((box) => {
    const body = el("tbody");
    const say = el("p", { class: "pick-say" });
    box.append(el("div", { class: "table-wrap" }, el("table", { class: "plain mini hash-tab" },
      el("thead", {}, el("tr", {}, el("th", { text: "Rectangle" }), el("th", { text: "Equal to the first?" }), el("th", { text: "hashCode()" }))), body)), say);
    const first = W.RECTS[0];
    picker<HashChoice>(box, "Which hashCode", W.HASHES, (h) => el("code", { text: h.code }), (h) => {
      body.replaceChildren(...W.RECTS.map((r, i) => {
        const same = r.w === first.w && r.h === first.h;
        const clash = i > 0 && h.codes[i] === h.codes[0];
        return el("tr", {}, el("td", { text: `${r.w} by ${r.h}, ${r.color}` }), el("td", { text: i === 0 ? "" : same ? "yes" : "no" }),
          el("td", { class: i > 0 && same && !clash ? "bad" : i > 0 && !same && clash ? "clash" : "" }, el("code", { text: String(h.codes[i]) })));
      }));
      say.className = `pick-say ${h.keeps ? "ok" : "bad"}`;
      say.textContent = h.say;
    });
  });
};
