/* CSE 332 w08 · the animated scenes on Lectures 18 and 19's pages (core/board.ts plays them). Each scene is built from
   sim.ts's results, as a function of the width (narrow: a phone), and is pure, so checks/cse332/w08/verify.ts replays
   every scene at both widths and rechecks its numbers.
     threads   four threads, one array: start, join, and the race without join
     split     halve until small; start both halves (15 threads) or start one and run the other (8)
     order     where start, run and join go: five orders on a timeline
     forkjoin  Thread → ForkJoin, then Section 8's SumTask thread by thread
     reduce    sum and max on one tree; subtraction breaks it; a linked list can't split fast
     map       vector addition; map, map, reduce
     prefix    the loop, then pass 1 (sum, up), pass 2 (leftSum, down), and the output
     pack      bits, bitsum, output[bitsum − 1] */
import type { Board, BFrame, BStep, Cell, Code, Fly, Line, Shape, Text, Tone } from "../../core/board.ts";
import type { Cse332ParSim, Op } from "./sim.ts";

type Sh = Record<string, Shape>;
type SimApi = typeof Cse332ParSim;
const sim = (): SimApi => globalThis.Cse332ParSim;
const cell = (x: number, y: number, w: number, h: number, v?: string, o: Partial<Cell> = {}): Cell => ({ t: "cell", x, y, w, h, v, ...o });
const txt = (x: number, y: number, v: string, o: Partial<Text> = {}): Text => ({ t: "text", x, y, v, ...o });
const ln = (x1: number, y1: number, x2: number, y2: number, o: Partial<Line> = {}): Line => ({ t: "line", x1, y1, x2, y2, ...o });
const code = (x: number, y: number, w: number, lines: string[], o: Partial<Code> = {}): Code => ({ t: "code", x, y, w, lines, ...o });
type FrameOpts = { say?: string; punch?: [string, string?]; fly?: Fly[]; ms?: number; hold?: number };
const fr = (shapes: Sh, o: FrameOpts = {}): BFrame => ({ s: { shapes, say: o.say, punch: o.punch }, fly: o.fly, ms: o.ms, hold: o.hold });
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const plusChain = (xs: number[]) => `${xs.join(" + ")} = ${total(xs)}`;

/* an array as a row of cells, with its indices under it */
function row(id: string, xs: (number | string | null)[], x0: number, y: number, cw: number, h: number, o: { tone?: (i: number) => Tone | undefined; look?: (i: number) => Cell["look"]; dim?: (i: number) => boolean; idx?: boolean; gap?: number; size?: number } = {}): Sh {
  const gap = o.gap ?? 4, sh: Sh = {};
  xs.forEach((v, i) => {
    sh[`${id}${i}`] = cell(x0 + i * cw + gap / 2, y, cw - gap, h, v == null ? "" : String(v), { tone: o.tone?.(i), look: v == null ? "ghost" : o.look?.(i), dim: o.dim?.(i), size: o.size });
    if (o.idx) sh[`${id}i${i}`] = txt(x0 + i * cw + cw / 2, y + h + 10, String(i), { size: 10, tone: "faint", mono: true });
  });
  return sh;
}
const label = (x: number, y: number, v: string, size: number): Text => txt(x, y, v, { anchor: "end", size, tone: "soft" });

/* a tree of halves over n items: lo, hi, depth, children (left first), parent */
type Half = { id: number; lo: number; hi: number; depth: number; kids: number[]; parent: number | null };
function halves(n: number, leaf = 1): Half[] {
  const out: Half[] = [];
  const go = (lo: number, hi: number, depth: number, parent: number | null): number => {
    const id = out.length, h: Half = { id, lo, hi, depth, kids: [], parent };
    out.push(h);
    if (hi - lo > leaf) { const mid = lo + Math.floor((hi - lo) / 2); h.kids = [go(lo, mid, depth + 1, id), go(mid, hi, depth + 1, id)]; }
    return id;
  };
  go(0, n, 0, null);
  return out;
}
const rng = (lo: number, hi: number) => `[${lo},${hi})`;

/* ================================================================ Lecture 18 */

