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
    const spec = { type: key.type || attr(tag, "data-grader"), answer: key.answer ?? attr(tag, "data-answer"), miscon: key.miscon || JSON.parse(attr(tag, "data-miscon") || "{}") };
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
  ok(right(`${P}-q6.b`, -10000) && right(`${P}-q6.c`, 10000), "25au Q6: keys far out are accepted too");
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
  ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "25au Q7b: the given array is a max heap, drawn as array and tree");
  const ins = [], del = [];
  const afterIns = heapInsert(H, 19, maxCmp, ins), afterDel = heapDelete(H, maxCmp, del);
  ok(ins.every((s) => arrIn(s) && heapIn(s)), "25au Q7b-i: every insert step is drawn as array and tree");
  ok(del.every((s) => arrIn(s) && heapIn(s)), "25au Q7b-ii: every deleteMax step is drawn as array and tree");
  EXPECT[`${P}-q7.b1`] = afterIns.join(", "); EXPECT[`${P}-q7.b2`] = afterDel.join(" ");
  ok(afterIns.join(" ") === "23 19 20 16 4 18 1 5" && afterDel.join(" ") === "20 16 18 5 4 1", "25au Q7b: the official arrays");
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
