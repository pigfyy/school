/* CSE 331 week 8: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing           the code pages, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-program]   a page's program (W8Sim.PROGRAMS) in core's debugger view (api.trace), on rows numbered
                                from the pre[data-java] its pre[data-run] names in data-with, each followed by a blank
                                row, then the run itself. A javac program stops at the line javac refuses; its values
                                panel is "What javac knows". The console starts with the terminal's command
     .walk                      a worked example's own picture, lit one step at a time (as week 7's)
     .exchange[data-session]    requests to a server and its answers (W8Sim.EXCHANGES), one at a time
     .hunt[data-run]            Section 7's bug hunts (W8Sim.HUNT): a small page's code, run again after each fix, with what
                                the browser's Network and Console tabs and the page show */
import type { HuntRun } from "./sim.ts";
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, trace }) {
  const W = window.W8Sim;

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
    const name = box.dataset.program!, P = W.PROGRAMS[name];
    const page = box.closest(".page")!;
    // Section 7's page scripts: the pre[data-script] inside, its rows numbered from 1, run as it is
    if (P.lang === "js") {
      const pre = numbered(rowsOf($("pre[data-script]", box)!).map((nodes) => ({ nodes })));
      trace(box, { pre, intro: P.start, valuesTitle: P.values, steps: P.steps.map((s) => ({ lines: W.lineList(s.line), state: s.state, note: s.note, err: s.err, flight: s.threw, frames: s.stack?.map(frame) })) });
      return;
    }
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
      pre, intro: P.start, cmd: P.cmd ?? cmds[P.run ?? 0], valuesTitle: P.javac ? "What javac knows" : P.values,
      steps: P.steps.map((s) => ({ lines: s.line ? W.lineList(s.line) : [], state: s.state, note: s.note, out: s.out, err: s.err, flight: s.threw, frames: s.stack?.map(frame) })),
    });
  });

  /* =========================================================== a worked example's own picture, one step at a time */
  // .walk holds a picture and ol.walk-steps. A step li's data-on="k1 k2" lights [data-k] parts with one of those keys,
  // and shows [data-when] parts that name one ("start" names the state before the first step).
  const words = (s?: string) => (s || "").split(/\s+/).filter(Boolean);
  function stepBar(count: number, paint: (k: number) => void) {
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button" });
    const label = el("span", { class: "walk-count" });
    let k = 0;
    const show = () => {
      back.disabled = k === 0;
      next.disabled = k === count;
      next.textContent = k === 0 ? "Start →" : k === count ? "Done" : "Next step →";
      label.textContent = k ? `Step ${k} of ${count}` : `${count} steps`;
      paint(k);
    };
    back.addEventListener("click", () => { if (k > 0) { k--; show(); } });
    next.addEventListener("click", () => { if (k < count) { k++; show(); } });
    return { bar: el("div", { class: "walk-bar" }, back, next, label), show };
  }
  $$(".walk").forEach((box) => {
    const items = $$(":scope > ol.walk-steps > li", box);
    const note = el("p", { class: "walk-note", "aria-live": "polite" });
    const { bar, show } = stepBar(items.length, (k) => {
      const on = new Set(k ? words(items[k - 1].dataset.on) : ["start"]);
      $$("[data-k]", box).forEach((p) => p.classList.toggle("on", words(p.dataset.k).some((x) => on.has(x))));
      $$("[data-when]", box).forEach((p) => { p.hidden = !words(p.dataset.when).some((x) => on.has(x)); });
      note.innerHTML = k ? items[k - 1].innerHTML : box.dataset.start || "";
    });
    box.prepend(el("div", { class: "walk-say" }, bar, note));
    show();
  });

  /* =========================================================== requests and the server's answers */
  $$(".exchange[data-session]").forEach((box) => {
    const S = W.EXCHANGES[box.dataset.session!];
    const req = el("pre", { class: "ex-req", "aria-live": "polite" });
    const res = el("pre", { class: "ex-res", "aria-live": "polite" });
    const note = el("p", { class: "walk-note", "aria-live": "polite" });
    const log = el("ol", { class: "ex-log" });
    const { bar, show } = stepBar(S.steps.length, (k) => {
      const s = S.steps[k - 1];
      req.replaceChildren(...(s ? [el("span", { class: "ex-line kw", text: `${s.method} ${s.path} HTTP/1.1` }), ...(s.login ? [el("span", { class: "ex-line", text: `Tailscale-User-Login: ${s.login}` })] : []), ...(s.body ? [el("span", { class: "ex-line" }), el("span", { class: "ex-line", text: s.body })] : [])] : [el("span", { class: "ex-empty", text: "no request yet" })]));
      res.replaceChildren(...(s ? [el("span", { class: `ex-line kw st${s.status[0]}`, text: `HTTP/1.1 ${s.status}` }), el("span", { class: "ex-line" }), el("span", { class: "ex-line", text: s.reply })] : [el("span", { class: "ex-empty", text: "no answer yet" })]));
      note.textContent = s ? s.note : S.start;
      log.replaceChildren(...S.steps.slice(0, k).map((t, i) => el("li", { class: i === k - 1 ? "now" : "" }, el("code", { text: `${t.method} ${t.path}` }), el("span", { class: `ex-st st${t.status[0]}`, text: t.status.split(" ")[0] }), el("span", { class: "ex-who", text: t.login ? t.login.split("@")[0] : "no login" }))));
    });
    box.append(el("div", { class: "walk-say" }, bar, note),
      el("div", { class: "ex-grid" },
        el("div", {}, el("p", { class: "pic-head", text: "The request" }), req),
        el("div", {}, el("p", { class: "pic-head", text: "The server's answer" }), res)),
      el("p", { class: "pic-head", text: "So far" }), log);
    show();
  });

  /* =========================================================== Section 7: a small page, run again after each fix */
  // A highlighted pre.code's rows, each a copy of its nodes; and rows put back together as a listing numbered from 1.
  function rowsOf(p: HTMLElement) { return $$(":scope > .line", p).map((l) => [...l.cloneNode(true).childNodes]); }
  function numbered(rows: { nodes: Node[]; cls?: string }[]) {
    const pre = el("pre", { class: "code excerpt" }, ...rows.map((r, i) => el("div", { class: r.cls ? `ln ${r.cls}` : "ln", "data-line": String(i + 1) },
      el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src" }, ...(r.nodes.length ? r.nodes : [" "])))));
    splitIndent(pre);
    return pre;
  }
  // .hunt[data-run] holds the code its steps change, pre[data-src], and a pre[data-fix="name"] for each fix: data-line="n"
  // puts its rows in place of row n of data-src, data-after="n" adds them after row n. A step's fixed rows are marked.
  $$(".hunt[data-run]").forEach((box) => {
    const H = W.HUNT[box.dataset.run!];
    const src = $("pre[data-src]", box)!;
    const fixes = $$("pre[data-fix]", box);
    [src, ...fixes].forEach((p) => { p.hidden = true; });
    const code = (fixed: string[], lit: number[]) => {
      const on = fixes.filter((p) => fixed.includes(p.dataset.fix!));
      const rows: { nodes: Node[]; cls?: string }[] = [];
      rowsOf(src).forEach((nodes, i) => {
        const swap = on.find((p) => Number(p.dataset.line) === i + 1);
        rows.push(...(swap ? rowsOf(swap).map((n) => ({ nodes: n, cls: "fixed" })) : [{ nodes }]));
        on.filter((p) => Number(p.dataset.after) === i + 1).forEach((p) => rows.push(...rowsOf(p).map((n) => ({ nodes: n, cls: "fixed" }))));
      });
      lit.forEach((n) => { if (rows[n - 1]) rows[n - 1].cls = `${rows[n - 1].cls ?? ""} hl`.trim(); });
      return numbered(rows);
    };
    const listing = el("div", { class: "hunt-code" });
    const did = el("p", { class: "hunt-do" });
    const net = el("pre", { class: "hunt-net" });
    const con = el("pre", { class: "hunt-con" });
    const page = el("p", { class: "hunt-page" });
    const note = el("p", { class: "walk-note", "aria-live": "polite" });
    const seen = el("div", { class: "hunt-seen" }, did,
      el("div", { class: "hunt-grid" },
        el("div", {}, el("p", { class: "pic-head", text: "Network tab" }), net),
        el("div", {}, el("p", { class: "pic-head", text: "Console tab" }), con)),
      page);
    const showRun = (r: HuntRun, again: boolean) => {
      did.replaceChildren(el("strong", { text: "You do: " }), again ? "nothing new; another look at the same run." : r.do);
      // the row as the Network tab shows it when you click it: the request and status, then its payload and response
      net.replaceChildren(...(r.net
        ? [el("span", { class: "hunt-line" }, `${r.net.method}  ${r.net.path}  `, el("strong", { class: `st${String(r.net.status)[0]}`, text: String(r.net.status) })),
           el("span", { class: "hunt-line", text: `Payload:  ${r.net.payload}` }),
           el("span", { class: "hunt-line", text: `Response: ${r.net.response}` })]
        : [el("span", { class: "tr-empty", text: "no request: the Network tab is empty" })]));
      con.replaceChildren(...(r.console.length ? r.console.map((l) => el("span", { class: "hunt-err", text: l })) : [el("span", { class: "tr-empty", text: "nothing in the Console" })]));
      page.replaceChildren(el("strong", { text: "The page's message: " }), r.page ? el("q", { text: r.page }) : "blank");
    };
    const { bar, show } = stepBar(H.steps.length, (k) => {
      const s = H.steps[k - 1];
      listing.replaceChildren(el("p", { class: "pic-head", text: H.changes === "page" ? "The page's script" : "The server's handler" }), code(s ? s.fixed : [], s?.lines ?? []));
      const last = H.steps.slice(0, k).reverse().find((t) => t.run)?.run;
      seen.hidden = !last;
      if (last) showRun(last, !s.run);
      note.innerHTML = s ? s.note : H.start;
    });
    box.append(listing, el("div", { class: "walk-say" }, bar, note), seen);
    show();
  });
};
