/* CSE 331 week 4: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing/.excerpt  the code pages and their excerpts, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-trace]     a code stepper (W4Sim.TRACES): rows copied from the lecture's code page, the lines of
                                each step highlighted, and the values after it on the right
     .hoare-step[data-hoare]    a reasoning stepper (W4Sim.HOARE): one claim per step, written into the listing
     .triple-run                a one-line triple run from every value of data-var in range: where it starts, ends,
                                and whether the claim after holds
     .gb                        Lecture 9's guestbook (guestbook-sim.ts): the form, any request, the terminal, the
                                response and the page. The page is drawn from a short list of safe tags, so nothing a
                                visitor types is ever put into this site as HTML. */
import type { GuestbookRequest } from "./guestbook-sim.ts";
import type { HoareRule, HoareStep, Stepper } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $$, el, REDRAW }) {
  const W = window.W4Sim, GB = window.GuestbookSim;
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
  // the rows a stepper shows: lines `show` of the file's listing on the lecture's code page, with a changed copy's
  // edits marked, and "..." between ranges
  function stepperRows(box: HTMLElement, T: Stepper) {
    const listing = $$(`#${codePageOf(box)} pre.code.listing[data-file="${T.file}"] .ln`);
    const byNo = new Map(listing.map((r) => [Number(r.querySelector(".no")!.textContent), r]));
    const V = T.with && W.VARIANTS[T.with].file === T.file ? W.VARIANTS[T.with] : null;
    const rows: HTMLElement[] = [];
    String(T.show).split(",").forEach((range, k) => {
      if (k) rows.push(el("div", { class: "ln elide" }, el("span", { class: "no" }), el("span", { class: "src", text: "..." })));
      const [a, b = a] = range.split("-").map(Number);
      for (let n = a; n <= b; n++) {
        const r = byNo.get(n)!.cloneNode(true) as HTMLElement;
        r.dataset.line = String(n);
        if (V && (V.blank.includes(n) || n in V.replace)) {
          if (r.textContent.trim()) { r.classList.add("removed"); rows.push(r); }
          if (n in V.replace) V.replace[n].split("\n").forEach((t) => { const x = row(n, t); x.classList.add("added"); rows.push(x); });
        } else rows.push(r);
      }
    });
    const pre = el("pre", { class: "code excerpt long", "data-file": T.file, ...(V ? { "data-changed": T.with } : {}) }, ...rows);
    splitIndent(pre);
    return pre;
  }
  const say = (text: string) => el("code", { text });
  $$(".code-step[data-trace]").forEach((box) => {
    const T = W.TRACES[box.dataset.trace!];
    const pre = stepperRows(box, T);
    const lines = $$(".ln", pre).filter((r) => !r.classList.contains("removed") && !r.classList.contains("elide"));
    const lit = T.steps.map((s) => new Set(W.lineList(s.line)));
    const items = T.steps.map((s) => {
      const lab = s.line.includes(",") || s.line.includes("-") ? `lines ${s.line.replace(/-/g, "–").replace(/,/g, ", ")}` : `line ${s.line}`;
      const mth: (Node | string)[] = [];
      const add = (...nodes: (Node | string)[]) => { if (mth.length) mth.push(el("br")); mth.push(...nodes); };
      if (s.cmp) add(say(s.cmp));
      for (const [name, value] of s.state || []) add(say(`${name} = ${value}`));
      if (s.out !== undefined) add("prints ", say(s.out));
      if (s.threw) add("throws ", say(s.threw));
      if (s.ret !== undefined) add("returns ", say(s.ret));
      if (s.af !== undefined) add(s.af ? say(`AF(this) = ${s.af.join(", ")}`) : "AF(this): none, the RI is false");
      return boardItem(lab, mth, s.note);
    });
    stepper(box, pre, items, (k) => lines.forEach((ln) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(Number(ln.dataset.line)))), T.start);
  });

  /* =========================================================== reasoning stepper: claims written into the listing */
  const SOURCES = Object.fromEntries(Object.entries(W.SRC).map(([k, v]) => [k, v.split("\n")]));
  function claimRow(src: string[], after: number, claim: string, same: boolean) {
    const nextLine = src[after] ?? "";
    const ind = nextLine.match(/^ */)![0];
    return el("div", { class: "ln claim" }, el("span", { class: "no" }), el("span", { class: "src", text: `${/^\s*}/.test(nextLine) ? ind + "    " : ind}${same ? "↔ " : ""}{{ ${claim} }}` }));
  }
  const RULE: Record<HoareRule, string> = { pre: "precondition", post: "postcondition", assign: "forward: undo the line", wp: "backward: substitute", same: "simplify, once: ↔", implies: "implies", above: "the precondition implies it" };
  $$(".hoare-step[data-hoare]").forEach((box) => {
    const H = W.HOARE[box.dataset.hoare!], src = SOURCES[H.src];
    const claimRows = H.steps.map((s) => { const r = claimRow(src, s.after, s.claim, s.rule === "same"); r.hidden = true; return r; });
    const rows: HTMLElement[] = [];
    for (let i = 0; i <= src.length; i++) {
      H.steps.map((s, k) => ({ s, k })).filter(({ s }) => s.after === i).sort((x, y) => x.s.order - y.s.order).forEach(({ k }) => rows.push(claimRows[k]));
      if (i < src.length) rows.push(row(i + 1, src[i]));
    }
    const pre = el("pre", { class: "code hoare" }, ...rows);
    const codeRows = $$(".ln:not(.claim)", pre);
    const lineOf = (s: HoareStep) => (s.rule === "assign" ? s.after : s.rule === "wp" ? s.after + 1 : 0);
    const items = H.steps.map((s) => boardItem(RULE[s.rule], [], s.note));
    stepper(box, pre, items, (k) => {
      claimRows.forEach((r, i) => { r.hidden = i >= k; r.classList.toggle("hl", i === k - 1); });
      const ln = k ? lineOf(H.steps[k - 1]) : 0;
      codeRows.forEach((r) => r.classList.toggle("hl", Number(r.dataset.line) === ln));
    });
  });

  /* =========================================================== a triple's runs */
  const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  $$(".triple-run").forEach((box) => {
    const v = box.dataset.var!, xs = range(Number(box.dataset.from), Number(box.dataset.to));
    const P = W.claimFn(box.dataset.p!), Q = W.claimFn(box.dataset.q!), code = box.dataset.code!;
    const head = el("tr", {}, el("th", { text: `${v} before` }), el("th", {}, el("code", { text: `{{ ${box.dataset.p} }}` })),
      el("th", {}, `${v} after `, el("code", { text: code })), el("th", {}, el("code", { text: `{{ ${box.dataset.q} }}` })));
    const rows = xs.map((x) => {
      const S = { [v]: x };
      if (!P(S)) return el("tr", { class: "dim" }, el("td", { text: String(x) }), el("td", { text: "false" }), el("td", { text: "not run" }), el("td"));
      const T = W.exec(code, S), ok = Boolean(Q(T));
      return el("tr", {}, el("td", { text: String(x) }), el("td", { class: "in", text: "true" }), el("td", { text: String(T[v]) }), el("td", { class: ok ? "yes" : "no", text: ok ? "✓" : "✗" }));
    });
    box.replaceChildren(el("div", { class: "table-wrap" }, el("table", { class: "vals runs" }, el("thead", {}, head), el("tbody", {}, ...rows))));
  });

  /* =========================================================== the guestbook */
  const SAFE = new Set(["B", "STRONG", "I", "EM"]);
  function safeNodes(node: Node): Node[] { // inert DOM (from DOMParser) -> nodes built here, from a short list of tags
    const out: Node[] = [];
    for (const c of node.childNodes) {
      if (c.nodeType === 3) out.push(document.createTextNode((c as Text).data));
      else if (c.nodeType === 1 && SAFE.has((c as Element).tagName)) out.push(el((c as Element).tagName.toLowerCase() as "b" | "strong" | "i" | "em", {}, ...safeNodes(c)));
      else if (c.nodeType === 1 && (c as Element).tagName === "SCRIPT") out.push(el("span", { class: "gb-warn", text: "[a <script> here would run code in every visitor's browser]" }));
      else if (c.nodeType === 1) out.push(...safeNodes(c));
    }
    return out;
  }
  $$(".gb").forEach((box) => {
    let sim: ReturnType<typeof GB.create>, log: string[], last: ReturnType<typeof sim.request>;
    const field = (label: string, value: string, cls = "") => el("input", { type: "text", value, "aria-label": label, class: `no-keys ${cls}`.trim(), spellcheck: "false", autocomplete: "off" });
    const name = field("Name", "Ada"), msg = field("Message", "hello world");
    const method = el("select", { "aria-label": "Method" }, el("option", { value: "POST", text: "POST" }), el("option", { value: "GET", text: "GET" }));
    const path = field("Path", "/", "gb-path"), body = field("Body", "", "gb-body");
    const btn = (t: string, f: () => void, cls = "btn") => { const b = el("button", { class: cls, type: "button", text: t }); b.addEventListener("click", f); return b; };
    const term = el("pre", { class: "gb-term", "aria-live": "polite" });
    const res = el("pre", { class: "gb-res" });
    const view = el("div", { class: "gb-view" });
    function send(r: GuestbookRequest) {
      last = sim.request(r);
      log.push(last.log);
      draw();
    }
    function reset() { sim = GB.create(); log = []; last = sim.request({ method: "GET", path: "/" }); log.push(last.log); draw(); }
    function draw() {
      term.replaceChildren(el("span", { class: "tl cmd", text: "$ java Guestbook" }), el("span", { class: "tl", text: "Serving at http://localhost:9331/" }), ...log.map((l) => el("span", { class: "tl out", text: l })));
      term.scrollTop = term.scrollHeight;
      if (last.closed) res.textContent = "No response: the connection closed.";
      else res.textContent = `HTTP/1.1 ${last.status} OK\nContent-type: text/html; charset=utf-8\nContent-length: ${last.bytes}`;
      const doc = new DOMParser().parseFromString(sim.page(), "text/html");
      const items = [...doc.querySelectorAll("li")];
      view.replaceChildren(el("p", { class: "gb-h1", text: "Guestbook" }),
        items.length ? el("ul", {}, ...items.map((li) => el("li", {}, ...safeNodes(li)))) : el("p", { class: "gb-blank", text: "(no messages yet)" }));
    }
    box.replaceChildren(
      el("div", { class: "gb-grid" },
        el("div", { class: "gb-col" },
          el("p", { class: "gb-head", text: "The page's form" }),
          el("div", { class: "gb-row" }, el("label", {}, "Name ", name), el("label", {}, "Message ", msg), btn("Post", () => send({ method: "POST", path: "/", body: GB.encodeForm([["name", name.value], ["message", msg.value]]) }), "btn primary")),
          el("p", { class: "gb-head", text: "Any request, as curl would send it" }),
          el("div", { class: "gb-row" }, method, path, el("label", { class: "gb-bodylabel" }, "body ", body), btn("Send", () => send({ method: method.value, path: path.value || "/", body: method.value === "POST" ? body.value : "" }))),
          el("p", { class: "gb-head", text: "What the page shows now" }), view),
        el("div", { class: "gb-col" },
          el("p", { class: "gb-head", text: "The terminal (one line per request; icon requests left out)" }), term,
          el("p", { class: "gb-head", text: "The last response's first lines" }), res,
          btn("Start over", reset))));
    reset();
  });
};
