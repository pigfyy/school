// Ground truth for every computed answer on site/cse332/w08/ (Lectures 18 and 19, Section 8).
// 1. Java: java/Par.java runs the lecture's Thread and ForkJoin code, the lecture's prefix sum and pack, and Section 8's
//    official solution code (materials/cse332/w08/forkjoin-solution/), whose own tests must all pass.
// 2. Every stepper and picture on the page is replayed from sim.ts and compared with Java and with plain loops written
//    here; every narrated sum and min is rechecked.
// 3. Every auto-graded key has an expected value computed here; choices and traps are backed by a computation below.
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { Cse332ParSim as Sim } from "../../../site/cse332/w08/sim.ts";
import type { Dag, FjOpts, ScanDir, ScanOp } from "../../../site/cse332/w08/sim.ts";
import { Cse332W8Boards as Scenes } from "../../../site/cse332/w08/scenes.ts";
import type { Shape } from "../../../site/core/board.ts";
import { arithmetic, fail, ok, pageKeys, pass, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const root = `${here}../../../`;
const html = readFileSync(`${root}site/cse332/w08/index.html`, "utf8");
const weekTs = readFileSync(`${root}site/cse332/w08/week.ts`, "utf8");
const nums = (s: string) => s.trim().split(/[\s,]+/).filter(Boolean).map(Number);
const attr = (tag: string, name: string) => new RegExp(`${name}="([^"]*)"`).exec(tag)?.[1];
const yn = (b: boolean) => (b ? "yes" : "no");
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

/* ---------------------------------------------------------------- 1. Java */
const dir = mkdtempSync(`${tmpdir()}/w08-java-`);
cpSync(`${here}java/Par.java`, `${dir}/Par.java`);
const SOL = ["LessThan7", "CountStrs", "Parity", "PowMod", "SecondSmallest"];
for (const f of SOL) { cpSync(`${root}materials/cse332/w08/forkjoin-solution/${f}.java`, `${dir}/${f}.java`); cpSync(`${root}materials/cse332/w08/forkjoin-solution/Test${f}.java`, `${dir}/Test${f}.java`); }
// javac isn't on PATH on this machine (JRE-only install); the jdk.compiler module is present
execFileSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", "-d", "out", "Par.java", ...SOL.flatMap((f) => [`${f}.java`, `Test${f}.java`])], { cwd: dir, stdio: "pipe" });
const J = Object.fromEntries(execFileSync("java", ["-cp", "out", "Par"], { cwd: dir }).toString().trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
for (const f of SOL) {
  const res = execFileSync("java", ["-cp", "out", `Test${f}`], { cwd: dir }).toString().trim().split("\n");
  ok(res.length >= 2 && res.every((l) => l === "Passed!"), `Section 8's Test${f} passes against the official solution`);
}
const fjJava = (key: string) => { const [threads, total, ...ranges] = J[key].split(" "); return { threads: Number(threads), total: Number(total), ranges: Object.fromEntries(ranges.map((r) => [r.split(":")[0], Number(r.split(":")[1])])) }; };

/* ---------------------------------------------------------------- 2. every stepper and picture on the page */
// independent references
const scanRef = (arr: number[], op: ScanOp, d: ScanDir) => {
  const f = (a: number, b: number) => (op === "sum" ? a + b : Math.min(a, b)), id = op === "sum" ? 0 : Infinity;
  return arr.map((_, i) => (d === "left" ? arr.slice(0, i + 1) : arr.slice(i)).reduce(f, id));
};
const outside = (arr: number[], lo: number, hi: number, op: ScanOp, d: ScanDir) => (d === "left" ? arr.slice(0, lo) : arr.slice(hi)).reduce((a, b) => (op === "sum" ? a + b : Math.min(a, b)), op === "sum" ? 0 : Infinity);
// the lecture's graph of a ForkJoin sum of n items (n a power of 2, halved to single items): a divide node per inner
// node, a base case per item, a combine node per inner node; work counts the nodes, span is the longest path (brute force)
function fjGraph(n: number) {
  const edges: [string, string][] = [];
  const go = (lo: number, hi: number): [string, string] => { // returns [entry, exit]
    if (hi - lo === 1) return [`b${lo}`, `b${lo}`];
    const mid = (lo + hi) / 2, l = go(lo, mid), r = go(mid, hi), d = `d${lo}_${hi}`, c = `c${lo}_${hi}`;
    edges.push([d, l[0]], [d, r[0]], [l[1], c], [r[1], c]);
    return [d, c];
  };
  const [start] = go(0, n), nodes = new Set(edges.flat());
  const longest = (id: string): number => 1 + Math.max(0, ...edges.filter(([a]) => a === id).map(([, b]) => longest(b)));
  return { work: nodes.size, span: longest(start), divide: [...nodes].filter((x) => x[0] === "d").length };
}
const amdahl = (S10: number, P: number) => 10 * P / (S10 * P + (10 - S10)); // S = S10 / 10
const ss = (xs: number[]) => xs.slice().sort((a, b) => a - b);
const N = (t: string) => (t === "∞" ? Infinity : Number(t.replace("−", "-")));
function checkSay(say: string, where: string) {
  arithmetic(say, where);
  for (const m of say.matchAll(/min\((−?\d+|∞), (−?\d+|∞)\) = (−?\d+|∞)/g)) ok(Math.min(N(m[1]), N(m[2])) === N(m[3]), `${where}: ${m[0]}`);
  for (const m of say.matchAll(/mid = (\d+) \+ (\d+)\/2 = (\d+)/g)) ok(Number(m[1]) + Math.floor(Number(m[2]) / 2) === Number(m[3]), `${where}: ${m[0]}`);
  for (const m of say.matchAll(/(\d+) (≤|>|<|≥) (\d+) items/g)) { const a = Number(m[1]), b = Number(m[3]); ok({ "≤": a <= b, ">": a > b, "<": a < b, "≥": a >= b }[m[2]], `${where}: ${m[0]}`); }
}

const fjOpts = (tag: string): FjOpts => ({ cutoff: Number(attr(tag, "data-cutoff") || 2), base: (attr(tag, "data-base") || "le") as FjOpts["base"], spawn: (attr(tag, "data-spawn") || "one") as FjOpts["spawn"], kind: (attr(tag, "data-kind") || "sum") as FjOpts["kind"] });
for (const m of html.matchAll(/<div class="fj-(?:step|pic)"[^>]*>/g)) {
  const arr = nums(attr(m[0], "data-arr")!), o = fjOpts(m[0]), r = Sim.forkJoin(arr, o), at = attr(m[0], "data-at"), where = `fork-join ${sp(arr)} ${JSON.stringify(o)}`;
  if (at) ok(Number(at) < r.steps.length, `${where}: step ${at} exists`);
  const leafVal = (xs: number[]) => (o.kind === "lt7" ? xs.filter((x) => x < 7).length : sum(xs));
  ok(r.total === leafVal(arr), `${where}: returns ${leafVal(arr)}`);
  for (const t of r.tasks) ok(t.sum === leafVal(arr.slice(t.lo, t.hi)), `${where}: [${t.lo}, ${t.hi}) returns ${t.sum}`);
  // the leaves tile the array; threads = base cases when one half is forked, = tasks when both are
  const leaves = r.tasks.filter((t) => t.leaf).sort((a, b) => a.lo - b.lo);
  ok(leaves.every((t, i) => t.lo === (i ? leaves[i - 1].hi : 0)) && leaves.at(-1)!.hi === arr.length, `${where}: the base cases cover the array once`);
  ok(r.threads === (o.spawn === "one" ? leaves.length : r.tasks.length), `${where}: ${r.threads} threads`);
  ok(r.tasks.filter((t) => !t.leaf).every((t) => r.tasks[t.kids[1]].thread === (o.spawn === "one" ? t.thread : r.tasks[t.kids[1]].thread) && r.tasks[t.kids[0]].thread !== t.thread), `${where}: the forked half gets a new thread`);
  // against the real code: Section's SumTask (≤) for sum runs, the lecture's Thread version (<) for 1..n arrays
  if (o.base === "lt") { const jv = J[`dc.${arr.length}.${o.cutoff}.${o.spawn}`]; if (jv) ok(Number(jv.split(" ")[0]) === r.threads, `${where}: the lecture's Thread code makes ${r.threads} threads`); }
  const final = r.steps.at(-1)!;
  ok(r.tasks.every((t) => final.state[t.id].s === "done" && final.state[t.id].v === t.sum), `${where}: every task ends done with its answer`);
  r.steps.forEach((st, i) => checkSay(st.say, `${where} step ${i}`));
}
// the section's picture and its thread numbers: [0,4) T2, [0,2) T3, [4,6) T4, the rest T1 or T2
{
  const r = Sim.forkJoin([4, 2, 10, 0, 1, 5, 7, 8], { cutoff: 2, base: "le", spawn: "one" }), th = Object.fromEntries(r.tasks.map((t) => [`${t.lo},${t.hi}`, t.thread]));
  ok(th["0,4"] === 2 && th["0,2"] === 3 && th["4,6"] === 4 && th["2,4"] === 2 && th["4,8"] === 1 && th["6,8"] === 1, "Section 8's thread picture: T2 [0,4), T3 [0,2), T2 [2,4), T4 [4,6), T1 [4,8) and [6,8)");
  const jv = fjJava("fj.s8");
  ok(jv.threads === 4 && jv.total === 37 && r.tasks.every((t) => jv.ranges[`${t.lo},${t.hi}`] === t.sum), "Section 8's SumTask in Java: 4 threads, 37, every range's sum");
}
for (const [key, arr, cut] of [["fj.s8c1", [4, 2, 10, 0, 1, 5, 7, 8], 1], ["fj.p4", [6, 1, 3, 8, 2, 7, 5, 4], 2], ["fj.six1", [21, 7, 6, 8, 17, 1], 1]] as const) {
  const jv = fjJava(key), r = Sim.forkJoin([...arr], { cutoff: cut, base: "le", spawn: "one" });
  ok(jv.threads === r.threads && jv.total === r.total && r.tasks.every((t) => jv.ranges[`${t.lo},${t.hi}`] === t.sum), `${key}: Java's SumTask matches the sim (${r.threads} threads, ${r.total})`);
}
ok(J["lt7.2"] === String(Sim.forkJoin([21, 7, 6, 8, 17, 1], { cutoff: 2, base: "le", spawn: "one", kind: "lt7" }).total), "LessThan7: the official solution and the stepper both give 2");
ok(Sim.LT7_CODE.every((ln) => !ln.trim() || readFileSync(`${root}materials/cse332/w08/forkjoin-solution/LessThan7.java`, "utf8").includes(ln.trim())), "the LessThan7 code on the page is the solution's, line for line");

{ // the four-thread scene's array, against the lecture's code
  const arr = [5, 8, 2, 9, 4, 1, 6, 3], last = Sim.quarters(arr).at(-1)!, jv = J[`quarters.${arr.length}`].split(" ");
  ok(last.lanes.every((l, i) => jv[i] === `${l.lo},${l.hi},${l.ans}`) && last.ans === sum(arr) && jv.at(-1) === String(sum(arr)), `four threads on ${sp(arr)}: the lecture's code gives the same ranges and sums`);
}

// the timeline scene's orders: parallel exactly when every half handed off is started (or run) before the first join
const SCHED: Record<string, number> = {};
for (const o of ["start L,start R,join L,join R", "start L,join L,start R,join R", "start L,start R,join R,join L", "start L,run R,join L", "start L,join L,run R"]) {
  const order = o.split(",") as Parameters<typeof Sim.schedule>[0], r = Sim.schedule(order);
  const firstJoin = order.findIndex((x) => x.startsWith("join")), startsBefore = order.slice(0, firstJoin).filter((x) => /start|fork|run|compute/.test(x)).length;
  ok(r.total === (startsBefore === 2 ? 1 : 2) && r.at.length === order.length && r.at.at(-1) === r.total, `order ${o}: done at time ${r.total}`);
  SCHED[o] = r.total;
}

for (const m of html.matchAll(/<div class="pp-(?:step|pic)"[^>]*>/g)) {
  const arr = nums(attr(m[0], "data-arr")!), variants = (attr(m[0], "data-variants") || `${attr(m[0], "data-op") || "sum"} ${attr(m[0], "data-dir") || "left"}`).split("|");
  for (const v of variants) {
    const [op, d] = v.split(" ") as [ScanOp, ScanDir], r = Sim.scan(arr, op, d), where = `${v} scan of ${sp(arr)}`, at = attr(m[0], "data-at");
    if (at) ok(Number(at) < r.steps.length, `${where}: step ${at} exists`);
    ok(sp(r.out) === sp(scanRef(arr, op, d)), `${where}: output ${sp(r.out)}`);
    for (const nd of r.nodes) {
      const own = arr.slice(nd.lo, nd.hi).reduce((a, b) => (op === "sum" ? a + b : Math.min(a, b)), op === "sum" ? 0 : Infinity);
      ok(nd.val === own && nd.from === outside(arr, nd.lo, nd.hi, op, d), `${where}: [${nd.lo}, ${nd.hi}) holds ${nd.val} and ${nd.from}`);
    }
    if (op === "sum" && d === "left") {
      const jt = J[`tree.${arr.join("_")}`];
      if (jt) ok(r.nodes.every((nd) => jt.includes(`[${nd.lo},${nd.hi}):${nd.val}/${nd.from}`)) && J[`prefix.${arr.join("_")}`] === sp(r.out), `${where}: the lecture's BuildTreeTask and CompleteTree give the same tree and output`);
    }
    r.steps.forEach((st, i) => checkSay(st.say, `${where} step ${i}`));
  }
}

const PACK_TEST: Record<string, (x: number) => boolean> = { "> 9": (x) => x > 9, "< 10": (x) => x < 10, "> 10": (x) => x > 10 };
const JPACK: Record<string, string> = { "10 16 4 18 8 2 14 9": "pack.lec", "7 12 3 15 9 20 1 11": "pack.p19", "12 5 -8 34 6 10 2 7": "pack.s8" };
for (const m of html.matchAll(/<div class="pk-(?:step|pic)"[^>]*>/g)) {
  const arr = nums(attr(m[0], "data-arr")!), test = attr(m[0], "data-test")!.replace("&gt;", ">").replace("&lt;", "<"), r = Sim.pack(arr, test), keep = PACK_TEST[test];
  ok(sp(r.out) === sp(arr.filter(keep)) && sp(r.bitsum) === sp(scanRef(arr.map((x) => (keep(x) ? 1 : 0)), "sum", "left")), `pack ${sp(arr)} with x ${test}: ${sp(r.out)}`);
  ok(J[JPACK[sp(arr)]] === sp(r.out), `pack ${sp(arr)}: the lecture's parallelPack agrees`);
  r.steps.forEach((st, i) => checkSay(st.say, `pack ${sp(arr)} step ${i}`));
}

/* ---------------------------------------------------------------- the lectures' animated scenes, at both widths */
// every narrated sum, every flight's two ends, every shape inside the picture and every value inside its box (JetBrains
// Mono advances 0.6em; Public Sans averages under 0.55em); then each scene's numbers, read off its own shapes
const onPage = [...html.matchAll(/<div class="scene" data-scene="([^"]+)"/g)].map((m) => m[1]).sort();
ok(sp(onPage) === sp(Object.keys(Scenes).sort()), `every scene is on a page, once: ${sp(onPage)}`);
function fits(s: Shape, w: number, h: number, where: string) {
  const inside = (x0: number, y0: number, x1: number, y1: number) => x0 >= -1 && y0 >= -1 && x1 <= w + 1 && y1 <= h + 1;
  if (s.t === "cell") {
    const size = s.size ?? Math.min(16, s.h * 0.42);
    ok(inside(s.x, s.y, s.x + s.w, s.y + s.h), `${where}: inside the picture`);
    if (s.v) ok(s.v.length * size * 0.6 <= s.w - 2, `${where}: "${s.v}" fits its box`);
    if (s.sub) ok(s.sub.length * Math.max(9, size * 0.66) * 0.6 <= s.w - 2, `${where}: "${s.sub}" fits its box`);
  } else if (s.t === "code") {
    const size = s.size ?? 13;
    ok(inside(s.x, s.y, s.x + s.w, s.y + size * 1.55 * s.lines.length + size), `${where}: inside the picture`);
    ok(Math.max(...s.lines.map((l) => l.length)) * size * 0.6 + 12 <= s.w, `${where}: every code line fits`);
  } else if (s.t === "line") ok(inside(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.max(s.x1, s.x2), Math.max(s.y1, s.y2)), `${where}: inside the picture`);
  else {
    const size = s.size ?? 14, tw = s.v.length * size * (s.mono ? 0.6 : 0.55), x0 = s.anchor === "start" ? s.x : s.anchor === "end" ? s.x - tw : s.x - tw / 2;
    ok(inside(x0, s.y - size / 2, x0 + tw, s.y + size / 2), `${where}: "${s.v}" inside the picture`);
  }
}
const v = (sh: Record<string, Shape>, id: string) => { const s = sh[id]; return s && (s.t === "cell" || s.t === "text") ? s.v ?? "" : ""; };
const vals = (sh: Record<string, Shape>, p: string) => Object.keys(sh).filter((id) => new RegExp(`^${p}\\d+$`).test(id)).sort((a, b) => Number(a.slice(p.length)) - Number(b.slice(p.length))).map((id) => Number(v(sh, id).replace("−", "-")));
const S8 = allPaths(Sim.DAGS.s8);
for (const [name, build] of Object.entries(Scenes)) for (const narrow of [false, true]) {
  const b = build(narrow), where = `scene ${name}${narrow ? " (phone)" : ""}`;
  let before: Record<string, Shape> = {};
  b.steps.forEach((st, k) => st.frames.forEach((f, i) => {
    const at = `${where} step ${k + 1}.${i + 1}`;
    checkSay(f.s.say ?? st.say ?? "", at);
    for (const [id, s] of Object.entries(f.s.shapes)) fits(s, b.w, b.h, `${at} ${id}`);
    for (const fl of f.fly || []) ok((fl.from in before || fl.from in f.s.shapes) && (fl.to in f.s.shapes || fl.to in before), `${at}: a flight ${fl.from} → ${fl.to} has both ends`);
    before = f.s.shapes;
  }));
  const end = (k: number) => b.steps[k].frames.at(-1)!.s.shapes;
  if (name === "threads") ok(v(end(3), "main") === String(sum(vals(end(3), "a"))), `${where}: main ends with the array's sum`);
  if (name === "split") {
    ok(v(end(4), "n0") === String(sum(vals(end(4), "a"))), `${where}: the top returns the sum`);
    ok(v(end(2), "count") === `${J["dc.8.2.both"].split(" ")[0]} threads` && v(end(3), "count") === `${J["dc.8.2.one"].split(" ")[0]} threads`, `${where}: 15 and 8 threads, as the lecture's Thread code makes`);
  }
  if (name === "forkjoin") ok(v(end(4), "n0") === String(fjJava("fj.s8").total) && v(end(4), "count") === `${fjJava("fj.s8").threads} threads`, `${where}: Section 8's SumTask in Java returns the same and makes as many threads`);
  if (name === "reduce") {
    const leaves = (sh: Record<string, Shape>) => Object.entries(sh).filter(([id, s]) => /^n\d+$/.test(id) && s.t === "cell" && s.look !== "fill" && s.look !== "ghost" && s.tone !== "right").map(([id]) => Number(v(sh, id)));
    ok(v(end(0), "n0") === String(sum(leaves(end(0)))) && v(end(1), "n0") === String(Math.max(...leaves(end(1)))), `${where}: the tree's top is the sum, then the max`);
    ok(v(end(2), "lv3") === String(((8 - 3) - 2) - 1) && v(end(2), "tt") === String((8 - 3) - (2 - 1)), `${where}: subtraction gives 2 by loop and 4 by tree`);
  }
  if (name === "map") {
    const a = vals(end(0), "a"), bb = vals(end(0), "b");
    ok(sp(vals(end(0), "s")) === sp(a.map((x, i) => x + bb[i])), `${where}: sum[i] = a[i] + b[i]`);
    const words = Object.keys(end(1)).filter((id) => /^w\d+$/.test(id)).map((id) => v(end(1), id));
    ok(v(end(1), "p") === String(words.map((w) => (w.length % 2 ? w.length : 1)).reduce((x, y) => x * y, 1)), `${where}: the odd lengths' product`);
  }
  if (name === "prefix") {
    const input = vals(end(0), "in");
    ok(sp(vals(end(0), "o")) === sp(scanRef(input, "sum", "left")) && sp(vals(end(3), "o")) === sp(scanRef(input, "sum", "left")), `${where}: the loop and the two passes both give the prefix sums`);
    ok(J[`prefix.${input.join("_")}`] === sp(vals(end(3), "o")), `${where}: the lecture's prefix-sum code agrees`);
  }
  if (name === "pack") {
    const input = vals(end(3), "in");
    ok(sp(vals(end(3), "o")) === sp(input.filter((x) => x > 9)) && J["pack.lec"] === sp(vals(end(3), "o")), `${where}: the output is the items over 9, as the lecture's parallelPack gives`);
  }
  if (name === "lt7") ok(v(end(3), "n0") === J["lt7.2"] && vals(end(3), "a").filter((x) => x < 7).length === Number(J["lt7.2"]), `${where}: the top returns 2, as the official LessThan7 does`);
  if (name === "combine") {
    const par = (xs: number[]) => xs.filter((x) => x % 2 === 0).length % 2 === 0;
    ok(v(end(0), "cE") === J["parity.ex"] && J["parity.ex"] === String(par(vals(end(0), "a"))), `${where}: Parity on [1, 7, 4, 3, 6] is true, as the official solution says`);
    const a2 = vals(end(1), "a"), [l2, r2] = [a2.slice(0, a2.length / 2), a2.slice(a2.length / 2)];
    ok(v(end(1), "cA") === String(par(l2) && par(r2)) && v(end(1), "cE") === String(par(a2)) && v(end(1), "cA") !== v(end(1), "cE"), `${where}: && gives ${par(l2) && par(r2)}, == gives the true answer ${par(a2)}`);
    ok(v(end(3), "w2") === J["ss.ex"] && J["ss.ex"] === String(ss(vals(end(3), "a"))[1]), `${where}: the second smallest is 2, as the official SecondSmallest returns`);
  }
  if (name === "variants") {
    const input = vals(end(0), "in");
    ok(sp(vals(end(0), "o")) === sp(scanRef(input, "sum", "left")) && sp(vals(end(1), "o")) === sp(scanRef(input, "sum", "right")) && sp(vals(end(2), "o")) === sp(scanRef(input, "min", "left")), `${where}: prefix sum, suffix sum and prefix min outputs`);
  }
  if (name === "taskgraph") {
    ok(v(end(1), "wk") === String(S8.work) && v(end(2), "sp") === String(S8.span), `${where}: work ${S8.work} and span ${S8.span}, by brute force`);
    ok(sp([0, 1, 2, 3].map((i) => v(end(3), `ax${i}`))) === sp([1, 4, 8, Infinity].map((P) => `${Number((P === Infinity ? 5 : amdahl(2, P)).toFixed(2))}×`)), `${where}: Amdahl at S = 0.2: 1, 2.5, 3.33, 5`);
  }
  if (name === "fjdag") {
    const g = fjGraph(8), all = Object.keys(end(2)).filter((id) => /^[dbc]\d+$/.test(id)), lit = all.filter((id) => (end(2)[id] as { tone?: string }).tone === "right");
    ok(all.length === g.work && lit.length === g.span, `${where}: ${g.work} nodes of work, a longest path of ${g.span}`);
  }
  if (name === "speedup") {
    ok([1, 2, 3, 6, 12].every((P, i) => v(end(0), `ax${i}`).replace("≈ ", "").startsWith(`${Math.round(33 + 67 / P)} s`)), `${where}: the lecture's T_P = 33 + 67/P: 100, 67, 55, 44, 39`);
    ok(1 / (0.0061 + 0.9939 / 256) >= 100 && 1 / (0.0062 + 0.9938 / 256) < 100 && v(end(2), "ax2").endsWith("100×"), `${where}: 256 processors give 100× only when S ≤ 0.0061`);
  }
}

// work and span: every path from a source to a sink, brute force (a function declaration, so the scene checks above can use it)
function allPaths(dag: Dag) {
  const out = (id: string) => dag.edges.filter(([a]) => a === id).map(([, b]) => b);
  const sources = dag.nodes.filter((n) => !dag.edges.some(([, b]) => b === n.id)).map((n) => n.id);
  const paths: string[][] = [];
  const walk = (p: string[]) => { const nx = out(p.at(-1)!); if (!nx.length) paths.push(p); nx.forEach((x) => walk([...p, x])); };
  sources.forEach((s) => walk([s]));
  const w = (p: string[]) => sum(p.map((id) => dag.nodes.find((n) => n.id === id)!.w));
  return { paths, w, span: Math.max(...paths.map(w)), work: sum(dag.nodes.map((n) => n.w)) };
}
for (const m of html.matchAll(/<div class="dag" data-dag="([^"]+)"/g)) {
  const dag = Sim.DAGS[m[1]], ws = Sim.workSpan(dag), ref = allPaths(dag);
  ok(dag && ws.work === ref.work && ws.span === ref.span && ref.w(ws.path) === ws.span, `task graph ${m[1]}: work ${ws.work}, span ${ws.span} along ${ws.path.join(" → ")}`);
}
const P8 = allPaths(Sim.DAGS.p8);
ok(S8.work === 13 && S8.span === 7, "Section 8 problem 3d: work 13, span 7 (official)");
ok(sp(S8.paths.map(S8.w).sort((a, b) => a - b)) === "4 4 7 7", "problem 3d's chains weigh 7, 7, 4, 4 (T1 T2 T5, T1 T3 T5, T1 T3 T6, T1 T4 T7)");
ok(sp(P8.paths.map((p) => `${p.join("")}:${P8.w(p)}`).sort()) === sp(["ABDG:7", "ABEG:11", "ACEG:9", "ACFG:6"]), "the made-up graph's chains: ABEG 11, ACEG 9, ABDG 7, ACFG 6");
{ // T6 grows from 1 to 4: the span stays 7
  const g: Dag = { ...Sim.DAGS.s8, nodes: Sim.DAGS.s8.nodes.map((n) => (n.id === "T6" ? { ...n, w: 4 } : n)) };
  ok(allPaths(g).span === 7, "T6 at 4: the span is still 7, a tie");
}

/* ---------------------------------------------------------------- Amdahl's law, in exact fractions (tenths) */
ok(amdahl(2, 4) === 2.5 && Math.abs(amdahl(2, 8) - 10 / 3) < 1e-12 && Math.abs(amdahl(2, 1e9) - 5) < 1e-6, "Amdahl, S = 0.2: 2.5 with 4, 10/3 with 8, toward 5");
ok(amdahl(2, 1e12) < 6 && amdahl(0, 8) === 2 * amdahl(0, 4) && amdahl(2, 8) < 2 * amdahl(2, 4), "no speedup of 6 at S = 0.2; doubling P doubles only at S = 0");

/* ---------------------------------------------------------------- 3. expected values */
const lec = Sim.scan([10, 16, 4, 18, 8, 2, 14, 9]), p19 = Sim.scan([3, 1, 4, 1, 5, 9, 2, 6]);
const w8 = [8, 9, 6, 3, 2, 5, 7, 4], s8p = Sim.scan(w8), s8s = Sim.scan(w8, "sum", "right"), s8m = Sim.scan(w8, "min");
const node = (r: ReturnType<typeof Sim.scan>, lo: number, hi: number) => r.nodes.find((n) => n.lo === lo && n.hi === hi)!;
const changed = Sim.scan([10, 16, 5, 18, 8, 2, 14, 9]).out.filter((x, i) => x !== lec.out[i]).length;
const lecPack = Sim.pack([10, 16, 4, 18, 8, 2, 14, 9], "> 9"), p19Pack = Sim.pack([7, 12, 3, 15, 9, 20, 1, 11], "> 10"), s8Pack = Sim.pack([12, 5, -8, 34, 6, 10, 2, 7], "< 10");
const q10 = Sim.quarters([3, 1, 4, 1, 5, 9, 2, 6, 5, 3]).at(-1)!.lanes;
const dc16 = (spawn: "one" | "both") => Sim.forkJoin(Array.from({ length: 16 }, (_, i) => i + 1), { cutoff: 3, base: "lt", spawn });
const p4 = Sim.forkJoin([6, 1, 3, 8, 2, 7, 5, 4], { cutoff: 2, base: "le", spawn: "one" });
const assocSame = (f: (a: number, b: number) => number) => [[8, 3, 2, 1], [8, 0, 0, 0], [1, 2, 3, 4], [5, -2, 7, 0]].every(([a, b, c, d]) => f(f(f(a, b), c), d) === f(f(a, b), f(c, d)));
const EXPECT: Record<string, string> = {
  "cse332-w8-l18-qc-k": String(Math.floor(8 / 3)),
  "cse332-w8-l18-qc-cut3": String(Sim.forkJoin([3, 1, 4, 1, 5, 9, 2, 6], { cutoff: 3, base: "lt", spawn: "one" }).threads),
  "cse332-w8-l18-qc-uneven": String(Math.max(3, 2)),
  "cse332-w8-l18-qc-cut1": String(Sim.forkJoin([4, 2, 10, 0, 1, 5, 7, 8], { cutoff: 1, base: "le", spawn: "one" }).threads),
  "cse332-w8-l18-quarters.lo": String(q10[1].lo),
  "cse332-w8-l18-quarters.hi": String(q10[1].hi),
  "cse332-w8-l18-quarters.ans": String(q10[1].ans),
  "cse332-w8-l18-quarters.n2": String(q10[2].hi - q10[2].lo),
  "cse332-w8-l18-count.leaves": String(dc16("one").tasks.filter((t) => t.leaf).length),
  "cse332-w8-l18-count.both": String(dc16("both").threads),
  "cse332-w8-l18-count.one": String(dc16("one").threads),
  "cse332-w8-l18-orders.a": SCHED["start L,join L,start R,join R"] === 2 ? "seq" : "par",
  "cse332-w8-l18-orders.b": SCHED["start L,start R,join R,join L"] === 1 ? "par" : "seq",
  "cse332-w8-l18-orders.c": Sim.schedule(["fork L", "join L", "compute R"]).total === 2 ? "seq" : "par",
  "cse332-w8-l18-orders.d": Sim.schedule(["fork L", "compute R", "join L"]).total === 1 ? "par" : "seq",
  "cse332-w8-l18-fj.threads": String(p4.threads),
  "cse332-w8-l18-fj.who": p4.tasks.find((t) => t.lo === 6 && t.hi === 8)!.thread === 1 ? "first" : "new",
  "cse332-w8-l18-fj.r48": String(p4.tasks.find((t) => t.lo === 4 && t.hi === 8)!.sum),
  "cse332-w8-l18-fj.total": String(p4.total),
  "cse332-w8-l18-trap-run.p": "never",
  "cse332-w8-l18-trap-nojoin.p": "sometimes",
  "cse332-w8-l18-trap-leaves.p": "always",
  "cse332-w8-l18-trap-cutoff.p": "sometimes",
  "cse332-w8-l19-qc-min": "Integer.MAX_VALUE",
  "cse332-w8-l19-qc-start0": J["max.neg0"],
  "cse332-w8-l19-qc-zero": String([3, 4, 6, 3, 5, 4].map((x) => (x % 2 ? x : 0)).reduce((a, b) => a * b, 1)),
  "cse332-w8-l19-qc-change": String(changed),
  "cse332-w8-l19-qc-18": String(lecPack.bitsum[3] - 1),
  "cse332-w8-l19-assoc.max": yn(assocSame(Math.max)),
  "cse332-w8-l19-assoc.prod": yn(assocSame((a, b) => a * b)),
  "cse332-w8-l19-assoc.sub": yn(assocSame((a, b) => a - b)),
  "cse332-w8-l19-assoc.avg": yn(assocSame((a, b) => (a + b) / 2)),
  "cse332-w8-l19-odd.even": "1",
  "cse332-w8-l19-odd.prod": String(["heap", "sort", "graph", "fork", "map"].map((s) => (s.length % 2 ? s.length : 1)).reduce((a, b) => a * b, 1)),
  "cse332-w8-l19-prefix.root": String(node(p19, 0, 8).val),
  "cse332-w8-l19-prefix.r48": String(node(p19, 4, 8).from),
  "cse332-w8-l19-prefix.r68": String(node(p19, 6, 8).from),
  "cse332-w8-l19-prefix.o6": String(p19.out[6]),
  "cse332-w8-l19-pack.len": String(p19Pack.out.length),
  "cse332-w8-l19-pack.b5": String(p19Pack.bitsum[5]),
  "cse332-w8-l19-pack.at20": String(p19Pack.out.indexOf(20)),
  "cse332-w8-l19-trap-same.p": "sometimes",
  "cse332-w8-l19-trap-right.p": "sometimes",
  "cse332-w8-l19-trap-len.p": "always",
  "cse332-w8-l19-trap-list.p": "never",
  "cse332-w8-s8-qc-lt7cut1": J["fj.six1"].split(" ")[0],
  "cse332-w8-s8-qc-two": String(ss([1, 6, 3, 4])[1]),
  "cse332-w8-s8-qc-suffroot": String(node(s8s, 0, 4).from),
  "cse332-w8-s8-qc-inf": "5",
  "cse332-w8-s8-countstrs.threads": String(Sim.forkJoin([0, 0, 0, 0, 0, 0], { cutoff: 2, base: "le", spawn: "one" }).threads),
  "cse332-w8-s8-countstrs.right": J["cs.right"],
  "cse332-w8-s8-countstrs.eq": "equals",
  "cse332-w8-s8-parity.left": J["parity.left"],
  "cse332-w8-s8-parity.right": J["parity.right"],
  "cse332-w8-s8-parity.whole": J["parity.whole"],
  "cse332-w8-s8-second.s1": J["ss.halves"].split(" ").map((p) => Number(p.split(",")[0])).reduce((a, b) => Math.min(a, b)).toString(),
  "cse332-w8-s8-second.s2": J["ss.whole"],
  "cse332-w8-s8-prefix.r48": String(node(s8p, 4, 8).from),
  "cse332-w8-s8-prefix.o5": String(s8p.out[5]),
  "cse332-w8-s8-suffix.leftrule": "add",
  "cse332-w8-s8-suffix.rightrule": "same",
  "cse332-w8-s8-suffix.o2": String(s8s.out[2]),
  "cse332-w8-s8-min.r48": String(node(s8m, 4, 8).from),
  "cse332-w8-s8-min.o5": String(s8m.out[5]),
  "cse332-w8-s8-pack.len": String(s8Pack.out.length),
  "cse332-w8-s8-pack.b4": String(s8Pack.bitsum[4]),
  "cse332-w8-s8-pack.o2": String(s8Pack.out[2]),
  "cse332-w8-s8-dag.work": String(P8.work),
  "cse332-w8-s8-dag.span": String(P8.span),
  "cse332-w8-s8-amdahl.p4": String(amdahl(2, 4)),
  "cse332-w8-s8-amdahl.p8": "b",
  "cse332-w8-s8-amdahl.pinf": "5",
  "cse332-w8-s8-trap-span.p": "never",
  "cse332-w8-s8-trap-double.p": "sometimes",
  "cse332-w8-s8-trap-six.p": "never",
  "cse332-w8-s8-trap-le.p": "always",
  "cse332-w8-l20-qc-work16": String(fjGraph(16).work),
  "cse332-w8-l20-qc-span16": String(fjGraph(16).span),
  "cse332-w8-l20-qc-quarter": String(1 / 0.25),
  "cse332-w8-l20-qc-t3": String(25 + 75 / 3),
  "cse332-w8-l20-dag32.divide": String(fjGraph(32).divide),
  "cse332-w8-l20-dag32.work": String(fjGraph(32).work),
  "cse332-w8-l20-dag32.span": String(fjGraph(32).span),
  "cse332-w8-l20-bounds.par": String(1200 / 30),
  "cse332-w8-l20-bounds.t8": String(Math.max(1200 / 8, 30)),
  "cse332-w8-l20-bounds.t100": String(Math.max(1200 / 100, 30)),
  "cse332-w8-l20-quarter.t5": String(25 + 75 / 5),
  "cse332-w8-l20-quarter.s5": String(100 / (25 + 75 / 5)),
  "cse332-w8-l20-quarter.max": String(1 / 0.25),
  "cse332-w8-l20-future.s": Math.abs((64 / 50 - 1) / 63 - 0.0044) < 0.0001 ? "b" : "?",
  "cse332-w8-l20-future.s1": [32, 39, 64].map((x) => Math.abs(x - 1 / (0.01 + 0.99 / 64))).indexOf(Math.min(...[32, 39, 64].map((x) => Math.abs(x - 1 / (0.01 + 0.99 / 64))))) === 1 ? "b" : "?",
  "cse332-w8-l20-trap-below.p": "never",
  "cse332-w8-l20-trap-halves.p": "sometimes",
  "cse332-w8-l20-trap-par.p": "always",
};
const { keys, mcs } = pageKeys(html, weekTs, EXPECT);

/* ---------------------------------------------------------------- 4. the reasons behind choices, traps and misconceptions */
{
  // Lecture 18
  ok(sum([5, 8, 2, 9, 4, 1, 6, 3]) === 38, "four-thread example sums to 38 (the near-miss pair's number)");
  ok(J["dc.8.2.both"] === "15 36" && J["dc.8.2.one"] === "8 36", "the lecture's 15 threads (start both) and 8 (start one, run the other) on 8 items");
  ok(J["dc.8.3.both"].startsWith("7 ") && J["dc.8.3.one"].startsWith("4 "), "cutoff 3 on 8 items: 4 threads, 7 if both start (misconception 7)");
  ok(J["dc.16.3.both"].startsWith("15 ") && J["dc.16.3.one"].startsWith("8 ") && J["dc.16.2.one"].startsWith("16 "), "16 items, cutoff 3: 15 and 8 threads; cutoff 2 would give 16 base cases (misconception 16)");
  ok(fjJava("fj.s8c1").threads === 8 && Sim.forkJoin([4, 2, 10, 0, 1, 5, 7, 8], { cutoff: 2, base: "lt", spawn: "one" }).threads === 8, "≤ 1 and < 2 give the same 8 threads; ≤ 2 gives 4");
  ok(q10[1].lo === 2 && 10 / 4 === 2.5 && q10[1].hi === 5 && sum([4, 1]) === 5 && sum([4, 1, 5, 9]) === 19, "ten items: thread 1 is [2, 5) (not 2.5); misconceptions 5 (hi included wrongly short) and 19 (hi included)");
  ok(Math.ceil(8 / 3) === 3, "k = 3: rounding up gives the misconception 3");
  ok(p4.tasks.find((t) => t.lo === 6 && t.hi === 8)!.sum === 9 && Sim.forkJoin([6, 1, 3, 8, 2, 7, 5, 4], { cutoff: 2, base: "le", spawn: "both" }).threads === 7, "SumTask practice: [6, 8) alone is 9 (misconception), both-start would make 7 threads");
  ok(Sim.schedule(["start L", "run R", "join L"]).total === 1 && Sim.schedule(["start L", "join L", "run R"]).total === 2 && Sim.schedule(["start L", "start R", "join L", "join R"]).total === 1, "orders: start-run-join 1, join moved up 2, start-start-join-join 1");
  ok(Sim.forkJoin([1], { cutoff: 2, base: "le", spawn: "one" }).threads === 1, "one item: 1 base case, 1 thread");
  // Lecture 19
  ok(J["max.neg"] === "-2" && J["max.neg0"] === "0", "MaxTask on [−5, −2, −9]: −2 from MIN_VALUE, 0 from a start of 0");
  ok((((8 - 3) - 2) - 1) === 2 && ((8 - 3) - (2 - 1)) === 4 && ((8 + 3) + 2) + 1 === 14 && (8 + 3) + (2 + 1) === 14, "the subtraction near miss: 2 against 4; sum 14 both ways");
  ok([3, 4, 6, 3, 5, 4].map((x) => (x % 2 ? x : 1)).reduce((a, b) => a * b, 1) === 45 && sp(["map", "fork", "prefix", "sum", "array", "tree"].map((s) => s.length)) === "3 4 6 3 5 4", "odd-length example: lengths 3 4 6 3 5 4, product 45");
  ok(changed === 6 && J["prefix.10_16_5_18_8_2_14_9"].split(" ").filter((x, i) => x !== lec.out[i].toString()).length === 6, "changing input[2] changes outputs 2 to 7");
  ok(node(lec, 5, 6).from === 56 && lec.out[4] === 56 && lec.out[5] === 58, "leaf [5, 6): fromLeft 56 = output[4]; output[5] is 58");
  ok(lecPack.bitsum[3] === 3 && sp(lecPack.out) === "10 16 18 14", "18 has bitsum 3, lands at output[2]");
  ok(p19Pack.bitsum[5] === 3 && p19Pack.out[2] === 20 && sp(p19Pack.bits) === "0 1 0 1 0 1 0 1", "pack practice: bits as in the hint; 20 at output[2]");
  ok(node(p19, 0, 4).val === 9 && node(p19, 4, 6).val === 14 && p19.out[5] === 23, "prefix practice hints: [0, 4) is 9, [4, 6) is 14");
  { const r = Sim.scan([0, 0, 5, 7]); ok(node(r, 2, 4).from === node(r, 0, 4).from, "[0, 0, 5, 7]: right child [2, 4) has its parent's fromLeft"); }
  ok(Sim.pack([1, 2, 3], "> 9").out.length === 0, "pack keeping nothing: length 0");
  // Section 8
  ok(J["mid"] === "4,4" && J["k3"] === "2", "mid for lo 3, hi 6 is 4 both ways");
  ok(J["lt7.1"] === "2" && J["fj.six1"].startsWith("6 "), "LessThan7 with cutoff 1: still 2, and 6 threads");
  ok(J["cs.total"] === "3", "CountStrs on the whole array: 3 (the misconception)");
  ok(J["parity.ex"] === "true" && (false && false) === false, "Parity: [1, 7, 4, 3, 6] is true; && on false, false gives false (the near miss)");
  ok(J["ss.ex"] === "2" && J["ss.halves"] === "4,6 5,7" && J["ss.qc"] === "3", "SecondSmallest: [5,1,7 | 3,2,9] gives 2; the practice halves are (4, 6) and (5, 7); 1, 6 | 3, 4 gives 3");
  ok(J["powmod"] === "1 4 1 4 1", "PowMod on [1, 7, 4, 3, 6] with p = 2, m = 5: [1, 4, 1, 4, 1] (the solution's comment)");
  ok(sum([8, 9, 6, 3]) === 26 && node(s8s, 0, 4).from === sum([2, 5, 7, 4]) && node(s8s, 0, 4).val === 26 && sum([2, 5, 7, 4]) === 18, "worksheet: [0, 4) sums to 26 (misconception), its fromRight is 18");
  ok(s8s.out[2] === 27 && s8s.out[3] === 21 && s8p.out[4] === 28, "suffix output[2] = 27 (output[3] = 21); prefix output[4] = 28");
  ok(Math.min(Infinity, 3) === 3 && node(s8m, 0, 4).val === 3, "min tree: [4, 8)'s fromLeft = min(∞, 3)");
  ok(sp(s8Pack.bits) === "0 1 1 0 1 0 1 1" && s8Pack.out[1] === -8, "worksheet 2: bits as in the hint; output[1] is −8 (the misconception for output[2])");
  ok([8, 9].includes(allPaths(Sim.DAGS.p8).paths.map(P8.w).sort((a, b) => b - a)[1]) || P8.paths.map(P8.w).includes(9), "the made-up graph has a chain of 9 (misconception)");
  ok(amdahl(2, 4) === 2.5 && 1 / (0.2 + 0.8) === 1 && 4 * 1 === 4, "misconception 4: dividing everything by P");
}

{ // Lecture 20
  ok(fjGraph(8).work === 22 && fjGraph(8).span === 7 && fjGraph(32).work === 94 && fjGraph(32).span === 11, "ForkJoin sum graphs: 8 items 22 nodes, span 7; 32 items 94, span 11");
  const Smax = (64 / 50 - 1) / 63;
  ok(Math.abs(Smax - 4 / 900) < 1e-12 && Math.abs(1 / (Smax + (1 - Smax) / 64) - 50) < 1e-9, "64 processors, 50×: S = 0.28/63 = 4/900 ≈ 0.0044");
  ok(Math.abs((256 / 100 - 1) / 255 - 0.006118) < 1e-6, "the lecture's 256 processors, 100×: S ≤ 0.0061");
  ok(fjGraph(16).work - 15 === 31 && fjGraph(16).span === 9, "misconceptions: 31 leaves out the combines");
}

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
