/* CSE 332 week 8 · parallelism: the step logic behind every picture and stepper on the page, kept pure (no DOM) so
   checks/cse332/w08/verify.ts can replay it against Java's ForkJoin and plain loops. week.ts draws it.
     quarters(arr)            the lecture's first attempt: 4 Thread objects, each sums a quarter, main joins each
     forkJoin(arr, opts)      divide and conquer sum: the tree of tasks, which thread runs each, one step per level
     schedule(order)          start / run / join in some order: when each half runs and when the caller is done
     scan(arr, op, dir)       the two-pass parallel prefix (or suffix) tree: sums (or mins) up, from-left down, output
     pack(arr, test)          map to bits, prefix-sum the bits, write each kept item to out[bitsum[i] - 1]
     workSpan(dag)            work = all the work, span = the heaviest chain */

/* ---------------------------------------------------------------- the lecture's first attempt: four threads */
export type LaneState = "none" | "made" | "run" | "done";
export type QuarterStep = { line: number[]; lanes: { lo: number; hi: number; state: LaneState; ans: number }[]; main: string; ans: number; say: string };
export const QUARTER_CODE = [
  "static int parallelSum(int[] arr) {",
  "  int len = arr.length;",
  "  int ans = 0;",
  "  SumThread[] threads = new SumThread[4];",
  "  for (int i = 0; i < 4; i++) {",
  "    threads[i] = new SumThread(arr, i*len/4, (i+1)*len/4);",
  "    threads[i].start(); // start, not run",
  "  }",
  "  for (int i = 0; i < 4; i++) {",
  "    threads[i].join(); // wait for thread i to finish",
  "    ans += threads[i].ans;",
  "  }",
  "  return ans;",
  "}",
];
const plus = (xs: number[]) => (xs.length === 1 ? `${xs[0]}` : `${xs.join(" + ")} = ${xs.reduce((a, b) => a + b, 0)}`);
export function quarters(arr: number[]): QuarterStep[] {
  const len = arr.length;
  const lanes = [0, 1, 2, 3].map((i) => ({ lo: Math.floor((i * len) / 4), hi: Math.floor(((i + 1) * len) / 4), state: "none" as LaneState, ans: 0 }));
  const steps: QuarterStep[] = [];
  let ans = 0;
  const snap = (line: number[], main: string, say: string) => steps.push({ line, lanes: lanes.map((l) => ({ ...l })), main, ans, say });
  snap([1, 2, 3], "running", `main: len = ${len}, ans = 0, room for 4 threads.`);
  lanes.forEach((l) => (l.state = "made"));
  snap([5], "running", `main makes 4 SumThread objects. Thread i gets [i·${len}/4, (i+1)·${len}/4): ${lanes.map((l) => `[${l.lo}, ${l.hi})`).join(", ")}. Nothing runs yet.`);
  lanes.forEach((l) => (l.state = "run"));
  snap([6], "running", "main calls start() on each: 4 new threads begin their run() loops, all at once, while main carries on.");
  snap([9], "waiting", "main reaches threads[0].join() and waits until thread 0's run() has returned.");
  lanes.forEach((l) => { l.ans = arr.slice(l.lo, l.hi).reduce((a, b) => a + b, 0); l.state = "done"; });
  snap([9], "running", `The 4 threads finish: ${lanes.map((l, i) => `thread ${i}: ${plus(arr.slice(l.lo, l.hi))}`).join("; ")}.`);
  lanes.forEach((l, i) => {
    const was = ans; ans += l.ans;
    snap([9, 10], "running", `join(${i}) returns at once: thread ${i} is done. ans = ${was} + ${l.ans} = ${ans}.`);
  });
  snap([12], "done", `main returns ${ans}.`);
  return steps;
}

/* ---------------------------------------------------------------- divide and conquer: the tree of tasks */
export type FjTask = { id: number; lo: number; hi: number; depth: number; thread: number; kids: number[]; parent: number | null; leaf: boolean; sum: number };
export type TaskState = "todo" | "run" | "wait" | "done";
export type FjStep = { line: number[]; state: Record<number, { s: TaskState; v?: number }>; hot: number[]; say: string };
/** base "le": the section's `hi - lo <= CUTOFF`; "lt": the lecture's `hi - lo < SEQUENTIAL_CUTOFF`.
    spawn "one": fork the left half, compute the right in this thread; "both": a new thread for each half. */