/* four threads, one array */
function threads(narrow: boolean): Board {
  const arr = [5, 8, 2, 9, 4, 1, 6, 3];
  const lanes = sim().quarters(arr).at(-1)!.lanes;
  const TONE: Tone[] = ["s1", "s2", "s3", "amber"];
  const G = narrow
    ? { W: 340, H: 440, lab: 46, x0: 52, cw: 34, ch: 32, arrY: 6, mainY: 70, rowY: (i: number) => 118 + i * 42, codeX: 0, codeY: 300, codeW: 340, cs: 11, fs: 11 }
    : { W: 860, H: 340, lab: 70, x0: 90, cw: 50, ch: 38, arrY: 8, mainY: 82, rowY: (i: number) => 136 + i * 50, codeX: 516, codeY: 82, codeW: 344, cs: 13, fs: 13 };
  const LINES = ["threads[i] = new SumThread(arr, lo, hi);", "threads[i].start();", "threads[i].join();", "ans += threads[i].ans;"];
  const CLASS = ["class SumThread extends Thread {", "  int lo, hi; int[] arr; int ans = 0;", "  public void run() {", "    for (int i = lo; i < hi; i++)", "      ans += arr[i];", "  }", "}"];
  type St = "none" | "made" | "run" | "done";
  type M = { qs: St[]; ans: number[]; main: number; mainTone?: Tone; status: string; hl: number[]; bad?: number[]; lines?: string[] };
  const quarterOf = (i: number) => lanes.findIndex((l) => i >= l.lo && i < l.hi);
  const draw = (m: M): Sh => {
    const sh: Sh = { arrLab: txt(G.lab / 2, G.arrY + G.ch / 2, "arr", { size: G.fs, tone: "soft", mono: true }) };
    Object.assign(sh, row("a", arr, G.x0, G.arrY, G.cw, G.ch, { idx: true, tone: (i) => (m.qs[quarterOf(i)] === "none" ? undefined : TONE[quarterOf(i)]), look: (i) => (m.qs[quarterOf(i)] === "none" ? undefined : "fill") }));
    sh.main = cell(0, G.mainY, G.lab, G.ch, String(m.main), { sub: "main ans", tone: m.mainTone || "ink", look: m.mainTone ? "fill" : undefined });
    sh.status = txt(G.x0, G.mainY + G.ch / 2, m.status, { anchor: "start", size: G.fs, tone: "soft" });
    lanes.forEach((l, q) => {
      const st = m.qs[q];
      if (st === "none") return;
      const y = G.rowY(q);
      sh[`ans${q}`] = cell(0, y, G.lab, G.ch, String(m.ans[q]), { sub: narrow ? `t${q}` : `thread ${q}`, tone: TONE[q], look: st === "made" ? "ghost" : st === "done" ? "solid" : "fill" });
      for (let j = l.lo; j < l.hi; j++) sh[`q${q}_${j}`] = cell(G.x0 + j * G.cw + 2, y, G.cw - 4, G.ch, String(arr[j]), { tone: TONE[q], look: st === "made" ? undefined : "fill", dim: st === "made" });
    });
    sh.code = code(G.codeX, G.codeY, G.codeW, m.lines || LINES, { hl: m.hl, bad: m.bad, size: G.cs });
    return sh;
  };
  const none: St[] = ["none", "none", "none", "none"];
  const m0: M = { qs: none, ans: [0, 0, 0, 0], main: 0, status: "", hl: [] };
  const steps: BStep[] = [];
  steps.push({ title: "Four threads, one array", say: "Sum arr with 4 threads. A SumThread adds arr[lo] up to arr[hi − 1] into its own ans field: run() takes no arguments and returns nothing.", frames: [fr(draw({ ...m0, lines: CLASS, hl: [2, 3, 4] }))] });
  const made: M = { ...m0, qs: ["made", "made", "made", "made"], status: "made 4 SumThread objects", hl: [0] };
  steps.push({ title: "new SumThread: a quarter each", say: `Thread i gets [i·8/4, (i+1)·8/4): ${lanes.map((l) => `[${l.lo}, ${l.hi})`).join(", ")}. Made, not started: nothing runs yet.`, frames: [fr(draw(made))] });
  const run: M = { ...made, qs: ["run", "run", "run", "run"], status: "keeps going", hl: [1] };
  const first = lanes.map((l) => arr[l.lo]), sums = lanes.map((l) => l.ans);
  steps.push({
    title: "start(): all four run at once", say: "start() makes a new thread that runs run(). The 4 threads add up their quarters at the same time.",
    frames: [
      fr(draw(run)),
      fr(draw({ ...run, ans: first }), { fly: lanes.map((l, q) => ({ from: `q${q}_${l.lo}`, to: `ans${q}`, v: String(arr[l.lo]), tone: TONE[q] })) }),
      fr(draw({ ...run, qs: ["done", "done", "done", "done"], ans: sums }), { fly: lanes.map((l, q) => ({ from: `q${q}_${l.lo + 1}`, to: `ans${q}`, v: String(arr[l.lo + 1]), tone: TONE[q] })) }),
    ],
  });
  const done: M = { ...run, qs: ["done", "done", "done", "done"], ans: sums };
  const joins: BFrame[] = [fr(draw({ ...done, status: "waits at threads[0].join()", hl: [2] }))];
  let acc = 0;
  lanes.forEach((l, q) => {
    acc += l.ans;
    joins.push(fr(draw({ ...done, main: acc, status: `join(${q}) returned: add ${l.ans}`, hl: [2, 3], mainTone: q === 3 ? "right" : undefined }), { fly: [{ from: `ans${q}`, to: "main", v: String(l.ans), tone: TONE[q] }], hold: 350 }));
  });
  steps.push({ title: "join(), then add", say: `main joins each thread before it reads its ans: ${plusChain(sums)}.`, frames: joins });
  // the race: main reads every ans without waiting; one thread done, two midway, one not started yet
  const raceAns = [sums[0], arr[lanes[1].lo], 0, arr[lanes[3].lo]];
  const race: M = { qs: ["done", "run", "made", "run"], ans: raceAns, main: 0, status: "reads without waiting", hl: [3], bad: [2], lines: [LINES[0], LINES[1], "// no join() here", LINES[3]] };
  const raceFrames: BFrame[] = [fr(draw(race))];
  let r = 0;
  raceAns.forEach((v, q) => { r += v; raceFrames.push(fr(draw({ ...race, main: r, mainTone: q === 3 ? "wrong" : undefined }), { fly: [{ from: `ans${q}`, to: "main", v: String(v), tone: TONE[q] }], ms: 600, hold: 200 })); });
  raceFrames.push(fr(draw({ ...race, main: r, mainTone: "wrong", status: `${r}, not ${total(arr)}` }), { punch: ["Read another thread's answer only after join().", "Without it, the answer depends on timing: a race."] }));
  steps.push({ title: "Without join(): a race", say: `Skip join() and main reads each ans whenever it gets there: ${plusChain(raceAns)}, not ${total(arr)}.`, frames: raceFrames });
  return { w: G.W, h: G.H, steps };
}

/* halve until small, two ways to make the threads */
function split(narrow: boolean): Board {
  const arr = [3, 1, 4, 1, 5, 9, 2, 6];
  const both = sim().forkJoin(arr, { cutoff: 2, base: "lt", spawn: "both" }), oneR = sim().forkJoin(arr, { cutoff: 2, base: "lt", spawn: "one" });
  const tasks = oneR.tasks, maxD = Math.max(...tasks.map((t) => t.depth));
  const G = narrow ? { W: 340, x0: 10, cw: 40, y0: 30, dy: 58, h: 38, gap: 4, fs: 11 } : { W: 860, x0: 30, cw: 100, y0: 36, dy: 64, h: 42, gap: 12, fs: 13 };
  const arrY = G.y0 + maxD * G.dy + G.h + 18, H = arrY + G.h + 24;
  type Mode = "none" | "both" | "one";
  type M = { depth: number; mode: Mode; done: Set<number> };
  const box = (t: (typeof tasks)[number]) => ({ x: G.x0 + t.lo * G.cw + G.gap / 2, y: G.y0 + t.depth * G.dy, w: (t.hi - t.lo) * G.cw - G.gap });
  const isLeft = (id: number) => { const p = tasks[id].parent; return p != null && tasks[p].kids[0] === id; };
  const isNew = (id: number, mode: Mode) => id !== 0 && (mode === "both" || (mode === "one" && isLeft(id)));
  const draw = (m: M): Sh => {
    const sh: Sh = {};
    for (const t of tasks) if (t.depth <= m.depth && t.parent != null) {
      const p = box(tasks[t.parent]), c = box(t);
      const right = !isLeft(t.id);
      sh[`e${t.id}`] = ln(p.x + p.w / 2, p.y + G.h, c.x + c.w / 2, c.y, { tone: m.mode === "none" ? "faint" : m.mode === "one" && right ? "faint" : "accent", dash: m.mode === "one" && right });
    }
    for (const t of tasks) if (t.depth <= m.depth) {
      const b = box(t), fresh = isNew(t.id, m.mode), run = m.mode === "both" ? both : oneR, isDone = m.done.has(t.id);
      sh[`n${t.id}`] = cell(b.x, b.y, b.w, G.h, t.leaf || isDone ? String(t.sum) : rng(t.lo, t.hi), {
        sub: m.mode === "none" ? undefined : `T${run.tasks[t.id].thread}`,
        tone: t.id === 0 && isDone ? "right" : fresh ? "accent" : "ink", look: fresh || (t.id === 0 && isDone) ? "fill" : undefined, size: narrow ? 12 : 15,
      });
    }
    Object.assign(sh, row("a", arr, G.x0, arrY, G.cw, G.h - 6, { gap: G.gap, idx: true }));
    if (m.mode !== "none") sh.count = txt(G.W, 10, `${(m.mode === "both" ? both : oneR).threads} threads`, { anchor: "end", size: G.fs + 2, bold: true, tone: "accent" });
    return sh;
  };
  const leaves = tasks.filter((t) => t.leaf).length;
  const steps: BStep[] = [
    { title: "8 items, one task", say: "sum(arr) runs the top task on [0, 8). 8 items is not under the cutoff of 2, so it splits in half.", frames: [fr(draw({ depth: 0, mode: "none", done: new Set() }))] },
    { title: "Split until under the cutoff", say: `Each task halves its range and makes a task per half, until a range has fewer than 2 items: ${leaves} base cases of 1 item.`, frames: Array.from({ length: maxD }, (_, d) => fr(draw({ depth: d + 1, mode: "none", done: new Set() }), { hold: 500 })) },
    { title: "Version 1: start both halves", say: `left.start(); right.start(); gives every task but the top its own thread: ${both.threads}. The ${tasks.length - leaves} inner threads only split and wait.`, frames: [fr(draw({ depth: maxD, mode: "both", done: new Set() }))] },
    { title: "Version 2: start left, run right", say: `left.start(); right.run(); runs the right half in the thread that split. One new thread per split: 1 + ${tasks.length - leaves} = ${oneR.threads}.`, frames: [fr(draw({ depth: maxD, mode: "one", done: new Set() }))] },
  ];
  const done = new Set(tasks.filter((t) => t.leaf).map((t) => t.id));
  const up: BFrame[] = [];
  for (let d = maxD - 1; d >= 0; d--) {
    const level = tasks.filter((t) => t.depth === d && !t.leaf);
    level.forEach((t) => done.add(t.id));
    up.push(fr(draw({ depth: maxD, mode: "one", done: new Set(done) }), { fly: level.flatMap((t) => t.kids.map((k) => ({ from: `n${k}`, to: `n${t.id}`, v: String(tasks[k].sum), tone: "accent" as Tone }))), hold: 450 }));
  }
  up[up.length - 1].s.punch = ["One new thread per split: threads = base cases.", `${oneR.threads} threads here, not ${both.threads}.`];
  steps.push({ title: "Answers come back up", say: `Each task joins its left half, then ans = left.ans + right.ans. The top returns ${tasks[0].sum}.`, frames: up });
  return { w: G.W, h: H, steps };
}

