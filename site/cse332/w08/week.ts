/* CSE 332 w08: the pictures and steppers drawn from sim.ts (Cse332ParSim), and misconception feedback.
     <div class="lanes-step" data-arr="5 8 2 9">                     the lecture's four-thread sum, one step per press
     <div class="fj-step" data-arr=".." data-cutoff="2" data-base="le" data-spawn="one" [data-kind="lt7"]>
                                                                       a fork-join tree, one level per press, with its code
     <div class="fj-pic" (same) [data-at="3"] [data-say] [data-code]>  one step of it, still (default: the end)
     <div class="sched" data-orders="start L,start R,join L,join R|…" data-names="…|…">
                                                                       pick an order of start / run / join, see the timeline
     <div class="pp-step" data-arr=".." data-variants="sum left|sum right|min left">
                                                                       the two-pass prefix tree, one level per press
     <div class="pp-pic" data-arr=".." data-op="sum" data-dir="left" [data-at] [data-say]>
     <div class="pk-step" data-arr=".." data-test="> 9">  / .pk-pic … data-at   pack: bits, bitsum, output
     <div class="dag" data-dag="s8" [data-hl]>                         a task graph; data-hl lights the heaviest chain */
import type { StudyApi } from "../../core/app.ts";
import type { FjRun, FjOpts, Op, PackRun, ScanDir, ScanOp, ScanRun } from "./sim.ts";

const week = (globalThis.WEEK ||= {});
week.messages = {
  "start-is-run": "That counts start() as if main ran it. start() returns at once; the new thread does the work.",
  "int-div": "Java's int division drops the fraction: work out i·len/4 with whole numbers.",
  "range-hi": "hi is exclusive: the thread sums arr[lo] up to arr[hi − 1].",
  "both-threads": "That's the count when each split starts two new threads. Here the right half runs in the thread that split.",
  "one-thread": "That's the count when each split makes one new thread. Here every split starts two.",
  "leaf-count": "Count the base cases: halve until hi − lo is under the cutoff.",
  "le-vs-lt": "Check the base case's test: with ≤ a range of exactly CUTOFF items is already a base case.",
  "right-only": "That's only the right half. A task returns the sum of its whole range.",
  "fork-new": "The right half stays in the thread that split; only the forked left half gets a new thread.",
  "not-assoc": "Try it: split [8, 3, 2, 1] in half, combine each half, then combine the two results. Does it match left to right?",
  "parent-only": "That's the parent's value alone. A right child also adds its left sibling's sum.",
  "with-self": "That includes the node's own items. fromLeft (or fromRight) counts only what lies outside the range, on that side.",
  "join-waits": "The caller joins the left half before combining, so it waits for the left half to finish too.",
  "inclusive-out": "That's the sum up to the item before. output[i] includes input[i] itself.",
  "no-minus-one": "bitsum[i] counts the kept items up to and including i, so the first kept item has bitsum 1. Subtract 1.",
  "bits-not-sum": "That's a bit. bitsum is the running total of the bits.",
  "zero-kills": "Mapping evens to 0 makes the whole product 0. Map them to the value that changes nothing in a product.",
  "work-is-span": "That's the heaviest chain: the span. Work adds up every task.",
  "span-is-work": "That adds up every task: the work. Span is the heaviest chain from start to end.",
  "span-wrong-chain": "Add up each chain from the top to a bottom task, and keep the heaviest.",
  "amdahl-p": "With P processors only the parallel part is divided by P. The sequential 20% stays whole.",
  "amdahl-limit": "With unlimited processors the parallel part takes no time, so the speedup is 1/S.",
  "count-target": "Count only the items equal to the target, in that range.",
  "second-from-one-side": "The second smallest may come from the other half: compare all four values.",
};