export type FjOpts = { cutoff: number; base: "le" | "lt"; spawn: "one" | "both"; kind?: "sum" | "lt7" };
export type FjRun = { arr: number[]; opts: FjOpts; tasks: FjTask[]; steps: FjStep[]; code: string[]; threads: number; total: number };
export const FJ_CODE = [
  "protected Integer compute() {",
  "  if (hi - lo <= CUTOFF) {",
  "    return sequential(arr, lo, hi); // the plain loop",
  "  }",
  "  int mid = lo + (hi - lo) / 2;",
  "  SumTask left = new SumTask(arr, lo, mid);",
  "  SumTask right = new SumTask(arr, mid, hi);",
  "",
  "  left.fork();                    // left runs in a new thread",
  "  int rightSum = right.compute(); // right runs in this one",
  "  int leftSum = left.join();      // wait for left's answer",
  "",
  "  return rightSum + leftSum;",
  "}",
];
// Section 8's LessThan7 (the solution's compute(), comments trimmed): count the items under 7
export const LT7_CODE = [
  "protected Integer compute() {",
  "  if (hi - lo <= LessThan7.CUTOFF) {",
  "    return sequentialLessThan7(arr, lo, hi);",
  "  } else {",
  "    int mid = lo + (hi - lo) / 2;",
  "    LessThan7Task left = new LessThan7Task(arr, lo, mid);",
  "    LessThan7Task right = new LessThan7Task(arr, mid, hi);",
  "    left.fork();",
  "    int rightResult = right.compute();",
  "    int leftResult = left.join();",
  "    return leftResult + rightResult;",
  "  }",
  "}",
];
const LINES = {
  sum: { check: 1, base: [1, 2], split: [1, 4, 5, 6, 8, 9], join: [10, 12], l: "leftSum", r: "rightSum" },
  lt7: { check: 1, base: [1, 2], split: [1, 4, 5, 6, 7, 8], join: [9, 10], l: "leftResult", r: "rightResult" },
};
export function forkJoin(arr: number[], opts: FjOpts): FjRun {
  const kind = opts.kind || "sum", L = LINES[kind];
  const leafVal = (xs: number[]) => (kind === "sum" ? xs.reduce((a, b) => a + b, 0) : xs.filter((x) => x < 7).length);
  const under = (xs: number[]) => xs.filter((x) => x < 7);
  const leafSay = (xs: number[]) => kind === "sum" ? `sums them itself: ${plus(xs)}`
    : xs.length === 1 ? `checks it itself: ${xs[0]} is ${xs[0] < 7 ? "" : "not "}under 7, count ${leafVal(xs)}`
    : `counts them itself: of ${xs.join(", ")}, ${under(xs).length ? `${under(xs).join(" and ")} ${under(xs).length > 1 ? "are" : "is"}` : "none is"} under 7, count ${leafVal(xs)}`;
  const tasks: FjTask[] = [];
  const isLeaf = (n: number) => (opts.base === "le" ? n <= opts.cutoff : n < opts.cutoff);
  function build(lo: number, hi: number, depth: number, parent: number | null): number {
    const id = tasks.length;
    const t: FjTask = { id, lo, hi, depth, thread: 0, kids: [], parent, leaf: isLeaf(hi - lo), sum: 0 };
    tasks.push(t);
    if (t.leaf) t.sum = leafVal(arr.slice(lo, hi));
    else {
      const mid = lo + Math.floor((hi - lo) / 2);
      t.kids = [build(lo, mid, depth + 1, id), build(mid, hi, depth + 1, id)];
      t.sum = tasks[t.kids[0]].sum + tasks[t.kids[1]].sum;
    }
    return id;
  }
  build(0, arr.length, 0, null);
  // threads, numbered as the section numbers them: level by level, left to right, in the order they are made
  let next = 1;
  tasks[0].thread = next++;
  const maxDepth = Math.max(...tasks.map((t) => t.depth));
  for (let d = 0; d < maxDepth; d++) for (const t of tasks.filter((x) => x.depth === d && !x.leaf)) {
    const [l, r] = t.kids.map((k) => tasks[k]);
    l.thread = next++;
    r.thread = opts.spawn === "one" ? t.thread : next++;
  }
  const T = (t: FjTask) => `T${t.thread}`, R = (t: FjTask) => `[${t.lo}, ${t.hi})`;
  const state: FjStep["state"] = Object.fromEntries(tasks.map((t) => [t.id, { s: "todo" as TaskState }]));
  const steps: FjStep[] = [];
  const snap = (line: number[], hot: number[], say: string) => steps.push({ line, hot, say, state: JSON.parse(JSON.stringify(state)) });
  state[0] = { s: "run" };
  snap([0], [0], `POOL.invoke runs compute() on ${R(tasks[0])}, ${arr.length} items, in thread T1.`);
  for (let d = 0; d <= maxDepth; d++) {
    const level = tasks.filter((t) => t.depth === d), says: string[] = [], lines = new Set<number>();
    for (const t of level) {
      const n = t.hi - t.lo, cmp = opts.base === "le" ? `${n} ≤ ${opts.cutoff}` : `${n} < ${opts.cutoff}`, ncmp = opts.base === "le" ? `${n} > ${opts.cutoff}` : `${n} ≥ ${opts.cutoff}`;
      if (t.leaf) {
        state[t.id] = { s: "done", v: t.sum };
        L.base.forEach((x) => lines.add(x));
        says.push(`${T(t)}: ${R(t)} has ${cmp} items, so it ${leafSay(arr.slice(t.lo, t.hi))}.`);
      } else {
        const [l, r] = t.kids.map((k) => tasks[k]);
        state[t.id] = { s: "wait" }; state[l.id] = { s: "run" }; state[r.id] = { s: "run" };
        L.split.forEach((x) => lines.add(x));
        says.push(`${T(t)}: ${R(t)} has ${ncmp} items. mid = ${t.lo} + ${n}/2 = ${l.hi}. fork ${R(l)} to a new thread, ${T(l)}; compute ${R(r)} ${opts.spawn === "one" ? "itself" : `in another new thread, ${T(r)}`}.`);
      }
    }
    snap([...lines].sort((a, b) => a - b), level.map((t) => t.id), says.join(" "));
  }
  for (let d = maxDepth - 1; d >= 0; d--) {
    const level = tasks.filter((t) => t.depth === d && !t.leaf);
    if (!level.length) continue;
    const says = level.map((t) => {
      const [l, r] = t.kids.map((k) => tasks[k]);
      state[t.id] = { s: "done", v: t.sum };
      return kind === "sum" ? `${T(t)}: join ${T(l)} gives leftSum = ${l.sum}; return rightSum + leftSum = ${r.sum} + ${l.sum} = ${t.sum}.`
        : `${T(t)}: join ${T(l)} gives leftResult = ${l.sum}; return leftResult + rightResult = ${l.sum} + ${r.sum} = ${t.sum}.`;
    });
    snap(L.join, level.map((t) => t.id), says.join(" "));
  }
  steps[steps.length - 1].say += ` invoke returns ${tasks[0].sum}.`;
  return { arr, opts, tasks, steps, code: kind === "sum" ? FJ_CODE : LT7_CODE, threads: next - 1, total: tasks[0].sum };
}