/* where start, run and join go: one order per step, drawn on a timeline */
function order(narrow: boolean): Board {
  const ORDERS: [string, Op[], string][] = [
    ["start, start, join, join", ["start L", "start R", "join L", "join R"], "Both halves start before either join, so they run at the same time. Done at time 1."],
    ["start, join, start, join", ["start L", "join L", "start R", "join R"], "left.join() waits before right is even started: one half after the other. Done at time 2, no faster than one thread."],
    ["The joins in either order", ["start L", "start R", "join R", "join L"], "Swap the joins: both halves already run, and the caller waits for the slower one either way. Done at time 1."],
    ["Start left, run right", ["start L", "run R", "join L"], "right.run() works on the right half in this thread while the left runs in a new one. Done at time 1, with one thread fewer."],
    ["Join moved up a line", ["start L", "join L", "run R"], "Move left.join() above right.run() and the left half finishes before the right begins. Done at time 2 again."],
  ];
  const CODE: Record<string, string> = { "start L": "left.start();", "start R": "right.start();", "run R": "right.run();", "join L": "left.join();", "join R": "right.join();" };
  const G = narrow
    ? { W: 340, H: 290, codeX: 0, codeY: 0, codeW: 340, cs: 12, lab: 0, labs: ["this", "left", "right"], tx: 58, unit: 136, laneY: [120, 162, 204], lh: 32, axisY: 252, fs: 11 }
    : { W: 860, H: 200, codeX: 0, codeY: 8, codeW: 250, cs: 14, lab: 285, labs: ["this thread", "left's thread", "right's thread"], tx: 415, unit: 200, laneY: [8, 58, 108], lh: 36, axisY: 160, fs: 13 };
  const X = (t: number) => G.tx + t * G.unit;
  const frame = (): Sh => {
    const sh: Sh = {};
    G.laneY.forEach((y, i) => {
      sh[`lab${i}`] = txt(G.lab, y + G.lh / 2, G.labs[i], { anchor: "start", size: G.fs, tone: "soft" });
      sh[`track${i}`] = ln(X(0), y + G.lh / 2, X(2), y + G.lh / 2, { tone: "faint", dash: true });
    });
    [0, 1, 2].forEach((t) => { sh[`tick${t}`] = txt(X(t), G.axisY, String(t), { size: G.fs, tone: "faint", mono: true }); });
    sh.axis = ln(X(0), G.axisY - 12, X(2), G.axisY - 12, { tone: "faint" });
    if (!narrow) sh.time = txt(X(2) + 8, G.axisY, "time", { anchor: "start", size: G.fs - 1, tone: "faint" });
    return sh;
  };
  const LANE = { caller: 0, left: 1, right: 2 } as const;
  const steps: BStep[] = ORDERS.map(([title, ops, say], k) => {
    const r = sim().schedule(ops);
    // which call made each bar: bars come from start / run calls in order, waits from joins that had to wait
    const barOp: number[] = [], waitOp: number[] = [];
    let t = 0;
    ops.forEach((op, i) => { if (/^(start|run)/.test(op)) barOp.push(i); else { if (r.at[i] > t) waitOp.push(i); } t = r.at[i]; });
    const draw = (i: number, now: number, hl: number[], marker: boolean): Sh => {
      const sh = frame();
      const bar = (b: (typeof r.bars)[number], id: string, wait: boolean) => {
        const end = Math.max(b.from, Math.min(b.to, now)), y = G.laneY[LANE[b.who]] + 3, w = Math.max(4, (end - b.from) * G.unit - 4), full = end - b.from >= 0.99;
        sh[id] = cell(X(b.from) + 2, y, w, G.lh - 6, full ? (wait ? "waits" : narrow ? b.what.split(" ")[0] : b.what) : "", {
          tone: wait ? "faint" : b.what.startsWith("left") ? "s1" : "s2", look: wait ? "ghost" : "fill", size: G.fs, bold: false,
        });
      };
      r.bars.forEach((b, j) => { if (barOp[j] <= i) bar(b, `b${k}_${j}`, false); });
      r.waits.forEach((b, j) => { if (waitOp[j] <= i) bar(b, `w${k}_${j}`, true); });
      sh.code = code(G.codeX, G.codeY, G.codeW, [...ops.map((o) => CODE[o]), "// combine the answers"], { hl, size: G.cs });
      if (marker) {
        const tone: Tone = r.total === 1 ? "right" : "wrong";
        sh.done = ln(X(r.total), G.laneY[0] - 4, X(r.total), G.axisY - 12, { tone, wide: true });
        sh.doneLab = txt(X(r.total) + (r.total === 2 ? 4 : 0), G.axisY + 20, `done at ${r.total}`, { size: G.fs, bold: true, tone, anchor: r.total === 2 ? "end" : "middle" });
      }
      return sh;
    };
    const frames: BFrame[] = [];
    let now = 0;
    ops.forEach((_, i) => {
      frames.push(fr(draw(i, now, [i], false), { hold: 450 }));
      if (r.at[i] !== now) { now = r.at[i]; frames.push(fr(draw(i, now, [i], false), { hold: 750 })); }
    });
    frames.push(fr(draw(ops.length - 1, r.total, [ops.length], true), k === ORDERS.length - 1 ? { punch: ["Start every half you hand off before the first join.", "The half you run yourself goes between the start and the join."] } : {}));
    return { title, say, frames };
  });
  return { w: G.W, h: G.H, steps };
}

