// Ground truth for site/cse332/midterm/: every computable official answer, recomputed here, and every solution
// picture matched against the real algorithm.
// 1. Every auto-graded part on the page has an expected value below that the page's grader accepts; the page's own
//    key is accepted; every misconception value is graded wrong.
// 2. Each exam's answers recomputed: loop and call counts from the exam's code, the tree-method sum, AVL inserts
//    (an independent textbook implementation), heap insert and deleteMax, Big-O classes of the given functions.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const G = require("../../../site/core/grader.js");
const SITE = new URL("../../../site/cse332/midterm/", import.meta.url);
const html = readFileSync(new URL("index.html", SITE), "utf8");

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };

/* ---------------------------------------------------------------- the page's answer specs */
const ctx = { window: {}, document: { querySelectorAll: () => [] } };
vm.runInNewContext(readFileSync(new URL("week.js", SITE), "utf8"), ctx);
const KEYS = ctx.window.WEEK.keys;
const attr = (tag, name) => { const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? (m[1] ?? m[2]).replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&") : undefined; };
const SPECS = new Map();
for (const task of html.split(/<article class="task[^"]*" data-id="/).slice(1)) {
  const id = task.slice(0, task.indexOf('"'));
  for (const [tag] of task.matchAll(/<div class="answer-spec"[^>]*>/g)) {
    const pid = `${id}.${attr(tag, "data-part")}`;
    const key = KEYS[pid] || {};
    const spec = { ...key, type: key.type || attr(tag, "data-grader"), answer: key.answer ?? attr(tag, "data-answer"), miscon: key.miscon || JSON.parse(attr(tag, "data-miscon") || "{}") };
    if (attr(tag, "data-points")) spec.points = JSON.parse(attr(tag, "data-points"));
    SPECS.set(pid, spec);
  }
}
const right = (pid, raw) => G.grade(SPECS.get(pid), String(raw)).status === "correct";

