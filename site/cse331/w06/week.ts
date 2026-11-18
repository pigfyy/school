/* CSE 331 week 6: this week's widgets. The shared engine (core/app.js) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing/.excerpt  the code pages and their excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-trace]     a code stepper (W6Sim.TRACES): rows copied from the code page of the session it is on
                                (the page id's prefix: l15, s5, l16, l17), the lines of each step highlighted, and the
                                values after it on the right
     .dur-versions              the home page's four versions of Duration (W6Sim.VERSIONS): pick one, see its methods
                                and the four lines its main prints */
import type { Stepper, Version } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $$, el, REDRAW }) {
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
  function stepperRows(box: HTMLElement, T: Stepper) {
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
    const pre = el("pre", { class: "code excerpt long", "data-file": T.file }, ...rows);
    splitIndent(pre);
    return pre;
  }
  const say = (text: string) => el("code", { text });
  const label = (s: string) => (s.includes(",") || s.includes("-") ? `lines ${s.replace(/-/g, "–").replace(/,/g, ", ")}` : `line ${s}`);
  $$(".code-step[data-trace]").forEach((box) => {
    const T = W.TRACES[box.dataset.trace!];
    const pre = stepperRows(box, T);
    const lines = $$(".ln", pre).filter((r) => !r.classList.contains("elide"));
    const lit = T.steps.map((s) => new Set([...W.lineList(s.line), ...(s.inner ? W.lineList(s.inner) : [])]));
    const items = T.steps.map((s) => {
      const mth: (Node | string)[] = [];
      const add = (...nodes: (Node | string)[]) => { if (mth.length) mth.push(el("br")); mth.push(...nodes); };
      if (s.cmp) add(say(s.cmp));
      for (const [name, value] of s.state || []) add(say(`${name} = ${value}`));
      if (s.out !== undefined) add("prints ", say(s.out));
      if (s.threw) add("throws ", say(s.threw));
      return boardItem(label(s.line) + (s.inner ? `, then ${label(s.inner)}` : ""), mth, s.note);
    });
    stepper(box, pre, items, (k) => lines.forEach((ln) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(Number(ln.dataset.line)))), T.start);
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
