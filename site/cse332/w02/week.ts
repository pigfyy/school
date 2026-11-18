/* CSE 332 w02: misconception feedback (shown by core/grader.ts for a tag in data-miscon) and this week's widgets. */
import type { HeapArray, HeapMark, NumUniqueRow } from "./sim.ts";
type Series = { color: string; label: string; pts: [x: number, y: number][]; dash?: string };
/** A line chart: its axes, series, markers (vertical lines), a shaded region from x = shade.from, dots, and hover text. */
type ChartOpts = {
  xDomain: [number, number]; yDomain?: [number, number]; xLabel: string; yLabel?: string; height?: (W: number) => number;
  left?: number; right?: number; yTicks?: number; xFmt?: (v: number) => string; yFmt?: (v: number) => string;
  series: Series[]; markers?: { x: number; label: string }[]; shade?: { from: number; label: string };
  dots?: { x: number; y: number; r?: number; cls?: string }[]; noEndDots?: boolean;
  snap?: (v: number) => number; hover?: (v: number) => string[];
};
/** How drawTree and drawCells mark a heap: positions are 1-based. */
type HeapPicture = { mark?: HeapMark; doneFrom?: number; idx?: boolean; pick?: number; rel?: Record<number, string>; onPick?: (p: number) => void };
type HeapKind = "insertIdea" | "extractIdea" | "insert" | "extract" | "build";
const week = (globalThis.WEEK ||= {});
week.messages = {
  "linear-count": "That's how many items a linear scan would look at. Each binary-search iteration halves the gap.",
  "halved-once": "That's after one halving. Keep halving until the gap is 1.",
  "stopped-early": "Close. The loop still runs one more time when end − start is 1.",
  "rounded-up": "Check which power of 2 is just below n. The worst case is ⌊log₂ n⌋ + 1.",
  "doubled-log": "Doubling n adds one more halving, not twice as many.",
  "strict-vs-equal": "Check that exact value of n directly. Is the inequality true there, and for every n after it?",
  "bigger-in-smaller": "Which grows faster, n or log n? O asks whether the left side is eventually at most a constant times the right.",
  "c3-works": "Plug c = 3 in: the 3n terms cancel. What's left, and is it ever true?",
  "small-n-branch": "That nested loop only runs while n < 150. Θ is about large n: which branch runs then?",
  "inner-i-squared": "Look at the inner loop's bound: it runs i² times, not i times.",
  "x-can-be-zero": "The loop runs min(lst.get(0), n) times. Can lst.get(0) make that 0?",
  "omega-best": "Ω is a lower bound on whatever function you analyze. The case (best, worst…) is a separate choice.",
  "not-tight": "That's a valid upper bound, but not the tightest bucket. Drop constants and lower-order terms of the actual function.",
  "too-small": "That bucket grows too slowly. Find the dominant term.",
  "simplify-terms": "Correct bucket. Write it simplified, though: drop the non-dominant terms.",
  "simplify-constant": "Correct bucket. Write it simplified, though: drop the constant factor.",
  "simplify-base": "Correct bucket. Write it simplified, though: log bases don't matter, so just write log n.",
  "oldest-not-smallest": "That's the order a plain queue gives. A priority queue returns the smallest priority currently in it.",
  "smallest-ever": "That item was already extracted. Look at what is still in the queue at that moment.",
  "start-spot": "That's where it starts. Keep comparing with the parent until the parent is smaller or equal.",
  "one-swap-short": "Check the next parent up too. Does the comparison still say “smaller”?",
  "larger-child": "That's what happens if it swaps with the larger child. Percolate down always picks the smaller child.",
  "moved-item": "That's the item that moved to the root. It doesn't stay there if a child is smaller.",
  "zero-based": "That's the 0-based formula. The lecture's array starts at index 1: children 2i and 2i+1, parent i/2.",
  "no-floor": "Index arithmetic is integer division: drop the remainder.",
  "leaf-by-index": "A node is a leaf when it has no left child, which is when 2i > n. Check 2i against n.",
  "height-not-count": "That's a count of levels or nodes. Height counts edges on the longest path from the root down.",
  "full-tree-off-by-one": "A tree of height h holds up to 2^(h+1) − 1 nodes. Which h is the first one big enough?",
  "same-direction": "Changing a key moves the item the way that fixes its order: smaller values move toward the root of a min-heap.",
  "counted-outer": "Count only the iterations of the inner loop (lines 10–14).",
  "all-distinct-count": "Not every i starts the inner loop: some are already visited.",
  "sum-off": "Count the inner loop for each i separately: it starts at j = i and runs to the end.",
  "min-vs-max": "That's the most nodes a tree of height 5 can hold. The fewest is one more than a full tree of height 4.",
  "forgot-first-loop": "Don't forget the first loop (lines 3–5): it runs n times on every input.",
  "parts-forgot-term": "Every term adds its own multiple of g. Did you add the one from 2n too?",
  "parts-n0-max": "Every step has to hold at the same time. Which step needs the biggest n?",
  "chain-both": "Both comparisons have to hold at the same n. At n = 2, 3 or 4, the second one isn't true yet.",
  "times-g": "c multiplies n/10. What times n/10 gives exactly 7n?",
  "build-first-leaf": "That index is a leaf: percolateDown does nothing there. The first index that can move is the last one with a child.",
  "child-not-parent": "That's a child's index (2i). The parent goes the other way.",
  "child-past-n": "A child exists only if its index is at most n. Work out the index and compare it with n.",
  "left-not-right": "That's the left child's index. Which formula gives the right child?",
  "not-own-child": "Compare each node with its own children only. A smaller value in another branch doesn't break the order.",
  "shape-gap": "Read the bottom level from the left. Is there an empty spot before the last node?",
  "leaves-sink-0": "Those are the leaves, and they can't sink at all. Look one level up.",
  "n-times-height": "That's every node sinking the full height. Most nodes are near the bottom: count level by level.",
};

week.widgets = function ({ $, $$, el, store, G, renderMath, toast, REDRAW, currentId, reduceMotion, specFor, ITEMS, refreshCounts }) {
const Sim = window.Cse332W2Sim;
function svgEl(tag: string, attrs: Record<string, string | number> = {}, text?: string) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text != null) e.textContent = text;
  return e;
}

const fmtInt = (x: number | bigint | string) => (typeof x === "bigint" ? x.toLocaleString("en-US") : Number(x).toLocaleString("en-US"));