/* ---------------------------------------------------------------- shared models */
// binary trees as [key, left, right]; shapes as the page writes them: key(left,right), a leaf is just its key
const str = (t) => (!t ? "" : !t[1] && !t[2] ? String(t[0]) : `${t[0]}(${str(t[1])},${str(t[2])})`);
const hgt = (t) => (!t ? -1 : 1 + Math.max(hgt(t[1]), hgt(t[2])));
const size = (t) => (!t ? 0 : 1 + size(t[1]) + size(t[2]));
const keysOf = (t) => (!t ? [] : [...keysOf(t[1]), t[0], ...keysOf(t[2])]);
const bstIns = (t, k) => (!t ? [k, null, null] : k === t[0] ? t : k < t[0] ? [t[0], bstIns(t[1], k), t[2]] : [t[0], t[1], bstIns(t[2], k)]);
const bal = (t) => hgt(t[1]) - hgt(t[2]);
const rotR = (t) => [t[1][0], t[1][1], [t[0], t[1][2], t[2]]];
const rotL = (t) => [t[2][0], [t[0], t[1], t[2][1]], t[2][2]];
function avl(t, k, log = []) {
  if (!t) return [k, null, null];
  if (k === t[0]) return t;
  t = k < t[0] ? [t[0], avl(t[1], k, log), t[2]] : [t[0], t[1], avl(t[2], k, log)];
  const b = bal(t);
  if (b > 1) { if (bal(t[1]) > 0) { log.push("single"); return rotR(t); } log.push("double"); return rotR([t[0], rotL(t[1]), t[2]]); }
  if (b < -1) { if (bal(t[2]) < 0) { log.push("single"); return rotL(t); } log.push("double"); return rotL([t[0], t[1], rotR(t[2])]); }
  return t;
}
const parse = (s) => {
  let i = 0;
  const tree = () => {
    if (i >= s.length || s[i] === "," || s[i] === ")") return null;
    let j = i; while (j < s.length && !"(),".includes(s[j])) j++;
    const t = [Number(s.slice(i, j)), null, null]; i = j;
    if (s[i] === "(") { i++; t[1] = tree(); i++; t[2] = tree(); i++; }
    return t;
  };
  return tree();
};
const avlFrom = (start, keys) => { let t = start; const log = []; for (const k of keys) t = avl(t, k, log); return { t, log }; };
// heaps as arrays, 0-indexed; cmp(a, b) > 0 when a belongs above b
const heapOK = (a, cmp) => a.every((v, i) => i === 0 || cmp(a[(i - 1) >> 1], v) >= 0);
function heapInsert(a, x, cmp, states) {
  a = [...a, x]; let i = a.length - 1;
  states.push([...a]);
  while (i > 0 && cmp(a[i], a[(i - 1) >> 1]) > 0) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; states.push([...a]); }
  return a;
}
function heapDelete(a, cmp, states) {
  a = [...a]; a[0] = a.pop(); let i = 0;
  states.push([...a]);
  for (;;) {
    const l = 2 * i + 1, r = l + 1;
    let c = l;
    if (l >= a.length) break;
    if (r < a.length && cmp(a[r], a[l]) > 0) c = r;
    if (cmp(a[c], a[i]) <= 0) break;
    [a[i], a[c]] = [a[c], a[i]]; i = c; states.push([...a]);
  }
  return a;
}
const maxCmp = (x, y) => x - y, minCmp = (x, y) => y - x;
// a shape is a valid min heap: complete (level order with no gap) and every parent <= its children
function shapeIsMinHeap(s) {
  const at = new Map();
  const walk = (n, i) => { if (n) { at.set(i, n[0]); walk(n[1], 2 * i + 1); walk(n[2], 2 * i + 2); } };
  walk(parse(s), 0);
  const vals = Array.from({ length: Math.max(...at.keys()) + 1 }, (_, i) => at.get(i));
  return !vals.includes(undefined) && heapOK(vals, minCmp);
}
const arrIn = (arr) => html.includes(`data-arr="${arr.join(" ")}"`);
const heapIn = (arr) => html.includes(`data-heap="${arr.join(" ")}"`);
const shapeIn = (t) => html.includes(`data-shape="${typeof t === "string" ? t : str(t)}"`);
// growth: f(n) / g(n) stays within a factor `spread` across the sample, so f is Θ(g) on it
const flat = (f, g, ns, spread = 4) => { const r = ns.map((n) => f(n) / g(n)); return Math.max(...r) / Math.min(...r) < spread; };
const cls = (e) => G.parseAsym(e).cls;
const sameCls = (a, b) => G.clsCmp(cls(a), cls(b)) === 0;

const EXPECT = {};

