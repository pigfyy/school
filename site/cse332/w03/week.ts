/* CSE 332 w03: misconception feedback and this week's widgets.
   - .rt          recursion-tree explorer (the tree method, levels summed exactly)
   - .treeview    a static drawing of one tree from data-shape, e.g. "9(3(1(0,),6),10(,16))" */
import type { Tree, TreeNode } from "../../core/content.ts";
import type { BstStep, Key, Rec, TraverseStep } from "./sim.ts";
type Spot = { x: number; y: number };
/** A BST stepper step: a traversal's (TraverseStep) or an insert's or delete's (BstStep), by the box's data-kind. */
type BstViewStep = Partial<TraverseStep> & Partial<BstStep> & Pick<BstStep, "line" | "say">;
/** One row of Section 3's tree-method picture: level i (or "base"), k calls of input size s and work w each, L on the level. */
type S3Row = { i: string; k: number; more?: boolean; s: string; w: string; L?: string };
type S3Shape = { shown: number; more: boolean };
const week = (globalThis.WEEK ||= {});
week.messages = {
  "missed-a-level": "Count the levels again: the root is level 0 and the leaves are a level too.",
  "log2-not-log8": "Each call divides by 8, not by 2. How many times can you divide 512 by 8?",
  "per-node-not-level": "That's the work in one box on level i. Multiply by the number of boxes on that level.",
  "used-n-not-size": "Each box on level i works on a smaller input. Apply f to that box's size, not to n.",
  "inorder-not-pre": "That's the in-order (sorted) listing. Pre-order processes the root first.",
  "inorder-not-post": "That's the in-order (sorted) listing. Post-order processes the root last.",
  "pre-not-post": "That's pre-order. Post-order visits both subtrees before the root.",
  "min-of-right": "The lecture's delete uses the largest key to the left (removeMax(root.left)). Both work, but use the lecture's choice here.",
  "height-counts-nodes": "Height counts edges on the longest root-to-leaf path, not nodes.",
  "nodes-not-leaves": "That's the number of nodes. How many of them can be leaves?",
  "leaves-not-nodes": "That's the number of leaves. Count the nodes on every level.",
  "not-deepest": "That node is unbalanced too, but the rule rotates at the deepest unbalanced node.",
  "single-for-double": "A single rotation doesn't fix this one: the new key went to the inner side, so it takes two rotations.",
  "fib-not-m": "That's a Fibonacci number. M(h) adds 1 for the root each time: M(h) = M(h−1) + M(h−2) + 1.",
  "off-by-one-height": "Check the definition: height counts edges, and an empty tree has height −1, a single node height 0.",
  "bst-height": "That's the plain BST's height for sorted inserts. The AVL rotations keep it short.",
};

/* L6 */
Object.assign(week.messages, {
  "used-b-for-calls": "Each call makes 3 calls (the 3 in front of T), so the count is multiplied by 3 on every level.",
  "extra-level": "The tree stops at the base case, T(1). No call has size 0.",
  "size-not-work": "That's the size of each call. Its work is f(size) = size².",
  "leaves-forgot": "Add the last level too: each base-case call does T(1) = 1.",
});

/* L7 */
Object.assign(week.messages, {
  "height-short": "Count the edges on the longest path, from the root down to the deepest leaf.",
  "post-not-pre": "That's the post-order: each root comes after its subtrees. Pre-order processes the root first.",
  "pre-not-in": "That's the pre-order: each root comes before its subtrees. In-order processes the root between its left and right subtrees.",
  "post-not-in": "That's the post-order: each root comes after its subtrees. In-order processes the root between its left and right subtrees.",
  "chain-not-bst": "Check the rule at each node: every key in its left subtree is smaller, every key in its right subtree is larger. Nothing says the tree has to be bushy.",
  "path-skips-root": "find compares with the root first, then with each node on the way down.",
  "wrong-direction": "Compare at every node on the way down: smaller goes left, larger goes right. The new key hangs off the node where that walk hits an empty child.",
  "assumed-full": "That's how tall a full tree with these keys would be. Where does each new key go when it is larger than all the keys before it?",
  "insert-checks-key": "Adding at the end is quick, but keys are unique: insert must first check whether the key is already there.",
  "shift-on-insert": "Binary search finds the spot quickly. Then what has to happen to the items after that spot?",
  "no-binary-search-list": "Binary search jumps to the middle. Can a linked list do that?",
  "missed-earlier-delete": "That's the answer for the starting tree. Delete 1 first changed 3's left subtree: redraw it.",
  "left-child-not-max": "That's the root's left child. The largest key on the left is the right-most node there: keep going right.",
  "stopped-early": "Keep going right until the node has no right child.",
});