/* Thread → ForkJoin, then Section 8's SumTask on 8 items, thread by thread */
function forkjoin(narrow: boolean): Board {
  const ROWS: [string, string][] = [
    ["extends Thread", "extends RecursiveTask<V>"], ["override run()", "override compute()"], ["answer in a field", "return the answer"],
    ["t.start()", "t.fork()"], ["join() only waits", "join() returns it"], ["top: t.run()", "POOL.invoke(task)"],
  ];
  const arr = [4, 2, 10, 0, 1, 5, 7, 8], run = sim().forkJoin(arr, { cutoff: 2, base: "le", spawn: "one" }), tasks = run.tasks;
  const G = narrow
    ? { W: 340, x0: 4, cw: 41.5, y0: 26, dy: 76, h: 42, gap: 6, fs: 10, rowH: 32, rowDy: 40, lw: 150, rx: 182, rw: 158, rs: 10, cs: 11 }
    : { W: 860, x0: 0, cw: 58, y0: 26, dy: 78, h: 46, gap: 8, fs: 11, rowH: 34, rowDy: 44, lw: 360, rx: 460, rw: 400, rs: 14, cs: 13 };
  const arrY = G.y0 + 2 * G.dy + G.h + 22;
  const codeX = narrow ? 0 : 500, codeY = narrow ? arrY + 62 : G.y0;
  const CODE = ["if (hi - lo <= CUTOFF)", "  return sequential(arr, lo, hi);", "int mid = lo + (hi - lo) / 2;", "left.fork();", "int rightSum = right.compute();", "int leftSum = left.join();", "return rightSum + leftSum;"];
  const H = narrow ? codeY + CODE.length * 17 + 20 : Math.max(arrY + 60, 6 * 44 + 40);
  const mapping = (n: number): Sh => {
    const sh: Sh = {};
    ROWS.slice(0, n).forEach(([a, b], i) => {
      const y = 8 + i * G.rowDy;
      sh[`ma${i}`] = cell(0, y, G.lw, G.rowH, a, { tone: "faint", size: G.rs, bold: false });
      sh[`mx${i}`] = ln(G.lw + 6, y + G.rowH / 2, G.rx - 6, y + G.rowH / 2, { tone: "accent", arrow: true });
      sh[`mb${i}`] = cell(G.rx, y, G.rw, G.rowH, b, { tone: "accent", look: "fill", size: G.rs });
    });
    return sh;
  };
  const box = (t: (typeof tasks)[number]) => ({ x: G.x0 + t.lo * G.cw + G.gap / 2, y: G.y0 + t.depth * G.dy, w: (t.hi - t.lo) * G.cw - G.gap });
  const isLeft = (id: number) => { const p = tasks[id].parent; return p != null && tasks[p].kids[0] === id; };
  const draw = (depth: number, done: Set<number>, hl: number[]): Sh => {
    const sh: Sh = {};
    for (const t of tasks) if (t.depth <= depth && t.parent != null) {
      const p = box(tasks[t.parent]), c = box(t), left = isLeft(t.id);
      const x1 = p.x + p.w / 2, y1 = p.y + G.h, x2 = c.x + c.w / 2, y2 = c.y, mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      sh[`e${t.id}`] = ln(x1, y1, x2, y2, { tone: left ? "accent" : "faint", dash: !left, arrow: true });
      sh[`el${t.id}`] = txt(left ? mx - 6 : mx + 6, my, left ? ".fork()" : ".compute()", { anchor: left ? "end" : "start", size: G.fs, tone: left ? "accent" : "soft", mono: true });
    }
    for (const t of tasks) if (t.depth <= depth) {
      const b = box(t), fresh = t.id !== 0 && isLeft(t.id), isDone = done.has(t.id), top = t.id === 0 && isDone;
      sh[`n${t.id}`] = cell(b.x, b.y, b.w, G.h, isDone ? String(t.sum) : rng(t.lo, t.hi), { sub: `T${t.thread}`, tone: top ? "right" : fresh ? "accent" : "ink", look: fresh || top ? "fill" : undefined, size: narrow ? 13 : 15 });
    }
    Object.assign(sh, row("a", arr, G.x0, arrY, G.cw, 32, { gap: G.gap, idx: true }));
    sh.code = code(codeX, codeY, narrow ? 340 : 360, CODE, { hl, size: G.cs });
    if (depth > 0) sh.count = txt(G.x0, G.y0 - 14, `${new Set(tasks.filter((t) => t.depth <= depth).map((t) => t.thread)).size} threads`, { anchor: "start", size: G.fs + 2, bold: true, tone: "accent" });
    return sh;
  };
  const L1 = tasks.filter((t) => t.depth === 1), L2 = tasks.filter((t) => t.depth === 2);
  const T = (t: (typeof tasks)[number]) => `T${t.thread}`, R = (t: (typeof tasks)[number]) => `[${t.lo}, ${t.hi})`;
  const [l, r] = L1;
  const leaves = new Set(L2.map((t) => t.id));
  const up1 = new Set([...leaves, ...L1.map((t) => t.id)]), up0 = new Set([...up1, 0]);
  const steps: BStep[] = [
    { title: "Thread → ForkJoin", say: "ForkJoin is Java's library for this pattern: the same moves under new names, and join() hands back the answer.", frames: ROWS.map((_, i) => fr(mapping(i + 1), { hold: 380 })) },
    { title: "POOL.invoke runs the top task", say: `POOL.invoke(new SumTask(arr, 0, 8)) runs compute() on [0, 8) in thread ${T(tasks[0])}.`, frames: [fr(draw(0, new Set(), []))] },
    { title: "Fork the left, compute the right", say: `${T(tasks[0])}: 8 > 2 items. left.fork() hands ${R(l)} to a new thread, ${T(l)}; right.compute() runs ${R(r)} in ${T(r)} itself.`, frames: [fr(draw(0, new Set(), [2])), fr(draw(1, new Set(), [3, 4]))] },
    { title: "Again, one level down", say: `${T(l)} forks ${R(L2[0])} to ${T(L2[0])}; ${T(r)} forks ${R(L2[2])} to ${T(L2[2])}. Each 2-item range is a base case: ${run.threads} threads in all.`, frames: [fr(draw(2, new Set(), [3, 4]))] },
    {
      title: "Base cases, then join", say: `Each leaf has 2 ≤ 2 items and sums them. join() waits and returns the left half's answer: ${l.sum} + ${r.sum} = ${tasks[0].sum}.`,
      frames: [
        fr(draw(2, leaves, [0, 1])),
        fr(draw(2, up1, [5, 6]), { fly: L1.flatMap((p) => p.kids.map((k) => ({ from: `n${k}`, to: `n${p.id}`, v: String(tasks[k].sum), tone: "accent" as Tone }))) }),
        fr(draw(2, up0, [5, 6]), { fly: L1.map((p) => ({ from: `n${p.id}`, to: "n0", v: String(p.sum), tone: "accent" as Tone })), punch: ["fork() starts it, compute() runs it here, join() waits and returns it."] }),
      ],
    },
  ];
  return { w: G.W, h: H, steps };
}