/* ================================================================ 25au */
{
  const P = "cse332-mt-25au";
  // Q1
  Object.assign(EXPECT, { [`${P}-q1.a1`]: "high", [`${P}-q1.a2`]: "down", [`${P}-q1.e`]: "1", [`${P}-q1.h`]: "n" });
  ok(sameCls("n^0.0001 + log_10(n^10) + 3", "n^0.0001"), "25au Q1b: f(N) is in O(N^0.0001)");
  EXPECT[`${P}-q1.b`] = "N^0.0001";
  const lgSum = (N) => { let s = 0; for (let i = 1; i <= 2 ** N; i++) s += Math.log2(i); return s; };
  ok(flat(lgSum, (N) => N * 2 ** N, [8, 12, 16, 20], 1.5), "25au Q1c: 2^N AVL inserts cost Θ(N 2^N)");
  EXPECT[`${P}-q1.c`] = "N 2^N";
  ok(heapOK(Array(15).fill(1), minCmp), "25au Q1d: a min heap of fifteen 1s is valid, so level 3 can hold 1");
  EXPECT[`${P}-q1.d`] = "1";
  ok(sameCls("(3^n + n^20)^3", "27^n"), "25au Q1f: (3^N + N^20)^3 is in O(27^N)");
  EXPECT[`${P}-q1.f`] = "27^N";
  // deleteMax on a heap of m items swaps down at most floor(log2 m) levels; log N of them in a row
  const removeLog = (N) => { let s = 0; for (let k = 0; k < Math.floor(Math.log2(N)); k++) s += Math.floor(Math.log2(N - k)); return s; };
  ok(flat(removeLog, (N) => Math.log2(N) ** 2, [2 ** 10, 2 ** 15, 2 ** 20, 2 ** 25], 1.5), "25au Q1g: log N deleteMaxes cost Θ(log² N)");
  EXPECT[`${P}-q1.g`] = "(log N)^2";
  { let t = null; for (let k = 50; k >= 1; k--) t = bstIns(t, k); let d = 0, x = t; while (x && x[0] !== 2) { x = x[1]; d++; } ok(d === 48, "25au Q1h: in a 50-node chain the second smallest is 48 steps down, Θ(N)"); }
  ok(sameCls("log^2 n + log(log(n^2))", "log^2 n"), "25au Q1i: f(N) is in O(log² N)");
  EXPECT[`${P}-q1.i`] = "log^2 N";
  { const n = 2 ** 4; let leaves = 0; for (let i = 0; i < n; i++) if (2 * i + 1 >= n) leaves++; ok(leaves === 8, "25au Q1j: the smallest heap of height 4 has 16 nodes and 8 leaves"); EXPECT[`${P}-q1.j`] = String(leaves); }

  // Q2: the exam's code with a step counter
  const flip = (n) => { let c = 0; for (let i = 1; i < n; i *= 2) { let j = i; while (j < n) { c++; j += i; } } return c; };
  const mystery = (n) => (n < 100 ? n ** 3 + 1 : n < 5000 ? 1 : 1 + mystery(Math.floor(n / 2)) + mystery(Math.floor(n / 2)));
  const net = (n) => { if (n < 10000) return n + 1; let c = 0; for (let i = 1; i < n; i *= 3) { c++; if (i % 27 === 0) for (let s = 1; s <= n; s *= 3) c++; } return c; };
  const treeMystery = (n) => { let t = null, steps = 0; const ins = (k) => { let x = t; if (!x) { t = [k, null, null]; return; } for (;;) { steps++; const side = k < x[0] ? 1 : 2; if (!x[side]) { x[side] = [k, null, null]; return; } x = x[side]; } }; ins(0); for (let i = 1; i < n; i++) { ins(i); ins(-i); } return steps; };
  const big = [2 ** 16, 2 ** 18, 2 ** 20, 2 ** 22];
  ok(flat(flip, (n) => n, big, 1.2) && !flat(flip, (n) => n * Math.log2(n), big, 1.2), "25au Q2a: flipACoin is Θ(n)");
  ok(flat(mystery, (n) => n, big, 1.2), "25au Q2b: mystery is Θ(n)");
  ok(flat(net, (n) => Math.log2(n) ** 2, [3 ** 12, 3 ** 18, 3 ** 24, 3 ** 30], 1.5) && !flat(net, (n) => Math.log2(n), [3 ** 12, 3 ** 18, 3 ** 24, 3 ** 30], 1.5), "25au Q2c: calculateNetWorth is Θ(log² n)");
  ok(flat(treeMystery, (n) => n * n, [200, 400, 800, 1600], 1.2), "25au Q2d: treeMystery is Θ(n²)");
  Object.assign(EXPECT, { [`${P}-q2.a`]: "n", [`${P}-q2.b`]: "O(n)", [`${P}-q2.c`]: "log^2 n", [`${P}-q2.d`]: "n^2" });

  // Q3: the parts that are a fixed relation between two classes
  ok(G.relate("2^n", "n^1024").omega, "25au Q3f: 2^n is always Ω(n^1024)");
  ok(G.relate("n log n", "n^2").o, "25au Q3g: log(n^n) = n log n is always O(n²)");
  ok(!G.relate("n^2", "n^3").omega, "25au Q3c: Θ(n²) is never Ω(n³)");
  ok(!G.relate("n", "n^2").theta && G.relate("n", "n^2").o, "25au Q3e: an O(n) function is never Θ(n²)");
  // sometimes: one function that is and one that isn't (a: n vs log n; b: 1 vs n^2; d: n^2 vs n^3; h: f=n, g=n^2, h=n or n^3)
  ok(G.relate("log n", "log n").o && !G.relate("n log n", "log n").o, "25au Q3a: O(n log n) is sometimes O(log n)");
  ok(G.relate("1", "n").o && !G.relate("n^2", "n").o, "25au Q3b: Ω(1) is sometimes O(n)");
  ok(G.relate("n^2", "n^2").o && !G.relate("n^3", "n^2").o, "25au Q3d: Ω(n²) is sometimes O(n²)");
  ok(!G.relate("n^2", "n").o && G.relate("n^2", "n^3").o, "25au Q3h: f = g = n² with h = n fails, with h = n³ holds");
  Object.assign(EXPECT, Object.fromEntries([["a", "sometimes"], ["b", "sometimes"], ["c", "never"], ["d", "sometimes"], ["e", "never"], ["f", "always"], ["g", "always"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  // Q5: T(1) = 1, T(N) = 3T(N/4) + N, N = 4^k
  for (let k = 0; k <= 12; k++) {
    const N = 4 ** k;
    const T = (n) => (n === 1 ? 1 : 3 * T(n / 4) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 3 ** i * 4 ** (k - i); // (3/4)^i N at each level 0..k
    ok(T(N) === levels, `25au Q5: T(4^${k}) is the sum of (3/4)^i N over levels 0..log4 N`);
    ok(T(N) >= N && T(N) <= 4 * N, `25au Q5d: N <= T(4^${k}) <= 4N, so Θ(N)`);
  }
  Object.assign(EXPECT, { [`${P}-q5.b`]: "3^i*n/4^i", [`${P}-q5.c`]: "log_4(n)", [`${P}-q5.d`]: "N" });
  ok(right(`${P}-q5.c`, "log4 n") && right(`${P}-q5.c`, "LOG_4 N") && !right(`${P}-q5.c`, "log n"), "25au Q5c: log base 4 typed several ways is accepted, plain log n is not");
  for (const s of ["log(n)/log(4)", "log n / log 4", "(log n)/(log 4)", "ln(n)/ln(4)", "lg n/lg 4", "log_2 n / 2", "lg(n)/2", "log(n)/2"]) ok(right(`${P}-q5.c`, s), `25au Q5c: change of base ${s} equals log_4 n`);
  for (const s of ["log(n)/log(3)", "log n / 4", "log_2 n", "log_3 n"]) ok(!right(`${P}-q5.c`, s), `25au Q5c: ${s} is not log_4 n`);
  ok(G.grade(SPECS.get(`${P}-q5.c`), "log n").message === "The exam asks for the base: log₄ n.", "25au Q5c: plain log n is told the exam wants the base");
  ok(shapeIn("7(3(2,5),10)") && html.includes('data-levels="N|N/4|N/16" data-branch="3"'), "25au Q5a: the recursion tree is drawn with branching 3");

  // Q6: every key from -20 to 30 into 7(3(2,5),10)
  const start = parse("7(3(2,5),10)");
  const kind = (k) => (keysOf(start).includes(k) ? "present" : (avlFrom(start, [k]).log[0] || "none"));
  for (let k = -20; k <= 30; k++) {
    const want = kind(k);
    ok(right(`${P}-q6.a`, k) === (want === "double"), `25au Q6a: key ${k} (${want}) graded ${right(`${P}-q6.a`, k)}`);
    ok(right(`${P}-q6.b`, k) === (want === "single"), `25au Q6b: key ${k} (${want}) graded ${right(`${P}-q6.b`, k)}`);
    ok(right(`${P}-q6.c`, k) === (want === "none"), `25au Q6c: key ${k} (${want}) graded ${right(`${P}-q6.c`, k)}`);
  }
  // any integer at most 1, or 8, 9 and any integer from 11 up, however far out; just past a bound or not an integer is wrong
  for (const k of ["-10001", "-1000000", "−10001", "1"]) ok(right(`${P}-q6.b`, k), `25au Q6b: key ${k} causes a single rotation`);
  for (const k of ["2", "1.5", "0.5", "N/A"]) ok(!right(`${P}-q6.b`, k), `25au Q6b: ${k} is not an integer key at most 1`);
  for (const k of ["10001", "1000000", "11", "8", "9"]) ok(right(`${P}-q6.c`, k), `25au Q6c: key ${k} causes no rotation`);
  for (const k of ["10", "10.5", "11.5", "7", "N/A"]) ok(!right(`${P}-q6.c`, k), `25au Q6c: ${k} is wrong`);
  ok(shapeIn(bstIns(start, 4)) && shapeIn(avlFrom(start, [4]).t), "25au Q6a pictures: insert 4, then the double rotation");
  ok(avlFrom(start, [6]).log[0] === "double", "25au Q6a: 6 also causes a double rotation");
  ok(shapeIn(bstIns(start, 1)) && shapeIn(avlFrom(start, [1]).t), "25au Q6b pictures: insert 1, then the single rotation");
  ok(shapeIn(avlFrom(start, [11]).t), "25au Q6c picture: insert 11");
  const M = (h) => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1);
  ok(M(4) === 12 && size(start) === 5 && hgt(start) === 2, "25au Q6d: height 2 now; height 4 needs at least M(4) = 12 nodes, so at least 7 inserts");
  const seq = [8, 0, 12, 9, 11, 13, 14], grown = avlFrom(start, seq);
  ok(hgt(grown.t) === 4 && grown.log.length === 0 && shapeIn(grown.t), "25au Q6d: inserting 8, 0, 12, 9, 11, 13, 14 reaches height 4 with no rotation, as drawn");
  EXPECT[`${P}-q6.a`] = "6"; EXPECT[`${P}-q6.b`] = "-3"; EXPECT[`${P}-q6.c`] = "9"; EXPECT[`${P}-q6.d`] = String(12 - size(start));

  // Q7
  ok(!shapeIsMinHeap("1(3,2(4,10))") && !shapeIsMinHeap("1(2(4(8,),10),6(5,7))") && shapeIsMinHeap("1(2(4,10),3)"), "25au Q7a: invalid, invalid, valid");
  Object.assign(EXPECT, { [`${P}-q7.a1`]: "invalid", [`${P}-q7.a2`]: "invalid", [`${P}-q7.a3`]: "valid" });
  const H = [23, 16, 20, 5, 4, 18, 1];
  ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "25au Q7b: the given array is a max heap, drawn as an array (and as a tree in the solution)");
  const ins = [], del = [];
  const afterIns = heapInsert(H, 19, maxCmp, ins), afterDel = heapDelete(H, maxCmp, del);
  ok(ins.every((s) => arrIn(s) && heapIn(s)), "25au Q7b-i: every insert step is drawn as array and tree");
  ok(del.every((s) => arrIn(s) && heapIn(s)), "25au Q7b-ii: every deleteMax step is drawn as array and tree");
  EXPECT[`${P}-q7.b1`] = afterIns.join(", "); EXPECT[`${P}-q7.b2`] = afterDel.join(" ");
  ok(afterIns.join(" ") === "23 19 20 16 4 18 1 5" && afterDel.join(" ") === "20 16 18 5 4 1", "25au Q7b: the official arrays");
}

/* ================================================================ 25wi */
{
  const P = "cse332-mt-25wi";
  // Q1
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.d`]: "N", [`${P}-q1.f`]: "log N", [`${P}-q1.h`]: "N^2" });
  { const T = (n) => (n === 1 ? 1 : T(n - 1) + 1); ok([10, 100, 1000].every((n) => T(n) === n), "25wi Q1b: T(N) = N"); EXPECT[`${P}-q1.b`] = "N"; }
  ok([8, 1024, 2 ** 20].every((n) => 2 ** Math.log2(n) === n) && sameCls("n^2 + log n + n", "n^2"), "25wi Q1c: 2^(log N) = N, so f(N) is in O(N²)");
  EXPECT[`${P}-q1.c`] = "N^2";
  ok(sameCls("2n log(n^2) + n log(log(n))", "n log n"), "25wi Q1e: f(N) is in O(N log N)");
  EXPECT[`${P}-q1.e`] = "N log N";
  { const before = [50, 40, 30, 20, 10], steps = []; heapInsert(before, 5, maxCmp, steps); ok(steps.length === 1, "25wi Q1g: a key smaller than every key never moves up in a max heap: O(1)"); EXPECT[`${P}-q1.g`] = "1"; }
  ok(2 ** 5 === 32, "25wi Q1i: the smallest heap of height 5 is 31 full nodes plus one: 32");
  EXPECT[`${P}-q1.i`] = String((2 ** 5 - 1) + 1);
  { // smallest c with 2n^3 + 4 <= c n^3 for every n >= 1: the ratio (2n^3 + 4) / n^3 is largest at n = 1
    const need = Math.max(...Array.from({ length: 1000 }, (_, i) => (2 * (i + 1) ** 3 + 4) / (i + 1) ** 3));
    ok(need === 6, "25wi Q1j: with n0 = 1 the smallest c is 6"); EXPECT[`${P}-q1.j`] = String(need);
  }

  // Q2: the exam's code with a step counter
  const sunny = (n) => { let c = 0; for (let i = 1; i < n; i++) { for (let j = 1; j < n * n; j += n) c++; for (let k = 1; k < n * n * n; k = 2 * k) c++; } return c; };
  const snowy = (n) => { const q = [n]; let c = 0; while (q.length) { const v = q.shift(); c++; if (v > 1) q.push(Math.floor(v / 2), Math.floor(v / 2)); } return c; };
  const swim = (n) => { let c = 0; for (let i = 0; i < n; i += 2) { if (i % 2 === 1) for (let j = 0; j < n * n * n; j++) c++; else for (let j = 0; j < i; j++) c++; } return c; };
  const ski = (n) => { let c = 0; for (let i = 0; i < n * n; i++) { if (i % 10 === 0) for (let j = 0; j < i; j++) c++; } return c; };
  ok(flat(sunny, (n) => n * n, [256, 512, 1024, 2048], 1.5), "25wi Q2a: sunny is Θ(n²)");
  ok(flat(snowy, (n) => n, [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2), "25wi Q2b: snowy is Θ(n)");
  ok(flat(swim, (n) => n * n, [400, 800, 1600, 3200], 1.2), "25wi Q2c: swim is Θ(n²)");
  ok(flat(ski, (n) => n ** 4, [40, 80, 160, 240], 1.2), "25wi Q2d: ski is Θ(n⁴)");
  Object.assign(EXPECT, { [`${P}-q2.a`]: "n^2", [`${P}-q2.b`]: "n", [`${P}-q2.c`]: "n^2", [`${P}-q2.d`]: "n^4" });

  // Q3
  ok(G.relate("n", "n^2").o, "25wi Q3a/b: anything O(n) or Θ(n) is O(n²)");
  ok(G.relate("log n", "log n").o && !G.relate("n", "log n").o, "25wi Q3c: O(n) is sometimes O(log n)");
  ok(!G.relate("n", "n^2").omega, "25wi Q3d/g: an O(n) function is never Θ(n²) or Ω(n²)");
  // log(n^(1/log n)) = (1/log n) · log n = 1, so the hypothesis is just Ω(1)
  ok([4, 64, 1024].every((n) => Math.abs(Math.log2(n ** (1 / Math.log2(n))) - 1) < 1e-9), "25wi Q3e: log(n^(1/log n)) = 1");
  ok(G.relate("n", "n^(2/3)").omega && !G.relate("1", "n^(2/3)").omega, "25wi Q3e: an Ω(1) function is sometimes Ω(n^(2/3))");
  ok(G.relate("n", "n").omega && !G.relate("log n", "n").omega, "25wi Q3f: Ω(log n) is sometimes Ω(n)");
  ok(G.relate("n", "n").theta && !G.relate("n^2", "n").theta, "25wi Q3i: f = n, h = n with g = n or g = n²: g is sometimes Θ(h)");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "always"], ["c", "sometimes"], ["d", "never"], ["e", "sometimes"], ["f", "sometimes"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  // Q4: run fun; count its calls by branch
  { let elseRuns = 0, calls = 0; const memo = new Map();
    const fun = (n) => { calls++; if (n < 5) return n; if (memo.has(n)) return memo.get(n); let r; if (fun(Math.trunc(n / 2)) < 10) { fun(n - 3); r = fun(Math.trunc(n / 2)); } else { elseRuns++; r = fun(n - 7); } memo.set(n, r); return r; };
    const outs = Array.from({ length: 300 }, (_, n) => fun(n));
    ok(outs.every((v) => v < 5) && elseRuns === 0, "25wi Q4: fun always returns less than 5, so the loop branch never runs: T(n) = 2T(n/2) + T(n-3) + c1");
    ok(fun(5) < 5 && calls > 0, "25wi Q4: n = 5 already takes the recursive branch (the exam's line says n > 5)"); }

  // Q5: T(1) = 1, T(N) = 2T(N/3) + N^2, N = 3^k
  for (let k = 0; k <= 10; k++) {
    const N = 3 ** k, T = (n) => (n === 1 ? 1 : 2 * T(n / 3) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * 9 ** (k - i); // N^2 (2/9)^i at levels 0..k
    ok(T(N) === levels, `25wi Q5: T(3^${k}) is the sum of N²(2/9)^i over levels 0..log3 N`);
    ok(T(N) >= N * N && T(N) <= (9 / 7) * N * N, `25wi Q5d: N² <= T(3^${k}) <= 9N²/7, so Θ(N²)`);
  }
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*n^2/9^i", [`${P}-q5.c`]: "log_3(n)", [`${P}-q5.d`]: "N^2" });
  ok(right(`${P}-q5.c`, "log3 N") && !right(`${P}-q5.c`, "log_4 n"), "25wi Q5c: log base 3 accepted, base 4 not");
  for (const s of ["log(n)/log(3)", "log n / log 3", "(log n)/(log 3)", "ln(n)/ln(3)", "log_2 n / log_2 3", "log₃ n"]) ok(right(`${P}-q5.c`, s), `25wi Q5c: ${s} equals log_3 n`);
  for (const s of ["log(n)/log(4)", "log n / 2", "log n / 3"]) ok(!right(`${P}-q5.c`, s), `25wi Q5c: ${s} is not log_3 n`);
  ok(G.grade(SPECS.get(`${P}-q5.c`), "log(n)").message === "The exam asks for the base: log₃ n.", "25wi Q5c: plain log n is told the exam wants the base");

  // Q6: the heap 23 25 55 81 49 64 79 98 95 70 68
  const H = [23, 25, 55, 81, 49, 64, 79, 98, 95, 70, 68];
  ok(heapOK(H, minCmp) && !heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "25wi Q6a/b: a min heap, drawn as array and tree");
  EXPECT[`${P}-q6.a`] = "min";
  const after = (x) => heapInsert(H, x, minCmp, []);
  const parentOf = (a, v) => { const i = a.indexOf(v); return i > 0 ? a[(i - 1) >> 1] : null; };
  for (let x = -20; x <= 150; x++) {
    const a = after(x), steps = [];
    heapInsert(H, x, minCmp, steps);
    // i) some 70 is a child of 64; ii) 79's parent is not 55; iv) no swap at all
    const i70 = a.some((v, i) => v === 70 && i > 0 && a[(i - 1) >> 1] === 64);
    ok(right(`${P}-q6.c1`, x) === i70, `25wi Q6c-i: inserting ${x} ${i70 ? "makes" : "doesn't make"} 70 a child of 64`);
    ok(right(`${P}-q6.c2`, x) === (parentOf(a, 79) !== 55), `25wi Q6c-ii: inserting ${x}, 79's parent is ${parentOf(a, 79)}`);
    ok(right(`${P}-q6.c4`, x) === (steps.length === 1), `25wi Q6c-iv: inserting ${x} percolates ${steps.length - 1} times`);
    const kids49 = [1, 2].map((d) => a[2 * a.indexOf(49) + d]).filter((v) => v !== undefined).length;
    ok(kids49 === 2, `25wi Q6c-iii: after inserting ${x}, 49 still has two children`);
  }
  ok(right(`${P}-q6.c3`, "Impossible") && !right(`${P}-q6.c3`, "70"), "25wi Q6c-iii: impossible is the answer");
  // ii) any number below 55, iv) any number from 64 up: decimals too, and far out
  for (const x of ["54.5", "54.999", "-10001", "-4"]) ok(right(`${P}-q6.c2`, x), `25wi Q6c-ii: ${x} moves past 55`);
  for (const x of ["55", "55.001", "56", "impossible"]) ok(!right(`${P}-q6.c2`, x), `25wi Q6c-ii: ${x} does not move past 55`);
  for (const x of ["64", "64.5", "10001", "100"]) ok(right(`${P}-q6.c4`, x), `25wi Q6c-iv: ${x} stays put`);
  for (const x of ["63.999", "63.5", "-10001", "impossible"]) ok(!right(`${P}-q6.c4`, x), `25wi Q6c-iv: ${x} percolates up`);
  for (const [x, a] of [[54.5, after(54.5)], [64.5, after(64.5)]]) ok(parentOf(a, 79) !== 55 === (x < 55), `25wi Q6c: the model agrees about ${x}`);
  [[70, after(70)], [50, after(50)], [64, after(64)]].forEach(([x, a]) => ok(arrIn(a), `25wi Q6c: the array after inserting ${x} is drawn`));
  ok(heapIn(after(70)) && heapIn(after(50)), "25wi Q6c: the trees after inserting 70 and 50 are drawn");
  Object.assign(EXPECT, { [`${P}-q6.c1`]: "Insert(70)", [`${P}-q6.c2`]: "-4", [`${P}-q6.c3`]: "impossible", [`${P}-q6.c4`]: "100" });

  // Q7
  const start = parse("3(2,6(4,9))"), done = avlFrom(start, [5]);
  const pre = (t) => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  ok(done.log.length === 1 && done.log[0] === "double", "25wi Q7b: inserting 5 takes one double rotation");
  ok(shapeIn(bstIns(start, 5)) && shapeIn("3(2,4(,6(5,9)))") && shapeIn(done.t), "25wi Q7a: the insert, the official intermediate tree and the final tree are drawn");
  ok(str(rotL([3, [2, null, null], rotR(bstIns(start, 5)[2])])) === str(done.t) && str([3, [2, null, null], rotR(bstIns(start, 5)[2])]) === "3(2,4(,6(5,9)))", "25wi Q7a: right at 6 then left at 3 gives the final tree");
  EXPECT[`${P}-q7.a`] = pre(done.t).join(" "); EXPECT[`${P}-q7.b`] = "double";
  ok(!right(`${P}-q7.a`, pre(bstIns(start, 5)).join(" ")), "25wi Q7a: the unrotated tree is graded wrong");
  const M = (h) => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1), full = (h) => 2 ** (h + 1) - 1;
  ok([0, 1, 2, 3, 4, 5, 6].map(M).join(" ") === "1 2 4 7 12 20 33" && [0, 1, 2, 3, 4, 5, 6].map(full).join(" ") === "1 3 7 15 31 63 127", "25wi Q7: the official min/max node table");
  const minH = (n) => { let h = 0; while (full(h) < n) h++; return h; };
  const maxH = (n) => { let h = 0; while (M(h + 1) <= n) h++; return h; };
  let rm = 0; while (minH(21 - rm) === minH(21)) rm++;
  let addMin = 0; while (minH(21 + addMin) === minH(21)) addMin++;
  let addMax = 0; while (maxH(21 + addMax) === maxH(21)) addMax++;
  Object.assign(EXPECT, { [`${P}-q7.c`]: String(minH(21)), [`${P}-q7.d`]: String(rm), [`${P}-q7.e`]: String(addMin), [`${P}-q7.f`]: String(addMax) });
  ok(minH(21) === 4 && rm === 6 && addMin === 11 && addMax === 12 && maxH(21) === 5, "25wi Q7c-f: 4, 6, 11, 12 (and the maximum height is 5)");
}

/* ---------------------------------------------------------------- 1. every auto part: expected value, own key, miscons */
for (const [pid, spec] of SPECS) {
  if (spec.type === "self") continue;
  ok(pid in EXPECT, `${pid}: no expected value in verify.mjs`);
  if (pid in EXPECT) ok(G.grade(spec, EXPECT[pid]).status === "correct", `${pid}: the computed answer ${EXPECT[pid]} is not accepted`);
  const own = String(spec.answer).split("|")[0];
  ok(G.grade(spec, own).status === "correct", `${pid}: its own key ${own} is not accepted`);
  for (const wrong of Object.keys(spec.miscon || {})) ok(G.grade(spec, wrong).status === "incorrect", `${pid}: misconception value ${wrong} is accepted`);
}
for (const pid of Object.keys(EXPECT)) ok(SPECS.has(pid), `${pid}: expected here but not on the page`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