/* L8 */
Object.assign(week.messages, {
  "balanced-node": "Work out that node's two child heights again: they differ by at most 1, so it's fine. Look for children that differ by 2.",
  "before-rotation": "That's how the tree looks before the rotation. Which node moves up into that spot?",
  "no-rotation": "That would be the answer with no rotation. Walk back up from the new leaf: some node ends up with children that differ by 2.",
  "subtree-stays": "In the last rotation, the node that moves up hands its inner subtree across to the node that moves down.",
  "forgot-root": "Add 1 for the root: M(h) = M(h−1) + M(h−2) + 1.",
  "bst-not-avl": "That's the AVL tree's limit. A plain BST has no balance rule, so it can be a chain.",
});

week.widgets = function ({ $, $$, el, renderMath, REDRAW }) {
  const Sim = window.Cse332W3Sim;
  const NS = "http://www.w3.org/2000/svg";
  function svgEl(tag: string, attrs: Record<string, string | number> = {}, text?: string) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  }
  const fmt = (x: number | bigint) => BigInt(x).toLocaleString("en-US");

  /* =========================================================== drawing a tree */
  // marks: { key: "path" | "new" | "problem" | "found" | "repl" }; opts.heights shows each node's height
  function drawTree(svg: SVGElement, t: Tree, marks: Record<number, string> = {}, opts: { heights?: boolean } = {}) {
    svg.replaceChildren();
    if (!t) {
      svg.setAttribute("viewBox", "0 0 760 70");
      svg.append(svgEl("text", { x: 380, y: 40, "text-anchor": "middle", class: "tl-empty" }, "(empty tree)"));
      return;
    }
    const keys = Sim.inOrder(t), depth = Sim.height(t);
    const narrow = innerWidth < 600;
    const W = narrow ? Math.max(300, Math.min(420, keys.length * 36 + 30)) : Math.max(360, Math.min(760, keys.length * 64 + 40)), gap = (W - 40) / Math.max(1, keys.length);
    const r = Math.min(17, Math.max(11, gap * 0.36)), dy = narrow ? 50 : 58, H = (depth + 1) * dy + 18;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const pos = new Map<number, Spot>();
    const place = (n: Tree, d: number): void => { if (!n) return; place(n.left, d + 1); pos.set(n.key, { x: 20 + gap * (pos.size + 0.5), y: 26 + d * dy }); place(n.right, d + 1); };
    place(t, 0);
    const edges = svgEl("g"), nodes = svgEl("g");
    const walk = (n: Tree): void => {
      if (!n) return;
      const p = pos.get(n.key)!;
      for (const c of [n.left, n.right]) if (c) { const q = pos.get(c.key)!; edges.append(svgEl("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: `tl-edge${marks[c.key] === "path" || marks[c.key] === "new" || marks[c.key] === "found" ? " on" : ""}` })); }
      const g = svgEl("g", { class: `tl-node ${marks[n.key] || ""}`.trim() });
      g.append(svgEl("circle", { cx: p.x, cy: p.y, r }));
      g.append(svgEl("text", { x: p.x, y: p.y + 4.5, "text-anchor": "middle" }, String(n.key)));
      if (opts.heights) g.append(svgEl("text", { x: p.x + r + 2, y: p.y - r + 4, class: "tl-h" }, `h=${n.height}`));
      nodes.append(g);
      walk(n.left); walk(n.right);
    };
    walk(t);
    svg.append(edges, nodes);
    svg.setAttribute("aria-label", `Tree: ${Sim.shape(t)}`);
  }

  /* =========================================================== static tree views */
  $$(".treeview[data-shape]").forEach((box) => {
    const t = Sim.parseShape(box.dataset.shape!);
    const svg = svgEl("svg", { class: "chart tl-svg", role: "img" });
    box.prepend(svg);
    const marks: Record<number, string> = {};
    (box.dataset.mark || "").split(",").filter(Boolean).forEach((k) => { marks[Number(k)] = box.dataset.markAs || "problem"; });
    const paint = () => drawTree(svg, t, marks, { heights: box.hasAttribute("data-heights") });
    paint();
    let wasNarrow = innerWidth < 600;
    REDRAW.add(() => { if ((innerWidth < 600) !== wasNarrow) { wasNarrow = !wasNarrow; paint(); } });
  });

  /* =========================================================== recursion-tree explorer */
  const CLOSED: Record<string, string> = {
    bsearch: "\\(\\log_2 n + 1 \\in \\Theta(\\log n)\\)", lsearch: "\\(n \\in \\Theta(n)\\)", sum: "\\(2n - 1 \\in \\Theta(n)\\)",
    nlogn: "\\(n\\log_2 n + n \\in \\Theta(n \\log n)\\)", sq: "\\(2n^2 - n \\in \\Theta(n^2)\\)", eighth: "\\(2n^{1/3} - 1 \\in \\Theta(n^{1/3})\\)",
    exp: "\\(2^n - 1 \\in \\Theta(2^n)\\)",
  };
  function recTexHTML(s: Rec) {
    const call = s.kind === "div" ? `T\\left(\\frac{n}{${s.b}}\\right)` : `T(n-${s.b})`;
    const f = ({ "1": "1", n: "n", n2: "n^2", "100n": "100n" } as Record<string, string>)[s.f];
    return `\\(T(n) = ${s.a === 1 ? "" : s.a}${call} + ${f}\\), \\(T(n) = ${s.baseVal}\\) for \\(n \\le ${s.baseAt}\\)`;
  }
  function setupRT(panel: HTMLElement) {
    const presets = panel.dataset.presets!.split(",");
    const chipBox = $(".rt-presets", panel)!, nSel = $<HTMLSelectElement>(".rt-n", panel)!, svg = $<SVGSVGElement>(".rt-svg", panel)!, table = $(".rt-table", panel)!, out = $(".rt-out", panel)!, head = $(".rt-head", panel)!;
    let key = presets[0];
    const chips = presets.map((k): [string, HTMLButtonElement] => {
      const c = el("button", { class: "chip", type: "button", "aria-pressed": "false", text: Sim.REC[k].name });
      c.addEventListener("click", () => { key = k; fillN(); draw(); });
      chipBox.append(c);
      return [k, c];
    });
    function fillN() {
      const s = Sim.REC[key];
      const want = Number(nSel.value) || Number(panel.dataset.n) || 16;
      nSel.replaceChildren();
      const ns = s.kind === "div" ? Array.from({ length: s.b === 2 ? 11 : s.b === 3 ? 7 : 4 }, (_, i) => s.b ** (i + (s.baseAt >= s.b ? 1 : 0))).filter((n) => n >= 1)
        : Array.from({ length: 16 }, (_, i) => i + 1);
      for (const n of ns) nSel.append(el("option", { value: String(n), text: String(n) }));
      nSel.value = String(ns.reduce((b, n) => (Math.abs(n - want) < Math.abs(b - want) ? n : b), ns[0]));
    }
    nSel.addEventListener("change", draw);
    function draw() {
      chips.forEach(([k, c]) => c.setAttribute("aria-pressed", String(k === key)));
      const s = Sim.REC[key], n = Number(nSel.value), L = Sim.levels(s, n);
      head.innerHTML = recTexHTML(s);
      renderMath(head);
      // the picture: up to 4 rows; long trees show the first 3 levels, a gap, and the leaves
      const rows = L.length <= 4 ? L : [L[0], L[1], L[2], null, L[L.length - 1]];
      svg.replaceChildren();
      // on a phone the picture is just the boxes; the table carries the per-level work
      const narrow = innerWidth < 600, W = narrow ? 380 : 760, dy = 52, H = rows.length * dy + 10;
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const area = narrow ? 380 : 520, centers: (number[] | null)[] = [];
      rows.forEach((lv, ri) => {
        const y = 14 + ri * dy;
        if (!lv) { svg.append(svgEl("text", { x: area / 2, y: y + 20, "text-anchor": "middle", class: "rt-dots" }, "⋮")); centers.push(null); return; }
        const count = Number(lv.nodes), shown = Math.min(count, narrow ? 6 : 8), bw = Math.min(64, area / shown - 6), cs: number[] = [];
        for (let j = 0; j < shown; j++) {
          const x = (area / shown) * (j + 0.5);
          cs.push(x);
          const g = svgEl("g", { class: `rt-box${lv.leaf ? " leaf" : ""}` });
          g.append(svgEl("rect", { x: x - bw / 2, y, width: bw, height: 26, rx: 3 }));
          g.append(svgEl("text", { x, y: y + 17.5, "text-anchor": "middle" }, shown < count && j === shown - 1 ? "…" : fmt(lv.size)));
          svg.append(g);
        }
        const prev = centers[ri - 1];
        if (prev && count === Number(rows[ri - 1]!.nodes) * s.a && shown === count) cs.forEach((x, j) => svg.append(svgEl("line", { x1: prev[Math.floor(j / s.a)], y1: y - dy + 26, x2: x, y2: y, class: "rt-edge" })));
        centers.push(cs);
        if (!narrow) svg.append(svgEl("text", { x: area + 16, y: y + 17.5, class: "rt-work" }, `level ${lv.i}: ${fmt(lv.nodes)} × ${fmt(lv.each)} = ${fmt(lv.total)}`));
      });
      // the table, with a bar for each level's work
      const max = L.reduce((m, l) => (l.total > m ? l.total : m), 0n);
      table.replaceChildren(el("tr", {}, ...["level i", "boxes", "size of each", "work in each", "work on the level", ""].map((t) => el("th", { text: t }))));
      for (const l of L) {
        const pct = max ? Number((l.total * 1000n) / max) / 10 : 0;
        table.append(el("tr", { class: l.leaf ? "leaf" : null },
          el("td", { text: `${l.i}${l.leaf ? " (base)" : ""}` }), el("td", { text: fmt(l.nodes) }), el("td", { text: fmt(l.size) }), el("td", { text: fmt(l.each) }), el("td", { text: fmt(l.total) }),
          el("td", { class: "rt-barcell" }, el("span", { class: "rt-bar", style: `width:${Math.max(pct, 0.6)}%` }))));
      }
      const sum = Sim.levelSum(s, n), direct = Sim.evalRec(s, n);
      out.innerHTML = `${L.length} levels. Sum of the levels: <b>${fmt(sum)}</b>. Evaluating the recurrence directly: <b>${fmt(direct)}</b>${sum === direct ? " (they agree)" : ""}. Closed form: ${CLOSED[key] || ""}.`;
      renderMath(out);
    }
    fillN(); draw();
    let wasNarrow = innerWidth < 600;
    REDRAW.add(() => { if ((innerWidth < 600) !== wasNarrow) { wasNarrow = !wasNarrow; draw(); } });
  }
  $$(".rt").forEach(setupRT);


  /* L6 =========================================================== tree-method stepper: one level (one table row) per click */
  function setupTreeStepper(box: HTMLElement) {
    const s = Sim.REC[box.dataset.rec!], n = Number(box.dataset.n);
    const { levels: L, steps, sum } = Sim.treeSteps(s, n);
    const svg = svgEl("svg", { class: "chart tm-svg", role: "img" });
    const table = el("table", { class: "vals tm-table" });
    const say = el("p", { class: "step-say", role: "status" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next level →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "chart-box" }, svg), say, el("div", { class: "controls" }, back, next, count), el("div", { class: "table-wrap" }, table));
    let k = 0;
    function drawTree() {
      const narrow = innerWidth < 600, W = narrow ? 340 : 640, dy = narrow ? 44 : 50, bh = 24, shown = Math.min(k, L.length);
      svg.setAttribute("viewBox", `0 0 ${W} ${L.length * dy}`);
      svg.replaceChildren();
      let prev: number[] | null = null;
      L.forEach((l, d) => {
        const cnt = Number(l.nodes), slot = W / cnt, bw = Math.min(56, slot - 3), y = 2 + d * dy;
        const xs = Array.from({ length: cnt }, (_, j) => slot * (j + 0.5));
        const on = d < shown;
        if (prev) xs.forEach((x, j) => svg.append(svgEl("line", { x1: prev![Math.floor(j / s.a)], y1: y - dy + bh, x2: x, y2: y, class: `tm-edge${on ? "" : " ghost"}` })));
        for (const x of xs) {
          const g = svgEl("g", { class: `tm-box${on ? (d === shown - 1 && k <= L.length ? " now" : "") : " ghost"}` });
          g.append(svgEl("rect", { x: x - bw / 2, y, width: bw, height: bh, rx: 3 }));
          if (on) g.append(svgEl("text", { x, y: y + 16.5, "text-anchor": "middle" }, fmt(l.size)));
          svg.append(g);
        }
        prev = xs;
      });
      svg.setAttribute("aria-label", shown ? `Recursion tree, levels 0 to ${shown - 1}: ${L.slice(0, shown).map((l) => `${l.nodes} call${l.nodes === 1n ? "" : "s"} of size ${l.size}`).join("; ")}` : "Recursion tree, not drawn yet");
    }
    function drawTable() {
      const head = el("tr", {}, ...["level i", "calls", "size of each", "work per call", "work for the level"].map((t) => el("th", { text: t })));
      const rows = L.map((l, d) => {
        const on = d < k, cell = (v: bigint) => el("td", { class: on ? null : "tm-blank", text: on ? fmt(v) : "?" });
        return el("tr", { class: d === k - 1 ? "now" : null }, el("th", { text: String(l.i) }), cell(l.nodes), cell(l.size), cell(l.each), cell(l.total));
      });
      const done = k > L.length;
      const total = el("tr", { class: `tm-total${done ? " now" : ""}` }, el("th", { text: "total" }), el("td", { colspan: "3" }), el("td", { class: done ? null : "tm-blank", text: done ? fmt(sum) : "?" }));
      table.replaceChildren(el("thead", {}, head), el("tbody", {}, ...rows, total));
    }
    function paint() {
      drawTree(); drawTable();
      say.textContent = k === 0 ? `${Sim.recTex(s)} with n = ${n}. Each click adds one level of calls and fills its row of the table.` : steps[k - 1];
      back.disabled = k === 0;
      next.disabled = k === steps.length;
      next.textContent = k === L.length ? "Add the levels →" : "Next level →";
      count.textContent = k === 0 ? "Press Next level." : k === steps.length ? "Done." : `Level ${k - 1} of ${L.length - 1}.`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < steps.length) { k++; paint(); } });
    paint();
    let wasNarrow = innerWidth < 600;
    REDRAW.add(() => { if ((innerWidth < 600) !== wasNarrow) { wasNarrow = !wasNarrow; drawTree(); } });
  }
  $$(".tm-step").forEach(setupTreeStepper);

  /* L6 =========================================================== work per level as bars (.lvbars) */
  $$(".lvbars[data-rec]").forEach((box) => {
    const L = Sim.levels(Sim.REC[box.dataset.rec!], Number(box.dataset.n));
    const max = L.reduce((m, l) => (l.total > m ? l.total : m), 0n);
    box.replaceChildren(...L.map((l) => el("div", { class: "lv-row" },
      el("span", { class: "lv-i", text: `level ${l.i}` }),
      el("span", { class: "lv-track" }, el("span", { class: "lv-bar", style: `width:${Number((l.total * 1000n) / max) / 10}%` })),
      el("span", { class: "lv-n", text: fmt(l.total) }))));
  });

  /* =========================================================== L7: tree pictures and steppers */
  // <svg class="htree" data-bst="9(3(1(0,),6),10(,16))" data-cmp="3" data-path="9" data-cur="1" data-new="5">:
  // a tree drawn from its shape text, nodes laid out left to right in in-order. Keys may be letters ("D(U(S,2),B)").
  function drawBST(svg: SVGElement, t: Tree<Key>, marks: Record<Key, string> = {}) {
    svg.replaceChildren();
    const keys = Sim.inOrder(t), depth = Sim.height(t);
    const gap = 46, r = 16, dy = 54, W = keys.length * gap + 24, H = depth * dy + 2 * r + 12;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.maxWidth = `${W * 1.1}px`;
    const pos = new Map(keys.map((k, i): [Key, Spot] => [k, { x: 12 + gap * (i + 0.5), y: r + 6 }]));
    const setY = (n: Tree<Key>, d: number): void => { if (!n) return; pos.get(n.key)!.y = r + 6 + d * dy; setY(n.left, d + 1); setY(n.right, d + 1); };
    setY(t, 0);
    const edges = svgEl("g"), nodes = svgEl("g");
    const lit = (k: Key) => marks[k] === "path" || marks[k] === "cur";
    const walk = (n: Tree<Key>): void => {
      if (!n) return;
      const p = pos.get(n.key)!;
      for (const c of [n.left, n.right]) if (c) { const q = pos.get(c.key)!; edges.append(svgEl("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: `bt-edge${lit(n.key) && lit(c.key) ? " on" : ""}` })); }
      const g = svgEl("g", { class: `bt-node ${marks[n.key] || ""}`.trim(), transform: `translate(${p.x},${p.y})` });
      g.append(svgEl("circle", { r }), svgEl("text", { y: 5, "text-anchor": "middle" }, String(n.key)));
      nodes.append(g);
      walk(n.left); walk(n.right);
    };
    walk(t);
    svg.append(edges, nodes);
  }
  const markList = (svg: SVGElement) => Object.fromEntries(["path", "cur", "cmp", "new"].flatMap((m) => (svg.dataset[m] || "").split(",").filter(Boolean).map((k) => [/^-?\d+$/.test(k) ? Number(k) : k, m])));
  $$<SVGSVGElement>("svg.htree[data-bst]").forEach((svg) => drawBST(svg, Sim.labelTree(svg.dataset.bst!), markList(svg)));

  // On phones a code panel is a short window; grow it to fit the highlighted lines and scroll them into view.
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

  // <div class="panel bst-step" data-kind="traverse|insert|delete" data-shape="…" data-key="5">: one scenario, one step per press
  const ORDER_NAMES = { pre: "pre-order", in: "in-order", post: "post-order" };
  function setupBSTStepper(box: HTMLElement) {
    const kind = box.dataset.kind;
    const t = Sim.labelTree(box.dataset.shape!), key = Number(box.dataset.key);
    const steps: BstViewStep[] = kind === "traverse" ? Sim.traverseSteps(t!) : kind === "insert" ? Sim.insertSteps(t as Tree, key) : Sim.deleteSteps(t as Tree, key);
    const lines = { traverse: Sim.TRAVERSE_CODE, insert: Sim.INSERT_CODE, delete: Sim.DELETE_CODE }[kind as "traverse" | "insert" | "delete"];
    const code = el("pre", { class: "code" });
    const svg = svgEl("svg", { class: "htree live", role: "img" });
    const outs = kind === "traverse" ? el("div", { class: "bt-outs" }) : null;
    const vars = kind === "traverse" ? null : el("p", { class: "step-vars" });
    const say = el("p", { class: "step-say", role: "status" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "split stepper bt" }, code, el("div", { class: "pic" }, svg, outs, vars, say, el("div", { class: "controls" }, back, next, count))));
    let k = 0;
    function paint() {
      const st = steps[k];
      const hl = new Set(st.line);
      code.replaceChildren(...lines.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
      fitHighlight(code);
      if (kind === "traverse") {
        drawBST(svg, t, st.cur == null ? {} : { [st.cur]: "cur" });
        outs!.replaceChildren(...(["pre", "in", "post"] as const).map((o) => el("p", { class: `bt-out${st.wrote!.includes(o) ? " wrote" : ""}` }, el("span", { class: "bt-out-name", text: ORDER_NAMES[o] }), el("span", { class: "bt-out-keys", text: st[o]!.join(" ") || "·" }))));
      } else {
        drawBST(svg, Sim.labelTree(st.shape!), st.marks);
        vars!.textContent = Object.entries(st.vars!).map(([n, v]) => `${n} = ${v}`).join(" · ");
      }
      svg.setAttribute("aria-label", `The tree ${st.shape || box.dataset.shape}`);
      say.textContent = st.say;
      back.disabled = k === 0;
      next.disabled = k === steps.length - 1;
      count.textContent = k === 0 ? "Press Next step." : k === steps.length - 1 ? "Done." : `Step ${k} of ${steps.length - 1}.`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < steps.length - 1) { k++; paint(); } });
    REDRAW.add((pid) => { if (box.closest(".page")!.id === pid) fitHighlight(code); });
    paint();
  }
  $$(".bst-step").forEach(setupBSTStepper);

  /* L6+S3 =========================================================== reading a recurrence off code, one piece per step
     .code-step: a pre.code of .ln lines, then an ol whose li[data-line="2-3" | "5,9,14"] are the steps (board style:
     .lab .mth .note, li.wide spans). Each step adds its line to the board and highlights the code it reads. */
  function setupCodeStepper(box: HTMLElement) {
    const code = $("pre.code", box)!, lines = $$(".ln", code), items = $$(":scope > ol > li", box);
    const board = $(":scope > ol", box)!;
    board.className = "cs-board";
    code.classList.toggle("long", lines.length > 8);
    const lit = items.map((li) => new Set(li.dataset.line!.split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j - 1); })));
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "split stepper cs" }, code, el("div", { class: "pic" }, el("div", { class: "controls" }, back, next, count), board)));
    let k = 0;
    function show() {
      if (k) fitHighlight(code); else { code.style.maxHeight = ""; code.scrollTop = 0; }
    }
    function paint() {
      lines.forEach((ln, i) => ln.classList.toggle("hl", k > 0 && lit[k - 1].has(i)));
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
  $$(".code-step").forEach(setupCodeStepper);

  /* S3 =========================================================== the worksheet's tree-method picture
     .s3tree[data-rows]: one row per level, top down: { i, k, more, s, w, L }. k boxes are drawn ("…" after them if
     more), each with one call's input size s (red box) and its work w (blue box); L is the work on the whole level.
     "dots" is the ⋮ row. "?" draws an empty blank, for the template. s, w and L are TeX.
     Each box sits in an equal slot of its row (the "…" is a slot too), so lines are drawn in percent and need no
     measuring. Lines join a box to its children only between consecutive numbered levels. A row whose children are
     not drawn next (the row above a ⋮, level i) gets a short stub per call instead, and a ⋮ separates level i from
     the base cases. Level 1's box count is the number of calls per box. On a phone a "more" row shows 3 boxes and
     the level work is listed under the tree. */
  function drawS3Tree(box: HTMLElement, rows: (S3Row | "dots")[]) {
    const narrow = innerWidth < 600, cap = narrow ? 3 : 4;
    const a = (rows.find((r) => (r as S3Row).i === "1") as S3Row).k;
    const math = (t: string) => (t === "?" ? el("span", { class: "s3-blank", "aria-label": "blank" }) : el("span", { text: `\\(${t}\\)` }));
    const shape = (r: S3Row): S3Shape => ({ shown: r.more ? Math.min(r.k, cap) : r.k, more: Boolean(r.more) });
    const slots = (sh: S3Shape) => sh.shown + (sh.more ? 1 : 0);
    const slotX = (sh: S3Shape, j: number) => ((j + 0.5) / slots(sh)) * 100;
    const lines = (cls: string, segs: Iterable<[number, number]>) => {
      const svg = svgEl("svg", { class: cls, viewBox: "0 0 100 10", preserveAspectRatio: "none", "aria-hidden": "true" });
      for (const [x1, x2] of segs) svg.append(svgEl("line", { x1, y1: 0, x2, y2: 10, "vector-effect": "non-scaling-stroke" }));
      return svg;
    };
    function link(P: S3Shape, C: S3Shape) {
      const segs = new Map<string, [number, number]>(), dotP = P.more ? P.shown : null, dotC = C.more ? C.shown : null;
      const add = (p: number | null, c: number | null) => { if (p != null && c != null) segs.set(`${p},${c}`, [slotX(P, p), slotX(C, c)]); };
      for (let j = 0; j < C.shown; j++) add(Math.floor(j / a) < P.shown ? Math.floor(j / a) : dotP, j);
      if (C.more) { for (let p = 0; p < P.shown; p++) if ((p + 1) * a > C.shown) add(p, dotC); add(dotP, dotC); }
      return lines("s3-link", segs.values());
    }
    const stubs = (P: S3Shape) => lines("s3-link s3-stubs", Array.from({ length: P.shown * a }, (_, j): [number, number] => { const x = slotX(P, Math.floor(j / a)); return [x, x + ((j % a) - (a - 1) / 2) * (30 / slots(P))]; }));
    const dots = () => el("div", { class: "s3-boxes s3-dots", text: "⋮" });
    const levels: HTMLElement[] = [];
    box.replaceChildren();
    box.classList.toggle("narrow", narrow);
    rows.forEach((r, ri) => {
      if (r === "dots") { box.append(dots()); return; }
      const sh = shape(r), nx = rows[ri + 1];
      const boxes = el("div", { class: "s3-boxes", style: `grid-template-columns: repeat(${slots(sh)}, minmax(0, 1fr))` });
      for (let j = 0; j < sh.shown; j++) boxes.append(el("span", { class: "s3-node" }, el("span", { class: "s3-size" }, math(r.s)), el("span", { class: "s3-work" }, math(r.w))));
      if (sh.more) boxes.append(el("span", { class: "s3-more", text: "…" }));
      const level = el("div", { class: "s3-level" }, el("span", { class: "s3-i", text: r.i === "base" ? (narrow ? "bottom row: base cases" : "base cases") : `level ${r.i}` }));
      if (r.L) level.append(el("span", { text: "⟹ " }), math(r.L));
      box.append(boxes);
      if (narrow) levels.push(level); else box.append(level);
      if (nx && nx !== "dots" && /^\d+$/.test(r.i) && Number(nx.i) === Number(r.i) + 1) box.append(link(sh, shape(nx)));
      else if (r.i !== "base") { box.append(stubs(sh)); if (nx && nx !== "dots") box.append(dots()); }
    });
    if (narrow) box.append(el("div", { class: "s3-levels" }, ...levels));
    renderMath(box);
  }
  $$(".s3tree[data-rows]").forEach((box) => {
    const rows: (S3Row | "dots")[] = JSON.parse(box.dataset.rows!);
    drawS3Tree(box, rows);
    let wasNarrow = innerWidth < 600;
    REDRAW.add(() => { if ((innerWidth < 600) !== wasNarrow) { wasNarrow = !wasNarrow; drawS3Tree(box, rows); } });
  });

  /* L8 */
  /* AVL pictures. svg.htree[data-shape] on the Lecture 8 pages draws one tree: data-cmp circles keys (the node that
     moved), data-bad marks unbalanced keys, data-label="h" writes each height, "hb" adds each balance (left height
     minus right height) under the node. .avl-step[data-start][data-key][data-recipe] steps through one insert from
     Sim.avlInsertSteps, sliding the nodes to their new places on each step. */
  const kf = (k: number) => (k < 0 ? `−${-k}` : String(k));
  const avlDims = () => (innerWidth < 600 ? { gap: 38, dy: 56, r: 15, pad: 30, top: 24 } : { gap: 48, dy: 62, r: 17, pad: 32, top: 26 });
  // pixel spots in a box wide enough for `cols` nodes and `depth` levels: x by in-order rank, y by depth
  function avlGeom(t: Tree, cols: number, depth: number, bal: boolean) {
    const d = avlDims(), spots = new Map<number, Spot>();
    let rank = 0;
    const off = ((cols - Sim.size(t)) * d.gap) / 2;
    const walk = (x: Tree, dep: number): void => { if (!x) return; walk(x.left, dep + 1); spots.set(x.key, { x: d.pad + off + (rank++ + 0.5) * d.gap, y: d.top + dep * d.dy }); walk(x.right, dep + 1); };
    walk(t, 0);
    return { d, spots, W: cols * d.gap + 2 * d.pad, H: d.top + depth * d.dy + d.r + (bal ? 30 : 12) };
  }
  function avlPaint(svg: SVGElement, t: Tree, spots: Map<number, Spot>, geom: ReturnType<typeof avlGeom>, { marks = {}, heights = null, bal = false }: { marks?: Record<number, string>; heights?: Record<number, number> | null; bal?: boolean } = {}) {
    const { d } = geom;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${geom.W} ${geom.H}`);
    svg.style.maxWidth = `${geom.W}px`;
    const edges = svgEl("g"), nodes = svgEl("g");
    const walk = (x: Tree): void => {
      if (!x) return;
      const p = spots.get(x.key)!;
      for (const c of [x.left, x.right]) if (c) { const q = spots.get(c.key)!; edges.append(svgEl("line", { x1: p.x, y1: p.y, x2: q.x, y2: q.y, class: "av-edge" })); }
      const g = svgEl("g", { class: `av-node ${marks[x.key] || ""}`.trim(), transform: `translate(${p.x.toFixed(1)},${p.y.toFixed(1)})` });
      g.append(svgEl("circle", { r: d.r }), svgEl("text", { y: 5, "text-anchor": "middle" }, kf(x.key)));
      if (heights) g.append(svgEl("text", { x: d.r + 1, y: -d.r + 4, class: "av-h" }, `h=${kf(heights[x.key])}`));
      if (bal) {
        const b = Sim.height(x.left) - Sim.height(x.right);
        g.append(svgEl("text", { y: d.r + 15, "text-anchor": "middle", class: `av-bal${Math.abs(b) > 1 ? " off" : ""}` }, b > 0 ? `+${b}` : kf(b)));
      }
      nodes.append(g);
      walk(x.left); walk(x.right);
    };
    walk(t);
    svg.append(edges, nodes);
  }
  const avlHeights = (t: Tree) => { const m: Record<number, number> = {}; const w = (x: Tree): void => { if (x) { m[x.key] = x.height; w(x.left); w(x.right); } }; w(t); return m; };
  function avlSay(t: TreeNode) {
    const parts = [`Root ${kf(t.key)}.`];
    const w = (x: Tree): void => { if (!x || (!x.left && !x.right)) return; parts.push(`${kf(x.key)}: left ${x.left ? kf(x.left.key) : "empty"}, right ${x.right ? kf(x.right.key) : "empty"}.`); w(x.left); w(x.right); };
    w(t);
    return parts.join(" ");
  }
  const onNarrowChange = (fn: () => void) => { let was = innerWidth < 600; REDRAW.add(() => { if ((innerWidth < 600) !== was) { was = !was; fn(); } }); };

  $$<SVGSVGElement>('.page[id^="l8-"] svg.htree[data-shape]').forEach((svg) => {
    const t = Sim.parseShape(svg.dataset.shape!);
    const marks: Record<number, string> = {};
    for (const role of ["bad", "cmp"]) (svg.dataset[role] || "").split(",").filter(Boolean).forEach((k) => { marks[Number(k)] = role; });
    const label = svg.dataset.label || "", bal = label.includes("b");
    const opts = { marks, heights: label.includes("h") ? avlHeights(t) : null, bal };
    if (!svg.hasAttribute("aria-label")) svg.setAttribute("aria-label", avlSay(t!));
    const paint = () => { const g = avlGeom(t, Sim.size(t), Sim.height(t), bal); avlPaint(svg, t, g.spots, g, opts); };
    paint();
    onNarrowChange(paint);
  });

  function setupAvlStepper(box: HTMLElement) {
    const recipe = box.dataset.recipe || "full";
    const steps = Sim.avlInsertSteps(box.dataset.start!, Number(box.dataset.key), recipe);
    const lines = Sim.AVL_RECIPE[recipe];
    const trees = steps.map((st) => Sim.parseShape(st.shape));
    const cols = Math.max(...trees.map(Sim.size)), depth = Math.max(...trees.map(Sim.height));
    const code = el("pre", { class: "code" });
    const svg = svgEl("svg", { class: "htree av-live", role: "img" });
    const say = el("p", { class: "step-say", role: "status" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "split stepper idea av-stepper" }, code, el("div", { class: "pic" }, svg, el("div", { class: "controls" }, back, next, count), say)));
    let k = 0, shown: Map<number, Spot> | null = null, raf = 0;
    function paint() {
      const st = steps[k], t = trees[k], geom = avlGeom(t, cols, depth, false);
      const hl = new Set(([] as number[]).concat(st.line ?? []));
      code.replaceChildren(...lines.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
      const first = code.querySelector<HTMLElement>(".hl");
      if (first && code.scrollHeight > code.clientHeight) code.scrollTop = Math.max(0, first.offsetTop - code.clientHeight / 2);
      say.textContent = st.say;
      svg.setAttribute("aria-label", avlSay(t!));
      back.disabled = k === 0;
      next.disabled = k === steps.length - 1;
      count.textContent = k === 0 ? "Press Next step." : k === steps.length - 1 ? "Done." : `Step ${k} of ${steps.length - 1}.`;
      cancelAnimationFrame(raf);
      const opts = { marks: st.marks, heights: st.heights }, from = shown, to = geom.spots;
      if (!from || matchMedia("(prefers-reduced-motion: reduce)").matches) { avlPaint(svg, t, to, geom, opts); shown = to; return; }
      const t0 = performance.now(), ms = 700;
      const frame = (now: number) => {
        const u = Math.min(1, (now - t0) / ms), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
        const at = new Map([...to].map(([key, p]): [number, Spot] => { const f = from.get(key) || p; return [key, { x: f.x + (p.x - f.x) * e, y: f.y + (p.y - f.y) * e }]; }));
        avlPaint(svg, t, at, geom, opts);
        shown = at;
        if (u < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < steps.length - 1) { k++; paint(); } });
    onNarrowChange(() => { shown = null; paint(); });
    paint();
  }
  $$(".avl-step[data-start]").forEach(setupAvlStepper);
};

/* S3: wrong-answer feedback for Section 3 */
Object.assign(week.messages, {
  "s3-mult-not-call": "2 * f(…) multiplies the result of one call. Count the calls to f, not the numbers in front of them.",
  "s3-if-call": "The call inside the if test runs too. Count every call that runs, wherever it sits.",
  "s3-one-branch": "Two of those calls sit in different branches of the if, and only one branch runs.",
  "s3-stored": "The result is stored in r, and the later lines reuse r. Count only the calls that actually run.",
  "s3-branching": "Each box has one child per recursive call: the number in front of T.",
  "s3-base-level": "Count only the levels that do the non-recursive work. Boxes of size 4 or less are base cases.",
  "s3-to-one": "That counts down to size 1. Here the base case starts at size 4.",
  "s3-chip-2": "Each call subtracts 2, so a box on level i is 2i smaller than n.",
});
