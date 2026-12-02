/* CSE 331 week 9: this week's widgets. The shared engine (core/app.ts) runs the checks, problems, saving and
   navigation; this file only wires the interactive pieces:
     pre.code.listing           the code pages, static .ln rows; leading spaces go in a span.ind
     .code-index a[data-to]     a code page's index: scrolls to the element with that id
     .code-step[data-program]   a page's program (W9Sim.PROGRAMS) in core's debugger view (api.trace), on rows numbered
                                from the pre[data-java] its pre[data-run] names in data-with, each followed by a blank
                                row, then the run itself. A javac program stops at the line javac refuses; its values
                                panel is "What javac knows". The console starts with the terminal's command
     .walk                      a worked example's own picture, lit one step at a time (as week 7's)
     .exchange[data-session]    requests to a server and its answers (W9Sim.EXCHANGES), one at a time, each to the
                                version its server field names */
const week = (globalThis.WEEK ||= {});
week.widgets = function ({ $, $$, el, trace }) {
  const W = window.W9Sim;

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
      req.replaceChildren(...(s ? [...(s.server ? [el("span", { class: "ex-line ex-to", text: `to ${s.server}` })] : []), el("span", { class: "ex-line kw", text: `${s.method} ${s.path} HTTP/1.1` }), ...(s.login ? [el("span", { class: "ex-line", text: `Tailscale-User-Login: ${s.login}` })] : []), ...(s.body ? [el("span", { class: "ex-line" }), el("span", { class: "ex-line", text: s.body })] : [])] : [el("span", { class: "ex-empty", text: "no request yet" })]));
      res.replaceChildren(...(s ? [el("span", { class: `ex-line kw st${s.status[0]}`, text: `HTTP/1.1 ${s.status}` }), el("span", { class: "ex-line" }), el("span", { class: "ex-line", text: s.reply })] : [el("span", { class: "ex-empty", text: "no answer yet" })]));
      note.textContent = s ? s.note : S.start;
      log.replaceChildren(...S.steps.slice(0, k).map((t, i) => el("li", { class: i === k - 1 ? "now" : "" }, el("code", { text: `${t.method} ${t.path}` }), el("span", { class: `ex-st st${t.status[0]}`, text: t.status.split(" ")[0] }), el("span", { class: "ex-who", text: `${t.login ? t.login.split("@")[0] : "no login"}${t.server ? `, to ${t.server}` : ""}` }))));
    });
    box.append(el("div", { class: "walk-say" }, bar, note),
      el("div", { class: "ex-grid" },
        el("div", {}, el("p", { class: "pic-head", text: "The request" }), req),
        el("div", {}, el("p", { class: "pic-head", text: "The server's answer" }), res)),
      el("p", { class: "pic-head", text: "So far" }), log);
    show();
  });

};
