/* CSE 331 week 5: this week's widgets. The shared engine (core/app.js) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing/.excerpt  the code pages and their excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-trace]     a code stepper (W5Sim.TRACES): rows copied from the lecture's code page, the lines of
                                each step highlighted, and what is true after it on the right: for the event loop,
                                what runs and waits and what the page shows; for a throw, the stack, the exception
                                in flight and the lines printed
     .claim-step                Section 4's removeUntil (W5Sim.CLAIMS): one claim per step, written into the code
     .race                      the home page's question (W5Sim.hero): pick which answer arrives first */
"use strict";
window.WEEK = window.WEEK || {};
window.WEEK.widgets = function ({ $$, el, REDRAW }) {
  const W = window.W5Sim;
  const row = (n, text, label = n) => el("div", { class: "ln", "data-line": String(n) }, el("span", { class: "no", text: label == null ? "" : String(label) }), el("span", { class: "src", text: text || " " }));

  // Each row's leading spaces in a span.ind, which week.css draws at half width on a phone. The text is unchanged.
  const splitIndent = (root) => $$("pre.code.listing .src, pre.code.excerpt .src", root).forEach((src) => {
    if (src.querySelector(".ind")) return;
    const first = document.createTreeWalker(src, NodeFilter.SHOW_TEXT).nextNode();
    const ws = first && /^ +/.exec(first.data)?.[0];
    if (!ws || !src.textContent.trim()) return;
    first.splitText(ws.length);
    first.replaceWith(el("span", { class: "ind", text: ws }));
  });
  splitIndent(document);

  $$(".code-index a[data-to]").forEach((a) => a.addEventListener("click", (e) => {
    const to = document.getElementById(a.dataset.to);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView({ block: "start" });
  }));

  /* =========================================================== stepper frame */
  // Scroll a tall listing so the highlighted rows show, with the row before them for context.
  function fitHighlight(pre) {
    const hls = pre.querySelectorAll(".hl");
    pre.style.maxHeight = "";
    if (!hls.length || getComputedStyle(pre).maxHeight === "none") return;
    const cs = getComputedStyle(pre), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const base = pre.firstElementChild.offsetTop, first = hls[0], last = hls[hls.length - 1];
    const top = (first.previousElementSibling || first).offsetTop - base;
    const bottom = last.offsetTop + last.offsetHeight - base;
    if (bottom - top + pad > pre.clientHeight) pre.style.maxHeight = `${bottom - top + pad}px`;
    pre.scrollTop = top;
  }
  // box gets a listing on the left and a board of steps on the right; paint(k) shows the first k steps.
  function stepper(box, pre, items, paintCode, intro) {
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
    REDRAW.add((pid) => { if (box.closest(".page").id === pid) show(); });
    paint();
  }
  const boardItem = (lab, mth, note) => el("li", {}, el("span", { class: "lab", text: lab }), el("span", { class: "mth" }, ...mth), el("span", { class: "note", text: note }));

  /* =========================================================== code steppers: one real run, rows from the code page */
  const codePageOf = (box) => `${box.closest(".page").id.split("-")[0]}-code`;
  function stepperRows(box, T) {
    const listing = $$(`#${codePageOf(box)} pre.code.listing[data-file="${T.file}"] .ln`);
    const byNo = new Map(listing.filter((r) => r.querySelector(".no").textContent).map((r) => [Number(r.querySelector(".no").textContent), r]));
    const rows = [];
    String(T.show).split(",").forEach((range, k) => {
      if (k) rows.push(el("div", { class: "ln elide" }, el("span", { class: "no" }), el("span", { class: "src", text: "..." })));
      const [a, b = a] = range.split("-").map(Number);
      for (let n = a; n <= b; n++) {
        const r = byNo.get(n).cloneNode(true);
        r.dataset.line = String(n);
        rows.push(r);
      }
    });
    const pre = el("pre", { class: "code excerpt long", "data-file": T.file }, ...rows);
    splitIndent(pre);
    return pre;
  }
  const say = (text) => el("code", { text });
  $$(".code-step[data-trace]").forEach((box) => {
    const T = W.TRACES[box.dataset.trace];
    const pre = stepperRows(box, T);
    const lines = $$(".ln", pre).filter((r) => !r.classList.contains("elide"));
    const lit = T.steps.map((s) => new Set(W.lineList(s.line)));
    const items = T.steps.map((s) => {
      const lab = s.line.includes(",") || s.line.includes("-") ? `lines ${s.line.replace(/-/g, "–").replace(/,/g, ", ")}` : `line ${s.line}`;
      const mth = [];
      const add = (...nodes) => { if (mth.length) mth.push(el("br")); mth.push(...nodes); };
      if (s.ev) add(el("strong", { class: "cs-ev", text: s.ev }));
      if (s.cmp) add(say(s.cmp));
      for (const [name, value] of s.state || []) add(`${name}: `, say(value));
      if (s.stack) add(el("span", { class: "cs-stack" }, ...s.stack.map((f) => el("span", { text: f }))));
      if (s.flight) add("in flight: ", say(s.flight));
      for (const o of s.out || []) add("prints ", say(o));
      return boardItem(lab, mth, s.note);
    });
    stepper(box, pre, items, (k) => lines.forEach((ln) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(Number(ln.dataset.line)))), T.start);
  });

  /* =========================================================== Section 4: claims written into removeUntil */
  $$(".claim-step").forEach((box) => {
    const src = W.REMOVE_UNTIL.split("\n");
    const claimRow = (after, text) => {
      const next = src[after] ?? "";
      const ind = next.match(/^ */)[0];
      return el("div", { class: "ln claim" }, el("span", { class: "no" }), el("span", { class: "src", text: `${/^\s*}/.test(next) ? ind + "    " : ind}{{ ${text} }}` }));
    };
    const blanks = W.CLAIMS.map((c) => { const r = claimRow(c.after, c.label ? `${c.label}: ______` : "______"); r.classList.add("blank"); return r; });
    const filled = W.CLAIMS.map((c) => { const r = claimRow(c.after, c.claim); r.hidden = true; return r; });
    const rows = [];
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
    const pick = (first) => {
      const R = W.hero(first);
      btns.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.first === first)));
      const listView = (items) => el("ul", { class: "race-list" }, ...items.map((m) => el("li", { text: m })));
      out.replaceChildren(
        el("p", { class: "gb-head", text: "What the event loop runs, in order" }),
        el("ol", { class: "race-boxes" }, ...R.boxes.map((b, i) => el("li", {}, b, i >= 2 ? el("span", { class: "note", text: ` draws ${R.lists[i - 2].length === 1 ? "1 message" : `${R.lists[i - 2].length} messages`}` }) : null))),
        el("div", { class: "race-end" },
          el("div", {}, el("p", { class: "gb-head", text: "The page at the end" }), listView(R.list)),
          el("div", {}, el("p", { class: "gb-head", text: "The server's book" }), listView(R.book))),
        el("p", { class: R.list.length < R.book.length ? "race-say bad" : "race-say ok", text: R.list.length < R.book.length ? "bob's message is missing from the page, though the server has it." : "The page shows both messages." }));
    };
    const btns = [["load", "load's answer arrives first"], ["post", "post's answer arrives first"]].map(([first, text]) => {
      const b = el("button", { class: "chip", type: "button", "aria-pressed": "false", "data-first": first, text });
      b.addEventListener("click", () => pick(first));
      return b;
    });
    box.replaceChildren(el("div", { class: "choice-btns" }, ...btns), out);
  });
};