/* =========================================================== shared line chart (SVG, responsive, hover)
   One y axis only. Series are identified by legend + direct end labels (never color alone). */
const COLORS = (() => {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return { f: v("--s1", "#2a78d6"), g: v("--s2", "#eb6834"), h: v("--s3", "#1baf7a") };
})();

function lineChart(svg: SVGSVGElement, opts: ChartOpts) {
  const box = svg.parentElement!;
  const width = svg.getBoundingClientRect().width;
  if (!width) return;
  const W = Math.round(Math.max(300, Math.min(760, width)));
  const H = opts.height ? opts.height(W) : (W < 520 ? 230 : 280);
  const L = opts.left || 56, R = opts.right || 64, T = 16, B = 38;
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const [x0, x1] = opts.xDomain;
  const allY = opts.series.flatMap((s) => s.pts.map((p) => p[1])).filter(Number.isFinite);
  let [y0, y1] = opts.yDomain || [Math.min(0, ...allY), Math.max(...allY)];
  if (y1 <= y0) y1 = y0 + 1;
  const nice = (v: number) => { const p = 10 ** Math.floor(Math.log10(Math.abs(v) || 1)); return Math.ceil(v / p) * p; };
  if (!opts.yDomain) y1 = nice(y1);
  const x = (v: number) => L + ((v - x0) / (x1 - x0)) * (W - L - R);
  const y = (v: number) => T + (1 - (v - y0) / (y1 - y0)) * (H - T - B);
  if (opts.shade && opts.shade.from <= x1) {
    const a = Math.max(x0, opts.shade.from);
    svg.append(svgEl("rect", { x: x(a), y: T, width: Math.max(0, x(x1) - x(a)), height: H - T - B, class: "shade" }));
    svg.append(svgEl("text", { x: Math.min(x(a) + 6, W - R - 120), y: T + 14, class: "shade-label" }, opts.shade.label));
  }
  const yt = opts.yTicks || 4;
  for (let k = 0; k <= yt; k++) {
    const v = y0 + ((y1 - y0) / yt) * k;
    svg.append(svgEl("line", { x1: L, y1: y(v), x2: W - R, y2: y(v), class: "grid" }));
    svg.append(svgEl("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, opts.yFmt ? opts.yFmt(v) : fmtNum(v)));
  }
  const xt = W < 520 ? 3 : 5;
  for (let k = 0; k <= xt; k++) {
    const v = x0 + ((x1 - x0) / xt) * k;
    svg.append(svgEl("text", { x: x(v), y: H - 16, "text-anchor": k === 0 ? "start" : k === xt ? "end" : "middle" }, opts.xFmt ? opts.xFmt(v) : fmtNum(v)));
  }
  svg.append(svgEl("text", { x: W - R, y: H - 2, "text-anchor": "end", class: "axis-title" }, opts.xLabel));
  if (opts.yLabel) svg.append(svgEl("text", { x: L + 6, y: T + 12, class: "axis-title" }, opts.yLabel));
  svg.append(svgEl("line", { x1: L, y1: H - B, x2: W - R, y2: H - B, class: "axis" }));
  for (const m of opts.markers || []) {
    if (m.x < x0 || m.x > x1) continue;
    svg.append(svgEl("line", { x1: x(m.x), y1: T, x2: x(m.x), y2: H - B, class: "marker" }));
    svg.append(svgEl("text", { x: x(m.x) + (x(m.x) > W - R - 90 ? -6 : 6), y: H - B - 8, class: "marker-label", "text-anchor": x(m.x) > W - R - 90 ? "end" : "start" }, m.label));
  }
  // lines that leave the plot are clipped at its edge (never flattened), and labelled where they leave
  const clipId = `clip-${svg.id || svg.closest(".panel, .race-card")?.id || "c"}-${((lineChart as { n?: number }).n = ((lineChart as { n?: number }).n || 0) + 1)}`;
  const defs = svgEl("defs");
  const cp = svgEl("clipPath", { id: clipId });
  cp.append(svgEl("rect", { x: L - 3, y: T - 3, width: W - L - R + 6, height: H - T - B + 6 }));
  defs.append(cp); svg.append(defs);
  const labelYs: number[] = [];
  for (const s of opts.series) {
    const pts = s.pts.filter((p) => Number.isFinite(p[1]));
    svg.append(svgEl("path", { d: pts.map((p, i) => `${i ? "L" : "M"}${x(p[0]).toFixed(1)},${y(p[1]).toFixed(1)}`).join(""), class: "series", stroke: s.color, "stroke-dasharray": s.dash || "", "clip-path": `url(#${clipId})` }));
    let k = pts.length - 1;
    while (k > 0 && y(pts[k][1]) < T - 1) k--;
    const last = pts[k];
    const exits = k < pts.length - 1;
    let ly = Math.max(T, y(last[1]));
    for (const o of labelYs) if (Math.abs(o - ly) < 15) ly = o + (ly >= o ? 15 : -15);
    labelYs.push(ly);
    if (!exits && !opts.noEndDots) svg.append(svgEl("circle", { cx: x(last[0]), cy: y(last[1]), r: 4, fill: s.color, class: "dot" }));
    svg.append(svgEl("text", { x: x(last[0]) + 8, y: ly + 4, class: "label" }, exits ? `${s.label} ↑` : s.label));
  }
  for (const d of opts.dots || []) if (d.x >= x0 && d.x <= x1 && d.y >= y0 && d.y <= y1) svg.append(svgEl("circle", { cx: x(d.x), cy: y(d.y), r: d.r || 5, class: `dot ${d.cls || ""}` }));
  if (!opts.hover) return;
  const hov = svgEl("line", { y1: T, y2: H - B, class: "hover-line", visibility: "hidden" });
  svg.append(hov);
  const hit = svgEl("rect", { x: L, y: T, width: W - L - R, height: H - T - B, fill: "transparent" });
  svg.append(hit);
  let tip = $(".tip", box);
  if (!tip) { tip = el("div", { class: "tip", hidden: true }); box.append(tip); }
  const move = (ev: PointerEvent) => {
    const r = svg.getBoundingClientRect();
    const px = ((ev.clientX - r.left) / r.width) * W;
    let v = x0 + ((px - L) / (W - L - R)) * (x1 - x0);
    v = Math.max(x0, Math.min(x1, opts.snap ? opts.snap(v) : v));
    hov.setAttribute("x1", x(v)); hov.setAttribute("x2", x(v)); hov.setAttribute("visibility", "visible");
    tip.hidden = false;
    tip.replaceChildren(...opts.hover!(v).map((line, i) => (i === 0 ? el("strong", { text: line }) : el("div", { text: line }))));
    tip.style.left = `${Math.min(Math.max((x(v) / W) * r.width, 70), r.width - 70)}px`;
    tip.style.top = `${(T / H) * r.height + 36}px`;
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerleave", () => { hov.setAttribute("visibility", "hidden"); tip.hidden = true; });
}

function fmtNum(v: number) {
  const a = Math.abs(v);
  if (a >= 1e6) return v.toExponential(1).replace("e+", "e");
  if (a >= 100 || Number.isInteger(v)) return Math.round(v).toLocaleString("en-US");
  return (Math.round(v * 10) / 10).toLocaleString("en-US");
}
const sciBig = (x: bigint) => { const s = x.toString(); return s.length <= 15 ? BigInt(s).toLocaleString("en-US") : `${s[0]}.${s.slice(1, 4)}×10^${s.length - 1}`; };
const sup = (s: string) => s.replace(/\^(\d+|n)\b/g, (_, d: string) => (d === "n" ? "ⁿ" : [...d].map((c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]).join("")));

/* =========================================================== home hero: n^50 vs 1.1^n, exactly */
function setupHero() {
  const R = Sim.RACES.n50;
  const slider = $<HTMLInputElement>("#hero-n")!, num = $<HTMLInputElement>("#hero-n-num")!;
  const N_MAX = 6000;
  const fromSlider = (v: number) => Math.max(1, Math.round(Math.exp((v / 1000) * Math.log(20000))));
  const toSlider = (n: number) => Math.round((Math.log(n) / Math.log(20000)) * 1000);
  let heroN = 100;
  function update(n: number) {
    n = Math.max(1, Math.min(20000, Math.trunc(n) || 1));
    const c = R.cmp(n);
    const fD = Sim.digits(Sim.bigPow(n, 50)), gInt = Sim.bigPow(11, n) / Sim.bigPow(10, n);
    $("#hero-f")!.textContent = fD > 15 ? `${fD}-digit number` : Sim.bigPow(n, 50).toLocaleString("en-US");
    const tenths = (Sim.bigPow(11, n) * 10n + Sim.bigPow(10, n) / 2n) / Sim.bigPow(10, n); // round(10 · 1.1^n)
    const gShort = `${(tenths / 10n).toLocaleString("en-US")}.${tenths % 10n}`;
    $("#hero-g")!.textContent = Sim.digits(gInt) > 15 ? `${Sim.digits(gInt)}-digit number` : n <= 1 ? "1.1" : `≈ ${gShort}`;
    $("#hero-f-sub")!.textContent = `n = ${fmtInt(n)}`;
    $("#hero-g-sub")!.textContent = `n = ${fmtInt(n)}`;
    $("#hero-vs")!.textContent = c > 0 ? ">" : c < 0 ? "<" : "=";
    $(".duel-side.s1", $("#hero")!)!.classList.toggle("lead", c > 0);
    $(".duel-side.s2", $("#hero")!)!.classList.toggle("lead", c < 0);
    $("#hero-out")!.textContent = c > 0
      ? `At n = ${fmtInt(n)}, n⁵⁰ is bigger.${n < 4402 ? " Keep going." : ""}`
      : n === 1 ? "At n = 1, 1.1ⁿ is ahead (1 < 1.1), but only for this one value."
        : `At n = ${fmtInt(n)}, 1.1ⁿ is bigger. From n = 4,402 on, it stays bigger forever.`;
    if (document.activeElement !== num) num.value = String(n);
    if (document.activeElement !== slider) slider.value = String(toSlider(n));
    heroN = n;
    drawHero();
  }
  function drawHero() {
    const xs = Array.from({ length: 241 }, (_, i) => Math.max(1, Math.round((i / 240) * N_MAX)));
    lineChart($<SVGSVGElement>("#hero-svg")!, {
      xDomain: [0, N_MAX], xLabel: "n", yLabel: "number of digits",
      series: [
        { color: COLORS.f, label: "n⁵⁰", pts: xs.map((n) => [n, R.log10f(n) + 1]) },
        { color: COLORS.g, label: "1.1ⁿ", pts: xs.map((n) => [n, R.log10g(n) + 1]) },
      ],
      markers: [{ x: 4402, label: "n₀ = 4,402" }],
      shade: { from: 4402, label: "1.1ⁿ ahead forever" },
      dots: heroN <= N_MAX ? [{ x: heroN, y: Math.max(R.log10f(heroN), R.log10g(heroN)) + 1, cls: "now" }] : [],
      snap: (v) => Math.max(1, Math.round(v)),
      hover: (n) => [`n = ${fmtInt(n)}`, `n⁵⁰: ${Sim.digits(Sim.bigPow(n, 50))} digits`, `1.1ⁿ: ${Math.floor(R.log10g(n)) + 1} digits`, R.cmp(n) > 0 ? "n⁵⁰ is bigger" : "1.1ⁿ is at least as big"],
    });
  }
  slider.addEventListener("input", () => update(fromSlider(Number(slider.value))));
  num.addEventListener("input", () => { if (num.value.trim()) update(Number(num.value)); });
  $$("[data-hero-jump]").forEach((b) => b.addEventListener("click", () => update(Number(b.dataset.heroJump))));
  REDRAW.add((id) => { if (id === "home") drawHero(); });
  update(100);
}

/* =========================================================== binary search on 16 items */
const LIST16 = [4, 9, 15, 21, 26, 33, 38, 42, 47, 53, 58, 64, 70, 77, 83, 91];
function setupGap() {
  const a = LIST16;
  let trace: ReturnType<typeof Sim.binarySearchTrace> & { k?: number }, shown: number;
  const cells = $("#gap-cells")!, out = $("#gap-out")!, bars = $("#gap-bars")!;
  function reset() {
    const k = Math.trunc(Number($<HTMLInputElement>("#gap-k")!.value) || 0);
    trace = Sim.binarySearchTrace(a, k); trace.k = k; shown = 0;
    draw();
  }
  function draw() {
    const cur = trace.steps[shown - 1];
    let start = 0, end = a.length;
    if (shown) { start = cur.start; end = cur.end; }
    cells.replaceChildren(...a.map((v, i) => {
      const inRange = i >= start && i < end;
      const c = el("div", { class: `cell${inRange ? "" : " out"}${shown && i === cur.mid ? " mid" : ""}` });
      c.append(el("span", { class: "ptr", text: shown && i === cur.mid ? "mid" : "" }), el("b", { text: String(v) }), el("span", { class: "idx", text: String(i) }));
      return c;
    }));
    bars.replaceChildren(...trace.steps.slice(0, shown).map((s, i) => el("div", { class: "gap-bar" },
      el("span", { class: "gap-it", text: `#${i + 1}` }),
      el("span", { class: "gap-fill", style: `width:${(s.gap / a.length) * 100}%` }),
      el("span", { class: "gap-num", text: `${s.gap} left` }))));
    const k = trace.k!, lin = Sim.linearSearch(a, k).comparisons, path = trace.gaps.join(" → ");
    if (shown === 0) out.textContent = `${a.length} items could hold ${k}. Press Step.`;
    else if (shown < trace.steps.length) out.textContent = `Loop ${shown}: ${cur.gap} left. The middle is ${cur.value}. ${k} is ${cur.outcome === "right" ? "bigger, so drop the left half" : "smaller, so drop the right half"}.`;
    else out.textContent = trace.found
      ? `Found ${k} on loop ${trace.iterations}. Items left: ${path}. Checking every item would take ${lin}.`
      : `${k} isn't there. Stopped after ${trace.iterations} loops. Items left: ${path}. Checking every item would take ${lin}.`;
  }
  const step = () => { if (shown < trace.steps.length) { shown++; draw(); } };
  $("#gap-step")!.addEventListener("click", step);
  $("#gap-run")!.addEventListener("click", () => { while (shown < trace.steps.length) step(); });
  $("#gap-reset")!.addEventListener("click", reset);
  $("#gap-k")!.addEventListener("input", reset);
  reset();
}

/* =========================================================== 10n vs n^2 */
function setupBuckets() {
  const A = (n: number) => 10 * n, B = (n: number) => n * n, N = 30;
  const draw = () => {
    const xs = Array.from({ length: 121 }, (_, i) => (i / 120) * N);
    lineChart($<SVGSVGElement>("#ab-svg")!, {
      xDomain: [0, N], yDomain: [0, 900], xLabel: "n", yLabel: "steps",
      series: [{ color: COLORS.f, label: "10n", pts: xs.map((n) => [n, A(n)]) }, { color: COLORS.g, label: "n²", pts: xs.map((n) => [n, B(n)]) }],
      markers: [{ x: 10, label: "n = 10" }],
      shade: { from: 10, label: "10n wins" },
      snap: (v) => Math.max(1, Math.round(v)),
      hover: (n) => [`n = ${n}`, `10n = ${fmtInt(A(n))}`, `n² = ${fmtInt(B(n))}`],
    });
  };
  REDRAW.add((id) => { if (id === "compare") draw(); });
  draw();
}

/* =========================================================== priority queue, animated */
// data-script: "+5,6,3" inserts 5, 6 and 3; "-" extracts the smallest waiting.
/** One step of the priority-queue picture: an insert of xs or an extract of out, and the queue and output after it. */
type PqStep = { op: "insert" | "extract"; xs?: number[]; out?: number; say?: string; waiting?: number[]; printed?: number[] };
function pqSteps(script: string) {
  const steps: PqStep[] = script.trim().split(/\s+/).map((t) => (t === "-" ? { op: "extract" } : { op: "insert", xs: t.slice(1).split(",").map(Number) }));
  let waiting: number[] = [];
  const printed: number[] = [];
  for (const st of steps) {
    if (st.op === "insert") {
      waiting = [...waiting, ...st.xs!];
      st.say = st.xs!.length > 1 ? `${st.xs!.slice(0, -1).join(", ")} and ${st.xs!.at(-1)} arrive, in that order.` : printed.length ? `${st.xs![0]} arrives last.` : `${st.xs![0]} arrives.`;
    } else {
      const min = Math.min(...waiting), oldest = waiting[0], alone = waiting.length === 1;
      st.out = min;
      waiting = waiting.filter((x, i) => i !== waiting.indexOf(min));
      printed.push(min);
      st.say = alone ? `${min} is the only one left, so it comes out.` : `The smallest waiting is ${min}, so ${min} comes out${min !== oldest ? `, even though ${oldest} has waited longest` : ""}.`;
    }
    st.waiting = waiting;
    st.printed = [...printed];
  }
  return steps;
}
function setupPQVis(box: HTMLElement) {
  const steps = pqSteps(box.dataset.script!);
  const script = el("ol", { class: "pq-script" }, ...steps.map((st) => el("li", { text: st.op === "insert" ? `insert ${st.xs!.join(", ")}` : "extract" })));
  const waitRow = el("div", { class: "pq-row" }), outRow = el("div", { class: "pq-row" });
  const say = el("p", { class: "pq-say", role: "status" });
  const next = el("button", { class: "btn primary", type: "button", text: "Next step" });
  const back = el("button", { class: "btn", type: "button", text: "Back" });
  const again = el("button", { class: "btn", type: "button", text: "Start over" });
  box.append(el("div", { class: "pq-grid" }, script, el("div", { class: "pq-lanes" },
    el("div", { class: "pq-lane" }, el("span", { class: "pq-label", text: "Waiting, in arrival order" }), waitRow),
    el("div", { class: "pq-lane" }, el("span", { class: "pq-label", text: "Printed" }), outRow))),
  say, el("div", { class: "controls" }, next, back, again));
  const chip = (x: number, cls = "") => el("span", { class: `pq-chip ${cls}`.trim(), text: String(x) });
  let k = 0, busy = false;
  function paint(fresh = 0) {
    const st = steps[k - 1];
    waitRow.replaceChildren(...(st ? st.waiting! : []).map((x, i, all) => chip(x, i >= all.length - fresh ? "arrive" : "")));
    outRow.replaceChildren(...(st ? st.printed! : []).map((x) => chip(x)));
    [...script.children].forEach((li, i) => { li.classList.toggle("now", i === k - 1); li.classList.toggle("done", i < k - 1); });
    say.textContent = !st ? "Start empty. Press Next step." : k === steps.length ? `${st.say} Done: it printed ${st.printed!.join(", ")}.` : st.say!;
    next.disabled = k === steps.length; back.disabled = k === 0;
  }
  next.addEventListener("click", () => {
    if (busy || k === steps.length) return;
    const st = steps[k];
    if (st.op === "insert" || reduceMotion()) { k++; paint(st.op === "insert" ? st.xs!.length : 0); return; }
    const prev = k ? steps[k - 1].waiting! : [];
    const leaving = waitRow.children[prev.indexOf(st.out!)];
    busy = true;
    leaving.classList.add("leaving");
    [...script.children].forEach((li, i) => { li.classList.toggle("now", i === k); li.classList.toggle("done", i < k); });
    say.textContent = prev.length === 1 ? `${st.out} is the only one left…` : `The smallest waiting is ${st.out}…`;
    setTimeout(() => {
      k++; paint();
      (outRow.lastChild as Element).classList.add("arrive");
      busy = false;
    }, 650);
  });
  back.addEventListener("click", () => { if (!busy && k > 0) { k--; paint(); } });
  again.addEventListener("click", () => { if (!busy) { k = 0; paint(); } });
  paint();
}

/* =========================================================== 2n + 10 between a 2n floor and a 3n ceiling */
function setupSandwich() {
  const f = (n: number) => 2 * n + 10, N = 30;
  const draw = () => {
    const xs = Array.from({ length: 121 }, (_, i) => (i / 120) * N);
    lineChart($<SVGSVGElement>("#sandwich-svg")!, {
      xDomain: [0, N], yDomain: [0, 95], xLabel: "n", yLabel: "steps",
      series: [{ color: COLORS.g, label: "3n", pts: xs.map((n) => [n, 3 * n]) }, { color: COLORS.f, label: "f", pts: xs.map((n) => [n, f(n)]) }, { color: COLORS.h, label: "2n", pts: xs.map((n) => [n, 2 * n]) }],
      markers: [{ x: 10, label: "n₀ = 10" }],
      shade: { from: 10, label: "f squeezed" },
      snap: (v) => Math.max(0, Math.round(v)),
      hover: (n) => [`n = ${n}`, `3n = ${3 * n}`, `f = ${f(n)}`, `2n = ${2 * n}`],
    });
  };
  REDRAW.add((id) => { if (id === "notation") draw(); });
  draw();
}

/* =========================================================== the c / n0 explorer: move c and n0, see where the bound holds */
const CLAIM = Object.fromEntries(Sim.CLAIMS.map((c) => [c.id, c]));
const qNum = (s: string | number) => G.qToNumber(G.evalExact(s));
const polyAt = (coeffs: (string | number)[], n: number) => coeffs.reduce((s: number, a, k) => s + qNum(a) * n ** k, 0);
function setupBound(panel: HTMLElement) {
  const ids = panel.dataset.claims!.split(",");
  const chips = el("div", { class: "controls", role: "group", "aria-label": "Claim" });
  const cIn = el("input", { type: "range", min: "0", step: "1", "aria-label": "c" });
  const nIn = el("input", { type: "range", min: "1", step: "1", "aria-label": "n0" });
  const cOut = el("output"), nOut = el("output");
  const legend = el("div", { class: "legend" });
  const svg = svgEl("svg", { class: "chart", viewBox: "0 0 760 280", role: "img", "aria-label": "f(n), c times g(n), and which n satisfy the bound" }) as SVGSVGElement;
  const box = el("div", { class: "chart-box" }, svg);
  const out = el("p", { class: "out bx-verdict", role: "status" });
  panel.append(chips, el("div", { class: "controls bx-sliders" }, el("label", {}, "c = ", cIn, cOut), el("label", {}, "n₀ = ", nIn, nOut)), legend, box, out);
  let cur = ids[0];
  if (ids.length < 2) chips.style.display = "none";
  const btns = ids.map((id): [string, HTMLButtonElement] => {
    const cl = CLAIM[id];
    const b = el("button", { class: "chip", type: "button", "aria-pressed": "false", text: `${cl.fTex} ∈ ${cl.rel === "O" ? "O" : "Ω"}(${cl.gTex})` });
    b.addEventListener("click", () => load(id));
    chips.append(b);
    return [id, b];
  });
  function load(id: string) {
    cur = id;
    const cl = CLAIM[id];
    btns.forEach(([k, b]) => b.setAttribute("aria-pressed", String(k === id)));
    cIn.max = String(cl.cs.length - 1); cIn.value = String(cl.cs.indexOf(cl.c0));
    nIn.max = String(cl.N); nIn.value = String(cl.n00);
    draw();
  }
  function draw() {
    const cl = CLAIM[cur];
    const cRaw = cl.cs[Number(cIn.value)], n0 = Number(nIn.value);
    const c = qNum(cRaw);
    cOut.textContent = fmtNum(c); nOut.textContent = String(n0);
    const f = (n: number) => polyAt(cl.f, n), cg = (n: number) => c * polyAt(cl.g, n);
    const holdsAt = (n: number) => (cl.rel === "O" ? f(n) <= cg(n) + 1e-9 : f(n) >= cg(n) - 1e-9);
    const N = cl.N;
    const xs = Array.from({ length: 161 }, (_, i) => 1 + (i / 160) * (N - 1));
    const fs = xs.map(f), maxF = Math.max(...fs), minF = Math.min(...fs);
    const cgs = xs.map(cg), maxCG = Math.max(...cgs);
    const top = Math.max(maxF, Math.min(maxCG, 2 * Math.max(maxF, 1))) * 1.08;
    const dots: NonNullable<ChartOpts["dots"]> = [];
    let firstBad: number | null = null;
    for (let n = 1; n <= N; n++) {
      const ok = holdsAt(n);
      if (n >= n0 && !ok && firstBad === null) firstBad = n;
      dots.push({ x: n, y: f(n), r: N > 40 ? 3 : 5, cls: n < n0 ? "ign" : ok ? "ok" : "bad" });
    }
    legend.replaceChildren(
      el("span", {}, el("span", { class: "key", style: `border-color:${COLORS.f}` }), `f(n) = ${cl.fTex}`),
      el("span", {}, el("span", { class: "key", style: `border-color:${COLORS.g}` }), `c·g(n) = ${fmtNum(c)}·${cl.gTex}`),
      el("span", {}, el("span", { class: "dotkey ok" }), "holds"), el("span", {}, el("span", { class: "dotkey bad" }), "fails"), el("span", {}, el("span", { class: "dotkey ign" }), "ignored (n < n₀)"));
    lineChart(svg, {
      xDomain: [0, N], yDomain: [Math.min(0, minF) * 1.08, top], xLabel: "n", noEndDots: true,
      series: [{ color: COLORS.f, label: "f", pts: xs.map((n, i) => [n, fs[i]]) }, { color: COLORS.g, label: "c·g", pts: xs.map((n, i) => [n, cgs[i]]) }],
      shade: { from: n0, label: "n ≥ n₀: must hold" }, markers: [{ x: n0, label: `n₀ = ${n0}` }], dots,
      snap: (v) => Math.max(1, Math.round(v)),
      hover: (n) => [`n = ${n}`, `f(n) = ${fmtNum(f(n))}`, `c·g(n) = ${fmtNum(cg(n))}`, n < n0 ? "ignored: n < n₀" : holdsAt(n) ? "holds" : "fails"],
    });
    const sign = cl.rel === "O" ? "≤" : "≥";
    const r = G.checkBound({ f: cl.f, g: cl.g, rel: cl.rel }, cRaw, String(n0));
    out.className = `out bx-verdict ${r.holds ? "good" : "fail"}`;
    if (r.holds) out.textContent = `This pair proves it: f(n) ${sign} ${fmtNum(c)}·g(n) for every n ≥ ${n0}. (Checked exactly for all n, not just the ones drawn.)`;
    else if (r.tag === "c-too-small-forever" || r.tag === "c-too-big-forever") out.textContent = `No n₀ can work with c = ${fmtNum(c)}: f(n) ${sign} c·g(n) fails for every large n${firstBad ? `, starting by n = ${firstBad}` : ` (for example n = ${fmtInt(r.counterexample!.n)})`}. Change c.`;
    else out.textContent = `Not yet: it fails at n = ${firstBad ?? fmtInt(r.counterexample!.n)}${firstBad ? "" : ", past the right edge"}, which is ≥ n₀. Move n₀ past the last failure, or change c.`;
  }
  cIn.addEventListener("input", draw); nIn.addEventListener("input", draw);
  REDRAW.add((pid) => { if (panel.closest(".page")!.id === pid) draw(); });
  load(cur);
}

/* =========================================================== heaps: drawing a tree and its array */
const fmtV = (v: number | null) => String(v);
function parseList(s: string) { return s.split(",").map((x) => x.trim()).map((x) => (x === "_" || x === "" ? null : Number(x))); }
/* vals: level order (vals[0] is the root, null = no node at that position). opts.mark: { cur, cmp: [], swap: [] } in
   1-based positions; opts.doneFrom: positions >= it are finished heaps; opts.idx: show index labels; opts.onPick(i). */
function drawTree(svg: SVGElement, vals: HeapArray, opts: HeapPicture = {}) {
  svg.replaceChildren();
  const n = vals.length;
  if (!n) { svg.setAttribute("viewBox", "0 0 300 60"); svg.append(svgEl("text", { x: 150, y: 34, "text-anchor": "middle", class: "ht-empty" }, "(empty)")); return; }
  const D = Math.floor(Math.log2(n));
  const W = D >= 4 ? 640 : D === 3 ? 480 : 400, r = D >= 4 ? 13 : 18, LH = D >= 4 ? 54 : 64, top = 26;
  const H = top + D * LH + (opts.idx ? 34 : 26);
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.style.maxWidth = `${D >= 4 ? 40 : D === 3 ? 34 : 28}rem`;
  const pos = (p: number) => { const d = Math.floor(Math.log2(p)), slot = p - 2 ** d; return [((slot + 0.5) / 2 ** d) * W, top + d * LH]; };
  const m = opts.mark || {};
  const g = svgEl("g", { class: "ht" });
  for (let p = 2; p <= n; p++) if (vals[p - 1] != null && vals[Math.floor(p / 2) - 1] != null) {
    const [x1, y1] = pos(Math.floor(p / 2)), [x2, y2] = pos(p);
    g.append(svgEl("line", { x1, y1, x2, y2, class: `ht-edge${m.swap && m.swap.includes(p) && m.swap.includes(Math.floor(p / 2)) ? " swap" : ""}` }));
  }
  for (let p = 1; p <= n; p++) {
    const v = vals[p - 1];
    if (v == null) continue;
    const [x, y] = pos(p);
    const cls = ["ht-node"];
    if (m.cur === p) cls.push("cur");
    if (m.cmp && m.cmp.includes(p)) cls.push("cmp");
    if (m.swap && m.swap.includes(p) && m.cur !== p) cls.push("swap");
    if (opts.doneFrom && p >= opts.doneFrom) cls.push("done");
    if (m.leaves && p >= m.leaves[0] && p <= m.leaves[1]) cls.push("leaf");
    if (opts.pick && opts.pick === p) cls.push("cur");
    if (opts.rel && opts.rel[p]) cls.push(opts.rel[p]);
    const node = svgEl("g", { class: cls.join(" "), transform: `translate(${x},${y})` });
    node.append(svgEl("circle", { r }), svgEl("text", { y: 5, "text-anchor": "middle" }, fmtV(v)));
    if (opts.idx) node.append(svgEl("text", { y: r + 14, "text-anchor": "middle", class: "ht-idx" }, String(p)));
    if (opts.onPick) {
      node.setAttribute("tabindex", "0"); node.setAttribute("role", "button"); node.setAttribute("aria-label", `index ${p}, value ${fmtV(v)}`);
      node.addEventListener("click", () => opts.onPick!(p));
      node.addEventListener("keydown", (e) => { if ((e as KeyboardEvent).key === "Enter" || (e as KeyboardEvent).key === " ") { e.preventDefault(); opts.onPick!(p); } });
    }
    g.append(node);
  }
  svg.append(g);
}
/* keep the highlighted line visible when the listing scrolls (phones) */
// On phones a code panel is a short window; grow it to fit the highlighted block and scroll the block into view.
function fitHighlight(pre: HTMLElement) {
  const hls = pre.querySelectorAll<HTMLElement>(".hl");
  pre.style.maxHeight = "";
  if (!hls.length || getComputedStyle(pre).maxHeight === "none") return keepLineInView(pre);
  const cs = getComputedStyle(pre), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
  const base = (pre.firstElementChild as HTMLElement).offsetTop, first = hls[0], last = hls[hls.length - 1];
  const top = ((first.previousElementSibling as HTMLElement | null) || first).offsetTop - base;
  const bottom = last.offsetTop + last.offsetHeight - base;
  if (bottom - top + pad > pre.clientHeight) pre.style.maxHeight = `${bottom - top + pad}px`;
  pre.scrollTop = top;
}
function keepLineInView(pre: HTMLElement) {
  const hl = pre.querySelector<HTMLElement>(".hl");
  if (hl && pre.scrollHeight > pre.clientHeight) pre.scrollTop = Math.max(0, hl.offsetTop - pre.clientHeight / 2);
}
/* the array under the tree: index 0 unused, live items 1..size, a stale copy past size shown faded */
function drawCells(box: HTMLElement, arr: HeapArray, size: number, opts: HeapPicture & { stale?: number; ptrs?: Record<string, number | null> } = {}) {
  const m = opts.mark || {};
  const end = Math.max(size, opts.stale && opts.stale > size ? opts.stale : 0);
  const ptrs: Record<number, string[]> = {};
  for (const [name, i] of Object.entries(opts.ptrs || {})) if (Number.isInteger(i) && i! >= 1 && i! <= Math.max(end, size + 2)) (ptrs[i!] = ptrs[i!] || []).push(name);
  const cells = [el("div", { class: "cell out unused", title: "index 0 is never used" }, el("span", { class: "ptr", text: "" }), el("b", { text: "–" }), el("span", { class: "idx", text: "0" }))];
  for (let i = 1; i <= end; i++) {
    const cls = ["cell"];
    if (i > size) cls.push("out", "stale");
    if (m.cur === i) cls.push("mid");
    if (m.cmp && m.cmp.includes(i)) cls.push("cmp");
    if (m.swap && m.swap.includes(i) && m.cur !== i) cls.push("swapped");
    if (opts.doneFrom && i >= opts.doneFrom && i <= size) cls.push("done");
    cells.push(el("div", { class: cls.join(" "), title: i > size ? "old value, past size: not in the heap" : "" }, el("span", { class: "ptr", text: (ptrs[i] || []).join(" ") }), el("b", { text: arr[i] == null ? "·" : fmtV(arr[i]) }), el("span", { class: "idx", text: String(i) })));
  }
  box.replaceChildren(...cells);
}

/* static pictures for questions: <svg class="htree" data-tree="1,3,2,_,4"> */
function setupStaticPictures() {
  $$<SVGSVGElement>("svg.htree[data-tree]").forEach((svg) => drawTree(svg, parseList(svg.dataset.tree!), { idx: svg.hasAttribute("data-idx"), mark: svg.dataset.cmp ? { cmp: svg.dataset.cmp.split(",").map(Number) } : undefined }));
}

/* =========================================================== heap steppers (Lectures 4 and 5): one scenario each, named by data-scenario */
const STEP_GEN = { insertIdea: Sim.insertIdeaSteps, extractIdea: Sim.extractIdeaSteps, insert: Sim.insertCodeSteps, extract: Sim.extractCodeSteps, build: Sim.buildSteps };
function setupHeapStepper(box: HTMLElement) {
  const kind = box.dataset.kind as HeapKind;
  const sc = Sim.HEAP_SCENARIOS[kind.replace("Idea", "") as keyof typeof Sim.HEAP_SCENARIOS].find((s) => s.name === box.dataset.scenario)!;
  const lines = Sim.CODE[kind];
  const idea = kind.endsWith("Idea"); // Lecture 4 works on the tree only; the array comes in Lecture 5
  const code = el("pre", { class: "code" });
  const svg = svgEl("svg", { class: "htree live", role: "img", "aria-label": "The heap as a tree" });
  const cells = el("div", { class: "cells heap-cells" });
  const vars = el("p", { class: "step-vars" });
  const say = el("p", { class: "step-say", role: "status" });
  const back = el("button", { class: "btn", type: "button", text: "← Back" });
  const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
  const count = el("span", { class: "note" });
  // phones show a few lines around the highlight; this button opens the whole listing
  const full = !idea && lines.length > 5 ? el("button", { class: "btn code-toggle", type: "button", "aria-expanded": "false", text: "Full code" }) : null;
  box.append(el("div", { class: `split stepper${idea ? " idea" : " arr"}` }, code, full, el("div", { class: "pic" }, svg, idea ? null : cells, vars, say, el("div", { class: "controls" }, back, next, count))));
  if (full) full.addEventListener("click", () => {
    const open = full.getAttribute("aria-expanded") !== "true";
    full.setAttribute("aria-expanded", String(open));
    full.textContent = open ? "Fewer lines" : "Full code";
    code.classList.toggle("open", open);
    showLine();
  });
  REDRAW.add((pid) => { if (box.closest(".page")!.id === pid) showLine(); });
  function showLine() {
    if (idea) return keepLineInView(code);
    fitHighlight(code);
  }
  const steps = kind.startsWith("insert") ? STEP_GEN[kind as "insert" | "insertIdea"](sc.start, sc.x!) : STEP_GEN[kind as "extract" | "extractIdea" | "build"](sc.start);
  let k = 0;
  function paint() {
    const st = steps[k];
    const hl = new Set(([] as number[]).concat(st.line ?? []));
    code.replaceChildren(...lines.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
    showLine();
    drawTree(svg, st.arr.slice(1, st.size + 1), { mark: st.mark, doneFrom: st.done_from, idx: !idea });
    const v = st.vars || {};
    const ptrs: Record<string, number | null> = {};
    for (const name of ["i", "parent", "left", "right", "toSwap"]) if (v[name] !== undefined) ptrs[name] = v[name];
    if (!idea) drawCells(cells, st.arr, st.size, { mark: st.mark, stale: st.stale, doneFrom: st.done_from, ptrs: kind === "build" ? {} : ptrs });
    const shown = Object.entries(v).map(([n, x]) => `${n} = ${fmtV(x)}`);
    vars.textContent = `size = ${st.size}${shown.length ? " · " + shown.join(" · ") : ""}`;
    say.textContent = st.say;
    back.disabled = k === 0;
    next.disabled = k === steps.length - 1;
    count.textContent = k === 0 ? "Press Next step." : st.done ? "Done." : `Step ${k} of ${steps.length - 1}.`;
  }
  back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
  next.addEventListener("click", () => { if (k < steps.length - 1) { k++; paint(); } });
  paint();
}

/* =========================================================== queue vs priority queue on the same script */

/* =========================================================== complete tree: height grows only when a level fills */

/* =========================================================== Lecture 5: pick an index of the lecture's heap, see its parent and children */
function setupIndex() {
  const vals = Sim.LECTURE_HEAP, n = vals.length;
  let pick = 4;
  const choose = (p: number) => { pick = p; draw(); };
  function draw() {
    const info = Sim.indexInfo(pick, n);
    const rel: Record<number, string> = {};
    if (info.parent) rel[info.parent] = "cmp";
    if (info.left) rel[info.left] = "swap";
    if (info.right) rel[info.right] = "swap";
    drawTree($<SVGSVGElement>("#ix-svg")!, vals, { idx: true, pick, rel, onPick: choose });
    drawCells($("#ix-cells")!, [null, ...vals], n, { mark: { cur: pick, cmp: info.parent ? [info.parent] : [], swap: [info.left, info.right].filter(Boolean) as number[] } });
    $$("#ix-cells .cell").forEach((c, i) => {
      if (i === 0) return;
      c.classList.add("pickable"); c.setAttribute("role", "button"); c.setAttribute("tabindex", "0"); c.setAttribute("aria-label", `index ${i}`);
      c.onclick = () => choose(i);
      c.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(i); } };
    });
    $("#ix-out")!.replaceChildren(...Sim.indexSay(pick, vals).map((t) => el("li", { text: t })));
  }
  draw();
}

/* =========================================================== Section 2: numUnique, step by step
   Each inner-loop iteration adds a dot at row i, column j, so the dots show the running count and its shape. */
const NU_PRESETS: Record<string, string[]> = { distinct: ["a", "b", "c", "d", "e"], same: ["a", "a", "a", "a", "a"] };
function setupNumUnique() {
  const box = $("#nu")!;
  const code = $("#nu-code")!, cells = $("#nu-cells")!, dots = $("#nu-dots")!, count = $("#nu-count")!, say = $("#nu-say")!;
  const next = $<HTMLButtonElement>("#nu-next")!, back = $<HTMLButtonElement>("#nu-back")!, play = $("#nu-play")!;
  let rows: NumUniqueRow[] = [], k = 0, values: string[] = [], timer: ReturnType<typeof setInterval> | null = null;
  const stop = () => { clearInterval(timer); timer = null; play.textContent = "Play"; };
  function load(name: string) {
    stop();
    values = NU_PRESETS[name];
    $$("[data-nu]", box).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.nu === name)));
    rows = Sim.numUniqueRows(values); k = 0; paint();
  }
  function sayFor(r: NumUniqueRow) {
    const v = `"${values[r.i]}"`;
    if (r.skipped) return `i = ${r.i}: ${v} was already seen, so the inner loop is skipped. 0 steps.`;
    const copies = r.marked.filter((x) => x !== r.i);
    return `i = ${r.i}: ${v} is new, so out = ${r.out}. The inner loop scans j = ${r.i} to ${values.length - 1}: ${r.js.length} step${r.js.length === 1 ? "" : "s"}${copies.length ? `, and marks its copies at ${copies.join(", ")} as seen` : ""}.`;
  }
  function paint() {
    const n = values.length, r = rows[k - 1], last = k === rows.length;
    const hl = !r ? [] : r.skipped ? [8] : [8, 9, 10, 11, 12, 13, 14];
    code.replaceChildren(...Sim.NUMUNIQUE_CODE.map((ln, i) => el("div", { class: `ln${hl.includes(i + 1) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
    fitHighlight(code);
    const seen = r ? r.visited : values.map(() => false);
    cells.replaceChildren(...values.map((v, i) => el("div", { class: `cell${seen[i] ? " seen" : ""}${r && i === r.i ? " mid" : ""}` }, el("span", { class: "ptr", text: r && i === r.i ? "i" : "" }), el("b", { text: `"${v}"` }), el("span", { class: "idx", text: seen[i] ? `${i} ✓` : String(i) }))));
    dots.style.setProperty("--n", n);
    const grid = [el("span"), ...values.map((_, j) => el("span", { class: "cl", text: `j=${j}` }))];
    for (let i = 0; i < n; i++) {
      const row = rows[i], done = i < k, skip = done && row.skipped, now = i === k - 1;
      grid.push(el("span", { class: `rl${skip ? " skipped" : ""}`, text: skip ? `i=${i} skipped` : `i=${i}` }));
      for (let jj = 0; jj < n; jj++) {
        const on = done && !row.skipped && jj >= i;
        grid.push(el("span", { class: `d${jj < i || skip ? " x" : ""}${on ? " on" : ""}${on && now ? " pop" : ""}`, style: on && now ? `--k:${jj - i}` : null }));
      }
    }
    dots.replaceChildren(...grid);
    const inner = r ? r.inner : 0;
    count.textContent = `inner-loop steps: ${inner}`;
    if (!r) say.textContent = "Each click runs one value of i. Watch which rows run the inner loop.";
    else if (!last) say.textContent = sayFor(r);
    else {
      const ran = rows.filter((x) => !x.skipped).length;
      const sum = rows.map((x) => x.js.length).join(" + ");
      say.textContent = `${sayFor(r)} Total: ${sum} = ${inner}. ${ran === n ? "Every row ran: a triangle, about n²/2 steps, so Θ(n²)." : ran === 1 ? "Only the first row ran: n steps, so Θ(n)." : ""} (The first loop adds ${n} more, on every input.)`;
    }
    back.disabled = k === 0;
    next.disabled = last;
  }
  const step = (d: number) => { const to = k + d; if (to >= 0 && to <= rows.length) { k = to; paint(); } };
  $$("[data-nu]", box).forEach((b) => b.addEventListener("click", () => load(b.dataset.nu!)));
  next.addEventListener("click", () => { stop(); step(1); });
  back.addEventListener("click", () => { stop(); step(-1); });
  play.addEventListener("click", () => {
    if (timer) { stop(); return; }
    if (k === rows.length) k = 0;
    if (reduceMotion()) { k = rows.length; paint(); return; }
    play.textContent = "Pause";
    paint();
    timer = setInterval(() => { step(1); if (k === rows.length) stop(); }, 1100);
  });
  REDRAW.add((pid) => { if (box.closest(".page")!.id === pid) fitHighlight(code); });
  load("distinct");
}

/* ---- wire it up */
setupStaticPictures();
setupHero();
setupGap();
setupBuckets();
$$(".pqvis").forEach(setupPQVis);
setupSandwich();
$$(".bound").forEach(setupBound);
$$(".heap-step").forEach(setupHeapStepper);
setupIndex();
setupNumUnique();
};