/* ---------------------------------------------------------------- where start, run and join go */
export type Op = "start L" | "start R" | "run R" | "join L" | "join R" | "compute R" | "fork L";
export type Bar = { who: "caller" | "left" | "right"; from: number; to: number; what: string };
/** Each half takes 1 unit of time. Returns when each half runs and when the caller can combine. */
export function schedule(order: Op[]) {
  let t = 0;
  const end: Record<string, number> = {}, bars: Bar[] = [], waits: Bar[] = [];
  for (const op of order) {
    const [verb, side] = op.split(" ") as [string, "L" | "R"];
    const who = side === "L" ? "left" : "right";
    if (verb === "start" || verb === "fork") { bars.push({ who, from: t, to: t + 1, what: `${who} half` }); end[side] = t + 1; }
    else if (verb === "run" || verb === "compute") { bars.push({ who: "caller", from: t, to: t + 1, what: `${who} half` }); t += 1; end[side] = t; }
    else { const done = end[side] ?? t; if (done > t) waits.push({ who: "caller", from: t, to: done, what: `waits for ${who}` }); t = Math.max(t, done); }
  }
  return { bars, waits, total: t, threads: 1 + bars.filter((b) => b.who !== "caller").length };
}

/* ---------------------------------------------------------------- parallel prefix (and suffix, and min) */
export type ScanOp = "sum" | "min";
export type ScanDir = "left" | "right"; // left: output[i] combines input[0..i]; right: input[i..n-1] (suffix)
export type PNode = { id: number; lo: number; hi: number; depth: number; kids: number[]; parent: number | null; isLeft: boolean; val: number; from: number };
export type PStep = { pass: 0 | 1 | 2 | 3; filled: number[]; fromSet: number[]; out: (number | null)[]; hot: number[]; say: string };
export type ScanRun = { arr: number[]; op: ScanOp; dir: ScanDir; nodes: PNode[]; steps: PStep[]; out: number[] };
export const INF = Number.POSITIVE_INFINITY;
export const show = (x: number) => (x === INF ? "∞" : x < 0 ? `−${-x}` : String(x));
export function scan(arr: number[], op: ScanOp = "sum", dir: ScanDir = "left"): ScanRun {
  const f = (a: number, b: number) => (op === "sum" ? a + b : Math.min(a, b));
  const id0 = op === "sum" ? 0 : INF;
  const say2 = (a: number, b: number) => (op === "sum" ? `${show(a)} + ${show(b)} = ${show(a + b)}` : `min(${show(a)}, ${show(b)}) = ${show(Math.min(a, b))}`);
  const nodes: PNode[] = [];
  function build(lo: number, hi: number, depth: number, parent: number | null, isLeft: boolean): number {
    const id = nodes.length, n: PNode = { id, lo, hi, depth, kids: [], parent, isLeft, val: 0, from: id0 };
    nodes.push(n);
    if (hi - lo === 1) n.val = arr[lo];
    else { const mid = lo + Math.floor((hi - lo) / 2); n.kids = [build(lo, mid, depth + 1, id, true), build(mid, hi, depth + 1, id, false)]; n.val = f(nodes[n.kids[0]].val, nodes[n.kids[1]].val); }
    return id;
  }
  build(0, arr.length, 0, null, true);
  const maxDepth = Math.max(...nodes.map((n) => n.depth));
  const R = (n: PNode) => `[${n.lo}, ${n.hi})`, field = dir === "left" ? "fromLeft" : "fromRight", vname = op;
  const steps: PStep[] = [];
  const filled = new Set<number>(), fromSet = new Set<number>(), out: (number | null)[] = arr.map(() => null);
  const snap = (pass: PStep["pass"], hot: number[], say: string) => steps.push({ pass, hot, say, filled: [...filled], fromSet: [...fromSet], out: [...out] });
  snap(0, [], `The tree: each node is one task's range, halved until one item is left. Pass 1 fills ${vname} from the leaves up; pass 2 fills ${field} from the root down.`);
  for (let d = maxDepth; d >= 0; d--) {
    const level = nodes.filter((n) => n.depth === d);
    level.forEach((n) => filled.add(n.id));
    const leaves = level.filter((n) => !n.kids.length), inner = level.filter((n) => n.kids.length);
    const parts: string[] = [];
    if (leaves.length) parts.push(`Leaves copy their item: ${leaves.map((n) => `${R(n)} ${vname} ${show(n.val)}`).join(", ")}.`);
    for (const n of inner) parts.push(`${R(n)}: ${vname} = ${say2(nodes[n.kids[0]].val, nodes[n.kids[1]].val)}.`);
    snap(1, level.map((n) => n.id), `Pass 1, up. ${parts.join(" ")}`);
  }
  for (let d = 0; d <= maxDepth; d++) {
    const level = nodes.filter((n) => n.depth === d), parts: string[] = [];
    for (const n of level) {
      fromSet.add(n.id);
      if (n.parent == null) { n.from = id0; parts.push(`The root: nothing lies ${dir === "left" ? "left" : "right"} of ${R(n)}, so ${field} = ${show(id0)}.`); continue; }
      const p = nodes[n.parent], sib = nodes[p.kids[n.isLeft ? 1 : 0]];
      // the child on the far side from the scan's start takes the parent's value plus its sibling's
      const takesSibling = dir === "left" ? !n.isLeft : n.isLeft;
      if (!takesSibling) { n.from = p.from; parts.push(`${R(n)} is a ${n.isLeft ? "left" : "right"} child: ${field} = parent's ${show(p.from)}.`); }
      else { n.from = f(p.from, sib.val); parts.push(`${R(n)} is a ${n.isLeft ? "left" : "right"} child: ${field} = parent's ${field} and ${R(sib)}'s ${vname}: ${say2(p.from, sib.val)}.`); }
    }
    snap(2, level.map((n) => n.id), `Pass 2, down. ${parts.join(" ")}`);
  }
  const leaves = nodes.filter((n) => !n.kids.length).sort((a, b) => a.lo - b.lo);
  leaves.forEach((n) => (out[n.lo] = f(n.from, arr[n.lo])));
  snap(3, leaves.map((n) => n.id), `Output: each leaf combines its ${field} with its own item, all at once. ${leaves.map((n) => `output[${n.lo}] = ${say2(n.from, arr[n.lo])}`).join("; ")}.`);
  return { arr, op, dir, nodes, steps, out: out as number[] };
}