/* ================================================================ Lecture 19 */

/* reduce: one tree, a new combine; subtraction breaks it; a list can't split */
function reduce(narrow: boolean): Board {
  const arr = [10, 16, 4, 18, 8, 2, 14, 9], tree = halves(arr.length), maxD = 3;
  const G = narrow ? { W: 340, x0: 10, cw: 40, y0: 16, dy: 60, h: 38, gap: 4, fs: 11 } : { W: 860, x0: 30, cw: 100, y0: 20, dy: 72, h: 42, gap: 12, fs: 13 };
  const H = G.y0 + maxD * G.dy + G.h + 14;
  const fold = (f: (a: number, b: number) => number) => { const v: number[] = []; for (const t of [...tree].reverse()) v[t.id] = t.kids.length ? f(v[t.kids[0]], v[t.kids[1]]) : arr[t.lo]; return v; };
  const sums = fold((a, b) => a + b), maxs = fold(Math.max);
  const box = (t: Half) => ({ x: G.x0 + t.lo * G.cw + G.gap / 2, y: G.y0 + t.depth * G.dy, w: (t.hi - t.lo) * G.cw - G.gap });
  const drawTree = (vals: number[], shown: Set<number>, op: string): Sh => {
    const sh: Sh = {};
    for (const t of tree) if (t.parent != null) { const p = box(tree[t.parent]), c = box(t); sh[`e${t.id}`] = ln(c.x + c.w / 2, c.y, p.x + p.w / 2, p.y + G.h, { tone: "faint" }); }
    for (const t of tree) {
      const b = box(t), leaf = !t.kids.length, on = leaf || shown.has(t.id);
      sh[`n${t.id}`] = cell(b.x, b.y, b.w, G.h, on ? String(vals[t.id]) : op, { tone: t.id === 0 && on ? "right" : leaf ? "ink" : "s1", look: on ? (leaf ? undefined : "fill") : "ghost", size: narrow ? 13 : 15 });
    }
    return sh;
  };
  const climb = (vals: number[], op: string, tone: Tone): BFrame[] => {
    const shown = new Set<number>(), out: BFrame[] = [fr(drawTree(vals, shown, op), { hold: 300 })];
    for (let d = maxD - 1; d >= 0; d--) {
      const level = tree.filter((t) => t.depth === d);
      level.forEach((t) => shown.add(t.id));
      out.push(fr(drawTree(vals, new Set(shown), op), { fly: level.flatMap((t) => t.kids.map((k) => ({ from: `n${k}`, to: `n${t.id}`, v: String(vals[k]), tone }))), hold: 450 }));
    }
    return out;
  };
  const steps: BStep[] = [
    { title: "Sum: halves combine, level by level", say: `Each task returns its range's sum; a parent adds its two halves'. All tasks on a level work at once: 3 levels for 8 items, and the top gets ${sums[0]}.`, frames: climb(sums, "+", "s1") },
    { title: "Max: same tree, new combine", say: `MaxTask is SumTask with Math.max(rightAns, leftAns) as the combine, and a base case that starts at Integer.MIN_VALUE. The top gets ${maxs[0]}.`, frames: climb(maxs, "max", "s1") },
  ];
  // subtraction: the loop and the tree on [8, 3, 2, 1]
  const s = [8, 3, 2, 1], half = G.W / 2, cw = narrow ? 40 : 92, lx = narrow ? 0 : 30, tx = narrow ? 180 : half + 40, h = G.h;
  const pad = narrow ? 5 : 11, yTop = narrow ? 40 : 46, yMid = narrow ? 104 : 120, yLeaf = narrow ? 168 : 194;
  const loopVals = [8, 5, 3, 2], a = (8 - 3), b = (2 - 1), treeTop = a - b;
  const sub = (k: number, tk: number): Sh => {
    const sh: Sh = {
      hl: txt(lx + 2 * cw, 10, "loop, left to right", { size: G.fs, tone: "soft", bold: true }),
      ht: txt(tx + 2 * cw, 10, "tree of halves", { size: G.fs, tone: "soft", bold: true }),
    };
    s.forEach((v, i) => {
      sh[`li${i}`] = cell(lx + i * cw + pad, yLeaf, cw - 2 * pad, h, String(v));
      sh[`ti${i}`] = cell(tx + i * cw + 3, yLeaf, cw - 6, h, String(v));
    });
    loopVals.forEach((v, i) => {
      if (i > k) return;
      sh[`lv${i}`] = cell(lx + i * cw + pad, yMid, cw - 2 * pad, h, String(v), { tone: i === 3 ? "right" : "s1", look: "fill" });
      if (i > 0) sh[`lvx${i}`] = ln(lx + (i - 1) * cw + cw - pad + 2, yMid + h / 2, lx + i * cw + pad - 2, yMid + h / 2, { tone: "s1", arrow: true });
    });
    const pair = (id: string, i: number, v: number | string, on: boolean) => { sh[id] = cell(tx + i * cw + 3, yMid, 2 * cw - 6, h, on ? String(v) : "−", { tone: "s1", look: on ? "fill" : "ghost" }); };
    pair("ta", 0, a, tk >= 1); pair("tb", 2, b, tk >= 1);
    sh.tt = cell(tx + cw + 3, yTop, 2 * cw - 6, h, tk >= 2 ? String(treeTop) : "−", { tone: tk >= 2 ? "wrong" : "s1", look: tk >= 2 ? "solid" : "ghost" });
    return sh;
  };
  const subFrames: BFrame[] = [fr(sub(0, 0), { fly: [{ from: "li0", to: "lv0", v: "8", tone: "s1" }] })];
  for (let i = 1; i < 4; i++) subFrames.push(fr(sub(i, 0), { fly: [{ from: `lv${i - 1}`, to: `lv${i}`, v: String(loopVals[i - 1]), tone: "s1" }, { from: `li${i}`, to: `lv${i}`, v: `−${s[i]}`, tone: "s1" }], ms: 650, hold: 250 }));
  subFrames.push(fr(sub(3, 1), { fly: [{ from: "ti0", to: "ta", v: "8", tone: "s1" }, { from: "ti1", to: "ta", v: "−3", tone: "s1" }, { from: "ti2", to: "tb", v: "2", tone: "s1" }, { from: "ti3", to: "tb", v: "−1", tone: "s1" }] }));
  subFrames.push(fr(sub(3, 2), { fly: [{ from: "ta", to: "tt", v: String(a), tone: "s1" }, { from: "tb", to: "tt", v: `−${b}`, tone: "wrong" }], punch: ["The combine must be associative: (x ⊕ y) ⊕ z = x ⊕ (y ⊕ z).", "+, ×, max, min are. − is not."] }));
  steps.push({ title: "Subtraction: the tree breaks it", say: `The tree groups items differently from the loop. Loop: ((8 − 3) − 2) − 1 = ${loopVals[3]}. Tree: (8 − 3) − (2 − 1) = ${a} − ${b} = ${treeTop}.`, frames: subFrames });
  // a linked list: reaching the middle walks n/2 links
  const n = 8, step = narrow ? 42 : 104, nw = narrow ? 30 : 64, ny = narrow ? 100 : 120;
  const list = (at: number, hops: number): Sh => {
    const sh: Sh = {};
    for (let i = 0; i < n; i++) {
      sh[`ln${i}`] = cell(4 + i * step, ny, nw, G.h, String(arr[i]), { tone: i === n / 2 ? "amber" : "ink", look: i === n / 2 ? "fill" : undefined, size: narrow ? 12 : 15 });
      if (i < n - 1) sh[`lx${i}`] = ln(4 + i * step + nw + 2, ny + G.h / 2, 4 + (i + 1) * step - 2, ny + G.h / 2, { tone: "faint", arrow: true });
    }
    sh.mid = txt(4 + (n / 2) * step + nw / 2, ny + G.h + 16, "middle", { size: G.fs, tone: "amber", bold: true });
    sh.head = txt(4 + nw / 2, ny + G.h + 16, "head", { size: G.fs, tone: "soft" });
    sh.ptr = cell(4 + at * step + nw / 2 - 14, ny - 46, 28, 28, "p", { tone: "accent", look: "solid", size: 13 });
    sh.ptrx = ln(4 + at * step + nw / 2, ny - 16, 4 + at * step + nw / 2, ny - 3, { tone: "accent", arrow: true });
    sh.hops = txt(G.W / 2, 22, `hops: ${hops}`, { size: G.fs + 3, bold: true, tone: hops === n / 2 ? "amber" : "accent", mono: true });
    return sh;
  };
  steps.push({
    title: "A linked list can't split fast", say: "To split, a task needs its middle. An array finds arr[mid] by index in one step; a list follows next from the head, n/2 times.",
    frames: [fr(list(0, 0)), ...Array.from({ length: n / 2 }, (_, k) => fr(list(k + 1, k + 1), { hold: 420, ...(k === n / 2 - 1 ? { punch: ["Arrays and balanced trees split at once.", "A linked list takes Θ(n) just to find its middle, so fork-join can't beat Θ(n) on it."] as [string, string] } : {}) }))],
  });
  return { w: G.W, h: Math.max(H, narrow ? 230 : 250), steps };
}

