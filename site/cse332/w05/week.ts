/* CSE 332 w05: misconception feedback and this week's widgets.
   - SORT: .sort-step steppers (code on one side; the array, heap tree, merge levels or buckets on the other; one
     meaningful unit per step) and .sort-pic, one step of the same pictures drawn still for problems and solutions
   - .dtree: Section 5's decision tree for three items
   - HASH: .hx-table, Section 5's hash tables after some operations (week 4's pictures) */
import type { HashMode, HashStep } from "../../core/content.ts";
import type { Decision, Order, SortStep } from "./sim.ts";
/** A decision tree laid out: each node at depth d and column i (a question sits over the middle of its subtrees). */
type Placed = { leaf: Order; d: number; i: number; q?: undefined } | { q: string; d: number; i: number; yes: Placed; no: Placed; leaf?: undefined };
type SortPic = { node: HTMLElement; draw(st: SortStep, prev?: SortStep | null): void };
const week = (globalThis.WEEK ||= {});
week.messages = {
  "worst-for-best": "That's the worst case. On this input the loop can stop early.",
  "best-for-worst": "That's the best case. Here every item has to travel all the way to the front.",
  "counted-swaps": "That counts swaps. The question asks for comparisons between two items.",
  "no-percolate": "That's the array right after the swap. Percolate the new root down before the next extract.",
  "pivot-stays": "The pivot moves: it ends where begin and end meet, or one to the left.",
  "case-flip": "Look at the value where begin and end meet. Less than the pivot: the pivot swaps with it. Otherwise: with the one to its left.",
  "msd-first": "Radix sort starts with the 1's digit, the least significant, and ends with the most significant.",
  "unstable-bucket": "A bucket keeps its items in the order they arrived. Read each bucket out front to back.",
  "sorted-already": "That's the fully sorted array. The question asks for the order after this one pass.",
  "n-not-n-minus-1": "Count the comparisons: the first item has nothing to its left, so it needs none.",
  "levels-not-merges": "That counts levels. Count the merges themselves: every block of two or more items is one merge.",
  "nlogn-quick": "That's quicksort's best case, when each pivot splits its range in half. Here the pivot is always at an extreme.",
  "selection-adaptive": "Selection sort always scans the whole unsorted part to find its smallest item, even when the array is already sorted.",
  "quick-equal": "With every key equal, nothing is less than the pivot, so every key goes to the right. That's quicksort's worst case.",
  "insertion-equal": "With every key equal, a[j] < a[j − 1] is false at once: each insertion makes one comparison and no swaps.",
  "merge-always": "Merge sort always splits in half and merges every level, whatever the input order.",
  "n-factorial": "Each leaf is one possible order of the items, and n items have n! = n · (n − 1) · … · 1 orders.",
  "tree-height": "The worst case is the longest path from the root to a leaf: count the questions on it.",
  "home-taken": "That's the key's home slot, and it is already taken. Follow the probes i = 1, 2, … to the first empty slot.",
  "linear-not-quadratic": "That's where linear probing would put it. Quadratic probing tries h + 1², h + 2², h + 3², …",
  "quad-not-double": "That's quadratic probing's answer. Double hashing steps by g(k) = 1 + k % 9 each time.",
  "linear-not-double": "That's linear probing's answer. Double hashing steps by g(k) = 1 + k % 9 each time.",
  "max-swaps": "15 is the most 6 items can ever need, when every pair is out of order. Count only the pairs out of order in this array.",
  "tomb-is-empty": "A tombstone doesn't end a search. Keep probing past it until a truly empty slot.",
  "counted-index": "Count every slot looked at, the first one and the empty one where the search stops included.",
  "new-at-front": "Here new keys go on the end of the chain, after insert has walked it.",
  "not-adaptive": "Heap sort isn't adaptive: it builds the heap and does every extract whatever the input order.",
  "counted-copies": "That counts every item copied. Count only the comparisons: once one half runs out, the rest is copied without comparing.",
  "counted-base-row": "That counts the row of single items too. Those are base cases: no merge happens there.",
  "too-few-passes": "Count the digits of the largest value: one pass per digit.",
  "avl-dup-root": "With every key equal, each insert finds the key at the root and only updates it: constant time per insert.",
};

