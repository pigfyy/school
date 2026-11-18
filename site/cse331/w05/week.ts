/* CSE 331 week 5: this week's widgets. The shared engine (core/app.js) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing/.excerpt  the code pages and their excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-trace]     a code trace (W5Sim.TRACES) in core's debugger view (api.trace), on rows copied from
                                the lecture's code page
     .walk                      Lecture 14's worked examples: the example's own picture (an object and whose code runs,
                                a square being widened), lit one step at a time
     .claim-step                Section 4's removeUntil (W5Sim.CLAIMS): one claim per step, written into the code
     .race                      the home page's question (W5Sim.hero): pick which answer arrives first */
import type { W5Trace } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, REDRAW, trace }) {
  const W = window.W5Sim;
  const row = (n: number, text: string, label: number | null = n) => el("div", { class: "ln", "data-line": String(n) }, el("span", { class: "no", text: label == null ? "" : String(label) }), el("span", { class: "src", text: text || " " }));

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

  /* =========================================================== stepper frame */
  // Scroll a tall listing so the highlighted rows show, with the row before them for context.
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
  // box gets a listing on the left and a board of steps on the right; paint(k) shows the first k steps.
  function stepper(box: HTMLElement, pre: HTMLElement, items: HTMLElement[], paintCode: (k: number) => void, intro?: string) {
    const board = el("ol", { class: "cs-board" }, ...items);
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.replaceChildren(...(intro ? [el("p", { class: "note cs-start", text: intro })] : []),
      el("div", { class: "split stepper cs" }, pre, el("div", { class: "pic" }, el("div", { class: "controls" }, back, next, count), board)));
    let k = 0;
    const show = () => { if (k) fitHighlight(pre); else { pre.style.maxHeight = ""; pre.scrollTop = 0; } };
    function paint() {
      paintCode(k);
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
  const boardItem = (lab: string, mth: (Node | string)[], note: string) => el("li", {}, el("span", { class: "lab", text: lab }), el("span", { class: "mth" }, ...mth), el("span", { class: "note", text: note }));

  /* =========================================================== code steppers: one real run, rows from the code page */
  const codePageOf = (box: HTMLElement) => `${box.closest(".page")!.id.split("-")[0]}-code`;
  function stepperRows(box: HTMLElement, T: W5Trace) {
    const listing = $$(`#${codePageOf(box)} pre.code.listing[data-file="${T.file}"] .ln`);
    const byNo = new Map(listing.filter((r) => r.querySelector(".no")!.textContent).map((r) => [Number(r.querySelector(".no")!.textContent), r]));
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
  // "f(0) at 21 [finally]" -> { name: "f(0)", at: 21, tag: "finally" }
  const frame = (f: string) => { const [, name, at, tag] = /^(.+?) at (\d+)(?: \[(.+)\])?$/.exec(f)!; return { name, at: Number(at), tag }; };
  $$(".code-step[data-trace]").forEach((box) => {
    const T = W.TRACES[box.dataset.trace!];
    trace(box, {
      pre: stepperRows(box, T), intro: T.start, cmd: T.cmd,
      steps: T.steps.map((s) => ({ ...s, lines: s.line ? W.lineList(s.line) : [], frames: s.stack?.map(frame) })),
    });
  });

  /* =========================================================== a worked example's own picture, one step at a time */
  // .walk holds any picture and ol.walk-steps. A step li may carry
  //   data-on="k1 k2"   lights [data-k] parts with one of those keys, and shows [data-when] parts that name one
  //                     ("start" names the state before the first step)
  //   data-ln="20 58"   lights the listing rows with those numbers
  //   data-vars="w:5"   sets --w on the box; values carry to later steps (the box's own data-vars is the start)
  // [data-from="n"] parts appear at step n and stay.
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
      const lit = new Set<string | undefined>(k ? words(step.dataset.ln) : []);
      $$(".walk-code .ln", box).forEach((r) => r.classList.toggle("hl", lit.has($(".no", r)?.textContent)));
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

  /* =========================================================== Section 4: claims written into removeUntil */
  $$(".claim-step").forEach((box) => {
    const src = W.REMOVE_UNTIL.split("\n");
    const claimRow = (after: number, text: string) => {
      const next = src[after] ?? "";
      const ind = next.match(/^ */)![0];
      return el("div", { class: "ln claim" }, el("span", { class: "no" }), el("span", { class: "src", text: `${/^\s*}/.test(next) ? ind + "    " : ind}{{ ${text} }}` }));
    };
    const blanks = W.CLAIMS.map((c) => { const r = claimRow(c.after, c.label ? `${c.label}: ______` : "______"); r.classList.add("blank"); return r; });
    const filled = W.CLAIMS.map((c) => { const r = claimRow(c.after, c.claim); r.hidden = true; return r; });
    const rows: HTMLElement[] = [];
    for (let i = 0; i <= src.length; i++) {
      W.CLAIMS.forEach((c, k) => { if (c.after === i) rows.push(blanks[k], filled[k]); });
      if (i < src.length) rows.push(row(i + 1, src[i]));
    }
    const pre = el("pre", { class: "code hoare" }, ...rows);
    const items = W.CLAIMS.map((c) => boardItem(c.label || "in the loop", [], c.note));
    stepper(box, pre, items, (k) => W.CLAIMS.forEach((_, i) => {
      blanks[i].hidden = i < k;
      filled[i].hidden = i >= k;
      filled[i].classList.toggle("hl", i === k - 1);
    }));
  });

  /* =========================================================== the home page's question */
  $$(".race").forEach((box) => {
    const out = el("div", { class: "race-out", "aria-live": "polite" });
    const pick = (first: "load" | "post") => {
      const R = W.hero(first);
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.first === first)));
      const listView = (items: string[]) => el("ul", { class: "race-list" }, ...items.map((m) => el("li", { text: m })));
      out.replaceChildren(
        el("p", { class: "gb-head", text: "What the event loop runs, in order" }),
        el("ol", { class: "race-boxes" }, ...R.boxes.map((b, i) => el("li", {}, b, i >= 2 ? el("span", { class: "note", text: ` draws ${R.lists[i - 2].length === 1 ? "1 message" : `${R.lists[i - 2].length} messages`}` }) : null))),
        el("div", { class: "race-end" },
          el("div", {}, el("p", { class: "gb-head", text: "The page at the end" }), listView(R.list)),
          el("div", {}, el("p", { class: "gb-head", text: "The server's book" }), listView(R.book))),
        el("p", { class: R.list.length < R.book.length ? "race-say bad" : "race-say ok", text: R.list.length < R.book.length ? "bob's message is missing from the page, though the server has it." : "The page shows both messages." }));
    };
    const btns = ([["load", "load's answer arrives first"], ["post", "post's answer arrives first"]] as const).map(([first, text]) => {
      const b = el("button", { class: "chip", type: "button", "aria-pressed": "false", "data-first": first, text });
      b.addEventListener("click", () => pick(first));
      return b;
    });
    box.replaceChildren(el("div", { class: "choice-btns" }, ...btns), out);
  });
};