/* map: vector addition, then map, map, reduce */
function map(narrow: boolean): Board {
  const a = [3, 1, 4, 1, 5, 9, 2, 6], b = [2, 7, 1, 8, 2, 8, 1, 8], sum = a.map((x, i) => x + b[i]);
  const TT: Tone[] = ["s1", "s2", "s3", "amber"];
  const G = narrow ? { W: 340, H: 250, lx: 44, x0: 48, cw: 36, h: 32, fs: 10 } : { W: 860, H: 270, lx: 70, x0: 80, cw: 95, h: 40, fs: 13 };
  const task = (i: number) => Math.floor(i / 2);
  const vec = (filled: boolean): Sh => {
    const sh: Sh = {};
    for (let k = 0; k < 4; k++) sh[`t${k}`] = cell(G.x0 + 2 * k * G.cw + 3, 6, 2 * G.cw - 6, narrow ? 26 : 30, narrow ? rng(2 * k, 2 * k + 2) : `task ${rng(2 * k, 2 * k + 2)}`, { tone: TT[k], look: "fill", size: G.fs, bold: false });
    const ys = narrow ? [52, 96, 156] : [56, 106, 176];
    sh.la = label(G.lx, ys[0] + G.h / 2, "a", G.fs + 1); sh.lb = label(G.lx, ys[1] + G.h / 2, "b", G.fs + 1); sh.ls = label(G.lx, ys[2] + G.h / 2, "sum", G.fs + 1);
    Object.assign(sh, row("a", a, G.x0, ys[0], G.cw, G.h), row("b", b, G.x0, ys[1], G.cw, G.h));
    Object.assign(sh, row("s", filled ? sum : sum.map(() => null), G.x0, ys[2], G.cw, G.h, { idx: true, tone: (i) => TT[task(i)], look: () => "fill" }));
    return sh;
  };
  const words = ["map", "fork", "prefix", "sum", "array", "tree"], lens = words.map((w) => w.length), odd = lens.map((x) => (x % 2 ? x : 1)), prod = odd.reduce((x, y) => x * y, 1);
  const M = narrow ? { lx: 50, x0: 54, cw: 47, h: 32, ys: [10, 66, 122, 190], fs: 10 } : { lx: 100, x0: 110, cw: 118, h: 40, ys: [10, 76, 142, 214], fs: 13 };
  const mr = (stage: number): Sh => {
    const sh: Sh = {};
    const labs = narrow ? ["array", "length", "even→1", "×"] : ["array", "length", "even → 1", "reduce ×"];
    sh.m0 = label(M.lx, M.ys[0] + M.h / 2, labs[0], M.fs);
    Object.assign(sh, row("w", words, M.x0, M.ys[0], M.cw, M.h, { size: narrow ? 11 : 15 }));
    if (stage >= 1) { sh.m1 = label(M.lx, M.ys[1] + M.h / 2, labs[1], M.fs); Object.assign(sh, row("n", lens, M.x0, M.ys[1], M.cw, M.h, { tone: () => "s1", look: () => "fill" })); }
    if (stage >= 2) { sh.m2 = label(M.lx, M.ys[2] + M.h / 2, labs[2], M.fs); Object.assign(sh, row("o", odd, M.x0, M.ys[2], M.cw, M.h, { tone: (i) => (lens[i] % 2 ? "s1" : "faint"), look: () => "fill" })); }
    sh.m3 = label(M.lx, M.ys[3] + M.h / 2, labs[3], M.fs);
    sh.p = cell(M.x0 + 3 * M.cw - 50, M.ys[3], 100, M.h, stage >= 3 ? String(prod) : "", { tone: "right", look: stage >= 3 ? "solid" : "ghost" });
    return sh;
  };
  const steps: BStep[] = [
    {
      title: "Map: one answer per item", say: "Vector addition: each base case fills sum[i] = a[i] + b[i] for its own i, all at once. No two tasks share a slot, and compute() returns nothing: a RecursiveAction.",
      frames: [fr(vec(false)), fr(vec(true), { fly: sum.map((v, i) => ({ from: `a${i}`, to: `s${i}`, v: String(v), tone: TT[task(i)] })), punch: ["A map's output is the same size as its input, each slot from its own item."] })],
    },
    {
      title: "Map, map, then reduce", say: `Multiply the lengths of the odd-length strings: map each string to its length, map even lengths to 1, then reduce with ×: ${odd.join(" · ")} = ${prod}.`,
      frames: [
        fr(mr(0)),
        fr(mr(1), { fly: lens.map((v, i) => ({ from: `w${i}`, to: `n${i}`, v: String(v), tone: "s1" as Tone })) }),
        fr(mr(2), { fly: odd.map((v, i) => ({ from: `n${i}`, to: `o${i}`, v: String(v), tone: (lens[i] % 2 ? "s1" : "amber") as Tone })) }),
        fr(mr(3), { fly: odd.map((v, i) => ({ from: `o${i}`, to: "p", v: String(v), tone: "right" as Tone })), punch: ["Reduce: many items, one answer.", "Map and reduce are both fork-join, with a different base case and combine."] }),
      ],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* prefix sum: the loop, then two passes over a tree of halves */
function prefix(narrow: boolean): Board {
  const arr = [10, 16, 4, 18, 8, 2, 14, 9], run = sim().scan(arr), nodes = run.nodes, maxD = Math.max(...nodes.map((n) => n.depth));
  const G = narrow
    ? { W: 340, lx: 44, x0: 48, cw: 36, gap: 4, y0: 34, dy: 64, sh: 28, lh: 22, inY: 304, outY: 350, rh: 32, fs: 10, vs: 12, ls: 11 }
    : { W: 860, lx: 72, x0: 80, cw: 96, gap: 10, y0: 40, dy: 78, sh: 36, lh: 26, inY: 364, outY: 420, rh: 38, fs: 12, vs: 15, ls: 13 };
  const H = G.outY + G.rh + 22;
  type M = { tree: boolean; sum: Set<number>; left: Set<number>; out: (number | null)[]; outTone?: Tone };
  const box = (n: (typeof nodes)[number]) => ({ x: G.x0 + n.lo * G.cw + G.gap / 2, y: G.y0 + n.depth * G.dy, w: (n.hi - n.lo) * G.cw - G.gap });
  const draw = (m: M): Sh => {
    const sh: Sh = {};
    sh.k1 = cell(0, 4, narrow ? 14 : 16, narrow ? 14 : 16, "", { tone: "s1", look: "fill" });
    sh.k1t = txt(narrow ? 20 : 24, 12, narrow ? "sum (pass 1, up)" : "sum: pass 1, up", { anchor: "start", size: G.fs, tone: "soft" });
    sh.k2 = cell(narrow ? 170 : 230, 4, narrow ? 14 : 16, narrow ? 14 : 16, "", { tone: "s2", look: "fill" });
    sh.k2t = txt(narrow ? 190 : 254, 12, narrow ? "leftSum (pass 2)" : "leftSum: pass 2, down", { anchor: "start", size: G.fs, tone: "soft" });
    if (m.tree) {
      for (const n of nodes) if (n.parent != null) { const p = box(nodes[n.parent]), c = box(n); sh[`e${n.id}`] = ln(p.x + p.w / 2, p.y + G.sh + G.lh + 2, c.x + c.w / 2, c.y, { tone: "faint" }); }
      for (const n of nodes) {
        const b = box(n), s = m.sum.has(n.id), l = m.left.has(n.id), leaf = !n.kids.length;
        sh[`s${n.id}`] = cell(b.x, b.y, b.w, G.sh, s ? String(n.val) : "", { sub: narrow && leaf ? undefined : rng(n.lo, n.hi), tone: "s1", look: s ? "fill" : "ghost", size: G.vs });
        sh[`l${n.id}`] = cell(b.x + (narrow ? 0 : b.w * 0.2), b.y + G.sh + 2, narrow ? b.w : b.w * 0.6, G.lh, l ? String(n.from) : "", { tone: "s2", look: l ? "fill" : "ghost", size: G.ls });
      }
    }
    sh.lin = label(G.lx, G.inY + G.rh / 2, "input", G.fs + 1);
    sh.lout = label(G.lx, G.outY + G.rh / 2, "output", G.fs + 1);
    Object.assign(sh, row("in", arr, G.x0, G.inY, G.cw, G.rh, { gap: G.gap }));
    Object.assign(sh, row("o", m.out, G.x0, G.outY, G.cw, G.rh, { gap: G.gap, idx: true, tone: () => m.outTone, look: () => (m.outTone ? "fill" : undefined) }));
    return sh;
  };
  const blank = arr.map(() => null as number | null);
  // 1. the loop
  const loop: BFrame[] = [fr(draw({ tree: false, sum: new Set(), left: new Set(), out: blank }), { hold: 300 })];
  const seq = blank.slice();
  run.out.forEach((v, i) => {
    seq[i] = v;
    const fly: Fly[] = i ? [{ from: `o${i - 1}`, to: `o${i}`, v: String(run.out[i - 1]), tone: "ink" }, { from: `in${i}`, to: `o${i}`, v: String(arr[i]), tone: "ink" }] : [{ from: "in0", to: "o0", v: String(arr[0]), tone: "ink" }];
    loop.push(fr(draw({ tree: false, sum: new Set(), left: new Set(), out: seq.slice() }), { fly, ms: 480, hold: 120 }));
  });
  loop[loop.length - 1].s.punch = ["8 steps, each waiting for the one before.", "It looks impossible to do in parallel."];
  // 2. pass 1: sums, up
  const sum = new Set<number>(), up: BFrame[] = [fr(draw({ tree: true, sum: new Set(), left: new Set(), out: blank }))];
  for (let d = maxD; d >= 0; d--) {
    const level = nodes.filter((n) => n.depth === d);
    level.forEach((n) => sum.add(n.id));
    const fly: Fly[] = level.flatMap((n) => (n.kids.length ? n.kids.map((k) => ({ from: `s${k}`, to: `s${n.id}`, v: String(nodes[k].val), tone: "s1" as Tone })) : [{ from: `in${n.lo}`, to: `s${n.id}`, v: String(arr[n.lo]), tone: "s1" as Tone }]));
    up.push(fr(draw({ tree: true, sum: new Set(sum), left: new Set(), out: blank }), { fly, hold: 450 }));
  }
  const root = nodes[0], [rl, rr] = root.kids.map((k) => nodes[k]);
  // 3. pass 2: leftSum, down
  const left = new Set<number>([0]), down: BFrame[] = [fr(draw({ tree: true, sum, left: new Set(left), out: blank }), { hold: 500 })];
  for (let d = 1; d <= maxD; d++) {
    const level = nodes.filter((n) => n.depth === d);
    level.forEach((n) => left.add(n.id));
    const fly: Fly[] = level.flatMap((n) => {
      const p = nodes[n.parent!], sib = nodes[p.kids[0]];
      return n.isLeft ? [{ from: `l${p.id}`, to: `l${n.id}`, v: String(p.from), tone: "s2" as Tone }] : [{ from: `l${p.id}`, to: `l${n.id}`, v: String(p.from), tone: "s2" as Tone }, { from: `s${sib.id}`, to: `l${n.id}`, v: String(sib.val), tone: "s1" as Tone }];
    });
    down.push(fr(draw({ tree: true, sum, left: new Set(left), out: blank }), { fly, hold: 450 }));
  }
  // 4. output
  const leaves = nodes.filter((n) => !n.kids.length);
  const leaf56 = leaves.find((n) => n.lo === 5)!;
  const outFrame = fr(draw({ tree: true, sum, left, out: run.out, outTone: "right" }), {
    fly: leaves.flatMap((n) => [{ from: `l${n.id}`, to: `o${n.lo}`, v: String(n.from), tone: "s2" as Tone }, { from: `in${n.lo}`, to: `o${n.lo}`, v: String(arr[n.lo]), tone: "ink" as Tone }]),
    punch: ["2 passes of log n levels each, in place of n steps.", "Each pass is a fork-join over the tree."],
  });
  const steps: BStep[] = [
    { title: "The loop: each entry needs the one before", say: "output[i] = input[0] + … + input[i]. The loop computes output[i] = output[i−1] + input[i], one entry after another.", frames: loop },
    { title: "Pass 1, up: each node's sum", say: `Build a tree of halves. A leaf's sum is its item; a parent's sum = left.sum + right.sum. The root: ${rl.val} + ${rr.val} = ${root.val}.`, frames: up },
    { title: "Pass 2, down: each node's leftSum", say: `leftSum (Section 8's fromLeft) is the sum of everything left of the range. The root's is 0. A left child copies its parent's; a right child adds its left sibling's sum: [4, 8) gets ${root.from} + ${rl.val} = ${rr.from}.`, frames: down },
    { title: "Output: leftSum + input, all at once", say: `Every leaf at the same time: output[i] = leftSum + input[i]. For [5, 6): ${leaf56.from} + ${arr[5]} = ${run.out[5]}.`, frames: [outFrame] },
  ];
  return { w: G.W, h: H, steps };
}

/* pack: map to bits, prefix-sum the bits, write each kept item to output[bitsum − 1] */
function pack(narrow: boolean): Board {
  const arr = [10, 16, 4, 18, 8, 2, 14, 9], r = sim().pack(arr, "> 9");
  const G = narrow ? { W: 340, lx: 46, x0: 50, cw: 36, h: 32, ys: [26, 84, 142, 212], fs: 10 } : { W: 860, lx: 82, x0: 90, cw: 90, h: 40, ys: [34, 104, 174, 254], fs: 13 };
  const H = G.ys[3] + G.h + 26;
  const draw = (stage: number): Sh => {
    const sh: Sh = { test: txt(0, 10, "keep x > 9", { anchor: "start", size: G.fs + 2, bold: true, tone: "accent", mono: true }) };
    const keep = (i: number) => r.bits[i] === 1;
    sh.l0 = label(G.lx, G.ys[0] + G.h / 2, "input", G.fs + 1);
    Object.assign(sh, row("in", arr, G.x0, G.ys[0], G.cw, G.h, { idx: true, tone: (i) => (stage >= 1 && keep(i) ? "right" : undefined), look: (i) => (stage >= 1 && keep(i) ? "fill" : undefined), dim: (i) => stage >= 1 && !keep(i) }));
    if (stage >= 1) { sh.l1 = label(G.lx, G.ys[1] + G.h / 2, "bits", G.fs + 1); Object.assign(sh, row("b", r.bits, G.x0, G.ys[1], G.cw, G.h, { tone: (i) => (keep(i) ? "right" : "faint"), look: () => "fill" })); }
    if (stage >= 2) { sh.l2 = label(G.lx, G.ys[2] + G.h / 2, "bitsum", G.fs + 1); Object.assign(sh, row("c", r.bitsum, G.x0, G.ys[2], G.cw, G.h, { tone: (i) => (i === arr.length - 1 ? "amber" : "s1"), look: () => "fill" })); }
    if (stage >= 2.5) {
      sh.l3 = label(G.lx, G.ys[3] + G.h / 2, "output", G.fs + 1);
      Object.assign(sh, row("o", stage >= 3 ? r.out : r.out.map(() => null), G.x0, G.ys[3], G.cw, G.h, { idx: true, tone: () => "right", look: () => "fill" }));
    }
    return sh;
  };
  const kept = arr.map((_, i) => i).filter((i) => r.bits[i]);
  const i14 = arr.indexOf(14);
  const steps: BStep[] = [
    { title: "Keep only some, in order", say: "Pack (filter) makes a new array of the items that pass a test. In parallel, each kept item has to know its slot without counting one by one.", frames: [fr(draw(0))] },
    { title: "Map: a bit per item", say: "bits[i] = 1 if input[i] > 9, else 0. Every item at once.", frames: [fr(draw(1), { fly: arr.map((_, i) => ({ from: `in${i}`, to: `b${i}`, v: String(r.bits[i]), tone: (r.bits[i] ? "right" : "faint") as Tone })) })] },
    {
      title: "Prefix sum of the bits", say: `The two-pass prefix sum gives bitsum[i], the count of kept items up to i. The last, ${r.bitsum.at(-1)}, is the output's length.`,
      frames: [fr(draw(2), { fly: arr.map((_, i) => ({ from: `b${i}`, to: `c${i}`, v: String(r.bitsum[i]), tone: "s1" as Tone })) }), fr(draw(2.5))],
    },
    {
      title: "Map: output[bitsum[i] − 1] = input[i]", say: `Where bits[i] is 1, input[i] goes to output[bitsum[i] − 1], all at once. 14 has bitsum ${r.bitsum[i14]}, so it lands at output[${r.bitsum[i14] - 1}].`,
      frames: [fr(draw(3), { fly: kept.map((i) => ({ from: `in${i}`, to: `o${r.bitsum[i] - 1}`, v: String(arr[i]), tone: "right" as Tone })), punch: ["map → prefix sum → map, and each step is parallel."] })],
    },
  ];
  return { w: G.W, h: H, steps };
}

export const Cse332W8Boards = { threads, split, order, forkjoin, reduce, map, prefix, pack };
type BoardsApi = typeof Cse332W8Boards;
declare global { var Cse332W8Boards: BoardsApi }
globalThis.Cse332W8Boards = Cse332W8Boards;