/* ---------------------------------------------------------------- pack (filter) */
export type PackStep = { stage: 0 | 1 | 2 | 3; say: string };
export type PackRun = { arr: number[]; test: string; bits: number[]; bitsum: number[]; out: number[]; steps: PackStep[] };
const TESTS: Record<string, (x: number) => boolean> = { "> 9": (x) => x > 9, "< 10": (x) => x < 10, "> 10": (x) => x > 10, "is even": (x) => x % 2 === 0 };
export function pack(arr: number[], test: string): PackRun {
  const keep = TESTS[test];
  if (!keep) throw new Error(`no test ${test}`);
  const bits = arr.map((x) => (keep(x) ? 1 : 0));
  const bitsum = scan(bits).out;
  const out: number[] = new Array(bitsum[bitsum.length - 1]);
  arr.forEach((x, i) => { if (bits[i]) out[bitsum[i] - 1] = x; });
  const kept = arr.map((x, i) => [x, i] as const).filter(([, i]) => bits[i]);
  return {
    arr, test, bits, bitsum, out, steps: [
      { stage: 0, say: `Keep the items with x ${test}, in order.` },
      { stage: 1, say: `Map: bits[i] = 1 when input[i] ${test}, else 0. Every item at once.` },
      { stage: 2, say: `Parallel prefix sum of bits: bitsum[i] counts the kept items in input[0..i]. The last one, ${bitsum[bitsum.length - 1]}, is the output's length.` },
      { stage: 3, say: `Map again: where bits[i] = 1, output[bitsum[i] − 1] = input[i]. ${kept.map(([x, i]) => `${show(x)} goes to output[${bitsum[i]} − 1] = output[${bitsum[i] - 1}]`).join("; ")}.` },
    ],
  };
}