type El = HTMLElement;
week.widgets = function (api: StudyApi) {
  const { $$, el, renderMath } = api;
  const Sim = window.Cse332ParSim;
  const nums = (s: string | undefined) => (s || "").trim().split(/[\s,]+/).filter(Boolean).map(Number);
  const show = Sim.show;

  // the shared stepper chrome: Back / Next, a count, the narration; optional code beside it
  function stepper(box: El, n: number, view: El, paint: (k: number) => { say: string; line?: number[] }, code?: string[]) {
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    const say = el("p", { class: "step-say", role: "status" });
    const pre = code ? el("pre", { class: "code ps-code" }) : null;
    box.append(el("div", { class: `ps-stepper${pre ? "" : " solo"}` },
      el("div", { class: "ps-main" }, view, el("div", { class: "controls" }, back, next, count), say),
      pre ? el("div", { class: "ps-side" }, pre) : null));
    let k = 0;
    const draw = () => {
      const r = paint(k), hl = new Set(r.line || []);
      if (pre && code) {
        pre.replaceChildren(...code.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
        const first = pre.querySelector<El>(".hl");
        if (first && getComputedStyle(pre).maxHeight !== "none") pre.scrollTop = Math.max(0, first.offsetTop - pre.offsetTop - first.offsetHeight);
      }
      say.textContent = r.say;
      back.disabled = k === 0;
      next.disabled = k === n - 1;
      count.textContent = k === 0 ? "Press Next step." : k === n - 1 ? "Done." : `Step ${k} of ${n - 1}.`;
    };
    back.addEventListener("click", () => { if (k > 0) { k--; draw(); } });
    next.addEventListener("click", () => { if (k < n - 1) { k++; draw(); } });
    draw();
    return { reset: () => { k = 0; draw(); } };
  }
  const cellsRow = (label: string, xs: (number | null | string)[], role: (i: number) => string = () => "", idx = false) =>
    el("div", { class: "ps-row" }, el("span", { class: "ps-lab", text: label }),
      el("div", { class: "ps-cells", style: `--n: ${xs.length}` }, ...xs.map((x, i) => el("div", { class: `ps-cell ${x == null ? "slot" : ""} ${role(i)}`.trim() },
        el("b", { text: x == null ? "" : typeof x === "number" ? show(x) : x }), idx ? el("span", { class: "ps-idx", text: String(i) }) : null))));

  /* ---------------------------------------------------------------- the four-thread sum */
  $$(".lanes-step").forEach((box) => {
    const arr = nums(box.dataset.arr), steps = Sim.quarters(arr);
    const view = el("div", { class: "lanes" });
    const STATE: Record<string, string> = { none: "not made yet", made: "made, not started", run: "running", done: "finished" };
    stepper(box, steps.length, view, (k) => {
      const st = steps[k];
      const quarterOf = (i: number) => st.lanes.findIndex((l) => i >= l.lo && i < l.hi);
      view.replaceChildren(
        cellsRow("arr", arr, (i) => (st.lanes[0].state === "none" ? "" : `q${quarterOf(i)}`), true),
        el("div", { class: "lane main" }, el("span", { class: "ln-who", text: "main" }), el("span", { class: `ln-state ${st.main}`, text: st.main }), el("span", { class: "ln-ans", text: `ans = ${st.ans}` })),
        ...st.lanes.map((l, i) => el("div", { class: `lane q${i} ${l.state}` }, el("span", { class: "ln-who", text: `thread ${i}` }),
          el("span", { class: "ln-range", text: l.state === "none" ? "" : `[${l.lo}, ${l.hi})` }),
          el("span", { class: `ln-state ${l.state}`, text: STATE[l.state] }),
          el("span", { class: "ln-ans", text: l.state === "none" ? "" : `ans = ${l.ans}` }))));
      return st;
    }, Sim.QUARTER_CODE);
  });

  /* ---------------------------------------------------------------- the fork-join tree */
  const fjOf = (box: El): FjRun => Sim.forkJoin(nums(box.dataset.arr), {
    cutoff: Number(box.dataset.cutoff || 2), base: (box.dataset.base || "le") as FjOpts["base"], spawn: (box.dataset.spawn || "one") as FjOpts["spawn"], kind: (box.dataset.kind || "sum") as FjOpts["kind"],
  });
  function drawFj(view: El, run: FjRun, k: number) {
    const st = run.steps[k], n = run.arr.length, hot = new Set(st.hot);
    const many = run.threads > 4;
    const tree = el("div", { class: "tt", style: `--n: ${n}`, role: "img" },
      ...run.tasks.map((t) => {
        const s = st.state[t.id];
        return el("div", { class: `tt-node ${s.s}${hot.has(t.id) ? " hot" : ""}${many ? "" : ` th${t.thread}`}`, style: `grid-column: ${t.lo + 1} / ${t.hi + 1}; grid-row: ${t.depth + 1}` },
          el("span", { class: "tt-r", text: `[${t.lo},${t.hi})` }),
          s.s === "todo" ? null : el("span", { class: "tt-t", text: `T${t.thread}` }),
          s.v == null ? null : el("b", { class: "tt-v", text: show(s.v) }));
      }));
    tree.setAttribute("aria-label", run.tasks.map((t) => `[${t.lo}, ${t.hi}) in thread T${t.thread}: ${st.state[t.id].s}${st.state[t.id].v == null ? "" : `, returned ${st.state[t.id].v}`}`).join("; "));
    view.replaceChildren(tree, cellsRow("arr", run.arr, () => "", true));
  }
  $$(".fj-step").forEach((box) => {
    const run = fjOf(box), view = el("div", { class: "fj-view" });
    stepper(box, run.steps.length, view, (k) => { drawFj(view, run, k); return run.steps[k]; }, run.code);
  });
  $$(".fj-pic").forEach((box) => {
    const run = fjOf(box), at = box.dataset.at ? Number(box.dataset.at) : run.steps.length - 1;
    if (!run.steps[at]) throw new Error(`fork-join picture has no step ${at}`);
    const view = el("div", { class: "fj-view" });
    drawFj(view, run, at);
    box.replaceChildren(view);
    if (box.hasAttribute("data-say")) box.append(el("p", { class: "ps-say", text: run.steps[at].say }));
    if (box.hasAttribute("data-count")) box.append(el("p", { class: "ps-say", text: `${run.threads} threads in all.` }));
  });

  /* ---------------------------------------------------------------- start / run / join timelines */
  const CODE_OF: Record<string, string> = { "start L": "left.start();", "start R": "right.start();", "run R": "right.run();", "join L": "left.join();", "join R": "right.join();", "fork L": "left.fork();", "compute R": "right.compute();" };
  $$(".sched").forEach((box) => {
    const orders = (box.dataset.orders || "").split("|").map((o) => o.split(",").map((x) => x.trim()) as Op[]);
    const names = (box.dataset.names || "").split("|");
    const chips = el("div", { class: "choice-btns" });
    const code = el("pre", { class: "code sched-code" }), lanes = el("div", { class: "sched-lanes", role: "img" }), say = el("p", { class: "step-say", role: "status" });
    box.append(chips, el("div", { class: "sched-grid" }, code, el("div", {}, lanes, say)));
    const pick = (i: number) => {
      [...chips.children].forEach((c, j) => c.setAttribute("aria-pressed", String(i === j)));
      const order = orders[i], r = Sim.schedule(order);
      code.replaceChildren(...order.map((op) => el("div", { class: "line", text: CODE_OF[op] })), el("div", { class: "line cm", text: "// combine the two answers" }));
      const row = (who: string, label: string) => el("div", { class: "sched-lane" }, el("span", { class: "ps-lab", text: label }),
        el("div", { class: "sched-track" }, ...[...r.bars.filter((b) => b.who === who).map((b) => el("span", { class: `sched-bar ${b.what.startsWith("left") ? "l" : "r"}`, style: `left: ${b.from * 50}%; width: ${(b.to - b.from) * 50}%`, text: b.what })),
          ...r.waits.filter((b) => b.who === who).map((b) => el("span", { class: "sched-bar wait", style: `left: ${b.from * 50}%; width: ${(b.to - b.from) * 50}%`, text: b.what }))]));
      lanes.replaceChildren(row("caller", "this thread"), row("left", "new thread"), ...(r.bars.some((b) => b.who === "right") ? [row("right", "new thread")] : []),
        el("div", { class: "sched-axis" }, el("span", { class: "ps-lab", text: "" }), el("div", { class: "sched-ticks" }, el("span", { text: "0" }), el("span", { text: "1" }), el("span", { text: "2" }))));
      lanes.setAttribute("aria-label", `${order.join(", ")}: ${r.bars.map((b) => `${b.what} runs in ${b.who === "caller" ? "this thread" : "a new thread"} from ${b.from} to ${b.to}`).join("; ")}; done at time ${r.total}.`);
      say.textContent = r.total === 1
        ? `Both halves run at the same time: done at time 1, using ${r.threads} threads.`
        : `The halves run one after the other: done at time 2, no faster than one thread, though it uses ${r.threads}.`;
    };
    orders.forEach((_, i) => { const c = el("button", { class: "chip", type: "button", text: names[i] || `order ${i + 1}` }); c.addEventListener("click", () => pick(i)); chips.append(c); });
    pick(0);
  });

  /* ---------------------------------------------------------------- the prefix tree */
  const NAMES = (op: ScanOp, dir: ScanDir) => ({ v: op, f: dir === "left" ? "fromLeft" : "fromRight" });
  function drawScan(view: El, run: ScanRun, k: number) {
    const st = run.steps[k], n = run.arr.length, hot = new Set(st.hot), filled = new Set(st.filled), from = new Set(st.fromSet);
    const nm = NAMES(run.op, run.dir);
    const tree = el("div", { class: "tt pp", style: `--n: ${n}`, role: "img" },
      ...run.nodes.map((p) => el("div", { class: `tt-node pp-node${hot.has(p.id) ? " hot" : ""}${filled.has(p.id) ? "" : " todo"}`, style: `grid-column: ${p.lo + 1} / ${p.hi + 1}; grid-row: ${p.depth + 1}` },
        el("span", { class: "tt-r", text: `[${p.lo},${p.hi})` }),
        el("b", { class: "pp-v", text: filled.has(p.id) ? show(p.val) : "·" }),
        el("b", { class: "pp-f", text: from.has(p.id) ? show(p.from) : "·" }))));
    tree.setAttribute("aria-label", run.nodes.map((p) => `[${p.lo}, ${p.hi}): ${nm.v} ${filled.has(p.id) ? show(p.val) : "not yet"}, ${nm.f} ${from.has(p.id) ? show(p.from) : "not yet"}`).join("; "));
    view.replaceChildren(
      el("p", { class: "pp-key" }, el("span", { class: "k-v", text: `${nm.v} (pass 1, up)` }), el("span", { class: "k-f", text: `${nm.f} (pass 2, down)` })),
      tree, cellsRow("input", run.arr, () => "", true), cellsRow("output", st.out, () => (st.pass === 3 ? "new" : "")));
  }
  const scanOf = (box: El, v?: string) => {
    const [op, dir] = (v || `${box.dataset.op || "sum"} ${box.dataset.dir || "left"}`).split(" ");
    return Sim.scan(nums(box.dataset.arr), op as ScanOp, dir as ScanDir);
  };
  const LABEL: Record<string, string> = { "sum left": "prefix sum", "sum right": "suffix sum", "min left": "prefix min" };
  $$(".pp-step").forEach((box) => {
    const variants = (box.dataset.variants || "sum left").split("|");
    let run = scanOf(box, variants[0]);
    const view = el("div", { class: "pp-view" });
    if (variants.length > 1) {
      const chips = el("div", { class: "choice-btns" });
      box.append(chips);
      variants.forEach((v, i) => {
        const c = el("button", { class: "chip", type: "button", text: LABEL[v] || v, "aria-pressed": String(i === 0) });
        c.addEventListener("click", () => { run = scanOf(box, v); [...chips.children].forEach((x) => x.setAttribute("aria-pressed", String(x === c))); ctl.reset(); });
        chips.append(c);
      });
    }
    const ctl = stepper(box, run.steps.length, view, (k) => { drawScan(view, run, k); return run.steps[k]; });
  });
  $$(".pp-pic").forEach((box) => {
    const run = scanOf(box), at = box.dataset.at ? Number(box.dataset.at) : run.steps.length - 1;
    if (!run.steps[at]) throw new Error(`prefix picture has no step ${at}`);
    const view = el("div", { class: "pp-view" });
    drawScan(view, run, at);
    box.replaceChildren(view);
    if (box.hasAttribute("data-say")) box.append(el("p", { class: "ps-say", text: run.steps[at].say }));
  });

  /* ---------------------------------------------------------------- pack */
  function drawPack(view: El, run: PackRun, k: number) {
    const stage = run.steps[k].stage;
    view.replaceChildren(
      cellsRow("input", run.arr, (i) => (stage >= 1 ? (run.bits[i] ? "keep" : "drop") : ""), true),
      cellsRow("bits", stage >= 1 ? run.bits : run.arr.map(() => null), (i) => (stage === 1 ? "new" : run.bits[i] ? "keep" : "")),
      cellsRow("bitsum", stage >= 2 ? run.bitsum : run.arr.map(() => null), () => (stage === 2 ? "new" : "")),
      stage >= 2 ? cellsRow("output", stage >= 3 ? run.out : run.out.map(() => null), () => (stage === 3 ? "new" : ""), true) : el("div"));
  }
  const packOf = (box: El) => Sim.pack(nums(box.dataset.arr), box.dataset.test || "> 9");
  $$(".pk-step").forEach((box) => {
    const run = packOf(box), view = el("div", { class: "pk-view" });
    stepper(box, run.steps.length, view, (k) => { drawPack(view, run, k); return run.steps[k]; });
  });
  $$(".pk-pic").forEach((box) => {
    const run = packOf(box), at = box.dataset.at ? Number(box.dataset.at) : run.steps.length - 1;
    const view = el("div", { class: "pk-view" });
    drawPack(view, run, at);
    box.replaceChildren(view);
    if (box.hasAttribute("data-say")) box.append(el("p", { class: "ps-say", text: run.steps[at].say }));
  });

  /* ---------------------------------------------------------------- task graphs */
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag: string, attrs: Record<string, string | number> = {}, text?: string) => {
    const e = document.createElementNS(NS, tag);
    for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
    if (text != null) e.textContent = text;
    return e;
  };
  $$(".dag").forEach((box) => {
    const dag = Sim.DAGS[box.dataset.dag!];
    if (!dag) throw new Error(`no task graph ${box.dataset.dag}`);
    const ws = Sim.workSpan(dag), lit = box.hasAttribute("data-hl") ? new Set(ws.path) : new Set<string>();
    const X = 70, Y = 78, W = 58, H = 40;
    const pos = new Map(dag.nodes.map((nd) => [nd.id, { x: nd.x * X + W / 2 + 4, y: nd.y * Y + H / 2 + 4 }]));
    const maxX = Math.max(...dag.nodes.map((nd) => nd.x)) * X + W + 8, maxY = Math.max(...dag.nodes.map((nd) => nd.y)) * Y + H + 8;
    const svg = svgEl("svg", { class: "dag-svg", viewBox: `0 0 ${maxX} ${maxY}`, role: "img" }) as SVGSVGElement;
    svg.style.maxWidth = `${Math.round(maxX * 1.15)}px`;
    for (const [a, b] of dag.edges) {
      const p = pos.get(a)!, q = pos.get(b)!, on = lit.has(a) && lit.has(b) && ws.path.indexOf(b) === ws.path.indexOf(a) + 1;
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      const t = Math.min((H / 2) / Math.abs(uy || 1e-9), (W / 2) / Math.abs(ux || 1e-9));
      const sx = p.x + ux * t, sy = p.y + uy * t, ex = q.x - ux * (t + 3), ey = q.y - uy * (t + 3);
      svg.append(svgEl("line", { class: `dag-e${on ? " on" : ""}`, x1: sx.toFixed(1), y1: sy.toFixed(1), x2: ex.toFixed(1), y2: ey.toFixed(1) }));
      const L = 9, Wd = 5;
      svg.append(svgEl("polygon", { class: `dag-h${on ? " on" : ""}`, points: `${(ex + ux * 3).toFixed(1)},${(ey + uy * 3).toFixed(1)} ${(ex - ux * L - uy * Wd).toFixed(1)},${(ey - uy * L + ux * Wd).toFixed(1)} ${(ex - ux * L + uy * Wd).toFixed(1)},${(ey - uy * L - ux * Wd).toFixed(1)}` }));
    }
    for (const nd of dag.nodes) {
      const p = pos.get(nd.id)!;
      const g = svgEl("g", { class: `dag-n${lit.has(nd.id) ? " on" : ""}`, transform: `translate(${p.x - W / 2},${p.y - H / 2})` });
      g.append(svgEl("rect", { width: W, height: H, rx: 7 }), svgEl("text", { x: W / 2, y: 17, "text-anchor": "middle", class: "dag-id" }, nd.id), svgEl("text", { x: W / 2, y: 33, "text-anchor": "middle", class: "dag-w" }, `work ${nd.w}`));
      svg.append(g);
    }
    svg.setAttribute("aria-label", `Task graph. ${dag.nodes.map((nd) => `${nd.id} work ${nd.w}`).join(", ")}. ${dag.edges.map(([a, b]) => `${a} before ${b}`).join(", ")}.`);
    box.replaceChildren(svg);
  });

  $$(".ps-stepper, .sched").forEach((n) => renderMath(n));
};

export {};
