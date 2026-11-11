/* CSE 331 week 3: this week's widgets. The shared engine (core/app.js) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code[data-src]        a numbered listing of a method from sim.js (W3Sim.SRC)
     .code-step[data-trace]    the code stepper: "removeValue 1,2,3 2 1", "sum 3,4,5", "sum 3,4,5 sumWrongExit", "slash"
                               (the throw from divide to main's catch) or "sumJobs" (main's jobs, one at a time)
     .hoare-step[data-hoare]   a reasoning stepper (W3Sim.HOARE): one claim per step, written into the listing
     .calc[data-start]         a terminal running Lecture 6's Calculator (calc-sim.js); data-start is typed first
     pre.code.listing/.excerpt Lecture 6's code page and its excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]    the code page's index: scrolls to the element with that id
     .claim-sets               each claim of data-claims as the set of values of data-var it allows
     .triple-run               a one-line triple run from every value of data-var in range: where it starts, ends, and
                               whether the claim after holds */
"use strict";
window.WEEK = window.WEEK || {};
window.WEEK.widgets = function ({ $$, el, REDRAW }) {
  const W = window.W3Sim, C = window.CalcSim;
  const SOURCES = Object.fromEntries(Object.entries(W.SRC).map(([k, v]) => [k, v.split("\n")]));
  // label: the number shown, when the listing is an excerpt numbered as the lecture numbers it (SRC.slash)
  const row = (n, text, label = n) => el("div", { class: "ln", "data-line": String(n) }, el("span", { class: "no", text: label == null ? "" : String(label) }), el("span", { class: "src", text: text || " " }));

  // Lecture 6's code page and excerpts: each row's leading spaces in a span.ind, which week.css draws at half width on a
  // phone so main's deepest lines keep room to wrap. The text itself is unchanged.
  const splitIndent = (root) => $$("pre.code.listing .src, pre.code.excerpt .src", root).forEach((src) => {
    const first = document.createTreeWalker(src, NodeFilter.SHOW_TEXT).nextNode();
    const ws = first && /^ +/.exec(first.data)?.[0];
    if (!ws || !src.textContent.trim()) return;
    first.splitText(ws.length);
    first.replaceWith(el("span", { class: "ind", text: ws }));
  });
  splitIndent(document);

  // The code page's index: scroll to the part or method without changing the page in the address bar.
  $$(".code-index a[data-to]").forEach((a) => a.addEventListener("click", (e) => {
    const to = document.getElementById(a.dataset.to);
    if (!to) return;
    e.preventDefault();
    to.scrollIntoView({ block: "start" });
  }));

  $$("pre.code[data-src]").forEach((pre) => {
    pre.replaceChildren(...SOURCES[pre.dataset.src].map((t, i) => row(i + 1, t)));
    pre.tabIndex = 0;
  });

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
  function stepper(box, pre, items, paintCode) {
    const board = el("ol", { class: "cs-board" }, ...items);
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.replaceChildren(el("div", { class: "split stepper cs" }, pre, el("div", { class: "pic" }, el("div", { class: "controls" }, back, next, count), board)));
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
  const boardItem = (lab, mth, note) => el("li", {}, el("span", { class: "lab", text: lab }), el("span", { class: "mth" }, mth ? el("code", { text: mth }) : ""), el("span", { class: "note", text: note }));

  /* =========================================================== code stepper: one real run */
  const lineSet = (spec) => new Set(String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); }));
  $$(".code-step[data-trace]").forEach((box) => {
    const [name, ...args] = box.dataset.trace.split(" ");
    const nums = (s) => s.split(",").filter(Boolean).map(Number);
    const t = name === "sum" ? W.trace.sum(nums(args[0]), args[1]) : name === "removeValue" ? W.trace.removeValue(nums(args[0]), Number(args[1]), Number(args[2])) : W.trace[name]();
    const src = name === "sum" ? args[1] || "sum" : name === "sumJobs" ? "sumMain" : name;
    // the 1 0 / stepper is Lecture 6's code: an excerpt, in a window that scrolls to the highlighted lines
    const shown = src === "slash" ? W.SLASH_LINES : null;
    const pre = el("pre", { class: shown ? "code excerpt long" : "code" }, ...SOURCES[src].map((s, i) => row(i + 1, shown && shown[i] == null ? "..." : s, shown ? shown[i] : i + 1)));
    if (shown) {
      $$(".ln", pre).forEach((ln, i) => ln.classList.toggle("elide", shown[i] == null));
      splitIndent(pre);
    }
    const lines = $$(".ln", pre);
    const lit = t.steps.map((s) => lineSet(s.line));
    stepper(box, pre, t.steps.map((s) => boardItem(s.lab, s.mth, s.note)), (k) => lines.forEach((ln) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(Number(ln.dataset.line)))));
  });

  /* =========================================================== reasoning stepper: claims written into the listing */
  const RULE = { pre: "precondition", ghost: "name the start", post: "postcondition", assign: "assignment, forward", assign0: "assignment, forward", wp: "assignment, backward", enter: "if: enter a branch", join: "if: after it", implies: "consequence", above: "consequence", ifwp: "if, backward", loopin: "while: start a pass", loopout: "while: after the loop" };
  $$(".hoare-step[data-hoare]").forEach((box) => {
    const H = W.HOARE[box.dataset.hoare], src = SOURCES[H.src];
    const whileLine = src.findIndex((t) => /^\s*while \(/.test(t)) + 1;
    const indent = (after) => {
      const nextLine = src[after] ?? "";
      const ind = nextLine.match(/^ */)[0];
      return /^\s*}/.test(nextLine) ? ind + "    " : ind;
    };
    const claimRows = H.steps.map((s) => {
      const text = el("span", { class: "src", text: `${indent(s.after)}{{ ${s.inv ? "Inv: " : ""}${s.claim} }}` });
      if (s.mark) text.append(el("span", { class: "mark", text: s.mark }));
      const r = el("div", { class: "ln claim" }, el("span", { class: "no" }), text);
      r.hidden = true;
      return r;
    });
    const rows = [];
    src.forEach((text, i) => {
      H.steps.map((s, k) => ({ s, k })).filter(({ s }) => s.after === i).sort((x, y) => x.s.order - y.s.order).forEach(({ k }) => rows.push(claimRows[k]));
      rows.push(row(i + 1, text));
    });
    const pre = el("pre", { class: "code hoare" }, ...rows);
    const codeRows = $$(".ln:not(.claim)", pre);
    const lineOf = (s) => (["assign", "assign0", "enter", "join"].includes(s.rule) ? s.after : ["wp", "ifwp"].includes(s.rule) ? s.after + 1 : ["loopin", "loopout"].includes(s.rule) ? whileLine : 0);
    const items = H.steps.map((s) => boardItem(s.lab || RULE[s.rule], "", s.note));
    stepper(box, pre, items, (k) => {
      claimRows.forEach((r, i) => { r.hidden = i >= k; r.classList.toggle("hl", i === k - 1); });
      const ln = k ? lineOf(H.steps[k - 1]) : 0;
      codeRows.forEach((r) => r.classList.toggle("hl", Number(r.dataset.line) === ln));
    });
  });

  /* =========================================================== claims as sets of states */
  const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  $$(".claim-sets").forEach((box) => {
    const v = box.dataset.var, xs = range(Number(box.dataset.from), Number(box.dataset.to));
    const claims = JSON.parse(box.dataset.claims);
    const head = el("tr", {}, el("th", { text: `${v} =` }), ...xs.map((x) => el("th", { text: String(x) })));
    const body = claims.map((c) => {
      const f = W.claimFn(c);
      return el("tr", {}, el("th", {}, el("code", { text: `{{ ${c} }}` })), ...xs.map((x) => {
        const yes = f({ [v]: x });
        return el("td", { class: yes ? "dot-in" : "dot-out", title: yes ? "allowed" : "ruled out", text: yes ? "●" : "·" });
      }));
    });
    box.replaceChildren(el("div", { class: "table-wrap" }, el("table", { class: "vals sets" }, el("thead", {}, head), el("tbody", {}, ...body))));
  });

  $$(".triple-run").forEach((box) => {
    const v = box.dataset.var, xs = range(Number(box.dataset.from), Number(box.dataset.to));
    const P = W.claimFn(box.dataset.p), Q = W.claimFn(box.dataset.q), code = box.dataset.code;
    const cells = xs.map((x) => {
      const S = { [v]: x };
      if (!P(S)) return { x, allowed: false };
      const T = W.exec(code, S);
      return { x, allowed: true, after: T[v], ok: Q(T) };
    });
    const head = el("tr", {}, el("th", { text: `${v} before` }), el("th", {}, el("code", { text: `{{ ${box.dataset.p} }}` })),
      el("th", {}, `${v} after `, el("code", { text: code })), el("th", {}, el("code", { text: `{{ ${box.dataset.q} }}` })));
    const rows = cells.map((c) => el("tr", { class: c.allowed ? "" : "dim" },
      el("td", { text: String(c.x) }),
      el("td", { class: c.allowed ? "in" : "", text: c.allowed ? "true" : "false" }),
      el("td", { text: c.allowed ? String(c.after) : "not run" }),
      el("td", { class: !c.allowed ? "" : c.ok ? "yes" : "no", text: !c.allowed ? "" : c.ok ? "✓" : "✗" })));
    box.replaceChildren(el("div", { class: "table-wrap" }, el("table", { class: "vals runs" }, el("thead", {}, head), el("tbody", {}, ...rows))));
  });

  /* =========================================================== the calculator terminal */
  $$(".calc").forEach((box) => {
    let typed = JSON.parse(box.dataset.start || "[]");
    let ended = false;
    const body = el("pre", { class: "term-body", "aria-live": "polite", tabindex: "0" });
    const stackBar = el("div", { class: "calc-stack" });
    const input = el("input", { type: "text", "aria-label": "Type a line for the calculator, then Enter", autocomplete: "off", spellcheck: "false", class: "no-keys" });
    const enterBtn = el("button", { type: "button", text: "Enter" });
    const resetBtn = el("button", { type: "button", text: "start over" });
    box.replaceChildren(el("div", { class: "term" },
      el("div", { class: "term-head" }, el("span", { class: "dots", "aria-hidden": "true" }, el("i"), el("i"), el("i")), el("span", { class: "term-title", text: "java Calculator" })),
      body, stackBar,
      el("div", { class: "term-input" }, el("span", { class: "pr", text: ">" }), input, enterBtn, resetBtn)));
    const start = [...typed];
    function draw() {
      const r = C.run("original", typed.join("\n") + "\n");
      body.replaceChildren();
      const line = (cls, ...kids) => body.append(el("span", { class: `tl ${cls}` }, ...kids));
      line("cmd", el("span", { class: "ps1", text: "$ " }), "java Calculator");
      const items = r.transcript;
      let waiting = false;
      items.forEach((it, k) => {
        if (it.prompt !== undefined) {
          const nx = items[k + 1];
          if (nx && nx.typed !== undefined) line("", el("span", { class: "pr", text: "> " }), el("span", { class: "typed", text: nx.typed }));
          else if (k === items.length - 1) waiting = true;
          else line("", el("span", { class: "pr", text: "> " }));
        } else if (it.out !== undefined) line("out", it.out);
      });
      ended = !waiting;
      if (ended) line("note", "q: the program has ended");
      input.disabled = enterBtn.disabled = ended;
      const nums = r.stack.slice(1, -1).split(" ").filter(Boolean);
      stackBar.replaceChildren(el("span", { text: "the stack, bottom to top (the user sees it only with p):" }),
        nums.length ? el("span", { class: "cells-row" }, ...nums.map((n) => el("span", { class: "cell-n", text: n }))) : el("span", { text: "empty" }));
      body.scrollTop = body.scrollHeight;
    }
    function enter() { if (ended) return; typed.push(input.value); input.value = ""; draw(); input.focus(); }
    enterBtn.addEventListener("click", enter);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") enter(); });
    resetBtn.addEventListener("click", () => { typed = [...start]; input.value = ""; draw(); });
    draw();
  });
};