week.widgets = function ({ $$, el, REDRAW }) {
  const Sim = window.Cse332W5Sim;
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag: string, attrs: Record<string, string | number> = {}, text?: string) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  };
  const motion = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
  // a token like "7a" shows as 7 with a small a: the letter tells equal keys apart
  const item = (tok: string) => { const m = /^(\d+)([a-z]?)$/.exec(tok); return m && m[2] ? [m[1], el("sub", { text: m[2] })] : [tok]; };

  /* SORT ============================================================ steppers and still pictures of the sorts
     <div class="panel sort-step" data-sort="insertion" data-arr="3 5 7 …" [data-from="6"] [data-k="5"]> steps through
     Sim.SORTS[sort]; <div class="sort-pic" data-sort … data-at="2" [data-say]> draws step 2 alone, with its narration. */
  const stepsOf = (box: HTMLElement): SortStep[] => {
    const { sort, arr } = box.dataset;
    if (sort === "insertion") return Sim.insertionSteps(arr!, Number(box.dataset.from || 1));
    if (sort === "bucket") return Sim.bucketSteps(arr!, Number(box.dataset.k));
    return Sim.SORTS[sort as Exclude<keyof typeof Sim.SORTS, "insertion" | "bucket">](arr!);
  };
  const ROLE_TEXT: Record<string, string> = { sorted: "in its final place", cur: "this step's item", moved: "moved", lt: "less than the pivot", ge: "at least the pivot", pivot: "pivot", range: "being sorted", cmp: "being compared", to: "will swap", "lt-new": "just joined the less-than side", "ge-new": "just joined the at-least side" };

  function drawCells(box: HTMLElement, st: SortStep, prev?: SortStep | null) {
    box.style.setProperty("--n", String(st.a.length));
    box.replaceChildren(...st.a.map((tok, i) => {
      const role = st.marks![i] || (st.size !== undefined && i >= st.size ? "sorted" : "");
      const changed = prev && prev.a[i] !== tok;
      const ptrMoved = prev && st.ptrs![i] && prev.ptrs?.[i] !== st.ptrs![i];
      return el("div", { class: `sx-cell ${role}`.trim() },
        el("span", { class: `sx-ptr${ptrMoved ? " new" : ""}`, text: st.ptrs![i] || "" }),
        el("b", { class: changed && motion() ? "arrive" : null }, ...item(tok)),
        el("span", { class: "sx-idx", text: String(i) }));
    }));
    box.setAttribute("aria-label", `Array: ${st.a.map((t, i) => `${i}: ${t}${st.marks![i] ? ` (${ROLE_TEXT[st.marks![i]] || st.marks![i]})` : ""}`).join(", ")}`);
  }

  // the heap part a[0..size-1] as a tree; nodes whose value changed this step are marked
  function drawHeap(svg: SVGElement, st: SortStep, prev?: SortStep | null) {
    const n = st.size!, levels = Math.max(1, Math.floor(Math.log2(Math.max(1, st.a.length))) + 1);
    const narrow = innerWidth < 600, gap = narrow ? 38 : 46, dy = narrow ? 50 : 56, r = narrow ? 14 : 16;
    const W = 2 ** (levels - 1) * gap, H = (levels - 1) * dy + 2 * r + 12;
    const pos = (i: number) => { const d = Math.floor(Math.log2(i + 1)), k = i + 1 - 2 ** d, span = W / 2 ** d; return { x: span * (k + 0.5), y: r + 6 + d * dy }; };
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.maxWidth = `${W}px`;
    const lines = svgEl("g"), nodes = svgEl("g");
    for (let i = 0; i < n; i++) {
      const p = pos(i);
      if (i) { const q = pos(Math.floor((i - 1) / 2)); lines.append(svgEl("line", { x1: q.x, y1: q.y, x2: p.x, y2: p.y, class: "hp-edge" })); }
      const moved = prev && prev.a[i] !== st.a[i];
      const g = svgEl("g", { class: `hp-node${moved ? " moved" : ""}`, transform: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})` });
      g.append(svgEl("circle", { r }), svgEl("text", { y: 5, "text-anchor": "middle" }, st.a[i]));
      nodes.append(g);
    }
    if (!n) svg.append(svgEl("text", { x: W / 2, y: H / 2, "text-anchor": "middle", class: "hp-empty" }, "(empty heap)"));
    svg.append(lines, nodes);
    svg.setAttribute("aria-label", n ? `The heap a[0..${n - 1}] as a tree: ${st.a.slice(0, n).join(", ")} in level order.` : "The heap is empty.");
  }

  // merge sort's recursion: one row per depth, each call a block over its columns
  function drawLevels(box: HTMLElement, st: SortStep) {
    const n = st.a.length, depth = Math.max(...st.blocks!.map((b) => b.depth));
    box.style.setProperty("--n", String(n));
    box.replaceChildren(...Array.from({ length: depth + 1 }, (_, d) => el("div", { class: "ms-row" },
      ...st.blocks!.filter((b) => b.depth === d).map((b) => el("div", { class: `ms-block ${b.state}`, style: `grid-column: ${b.lo + 1} / ${b.hi + 2}; --m: ${b.hi - b.lo + 1}` },
        ...b.items.map((tok) => el("b", {}, ...item(tok))))))));
    box.setAttribute("aria-label", st.blocks!.map((b) => `a[${b.lo}..${b.hi}] ${b.state === "split" ? "not merged yet" : b.state === "now" ? "just merged" : "sorted"}: ${b.items.join(" ")}`).join("; "));
  }

  // buckets as columns, the items of each stacked in arrival order; then the array they are read out into.
  // A walk step (st.bk) always draws all three rows, so the picture keeps its size from step to step.
  function digitTok(tok: string, place: number, width: number) {
    const s = String(Sim.val(tok)).padStart(width, "0"), at = width - String(place).length;
    return [...s].map((ch, i) => el("span", { class: i === at ? "dg" : i < width - String(Sim.val(tok)).length ? "dz" : null, text: ch }));
  }
  function drawBuckets(box: HTMLElement, st: SortStep) {
    const k = st.buckets!.length, bk = st.bk, walk = Boolean(bk);
    const show = (tok: string) => (walk && st.place && bk!.width ? digitTok(tok, st.place, bk!.width) : item(tok));
    const grid = el("div", { class: `bk-grid${k > 5 ? " many" : ""}`, style: `--k: ${k}` }, ...st.buckets!.map((b, j) => el("div", { class: `bk-col${bk?.to === j ? " to" : ""}` },
      el("span", { class: "bk-no", text: String(j) }),
      ...b.map((tok, i) => el("b", { class: `bk-item${bk?.placed && bk.placed[0] === j && bk.placed[1] === i ? " moved" : ""}` }, ...show(tok))))));
    const label = (t: string) => el("p", { class: "bk-label", text: t });
    const cells = (xs: (string | null)[], role: (i: number) => string = () => "") => el("div", { class: "sx-cells", style: `--n: ${xs.length}` }, ...xs.map((tok, i) => el("div", { class: `sx-cell ${tok == null ? "slot" : role(i)}`.trim() }, el("b", {}, ...(tok == null ? [] : show(tok))), el("span", { class: "sx-idx", text: String(i) }))));
    const placeName = st.place ? `${({ 1: "1's", 10: "10's", 100: "100's", 1000: "1000's" } as Record<number, string>)[st.place]} digit` : "";
    if (walk) {
      const n = st.from!.length, inRole = (i: number) => (bk!.inAt === i ? "cmp" : !st.place && bk!.used !== undefined && i < bk!.used ? "gone" : "");
      const out = Array.from({ length: n }, (_, i) => st.out![i] ?? null);
      box.replaceChildren(label(st.place ? "Before this pass" : "The array"), cells(st.from!, inRole), label(placeName ? `Buckets by the ${placeName}` : "Buckets"), grid,
        label("Read out in bucket order"), cells(out, (i) => (bk!.outFrom !== undefined && i >= bk!.outFrom && i <= bk!.outTo! ? "moved" : "")));
    } else {
      const input = st.from || (st.out!.length ? null : st.a);
      box.replaceChildren(...[input && label(st.place ? `Before this pass` : "The array"), input && cells(input),
        label(placeName ? `Buckets by the ${placeName}` : "Buckets"), grid,
        st.out!.length ? label("Read out in bucket order") : null, st.out!.length ? cells(st.out!) : null].filter(Boolean) as HTMLElement[]);
    }
    box.setAttribute("aria-label", `Buckets: ${st.buckets!.map((b, j) => `${j}: ${b.length ? b.join(", ") : "empty"}`).join("; ")}.${st.out!.length ? ` Read out: ${st.out!.join(" ")}.` : ""}`);
  }

  // quicksort's recursion: one row per depth, each call a block over its columns. Waiting calls are dashed; the
  // running call outlines its pivot; a partitioned call shows smaller items, the pivot and larger items.
  function drawQTree(box: HTMLElement, st: SortStep) {
    const nodes = st.qtree || [], n = st.a.length, depth = Math.max(0, ...nodes.map((x) => x.depth));
    box.style.setProperty("--n", String(n));
    box.replaceChildren(...Array.from({ length: depth + 1 }, (_, d) => el("div", { class: "ms-row" },
      ...nodes.filter((x) => x.depth === d).map((x) => el("div", { class: `qt-block ${x.state}`, style: `grid-column: ${x.lo + 1} / ${x.hi + 2}; --m: ${x.hi - x.lo + 1}` },
        ...x.items.map((tok, i) => {
          const at = x.lo + i, role = x.state === "done" ? (at === x.at ? "pv" : at < x.at! ? "lt" : "ge") : x.state === "now" && i === 0 ? "pv-next" : "";
          return el("b", { class: role || null }, ...item(tok));
        }))))));
    box.setAttribute("aria-label", nodes.map((x) => `quicksort a[${x.lo}..${x.hi}] ${x.state === "todo" ? "waiting" : x.state === "now" ? "running" : x.state === "base" ? "one item, done" : `pivot landed at ${x.at}`}: ${x.items.join(" ")}`).join("; "));
  }

  // a merge in progress: the left and right halves (taken items struck, fronts outlined on a look) and the merged row
  function drawMerge(panel: HTMLElement, st: SortStep) {
    const m = st.merge, n = st.a.length;
    const row = (lab: string, toks: (string | null)[], role: (i: number) => string) => el("div", { class: "mp-row" }, el("span", { class: "mp-lab", text: lab }),
      el("div", { class: "sx-cells", style: `--n: ${n}` }, ...toks.map((t, i) => el("div", { class: `sx-cell ${t == null ? "slot" : role(i)}`.trim() }, el("b", {}, ...(t == null ? [] : item(t)))))));
    if (!m) { panel.replaceChildren(row("left", [], () => ""), row("right", [], () => ""), row("merged", [], () => "")); return; }
    const side = (xs: string[], at: number) => (i: number) => (i < at ? "gone" : i === at && m.look ? "cmp" : "");
    const fresh = (i: number) => (!m.look && m.took !== undefined && i >= m.took && i <= m.took + (m.copied || 0) ? "moved" : "");
    panel.replaceChildren(row("left", m.L, side(m.L, m.l)), row("right", m.R, side(m.R, m.r)), row("merged", Array.from({ length: m.L.length + m.R.length }, (_, i) => m.out[i] ?? null), fresh));
  }

  // one picture of step `st` (and the step before, for marking what changed)
  function makePic(sort?: string, walk = false): SortPic {
    if (sort === "merge") {
      const box = el("div", { class: "ms-levels", role: "img" });
      if (!walk) return { node: box, draw: (st) => drawLevels(box, st) };
      const panel = el("div", { class: "ms-panel" });
      return { node: el("div", {}, box, panel), draw: (st) => { drawLevels(box, st); drawMerge(panel, st); } };
    }
    if (sort === "quick" && walk) {
      const cells = el("div", { class: "sx-cells", role: "img" }), tree = el("div", { class: "ms-levels qt", role: "img" });
      return { node: el("div", {}, cells, el("p", { class: "qt-label", text: "The calls, one row per level of recursion" }), tree), draw: (st, prev) => { drawCells(cells, st, prev); drawQTree(tree, st); } };
    }
    if (sort === "bucket" || sort === "radix") { const box = el("div", { class: "bk", role: "img" }); return { node: box, draw: (st) => drawBuckets(box, st) }; }
    const cells = el("div", { class: "sx-cells", role: "img" });
    if (sort !== "heap") return { node: cells, draw: (st, prev) => drawCells(cells, st, prev) };
    const svg = svgEl("svg", { class: "hp-tree", role: "img" }) as SVGSVGElement;
    const node = el("div", { class: "hp-pic" }, el("div", { class: "chart-box" }, svg), cells);
    return { node, draw: (st, prev) => { drawHeap(svg, st, prev); drawCells(cells, st, prev); } };
  }

  // On phones a code panel is a short window; grow it to fit the highlighted lines and scroll them into view.
  function fitHighlight(pre: HTMLElement) {
    const hls = pre.querySelectorAll<HTMLElement>(".hl");
    pre.style.maxHeight = "";
    if (!hls.length || getComputedStyle(pre).maxHeight === "none") { pre.scrollTop = 0; return; }
    const cs = getComputedStyle(pre), pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const base = (pre.firstElementChild as HTMLElement).offsetTop, first = hls[0], last = hls[hls.length - 1];
    const top = ((first.previousElementSibling as HTMLElement | null) || first).offsetTop - base;
    const bottom = last.offsetTop + last.offsetHeight - base;
    if (bottom - top + pad > pre.clientHeight) pre.style.maxHeight = `${bottom - top + pad}px`;
    pre.scrollTop = top;
  }

  function setupSortStepper(box: HTMLElement) {
    const sort = box.dataset.sort!, lines = Sim.CODE[sort as keyof typeof Sim.CODE];
    // Lecture 13's steppers go through each decision twice: look (nothing moves), then act (the move)
    const WALKS: Record<string, () => SortStep[]> = {
      partition: () => Sim.partitionWalk(box.dataset.arr!), merge: () => Sim.mergeWalk(box.dataset.arr!), quick: () => Sim.quickWalk(box.dataset.arr!),
      bucket: () => Sim.bucketWalk(box.dataset.arr!, Number(box.dataset.k)), radix: () => Sim.radixWalk(box.dataset.arr!),
    };
    const steps = WALKS[sort] ? WALKS[sort]() : stepsOf(box);
    const badge = el("p", { class: "sx-cmp", "aria-live": "polite" });
    const code = el("pre", { class: `code${lines.length > 6 ? " long" : ""}` });
    const pic = makePic(sort, Boolean(WALKS[sort]));
    const say = el("p", { class: "step-say", role: "status" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    const twoPhase = steps.some((s) => s.badge);
    box.append(el("div", { class: `sx-stepper${sort === "merge" || sort === "radix" || sort === "bucket" ? " wide" : ""}${twoPhase ? " two-phase" : ""}` }, code, el("div", { class: "pic" }, twoPhase ? badge : null, pic.node, el("div", { class: "controls" }, back, next, count), say)));
    let k = 0;
    function paint(fresh: boolean) {
      const st = steps[k], hl = new Set(st.line);
      code.replaceChildren(...lines.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
      fitHighlight(code);
      pic.draw(st, fresh && k ? steps[k - 1] : null);
      say.textContent = st.say;
      badge.className = `sx-cmp ${st.badge?.tone || ""}`.trim();
      badge.textContent = st.badge?.text || "";
      const up = steps[k + 1];
      next.textContent = up?.btn ?? (up?.phase === "act" ? "Do it →" : up?.phase === "look" ? "Next comparison →" : "Next step →");
      back.disabled = k === 0;
      next.disabled = k === steps.length - 1;
      count.textContent = k === 0 ? "Press Next step." : k === steps.length - 1 ? "Done." : `Step ${k} of ${steps.length - 1}.`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(false); } });
    next.addEventListener("click", () => { if (k < steps.length - 1) { k++; paint(true); } });
    // Hold every part at its tallest step, so pressing Next never moves anything: draw each step once, measure, then
    // fix the bucket columns, the picture and the narration at those heights. Needs the page shown, so it runs on REDRAW.
    let lockedAt = 0;
    function lockSizes() {
      if (!box.offsetWidth || lockedAt === innerWidth) return;
      lockedAt = innerWidth;
      const keep = k, cols = () => [...pic.node.querySelectorAll<HTMLElement>(".bk-col")];
      pic.node.style.minHeight = say.style.minHeight = "";
      pic.node.style.removeProperty("--bk-col-h");
      let col = 0, ph = 0, sh = 0;
      for (k = 0; k < steps.length; k++) { paint(false); cols().forEach((c) => { col = Math.max(col, c.offsetHeight); }); }
      if (col) pic.node.style.setProperty("--bk-col-h", `${col}px`);
      for (k = 0; k < steps.length; k++) { paint(false); ph = Math.max(ph, pic.node.offsetHeight); sh = Math.max(sh, say.offsetHeight); }
      pic.node.style.minHeight = `${ph}px`;
      say.style.minHeight = `${sh}px`;
      k = keep;
      paint(false);
    }
    REDRAW.add((pid) => { if (box.closest(".page")!.id === pid) { if (sort === "heap") pic.draw(steps[k], null); lockSizes(); fitHighlight(code); } });
    paint(false);
    requestAnimationFrame(lockSizes);
    // heights measured before the web fonts arrive are too small: measure again once they have
    document.fonts?.ready.then(() => { lockedAt = 0; lockSizes(); });
  }
  $$(".sort-step[data-sort]").forEach(setupSortStepper);

  $$(".sort-pic[data-sort]").forEach((box) => {
    const steps = stepsOf(box), at = box.dataset.at ? Number(box.dataset.at) : steps.length - 1, st = steps[at];
    const pic = makePic(box.dataset.sort);
    box.replaceChildren(pic.node);
    const paint = () => pic.draw(st, null);
    paint();
    if (box.dataset.sort === "heap") REDRAW.add(paint);
    if (box.hasAttribute("data-say")) box.append(el("p", { class: "sx-say", text: st.say }));
  });

  /* Section 5: the decision tree for three items, leaves placed left to right, each question over its subtrees */
  $$(".dtree").forEach((svg) => {
    const t = Sim.DECISION3, leaves: Placed[] = [];
    const place = (x: Decision, d: number): Placed => {
      if (typeof x === "string") { const n: Placed = { leaf: x, d, i: leaves.length }; leaves.push(n); return n; }
      const yes = place(x.yes, d + 1), no = place(x.no, d + 1);
      return { q: x.q, d, yes, no, i: (yes.i + no.i) / 2 };
    };
    const root = place(t, 0);
    const gap = 62, dy = 66, W = leaves.length * gap, H = 3 * dy + 40;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const at = (n: Placed) => ({ x: (n.i + 0.5) * gap, y: 22 + n.d * dy });
    const lines = svgEl("g"), nodes = svgEl("g");
    const walk = (n: Placed) => {
      const p = at(n);
      if (n.leaf) {
        const g = svgEl("g", { class: "dt-leaf", transform: `translate(${p.x},${p.y})` });
        g.append(svgEl("rect", { x: -29, y: -13, width: 58, height: 26, rx: 5 }), svgEl("text", { y: 5, "text-anchor": "middle" }, n.leaf));
        nodes.append(g);
        return;
      }
      for (const [c, word] of [[n.yes, "yes"], [n.no, "no"]] as const) {
        const q = at(c);
        lines.append(svgEl("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: "dt-edge" }));
        lines.append(svgEl("text", { x: (p.x + q.x) / 2 + (word === "yes" ? -8 : 8), y: (p.y + q.y) / 2, "text-anchor": word === "yes" ? "end" : "start", class: "dt-word" }, word));
        walk(c);
      }
      const g = svgEl("g", { class: "dt-q", transform: `translate(${p.x},${p.y})` });
      g.append(svgEl("rect", { x: -29, y: -13, width: 58, height: 26, rx: 13 }), svgEl("text", { y: 5, "text-anchor": "middle" }, `${n.q}?`));
      nodes.append(g);
    };
    walk(root);
    svg.append(lines, nodes);
    svg.setAttribute("aria-label", "Decision tree. Is a < b? If yes, is b < c? Yes: a<b<c. No: is a < c? Yes: a<c<b, no: c<a<b. If a < b is no, is a < c? Yes: b<a<c. No: is b < c? Yes: b<c<a, no: c<b<a.");
  });

  /* HASH ============================================================ Section 5's tables (week 4's pictures)
     <div class="hx-table" data-size data-mode data-ops [data-r] [data-at] [data-say]> the table after those
     operations (or after state data-at of them), with that step's probes marked and, with data-say, its narration. */
  {
    function drawTable(grid: HTMLElement, st: HashStep) {
      const badges = new Map<number, number[]>();
      for (const p of st.probes) badges.set(p.at, [...(badges.get(p.at) || []), p.i]);
      grid.style.setProperty("--cols", String(st.size));
      grid.classList.toggle("chain", st.mode === "chain");
      grid.setAttribute("aria-label", `Table of size ${st.size}: ${st.slots.map((v, j) => `${j}: ${Array.isArray(v) ? (v.length ? v.join(" then ") : "empty") : v === null ? "empty" : v === Sim.TOMB ? "tombstone" : v}`).join("; ")}`);
      grid.replaceChildren(...st.slots.map((v, j) => {
        const looked = badges.has(j);
        const col = el("div", { class: "hx-col" }, el("span", { class: "hx-idx", text: String(j) }));
        if (st.mode === "chain") {
          col.append(el("b", { class: `hx-cell head${(v as number[]).length ? "" : " empty"}${looked ? " look" : ""}`, text: (v as number[]).length ? "↓" : "/" }));
          col.append(...(v as number[]).map((k) => el("b", { class: `hx-cell node${k === st.hit && st.result !== "missing" ? " hit" : ""}`, text: String(k) })));
          return col;
        }
        const kind = v === null ? " empty" : v === Sim.TOMB ? " tomb" : "";
        col.append(el("b", { class: `hx-cell${kind}${j === st.at ? " hit" : looked ? " look" : ""}`, text: v === null ? "" : String(v) }));
        col.append(el("span", { class: "hx-badge", text: looked ? badges.get(j)!.join(",") : "" }));
        return col;
      }));
    }
    const sayLines = (say: string) => say.split(/(?<=\.) (?=i = |[A-Z])/).map((t) => el("span", { class: "hx-line", text: t }));
    $$(".hx-table[data-ops]").forEach((box) => {
      const steps = Sim.hashRun({ size: Number(box.dataset.size), mode: box.dataset.mode as HashMode, R: Number(box.dataset.r || 0), ops: box.dataset.ops || "" });
      const st = steps[box.dataset.at ? Number(box.dataset.at) : steps.length - 1];
      const grid = el("div", { class: "hx-grid", role: "img" });
      box.replaceChildren(grid);
      drawTable(grid, st);
      if (box.hasAttribute("data-say")) box.append(el("p", { class: "hx-say" }, ...sayLines(st.say)));
    });
  }
};