/* ---------------------------------------------------------------- work and span of a task graph */
export type Dag = { nodes: { id: string; w: number; x: number; y: number }[]; edges: [string, string][] };
export const DAGS: Record<string, Dag> = {
  // Section 8 problem 3d
  s8: {
    nodes: [
      { id: "T1", w: 1, x: 2, y: 0 }, { id: "T2", w: 2, x: 0, y: 1 }, { id: "T3", w: 2, x: 2, y: 1 }, { id: "T4", w: 2, x: 4, y: 1 },
      { id: "T5", w: 4, x: 1, y: 2 }, { id: "T6", w: 1, x: 3, y: 2 }, { id: "T7", w: 1, x: 4.6, y: 2 },
    ],
    edges: [["T1", "T2"], ["T1", "T3"], ["T1", "T4"], ["T2", "T5"], ["T3", "T5"], ["T3", "T6"], ["T4", "T7"]],
  },
  // a made-up one for practice
  p8: {
    nodes: [
      { id: "A", w: 2, x: 2, y: 0 }, { id: "B", w: 3, x: 0.6, y: 1 }, { id: "C", w: 1, x: 3.4, y: 1 },
      { id: "D", w: 1, x: 0, y: 2 }, { id: "E", w: 5, x: 2, y: 2 }, { id: "F", w: 2, x: 4, y: 2 }, { id: "G", w: 1, x: 2, y: 3 },
    ],
    edges: [["A", "B"], ["A", "C"], ["B", "D"], ["B", "E"], ["C", "E"], ["C", "F"], ["D", "G"], ["E", "G"], ["F", "G"]],
  },
};
export function workSpan(dag: Dag) {
  const w = new Map(dag.nodes.map((n) => [n.id, n.w]));
  const best = new Map<string, { len: number; path: string[] }>();
  const into = (id: string) => dag.edges.filter(([, b]) => b === id).map(([a]) => a);
  function heaviest(id: string): { len: number; path: string[] } {
    if (best.has(id)) return best.get(id)!;
    const before = into(id).map(heaviest).sort((a, b) => b.len - a.len)[0];
    const r = before ? { len: before.len + w.get(id)!, path: [...before.path, id] } : { len: w.get(id)!, path: [id] };
    best.set(id, r);
    return r;
  }
  const span = dag.nodes.map((n) => heaviest(n.id)).sort((a, b) => b.len - a.len)[0];
  return { work: dag.nodes.reduce((t, n) => t + n.w, 0), span: span.len, path: span.path };
}

export const Cse332ParSim = { quarters, forkJoin, schedule, scan, pack, workSpan, DAGS, show, INF, QUARTER_CODE, FJ_CODE, LT7_CODE };
type Cse332ParSimApi = typeof Cse332ParSim;
declare global { var Cse332ParSim: Cse332ParSimApi }
globalThis.Cse332ParSim = Cse332ParSim;
