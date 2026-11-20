// Ground truth for site/cse332/midterm/: every computable official answer, recomputed here, and every solution
// picture matched against the real algorithm.
// 1. Every auto-graded part on the page has an expected value below that the page's grader accepts; the page's own
//    key is accepted; every misconception value is graded wrong.
// 2. Each exam's answers recomputed: loop and call counts from the exam's code, the tree-method sum, AVL inserts
//    (an independent textbook implementation), heap insert and deleteMax, Big-O classes of the given functions.
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { weekConfig } from "../../week-config.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import type { AnswerSpec, AnswerType, Q } from "../../../site/core/grader.ts";
const SITE = new URL("../../../site/cse332/midterm/", import.meta.url);
const html = readFileSync(new URL("index.html", SITE), "utf8");

let pass = 0, fail = 0;
const ok = (cond: unknown, msg: string) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };

/* ---------------------------------------------------------------- the page's answer specs */
const WEEK = weekConfig(new URL("week.ts", SITE), { document: { querySelectorAll: () => [] }, window: { Cse332Exam: { prepare: () => {} } } });
const KEYS = WEEK.keys!;
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? (m[1] ?? m[2]).replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&") : undefined; };
const SPECS = new Map<string, AnswerSpec>();
for (const task of html.split(/<article class="task[^"]*" data-id="/).slice(1)) {
  const id = task.slice(0, task.indexOf('"'));
  for (const [tag] of task.matchAll(/<div class="answer-spec"[^>]*>/g)) {
    const pid = `${id}.${attr(tag, "data-part")}`;
    const key: AnswerSpec = KEYS[pid] || {};
    const spec: AnswerSpec = { ...key, type: (key.type || attr(tag, "data-grader")) as AnswerType, answer: (key.answer ?? attr(tag, "data-answer"))!, miscon: key.miscon || JSON.parse(attr(tag, "data-miscon") || "{}") };
    if (attr(tag, "data-points")) spec.points = JSON.parse(attr(tag, "data-points")!);
    SPECS.set(pid, spec);
  }
}
const right = (pid: string, raw: unknown) => G.grade(SPECS.get(pid)!, String(raw)).status === "correct";

/* ---------------------------------------------------------------- shared models */
// binary trees as [key, left, right]; shapes as the page writes them: key(left,right), a leaf is just its key
/** A binary tree node: [key, left, right], a missing child null. */
type Node = [key: number, left: Node | null, right: Node | null];
/** A node of a singly linked list. */
type ListNode = { v: number; next: ListNode | null };
/** A node of a doubly linked list, and the list by its two ends. */
type DNode = { v: number; prev: DNode | null; next: DNode | null };
type DList = { head: DNode | null; tail: DNode | null };
const str = (t: Node | null): string => (!t ? "" : !t[1] && !t[2] ? String(t[0]) : `${t[0]}(${str(t[1])},${str(t[2])})`);
const hgt = (t: Node | null): number => (!t ? -1 : 1 + Math.max(hgt(t[1]), hgt(t[2])));
const size = (t: Node | null): number => (!t ? 0 : 1 + size(t[1]) + size(t[2]));
const keysOf = (t: Node | null): number[] => (!t ? [] : [...keysOf(t[1]), t[0], ...keysOf(t[2])]);
const bstIns = (t: Node | null, k: number): Node => (!t ? [k, null, null] : k === t[0] ? t : k < t[0] ? [t[0], bstIns(t[1], k), t[2]] : [t[0], t[1], bstIns(t[2], k)]);
const bal = (t: Node) => hgt(t[1]) - hgt(t[2]);
const rotR = (t: Node): Node => [t[1]![0], t[1]![1], [t[0], t[1]![2], t[2]]];
const rotL = (t: Node): Node => [t[2]![0], [t[0], t[1], t[2]![1]], t[2]![2]];
function avl(t: Node | null, k: number, log: string[] = []): Node {
  if (!t) return [k, null, null];
  if (k === t[0]) return t;
  t = k < t[0] ? [t[0], avl(t[1], k, log), t[2]] : [t[0], t[1], avl(t[2], k, log)];
  const b = bal(t);
  if (b > 1) { if (bal(t[1]!) > 0) { log.push("single"); return rotR(t); } log.push("double"); return rotR([t[0], rotL(t[1]!), t[2]]); }
  if (b < -1) { if (bal(t[2]!) < 0) { log.push("single"); return rotL(t); } log.push("double"); return rotL([t[0], t[1], rotR(t[2]!)]); }
  return t;
}
const parse = (s: string) => {
  let i = 0;
  const tree = (): Node | null => {
    if (i >= s.length || s[i] === "," || s[i] === ")") return null;
    let j = i; while (j < s.length && !"(),".includes(s[j])) j++;
    const t: Node = [Number(s.slice(i, j)), null, null]; i = j;
    if (s[i] === "(") { i++; t[1] = tree(); i++; t[2] = tree(); i++; }
    return t;
  };
  return tree();
};
const avlFrom = (start: Node | null, keys: number[]) => { let t = start; const log: string[] = []; for (const k of keys) t = avl(t, k, log); return { t, log }; };
// heaps as arrays, 0-indexed; cmp(a, b) > 0 when a belongs above b
type Cmp = (a: number, b: number) => number;
const heapOK = (a: number[], cmp: Cmp) => a.every((v, i: number) => i === 0 || cmp(a[(i - 1) >> 1], v) >= 0);
function heapInsert(a: number[], x: number, cmp: Cmp, states: number[][]) {
  a = [...a, x]; let i = a.length - 1;
  states.push([...a]);
  while (i > 0 && cmp(a[i], a[(i - 1) >> 1]) > 0) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; states.push([...a]); }
  return a;
}
function heapDelete(a: number[], cmp: Cmp, states: number[][]) {
  a = [...a]; a[0] = a.pop()!; let i = 0;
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
const maxCmp = (x: number, y: number) => x - y, minCmp = (x: number, y: number) => y - x;
// a shape is a valid min heap: complete (level order with no gap) and every parent <= its children
function shapeIsMinHeap(s: string) {
  const at = new Map<number, number>();
  const walk = (n: Node | null, i: number): void => { if (n) { at.set(i, n[0]); walk(n[1], 2 * i + 1); walk(n[2], 2 * i + 2); } };
  walk(parse(s), 0);
  const vals = Array.from({ length: Math.max(...at.keys()) + 1 }, (_, i) => at.get(i));
  return !vals.includes(undefined) && heapOK(vals as number[], minCmp);
}
const arrIn = (arr: unknown[]) => html.includes(`data-arr="${arr.join(" ")}"`);
const heapIn = (arr: unknown[]) => html.includes(`data-heap="${arr.join(" ")}"`);
const shapeIn = (t: string | Node | null) => html.includes(`data-shape="${typeof t === "string" ? t : str(t)}"`);
// growth: f(n) / g(n) stays within a factor `spread` across the sample, so f is Θ(g) on it
const flat = (f: (n: number) => number, g: (n: number) => number, ns: number[], spread = 4) => { const r = ns.map((n) => f(n) / g(n)); return Math.max(...r) / Math.min(...r) < spread; };
const cls = (e: string) => G.parseAsym(e).cls;
const sameCls = (a: string, b: string) => G.clsCmp(cls(a)!, cls(b)!) === 0;

const EXPECT: Record<string, string> = {};

/* ================================================================ 25au */
{
  const P = "cse332-mt-25au";
  // Q1
  Object.assign(EXPECT, { [`${P}-q1.a1`]: "high", [`${P}-q1.a2`]: "down", [`${P}-q1.e`]: "1", [`${P}-q1.h`]: "n" });
  ok(sameCls("n^0.0001 + log_10(n^10) + 3", "n^0.0001"), "25au Q1b: f(N) is in O(N^0.0001)");
  EXPECT[`${P}-q1.b`] = "N^0.0001";
  const lgSum = (N: number) => { let s = 0; for (let i = 1; i <= 2 ** N; i++) s += Math.log2(i); return s; };
  ok(flat(lgSum, (N: number) => N * 2 ** N, [8, 12, 16, 20], 1.5), "25au Q1c: 2^N AVL inserts cost Θ(N 2^N)");
  EXPECT[`${P}-q1.c`] = "N 2^N";
  ok(heapOK(Array(15).fill(1), minCmp), "25au Q1d: a min heap of fifteen 1s is valid, so level 3 can hold 1");
  EXPECT[`${P}-q1.d`] = "1";
  ok(sameCls("(3^n + n^20)^3", "27^n"), "25au Q1f: (3^N + N^20)^3 is in O(27^N)");
  EXPECT[`${P}-q1.f`] = "27^N";
  // deleteMax on a heap of m items swaps down at most floor(log2 m) levels; log N of them in a row
  const removeLog = (N: number) => { let s = 0; for (let k = 0; k < Math.floor(Math.log2(N)); k++) s += Math.floor(Math.log2(N - k)); return s; };
  ok(flat(removeLog, (N: number) => Math.log2(N) ** 2, [2 ** 10, 2 ** 15, 2 ** 20, 2 ** 25], 1.5), "25au Q1g: log N deleteMaxes cost Θ(log² N)");
  EXPECT[`${P}-q1.g`] = "(log N)^2";
  { let t = null; for (let k = 50; k >= 1; k--) t = bstIns(t, k); let d = 0, x = t; while (x && x[0] !== 2) { x = x[1]; d++; } ok(d === 48, "25au Q1h: in a 50-node chain the second smallest is 48 steps down, Θ(N)"); }
  ok(sameCls("log^2 n + log(log(n^2))", "log^2 n"), "25au Q1i: f(N) is in O(log² N)");
  EXPECT[`${P}-q1.i`] = "log^2 N";
  { const n = 2 ** 4; let leaves = 0; for (let i = 0; i < n; i++) if (2 * i + 1 >= n) leaves++; ok(leaves === 8, "25au Q1j: the smallest heap of height 4 has 16 nodes and 8 leaves"); EXPECT[`${P}-q1.j`] = String(leaves); }

  // Q2: the exam's code with a step counter
  const flip = (n: number) => { let c = 0; for (let i = 1; i < n; i *= 2) { let j = i; while (j < n) { c++; j += i; } } return c; };
  const mystery = (n: number): number => (n < 100 ? n ** 3 + 1 : n < 5000 ? 1 : 1 + mystery(Math.floor(n / 2)) + mystery(Math.floor(n / 2)));
  const net = (n: number) => { if (n < 10000) return n + 1; let c = 0; for (let i = 1; i < n; i *= 3) { c++; if (i % 27 === 0) for (let s = 1; s <= n; s *= 3) c++; } return c; };
  const treeMystery = (n: number) => { let t: Node | null = null, steps = 0; const ins = (k: number) => { let x = t; if (!x) { t = [k, null, null]; return; } for (;;) { steps++; const side: 1 | 2 = k < x[0] ? 1 : 2; if (!x[side]) { x[side] = [k, null, null]; return; } x = x[side]; } }; ins(0); for (let i = 1; i < n; i++) { ins(i); ins(-i); } return steps; };
  const big = [2 ** 16, 2 ** 18, 2 ** 20, 2 ** 22];
  ok(flat(flip, (n) => n, big, 1.2) && !flat(flip, (n: number) => n * Math.log2(n), big, 1.2), "25au Q2a: flipACoin is Θ(n)");
  ok(flat(mystery, (n) => n, big, 1.2), "25au Q2b: mystery is Θ(n)");
  ok(flat(net, (n: number) => Math.log2(n) ** 2, [3 ** 12, 3 ** 18, 3 ** 24, 3 ** 30], 1.5) && !flat(net, (n: number) => Math.log2(n), [3 ** 12, 3 ** 18, 3 ** 24, 3 ** 30], 1.5), "25au Q2c: calculateNetWorth is Θ(log² n)");
  ok(flat(treeMystery, (n: number) => n * n, [200, 400, 800, 1600], 1.2), "25au Q2d: treeMystery is Θ(n²)");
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
    const T = (n: number): number => (n === 1 ? 1 : 3 * T(n / 4) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 3 ** i * 4 ** (k - i); // (3/4)^i N at each level 0..k
    ok(T(N) === levels, `25au Q5: T(4^${k}) is the sum of (3/4)^i N over levels 0..log4 N`);
    ok(T(N) >= N && T(N) <= 4 * N, `25au Q5d: N <= T(4^${k}) <= 4N, so Θ(N)`);
  }
  Object.assign(EXPECT, { [`${P}-q5.b`]: "3^i*n/4^i", [`${P}-q5.c`]: "log_4(n)", [`${P}-q5.d`]: "N" });
  ok(right(`${P}-q5.c`, "log4 n") && right(`${P}-q5.c`, "LOG_4 N") && !right(`${P}-q5.c`, "log n"), "25au Q5c: log base 4 typed several ways is accepted, plain log n is not");
  for (const s of ["log(n)/log(4)", "log n / log 4", "(log n)/(log 4)", "ln(n)/ln(4)", "lg n/lg 4", "log_2 n / 2", "lg(n)/2", "log(n)/2"]) ok(right(`${P}-q5.c`, s), `25au Q5c: change of base ${s} equals log_4 n`);
  for (const s of ["log(n)/log(3)", "log n / 4", "log_2 n", "log_3 n"]) ok(!right(`${P}-q5.c`, s), `25au Q5c: ${s} is not log_4 n`);
  ok(G.grade(SPECS.get(`${P}-q5.c`)!, "log n").message === "The exam asks for the base: log₄ n.", "25au Q5c: plain log n is told the exam wants the base");
  ok(shapeIn("7(3(2,5),10)") && html.includes('data-levels="N|N/4|N/16" data-branch="3"'), "25au Q5a: the recursion tree is drawn with branching 3");

  // Q6: every key from -20 to 30 into 7(3(2,5),10)
  const start = parse("7(3(2,5),10)");
  const kind = (k: number) => (keysOf(start).includes(k) ? "present" : (avlFrom(start, [k]).log[0] || "none"));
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
  const M = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1);
  ok(M(4) === 12 && size(start) === 5 && hgt(start) === 2, "25au Q6d: height 2 now; height 4 needs at least M(4) = 12 nodes, so at least 7 inserts");
  const seq = [8, 0, 12, 9, 11, 13, 14], grown = avlFrom(start, seq);
  ok(hgt(grown.t) === 4 && grown.log.length === 0 && shapeIn(grown.t), "25au Q6d: inserting 8, 0, 12, 9, 11, 13, 14 reaches height 4 with no rotation, as drawn");
  EXPECT[`${P}-q6.a`] = "6"; EXPECT[`${P}-q6.b`] = "-3"; EXPECT[`${P}-q6.c`] = "9"; EXPECT[`${P}-q6.d`] = String(12 - size(start));

  // Q7
  ok(!shapeIsMinHeap("1(3,2(4,10))") && !shapeIsMinHeap("1(2(4(8,),10),6(5,7))") && shapeIsMinHeap("1(2(4,10),3)"), "25au Q7a: invalid, invalid, valid");
  Object.assign(EXPECT, { [`${P}-q7.a1`]: "invalid", [`${P}-q7.a2`]: "invalid", [`${P}-q7.a3`]: "valid" });
  const H = [23, 16, 20, 5, 4, 18, 1];
  ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "25au Q7b: the given array is a max heap, drawn as an array (and as a tree in the solution)");
  const ins: number[][] = [], del: number[][] = [];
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
  { const T = (n: number): number => (n === 1 ? 1 : T(n - 1) + 1); ok([10, 100, 1000].every((n) => T(n) === n), "25wi Q1b: T(N) = N"); EXPECT[`${P}-q1.b`] = "N"; }
  ok([8, 1024, 2 ** 20].every((n) => 2 ** Math.log2(n) === n) && sameCls("n^2 + log n + n", "n^2"), "25wi Q1c: 2^(log N) = N, so f(N) is in O(N²)");
  EXPECT[`${P}-q1.c`] = "N^2";
  ok(sameCls("2n log(n^2) + n log(log(n))", "n log n"), "25wi Q1e: f(N) is in O(N log N)");
  EXPECT[`${P}-q1.e`] = "N log N";
  { const before = [50, 40, 30, 20, 10], steps: number[][] = []; heapInsert(before, 5, maxCmp, steps); ok(steps.length === 1, "25wi Q1g: a key smaller than every key never moves up in a max heap: O(1)"); EXPECT[`${P}-q1.g`] = "1"; }
  ok(2 ** 5 === 32, "25wi Q1i: the smallest heap of height 5 is 31 full nodes plus one: 32");
  EXPECT[`${P}-q1.i`] = String((2 ** 5 - 1) + 1);
  { // smallest c with 2n^3 + 4 <= c n^3 for every n >= 1: the ratio (2n^3 + 4) / n^3 is largest at n = 1
    const need = Math.max(...Array.from({ length: 1000 }, (_, i) => (2 * (i + 1) ** 3 + 4) / (i + 1) ** 3));
    ok(need === 6, "25wi Q1j: with n0 = 1 the smallest c is 6"); EXPECT[`${P}-q1.j`] = String(need);
  }

  // Q2: the exam's code with a step counter
  const sunny = (n: number) => { let c = 0; for (let i = 1; i < n; i++) { for (let j = 1; j < n * n; j += n) c++; for (let k = 1; k < n * n * n; k = 2 * k) c++; } return c; };
  const snowy = (n: number) => { const q = [n]; let c = 0; while (q.length) { const v = q.shift()!; c++; if (v > 1) q.push(Math.floor(v / 2), Math.floor(v / 2)); } return c; };
  const swim = (n: number) => { let c = 0; for (let i = 0; i < n; i += 2) { if (i % 2 === 1) for (let j = 0; j < n * n * n; j++) c++; else for (let j = 0; j < i; j++) c++; } return c; };
  const ski = (n: number) => { let c = 0; for (let i = 0; i < n * n; i++) { if (i % 10 === 0) for (let j = 0; j < i; j++) c++; } return c; };
  ok(flat(sunny, (n: number) => n * n, [256, 512, 1024, 2048], 1.5), "25wi Q2a: sunny is Θ(n²)");
  ok(flat(snowy, (n) => n, [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2), "25wi Q2b: snowy is Θ(n)");
  ok(flat(swim, (n: number) => n * n, [400, 800, 1600, 3200], 1.2), "25wi Q2c: swim is Θ(n²)");
  ok(flat(ski, (n: number) => n ** 4, [40, 80, 160, 240], 1.2), "25wi Q2d: ski is Θ(n⁴)");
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
  { let elseRuns = 0, calls = 0; const memo = new Map<number, number>();
    const fun = (n: number): number => { calls++; if (n < 5) return n; if (memo.has(n)) return memo.get(n)!; let r; if (fun(Math.trunc(n / 2)) < 10) { fun(n - 3); r = fun(Math.trunc(n / 2)); } else { elseRuns++; r = fun(n - 7); } memo.set(n, r); return r; };
    const outs = Array.from({ length: 300 }, (_, n) => fun(n));
    ok(outs.every((v) => v < 5) && elseRuns === 0, "25wi Q4: fun always returns less than 5, so the loop branch never runs: T(n) = 2T(n/2) + T(n-3) + c1");
    ok(fun(5) < 5 && calls > 0, "25wi Q4: n = 5 already takes the recursive branch (the exam's line says n > 5)"); }

  // Q5: T(1) = 1, T(N) = 2T(N/3) + N^2, N = 3^k
  for (let k = 0; k <= 10; k++) {
    const N = 3 ** k, T = (n: number): number => (n === 1 ? 1 : 2 * T(n / 3) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * 9 ** (k - i); // N^2 (2/9)^i at levels 0..k
    ok(T(N) === levels, `25wi Q5: T(3^${k}) is the sum of N²(2/9)^i over levels 0..log3 N`);
    ok(T(N) >= N * N && T(N) <= (9 / 7) * N * N, `25wi Q5d: N² <= T(3^${k}) <= 9N²/7, so Θ(N²)`);
  }
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*n^2/9^i", [`${P}-q5.c`]: "log_3(n)", [`${P}-q5.d`]: "N^2" });
  ok(right(`${P}-q5.c`, "log3 N") && !right(`${P}-q5.c`, "log_4 n"), "25wi Q5c: log base 3 accepted, base 4 not");
  for (const s of ["log(n)/log(3)", "log n / log 3", "(log n)/(log 3)", "ln(n)/ln(3)", "log_2 n / log_2 3", "log₃ n"]) ok(right(`${P}-q5.c`, s), `25wi Q5c: ${s} equals log_3 n`);
  for (const s of ["log(n)/log(4)", "log n / 2", "log n / 3"]) ok(!right(`${P}-q5.c`, s), `25wi Q5c: ${s} is not log_3 n`);
  ok(G.grade(SPECS.get(`${P}-q5.c`)!, "log(n)").message === "The exam asks for the base: log₃ n.", "25wi Q5c: plain log n is told the exam wants the base");

  // Q6: the heap 23 25 55 81 49 64 79 98 95 70 68
  const H = [23, 25, 55, 81, 49, 64, 79, 98, 95, 70, 68];
  ok(heapOK(H, minCmp) && !heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "25wi Q6a/b: a min heap, drawn as array and tree");
  EXPECT[`${P}-q6.a`] = "min";
  const after = (x: number) => heapInsert(H, x, minCmp, []);
  const parentOf = (a: number[], v: number) => { const i = a.indexOf(v); return i > 0 ? a[(i - 1) >> 1] : null; };
  for (let x = -20; x <= 150; x++) {
    const a = after(x), steps: number[][] = [];
    heapInsert(H, x, minCmp, steps);
    // i) some 70 is a child of 64; ii) 79's parent is not 55; iv) no swap at all
    const i70 = a.some((v: number, i: number) => v === 70 && i > 0 && a[(i - 1) >> 1] === 64);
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
  for (const [x, a] of [[54.5, after(54.5)], [64.5, after(64.5)]] as [number, number[]][]) ok(parentOf(a, 79) !== 55 === (x < 55), `25wi Q6c: the model agrees about ${x}`);
  ([[70, after(70)], [50, after(50)], [64, after(64)]] as [number, number[]][]).forEach(([x, a]) => ok(arrIn(a), `25wi Q6c: the array after inserting ${x} is drawn`));
  ok(heapIn(after(70)) && heapIn(after(50)), "25wi Q6c: the trees after inserting 70 and 50 are drawn");
  Object.assign(EXPECT, { [`${P}-q6.c1`]: "Insert(70)", [`${P}-q6.c2`]: "-4", [`${P}-q6.c3`]: "impossible", [`${P}-q6.c4`]: "100" });

  // Q7
  const start = parse("3(2,6(4,9))"), done = avlFrom(start, [5]);
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  ok(done.log.length === 1 && done.log[0] === "double", "25wi Q7b: inserting 5 takes one double rotation");
  ok(shapeIn(bstIns(start, 5)) && shapeIn("3(2,4(,6(5,9)))") && shapeIn(done.t), "25wi Q7a: the insert, the official intermediate tree and the final tree are drawn");
  ok(str(rotL([3, [2, null, null], rotR(bstIns(start, 5)[2]!)])) === str(done.t) && str([3, [2, null, null], rotR(bstIns(start, 5)[2]!)]) === "3(2,4(,6(5,9)))", "25wi Q7a: right at 6 then left at 3 gives the final tree");
  EXPECT[`${P}-q7.a`] = pre(done.t).join(" "); EXPECT[`${P}-q7.b`] = "double";
  ok(!right(`${P}-q7.a`, pre(bstIns(start, 5)).join(" ")), "25wi Q7a: the unrotated tree is graded wrong");
  const M = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1), full = (h: number) => 2 ** (h + 1) - 1;
  ok([0, 1, 2, 3, 4, 5, 6].map(M).join(" ") === "1 2 4 7 12 20 33" && [0, 1, 2, 3, 4, 5, 6].map(full).join(" ") === "1 3 7 15 31 63 127", "25wi Q7: the official min/max node table");
  const minH = (n: number) => { let h = 0; while (full(h) < n) h++; return h; };
  const maxH = (n: number) => { let h = 0; while (M(h + 1) <= n) h++; return h; };
  let rm = 0; while (minH(21 - rm) === minH(21)) rm++;
  let addMin = 0; while (minH(21 + addMin) === minH(21)) addMin++;
  let addMax = 0; while (maxH(21 + addMax) === maxH(21)) addMax++;
  Object.assign(EXPECT, { [`${P}-q7.c`]: String(minH(21)), [`${P}-q7.d`]: String(rm), [`${P}-q7.e`]: String(addMin), [`${P}-q7.f`]: String(addMax) });
  ok(minH(21) === 4 && rm === 6 && addMin === 11 && addMax === 12 && maxH(21) === 5, "25wi Q7c-f: 4, 6, 11, 12 (and the maximum height is 5)");
}

/* ================================================================ 23sp (Q1h, Q1i, Q3c and Q8 are left off the page) */
{
  const P = "cse332-mt-23sp";
  ok(!SPECS.has(`${P}-q1.h`) && !SPECS.has(`${P}-q1.i`) && !SPECS.has(`${P}-q3.c`) && !html.includes('id="sp-q8"'), "23sp: the d-ary heap, B-tree and heap-merge parts are not on the page");
  // Q1
  { let t = null; for (let k = 1; k <= 60; k++) t = bstIns(t, k); ok(hgt(t) === 59, "23sp Q1a: sorted inserts make a 60-node chain, so one insert can walk N nodes"); }
  { const T = (n: number): number => (n === 1 ? 1 : T(n / 2) + 16); ok([2 ** 10, 2 ** 20, 2 ** 30].every((n) => T(n) === 16 * Math.log2(n) + 1), "23sp Q1b: T(N) = 16 log N + 1"); }
  ok(sameCls("log^2 n + 20 log(n^2)", "log^2 n"), "23sp Q1c: f(N) is in O(log² N)");
  { let t = null; for (let k = 100; k <= 1123; k++) t = avl(t, k); const log: string[] = []; avl(t, 1, log); ok(hgt(t) <= 1.45 * Math.log2(1024) && log.length <= 1, "23sp Q1d: a new smallest key walks one root-to-leaf path of an AVL tree, O(log N)"); }
  ok([2, 16, 100].every((n) => Math.abs(Math.log2(Math.log2(8 ** n)) - Math.log2(3 * n)) < 1e-9) && sameCls("n log(3n) + n log^2 n", "n log^2 n"), "23sp Q1e: log log(8^N) = log(3N), so f(N) is in O(N log² N)");
  { const N = 20, h = Math.floor(Math.log2(2 ** N)); ok(h === N, "23sp Q1g: a heap of 2^N items has height N, so deleteMin is O(N)"); }
  { const need = Math.max(...Array.from({ length: 1000 }, (_, i) => (3 * (i + 1) ** 2 + 5) / (i + 1) ** 2)); ok(need === 8, "23sp Q1j: with n0 = 1 the smallest c is 8"); EXPECT[`${P}-q1.j`] = String(need); }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "log N", [`${P}-q1.c`]: "log^2 N", [`${P}-q1.d`]: "log N", [`${P}-q1.e`]: "N log^2 N", [`${P}-q1.f`]: "1", [`${P}-q1.g`]: "N" });

  // Q2: the exam's code with a step counter
  const summer = (n: number) => { let c = 0; for (let i = 0; i * i < n; i++) for (let j = n; j >= 1; j = Math.floor(j / 3)) c++; return c; };
  const happy = (n: number) => { let c = 0; if (n % 3 === 0) { for (let i = 456; i >= 0; i -= 5) for (let j = i; j >= 0; j -= 2) c++; } else { let p = 0; for (let i = 1; i < n; i *= 2) { p++; c++; } for (let j = 1; j < p; j *= 2) c++; } return c; };
  const funny = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = i; j >= 0; j--) { const z = 3 * n; for (let k = 0; k < z; k += 3) c++; } return c; };
  ok(flat(summer, (n: number) => Math.sqrt(n) * Math.log2(n), [3 ** 10, 3 ** 14, 3 ** 18, 3 ** 22], 1.3) && !flat(summer, (n: number) => n * Math.log2(n), [3 ** 10, 3 ** 14, 3 ** 18, 3 ** 22], 1.3), "23sp Q2a: summer is Θ(√n log n)");
  ok([2 ** 20, 2 ** 30, 2 ** 40, 2 ** 50].every((n) => n % 3 !== 0) && flat(happy, (n: number) => Math.log2(n), [2 ** 20, 2 ** 30, 2 ** 40, 2 ** 50], 1.3) && happy(3 * 2 ** 20) === happy(3), "23sp Q2b: happy's worst case (n not a multiple of 3) is Θ(log n); a multiple of 3 costs the same at every n");
  ok(flat(funny, (n: number) => n ** 3, [50, 100, 200, 400], 1.2), "23sp Q2d: funny is Θ(n³)");
  ok(flat((n) => { let s = 0; for (let k = n; k >= 1; k--) s += 2 * Math.log2(k + 1); return s; }, (n: number) => n * Math.log2(n), [2 ** 10, 2 ** 14, 2 ** 18], 1.5), "23sp Q2c: n deleteMins and n AVL inserts at log n each sum to Θ(n log n)");
  Object.assign(EXPECT, { [`${P}-q2.a`]: "sqrt(n) log n", [`${P}-q2.b`]: "log n", [`${P}-q2.c`]: "n log n", [`${P}-q2.d`]: "n^3" });
  ok(right(`${P}-q2.a`, "√n log n") && right(`${P}-q2.a`, "n^(1/2) log(n)") && !right(`${P}-q2.a`, "n log n"), "23sp Q2a: the square root typed several ways");

  // Q3
  ok(G.relate("n", "log n").omega, "23sp Q3a: Θ(n) BST insert is always Ω(Θ(log n)) AVL insert");
  ok([2, 4].every((c) => c <= 4 * Math.log2(c * c)) && !flat((n) => n, (n: number) => Math.log2(n * n), [2 ** 10, 2 ** 20, 2 ** 30]), "23sp Q3b: f = 2 is O(log f²), f = n is not");
  Object.assign(EXPECT, { [`${P}-q3.a`]: "always", [`${P}-q3.b`]: "sometimes" });

  // Q4: n % 1 is always 0, so MI6(n + 1) never runs; the loops cost n and log3 n
  { let plusOne = 0, whiles = 0, fors = 0; const memo = new Set();
    const MI6 = (n: number): number => { if (n <= 7) return n + 1; if (n % 1 === 1) { plusOne++; return MI6(n + 1); } if (!memo.has(n)) { memo.add(n); let x = n; while (x !== 0) { whiles++; x -= 1; } for (let i = 1; i < n; i *= 3) fors++; } return MI6(Math.trunc(n / 2)) + MI6(n - 3) + n * n; };
    for (let n = 0; n <= 40; n++) MI6(n);
    ok(plusOne === 0, "23sp Q4: the n % 1 == 1 branch never runs");
    let w = 0, f = 0; { let x = 729; while (x !== 0) { w++; x--; } for (let i = 1; i < 729; i *= 3) f++; }
    ok(w === 729 && f === 6 && whiles > 0 && fors > 0, "23sp Q4: for n = 729 the while loop runs n times and the for loop log3 n = 6 times"); }

  // Q5: T(1) = 5, T(N) = 3T(N/3) + N, N = 3^k
  for (let k = 0; k <= 12; k++) {
    const N = 3 ** k, T = (n: number): number => (n === 1 ? 5 : 3 * T(n / 3) + n);
    ok(T(N) === 5 * N + N * k, `23sp Q5: T(3^${k}) = 5N + N log3 N`);
  }
  ok(flat((N: number) => 5 * N + N * Math.log(N) / Math.log(3), (N: number) => N * Math.log2(N), [3 ** 8, 3 ** 12, 3 ** 16, 3 ** 20], 2), "23sp Q5: 5N + N log3 N is Θ(N log N)");
  ok(html.includes('data-levels="N|N/3|N/9" data-branch="3"'), "23sp Q5: the recursion tree is drawn with branching 3");
  EXPECT[`${P}-q5.cf`] = "N log N";

  // Q6
  const start = parse("3(2,6(4,9))"), done = avlFrom(start, [7]);
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  ok(done.log.join() === "single" && str(done.t) === "6(3(2,4),9(7,))", "23sp Q6a: inserting 7 takes one single rotation, giving 6(3(2,4),9(7,))");
  ok(shapeIn(start) && shapeIn(bstIns(start, 7)) && shapeIn(done.t), "23sp Q6a: the start, the plain insert and the final tree are drawn");
  ok(str(rotL(bstIns(start, 7))) === str(done.t), "23sp Q6a: one left rotation at 3 gives the final tree");
  ok(!right(`${P}-q6.a`, pre(bstIns(start, 7)).join(" ")), "23sp Q6a: the unrotated tree is graded wrong");
  Object.assign(EXPECT, { [`${P}-q6.a`]: pre(done.t).join(", "), [`${P}-q6.a2`]: String(done.log.filter((x) => x === "single").length), [`${P}-q6.a3`]: String(done.log.filter((x) => x === "double").length) });
  { const M = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1), full = (h: number) => 2 ** (h + 1) - 1;
    const minH = (n: number) => { let h = 0; while (full(h) < n) h++; return h; };
    const maxH = (n: number) => { let h = 0; while (M(h + 1) <= n) h++; return h; };
    let addMin = 0; while (minH(13 + addMin) === minH(13)) addMin++;
    let addMax = 0; while (maxH(13 + addMax) === maxH(13)) addMax++;
    ok(minH(13) === 3 && maxH(13) === 4 && addMin === 3 && addMax === 7, "23sp Q6b: 3, 4, 3 more, 7 more");
    Object.assign(EXPECT, { [`${P}-q6.b1`]: String(minH(13)), [`${P}-q6.b2`]: String(maxH(13)), [`${P}-q6.b3`]: String(addMin), [`${P}-q6.b4`]: String(addMax) }); }

  // Q7
  const H = [10, 9, 8, 7, 6, 5, 4, 2, 1], steps: number[][] = [];
  ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "23sp Q7a: the given array is a max heap, drawn as array and tree");
  const after = heapInsert(heapInsert(H, 11, maxCmp, steps), 33, maxCmp, steps);
  ok(after.join(" ") === "33 11 8 7 10 5 4 2 1 6 9", "23sp Q7a: the official array");
  for (const s of ["10 9 8 7 6 5 4 2 1 11", "11 10 8 7 9 5 4 2 1 6", "11 10 8 7 9 5 4 2 1 6 33", "33 11 8 7 10 5 4 2 1 6 9"]) ok(steps.some((x) => x.join(" ") === s) && arrIn(s.split(" ")) && heapIn(s.split(" ")), `23sp Q7a: the step ${s} happens and is drawn`);
  EXPECT[`${P}-q7.a`] = after.join(", ");
  const V = [10, 2, 9, 11, 3, 99, 37, 1];
  const perms = <T>(a: T[]): T[][] => (a.length <= 1 ? [a] : a.flatMap((x, i: number) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
  let zero = 0;
  const misgraded = [];
  for (const order of perms(V)) {
    let h: number[] = [], swaps = 0;
    for (const x of order) { const st: number[][] = []; h = heapInsert(h, x, maxCmp, st); swaps += st.length - 1; }
    if (swaps === 0) zero++;
    if (right(`${P}-q7.b`, order.join(", ")) !== (swaps === 0)) misgraded.push(order.join(" "));
  }
  ok(!misgraded.length, `23sp Q7b: every order is accepted exactly when it makes no swap (misgraded: ${misgraded.slice(0, 3).join("; ")})`);
  ok(zero === 210 && right(`${P}-q7.b`, "99, 37, 11, 10, 9, 3, 2, 1") && right(`${P}-q7.b`, "99 11 37 10 9 3 2 1") && !right(`${P}-q7.b`, "1 2 3 9 10 11 37 99"), "23sp Q7b: 210 of the 40320 orders make no swap, and exactly those are accepted");
  ok(heapIn([99, 37, 11, 10, 9, 3, 2, 1]), "23sp Q7b: the largest-first heap is drawn");
  EXPECT[`${P}-q7.b`] = "99 37 11 10 9 3 2 1";
}

/* ================================================================ mock midterm */
{
/* ---------------------------------------------------------------- models */
// binary trees as [key, left, right]; shapes as the page writes them: key(left,right), a leaf is just its key
const str = (t: Node | null): string => (!t ? "" : !t[1] && !t[2] ? String(t[0]) : `${t[0]}(${str(t[1])},${str(t[2])})`);
const hgt = (t: Node | null): number => (!t ? -1 : 1 + Math.max(hgt(t[1]), hgt(t[2])));
const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
const bstIns = (t: Node | null, k: number): Node => (!t ? [k, null, null] : k < t[0] ? [t[0], bstIns(t[1], k), t[2]] : [t[0], t[1], bstIns(t[2], k)]);
const bal = (t: Node) => hgt(t[1]) - hgt(t[2]);
const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
const rotR = (t: Node): Node => [t[1]![0], t[1]![1], [t[0], t[1]![2], t[2]]];
const rotL = (t: Node): Node => [t[2]![0], [t[0], t[1], t[2]![1]], t[2]![2]];
function avl(t: Node | null, k: number, log: string[]): Node {
  if (!t) return [k, null, null];
  t = k < t[0] ? [t[0], avl(t[1], k, log), t[2]] : [t[0], t[1], avl(t[2], k, log)];
  const b = bal(t);
  if (b > 1) { if (bal(t[1]!) > 0) { log.push("single"); return rotR(t); } log.push("double"); return rotR([t[0], rotL(t[1]!), t[2]]); }
  if (b < -1) { if (bal(t[2]!) < 0) { log.push("single"); return rotL(t); } log.push("double"); return rotL([t[0], t[1], rotR(t[2]!)]); }
  return t;
}
const parse = (s: string) => {
  let i = 0;
  const tree = (): Node | null => {
    if (i >= s.length || s[i] === "," || s[i] === ")") return null;
    let j = i; while (j < s.length && !"(),".includes(s[j])) j++;
    const t: Node = [Number(s.slice(i, j)), null, null]; i = j;
    if (s[i] === "(") { i++; t[1] = tree(); i++; t[2] = tree(); i++; }
    return t;
  };
  return tree();
};
// 0-indexed binary min heaps; each operation records the array after every step
const heapOK = (a: number[]) => a.every((v: number, i: number) => i === 0 || a[(i - 1) >> 1] <= v);
function down(a: number[], i: number, states?: number[][], byLarger = false) {
  for (;;) {
    const l = 2 * i + 1, r = l + 1;
    if (l >= a.length) return;
    let c = l;
    if (r < a.length && (byLarger ? a[r] > a[l] : a[r] < a[l])) c = r;
    if (a[c] >= a[i]) return;
    [a[i], a[c]] = [a[c], a[i]]; i = c; states?.push([...a]);
  }
}
function heapInsert(h: number[], x: number, states: number[][] = []) {
  const a = [...h, x]; let i = a.length - 1; states.push([...a]);
  while (i > 0 && a[i] < a[(i - 1) >> 1]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; states.push([...a]); }
  return a;
}
function deleteMin(h: number[], states: number[][] = [], byLarger = false) { const a = [...h]; a[0] = a.pop()!; states.push([...a]); down(a, 0, states, byLarger); return a; }
function buildHeap(h: number[], perParent: number[][] = []) { const a = [...h]; for (let i = (a.length >> 1) - 1; i >= 0; i--) { down(a, i); perParent.push([...a]); } return a; }
const arrIn = (arr: unknown[]) => html.includes(`data-arr="${arr.join(" ")}"`);
const heapIn = (arr: unknown[]) => html.includes(`data-heap="${arr.join(" ")}"`);
const shapeIn = (t: string | Node | null) => html.includes(`data-shape="${typeof t === "string" ? t : str(t)}"`);
// growth: f(n) / g(n) stays within a factor `spread` across the sample, so f is Θ(g) on it
const flat = (f: (n: number) => number, g: (n: number) => number, ns: number[], spread = 4) => { const r = ns.map((n) => f(n) / g(n)); return Math.max(...r) / Math.min(...r) < spread; };
const sameCls = (a: string, b: string) => G.clsCmp(G.parseAsym(a).cls!, G.parseAsym(b).cls!) === 0;

const P = "cse332-mt-mock";

/* ================================================================ Q1 */
{
  // a) the second smallest of distinct values is a child of the root, in every heap of 1..7
  const perms = <T>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i: number) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter(heapOK);
  ok(heaps.length === 80 && heaps.every((h: number[]) => h.indexOf(2) === 1 || h.indexOf(2) === 2), "Q1a: in all 80 min heaps of 1..7, the value 2 is at index 1 or 2");
  ok(sameCls("log(n^3) + log^2 n + log(log n)", "log^2 n"), "Q1b: f(N) is in O(log² N)");
  { let t = null, steps = 0; for (let k = 1; k <= 300; k++) { let x = t, d = 0; while (x) { d++; x = x[2]; } steps += d; t = bstIns(t, k); } ok(steps === 300 * 299 / 2 && hgt(t) === 299, "Q1c: 1..300 into a BST is a chain; inserts walk 0+1+…+299 nodes"); }
  ok([2, 16, 1024, 2 ** 20].every((n) => 4 ** Math.log2(n) === n * n) && sameCls("n^2 + n log n", "n^2"), "Q1d: 4^(log2 N) = N², so f(N) is in O(N²)");
  { const ratio = (n: number) => (5 * n * n + 3 * n + 2) / (n * n); const need = Math.max(...Array.from({ length: 2000 }, (_, i) => ratio(i + 1))); ok(need === 10 && ratio(1) === 10, "Q1h: (5n² + 3n + 2)/n² is largest at n = 1, where it is 10"); EXPECT[`${P}-q1.h`] = String(need); }
  { // i) the deepest spot for 3 in a min heap of 1..15: its ancestors must all be smaller than 3
    const deepest = (h: number[]) => { const i = h.indexOf(3); return Math.floor(Math.log2(i + 1)); };
    const pic = [1, 2, 4, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    ok(heapOK(pic) && deepest(pic) === 2 && heapIn(pic), "Q1i: the drawn heap is valid with 3 at depth 2");
    // every spot at depth 3 has three ancestors, and only 1 and 2 are smaller than 3
    let deeper = false;
    for (let i = 7; i < 15; i++) { const anc = []; for (let j = i; j > 0; j = (j - 1) >> 1) anc.push((j - 1) >> 1); deeper ||= anc.length < 3; }
    ok(!deeper, "Q1i: every index at depth 3 has three ancestors, more than the two values below 3");
    EXPECT[`${P}-q1.i`] = "2";
  }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "1", [`${P}-q1.b`]: "log^2 N", [`${P}-q1.c`]: "N^2", [`${P}-q1.d`]: "N^2", [`${P}-q1.e`]: "N", [`${P}-q1.f`]: "1", [`${P}-q1.g`]: "log N", [`${P}-q1.j`]: "N" });
  { const steps: number[][] = []; heapInsert([3, 8, 5], 9, steps); ok(steps.length === 1, "Q1f: an insert no smaller than its parent never moves"); }
}

/* ================================================================ Q2: the code with a step counter */
{
  const lantern = (n: number) => { let c = 0; for (let i = 1; i < n * n; i *= 2) for (let j = 0; j < i; j++) c++; return c; };
  const glow = (n: number) => { let c = 0; for (let i = 0; i < n; i++) { if (i % 3 === 0) { for (let j = 0; j < n * n; j += n) c++; } else { for (let k = n; k > 1; k = Math.trunc(k / 2)) c++; } } return c; };
  const echo = (n: number) => { if (n < 50) return n ** 3 + 1; let c = n; for (let k = 0; k < 4; k++) c += echo(Math.trunc(n / 2)); return c; };
  const relay = (n: number) => { const q: number[] = []; let c = 0; for (let i = 0; i < n; i++) { q.push(i); c++; } let head = 0; while (q.length - head > 1) { const a = q[head++], b = q[head++]; q.push(a + b); c++; } return c; };
  const sq = [2 ** 8, 2 ** 10, 2 ** 12, 2 ** 14];
  ok(flat(lantern, (n: number) => n * n, sq, 1.5) && !flat(lantern, (n: number) => n * n * Math.log2(n), sq, 1.5), "Q2a: lantern is Θ(n²), not n² log n");
  ok(flat(glow, (n: number) => n * n, [300, 900, 2700, 8100], 1.5), "Q2b: glow is Θ(n²)");
  ok(flat(echo, (n: number) => n * n, [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2) && !flat(echo, (n: number) => n * Math.log2(n), [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2), "Q2c: echo is Θ(n²), not n log n");
  ok([10, 1000, 12345].every((n) => relay(n) === 2 * n - 1), "Q2d: relay does n enqueues and n − 1 passes: Θ(n)");
  Object.assign(EXPECT, { [`${P}-q2.a`]: "n^2", [`${P}-q2.b`]: "n^2", [`${P}-q2.c`]: "n^2", [`${P}-q2.d`]: "n" });
}

/* ================================================================ Q3 */
{
  ok(G.relate("n^2", "n^3").o, "Q3a: O(n²) is always O(n³)");
  ok(G.relate("n log n", "n").omega, "Q3b: Θ(n log n) is always Ω(n)");
  ok(!G.relate("n", "log n").o, "Q3c: Ω(n) is never O(log n)");
  ok(G.relate("n^2", "n^2").omega && !G.relate("n", "n^2").omega, "Q3d: O(n²) is sometimes Ω(n²)");
  ok(G.relate("2^n", "3^n").o, "Q3e: Θ(2ⁿ) is always O(3ⁿ)");
  ok([4, 1024, 2 ** 20].every((n) => Math.log2(n * n) === 2 * Math.log2(n)), "Q3f: log(n²) = 2 log n, so always Θ(log n)");
  ok(!G.relate("n", "n^2").omega, "Q3g: Θ(n) is never Ω(n²)");
  ok(G.relate("n", "n").theta && !G.relate("n", "n^2").theta && G.relate("n^2", "1").omega && G.relate("n", "1").omega, "Q3i: f = n, g = 1 with h = n or h = n²: sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "always"], ["c", "never"], ["d", "sometimes"], ["e", "always"], ["f", "always"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));
}

/* ================================================================ Q4: fold makes three calls at every n ≥ 6 */
{
  let calls = 0, loop1 = 0, loop2 = 0;
  const fold = (n: number): number => { calls++; if (n < 6) return n; let a = fold(Math.trunc(n / 3)); for (let i = 0; i < n * n; i += 2) { a++; loop1++; } for (let j = 1; j < n; j *= 2) { a--; loop2++; } return a + fold(Math.trunc(n / 3)) + fold(n - 2); };
  calls = 0; loop1 = 0; loop2 = 0; fold(6);
  ok(calls === 4 && loop1 === 18 && loop2 === 3, "Q4: fold(6) makes 3 calls; its loops run n²/2 = 18 and ⌈log₂ 6⌉ = 3 times");
}

/* ================================================================ Q5: T(1) = 1, T(N) = 4T(N/2) + N */
{
  for (let k = 0; k <= 12; k++) {
    const N = 2 ** k, T = (n: number): number => (n === 1 ? 1 : 4 * T(n / 2) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * N;
    ok(T(N) === levels && T(N) === 2 * N * N - N, `Q5: T(2^${k}) = sum of 2^i N over levels 0..log2 N = 2N² − N`);
    ok(4 ** k === N * N, `Q5: 4^(log2 N) = N² base cases at N = 2^${k}`);
  }
  ok((html.match(/data-tree="4T\(N\/2\)\+N"/g) || []).length === 2, "Q5a: the level table is shown in the answer and the solution");
  ok([0, 1, 2].every((i) => 4 ** i * (1 / 2 ** i) === 2 ** i), "Q5a: level totals N, 2N, 4N: 4^i calls of N/2^i each");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*n", [`${P}-q5.c`]: "log_2 n", [`${P}-q5.d`]: "N^2" });
  for (const s of ["log n", "log2 n", "lg n", "log₂ n", "log_2(n)"]) ok(right(`${P}-q5.c`, s), `Q5c: ${s} is accepted`);
  for (const s of ["log_4 n", "n", "log_3 n"]) ok(!right(`${P}-q5.c`, s), `Q5c: ${s} is not accepted`);
}

/* ================================================================ Q6 */
{
  const H = [3, 8, 5, 12, 9, 6, 10, 15, 13, 11];
  ok(heapOK(H) && arrIn(H) && heapIn(H), "Q6: the given array is a min heap, drawn as array and tree");
  const ins: number[][] = [], del: number[][] = [], built: number[][] = [];
  const afterIns = heapInsert(H, 4, ins), afterDel = deleteMin(H, del);
  ok(ins.every(arrIn) && heapIn(afterIns), "Q6a: every insert step is drawn, and the final tree");
  ok(del.every(arrIn) && heapIn(afterDel), "Q6b: every deleteMin step is drawn, and the final tree");
  const B = [10, 7, 9, 3, 8, 1, 6, 2, 5], afterBuild = buildHeap(B, built);
  ok(arrIn(B) && heapOK(afterBuild) && heapIn(afterBuild), "Q6c: the input and the built heap are drawn; the result is a min heap");
  // after the parents at indices 3 and 2, after index 1, after the root
  ok(arrIn(built[1]) && arrIn(built[2]) && arrIn(built[3]), "Q6c: the array after each parent's percolate-down is drawn");
  ok(afterIns.join(" ") === "3 4 5 12 8 6 10 15 13 11 9" && afterDel.join(" ") === "5 8 6 12 9 11 10 15 13" && afterBuild.join(" ") === "1 2 6 3 8 9 10 7 5", "Q6a-c: the keys on the page");
  // the wrong answers the page names really are what those mistakes produce
  let one: number[] = []; for (const x of B) one = heapInsert(one, x);
  ok(one.join(" ") === "1 2 3 5 8 9 6 10 7" && one.join(" ") !== afterBuild.join(" "), "Q6c: inserting one at a time gives a different heap (the one-at-a-time miscon)");
  ok(deleteMin(H, [], true).join(" ") !== afterDel.join(" ") && [11, 8, 5, 12, 9, 6, 10, 15, 13].join(" ") === del[0].join(" "), "Q6b: the unpercolated array is the first step");
  Object.assign(EXPECT, { [`${P}-q6.a`]: afterIns.join(" "), [`${P}-q6.b`]: afterDel.join(", "), [`${P}-q6.c`]: afterBuild.join(" "), [`${P}-q6.d`]: "100" });
  for (let x = -20; x <= 60; x++) { const steps: number[][] = []; heapInsert(H, x, steps); ok(right(`${P}-q6.d`, x) === (steps.length === 1), `Q6d: inserting ${x} percolates ${steps.length - 1} times`); }
  for (const x of ["9", "9.5", "10001"]) ok(right(`${P}-q6.d`, x), `Q6d: ${x} stays put`);
  for (const x of ["8.99", "8", "-3"]) ok(!right(`${P}-q6.d`, x), `Q6d: ${x} moves up`);
}

/* ================================================================ Q7 */
{
  const start = parse("50(30(20(10,25),40),70(60,80(,90)))");
  ok(isAVL(start) && hgt(start) === 3 && shapeIn(start), "Q7a: the given tree is a valid AVL tree of height 3, drawn");
  const log: string[] = [], done = avl(start, 27, log);
  ok(log.length === 1 && log[0] === "double" && isAVL(done) && shapeIn(done), "Q7a/b: inserting 27 takes one double rotation; the final tree is drawn");
  const plain = bstIns(start, 27);
  ok(shapeIn(plain) && shapeIn("50(30(25(20(10,),27),40),70(60,80(,90)))"), "Q7a: the plain insert and the tree after the first rotation are drawn");
  const firstRot: Node = [50, [30, rotL(plain[1]![1]!), plain[1]![2]], plain[2]];
  ok(str(firstRot) === "50(30(25(20(10,),27),40),70(60,80(,90)))" && str([50, rotR(firstRot[1]!), firstRot[2]]) === str(done), "Q7a: left at 20, then right at 30, gives the final tree");
  const single: Node = [50, rotR(plain[1]!), plain[2]];
  ok(!right(`${P}-q7.a`, pre(plain).join(" ")) && !right(`${P}-q7.a`, pre(single).join(" ")) && !right(`${P}-q7.a`, pre(firstRot).join(" ")), "Q7a: no rotation, a single rotation and the first rotation alone are graded wrong");
  ok(pre(single).join(" ") === "50 20 10 30 25 27 40 70 60 80 90" && !isAVL(single), "Q7a: the single-rotation miscon is that tree, and it is not balanced");
  EXPECT[`${P}-q7.a`] = pre(done).join(" "); EXPECT[`${P}-q7.b`] = "double";
  const M = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1);
  ok(M(5) === 20 && M(4) === 12, "Q7c/d: M(4) = 12, M(5) = 20");
  // every BST on 1..7: which are AVL trees, and which are their roots
  const all = (lo: number, hi: number): (Node | null)[] => { if (lo > hi) return [null]; const out: Node[] = []; for (let r = lo; r <= hi; r++) for (const a of all(lo, r - 1)) for (const b of all(r + 1, hi)) out.push([r, a, b]); return out; };
  const trees = all(1, 7), avls = trees.filter(isAVL), roots = [...new Set(avls.map((t) => t![0]))].sort();
  ok(trees.length === 429 && avls.length === 17 && roots.join(",") === "3,4,5", "Q7e: of the 429 BSTs on 1..7, 17 are AVL trees, with roots 3, 4 and 5");
  ok(isAVL(parse("3(2(1,),5(4,6(,7)))")) && shapeIn("3(2(1,),5(4,6(,7)))"), "Q7e: the drawn tree with root 3 is an AVL tree");
  // the maximum height of an AVL tree with 12 nodes, by building every AVL shape is too many; M(h) <= 12 < M(h+1) gives it
  let maxH = 0; while (M(maxH + 1) <= 12) maxH++;
  Object.assign(EXPECT, { [`${P}-q7.c`]: String(M(5)), [`${P}-q7.d`]: String(maxH), [`${P}-q7.e`]: "5, 3, 4" });
  for (const s of ["3 4 5", "3,4,5", "5 and 4 and 3"]) ok(right(`${P}-q7.e`, s), `Q7e: ${s} is accepted`);
  for (const s of ["4", "2,3,4,5,6", "3,4", "1,2,3,4,5,6,7"]) ok(!right(`${P}-q7.e`, s), `Q7e: ${s} is not accepted`);
}

}

/* ================================================================ mock midterm 2 */
{
  const P = "cse332-mt-mock2";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const perms = <T>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i: number) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  // max-heap percolate down from i, recording the array after each swap; bySmaller swaps with the wrong child
  const downMax = (a: number[], i: number, states?: number[][] | null, bySmaller = false) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= a.length) return a;
      let c = l;
      if (r < a.length && (bySmaller ? a[r] < a[l] : a[r] > a[l])) c = r;
      if (a[c] <= a[i]) return a;
      [a[i], a[c]] = [a[c], a[i]]; i = c; states?.push([...a]);
    }
  };

  /* Q1 */
  { // a) the maximum of 1..7 in a min heap sits at a leaf, and every leaf index holds it in some heap
    const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter((h: number[]) => heapOK(h, minCmp));
    const spots = new Set(heaps.map((h: number[]) => h.indexOf(7)));
    ok([...spots].sort().join() === "3,4,5,6", "m2 Q1a: in min heaps of 1..7 the 7 can be at every leaf (indices 3 to 6) and nowhere else");
  }
  ok([8, 64, 1000].every((n) => Math.log2(2 ** n) === n) && sameCls("n*n + n^1.5 + 100", "n^2"), "m2 Q1b: log(2^N) = N, so f(N) = N² + N^1.5 + 100 is in O(N²)");
  { // c) a front-only singly linked list: enqueue walks from the front to the last node
    let front: ListNode | null = null, steps = 0;
    const enqueue = (v: number) => { const node: ListNode = { v, next: null }; if (!front) { front = node; return; } let x = front; while (x.next) { x = x.next; steps++; } x.next = node; };
    for (let i = 0; i < 500; i++) enqueue(i);
    const before = steps; enqueue(500);
    ok(before === 498 * 499 / 2 && steps - before === 499, "m2 Q1c: with 500 nodes, one more enqueue walks past 499 links: Θ(N)");
  }
  { const T = (n: number): number => (n === 1 ? 1 : T(n / 2) + n); ok([2 ** 5, 2 ** 10, 2 ** 20].every((n) => T(n) === 2 * n - 1), "m2 Q1d: T(N) = T(N/2) + N is 2N − 1, Θ(N)"); }
  { let t = null; for (let k = 0; k < 200; k++) t = avl(t, (k * 37) % 200); ok(isAVL(t) && hgt(t) <= 1.45 * Math.log2(200), "m2 Q1g: an AVL tree on 200 keys has height under 1.45 log₂ 200"); }
  { // f) the smallest n0 for c = 4: 3n² + 10n <= 4n² from n0 on
    const holds = (n: number) => 3 * n * n + 10 * n <= 4 * n * n;
    let n0 = 1; while (!Array.from({ length: 5000 }, (_, i) => n0 + i).every(holds)) n0++;
    ok(n0 === 10 && !holds(9), "m2 Q1f: with c = 4 the smallest n0 is 10"); EXPECT[`${P}-q1.f`] = String(n0);
  }
  { // g) the second largest key is on one root-to-leaf path: count the nodes visited
    let t = null; for (let k = 1; k <= 1000; k++) t = avl(t, k);
    const second = (t: Node|null) => { let x = t, parent = null, seen = 1; while (x![2]) { parent = x; x = x![2]; seen++; } if (x![1]) { let y = x![1]; seen++; while (y[2]) { y = y[2]; seen++; } return { key: y[0], seen }; } return { key: parent![0], seen }; };
    const s = second(t);
    ok(s.key === 999 && s.seen <= hgt(t) + 1, "m2 Q1g: the second largest of 1..1000 is found within one path, at most height + 1 nodes");
  }
  { // h) the smallest value at index 1 of a max heap on 1..7
    const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter((h: number[]) => heapOK(h, maxCmp));
    const atOne = heaps.map((h) => h[1]);
    ok(Math.min(...atOne) === 3 && heaps.some((h) => h.join(" ") === "7 3 6 1 2 4 5") && heapIn([7, 3, 6, 1, 2, 4, 5]), "m2 Q1h: index 1 of a max heap on 1..7 is at least 3; 7 3 6 1 2 4 5 is a valid heap, drawn");
    EXPECT[`${P}-q1.h`] = String(Math.min(...atOne));
  }
  { const n = 200; let last = -1; for (let i = 0; i < n; i++) if (2 * i + 1 < n) last = i; ok(last === 99 && last === Math.floor(n / 2) - 1, "m2 Q1i: the last node with a child in a 200-element heap is index 99"); EXPECT[`${P}-q1.i`] = String(last); }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "N^2", [`${P}-q1.c`]: "N", [`${P}-q1.d`]: "N", [`${P}-q1.e`]: "1", [`${P}-q1.g`]: "log N", [`${P}-q1.j`]: "1" });

  /* Q2: the code with a step counter */
  {
    const sweep = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n * n; j++) { c++; if (j === i) break; } return c; };
    const halves = (n: number) => { let c = 0; for (let i = 1; i < n; i *= 2) for (let j = 1; j < i; j *= 2) c++; return c; };
    const branch = (n: number): number => (n <= 0 ? 1 : 101 + branch(n - 1) + branch(n - 1));
    const climb = (n: number) => { const h = []; let swaps = 0; for (let v = n; v > 0; v--) { h.push(v); let i = h.length - 1; while (i > 0 && h[i] < h[(i - 1) >> 1]) { const p = (i - 1) >> 1; [h[i], h[p]] = [h[p], h[i]]; i = p; swaps++; } } return n + swaps; };
    ok([10, 100, 1000].every((n) => sweep(n) === n * (n + 1) / 2), "m2 Q2a: sweep counts n(n+1)/2: Θ(n²)");
    const lg = [2 ** 10, 2 ** 20, 2 ** 30, 2 ** 40];
    ok(lg.every((n) => halves(n) === Math.log2(n) * (Math.log2(n) - 1) / 2) && !flat(halves, (n: number) => Math.log2(n), lg, 1.5), "m2 Q2b: halves counts log n (log n − 1)/2: Θ(log² n), not log n");
    ok([0, 1, 5, 10, 20].every((n) => branch(n) === 102 * 2 ** n - 101), "m2 Q2c: branch costs 102 · 2ⁿ − 101 (101 per call over 2ⁿ − 1 calls, 1 per base case): Θ(2ⁿ)");
    const ns = [2 ** 10, 2 ** 12, 2 ** 14, 2 ** 16];
    ok(flat(climb, (n: number) => n * Math.log2(n), ns, 1.3) && !flat(climb, (n) => n, ns, 1.3), "m2 Q2d: inserting n..1 into a min heap moves each new value to the root: Θ(n log n), not n");
    { const st: number[][] = []; heapInsert([3, 4, 5, 6, 7], 2, minCmp, st); ok(st.at(-1)![0] === 2, "m2 Q2d: a value smaller than everything percolates to the root"); }
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^2", [`${P}-q2.b`]: "log^2 n", [`${P}-q2.c`]: "2^n", [`${P}-q2.d`]: "n log n" });
  }

  /* Q3 */
  ok(G.relate("n^2", "n^2 log n").o, "m2 Q3a: Θ(n²) is always O(n² log n)");
  ok(G.relate("1", "1").omega && G.relate("log n", "1").omega, "m2 Q3b: a function into 1, 2, 3, … is at least 1, so always Ω(1)");
  ok(!G.relate("n log n", "n").o, "m2 Q3c: Ω(n log n) is never O(n)");
  ok(G.relate("n log n", "n^3").o && G.relate("n log n", "n log n").theta && G.relate("n^3", "n^3").o && !G.relate("n^3", "n log n").theta, "m2 Q3d: O(n³) is sometimes Θ(n log n)");
  ok(!G.relate("sqrt(n)", "log^2 n").o, "m2 Q3e: Θ(√n) is never O(log² n)");
  ok(G.relate("n^3", "n^3").omega && G.relate("n^3", "n^2").omega && G.relate("n^2", "n^2").omega && !G.relate("n^2", "n^3").omega, "m2 Q3f: Ω(n²) is sometimes Ω(n³)");
  ok([1, 10, 100].every((n) => 2 ** (n + 1) / 2 ** n === 2), "m2 Q3g: 2^(n+1) = 2 · 2ⁿ, always Θ(2ⁿ)");
  ok(!G.relate("4^n", "2^n").o, "m2 Q3h: Θ(4ⁿ) is never O(2ⁿ)");
  ok(G.relate("1", "1").o && G.relate("n", "n").o && !G.relate("n^2", "n").o, "m2 Q3i: f = g = h = 1 holds, f = g = h = n fails (n² is not O(n)): sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "always"], ["c", "never"], ["d", "sometimes"], ["e", "never"], ["f", "sometimes"], ["g", "always"], ["h", "never"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: cascade makes three calls on n/2; its loops run about n²/4 and √n times */
  {
    let calls = 0, nested = 0, root = 0;
    const cascade = (n: number) => { calls++; if (n < 4) return n; let sum = 0; for (let i = 0; i < 3; i++) sum += cascade(Math.trunc(n / 2)); for (let j = 0; j < n; j++) for (let k = 0; k < j; k += 2) { sum++; nested++; } for (let m = 0; m * m < n; m++) { sum--; root++; } return sum; };
    const run = (n: number) => { calls = 0; nested = 0; root = 0; cascade(n); return { calls, nested, root }; };
    for (const n of [4, 100, 1000]) {
      const all = run(n), sub = run(Math.trunc(n / 2));
      ok(all.calls === 1 + 3 * sub.calls, `m2 Q4: cascade(${n}) makes exactly 3 calls on n/2`);
      ok(all.nested - 3 * sub.nested === Math.floor(n * n / 4) && all.root - 3 * sub.root === Math.ceil(Math.sqrt(n)), `m2 Q4: cascade(${n}) itself runs the nested loop n²/4 times and the last loop ⌈√n⌉ times`);
    }
    ok(run(3).calls === 1 && run(3).nested === 0, "m2 Q4: n < 4 returns at once");
  }

  /* Q5: T(1) = 1, T(N) = 9T(N/3) + N² */
  for (let k = 0; k <= 9; k++) {
    const N = 3 ** k, T = (n: number): number => (n === 1 ? 1 : 9 * T(n / 3) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 9 ** i * (N / 3 ** i) ** 2;
    ok(T(N) === levels && T(N) === N * N * (k + 1), `m2 Q5: T(3^${k}) = N² at each of log₃ N + 1 levels = N²(log₃ N + 1)`);
    ok(9 ** k === N * N, `m2 Q5: 9^(log₃ N) = N² base cases at N = 3^${k}`);
  }
  ok(flat((N: number) => N * N * (Math.log(N) / Math.log(3) + 1), (N: number) => N * N * Math.log2(N), [3 ** 8, 3 ** 12, 3 ** 16, 3 ** 20], 1.5), "m2 Q5d: N²(log₃ N + 1) is Θ(N² log N)");
  ok((html.match(/data-tree="9T\(N\/3\)\+N\^2"/g) || []).length === 2, "m2 Q5a: the level table is shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "n^2", [`${P}-q5.c`]: "log_3(n)", [`${P}-q5.d`]: "N^2 log N" });
  ok(right(`${P}-q5.c`, "log3 n") && right(`${P}-q5.c`, "log(n)/log(3)") && !right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_9 n"), "m2 Q5c: log base 3 accepted, plain log and base 9 not");

  /* Q6: the max heap 42 35 28 30 17 21 9 12 25 6 */
  {
    const H = [42, 35, 28, 30, 17, 21, 9, 12, 25, 6];
    ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "m2 Q6: the given array is a max heap, drawn as array and tree");
    const ins: number[][] = [], del: number[][] = [];
    const afterIns = heapInsert(H, 38, maxCmp, ins), afterDel = heapDelete(H, maxCmp, del);
    ok(ins.every(arrIn) && heapIn(afterIns), "m2 Q6a: every insert step is drawn, and the final tree");
    ok(del.every(arrIn) && heapIn(afterDel), "m2 Q6b: every deleteMax step is drawn, and the final tree");
    ok(ins[1].join(" ") === "42 35 28 30 38 21 9 12 25 6 17", "m2 Q6a: the keep-climbing miscon is the array after one swap");
    const wrongChild = (() => { const a = [...H]; a[0] = a.pop()!; return downMax(a, 0, null, true); })();
    ok(wrongChild.join(" ") === "28 35 9 30 17 21 6 12 25" && del[0].join(" ") === "6 35 28 30 17 21 9 12 25", "m2 Q6b: the smaller-child and unpercolated miscons are what those mistakes give");
    const B = [5, 12, 3, 18, 7, 20, 9, 14, 1, 16], built = [];
    const a = [...B]; for (let i = (a.length >> 1) - 1; i >= 0; i--) { downMax(a, i); built.push([...a]); }
    ok(arrIn(B) && heapOK(a, maxCmp) && heapIn(a) && built.every(arrIn), "m2 Q6c: the input, the array after each parent and the built heap are drawn; the result is a max heap");
    let one: number[] = []; for (const x of B) one = heapInsert(one, x, maxCmp, []);
    ok(one.join(" ") === "20 16 18 12 14 3 9 5 1 7" && one.join(" ") !== a.join(" "), "m2 Q6c: inserting one at a time gives a different heap (the one-at-a-time miscon)");
    const dec = [...H]; dec[1] = 26; const decSteps = [[...dec]]; downMax(dec, 1, decSteps);
    ok(decSteps.every(arrIn) && heapIn(dec) && heapOK(dec, maxCmp) && decSteps.length === 2, "m2 Q6d: decreaseKey 35 → 26 swaps once, every step drawn, still a max heap");
    ok(!heapOK([42, 30, 28, 25, 17, 21, 9, 12, 26, 6], maxCmp), "m2 Q6d: going one swap too far breaks the heap (the stop-down miscon)");
    ok(afterIns.join(" ") === "42 38 28 30 35 21 9 12 25 6 17" && afterDel.join(" ") === "35 30 28 25 17 21 9 12 6" && a.join(" ") === "20 18 9 14 16 3 5 12 1 7" && dec.join(" ") === "42 30 28 26 17 21 9 12 25 6", "m2 Q6a-d: the keys on the page");
    Object.assign(EXPECT, { [`${P}-q6.a`]: afterIns.join(" "), [`${P}-q6.b`]: afterDel.join(", "), [`${P}-q6.c`]: a.join(" "), [`${P}-q6.d`]: dec.join(", ") });
  }

  /* Q7 */
  {
    const seq = [20, 10, 40, 50, 45, 60, 5, 3];
    let t = null, plain = null; const steps = [];
    for (const k of seq) { const log: string[]|undefined = []; const before = t; t = avl(t, k, log); plain = bstIns(plain, k); steps.push({ k, log, before, after: t }); }
    ok(isAVL(t) && isBST(t) && shapeIn(t), "m2 Q7a: the final tree is a valid AVL tree, drawn");
    ok(steps.map((s) => s.log.join("")).join(",") === ",,,,double,single,,single", "m2 Q7a: 45 causes a double rotation, 60 and 3 a single each, the rest none");
    for (const s of steps.filter((s) => s.log.length)) ok(shapeIn(bstIns(s.before, s.k)) && shapeIn(s.after), `m2 Q7a: inserting ${s.k} is drawn before and after its rotation`);
    ok(shapeIn("20(10,40(,50))") && shapeIn(steps[6].after), "m2 Q7a: the trees after 50 and after 5 are drawn");
    const at40 = bstIns(steps[4].before, 45), mid: Node = [20, at40[1], [40, null, rotR(at40[2]![2]!)]];
    ok(str(mid) === "20(10,40(,45(,50)))" && shapeIn(mid) && str([20, at40[1], rotL(mid[2]!)]) === str(steps[4].after), "m2 Q7a: right at 50, then left at 40, gives the drawn tree");
    const singles = steps.flatMap((s) => s.log).filter((x) => x === "single").length, doubles = steps.flatMap((s) => s.log).filter((x) => x === "double").length;
    ok(!right(`${P}-q7.a`, pre(plain).join(" ")) && pre(plain).join(" ") === "20 10 5 3 40 50 45 60", "m2 Q7a: the plain BST insert is graded wrong");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(t).join(" "), [`${P}-q7.b`]: String(singles), [`${P}-q7.c`]: String(doubles) });
    const trees = ["50(30(20,40(35,)),70(,80))", "10(5(2,12),15(13,20))", "20(10(5(3,),),30(25,40(,50)))"].map(parse);
    const valid = trees.map((x) => (isBST(x) && isAVL(x) ? "valid" : "invalid"));
    ok(valid.join() === "valid,invalid,invalid" && isAVL(trees[1]) && !isBST(trees[1]) && isBST(trees[2]) && !isAVL(trees[2]), "m2 Q7d: i) valid; ii) balanced but not a BST; iii) a BST but not balanced");
    valid.forEach((v, i) => { EXPECT[`${P}-q7.d${i + 1}`] = v; });
    // e) every AVL shape of height 4 with the fewest nodes, and its leaves
    const shapes = (h: number): (Node | null)[] => (h < 0 ? [null] : h === 0 ? [[0, null, null]] : [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]].flatMap(([a, b]) => shapes(a).flatMap((l) => shapes(b).map((r) => [0, l, r]))));
    const leaves = (x: Node | null): number => (!x ? 0 : !x[1] && !x[2] ? 1 : leaves(x[1]) + leaves(x[2]));
    const all4 = shapes(4), fewest = Math.min(...all4.map(size)), smallest = all4.filter((x: Node|null) => size(x) === fewest);
    ok(all4.every(isAVL) && fewest === 12 && smallest.length > 1 && new Set(smallest.map(leaves)).size === 1 && leaves(smallest[0]) === 5, `m2 Q7e: all ${smallest.length} smallest AVL trees of height 4 have 12 nodes and 5 leaves`);
    const drawn = parse("8(5(3(2(1,),4),7(6,)),11(10(9,),12))");
    ok(isBST(drawn) && isAVL(drawn) && hgt(drawn) === 4 && size(drawn) === 12 && leaves(drawn) === 5 && shapeIn(drawn), "m2 Q7e: the drawn tree is a 12-node AVL tree of height 4 with 5 leaves");
    ok(2 ** 4 === 16, "m2 Q7e: a full tree of height 4 has 16 leaves (the full-leaves miscon)");
    EXPECT[`${P}-q7.e`] = String(leaves(smallest[0]));
  }
}

/* ================================================================ mock midterm 3 */
{
  const P = "cse332-mt-mock3";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const unbalanced = (t: Node | null): number[] => (!t ? [] : [...(Math.abs(bal(t)) > 1 ? [t[0]] : []), ...unbalanced(t[1]), ...unbalanced(t[2])]);
  const perms = <T>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i: number) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  // min-heap percolate down from i, recording the array after each swap; byLarger swaps with the wrong child
  const downMin = (a: number[], i: number, states?: number[][] | null, byLarger = false) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= a.length) return a;
      let c = l;
      if (r < a.length && (byLarger ? a[r] > a[l] : a[r] < a[l])) c = r;
      if (a[c] >= a[i]) return a;
      [a[i], a[c]] = [a[c], a[i]]; i = c; states?.push([...a]);
    }
  };
  const delMin = (h: number[], states?: number[][] | null, byLarger?: boolean) => { const a = [...h]; a[0] = a.pop()!; states?.push([...a]); return downMin(a, 0, states, byLarger); };

  /* Q1 */
  { // a) a min heap doesn't say which side a value is on: in heaps of 1..7, 5 can be in either subtree and at several depths
    const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter((h: number[]) => heapOK(h, minCmp));
    const spots = new Set(heaps.map((h: number[]) => h.indexOf(5)));
    ok(spots.size >= 5 && [1, 2].some((i) => spots.has(i)) && [3, 6].every((i) => spots.has(i)), "m3 Q1a: in min heaps of 1..7 the value 5 shows up on both sides and at several depths, so a search can't follow one path");
  }
  ok([2, 16, 1024].every((n) => Math.abs(n * Math.log2(n ** 4) - 4 * n * Math.log2(n)) < 1e-6) && sameCls("4 n log n + n^1.5 + 50", "n^1.5") && !sameCls("n^1.5", "n log n"), "m3 Q1b: N log(N⁴) = 4N log N, so f(N) is in O(N^1.5)");
  ok(right(`${P}-q1.b`, "n sqrt(n)") && right(`${P}-q1.b`, "N^(3/2)"), "m3 Q1b: N √N typed other ways is accepted");
  { const T = (n: number): number => (n === 1 ? 1 : T(n - 1) + n); ok([10, 100, 1000].every((n) => T(n) === n * (n + 1) / 2), "m3 Q1c: T(N) = T(N − 1) + N is N(N + 1)/2, Θ(N²)"); }
  { // d) the largest c with 3n² − 2n >= c n² for every n >= 1: the ratio 3 − 2/n is smallest at n = 1
    const need = Math.min(...Array.from({ length: 2000 }, (_, i) => (3 * (i + 1) ** 2 - 2 * (i + 1)) / (i + 1) ** 2));
    ok(need === 1, "m3 Q1d: with n0 = 1 the largest c is 1"); EXPECT[`${P}-q1.d`] = String(need);
  }
  { // e) a complete tree of 1000 nodes: the last index's depth
    const n = 1000, h = Math.floor(Math.log2(n - 1 + 1)); let d = 0; for (let i = n - 1; i > 0; i = (i - 1) >> 1) d++;
    ok(d === h && h === 9, "m3 Q1e: the last of 1000 heap nodes is at depth 9"); EXPECT[`${P}-q1.e`] = String(d);
  }
  { const par = (i: number) => (i - 1) >> 1; ok(par(20) === 9 && par(9) === 4 && [19, 20].includes(2 * 9 + 1) && 2 * 4 + 1 === 9, "m3 Q1f: 20's parent is 9, 9's parent is 4"); EXPECT[`${P}-q1.f`] = String(par(par(20))); ok(Math.floor(Math.floor(20 / 2) / 2) === 5, "m3 Q1f: the 1-indexed formula gives 5 (the one-indexed miscon)"); }
  ok([1, 2, 3].every((n) => Math.abs(3 ** (Math.log(n) / Math.log(3)) - n) < 1e-9) && [1, 5, 10].every((n) => 2 ** (n + 3) === 8 * 2 ** n) && sameCls("8 * 2^n + n^10 + n", "2^n"), "m3 Q1g: 3^(log₃ N) = N and 2^(N+3) = 8 · 2^N, so f(N) is in O(2^N)");
  { const t = [40, 20, 60, 10, 30, 50, 70, 25].reduce(bstIns, null);
    ok(shapeIn(t) && post(t).join(" ") === "10 25 30 20 50 70 60 40", "m3 Q1h: the BST is drawn, and its post-order is 10 25 30 20 50 70 60 40");
    ok(pre(t).join(" ") === "40 20 10 30 25 60 50 70" && keysOf(t).join(" ") === "10 20 25 30 40 50 60 70", "m3 Q1h: the pre-order and in-order miscons are those traversals");
    EXPECT[`${P}-q1.h`] = post(t).join(", "); }
  { // i) five deleteMins on N items swap down at most floor(log2 m) levels each
    const five = (N: number) => { let s = 0; for (let k = 0; k < 5; k++) s += Math.floor(Math.log2(N - k)); return s; };
    ok(flat(five, (N: number) => Math.log2(N), [2 ** 10, 2 ** 20, 2 ** 30, 2 ** 40], 1.2), "m3 Q1i: 5 deleteMins cost Θ(log N)"); }
  { // j) pop from the tail of a singly linked list walks to the node before it
    const nodes = Array.from({ length: 300 }, (_, i): ListNode => ({ v: i, next: null })); nodes.forEach((x, i) => { x.next = nodes[i + 1] || null; });
    let steps = 0, x = nodes[0]; while (x.next !== nodes.at(-1)) { x = x.next!; steps++; }
    ok(steps === 298, "m3 Q1j: with 300 nodes, finding the node before the last walks 298 links: Θ(N)"); }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "N^1.5", [`${P}-q1.c`]: "N^2", [`${P}-q1.g`]: "2^N", [`${P}-q1.i`]: "log N", [`${P}-q1.j`]: "N" });

  /* Q2: the code with a step counter */
  {
    const tally = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j * j < i; j++) c++; return c; };
    const spiral = (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 1; j <= i * i; j *= 2) c++; return c; };
    const quarter = (n: number): number => (n < 4 ? 1 : 1 + quarter(Math.trunc(n / 4)) + quarter(Math.trunc(n / 4)));
    const gauge = (n: number) => { const h: number[] = []; let steps = 0, swaps = 0; for (let i = 0; i < n; i++) { const st: number[][] = []; heapInsert(h, n * n + i, minCmp, st).forEach((v, k) => { h[k] = v; }); swaps += st.length - 1; steps++; } for (let j = 0; j < h[0]; j += n) steps++; return { steps, swaps, min: h[0] }; };
    const ns = [2 ** 10, 2 ** 12, 2 ** 14, 2 ** 16];
    ok(flat(tally, (n: number) => n ** 1.5, ns, 1.2) && !flat(tally, (n: number) => n * n, ns, 1.2), "m3 Q2a: tally is Θ(n^1.5), not n²");
    ok(flat(spiral, (n: number) => n * Math.log2(n), ns, 1.3) && !flat(spiral, (n) => n, ns, 1.3), "m3 Q2b: spiral is Θ(n log n), not n");
    const q = [4 ** 6, 4 ** 8, 4 ** 10, 4 ** 12];
    ok(flat(quarter, (n: number) => Math.sqrt(n), q, 1.2) && !flat(quarter, (n: number) => Math.log2(n), q, 1.2) && quarter(4 ** 8) === 2 ** 9 - 1, "m3 Q2c: quarter on 4^8 makes 2^8 = √n base calls and 2^8 − 1 others: Θ(√n)");
    ok([100, 1000, 5000].every((n) => { const g = gauge(n); return g.swaps === 0 && g.min === n * n && g.steps === 2 * n; }), "m3 Q2d: gauge's inserts never percolate, findMin is n², and the loop runs n times: Θ(n)");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^1.5", [`${P}-q2.b`]: "n log n", [`${P}-q2.c`]: "sqrt n", [`${P}-q2.d`]: "n" });
    ok(right(`${P}-q2.a`, "n sqrt n") && right(`${P}-q2.c`, "n^(1/2)") && right(`${P}-q2.c`, "√n"), "m3 Q2a/c: roots typed other ways are accepted");
  }

  /* Q3 */
  ok(G.relate("log n", "sqrt(n)").o, "m3 Q3a: Θ(log n) is always O(√n)");
  ok(!G.relate("n^2", "n log n").o, "m3 Q3b: Ω(n²) is never O(n log n)");
  ok(G.relate("log n", "log n").omega && G.relate("log n", "log^2 n").o && G.relate("n", "log n").omega && !G.relate("n", "log^2 n").o, "m3 Q3c: f = log n is, f = n isn't: sometimes");
  ok(G.relate("n^3", "2^n").o && G.relate("n^3", "n^3").omega && G.relate("1", "2^n").o && !G.relate("1", "n^3").omega, "m3 Q3d: f = n³ is, f = 1 isn't: sometimes");
  ok(!G.relate("n^2 log n", "n^2").o, "m3 Q3e: Θ(n² log n) is never O(n²)");
  ok([10, 1000, 2 ** 20].every((n) => Math.abs(Math.log2(n) / Math.log10(n) - 1 / Math.log10(2)) < 1e-9), "m3 Q3f: log₂ n / log₁₀ n is the constant 1/log₁₀ 2, so always Θ");
  ok(!G.relate("1", "log n").omega, "m3 Q3g: O(1) is never Ω(log n)");
  ok([[1, 2], [3, 1], [5, 7]].every(([fc, gc]) => { const f = (n: number) => fc * n, g = (n: number) => gc * n * n, c = fc / gc; return [1, 10, 100].every((n) => f(n) <= c * g(n) && g(n) >= f(n) / c); }), "m3 Q3h: f <= c g is g >= f / c, the same inequality");
  ok(G.relate("n", "n").o && G.relate("1", "n").o && !G.relate("n", "1").o, "m3 Q3i: f = g = n holds, f = 1 with g = n fails: sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "never"], ["c", "sometimes"], ["d", "sometimes"], ["e", "never"], ["f", "always"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: ripple makes one call on n − 2 and two on n/4; its loops run n⌈log₂ n⌉ and 1000 times */
  {
    let calls = 0, nested = 0, fixed = 0;
    const ripple = (n: number): number => { calls++; if (n < 8) return n; let total = ripple(n - 2); for (let i = 0; i < n; i++) for (let j = 1; j < n; j *= 2) { total++; nested++; } for (let k = 0; k < 2; k++) total += ripple(Math.trunc(n / 4)); for (let m = 0; m < 1000; m++) { total--; fixed++; } return total; };
    const run = (n: number) => { calls = 0; nested = 0; fixed = 0; ripple(n); return { calls, nested, fixed }; };
    for (const n of [8, 33, 100]) {
      const all = run(n), a = run(n - 2), b = run(Math.trunc(n / 4));
      ok(all.calls === 1 + a.calls + 2 * b.calls, `m3 Q4: ripple(${n}) makes one call on n − 2 and two on n/4`);
      ok(all.nested - a.nested - 2 * b.nested === n * Math.ceil(Math.log2(n)) && all.fixed - a.fixed - 2 * b.fixed === 1000, `m3 Q4: ripple(${n}) itself runs the nested loop n⌈log₂ n⌉ times and the m loop 1000 times`);
    }
    ok(run(7).calls === 1 && run(7).nested === 0, "m3 Q4: n < 8 returns at once");
  }

  /* Q5: T(1) = 1, T(N) = 8T(N/2) + N² */
  for (let k = 0; k <= 12; k++) {
    const N = 2 ** k, T = (n: number): number => (n === 1 ? 1 : 8 * T(n / 2) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 8 ** i * (N / 2 ** i) ** 2;
    ok(T(N) === levels && T(N) === 2 * N ** 3 - N * N, `m3 Q5: T(2^${k}) = sum of 2^i N² over levels 0..log₂ N = 2N³ − N²`);
    ok(8 ** k === N ** 3, `m3 Q5: 8^(log₂ N) = N³ base cases at N = 2^${k}`);
  }
  ok([0, 1, 2, 5].every((i) => 8 ** i / 4 ** i === 2 ** i), "m3 Q5b: 8^i calls of N²/4^i each is 2^i N²");
  ok((html.match(/data-tree="8T\(N\/2\)\+N\^2"/g) || []).length === 2, "m3 Q5a: the level table is shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*n^2", [`${P}-q5.c`]: "log_2 n", [`${P}-q5.d`]: "N^3" });
  for (const s of ["log n", "log2 n", "lg n", "log₂ n", "log_2(n)"]) ok(right(`${P}-q5.c`, s), `m3 Q5c: ${s} is accepted`);
  for (const s of ["log_8 n", "log_4 n", "n"]) ok(!right(`${P}-q5.c`, s), `m3 Q5c: ${s} is not accepted`);

  /* Q6: the min heap 1 4 3 6 5 8 10 9 7 12 11 */
  {
    const H = [1, 4, 3, 6, 5, 8, 10, 9, 7, 12, 11];
    ok(heapOK(H, minCmp) && arrIn(H) && heapIn(H), "m3 Q6: the given array is a min heap, drawn as array and tree");
    const ins: number[][] = [], del1: number[][] = [], del2: number[][] = [];
    const afterIns = heapInsert(H, 2, minCmp, ins);
    const once = delMin(H, del1), twice = delMin(once, del2);
    ok(ins.every(arrIn) && heapIn(afterIns) && ins.length === 3, "m3 Q6a: every insert step is drawn (two swaps), and the final tree");
    ok(del1.every(arrIn) && heapIn(once) && del2.every(arrIn) && heapIn(twice), "m3 Q6b: every step of both deleteMins is drawn, and the tree after each");
    ok(heapOK(twice, minCmp) && once.join(" ") === "3 4 8 6 5 11 10 9 7 12" && ins[1].join(" ") === "1 4 3 6 5 2 10 9 7 12 11 8", "m3 Q6a/b: the one-removal and keep-climbing miscons are those intermediate arrays");
    const wrong = delMin(delMin(H, null, true), null, true);
    ok(wrong.join(" ") === "6 9 3 11 5 8 10 12 7" && !heapOK(wrong, minCmp), "m3 Q6b: swapping with the larger child twice gives the smaller-child miscon, not a heap");
    ok(afterIns.join(" ") === "1 4 2 6 5 3 10 9 7 12 11 8" && twice.join(" ") === "4 5 8 6 12 11 10 9 7", "m3 Q6a/b: the keys on the page");
    // c) every min heap on 1..7: the values at index 2
    const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter((h: number[]) => heapOK(h, minCmp));
    const at2 = [...new Set(heaps.map((h) => h[2]))].sort((x, y) => x - y);
    ok(heaps.length === 80 && at2.join(",") === "2,3,4,5", "m3 Q6c: in the 80 min heaps of 1..7, index 2 holds exactly 2, 3, 4 or 5");
    ok([[1, 3, 2, 4, 5, 6, 7], [1, 2, 5, 3, 4, 6, 7]].every((h) => heapOK(h, minCmp) && heapIn(h)), "m3 Q6c: the two drawn heaps (2 and 5 at index 2) are valid");
    Object.assign(EXPECT, { [`${P}-q6.a`]: afterIns.join(" "), [`${P}-q6.b`]: twice.join(", "), [`${P}-q6.c`]: "5, 2, 4, 3" });
    for (const s of ["2 3 4 5", "2,3,4,5", "5 and 4 and 3 and 2"]) ok(right(`${P}-q6.c`, s), `m3 Q6c: ${s} is accepted`);
    for (const s of ["2,3", "3,4,5", "2,3,4,5,6", "2,3,4,5,6,7", "none"]) ok(!right(`${P}-q6.c`, s), `m3 Q6c: ${s} is not accepted`);
  }

  /* Q7 */
  {
    const start = parse("25(12(6(3,),18),60(40(32,48),70))");
    ok(isBST(start) && isAVL(start) && hgt(start) === 3 && shapeIn(start), "m3 Q7a: the given tree is a valid AVL tree of height 3, drawn");
    const log: string[] = [], done = avl(start, 45, log), plain = bstIns(start, 45);
    ok(log.join() === "double" && isAVL(done) && shapeIn(done) && shapeIn(plain), "m3 Q7a: inserting 45 takes one double rotation; the plain insert and the final tree are drawn");
    ok(unbalanced(plain).join() === "60", "m3 Q7b: after the plain insert, 60 is the only unbalanced node");
    const sub = plain[2]!, first: Node = [25, plain[1], [60, rotL(sub[1]!), sub[2]]];
    ok(shapeIn(first) && str([25, plain[1], rotR(first[2]!)]) === str(done) && done[0] === 25 && done[2]![0] === 48, "m3 Q7a: left at 40, then right at 60 (below the root), gives the final tree; the first step is drawn");
    const single: Node = [25, plain[1], rotR(sub)];
    ok(!isAVL(single) && pre(single).join(" ") === "25 12 6 3 18 40 32 60 48 45 70" && pre(first).join(" ") === "25 12 6 3 18 60 48 40 32 45 70" && pre(plain).join(" ") === "25 12 6 3 18 60 40 32 48 45 70", "m3 Q7a: the single-rotation, first-rotation and no-rotation miscons are those trees");
    for (const t of [plain, single, first]) ok(!right(`${P}-q7.a`, pre(t).join(" ")), `m3 Q7a: ${pre(t).join(" ")} is graded wrong`);
    const M = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1), full = (h: number) => 2 ** (h + 1) - 1;
    let maxH = 0; while (M(maxH + 1) <= 40) maxH++;
    let minH = 0; while (full(minH) < 40) minH++;
    ok(maxH === 6 && minH === 5 && M(6) === 33 && M(7) === 54, "m3 Q7c: 40 nodes allow height up to 6 (M(6) = 33 <= 40 < 54 = M(7)); the shortest is 5 (the min-not-max miscon)");
    // d) every smallest AVL shape of height 5 whose left subtree is taller: its right subtree's size. All AVL shapes of
    // height 5 are about 10^10, so build only the smallest: a smallest tree's subtrees are themselves smallest.
    const PAIRS = (h: number) => [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]];
    const fewestAt = (h: number): number => (h < 0 ? 0 : h === 0 ? 1 : 1 + Math.min(...PAIRS(h).map(([a, b]): number => fewestAt(a) + fewestAt(b))));
    const smallest = (h: number): (Node | null)[] => (h < 0 ? [null] : h === 0 ? [[0, null, null]] : PAIRS(h).filter(([a, b]) => 1 + fewestAt(a) + fewestAt(b) === fewestAt(h)).flatMap(([a, b]) => smallest(a).flatMap((l) => smallest(b).map((r) => [0, l, r]))));
    const all5 = smallest(5), leftTall = all5.filter((x) => hgt(x![1]) > hgt(x![2]));
    ok(fewestAt(5) === M(5) && all5.every((x: Node|null) => isAVL(x) && hgt(x) === 5 && size(x) === 20), `m3 Q7d: all ${all5.length} smallest AVL trees of height 5 have 20 nodes`);
    ok(leftTall.length > 1 && leftTall.every((x) => size(x![2]) === 7 && size(x![1]) === 12), `m3 Q7d: all ${leftTall.length} of them with the taller left side have 7 nodes on the right`);
    const drawn = parse("13(8(5(3(2(1,),4),7(6,)),11(10(9,),12)),18(16(15(14,),17),20(19,)))")!;
    ok(isBST(drawn) && isAVL(drawn) && hgt(drawn) === 5 && size(drawn) === 20 && size(drawn[2]) === 7 && hgt(drawn[1]) === 4 && shapeIn(drawn), "m3 Q7d: the drawn tree is a 20-node AVL tree of height 5 with 7 nodes on its right");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(done).join(" "), [`${P}-q7.b`]: unbalanced(plain)[0].toString(), [`${P}-q7.c`]: String(maxH), [`${P}-q7.d`]: String(size(leftTall[0]![2])) });
  }
}

/* ================================================================ mock midterm 4 */
{
  const P = "cse332-mt-mock4";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const perms = <T>(xs: T[]): T[][] => (xs.length <= 1 ? [xs] : xs.flatMap((x, i: number) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  const downMax = (a: number[], i: number, bySmaller = false) => {
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= a.length) return a;
      let c = l;
      if (r < a.length && (bySmaller ? a[r] < a[l] : a[r] > a[l])) c = r;
      if (a[c] <= a[i]) return a;
      [a[i], a[c]] = [a[c], a[i]]; i = c;
    }
  };

  /* Q1 */
  { // a) an array stack with its top at index 0: a push shifts every element
    const stack: number[] = []; let moves = 0;
    const push = (v: number) => { for (let i = stack.length; i > 0; i--) { stack[i] = stack[i - 1]; moves++; } stack[0] = v; };
    for (let i = 0; i < 300; i++) push(i);
    const before = moves; push(300);
    ok(moves - before === 300 && stack[0] === 300, "m4 Q1a: a push onto 300 elements with the top at index 0 moves all 300: Θ(N)");
  }
  ok([4, 16, 1024].every((n) => 2 ** Math.log2(n) === n) && sameCls("n^1.1 + n*log^5 n + n", "n^1.1") && !sameCls("n log^5 n", "n^1.1"), "m4 Q1b: 2^(log₂ N) = N, and N^1.1 + N log⁵ N + N is in O(N^1.1)");
  { const T = (n: number): number => (n === 1 ? 1 : 4 * T(n / 2) + 1); ok([2, 2 ** 5, 2 ** 10, 2 ** 20].every((n) => 3 * T(n) === 4 * n * n - 1), "m4 Q1c: T(N) = 4T(N/2) + 1 is (4N² − 1)/3, Θ(N²)"); }
  { // d) Floyd's buildHeap: the worst-case swaps (each parent sinks to the bottom) sum to Θ(N)
    const swaps = (n: number) => { let s = 0; for (let i = (n >> 1) - 1; i >= 0; i--) { let j = i; while (2 * j + 1 < n) { j = 2 * j + 1; s++; } } return s; };
    ok(flat(swaps, (n) => n, [2 ** 10, 2 ** 14, 2 ** 18, 2 ** 20], 1.2) && [2 ** 10, 2 ** 20].every((n) => swaps(n) < n) && !flat(swaps, (n: number) => n * Math.log2(n), [2 ** 10, 2 ** 14, 2 ** 18, 2 ** 20], 1.2), "m4 Q1d: buildHeap's worst-case swaps are under N and Θ(N), not Θ(N log N)");
  }
  { // e) the smallest n0 with 2^n >= n^3 from n0 on (c = 1)
    const holds = (n: number) => 2 ** n >= n ** 3;
    let n0 = 1; while (!Array.from({ length: 200 }, (_, i) => n0 + i).every(holds)) n0++;
    ok(n0 === 10 && holds(1) && !holds(2) && !holds(9), "m4 Q1e: 2ⁿ ≥ n³ holds at 1, fails from 2 to 9, holds from 10 on"); EXPECT[`${P}-q1.e`] = String(n0);
  }
  { const n = 1000, leaves = Array.from({ length: n }, (_, i) => i).filter((i) => 2 * i + 1 >= n).length; ok(leaves === 500, "m4 Q1f: 500 of the 1000 indices have no child"); EXPECT[`${P}-q1.f`] = String(leaves); }
  ok([2 ** 8, 2 ** 20, 2 ** 40].every((n) => Math.abs(Math.log(n * n) / Math.log(4) - Math.log2(n)) < 1e-9 && Math.abs(Math.log2(Math.sqrt(n)) ** 2 - Math.log2(n) ** 2 / 4) < 1e-6) && sameCls("log n + log^2 n", "log^2 n"), "m4 Q1g: log₄(N²) = log₂ N and log²(√N) = ¼ log² N, so O(log² N)");
  { // h) 1..N in increasing order into a min heap: no new value ever moves
    const st: number[][] = []; let h: number[] = []; for (let v = 1; v <= 1000; v++) h = heapInsert(h, v, minCmp, st);
    ok(st.length === 1000 && heapOK(h, minCmp), "m4 Q1h: inserting 1..1000 in order into a min heap makes no swap at all: Θ(N)");
  }
  { // i) rebuild the BST from its pre-order
    let t = null; for (const k of [20, 9, 4, 12, 15, 30, 25, 40, 35]) t = bstIns(t, k);
    ok(pre(t).join(" ") === "20 9 4 12 15 30 25 40 35" && shapeIn(t), "m4 Q1i: inserting the pre-order rebuilds the same BST, drawn");
    ok(keysOf(t).join(" ") === "4 9 12 15 20 25 30 35 40", "m4 Q1i: its in-order is the sorted keys (the inorder-not-post miscon)");
    EXPECT[`${P}-q1.i`] = post(t).join(" ");
  }
  { // j) N deleteMins on a heap of N²: each costs floor(log₂ size)
    const cost = (N: number) => { let s = 0; for (let m = N * N; m > N * N - N; m--) s += Math.floor(Math.log2(m)); return s; };
    ok(flat(cost, (N: number) => N * Math.log2(N), [2 ** 6, 2 ** 9, 2 ** 12, 2 ** 15], 1.2) && !flat(cost, (N) => N, [2 ** 6, 2 ** 9, 2 ** 12, 2 ** 15], 1.2), "m4 Q1j: N deleteMins from N² elements cost Θ(N log N)");
  }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "N^1.1", [`${P}-q1.c`]: "N^2", [`${P}-q1.d`]: "N", [`${P}-q1.g`]: "log^2 N", [`${P}-q1.h`]: "N", [`${P}-q1.j`]: "N log N" });

  /* Q2: the code with a step counter */
  {
    const passes = (n: number) => { let p = 0; for (let i = 2; i < n; i = i * i) p++; return p; };
    const squares = (n: number) => { let c = 0; for (let i = 2; i < n; i = i * i) for (let j = n; j > 0; j--) c++; return c; };
    ok([5, 17, 100, 300, 70000].every((n) => squares(n) === n * passes(n)), "m4 Q2a: the inner loop runs exactly n times per outer pass");
    ok([3, 5, 17, 257, 65537, 2 ** 32 + 1].every((n) => passes(n) === Math.ceil(Math.log2(Math.log2(n)))), "m4 Q2a: the outer loop makes ⌈log₂ log₂ n⌉ passes");
    const unstack = (n: number) => { const s = []; for (let i = 1; i <= n; i *= 2) s.push(i); let c = 0, ops = s.length; while (s.length) { const x = s.pop()!; ops++; for (let j = 0; j < x; j++) c++; } return { c, ops }; };
    ok([1, 7, 8, 1000, 2 ** 20].every((n) => { const { c } = unstack(n); const top = 2 ** Math.floor(Math.log2(n)); return c === 2 * top - 1 && c < 2 * n; }), "m4 Q2b: the pops run 2^(k+1) − 1 < 2n inner steps in all: Θ(n)");
    ok(unstack(2 ** 20).ops === 42, "m4 Q2b: 21 pushes and 21 pops for n = 2²⁰ (the pop-work miscon counts only these)");
    const prune = (n: number): number => { if (n < 4) return 1; let s = 0; for (let i = 0; i * i < n; i++) s++; return s + 1 + prune(Math.trunc(n / 4)) + prune(Math.trunc(n / 4)); };
    const ps = [4 ** 6, 4 ** 8, 4 ** 10, 4 ** 12];
    ok(flat(prune, (n: number) => Math.sqrt(n) * Math.log2(n), ps, 1.3) && !flat(prune, (n: number) => Math.sqrt(n), ps, 1.3) && !flat(prune, (n) => n, ps, 1.3), "m4 Q2c: prune is Θ(√n log n), not √n or n");
    const pick = (n: number) => { let c = 0; for (let i = 0; i < n; i++) { if (i * i < n) for (let j = 0; j < n; j++) c++; else c++; } return c; };
    ok([16, 100, 10000].every((n) => pick(n) === Math.sqrt(n) * n + (n - Math.sqrt(n))), "m4 Q2d: pick counts n√n + n − √n at perfect squares");
    ok(flat(pick, (n: number) => n ** 1.5, [1e4, 4e4, 1.6e5, 6.4e5], 1.2) && !flat(pick, (n: number) => n * n, [1e4, 4e4, 1.6e5, 6.4e5], 1.2), "m4 Q2d: pick is Θ(n^1.5), not n²");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log log n", [`${P}-q2.b`]: "n", [`${P}-q2.c`]: "sqrt(n) log n", [`${P}-q2.d`]: "n^1.5" });
  }

  /* Q3 */
  ok(G.relate("log n", "sqrt(n)").o && Math.log2(16) === Math.sqrt(16), "m4 Q3a: Θ-class log n is O(√n), equal at 16");
  ok(G.relate("n^2", "n^2 + n log n").theta, "m4 Q3b: n² is always Θ(n² + n log n)");
  ok(!G.relate("2^n", "n^100").o, "m4 Q3c: Ω(2ⁿ) is never O(n¹⁰⁰)");
  ok(G.relate("n^2", "n^2").o && G.relate("n^2", "n log n").omega && G.relate("1", "n^2").o && !G.relate("1", "n log n").omega, "m4 Q3d: n² is both, 1 is O(n²) but not Ω(n log n): sometimes");
  ok(G.relate("n log n", "n").omega && [2, 16, 1024].every((n) => n * Math.log2(n) >= n), "m4 Q3e: n log n ≥ n from n = 2 on, so Θ(n log n) is always Ω(n)");
  ok(G.relate("n", "2^n").o && G.relate("n", "n^2").o && !G.relate("2^n", "n^2").o, "m4 Q3f: n is O(2ⁿ) and O(n²); 2ⁿ is not O(n²): sometimes");
  ok([4, 1024, 2 ** 30].every((n) => 2 ** Math.log2(n) === n) && !G.relate("n^2", "n").o, "m4 Q3g: 2^(log₂ n) = n, and Θ(n²) is never O(n)");
  ok(G.relate("n log n", "n log n").theta && G.relate("3n", "n").theta && G.relate("n", "3n").theta, "m4 Q3h: Θ is symmetric");
  ok(G.relate("2n", "n").o && !G.relate("4^n", "2^n").o && G.relate("2^n", "2^n").o, "m4 Q3i: f = 2n is O(n) but 2^(2n) = 4ⁿ is not O(2ⁿ); f = g = n holds: sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "always"], ["c", "never"], ["d", "sometimes"], ["e", "always"], ["f", "sometimes"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: weave makes two calls on n − 2; its loops run n⌊log₂ n⌋ times and 100 times */
  {
    let calls = 0, nested = 0, flatLoop = 0;
    const weave = (n: number): number => { calls++; if (n <= 5) return n * n; let total = weave(n - 2) + weave(n - 2); for (let i = 0; i < n; i++) for (let j = n; j > 1; j = Math.trunc(j / 2)) { total++; nested++; } for (let k = 0; k < 100; k++) { total--; flatLoop++; } return total; };
    const run = (n: number) => { calls = 0; nested = 0; flatLoop = 0; weave(n); return { calls, nested, flatLoop }; };
    for (const n of [6, 9, 16]) {
      const all = run(n), sub = run(n - 2);
      ok(all.calls === 1 + 2 * sub.calls, `m4 Q4: weave(${n}) makes exactly 2 calls on n − 2`);
      ok(all.nested - 2 * sub.nested === n * Math.floor(Math.log2(n)) && all.flatLoop - 2 * sub.flatLoop === 100, `m4 Q4: weave(${n}) itself runs the nested loop n⌊log₂ n⌋ times and the k loop 100 times`);
    }
    ok(run(5).calls === 1 && run(5).nested === 0 && run(5).flatLoop === 0, "m4 Q4: n ≤ 5 returns at once");
  }

  /* Q5: T(1) = 1, T(N) = 5T(N/3) + N² */
  for (let k = 0; k <= 12; k++) {
    const N = 3 ** k, T = (n: number): number => (n === 1 ? 1 : 5 * T(n / 3) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 5 ** i * (N / 3 ** i) ** 2;
    ok(T(N) === levels && N * N <= T(N) && 4 * T(N) <= 9 * N * N, `m4 Q5: T(3^${k}) is the level sum, between N² and 9N²/4`);
    ok(Math.abs(N * N * (5 / 9) ** k - 5 ** k) <= 1e-6 * 5 ** k, `m4 Q5: at level log₃ N the formula N²(5/9)^i gives the 5^k base cases at N = 3^${k}`);
  }
  ok(flat((N: number) => { const T = (n: number): number => (n === 1 ? 1 : 5 * T(n / 3) + n * n); return T(N); }, (N: number) => N * N, [3 ** 6, 3 ** 9, 3 ** 12, 3 ** 15], 1.2), "m4 Q5d: T(N) is Θ(N²)");
  ok((html.match(/data-tree="5T\(N\/3\)\+N\^2"/g) || []).length === 2, "m4 Q5a: the level table is shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "5^i*(n/3^i)^2", [`${P}-q5.c`]: "log_3(n)", [`${P}-q5.d`]: "N^2" });
  ok(right(`${P}-q5.b`, "n^2*(5/9)^i") && right(`${P}-q5.b`, "5^i n^2/9^i"), "m4 Q5b: the level work is accepted in either form");
  ok(right(`${P}-q5.c`, "log3 n") && !right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_5 n"), "m4 Q5c: log base 3 accepted, plain log and base 5 not");

  /* Q6: the max heap 60 48 55 30 41 52 19 22 27 35, given as a tree */
  {
    const H = [60, 48, 55, 30, 41, 52, 19, 22, 27, 35];
    ok(heapOK(H, maxCmp) && heapIn(H) && arrIn(H), "m4 Q6: the given tree is a max heap, drawn; its array is in the answer");
    { let t = null; const at = (i: number): Node | null => (i < H.length ? [H[i], at(2 * i + 1), at(2 * i + 2)] : null); t = at(0); ok(pre(t).join(" ") === "60 48 30 22 27 41 35 55 52 19", "m4 Q6a: the preorder-not-level miscon is the tree's pre-order"); }
    const ins: number[][] = [], del: number[][] = [];
    const afterIns = heapInsert(H, 50, maxCmp, ins), afterDel = heapDelete(afterIns, maxCmp, del);
    ok(ins.length === 3 && ins.every(arrIn) && heapIn(afterIns), "m4 Q6b: 50 swaps twice; every insert step is drawn, and the final tree");
    ok(ins[0].join(" ") === "60 48 55 30 41 52 19 22 27 35 50" && ins[1].join(" ") === "60 48 55 30 50 52 19 22 27 35 41", "m4 Q6b: the no-percolate-up and keep-climbing miscons are the arrays before and after one swap");
    ok(del.length === 3 && del.every(arrIn) && heapIn(afterDel) && heapOK(afterDel, maxCmp), "m4 Q6c: 41 swaps twice; every deleteMax step is drawn, and the final tree");
    const wrongChild = (() => { const a = [...afterIns]; a[0] = a.pop()!; return downMax(a, 0, true); })();
    const onOriginal = heapDelete(H, maxCmp, []);
    ok(wrongChild.join(" ") === "50 41 55 30 48 52 19 22 27 35" && del[0].join(" ") === "41 50 55 30 48 52 19 22 27 35" && onOriginal.join(" ") === "55 48 52 30 41 35 19 22 27", "m4 Q6c: the larger-child, no-percolate-down and use-result miscons are what those mistakes give");
    const D = [[95, 60, 90, 58, 60, 89, 3, 1, 57], [70, 52, 68, 50, 51, 60, 66, 12, 53]];
    const valid = D.map((a) => (heapOK(a, maxCmp) ? "valid" : "invalid"));
    ok(valid.join() === "valid,invalid" && D.every(heapIn) && D[1][3] < D[1][8], "m4 Q6d: i) valid (with an equal pair); ii) invalid at index 3 over index 8; both drawn");
    valid.forEach((v, i) => { EXPECT[`${P}-q6.d${i + 1}`] = v; });
    const E = [90, 72, 85, 70, 74, 60, 81, 65, 30, 73];
    const fixes = [];
    for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++) { const b = [...E]; [b[i], b[j]] = [b[j], b[i]]; if (heapOK(b, maxCmp)) fixes.push({ vals: [E[i], E[j]], b }); }
    ok(!heapOK(E, maxCmp) && fixes.length === 1 && fixes[0].vals.join() === "72,81" && heapIn(E) && heapIn(fixes[0].b), `m4 Q6e: of all ${E.length * (E.length - 1) / 2} swaps, only 72 ↔ 81 makes a max heap; before and after drawn`);
    const naive = [...E]; [naive[1], naive[4]] = [naive[4], naive[1]];
    ok(!heapOK(naive, maxCmp) && heapIn(naive) && naive[4] < naive[9], "m4 Q6e: swapping 72 and 74 leaves 72 above 73 (the parent-child-swap miscon), drawn");
    EXPECT[`${P}-q6.e`] = fixes[0].vals.join(", ");
    ok(!right(`${P}-q6.e`, "72, 74") && right(`${P}-q6.e`, "81 72"), "m4 Q6e: 72 and 74 is graded wrong; order doesn't matter");
    Object.assign(EXPECT, { [`${P}-q6.a`]: H.join(", "), [`${P}-q6.b`]: afterIns.join(" "), [`${P}-q6.c`]: afterDel.join(", ") });
  }

  /* Q7 */
  {
    const T0 = parse("40(20(10,30),60(,70))");
    ok(isAVL(T0) && isBST(T0) && shapeIn(T0), "m4 Q7: the given tree is a valid AVL tree, drawn");
    const seq = [65, 25, 35, 33];
    let t = T0, plain = T0; const steps = [];
    for (const k of seq) {
      const log: string[]|undefined = [], before = t;
      t = avl(t, k, log); plain = bstIns(plain, k);
      // the lowest unbalanced node right after the plain BST insert
      const raw = bstIns(before, k);
      let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; };
      walk(raw);
      steps.push({ k, log, before, after: t, raw, low });
    }
    ok(isAVL(t) && isBST(t) && shapeIn(t), "m4 Q7a: the final tree is a valid AVL tree, drawn");
    ok(steps.map((s) => s.log.join("")).join(",") === "double,,,single", "m4 Q7a: 65 causes a double rotation, 33 a single one, 25 and 35 none");
    for (const s of steps.filter((s) => s.log.length)) ok(shapeIn(s.raw) && shapeIn(s.after), `m4 Q7a: inserting ${s.k} is drawn before and after its rotation`);
    ok(shapeIn(steps[2].after), "m4 Q7a: the tree after 25 and 35 is drawn");
    const r65 = steps[0].raw, mid: Node = [40, r65[1], [60, null, rotR(r65[2]![2]!)]];
    ok(str(mid) === "40(20(10,30),60(,65(,70)))" && shapeIn(mid) && str([40, r65[1], rotL(mid[2]!)]) === str(steps[0].after), "m4 Q7a: right at 70, then left at 60, gives the drawn trees");
    ok(steps[0].raw[2]![0] === 60 && bal(steps[0].raw[2]!) === -2 && bal(steps[0].raw[2]![2]!) === 1, "m4 Q7b: after inserting 65, 60 is off by 2 and its right child leans left: right-left");
    const r33 = steps[3].raw;
    ok(bal(r33[1]!) === -2 && bal(r33[1]![2]!) === -1 && bal(r33) === 2, "m4 Q7c: after inserting 33, 20 is off by 2 with its right child leaning right (a single rotation), and 40 is off by 2 above it");
    ok(pre(plain).join(" ") === "40 20 10 30 25 35 33 60 70 65" && !right(`${P}-q7.a`, pre(plain).join(" ")), "m4 Q7a: the plain BST insert (the no-rotation miscon) is graded wrong");
    const missed = avlFrom(T0, [65, 25, 35]).t; const missed33 = bstIns(missed, 33);
    ok(pre(missed33).join(" ") === "40 20 10 30 25 35 33 65 60 70", "m4 Q7a: skipping the second rotation gives the missed-single miscon");
    const dbl: Node = [40, rotL([r33[1]![0], r33[1]![1], rotR(r33[1]![2]!)]), r33[2]];
    ok(pre(dbl).join(" ") === "40 25 20 10 30 35 33 65 60 70" && !isAVL(dbl), "m4 Q7a: a double rotation at 20 gives the first-two-steps miscon, which isn't even balanced");
    ok(steps[0].low === 60 && steps[3].low === 20, "m4 Q7b, c: the lowest unbalanced nodes are 60 and 20");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(t).join(" "), [`${P}-q7.b1`]: String(steps.find((s) => s.log[0] === "double")!.k), [`${P}-q7.b2`]: String(steps[0].low), [`${P}-q7.c1`]: String(steps.find((s) => s.log[0] === "single")!.k), [`${P}-q7.c2`]: String(steps[3].low) });
    // d) every AVL tree on 1..10, and its roots
    const all = (lo: number, hi: number): (Node | null)[] => (lo > hi ? [null] : Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).flatMap((r) => all(lo, r - 1).flatMap((L: Node|null) => all(r + 1, hi).filter((R: Node|null) => Math.abs(hgt(L) - hgt(R)) <= 1).map((R) => [r, L, R]))));
    const trees = all(1, 10), roots = [...new Set(trees.map((x) => x![0]))].sort((a, b) => a - b);
    ok(trees.length === 60 && trees.every((x: Node|null) => isAVL(x) && isBST(x) && size(x) === 10), "m4 Q7d: there are 60 AVL trees on the keys 1..10 (the home page says so)");
    ok(roots.join() === "3,4,5,6,7,8", "m4 Q7d: their roots are 3 to 8");
    for (const s of ["3(2(1,),7(5(4,6),9(8,10)))", "8(4(2(1,3),6(5,7)),9(,10))"]) { const x = parse(s); ok(isAVL(x) && isBST(x) && size(x) === 10 && shapeIn(s), `m4 Q7d: the drawn tree ${s} is an AVL tree on 1..10`); }
    EXPECT[`${P}-q7.d`] = roots.join(", ");
    for (const s of ["4,5,6,7", "5,6", "1,2,3,4,5,6,7,8,9,10", "3,4,5,6,7"]) ok(!right(`${P}-q7.d`, s), `m4 Q7d: ${s} is not accepted`);
  }
}

/* ================================================================ mock midterm 5 */
{
  const P = "cse332-mt-mock5";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  // smallest AVL tree of each height: M(0) = 1, M(1) = 2, M(h) = M(h-1) + M(h-2) + 1
  const M = [1, 2]; while (M.length < 40) M.push(M[M.length - 1] + M[M.length - 2] + 1);
  // can(n, h): some AVL tree has exactly n nodes and height h; build gives one, on the keys lo, lo + 1, …
  const memo = new Map<string, boolean>();
  const can = (n: number, h: number) => {
    if (n === 0) return h === -1;
    if (h < 0 || n < M[h] || n > 2 ** (h + 1) - 1) return false;
    const key = `${n},${h}`;
    if (!memo.has(key)) memo.set(key, Array.from({ length: n }, (_, r) => r).some((r) => can(n - 1 - r, h - 1) && (can(r, h - 1) || can(r, h - 2))));
    return memo.get(key);
  };
  const build = (n: number, h: number, lo = 1): Node | null | undefined => {
    if (n === 0) return null;
    for (let r = 0; r < n; r++) for (const rh of [h - 1, h - 2]) if (can(n - 1 - r, h - 1) && can(r, rh)) return [lo + n - 1 - r, build(n - 1 - r, h - 1, lo) as Node | null, build(r, rh, lo + n - r) as Node | null];
    return undefined;
  };
  const heightsOf = (n: number) => Array.from({ length: n }, (_, h) => h).filter((h) => can(n, h));

  /* Q1 */
  { // a) a queue whose front is the last node: dequeue walks to the node before the last
    const list: { first: ListNode | null; last: ListNode | null } = { first: null, last: null }; let steps = 0;
    const enqueue = (v: number) => { const node: ListNode = { v, next: list.first }; list.first = node; if (!list.last) list.last = node; };
    const dequeue = () => { const v = list.last!.v; let x = list.first; while (x!.next && x!.next !== list.last) { x = x!.next; steps++; } if (x === list.last) list.first = list.last = null; else { x!.next = null; list.last = x; } return v; };
    for (let i = 0; i < 500; i++) enqueue(i);
    ok(dequeue() === 0 && steps === 498 && dequeue() === 1, "m5 Q1a: dequeue returns the oldest and walks N − 2 links to the node before the last: Θ(N)");
  }
  ok([4, 16, 64, 256].every((n) => Math.log2(n ** Math.sqrt(n)) === Math.sqrt(n) * Math.log2(n)), "m5 Q1b: log(N^√N) = √N log N");
  ok(sameCls("sqrt(n)*log^3 n + 4n + sqrt(n)*log n", "n") && G.relate("sqrt(n) log^3 n", "n").o && !sameCls("sqrt(n) log^3 n", "n"), "m5 Q1b: √N log³ N + 4N + √N log N is in O(N); √N log³ N alone is O(N) but not Θ(N)");
  { const T = (n: number): number => (n === 1 ? 1 : T(n / 2) + Math.log2(n)); ok([1, 2, 2 ** 5, 2 ** 20, 2 ** 40].every((n) => { const k = Math.log2(n); return T(n) === 1 + k * (k + 1) / 2; }), "m5 Q1c: T(2^k) = 1 + k(k+1)/2, Θ(log² N)"); }
  { // d) the tallest AVL tree with 100 nodes, and a find down its longest path
    const hs = heightsOf(100), hmax = Math.max(...hs), t = build(100, hmax)!;
    ok(M.slice(0, 10).join() === "1,2,4,7,12,20,33,54,88,143" && hmax === 8 && isAVL(t) && size(t) === 100 && isBST(t), "m5 Q1d: an AVL tree with 100 nodes can be height 8 (built), not 9");
    let deepest = t; while (deepest[1] || deepest[2]) deepest = hgt(deepest[1]) >= hgt(deepest[2]) ? deepest[1]! : deepest[2]!;
    let looked = 0, x: Node | null = t; while (x) { looked++; x = deepest[0] < x[0] ? x[1] : deepest[0] > x[0] ? x[2] : null; }
    ok(looked === 9 && Math.min(...hs) === 6, "m5 Q1d: a find for its deepest key compares against 9 nodes; the shortest 100-node tree has height 6 (the min-path-100 miscon, 7 nodes)");
    EXPECT[`${P}-q1.d`] = String(looked);
  }
  { // e) the smallest c with n² + 8n ≤ c n² for every n ≥ 4
    const need = (n: number) => 1 + 8 / n;
    ok([4, 5, 10, 1000].every((n) => need(n) <= need(4)) && need(4) === 3 && need(1) === 9, "m5 Q1e: 1 + 8/n peaks at n = 4 with 3 (and is 9 at n = 1, the c-from-one miscon)");
    ok(Array.from({ length: 5000 }, (_, i) => i + 4).every((n) => n * n + 8 * n <= 3 * n * n) && 4 * 4 + 8 * 4 > 2.99 * 16, "m5 Q1e: c = 3 holds for n = 4..5003 and nothing smaller holds at n = 4");
    EXPECT[`${P}-q1.e`] = "3";
  }
  { // f) an array queue with its front at index 0: enqueue writes at index N
    const a: number[] = []; let moves = 0; const enqueue = (v: number) => { a[a.length] = v; }; const dequeue = () => { const v = a[0]; for (let i = 1; i < a.length; i++) { a[i - 1] = a[i]; moves++; } a.length--; return v; };
    for (let i = 0; i < 300; i++) enqueue(i);
    ok(moves === 0 && a.length === 300 && dequeue() === 0 && (moves as number) === 299, "m5 Q1f: 300 enqueues move nothing; only dequeue shifts");
  }
  { // g) rebuild the BST from its post-order: insert the keys root first (reversed post-order works for a BST)
    const P9 = [3, 8, 6, 14, 12, 20, 25, 22, 15];
    let t = null; for (const k of [...P9].reverse()) t = bstIns(t, k);
    ok(post(t).join(" ") === P9.join(" ") && shapeIn(t) && str(t) === "15(12(6(3,8),14),22(20,25))", "m5 Q1g: the BST with that post-order is 15(12(6(3,8),14),22(20,25)), drawn");
    ok(keysOf(t).join(" ") === "3 6 8 12 14 15 20 22 25" && [...P9].reverse().join(" ") === "15 22 25 20 12 14 6 8 3", "m5 Q1g: the inorder-not-pre and reverse-post miscons are the in-order and the reversed post-order");
    EXPECT[`${P}-q1.g`] = pre(t).join(", ");
  }
  { // h) the cheapest order: each insert costs its new node's depth + 1, and the depths are at least Σ ⌊log₂ i⌋
    const bestOrder = (lo: number, hi: number) => { const out: number[] = [], q = [[lo, hi]]; while (q.length) { const [a, b] = q.shift()!; if (a > b) continue; const m = (a + b) >> 1; out.push(m); q.push([a, m - 1], [m + 1, b]); } return out; };
    const cost = (order: number[]) => { let t = null, c = 0; for (const k of order) { let x = t, d = 0; while (x) { d++; x = k < x[0] ? x[1] : x[2]; } c += d; t = bstIns(t, k); } return c; };
    const floorSum = (n: number) => { let s = 0; for (let i = 1; i <= n; i++) s += Math.floor(Math.log2(i)); return s; };
    const Ns = [2 ** 8, 2 ** 11, 2 ** 14];
    ok(Ns.every((n) => cost(bestOrder(1, n)) === floorSum(n)), "m5 Q1h: middles-first reaches the least possible total depth, Σ ⌊log₂ i⌋");
    ok(flat(floorSum, (n: number) => n * Math.log2(n), [2 ** 10, 2 ** 14, 2 ** 18, 2 ** 22], 1.3) && !flat(floorSum, (n) => n, [2 ** 10, 2 ** 14, 2 ** 18, 2 ** 22], 1.3), "m5 Q1h: that least total is Θ(N log N), not Θ(N)");
    ok(cost(Array.from({ length: 300 }, (_, i) => i)) === 300 * 299 / 2, "m5 Q1h: sorted order costs N(N − 1)/2 (the chose-worst-order miscon)");
  }
  { // i) √N AVL inserts: each costs log of the size at the time
    const total = (N: number) => { const m = Math.floor(Math.sqrt(N)); let s = 0; for (let k = 1; k <= m; k++) s += Math.log2(k + 1); return s; };
    ok(flat(total, (N: number) => Math.sqrt(N) * Math.log2(N), [2 ** 16, 2 ** 24, 2 ** 32, 2 ** 40], 1.3) && !flat(total, (N: number) => Math.sqrt(N), [2 ** 16, 2 ** 24, 2 ** 32, 2 ** 40], 1.3), "m5 Q1i: √N AVL inserts cost Θ(√N log N)");
  }
  { // j) pushes at the last node of a list with a last reference never walk
    const list: { first: ListNode | null; last: ListNode | null } = { first: null, last: null }; let walked = 0;
    const push = (v: number) => { const node: ListNode = { v, next: null }; if (list.last) list.last.next = node; else list.first = node; list.last = node; };
    for (let i = 0; i < 1000; i++) push(i);
    for (let x = list.first; x; x = x.next) walked++;
    ok(walked === 1000 && list.last!.v === 999, "m5 Q1j: 1000 pushes at the last node link a 1000-node list with no walk: Θ(N)");
  }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "N", [`${P}-q1.c`]: "log^2 N", [`${P}-q1.f`]: "1", [`${P}-q1.h`]: "N log N", [`${P}-q1.i`]: "sqrt(N) log N", [`${P}-q1.j`]: "N" });

  /* Q2: the code with a step counter */
  {
    const corner = (n: number) => { let c = 0; for (let i = 0; i * i < n; i++) for (let j = 0; j < i * i; j++) c++; return c; };
    const ns = [1e4, 4e4, 1.6e5, 6.4e5];
    ok(flat(corner, (n: number) => n ** 1.5, ns, 1.2) && !flat(corner, (n: number) => n * n, ns, 1.2) && !flat(corner, (n) => n, ns, 1.2), "m5 Q2a: corner is Θ(n^1.5), not n² or n");
    ok([100, 10000].every((n) => { const m = Math.sqrt(n); return corner(n) === (m - 1) * m * (2 * m - 1) / 6; }), "m5 Q2a: at perfect squares corner counts Σ i² for i < √n");
    let calls = 0;
    const triple = (n: number) => { calls++; if (n < 9) return 1; let total = 0; for (let k = 0; k < 3; k++) total += triple(Math.trunc(n / 9)); return total; };
    const tcalls = (n: number) => { calls = 0; triple(n); return calls; };
    ok([2, 4, 6, 8].every((k) => tcalls(9 ** k) === (3 ** (k + 1) - 1) / 2 && tcalls(9 ** k) < 1.5 * Math.sqrt(9 ** k) + 1), "m5 Q2b: triple(9^k) makes (3^(k+1) − 1)/2 calls, under 1.5√n");
    ok(flat(tcalls, (n: number) => Math.sqrt(n), [9 ** 4, 9 ** 6, 9 ** 8, 9 ** 9], 1.2) && !flat(tcalls, (n: number) => Math.log2(n), [9 ** 4, 9 ** 6, 9 ** 8, 9 ** 9], 1.2), "m5 Q2b: triple is Θ(√n), not log n");
    const settle = (n: number) => { const q: number[] = []; let head = 0, ops = 0; for (let i = 1; i <= n; i++) q.push(i); while (head < q.length) { const x = q[head++]; ops++; if (x > 1) q.push(Math.trunc(x / 2)); } return ops; };
    ok([1, 7, 100, 4096].every((n) => { let s = 0; for (let i = 1; i <= n; i++) s += Math.floor(Math.log2(i)) + 1; return settle(n) === s; }), "m5 Q2c: value i comes out ⌊log₂ i⌋ + 1 times");
    ok(flat(settle, (n: number) => n * Math.log2(n), [2 ** 12, 2 ** 15, 2 ** 18, 2 ** 20], 1.2) && !flat(settle, (n) => n, [2 ** 12, 2 ** 15, 2 ** 18, 2 ** 20], 1.2), "m5 Q2c: settle is Θ(n log n), not n");
    const probe = (n: number) => { let c = 0, steps = 0; for (let i = 0; i < n; i++) { for (let j = 0; j < i; j++) { c++; steps++; } steps++; if (c > n) return steps; } return steps; };
    ok(flat(probe, (n) => n, [1e3, 1e4, 1e5, 1e6], 1.2) && !flat(probe, (n: number) => n * n, [1e3, 1e4, 1e5, 1e6], 1.2) && !flat(probe, (n: number) => Math.sqrt(n), [1e3, 1e4, 1e5, 1e6], 1.2), "m5 Q2d: probe is Θ(n): not n² (the return) and not √n (the passes)");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^1.5", [`${P}-q2.b`]: "sqrt(n)", [`${P}-q2.c`]: "n log n", [`${P}-q2.d`]: "n" });
  }

  /* Q3 */
  ok(!G.relate("n*sqrt(n)", "n log n").o, "m5 Q3a: Θ(n√n) is never O(n log n)");
  ok(G.relate("sqrt(n)", "sqrt(n)").o && G.relate("sqrt(n)", "log n").omega && G.relate("1", "sqrt(n)").o && !G.relate("1", "log n").omega, "m5 Q3b: √n is both; 1 is O(√n) but not Ω(log n): sometimes");
  ok(G.relate("n^1.5", "n log^2 n").omega && !G.relate("n^1.5", "n log^2 n").theta, "m5 Q3c: Θ(n^1.5) is always Ω(n log² n)");
  ok(G.relate("n + log n", "n").o && G.relate("n^2 + n^2", "n^2").o, "m5 Q3d: sums of two O(h) functions stay O(h)");
  ok(G.relate("n", "n").theta && G.relate("1", "n").o && !G.relate("1", "n").theta, "m5 Q3e: f = n is Θ(n); f = 1 is O(n) but not Θ(n): sometimes");
  ok(!G.relate("n^2", "n").o, "m5 Q3f: anything Ω(n²) is never O of something O(n)");
  ok(G.relate("n", "n^2").o && G.relate("n^2", "n^3").o && G.relate("n^3", "n").omega, "m5 Q3g: f = n, g = n², h = n³: h is Ω(f), and the chain always gives it");
  ok(G.relate("n", "n").omega && G.relate("n", "n^2").o && G.relate("n^3", "n").omega && !G.relate("n^3", "n^2").o, "m5 Q3h: f = g = n is O(n²); f = n³, g = n meets both conditions and is not: sometimes");
  ok(G.relate("n^2", "n^2").o && G.relate("4n^2", "n^2").o && G.relate("(2n)^2", "n^2").o, "m5 Q3i: f = 2n, g = n: (2n)² = 4n² is O(n²); squaring keeps a constant factor constant");
  Object.assign(EXPECT, Object.fromEntries([["a", "never"], ["b", "sometimes"], ["c", "always"], ["d", "always"], ["e", "sometimes"], ["f", "never"], ["g", "always"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: braid makes calls on n/3 and 2n/3; its loops run 2^(k+1) − 1 < 2n times and ⌈√n⌉ times */
  {
    // one call's own loops (the recursive calls are counted by the recurrence's two terms)
    const braidLoops = (n: number) => { const own = { doubling: 0, root: 0 }; if (n < 3) return own; for (let i = 1; i < n; i *= 2) for (let j = 0; j < i; j++) own.doubling++; for (let k = 0; k * k < n; k++) own.root++; return own; };
    for (const n of [3, 10, 64, 100, 1000]) {
      const own = braidLoops(n);
      const p = 2 ** Math.ceil(Math.log2(n));
      ok(own.doubling === p - 1 && own.doubling < 2 * n && own.doubling >= n - 1, `m5 Q4: braid(${n})'s doubling loop runs ${p - 1} times, between n − 1 and 2n`);
      ok(own.root === Math.ceil(Math.sqrt(n)), `m5 Q4: braid(${n})'s k loop runs ⌈√n⌉ = ${Math.ceil(Math.sqrt(n))} times`);
      ok(Math.trunc(n / 3) !== Math.trunc(2 * n / 3), `m5 Q4: braid(${n}) recurses on two different sizes, ${Math.trunc(n / 3)} and ${Math.trunc(2 * n / 3)}`);
    }
    ok(html.includes("int count = braid(n / 3);") && html.includes("return count + braid(2 * n / 3);"), "m5 Q4: the page's braid makes exactly the calls n / 3 and 2 * n / 3");
  }

  /* Q5: T(1) = 1, T(N) = 16T(N/4) + N² */
  for (let k = 0; k <= 10; k++) {
    const N = 4 ** k, T = (n: number): number => (n === 1 ? 1 : 16 * T(n / 4) + n * n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 16 ** i * (N / 4 ** i) ** 2;
    ok(T(N) === levels && T(N) === N * N * (k + 1), `m5 Q5: T(4^${k}) is N² on each of its ${k + 1} levels`);
  }
  ok(16 ** 6 === (4 ** 6) ** 2, "m5 Q5: the 16^(log₄ N) base cases are N² of them");
  ok(flat((N: number) => { const T = (n: number): number => (n === 1 ? 1 : 16 * T(n / 4) + n * n); return T(N); }, (N: number) => N * N * Math.log2(N), [4 ** 5, 4 ** 8, 4 ** 11, 4 ** 14], 1.3), "m5 Q5d: T(N) is Θ(N² log N)");
  ok((html.match(/data-tree="16T\(N\/4\)\+N\^2"/g) || []).length === 2, "m5 Q5a: the level table is shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "16^i*(n/4^i)^2", [`${P}-q5.c`]: "log_4(n)", [`${P}-q5.d`]: "N^2 log N" });
  ok(right(`${P}-q5.b`, "n^2") && right(`${P}-q5.b`, "16^i n^2/16^i"), "m5 Q5b: the level work is accepted in either form");
  ok(right(`${P}-q5.c`, "log4 n") && right(`${P}-q5.c`, "log n / 2") && !right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_16 n"), "m5 Q5c: log base 4 accepted (or log₂ n / 2), plain log and base 16 not");

  /* Q6: the min heap 2 4 8 7 5 12 9 14 10 13 11 */
  {
    const H = [2, 4, 8, 7, 5, 12, 9, 14, 10, 13, 11];
    ok(heapOK(H, minCmp) && arrIn(H), "m5 Q6: the given array is a min heap, drawn");
    const ins1: number[][] = [], del: number[][] = [], ins2: number[][] = [];
    const A = heapInsert(H, 6, minCmp, ins1), B = heapDelete(A, minCmp, del), C = heapInsert(B, 1, minCmp, ins2);
    ok(ins1.length === 3 && ins1.every(arrIn) && heapIn(A), "m5 Q6a: 6 swaps twice; every insert step is drawn, and the final tree");
    ok(ins1[0].join(" ") === "2 4 8 7 5 12 9 14 10 13 11 6" && ins1[1].join(" ") === "2 4 8 7 5 6 9 14 10 13 11 12", "m5 Q6a: the no-percolate-up and keep-climbing miscons are the arrays before and after one swap");
    ok(del.length === 4 && del.every(arrIn) && heapIn(B) && heapOK(B, minCmp), "m5 Q6b: 12 sinks three levels; every deleteMin step is drawn, and the final tree");
    const largerChild = (() => { const a = [...A]; a[0] = a.pop()!; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= a.length) break; let c = l; if (r < a.length && a[r] > a[l]) c = r; if (a[c] >= a[i]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } return a; })();
    ok(del[0].join(" ") === "12 4 6 7 5 8 9 14 10 13 11" && del[2].join(" ") === "4 5 6 7 12 8 9 14 10 13 11" && largerChild.join(" ") === "6 4 9 7 5 8 12 14 10 13 11" && heapDelete(H, minCmp, []).join(" ") === "4 5 8 7 11 12 9 14 10 13", "m5 Q6b: the no-percolate-down, keep-sinking, smaller-child and use-result-min miscons are what those mistakes give");
    ok(ins2.length === 4 && ins2.every(arrIn) && heapIn(C) && C[0] === 1, "m5 Q6c: 1 climbs to the root; every step is drawn, and the final tree");
    ok(ins2[2].join(" ") === "4 5 1 7 11 6 9 14 10 13 12 8" && heapInsert(H, 1, minCmp, []).join(" ") === "1 4 2 7 5 8 9 14 10 13 11 12", "m5 Q6c: the keep-climbing and use-result-c miscons are what those mistakes give");
    Object.assign(EXPECT, { [`${P}-q6.a`]: A.join(", "), [`${P}-q6.b`]: B.join(" "), [`${P}-q6.c`]: C.join(", ") });
    // d) every min heap on 1..10, and where 9 sits in each
    const where = new Set<number>(); let count = 0;
    const fill = (a: number[], left: number[]): void => { if (!left.length) { count++; where.add(a.indexOf(9)); return; } for (const v of left) if (!a.length || a[(a.length - 1) >> 1] < v) fill([...a, v], left.filter((x) => x !== v)); };
    fill([], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const idx = [...where].sort((x, y) => x - y);
    ok(count === 3360 && idx.join() === "4,5,6,7,8,9", `m5 Q6d: across all ${count} min heaps on 1..10 (the home page says 3,360), 9 sits at indices 4 to 9`);
    for (const s of ["1 2 3 4 9 5 6 7 8 10", "1 2 3 4 5 9 6 7 8 10"]) { const a = s.split(" ").map(Number); ok(heapOK(a, minCmp) && heapIn(a), `m5 Q6d: the drawn heap ${s} is valid`); }
    { const bad = [1, 2, 3, 9, 4, 5, 6, 10, 8, 7]; ok(!heapOK(bad, minCmp) && bad[3] > bad[8] && heapIn(bad), "m5 Q6d: the drawn heap with 9 at index 3 breaks the order at index 8"); }
    EXPECT[`${P}-q6.d`] = idx.join(", ");
    for (const s of ["5,6,7,8,9", "9", "4", "1,2,3,4,5,6,7,8,9", "4,5,6,7,8"]) ok(!right(`${P}-q6.d`, s), `m5 Q6d: ${s} is not accepted`);
  }

  /* Q7: 50 20 70 10 30 25 80 90 85 into an empty AVL tree */
  {
    const seq = [50, 20, 70, 10, 30, 25, 80, 90, 85];
    let t = null, plain = null; const steps = [];
    for (const k of seq) {
      const log: string[]|undefined = [], before = t, raw = bstIns(t, k);
      t = avl(t, k, log); plain = bstIns(plain, k);
      let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; };
      walk(raw);
      steps.push({ k, log, before, raw, after: t, low });
    }
    ok(isAVL(t) && isBST(t) && str(t) === "30(20(10,25),70(50,85(80,90)))" && shapeIn(t), "m5 Q7a: the final tree is a valid AVL tree, drawn");
    ok(steps.map((s) => s.log.join("")).join(",") === ",,,,,double,single,,double", "m5 Q7a: 25 causes a double rotation, 80 a single, 85 a double, the rest none");
    ok(steps[5].low === 50 && bal(steps[5].raw) === 2 && bal(steps[5].raw[1]!) === -1, "m5 Q7a: after 25, 50 is off by 2 and its left child leans right: left-right");
    ok(steps[6].low === 50 && steps[8].low === 80 && bal(steps[8].raw[2]!) === -2, "m5 Q7a: 80 unbalances 50; 85 unbalances 80 first, with 70 off by 2 above it");
    ok(shapeIn(steps[4].after) && steps.filter((s) => s.log.length).every((s) => shapeIn(s.raw) && shapeIn(s.after)) && shapeIn(steps[7].after), "m5 Q7a: every tree in the solution is drawn: after 30, before and after each rotation, after 90");
    { const r = steps[5].raw, mid: Node = [50, rotL(r[1]!), r[2]]; ok(shapeIn(mid) && str(rotR(mid)) === str(steps[5].after), "m5 Q7a: left at 20, then right at 50, gives the drawn trees"); }
    { const r = steps[8].raw, half: Node = [30, r[1], [70, r[2]![1], [80, null, rotR(r[2]![2]![2]!)]]]; ok(shapeIn(half) && str([30, r[1], [70, r[2]![1], rotL(half[2]![2]!)]]) === str(t), "m5 Q7a: right at 90, then left at 80, gives the drawn trees"); }
    ok(pre(plain).join(" ") === "50 20 10 30 25 70 80 90 85", "m5 Q7a: the plain BST insert is the no-rotation miscon");
    { const r = steps[8].raw, single: Node = [30, r[1], [70, r[2]![1], rotL(r[2]![2]!)]]; ok(pre(single).join(" ") === "30 20 10 25 70 50 90 80 85" && !isAVL(single), "m5 Q7a: a single rotation at 80 gives the single-not-double-85 miscon, which isn't balanced"); }
    { const r = steps[8].raw, half: Node = [30, r[1], [70, r[2]![1], [80, null, rotR(r[2]![2]![2]!)]]]; ok(pre(half).join(" ") === "30 20 10 25 70 50 80 85 90", "m5 Q7a: stopping after the first half of the double rotation gives the first-rotation-only miscon"); }
    const singles = steps.filter((s) => s.log[0] === "single").length, doubles = steps.filter((s) => s.log[0] === "double").length;
    ok(singles === 1 && doubles === 2, "m5 Q7b, c: 1 single and 2 double rotations");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(t).join(" "), [`${P}-q7.b`]: String(singles), [`${P}-q7.c`]: String(doubles) });
    // d) every integer key from −20 to 200 inserted into the final tree
    const kind = (k: number) => { const log: string[] = []; const after = avl(t, k, log); return str(after) === str(t) ? "present" : log[0] || "none"; };
    const keys = Array.from({ length: 221 }, (_, i) => i - 20);
    const single = keys.filter((k) => kind(k) === "single"), double = keys.filter((k) => kind(k) === "double");
    ok(single.every((k) => (k >= 86 && k <= 89) || k > 90) && single.length === 4 + 110 && keys.filter((k) => k > 90).every((k) => kind(k) === "single"), "m5 Q7d: the single-rotation keys are exactly 86 to 89 and every integer above 90");
    ok(double.join() === "71,72,73,74,75,76,77,78,79,81,82,83,84", "m5 Q7d: the double-rotation keys are 71 to 79 and 81 to 84 (the zigzag-key miscon)");
    ok(keys.every((k) => right(`${P}-q7.d`, String(k)) === (kind(k) === "single")), "m5 Q7d: the grader accepts exactly the keys that cause a single rotation");
    { const t95 = avl(t, 95, []); ok(shapeIn(bstIns(t, 95)) && shapeIn(t95) && str(t95) === "30(20(10,25),85(70(50,80),90(,95)))", "m5 Q7d: 95's insert and rotation are drawn"); }
    EXPECT[`${P}-q7.d`] = "87";
    ok(!right(`${P}-q7.d`, "N/A") && !right(`${P}-q7.d`, "90") && !right(`${P}-q7.d`, "88.5"), "m5 Q7d: N/A, the present 90 and a non-integer are not accepted");
    // e) the heights an AVL tree of 20 nodes can have
    const hs = heightsOf(20);
    ok(hs.join() === "4,5" && M[5] === 20 && M[6] === 33 && 2 ** 4 - 1 < 20, "m5 Q7e: 20 nodes fit in an AVL tree of height 4 or 5, and no other");
    for (const s of ["10(5(2(1,3(,4)),7(6,8(,9))),15(12(11,13(,14)),18(16(,17),19(,20))))", "13(8(5(3(2(1,),4),7(6,)),11(10(9,),12)),18(16(15(14,),17),20(19,)))"]) { const x = parse(s); ok(isAVL(x) && isBST(x) && size(x) === 20 && shapeIn(s), `m5 Q7e: the drawn tree of height ${hgt(x)} is an AVL tree with 20 nodes`); }
    EXPECT[`${P}-q7.e`] = hs.join(", ");
    for (const s of ["4", "5", "4,5,6", "3,4,5"]) ok(!right(`${P}-q7.e`, s), `m5 Q7e: ${s} is not accepted`);
  }
}

/* ================================================================ mock midterm 6 */
{
  const P = "cse332-mt-mock6";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const depth = (i: number) => { let d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; };
  // the array after each step of moving index i up or down in a max heap
  const upMax = (a: number[], i: number, st: number[][] = []) => { a = [...a]; st.push([...a]); while (i > 0 && a[i] > a[(i - 1) >> 1]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; st.push([...a]); } return a; };
  const downMax = (a: number[], i: number, st: number[][] = [], bySmaller = false) => {
    a = [...a]; st.push([...a]);
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= a.length) return a;
      let c = l;
      if (r < a.length && (bySmaller ? a[r] < a[l] : a[r] > a[l])) c = r;
      if (a[c] <= a[i]) return a;
      [a[i], a[c]] = [a[c], a[i]]; i = c; st.push([...a]);
    }
  };

  /* Q1 */
  { // a) a new element climbs from index 40 to the root of a 40-element min heap
    let h: number[] = []; for (let v = 100; v < 140; v++) h = heapInsert(h, v, minCmp, []);
    const st: number[][] = []; heapInsert(h, 0, minCmp, st);
    const path = st.map((a) => a.indexOf(0));
    ok(h.length === 40 && path.join(" ") === "40 19 9 4 1 0", "m6 Q1a: inserting a new minimum into 40 elements visits indices 40, 19, 9, 4, 1, 0");
    const oneIdx = [40]; while (oneIdx.at(-1)! > 0) oneIdx.push(oneIdx.at(-1)! >> 1);
    ok(oneIdx.join(" ") === "40 20 10 5 2 1 0", "m6 Q1a: the 1-indexed parent formula gives the one-indexed miscon");
    EXPECT[`${P}-q1.a`] = path.join(", ");
  }
  ok(depth(31) === 5 && depth(30) === 4 && Math.floor(Math.log2(31)) === 4, "m6 Q1b: index 31 is at depth 5 (30 is the last at depth 4); the 1-indexed depth of 31 would be 4");
  EXPECT[`${P}-q1.b`] = String(depth(31));
  { const f = (N: number) => { let s = 0; for (let i = 1; i <= N; i++) s += Math.log2(i); return s; }; const ns = [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 19];
    ok(flat(f, (N: number) => N * Math.log2(N), ns, 1.2) && !flat(f, (N) => N, ns, 1.2), "m6 Q1c: Σ log i is Θ(N log N), not Θ(N)"); }
  { const T = (n: number): number => (n === 1 ? 1 : 3 * T(n - 1) + 1); ok(Array.from({ length: 20 }, (_, i) => i + 1).every((n) => 2 * T(n) === 3 ** n - 1), "m6 Q1d: T(N) = 3T(N − 1) + 1 is (3^N − 1)/2"); }
  { // e) for every N, some max heap of N distinct values makes deleteMax swap exactly once
    const build = (N: number) => {
      let s = N - 1; while (s > 2) s = (s - 1) >> 1;
      const o = 3 - s, sub = (r: number) => { const out: number[] = []; const q = [r]; while (q.length) { const i = q.shift()!; if (i < N) { out.push(i); q.push(2 * i + 1, 2 * i + 2); } } return out.sort((x, y) => x - y); };
      const O = sub(o), S = s < N ? sub(s) : [], a = new Array(N);
      O.slice(1).forEach((i, k) => { a[i] = O.length - 1 - k; });
      S.forEach((i, k) => { a[i] = O.length + S.length - 1 - k; });
      a[o] = O.length + S.length + 1; a[0] = O.length + S.length + 2;
      return a;
    };
    const bad = [];
    for (let N = 3; N <= 300; N++) { const a = build(N), st: number[][] = []; heapDelete(a, maxCmp, st); if (!heapOK(a, maxCmp) || new Set(a).size !== N || st.length !== 2) bad.push(N); }
    ok(!bad.length, `m6 Q1e: for every N from 3 to 300 a max heap of N distinct values has a one-swap deleteMax (failed: ${bad.slice(0, 5)})`);
    const D = [90, 80, 40, 10, 20, 30, 35], st: number[][] = [], after = heapDelete(D, maxCmp, st);
    ok(heapOK(D, maxCmp) && st.length === 2 && after.join(" ") === "80 35 40 10 20 30" && heapIn(D) && heapIn(after), "m6 Q1e: the drawn heap's deleteMax swaps once; before and after drawn");
  }
  { const most = Array.from({ length: 1000 }, (_, i) => i).filter((i) => depth(i) <= 6).length, fewest = Array.from({ length: 1000 }, (_, i) => i).findIndex((i) => depth(i) === 6) + 1;
    ok(most === 127 && fewest === 64, "m6 Q1f: height 6 holds at most 127 elements and needs at least 64"); EXPECT[`${P}-q1.f`] = String(most); }
  ok([2 ** 10, 2 ** 20, 2 ** 40].every((n) => Math.abs(Math.sqrt(n) * Math.log2(n) - Math.log2(n) * Math.sqrt(n)) < 1e-6 && Math.abs(4 ** Math.log2(Math.sqrt(n)) - n) <= 1e-9 * n) && sameCls("sqrt(n) log n + n", "n") && !sameCls("sqrt(n) log n", "n"), "m6 Q1g: 4^(log₂ √N) = N, and √N log N + N is Θ(N)");
  { let h: number[] = [], swaps = 0; for (let v = 1; v <= 7; v++) { const st: number[][] = []; h = heapInsert(h, v, maxCmp, st); swaps += st.length - 1; }
    ok(swaps === 10 && h.join(" ") === "7 4 6 1 3 2 5" && heapIn(h), "m6 Q1h: inserting 1..7 into a max heap makes 10 swaps; the result is drawn"); EXPECT[`${P}-q1.h`] = String(swaps); }
  ok([1, 2, 16, 1024, 2 ** 20].every((N) => { let s = 0; for (let i = 0; i <= Math.log2(N); i++) s += 4 ** i; return 3 * s === 4 * N * N - 1; }), "m6 Q1i: Σ 4^i up to log₂ N is (4N² − 1)/3");
  { // j) the shallowest empty child over every AVL shape with n nodes
    const M = 1023, H = 14, INF = 1e9;
    const best = Array.from({ length: M + 1 }, () => new Array(H + 2).fill(INF)); // best[n][h + 1]
    best[0][0] = 0;
    for (let n = 1; n <= M; n++) for (let h = 0; h <= H; h++) {
      let b = INF;
      for (let a = 0; a < n; a++) for (const [ha, hb] of [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]]) {
        if (ha < -1 || hb < -1) continue;
        const x = best[a][ha + 1], y = best[n - 1 - a][hb + 1];
        if (x < INF && y < INF) b = Math.min(b, 1 + Math.min(x, y));
      }
      best[n][h + 1] = b;
    }
    const shallow = (n: number) => Math.min(...best[n]);
    const low = Array.from({ length: M }, (_, i) => i + 1).filter((n) => shallow(n) < Math.ceil(Math.log2(n + 1)) / 2);
    ok(!low.length && shallow(1023) >= 5 && shallow(1023) <= 10, `m6 Q1j: over every AVL tree of n ≤ 1023 nodes, the nearest empty child is at least ⌈log₂(n + 1)⌉/2 deep (failed: ${low.slice(0, 5)})`);
  }
  Object.assign(EXPECT, { [`${P}-q1.c`]: "N log N", [`${P}-q1.d`]: "3^N", [`${P}-q1.e`]: "1", [`${P}-q1.g`]: "N", [`${P}-q1.i`]: "N^2", [`${P}-q1.j`]: "log N" });
  ok(right(`${P}-q1.a`, "40,19,9,4,1,0") && right(`${P}-q1.a`, "40 19 9 4 1 0") && !right(`${P}-q1.a`, "40 20 10 5 2 1 0"), "m6 Q1a: commas or spaces accepted, the 1-indexed path not");

  /* Q2: the code with a step counter */
  {
    const stretch = (n: number) => { let c = 0; for (let i = 1; i < n; i *= 2) for (let j = i; j < n; j++) c++; return c; };
    const ns = [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 18];
    ok(flat(stretch, (n: number) => n * Math.log2(n), ns, 1.3) && !flat(stretch, (n) => n, ns, 1.3) && !flat(stretch, (n: number) => n * n, ns, 1.3), "m6 Q2a: stretch is Θ(n log n), not n or n²");
    ok([5, 64, 1000].every((n) => { let s = 0; for (let i = 1; i < n; i *= 2) s += n - i; return stretch(n) === s; }), "m6 Q2a: the inner loop runs n − i times per pass");
    let loops = 0;
    const ladder = (n: number): number => { if (n <= 1) return 0; let steps = 0; for (let j = n; j > 1; j = Math.trunc(j / 2)) { steps++; loops++; } return steps + ladder(Math.trunc(n / 2)) + ladder(Math.trunc(n / 2)); };
    const lad = (n: number) => { loops = 0; ladder(n); return loops + 1; };
    const ls = [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 18];
    ok(flat(lad, (n) => n, ls, 1.2) && !flat(lad, (n: number) => n * Math.log2(n), ls, 1.2) && ls.every((n) => lad(n) < 2 * n), "m6 Q2b: ladder's loops total under 2n: Θ(n), not n log n");
    { // c) a max heap that counts swaps
      const skim = (n: number) => { let h: number[] = [], up = 0, down = 0, dels = 0; for (let i = n; i > 0; i--) { const st: number[][] = []; h = heapInsert(h, i, maxCmp, st); up += st.length - 1; } for (let k = 1; k < n; k *= 2) { const st: number[][] = []; h = heapDelete(h, maxCmp, st); down += st.length - 1; dels++; } return { up, down, dels }; };
      ok([10, 1000, 3000, 4096].every((n) => { const r = skim(n); return r.up === 0 && r.dels === Math.ceil(Math.log2(n)) && r.down <= r.dels * Math.log2(n); }), "m6 Q2c: n, …, 1 into a max heap make no swap; ⌈log₂ n⌉ deleteMaxes swap at most log² n times");
    }
    const patch = (n: number) => { let c = 0; for (let i = n; i > 0; i -= 3) { for (let j = 1; j * j <= n; j++) c++; for (let k = 0; k < 1000; k++) c++; } return c; };
    ok([1, 10, 100, 1000, 12345].every((n) => patch(n) === Math.ceil(n / 3) * (Math.floor(Math.sqrt(n)) + 1000)), "m6 Q2d: patch runs ⌈n/3⌉ · (⌊√n⌋ + 1000) steps");
    const pf = (n: number) => Math.ceil(n / 3) * (Math.floor(Math.sqrt(n)) + 1000), big = [1e10, 1e11, 1e12, 1e13];
    ok(flat(pf, (n: number) => n ** 1.5, big, 1.2) && !flat(pf, (n: number) => n * Math.log2(n), big, 1.2), "m6 Q2d: that count is Θ(n^1.5), not n log n");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log n", [`${P}-q2.b`]: "n", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n sqrt(n)" });
  }

  /* Q3 */
  ok(!G.relate("n^0.1", "log^5 n").o && 2 ** (1000 * 0.1) > 1000 ** 5, "m6 Q3a: Θ(n^0.1) is never O(log⁵ n); at n = 2^1000, n^0.1 = 2^100 beats log⁵ n = 1000⁵");
  ok(G.relate("n^1.5", "n^2").o && G.relate("n^1.5", "n^1.5").theta && G.relate("n^2", "n^2").o && !G.relate("n^2", "n^1.5").theta, "m6 Q3b: n^1.5 is both; n² is O(n²) but not Θ(n^1.5): sometimes");
  ok(G.relate("n^3", "n^2 log n").omega, "m6 Q3c: Θ(n³) is always Ω(n² log n)");
  ok(G.relate("n", "sqrt(n)").omega && G.relate("n", "n").o && G.relate("n^2", "sqrt(n)").omega && !G.relate("n^2", "n").o, "m6 Q3d: n is both; n² is Ω(√n) but not O(n): sometimes");
  ok(!G.relate("1", "sqrt(n)").omega, "m6 Q3e: Θ(1) is never Ω(√n)");
  ok(G.relate("3^n", "n^3").omega && 3 ** 10 / 10 ** 3 > 59 && 3 ** 10 / 10 ** 3 < 60, "m6 Q3f: Θ(3ⁿ) is always Ω(n³); 3¹⁰/10³ is 59");
  ok(G.relate("log log n", "log n").o && G.relate("log log n", "log log n").theta && G.relate("log n", "log n").o && !G.relate("log n", "log log n").theta, "m6 Q3g: log log n is both; log n is O(log n) but not Θ(log log n): sometimes");
  ok([1, 10, 50].every((n) => Math.log2(2 ** n) === n) && G.relate("n", "n").theta, "m6 Q3h: log₂(2ⁿ) = n: always");
  ok(!G.relate("n log n", "sqrt(n)").o, "m6 Q3i: Ω(n log n) is never O(√n)");
  Object.assign(EXPECT, Object.fromEntries([["a", "never"], ["b", "sometimes"], ["c", "always"], ["d", "sometimes"], ["e", "never"], ["f", "always"], ["g", "sometimes"], ["h", "always"], ["i", "never"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: braid makes two calls on n/3; the n − 1 call never runs; its loops run about √n and log₂ n times */
  {
    let calls = 0, side = 0, rootLoop = 0, logLoop = 0, baseLoop = 0;
    const braid = (n: number): number => {
      calls++;
      if (n < 9) { let t = 0; for (let i = 0; i < n * n; i++) { t += i; baseLoop++; } return t; }
      let a = braid(Math.trunc(n / 3));
      if (n % 3 === 3) { side++; a += braid(n - 1); }
      for (let i = 1; i * i < n; i++) { a++; rootLoop++; }
      for (let j = n; j > 1; j = Math.trunc(j / 2)) { a--; logLoop++; }
      return a + braid(Math.trunc(n / 3));
    };
    const run = (n: number) => { calls = side = rootLoop = logLoop = baseLoop = 0; braid(n); return { calls, side, rootLoop, logLoop, baseLoop }; };
    for (const n of [9, 30, 100, 1000, 54321]) {
      const all = run(n), sub = run(Math.trunc(n / 3));
      ok(all.calls === 1 + 2 * sub.calls && all.side === 0, `m6 Q4: braid(${n}) makes exactly 2 calls on n/3, and never the call on n − 1`);
      ok(all.rootLoop - 2 * sub.rootLoop === Math.ceil(Math.sqrt(n)) - 1 && all.logLoop - 2 * sub.logLoop === Math.floor(Math.log2(n)), `m6 Q4: braid(${n}) itself runs its loops ⌈√n⌉ − 1 and ⌊log₂ n⌋ times`);
    }
    ok([1, 5, 8].every((n) => run(n).calls === 1 && run(n).baseLoop === n * n && n * n <= 64), "m6 Q4: n < 9 makes no call and loops at most 64 times");
  }

  /* Q5: T(1) = 1, T(N) = 2T(N/4) + N */
  for (let k = 0; k <= 12; k++) {
    const N = 4 ** k, T = (n: number): number => (n === 1 ? 1 : 2 * T(n / 4) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * (N / 4 ** i);
    ok(T(N) === levels && T(N) === 2 * N - Math.sqrt(N) && N <= T(N) && T(N) < 2 * N, `m6 Q5: T(4^${k}) is the level sum, 2N − √N`);
    ok(N / 2 ** k === Math.sqrt(N) && 2 ** k === Math.sqrt(N), `m6 Q5: at level log₄ N the formula N/2^i gives the √N base cases at N = 4^${k}`);
  }
  ok(flat((N: number) => { const T = (n: number): number => (n === 1 ? 1 : 2 * T(n / 4) + n); return T(N); }, (N) => N, [4 ** 5, 4 ** 8, 4 ** 11, 4 ** 14], 1.2), "m6 Q5d: T(N) is Θ(N)");
  ok((html.match(/data-tree="2T\(N\/4\)\+N"/g) || []).length === 2 && (html.match(/data-levels="N\|N\/4\|N\/16" data-branch="2" style/g) || []).length === 2, "m6 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*(n/4^i)", [`${P}-q5.c`]: "log_4(n)", [`${P}-q5.d`]: "N" });
  ok(right(`${P}-q5.b`, "n/2^i") && right(`${P}-q5.b`, "n*(1/2)^i") && !right(`${P}-q5.b`, "n/4^i"), "m6 Q5b: the level work is accepted in either form, the per-call work is not");
  ok(right(`${P}-q5.c`, "log4 n") && right(`${P}-q5.c`, "(log n)/2") && !right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_2 n"), "m6 Q5c: log base 4 accepted, plain log and base 2 not");

  /* Q6: the max heap 95 80 40 70 75 30 35 60 65 72 50 */
  {
    const H = [95, 80, 40, 70, 75, 30, 35, 60, 65, 72, 50];
    ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "m6 Q6: the given array is a max heap; array and tree drawn");
    const ia = [...H]; ia[8] = 90; const sa: number[][] = [], A = upMax(ia, 8, sa);
    ok(heapOK(A, maxCmp) && sa.length === 3 && sa.every(arrIn) && heapIn(A), "m6 Q6a: 90 at index 8 climbs twice; every step drawn, and the final tree");
    ok(sa[0].join(" ") === "95 80 40 70 75 30 35 60 90 72 50" && sa[1].join(" ") === "95 80 40 90 75 30 35 60 70 72 50", "m6 Q6a: the increase-up and keep-climbing miscons are the arrays before and after one swap");
    const ib = [...H]; ib[1] = 45; const sb: number[][] = [], B = downMax(ib, 1, sb);
    ok(heapOK(B, maxCmp) && sb.length === 3 && sb.every(arrIn) && heapIn(B), "m6 Q6b: 45 at index 1 sinks twice; every step drawn, and the final tree");
    const wrong = downMax(ib, 1, [], true);
    ok(sb[0].join(" ") === "95 45 40 70 75 30 35 60 65 72 50" && sb[1].join(" ") === "95 75 40 70 45 30 35 60 65 72 50" && wrong.join(" ") === "95 70 40 60 75 30 35 45 65 72 50" && !heapOK(wrong, maxCmp), "m6 Q6b: the decrease-down, keep-sinking and larger-child miscons are what those mistakes give");
    const ic = [...H]; const last = ic.pop()!; ic[6] = last; const sc: number[][] = [];
    const C = downMax(upMax(ic, 6, sc), 6);
    ok(heapOK(C, maxCmp) && sc.length === 2 && sc.every(arrIn) && sc.every(heapIn) && C.join(" ") === sc[1].join(" "), "m6 Q6c: after remove(6), 50 percolates up once (and not down); both steps drawn");
    ok(!heapOK(sc[0], maxCmp) && sc[0][2] < sc[0][6] && 2 * 6 + 1 >= sc[0].length, "m6 Q6c: right after the move, 50 has no children but sits under a smaller 40 (the remove-check-parent miscon)");
    const upSwaps = (i: number, v: number) => { const a = [...H]; a[i] = v; const st: number[][] = []; upMax(a, i, st); return st.length - 1; };
    const downSwaps = (i: number, v: number) => { const a = [...H]; a[i] = v; const st: number[][] = []; downMax(a, i, st); return st.length - 1; };
    const d1 = Math.max(...Array.from({ length: 200 }, (_, k) => upSwaps(9, 73 + k))), d2 = Math.max(...Array.from({ length: 40 }, (_, k) => downSwaps(2, k)));
    ok(d1 === 3 && depth(9) === 3 && d2 === 1 && Math.floor(Math.log2(H.length)) === 3, "m6 Q6d: increaseKey at 9 swaps at most 3 times, decreaseKey at 2 at most once; the whole heap's height is 3 (the whole-height miscon)");
    Object.assign(EXPECT, { [`${P}-q6.a`]: A.join(", "), [`${P}-q6.b`]: B.join(" "), [`${P}-q6.c`]: C.join(", "), [`${P}-q6.d1`]: String(d1), [`${P}-q6.d2`]: String(d2) });
  }

  /* Q7 */
  {
    const T0 = parse("50(30(20,40(35,)),80(70(60(55,65),75(72,)),90(,95)))")!;
    ok(isAVL(T0) && isBST(T0) && shapeIn(T0), "m6 Q7: the given tree is a valid AVL tree, drawn");
    const lowest = (t: Node, k: number) => { let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; }; walk(t); return low; };
    const raw = bstIns(T0, 62), log: string[] = [], T1 = avl(T0, 62, log);
    ok(log.join() === "single" && lowest(raw, 62) === 80 && bal(raw[2]!) === 2 && bal(raw[2]![1]!) === 1 && bal(raw) === -2, "m6 Q7a: after 62, 80 is the lowest unbalanced node and leans left-left (the root is off too): one single rotation");
    ok(isAVL(T1) && isBST(T1) && shapeIn(T1) && shapeIn(raw), "m6 Q7a: the trees before and after the rotation are drawn; the result is a valid AVL tree");
    ok(str(T1[2]![2]![1]) === str(T0[2]![1]![2]) && str(T1[2]![2]![1]) === "75(72,)", "m6 Q7a: 70's old right subtree, 75 with 72, becomes 80's left subtree");
    ok(shapeIn(raw[2]) && shapeIn(T1[2]) && str(rotR(raw[2]!)) === str(T1[2]), "m6 Q7a: the drawn subtree before and after is one right rotation at 80");
    ok(right(`${P}-q7.a`, pre(T1).join(", ")) && !right(`${P}-q7.a`, pre(raw).join(" ")), "m6 Q7a: the result's pre-order is accepted; the plain BST insert (no-rotation) is not");
    const lr: Node = [50, raw[1], rotR([80, rotL(raw[2]![1]!), raw[2]![2]])];
    ok(pre(lr).join(" ") === "50 30 20 40 35 75 70 60 55 65 62 72 80 90 95" && !isAVL(lr), "m6 Q7a: a double rotation at 80 gives the first-two-steps miscon, which isn't balanced");
    const atRoot = rotL([50, raw[1], rotR(raw[2]!)]);
    ok(pre(atRoot).join(" ") === "70 50 30 20 40 35 60 55 65 62 80 75 72 90 95", "m6 Q7a: fixing at the root instead gives the lowest-unbalanced miscon");
    ok(keysOf(T1).join(" ") === "20 30 35 40 50 55 60 62 65 70 72 75 80 90 95" && post(raw).join(" ") === "20 35 40 30 55 62 65 60 72 75 70 95 90 80 50", "m6 Q7b: the in-order and the pre-rotation post-order are the in-not-post and post-of-plain miscons");
    EXPECT[`${P}-q7.a`] = pre(T1).join(" "); EXPECT[`${P}-q7.b`] = post(T1).join(", ");
    // c) every listed key on the original tree
    const C = [10, 33, 45, 52, 68, 73, 77, 85, 99], calm: number[] = [], at: Record<number, number | null> = {};
    for (const k of C) { const l: string[] = []; avl(T0, k, l); if (!l.length) calm.push(k); else at[k] = lowest(bstIns(T0, k), k); }
    ok(calm.join() === "10,45,77,85" && JSON.stringify(at) === JSON.stringify({ 33: 40, 52: 80, 68: 80, 73: 75, 99: 90 }), "m6 Q7c: 10, 45, 77, 85 cause no rotation; the table's unbalanced nodes are right");
    EXPECT[`${P}-q7.c`] = calm.join(", ");
    for (const s of ["45, 77, 85", "10, 33, 45, 73, 77, 85, 99", "10, 45, 77, 85, 99", "none"]) ok(!right(`${P}-q7.c`, s), `m6 Q7c: ${s} is not accepted`);
    ok(right(`${P}-q7.c`, "85 77 45 10"), "m6 Q7c: order doesn't matter");
    // d) 1..12 ascending
    let t: Node | null = null; const rot: number[] = [], snaps: Record<number, Node> = {};
    for (let k = 1; k <= 12; k++) { const l: string[] = []; t = avl(t, k, l); rot.push(l.length); snaps[k] = t; }
    ok(hgt(t) === 3 && rot.reduce((a, b) => a + b) === 8 && rot[11] === 1 && snaps[11][0] === 4 && t![0] === 8, "m6 Q7d: 1..12 ascending gives height 3 after 8 rotations, the last one at the root (4 → 8)");
    ok([3, 7, 11, 12].every((k) => shapeIn(snaps[k])), "m6 Q7d: the trees after 3, 7, 11 and 12 inserts are drawn");
    let M = [1, 2]; while (M.length < 6) M.push(M.at(-1)! + M.at(-2)! + 1);
    ok(M[4] === 12 && M[5] > 12 && 2 ** 3 - 1 < 12, "m6 Q7d: 12 nodes need height 3 (7 fit in height 2) and can reach height 4 (M(4) = 12), the max-avl-height miscon");
    EXPECT[`${P}-q7.d`] = String(hgt(t));
  }
}

/* ================================================================ mock midterm 7 */
{
  const P = "cse332-mt-mock7";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const depth = (i: number) => { let d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; };
  const sect = (id: string) => { const i = html.indexOf(`<section class="page" id="${id}"`); return html.slice(i, html.indexOf("</section>", i)); };

  /* Q1 */
  { // a) an array stack of capacity 4 that doubles when full, after 100 pushes
    let cap = 4, size = 0, copies = 0;
    const resizes = [];
    for (let k = 1; k <= 100; k++) { if (size === cap) { copies += size; resizes.push(k); cap *= 2; } size++; }
    ok(copies === 124 && resizes.join() === "5,9,17,33,65" && cap === 128, "m7 Q1a: 100 pushes resize at pushes 5, 9, 17, 33, 65 and copy 124 elements; the array of 128 never fills");
    ok(copies + 128 === 252 && copies + 100 === 224 && copies - 64 === 60, "m7 Q1a: the miscons are one resize too many (252), copies plus writes (224), and missing push 65 (60)");
    EXPECT[`${P}-q1.a`] = "4 + 8 + 16 + 32 + 64";
    ok(right(`${P}-q1.a`, "124") && !right(`${P}-q1.a`, "252"), "m7 Q1a: 124 accepted, the extra resize not");
  }
  ok([2 ** 8, 2 ** 20, 2 ** 40].every((n) => Math.abs(Math.log2(n ** 3) * Math.log2(n ** 2) + 100 * Math.log2(n) - (6 * Math.log2(n) ** 2 + 100 * Math.log2(n))) < 1e-6) && sameCls("6 log^2 n + 100 log n", "log^2 n") && !sameCls("6 log^2 n + 100 log n", "log n"), "m7 Q1b: log(N³)·log(N²) + log(N¹⁰⁰) = 6 log² N + 100 log N, Θ(log² N)");
  EXPECT[`${P}-q1.b`] = "log^2 N";
  { const holds = (n: number) => 2 * n * n + 5 * n + 6 <= 3 * n * n;
    const n0 = Array.from({ length: 100 }, (_, i) => i + 1).find((n) => Array.from({ length: 1000 }, (_, k) => n + k).every(holds));
    ok(n0 === 6 && holds(6) && 2 * 36 + 30 + 6 === 108 && !holds(5) && 2 * 25 + 25 + 6 === 81, "m7 Q1c: with c = 3 the bound holds from n = 6 on (108 ≤ 108) and fails at 5 (81 > 75)");
    EXPECT[`${P}-q1.c`] = String(n0); }
  { const T = parse("40(20(10,30(25,35)),60(50(,55),70))");
    ok(isBST(T) && shapeIn(T) && (sect("m7-q1").match(/data-shape="40\(20\(10,30\(25,35\)\),60\(50\(,55\),70\)\)"/g) || []).length === 2, "m7 Q1d: the drawn tree is a BST, drawn in the question and the solution");
    ok(pre(T).join(" ") === "40 20 10 30 25 35 60 50 55 70" && post(T).join(" ") === "10 25 35 30 20 55 50 70 60 40", "m7 Q1d: the pre-order and post-order miscons are that tree's");
    EXPECT[`${P}-q1.d`] = keysOf(T).join(", "); }
  { // e) the edges of the perfect tree with 32 leaves, by building it
    const full = (h: number): Node | null => (h < 0 ? null : [0, full(h - 1), full(h - 1)]);
    const leaves = (t: Node | null): number => (!t ? 0 : !t[1] && !t[2] ? 1 : leaves(t[1]) + leaves(t[2]));
    const edges = (t: Node | null): number => (!t ? 0 : (t[1] ? 1 + edges(t[1]) : 0) + (t[2] ? 1 + edges(t[2]) : 0));
    const h = [0, 1, 2, 3, 4, 5, 6, 7].find((k) => leaves(full(k)) === 32), T = full(h!)!;
    ok(h === 5 && size(T) === 63 && edges(T) === 62 && size(T) - leaves(T) === 31, "m7 Q1e: the perfect tree with 32 leaves has height 5, 63 nodes, 62 edges; 31 nodes aren't leaves (the miscons are 63 and 31)");
    EXPECT[`${P}-q1.e`] = String(edges(T));
  }
  ok(depth(1023) === 10 && depth(1022) === 9 && Math.floor(Math.log2(1024)) === 10, "m7 Q1f: in a heap of 1024 the last element (index 1023) is alone on level 10; 1023 elements stop at height 9");
  EXPECT[`${P}-q1.f`] = String(depth(1023));
  { // g) rebuild the BST from its pre-order by splitting at the root, and list its leaves
    const seq = [8, 3, 1, 6, 4, 7, 10, 14, 13];
    const build = (a: number[]): Node | null => (!a.length ? null : [a[0], build(a.slice(1).filter((k: number) => k < a[0])), build(a.slice(1).filter((k: number) => k > a[0]))]);
    const leafKeys = (t: Node | null): number[] => (!t ? [] : !t[1] && !t[2] ? [t[0]] : [...leafKeys(t[1]), ...leafKeys(t[2])]);
    const T = build(seq);
    ok(isBST(T) && pre(T).join(" ") === seq.join(" ") && str(T) === str(seq.reduce<Node | null>((x, k) => bstIns(x, k), null)), "m7 Q1g: the rebuilt tree is a BST with the given pre-order (and inserting in that order gives the same tree)");
    ok(str(T) === "8(3(1,6(4,7)),10(,14(13,)))" && (sect("m7-q1").match(/data-shape="8\(3\(1,6\(4,7\)\),10\(,14\(13,\)\)\)"/g) || []).length === 2, "m7 Q1g: that tree is drawn in the answer and the solution");
    const moved: Node = [8, [3, [1, null, null], [6, [4, null, [7, null, null]], null]], T![2]];
    ok(leafKeys(moved).join() === "1,7,13" && !isBST(moved), "m7 Q1g: putting 7 under 4 gives the seven-under-four miscon, and that tree isn't a BST");
    EXPECT[`${P}-q1.g`] = leafKeys(T).join(", ");
    ok(right(`${P}-q1.g`, "13, 7, 4, 1") && right(`${P}-q1.g`, "1 4 7 13") && !right(`${P}-q1.g`, "1, 4, 7") && !right(`${P}-q1.g`, "1, 4, 7, 10, 13"), "m7 Q1g: any order of 1, 4, 7, 13 accepted; a subset or an extra key not");
  }
  { // h) the tallest AVL tree of M nodes is about 1.44 log₂ M, so with M = N² it is Θ(log N)
    const most = (h: number) => { let a = 1, b = 2; for (let k = 0; k < h; k++) [a, b] = [b, a + b + 1]; return a; };
    const maxH = (M: number) => { let h = 0; while (most(h + 1) <= M) h++; return h; };
    ok(flat((N: number) => maxH(N * N), (N: number) => Math.log2(N), [2 ** 4, 2 ** 8, 2 ** 12, 2 ** 16], 1.6) && maxH(10 ** 6) <= 1.45 * Math.log2(10 ** 6), "m7 Q1h: the tallest AVL tree of N² nodes has height Θ(log N)");
    EXPECT[`${P}-q1.h`] = "log N";
  }
  ok(sameCls("n 2^n + 3^n", "3^n") && !sameCls("n 2^n", "3^n") && [10, 50, 100].every((N) => N * (2 / 3) ** N < 1) && 100 * (2 / 3) ** 100 < 1e-15, "m7 Q1i: N·2^N + 3^N is Θ(3^N); N·(2/3)^N shrinks to 0");
  EXPECT[`${P}-q1.i`] = "3^N";
  { // j) print by findMin + deleteMin: the worst-case percolations add up to Θ(N log N)
    const run = (N: number) => { let h: number[] = []; for (let v = N; v >= 1; v--) h = heapInsert(h, v * 7 % 1000003, minCmp, []); let swaps = 0; const out: number[] = []; while (h.length) { out.push(h[0]); const st: number[][] = []; h = h.length === 1 ? [] : heapDelete(h, minCmp, st); swaps += Math.max(0, st.length - 1); } return { swaps, sorted: out.every((v, i) => i === 0 || out[i - 1] <= v) }; };
    const bound = (N: number) => { let s = 0; for (let k = 2; k <= N; k++) s += Math.floor(Math.log2(k - 1)); return s; };
    ok([500, 2000, 8000].every((N) => run(N).sorted && run(N).swaps <= bound(N)) && flat(bound, (N: number) => N * Math.log2(N), [2 ** 10, 2 ** 13, 2 ** 16], 1.3) && run(8000).swaps > 8000 * Math.log2(8000) / 2, "m7 Q1j: N deleteMins print in order and percolate Θ(N log N) times in all");
    EXPECT[`${P}-q1.j`] = "N log N";
  }

  /* Q2: the code with a step counter */
  {
    const ramp = (n: number) => { let c = 0; for (let i = 0; i * i < n; i++) for (let j = 0; j < i; j++) c++; return c; };
    ok([1, 2, 10, 99, 100, 1000, 12345].every((n) => { const m = Math.ceil(Math.sqrt(n)); return ramp(n) === m * (m - 1) / 2; }), "m7 Q2a: ramp counts m(m − 1)/2 with m = ⌈√n⌉");
    const rs = [1e4, 1e6, 1e8, 1e10];
    ok(flat(ramp, (n) => n, rs, 1.1) && !flat(ramp, (n: number) => Math.sqrt(n), rs, 1.1) && !flat(ramp, (n: number) => n ** 1.5, rs, 1.1), "m7 Q2a: ramp is Θ(n), not √n or n^1.5");
    const shrink = (n: number) => { let s = 0; for (let i = n * n; i > 1; i = Math.trunc(i / 2)) s++; return s; };
    ok([2, 10, 1000, 2 ** 15].every((n) => shrink(n) === Math.floor(Math.log2(n * n))) && shrink(2 ** 15) === 30, "m7 Q2b: shrink makes ⌊log₂ n²⌋ ≈ 2 log₂ n passes");
    let calls = 0;
    const echo = (n: number): number => { calls++; if (n <= 0) return 1; const a = echo(n - 1); const b = echo(n - 1); return a + b; };
    ok([0, 1, 5, 12, 18].every((n) => { calls = 0; echo(n); return calls === 2 ** (n + 1) - 1; }), "m7 Q2c: echo(n) makes 2^(n+1) − 1 calls");
    const halt = (n: number) => { let c = 0; for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) c++; if (n % 2 === 0) return c; } return c; };
    ok([2, 10, 1000].every((n) => halt(n) === n) && [3, 11, 1001].every((n) => halt(n) === n * n), "m7 Q2d: halt runs n steps for even n and n² for odd n, so the worst case is n²");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n", [`${P}-q2.b`]: "log n", [`${P}-q2.c`]: "2^n", [`${P}-q2.d`]: "n^2" });
  }

  /* Q3 */
  ok(G.relate("n log n", "n^2").o, "m7 Q3a: Θ(n log n) is always O(n²)");
  ok(G.relate("n", "n^2").o && G.relate("n", "n").theta && G.relate("n^2", "n^2").o && !G.relate("n^2", "n").theta, "m7 Q3b: n is both; n² is O(n²) but not Θ(n): sometimes");
  ok(!G.relate("n", "1").o, "m7 Q3c: Ω(n) is never O(1)");
  ok(G.relate("n / log n", "n").o, "m7 Q3d: Θ(n / log n) is always O(n)");
  ok([10, 40, 80].every((n) => 2 ** n / 2 ** (n / 2) === 2 ** (n / 2)) && 2 ** 80 / 2 ** 40 > 1e12, "m7 Q3e: 2ⁿ / 2^(n/2) = 2^(n/2) grows without bound, so Θ(2^(n/2)) is never Θ(2ⁿ)");
  ok(G.relate("n", "n log n").o && G.relate("n", "sqrt(n)").omega && G.relate("1", "n log n").o && !G.relate("1", "sqrt(n)").omega, "m7 Q3f: n is both; 1 is O(n log n) but not Ω(√n): sometimes");
  ok(!G.relate("n^2", "n^2 / log n").o, "m7 Q3g: Θ(n²) is never O(n² / log n)");
  ok(G.relate("n^2", "n^2").theta && G.relate("n^2 + n", "n^2").theta, "m7 Q3h: f O(g) and g O(f) is f Θ(g): always");
  ok(G.relate("n^2", "n^2").o && G.relate("1", "n^2").o && !G.relate("n^2", "1").o, "m7 Q3i: f = g = n² is O(g); f = n², g = 1 are both O(n²) but n² isn't O(1): sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "sometimes"], ["c", "never"], ["d", "always"], ["e", "never"], ["f", "sometimes"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: fold makes one call on n/2 and one on n/4, and loops n · ⌊log₂ n⌋ times */
  {
    let calls = 0, loop = 0, args: number[]|null = null;
    const fold = (n: number): number => { calls++; if (args) args.push(n); if (n < 4) return 1; const half = fold(Math.trunc(n / 2)); let sum = 0; for (let i = 0; i < n; i++) { for (let j = n; j > 1; j = Math.trunc(j / 2)) { sum += half; loop++; } } return sum + half + fold(Math.trunc(n / 4)); };
    const run = (n: number) => { calls = loop = 0; fold(n); return { calls, loop }; };
    for (const n of [4, 9, 100, 1000, 54321]) {
      const all = run(n), a = run(Math.trunc(n / 2)), b = run(Math.trunc(n / 4));
      ok(all.calls === 1 + a.calls + b.calls && all.loop - a.loop - b.loop === n * Math.floor(Math.log2(n)), `m7 Q4: fold(${n}) calls itself on n/2 and n/4 once each and loops n · ⌊log₂ n⌋ times itself`);
    }
    args = []; fold(64);
    ok(args[1] === 32 && args.filter((x) => x === 32).length === 1, "m7 Q4: reusing half makes no second call on n/2");
    args = null;
    ok([0, 1, 2, 3].every((n) => run(n).calls === 1 && run(n).loop === 0), "m7 Q4: n < 4 makes no call and no loop");
  }

  /* Q5: T(1) = 1, T(N) = 8T(N/4) + N */
  for (let k = 0; k <= 10; k++) {
    const N = 4 ** k, T = (n: number): number => (n === 1 ? 1 : 8 * T(n / 4) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 8 ** i * (N / 4 ** i);
    ok(T(N) === levels && T(N) === 2 * N * 2 ** k - N && 2 ** k === Math.sqrt(N) && 8 ** k === N * Math.sqrt(N), `m7 Q5: T(4^${k}) is the level sum 2N^(3/2) − N, with N^(3/2) base cases at level log₄ N`);
  }
  {
    const T = (n: number): number => (n === 1 ? 1 : 8 * T(n / 4) + n), Ns = [4 ** 5, 4 ** 7, 4 ** 9, 4 ** 11];
    ok(flat(T, (N: number) => N ** 1.5, Ns, 1.1) && !flat(T, (N: number) => N * Math.log2(N), Ns, 1.5) && !flat(T, (N: number) => N ** 2, Ns, 1.5), "m7 Q5d: T(N) is Θ(N^(3/2)), not Θ(N log N) or Θ(N²)");
  }
  ok((sect("m7-q5").match(/data-tree="8T\(N\/4\)\+N"/g) || []).length === 2 && (sect("m7-q5").match(/data-levels="N\|N\/4\|N\/16" data-branch="8"/g) || []).length === 2, "m7 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "8^i*(n/4^i)", [`${P}-q5.c`]: "log_4 n", [`${P}-q5.d`]: "N^(3/2)" });
  ok(right(`${P}-q5.b`, "2^i*n") && !right(`${P}-q5.b`, "n") && !right(`${P}-q5.b`, "n/4^i") && !right(`${P}-q5.b`, "8^i*n"), "m7 Q5b: the level work 2^i N is accepted; N, the per-call work and the unshrunk input are not");
  ok(right(`${P}-q5.c`, "log_4 n") && right(`${P}-q5.c`, "log4(n)") && !right(`${P}-q5.c`, "log_2 n") && !right(`${P}-q5.c`, "log n"), "m7 Q5c: log base 4 accepted, base 2 not");
  ok(right(`${P}-q5.d`, "n^1.5") && right(`${P}-q5.d`, "n sqrt(n)") && right(`${P}-q5.d`, "n^(3/2)") && !right(`${P}-q5.d`, "n log n") && !right(`${P}-q5.d`, "n^2") && !right(`${P}-q5.d`, "n"), "m7 Q5d: N^(3/2) accepted in its forms; N log N, N² and N not");

  /* Q6: the min heap 5 8 12 14 10 18 15 20 16 13 25 */
  {
    const H = [5, 8, 12, 14, 10, 18, 15, 20, 16, 13, 25];
    ok(heapOK(H, minCmp) && arrIn(H) && heapIn(H), "m7 Q6: the given array is a min heap; array and tree drawn");
    const sa: number[][] = [], A = heapInsert(H, 9, minCmp, sa);
    ok(heapOK(A, minCmp) && sa.length === 3 && sa.every(arrIn) && heapIn(A) && A.indexOf(9) === 2, "m7 Q6a: 9 climbs two levels, 11 → 5 → 2; every step drawn, and the final tree");
    ok(sa[0].join(" ") === "5 8 12 14 10 18 15 20 16 13 25 9" && sa[1].join(" ") === "5 8 12 14 10 9 15 20 16 13 25 18", "m7 Q6a: the insert-no-climb and climb-once miscons are the arrays before and after one swap");
    const sb: number[][] = [], B = heapDelete(H, minCmp, sb);
    ok(heapOK(B, minCmp) && sb.length === 4 && sb.every(arrIn) && heapIn(B), "m7 Q6b: deleteMin sinks 25 three levels; every step drawn, and the final tree");
    ok(sb[2].join(" ") === "8 10 12 14 25 18 15 20 16 13" && 2 * 4 + 1 === 9 && B.length === 10 && !heapOK(sb[2], minCmp), "m7 Q6b: stopping at index 4, which keeps one child (index 9), is the one-child-stop miscon and isn't a heap");
    const leftOnly = (() => { const a = [...H]; a[0] = a.pop()!; let i = 0; while (2 * i + 1 < a.length && a[2 * i + 1] < a[i]) { const c = 2 * i + 1; [a[i], a[c]] = [a[c], a[i]]; i = c; } return a; })();
    ok(leftOnly.join(" ") === "8 14 12 20 10 18 15 25 16 13" && !heapOK(leftOnly, minCmp), "m7 Q6b: always swapping with the left child gives the left-child-always miscon, which isn't a heap");
    ok(Array.from({ length: 200 }, (_, i) => i).every((i) => depth(2 * i + 1) === depth(i) + 1 && depth(2 * i + 2) === depth(i) + 1 && (2 * i + 1 - 1) >> 1 === i && (2 * i + 2 - 1) >> 1 === i), "m7 Q6c: 2i + 1 and 2i + 2 are the children, and ⌊(i − 1)/2⌋ maps both back to i, for every i < 200");
    const parents: Record<string, (i: number) => number> = { half: (i: number) => Math.floor(i / 2), minus: (i: number) => Math.floor((i - 1) / 2), ceil: (i: number) => Math.ceil((i - 1) / 2), plus: (i: number) => Math.floor((i + 1) / 2) };
    const fits = Object.entries(parents).filter(([, f]) => Array.from({ length: 199 }, (_, k) => k + 1).every((i) => f(i) === (i - 1) >> 1)).map(([k]) => k);
    ok(fits.join() === "minus" && ["half", "ceil", "plus"].every((k) => parents[k](2) === 1), "m7 Q6c: only ⌊(i − 1)/2⌋ gives every parent; the other three all send index 2 to 1");
    { let h = [...H], fit = 0; while (true) { const next = heapInsert(h, 100 + fit, minCmp, []); if (depth(next.length - 1) > 3) break; h = next; fit++; }
      ok(fit === 4 && depth(14) === 3 && depth(15) === 4, "m7 Q6d: 4 more inserts fill indices 11 to 14 at height 3; the fifth (index 15) starts level 4");
      Object.assign(EXPECT, { [`${P}-q6.a`]: A.join(", "), [`${P}-q6.b`]: B.join(" "), [`${P}-q6.c1`]: "2i+1", [`${P}-q6.c2`]: "2(i+1)", [`${P}-q6.c3`]: fits[0], [`${P}-q6.d`]: String(fit) }); }
    ok(sa.length - 1 + sb.length - 1 <= 8, "m7 Q6: at most 8 swaps across the question");
  }

  /* Q7 */
  {
    const keys = [50, 25, 75, 15, 8, 20];
    const lowest = (t: Node, k: number) => { let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; }; walk(t); return low; };
    let t: Node | null = null; const kinds: Record<number, string> = {}, at: Record<number, number | null> = {}, snaps: Node[] = [];
    for (const k of keys) { const raw = bstIns(t, k), l: string[] = []; t = avl(t, k, l); snaps.push(raw, t); if (l.length) { kinds[k] = l.join(); at[k] = lowest(raw, k); } }
    ok(JSON.stringify(kinds) === JSON.stringify({ 8: "single", 20: "double" }) && JSON.stringify(at) === JSON.stringify({ 8: 25, 20: 50 }), "m7 Q7: exactly one single rotation (inserting 8, at 25) and one double (inserting 20, at 50)");
    ok(isAVL(t) && isBST(t) && str(t) === "25(15(8,20),50(,75))" && shapeIn(t), "m7 Q7a: the final tree is a valid AVL tree, drawn");
    const raw8 = bstIns(parse("50(25(15,),75)"), 8), raw20 = bstIns(parse("50(15(8,25),75)"), 20);
    ok(bal(raw8) === 2 && bal(raw8[1]!) === 2 && lowest(raw8, 8) === 25, "m7 Q7b: after 8, both 50 and 25 are off by 2; the lowest is 25 (the lowest-unbalanced miscon is 50)");
    ok(bal(raw20) === 2 && bal(raw20[1]!) === -1 && Math.abs(bal(raw20[1]![2]!)) <= 1 && lowest(raw20, 20) === 50, "m7 Q7c: after 20, only 50 is off by 2, leaning left then right; 15 and 25 are balanced");
    const half: Node = [50, rotL(raw20[1]!), raw20[2]];
    ok(["50(25(15,),75)", "50(25(15(8,),),75)", "50(15(8,25),75)", "50(15(8,25(20,)),75)", str(half), "50(25(15(8,20),),75)"].every(shapeIn) && str(rotR(half)) === str(t), "m7 Q7: every intermediate tree drawn is the algorithm's; the double rotation is a left at 15 then a right at 50");
    const bst = keys.reduce<Node | null>((x, k) => bstIns(x, k), null);
    ok(pre(bst).join(" ") === "50 25 15 8 20 75" && str(bst) === "50(25(15(8,20),),75)" && shapeIn(bst), "m7 Q7a: the plain BST (the no-rotation miscon) is drawn in d");
    ok(pre(rotR(raw20)).join(" ") === "15 8 50 25 20 75" && !isAVL(rotR(raw20)), "m7 Q7a: a single right rotation at 50 gives the single-not-double miscon, which isn't balanced");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(t).join(" "), [`${P}-q7.b1`]: "8", [`${P}-q7.b2`]: String(at[8]), [`${P}-q7.c1`]: "20", [`${P}-q7.c2`]: String(at[20]), [`${P}-q7.d1`]: String(hgt(t)), [`${P}-q7.d2`]: String(hgt(bst)) });
    ok(hgt(t) === 2 && hgt(bst) === 3, "m7 Q7d: the AVL tree has height 2, the plain BST height 3");
  }
}

/* ================================================================ mock midterm 8 */
{
  const P = "cse332-mt-mock8";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  // fewest nodes of an AVL tree of height h, over every allowed pair of subtree heights (h = -1 is the empty tree)
  const fewest = [0];
  for (let h = 0; h <= 8; h++) {
    let best = Infinity;
    for (const [a, b] of [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]]) if (a >= -1 && b >= -1) best = Math.min(best, 1 + fewest[a + 1] + fewest[b + 1]);
    fewest[h + 1] = best;
  }
  const M = (h: number) => fewest[h + 1];
  // the array after each swap of a max-heap percolate down from index i
  const downMax = (a: number[], i: number, st: number[][] = []) => {
    a = [...a];
    for (;;) {
      const l = 2 * i + 1, r = l + 1;
      if (l >= a.length) return a;
      const c = r < a.length && a[r] > a[l] ? r : l;
      if (a[c] <= a[i]) return a;
      [a[i], a[c]] = [a[c], a[i]]; i = c; st.push([...a]);
    }
  };

  /* Q1 */
  { // a) a circular queue of length 8: 6 enqueues, 4 dequeues, 5 enqueues
    const cap = 8, slots = new Array(cap).fill("·"); let front = 0, back = 0, size = 0, next = 1;
    const enq = () => { slots[back] = String(next++); back = (back + 1) % cap; size++; };
    const deq = () => { slots[front] = "·"; front = (front + 1) % cap; size--; };
    for (let k = 0; k < 6; k++) enq(); for (let k = 0; k < 4; k++) deq(); for (let k = 0; k < 5; k++) enq();
    ok(front === 4 && back === 3 && size === 7 && size < cap, "m8 Q1a: front 4, back 3, 7 elements, never full");
    ok(arrIn(slots) && slots.join(" ") === "9 10 11 · 5 6 7 8", "m8 Q1a: the drawn array matches the simulation");
    ok((6 + 5) === 11 && (back + cap - 1) % cap === 2, "m8 Q1a: 11 (no wrap) and 2 (the newest element's slot) are the miscons");
    EXPECT[`${P}-q1.a1`] = String(front); EXPECT[`${P}-q1.a2`] = String(back);
  }
  ok(sameCls("n^2/log n + n^1.5 log^2 n", "n^2/log n") && !sameCls("n^2/log n", "n^2") && G.relate("n^1.5 log^2 n", "n^2/log n").o, "m8 Q1b: N²/log N + N^1.5 log² N is Θ(N²/log N), below N²");
  EXPECT[`${P}-q1.b`] = "N^2 / log N";
  { let t = null; for (let k = 1; k <= 50; k++) t = bstIns(t, k); ok(hgt(t) === 49 && size(t) === 50 && shapeIn("1(,2(,3(,4(,5))))"), "m8 Q1c: 1..50 in order make a BST chain of height 49; its top is drawn"); EXPECT[`${P}-q1.c`] = String(hgt(t)); }
  ok(M(6) <= 50 && M(7) > 50, "m8 Q1c: the aside's claim, an AVL tree of 50 nodes has height at most 6");
  { const f = (N: number) => { let s = 0; for (let i = 1; i <= Math.log2(N); i++) s += i * i; return s; }; const ns = [2 ** 10, 2 ** 20, 2 ** 40, 2 ** 80];
    ok(flat(f, (N: number) => Math.log2(N) ** 3, ns, 1.5) && !flat(f, (N: number) => Math.log2(N) ** 2, ns, 1.5), "m8 Q1d: Σ i² to log₂ N is Θ(log³ N), not log² N"); }
  EXPECT[`${P}-q1.d`] = "log^3 N";
  { // e) √N removeLasts on a head-only list: each walks to the second-to-last node
    const steps = (N: number) => { let s = 0, n = N; for (let k = 0; k < Math.sqrt(N); k++) { s += n - 1; n--; } return s; };
    const ns = [1e4, 1e6, 1e8, 1e10];
    ok(flat(steps, (N: number) => N ** 1.5, ns, 1.2) && !flat(steps, (N) => N, ns, 1.2) && [4, 100, 1e6].every((N) => N - Math.sqrt(N) >= N / 2), "m8 Q1e: √N removeLasts walk Θ(N^1.5) nodes; the list stays above N/2");
  }
  EXPECT[`${P}-q1.e`] = "N sqrt(N)";
  { const f = (n: number) => n * n + 6 * n + 9; let c = 0; for (let n = 3; n <= 10000; n++) c = Math.max(c, f(n) / (n * n));
    ok(c === 4 && f(3) === 36 && f(1) === 16, "m8 Q1f: the largest (n² + 6n + 9)/n² for n ≥ 3 is 4, at n = 3; at n = 1 it is 16"); EXPECT[`${P}-q1.f`] = String(c); }
  { const swaps = (N: number) => { const h = []; let s = 0; for (let v = 1; v <= N; v++) { h.push(v); let i = h.length - 1; while (i > 0 && h[i] > h[(i - 1) >> 1]) { const p = (i - 1) >> 1; [h[i], h[p]] = [h[p], h[i]]; i = p; s++; } } ok(heapOK(h, maxCmp), `m8 Q1g: the ${N}-value max heap is valid`); return s; }; const ns = [2 ** 10, 2 ** 13, 2 ** 16];
    ok(flat(swaps, (N: number) => N * Math.log2(N), ns, 1.3) && !flat(swaps, (N) => N, ns, 1.3), "m8 Q1g: inserting 1..N into a max heap swaps Θ(N log N) times"); }
  EXPECT[`${P}-q1.g`] = "N log N";
  { const t = parse("8(5(3(2(1,),4),7(6,)),11(10(9,),12))");
    ok(M(3) === 7 && M(4) === 12 && isAVL(t) && isBST(t) && hgt(t) === 4 && size(t) === 12 && shapeIn(t), "m8 Q1h: the fewest nodes for height 4 is 12; the drawn tree is one"); EXPECT[`${P}-q1.h`] = String(M(4)); }
  { // i) no insert ever rotates twice: random keys into growing trees
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31);
    let most = 0;
    for (let run = 0; run < 40; run++) { let t = null; for (let k = 0; k < 300; k++) { const l: string[] = []; t = avl(t, rnd() % 1000, l); most = Math.max(most, l.length); } }
    { let t = null; for (let k = 1; k <= 300; k++) { const l: string[] = []; t = avl(t, k, l); most = Math.max(most, l.length); } }
    ok(most === 1, "m8 Q1i: across 12,300 AVL inserts, no insert performs more than one rotation");
  }
  Object.assign(EXPECT, { [`${P}-q1.i`]: "1", [`${P}-q1.j`]: "N" });
  ok(right(`${P}-q1.b`, "n^2/log n") && right(`${P}-q1.b`, "O(N^2 / log(N))") && !right(`${P}-q1.b`, "n^2"), "m8 Q1b: N²/log N accepted in two spellings; N² is not");
  ok(right(`${P}-q1.e`, "n^1.5") && right(`${P}-q1.e`, "n sqrt n") && right(`${P}-q1.e`, "N^(3/2)"), "m8 Q1e: N^1.5, N √N and N^(3/2) are all accepted");

  /* Q2: the code with a step counter */
  {
    const stride = (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 0; j < n; j += i) c++; return c; };
    const ns = [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 18];
    ok(flat(stride, (n: number) => n * Math.log2(n), ns, 1.3) && !flat(stride, (n) => n, ns, 1.3) && !flat(stride, (n: number) => n * n, ns, 1.3), "m8 Q2a: stride is Θ(n log n), not n or n²");
    ok([10, 100, 777].every((n) => { let s = 0; for (let i = 1; i <= n; i++) s += Math.ceil(n / i); return stride(n) === s; }), "m8 Q2a: the inner loop runs ⌈n/i⌉ times");
    const tally = (n: number) => { let c = 0, passes = 0; for (let i = 1; i < n; i *= 3) { passes++; for (let j = 0; j < n * n; j++) c++; } return { c, passes }; };
    ok([10, 81, 82, 500].every((n) => { const r = tally(n); return r.passes === Math.ceil(Math.log(n) / Math.log(3) - 1e-9) && r.c === r.passes * n * n; }), "m8 Q2b: tally makes ⌈log₃ n⌉ passes of n² steps");
    ok(sameCls("n^2 log n", "n^2 * log n") && !sameCls("n^2 log n", "n^2"), "m8 Q2b: n² log₃ n is Θ(n² log n), not n²");
    let loops = 0, calls = 0;
    const shrink = (n: number): number => { calls++; if (n <= 1) return 1; let s = 0; for (let i = 0; i < n; i++) { s += i; loops++; } return s + shrink(Math.trunc(n / 3)); };
    const sh = (n: number) => { loops = calls = 0; shrink(n); return loops + calls; };
    const ss = [3 ** 8, 3 ** 11, 3 ** 14, 3 ** 16];
    ok(flat(sh, (n) => n, ss, 1.2) && ss.every((n) => sh(n) < 1.5 * n + Math.log2(n) + 2) && !flat(sh, (n: number) => n * Math.log2(n), ss, 1.2), "m8 Q2c: shrink does under 1.5n loop steps: Θ(n)");
    let inner = 0;
    const countDown = (m: number) => { let c = 0; for (let k = m; k > 0; k--) { c++; inner++; } return c; };
    const scan = (n: number) => { inner = 0; let hits = 0, checks = 0; for (let i = 0; (checks++, i < countDown(n)); i += 2) hits++; return { inner, checks, hits }; };
    ok([1, 2, 9, 10, 1000].every((n) => { const r = scan(n); return r.checks === Math.ceil(n / 2) + 1 && r.inner === n * r.checks; }), "m8 Q2d: scan checks its condition ⌈n/2⌉ + 1 times, each running countDown(n) for n steps");
    ok(flat((n: number) => scan(n).inner, (n: number) => n * n, [1000, 2000, 4000], 1.1), "m8 Q2d: that is Θ(n²)");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log n", [`${P}-q2.b`]: "n^2 log n", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n^2" });
  }

  /* Q3 */
  ok(G.relate("n^2/log n", "n log n").omega && !G.relate("n^2/log n", "n log n").o && [2 ** 4, 2 ** 10, 2 ** 20, 2 ** 40].every((n) => n / Math.log2(n) ** 2 >= 1), "m8 Q3a: Θ(n²/log n) is always Ω(n log n); the ratio n/log² n is at least 1 from n = 16 on");
  ok(!G.relate("n/log n", "n").omega && G.relate("n/log n", "n").o, "m8 Q3b: Θ(n/log n) is never Ω(n)");
  ok(G.relate("n log n", "n").omega && G.relate("n log n", "n log n").theta && G.relate("n", "n").omega && !G.relate("n", "n log n").theta, "m8 Q3c: n log n is both; n is Ω(n) but not Θ(n log n): sometimes");
  ok([2, 16, 1024].every((n) => 8 ** Math.log2(n) === n ** 3) && G.relate("n^3", "n^3").omega, "m8 Q3d: 8^(log₂ n) = n³: always Ω(n³)");
  ok(!G.relate("log n", "sqrt(n)").omega, "m8 Q3e: O(log n) is never Ω(√n)");
  ok(G.relate("n^2", "n log n").omega && G.relate("n^2", "n^2").theta && G.relate("n log n", "n log n").omega && !G.relate("n log n", "n^2").theta, "m8 Q3f: n² is both; n log n is Ω(n log n) but not Θ(n²): sometimes");
  ok(G.relate("n^2/n", "n").theta, "m8 Q3g: Θ(n²)/Θ(n) is Θ(n): always");
  ok(G.relate("n^2 + n", "n^2").theta && G.relate("n", "n^2").o && !G.relate("n + n", "n^2").theta, "m8 Q3h: n² + n is Θ(n²); n + n (both allowed) is not: sometimes");
  ok(!G.relate("n", "log n").o, "m8 Q3i: Ω(n) is never O(log n)");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "never"], ["c", "sometimes"], ["d", "always"], ["e", "never"], ["f", "sometimes"], ["g", "always"], ["h", "sometimes"], ["i", "never"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: ripple(a, n) makes two calls on n/3 when a[n − 1] > 0, one otherwise; its loop always runs 5 times */
  {
    let calls = 0, loop = 0;
    const ripple = (a: number[], n: number): number => {
      calls++;
      if (n < 4) return n;
      let r = ripple(a, Math.trunc(n / 3));
      if (a[n - 1] > 0) r += ripple(a, Math.trunc(n / 3)); else r -= 2;
      for (let i = n; i > n - 5; i--) { r++; loop++; }
      return r;
    };
    const run = (a: number[], n: number) => { calls = loop = 0; ripple(a, n); return { calls, loop }; };
    let seed = 11; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31);
    for (const n of [4, 9, 31, 100, 1001, 54321]) {
      const pos = new Array(n).fill(1), neg = new Array(n).fill(0), all = run(pos, n), sub = run(pos, Math.trunc(n / 3));
      ok(all.calls === 1 + 2 * sub.calls && all.loop === 5 + 2 * sub.loop, `m8 Q4: with every entry positive, ripple(a, ${n}) makes two calls on n/3 and loops 5 times itself`);
      const one = run(neg, n), oneSub = run(neg, Math.trunc(n / 3));
      ok(one.calls === 1 + oneSub.calls && one.loop === 5 + oneSub.loop, `m8 Q4: with no entry positive, ripple(a, ${n}) makes one call on n/3`);
      const most = run(pos, n).calls;
      ok(Array.from({ length: 20 }, () => Array.from({ length: n }, () => (rnd() % 3) - 1)).every((a) => run(a, n).calls <= most), `m8 Q4: no random array makes more calls than the all-positive one at n = ${n}`);
    }
    ok([0, 1, 2, 3].every((n) => run([], n).calls === 1 && run([], n).loop === 0), "m8 Q4: n < 4 makes no call and no loop");
  }

  /* Q5: T(1) = 1, T(N) = 3T(N/2) + N */
  const T5 = (n: number): number => (n === 1 ? 1 : 3 * T5(n / 2) + n);
  for (let k = 0; k <= 16; k++) {
    const N = 2 ** k;
    let levels = 0; for (let i = 0; i <= k; i++) levels += 3 ** i * (N / 2 ** i);
    ok(T5(N) === levels && T5(N) === 3 * 3 ** k - 2 * N, `m8 Q5: T(2^${k}) is the level sum, 3N^(log₂ 3) − 2N`);
    ok(Math.abs(N * 1.5 ** k - 3 ** k) < 1e-6 * 3 ** k && Math.abs(N ** Math.log2(3) - 3 ** k) < 1e-6 * 3 ** k, `m8 Q5: at level log₂ N the formula N(3/2)^i gives the 3^(log₂ N) = N^(log₂ 3) base cases at N = 2^${k}`);
  }
  ok(flat(T5, (N: number) => N ** Math.log2(3), [2 ** 8, 2 ** 12, 2 ** 16, 2 ** 20], 1.2) && !flat(T5, (N: number) => N * Math.log2(N), [2 ** 8, 2 ** 12, 2 ** 16, 2 ** 20], 1.2), "m8 Q5d: T(N) is Θ(N^(log₂ 3)), not N log N");
  ok((html.match(/data-tree="3T\(N\/2\)\+N"/g) || []).length === 2 && (html.match(/data-levels="N\|N\/2\|N\/4" data-branch="3"/g) || []).length === 2, "m8 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "3^i*(n/2^i)", [`${P}-q5.c1`]: "log_2(n)", [`${P}-q5.c2`]: "3^(log_2 n)", [`${P}-q5.d`]: "Θ(N^(log_2 3))" });
  ok(right(`${P}-q5.b`, "n(3/2)^i") && right(`${P}-q5.b`, "n*1.5^i") && !right(`${P}-q5.b`, "n/2^i"), "m8 Q5b: the level work is accepted in either form, the per-call work is not");
  ok(["N^(log 3)", "n^log_2(3)", "n^(lg 3)", "3^(log n)", "3^log_2 n", "n^{log_2 3}"].every((s) => right(`${P}-q5.c2`, s)) && !right(`${P}-q5.c2`, "n^1.585") && !right(`${P}-q5.c2`, "n"), "m8 Q5c: the base-case count is accepted as either power, the decimal and N are not");
  ok(["n^(log 3)", "O(n^log2(3))", "Θ(N^1.585)", "theta(n^1.58)", "n^(log_2 3)", "3^(log n)", "N^1.59"].every((s) => right(`${P}-q5.d`, s)), "m8 Q5d: N^(log 3), N^1.585 and the other usual forms are accepted");
  for (const s of ["n log n", "Θ(n log n)", "n", "n^2", "O(n^2)", "3^n", "n^1.5", "n^(log_3 2)"]) ok(!right(`${P}-q5.d`, s), `m8 Q5d: ${s} is not accepted`);
  ok(right(`${P}-q5.c1`, "log n") && right(`${P}-q5.c1`, "log_2 n") && !right(`${P}-q5.c1`, "log_3 n"), "m8 Q5c: the base-case level is log₂ N (a bare log is base 2), not log₃ N");

  /* Q6 */
  {
    const A = [12, 30, 25, 40, 18, 9, 50], st: number[][] = [];
    let a = [...A]; for (let i = (a.length >> 1) - 1; i >= 0; i--) a = downMax(a, i, st);
    ok(heapOK(a, maxCmp) && st.length === 4 && a.join(" ") === "50 40 25 30 18 9 12" && arrIn(A) && st.every(arrIn) && heapIn(A) && heapIn(a), "m8 Q6a: Floyd's buildHeap makes 4 swaps; the start, every swap and the final tree are drawn");
    ok(st[2].join(" ") === "50 40 12 30 18 9 25" && !heapOK(st[2], maxCmp), "m8 Q6a: stopping after the root's first swap gives the keep-sinking miscon");
    let td = [...A]; for (let i = 0; i <= 2; i++) td = downMax(td, i);
    let ins: number[] = []; for (const v of A) ins = heapInsert(ins, v, maxCmp, []);
    ok(td.join(" ") === "30 40 50 12 18 9 25" && !heapOK(td, maxCmp) && ins.join(" ") === "50 30 40 12 18 9 25", "m8 Q6a: going root first gives the top-down miscon; inserting one at a time gives the not-inserts miscon");
    const H = [90, 70, 80, 40, 65, 75, 20, 10, 35, 50], sb: number[][] = [], B = heapInsert(H, 72, maxCmp, sb);
    ok(heapOK(H, maxCmp) && arrIn(H) && heapOK(B, maxCmp) && sb.length === 3 && sb.every(arrIn) && heapIn(B), "m8 Q6b: the given array is a max heap; 72 climbs twice; every step drawn, and the final tree");
    ok(sb[0].join(" ") === "90 70 80 40 65 75 20 10 35 50 72" && sb[1].join(" ") === "90 70 80 40 72 75 20 10 35 50 65", "m8 Q6b: the no-climb and keep-climbing miscons are the arrays before and after one swap");
    Object.assign(EXPECT, { [`${P}-q6.a`]: a.join(", "), [`${P}-q6.b`]: B.join(" ") });
    // c) every max heap on 1..9: where does 1 sit?
    const at = new Set<number>(); let heaps = 0;
    const perm = (left: number[], cur: number[]): void => {
      if (!left.length) { heaps++; at.add(cur.indexOf(1)); return; }
      for (const v of left) if (!cur.length || cur[(cur.length - 1) >> 1] > v) perm(left.filter((x) => x !== v), [...cur, v]);
    };
    perm([1, 2, 3, 4, 5, 6, 7, 8, 9], []);
    const where = [...at].sort((x, y) => x - y);
    ok(heaps === 896 && where.join() === "4,5,6,7,8", "m8 Q6c: over all 896 max heaps on 9 values, the smallest sits at exactly 4 to 8");
    const ex = [9, 8, 7, 6, 1, 5, 4, 3, 2];
    ok(heapOK(ex, maxCmp) && ex[4] === 1 && heapIn(ex), "m8 Q6c: the drawn example is a max heap with its smallest value at index 4");
    EXPECT[`${P}-q6.c`] = where.join(", ");
    for (const s of ["7, 8", "8", "3, 4, 5, 6, 7, 8", "4, 5, 6, 7"]) ok(!right(`${P}-q6.c`, s), `m8 Q6c: ${s} is not accepted`);
    ok(right(`${P}-q6.c`, "8 7 6 5 4"), "m8 Q6c: order doesn't matter");
  }

  /* Q7 */
  {
    const T0 = parse("30(15(10,20),60(45(40,50),75))");
    ok(isAVL(T0) && isBST(T0) && size(T0) === 9 && shapeIn(T0), "m8 Q7: the given tree is a valid AVL tree of 9 nodes, drawn");
    const lowest = (t: Node, k: number) => { let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; }; walk(t); return low; };
    const raw = bstIns(T0, 47), log: string[] = [], T1 = avl(T0, 47, log);
    ok(log.join() === "double" && lowest(raw, 47) === 60 && bal(raw[2]!) === 2 && bal(raw[2]![1]!) === -1 && bal(raw) === -2, "m8 Q7b,c: after 47, 60 is the lowest unbalanced node, the case is left-right (one double rotation), and the root is off too");
    ok(Math.abs(bal(raw[2]![1]!)) <= 1 && Math.abs(bal(raw[2]![1]![2]!)) <= 1, "m8 Q7b: 45 and 50 stay within 1 (the check-heights miscon)");
    ok(isAVL(T1) && isBST(T1) && shapeIn(T1) && shapeIn(raw), "m8 Q7a: the trees before and after the rotation are drawn; the result is a valid AVL tree");
    const half: Node = [60, rotL(raw[2]![1]!), raw[2]![2]];
    ok(shapeIn(raw[2]) && shapeIn(half) && shapeIn(rotR(half)) && str(rotR(half)) === str(T1[2]), "m8 Q7a: the drawn steps are a left rotation at 45, then a right rotation at 60");
    ok(str(T1[2]![1]) === "45(40,47)", "m8 Q7a: 47 ends up as 45's right child");
    const single: Node = [30, raw[1], rotR(raw[2]!)], atRoot = rotL([30, raw[1], rotR(raw[2]!)]);
    ok(pre(raw).join(" ") === "30 15 10 20 60 45 40 50 47 75" && pre(single).join(" ") === "30 15 10 20 45 40 60 50 47 75" && !isAVL(single), "m8 Q7a: the no-rotation and single-rotation miscons are those trees; the single rotation leaves it unbalanced");
    ok(pre(atRoot).join(" ") === "45 30 15 10 20 40 60 50 47 75", "m8 Q7a: a right-left fix at the root gives the fix-at-root miscon");
    ok(keysOf(T1).join(" ") === "10 15 20 30 40 45 47 50 60 75" && post(raw).join(" ") === "10 20 15 40 47 50 45 75 60 30", "m8 Q7d: the in-order and the pre-rotation post-order are the in-not-post and post-of-raw miscons");
    Object.assign(EXPECT, { [`${P}-q7.a`]: pre(T1).join(" "), [`${P}-q7.b`]: String(lowest(raw, 47)), [`${P}-q7.c`]: "lr", [`${P}-q7.d`]: post(T1).join(", ") });
    // e) height 5 with equal subtree heights: both subtrees have height 4
    const e = 1 + 2 * M(4);
    const two = ((): Node => { let next = 1; const fib = (h: number): Node | null => { if (h < 0) return null; if (h === 0) return [next++, null, null]; const l = fib(h - 1), k = next++, r = fib(h - 2); return [k, l, r]; }; const l = fib(4), k = next++, r = fib(4); return [k, l, r]; })();
    ok(e === 25 && M(5) === 20 && M(6) === 33 && 2 ** 6 - 1 === 63, "m8 Q7e: 1 + 2·M(4) = 25; M(5) = 20, M(6) = 33 and the perfect tree's 63 are the miscons");
    ok(isAVL(two) && isBST(two) && hgt(two) === 5 && hgt(two[1]) === hgt(two[2]) && size(two) === 25, "m8 Q7e: a root over two smallest height-4 trees is an AVL tree of height 5 with equal sides and 25 nodes");
    EXPECT[`${P}-q7.e`] = String(e);
  }
}

/* ================================================================ mock midterm 9 */
{
  const P = "cse332-mt-mock9";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const depth = (i: number) => { let d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; };

  /* Q1 */
  { const f = (N: number) => N * Math.log2(N * N) + N ** 1.5, ns = [2 ** 20, 2 ** 30, 2 ** 40, 2 ** 50];
    ok(flat(f, (N: number) => N ** 1.5, ns, 1.1) && !flat(f, (N: number) => N * Math.log2(N), ns, 1.1), "m9 Q1a: N log(N²) + N^1.5 is Θ(N^1.5), not N log N"); }
  { const perfect = (h: number): Node | null => (h < 0 ? null : [0, perfect(h - 1), perfect(h - 1)]);
    const leaves = (t: Node | null): number => (!t ? 0 : !t[1] && !t[2] ? 1 : leaves(t[1]) + leaves(t[2]));
    ok(Array.from({ length: 11 }, (_, h) => h).every((h) => { const t = perfect(h); return hgt(t) === h && leaves(t) === 2 ** h && size(t) === 2 ** (h + 1) - 1; }), "m9 Q1b: a perfect tree of height h has 2^h leaves and 2^(h+1) − 1 nodes");
    const drawn = parse("4(2(1,3),6(5,7))");
    ok(hgt(drawn) === 2 && leaves(drawn) === 4 && shapeIn(drawn), "m9 Q1b: the drawn perfect tree of height 2 has 4 leaves"); }
  { const N = 500; let t = null; for (let k = 1; k <= N; k++) t = bstIns(t, k);
    let x = t, visits = 0; while (x) { visits++; x = N < x[0] ? x[1] : N > x[0] ? x[2] : null; }
    ok(hgt(t) === N - 1 && visits === N, "m9 Q1c: sorted inserts make a BST chain; finding the last key visits all N nodes"); }
  { const stack = (N: number) => { let head: ListNode | null = null; for (let i = 0; i < N; i++) head = { v: i, next: head }; return head; };
    const pop = (head: ListNode | null) => { let steps = 0; const v = head!.v; steps++; head = head!.next; steps++; return { v, head, steps }; };
    ok([1, 10, 10000].every((N) => { const r = pop(stack(N)); return r.v === N - 1 && r.steps === 2; }), "m9 Q1d: pop at the head returns the last push in the same 2 steps for any N"); }
  ok(depth(63) === 6 && depth(62) === 5 && Array.from({ length: 63 }, (_, i) => i).every((i) => depth(i) <= 5), "m9 Q1e: 64 nodes fill indices 0..63; 0..62 fit in height 5, index 63 starts level 6");
  EXPECT[`${P}-q1.e`] = String(depth(63));
  { const need = (n0: number) => Math.max(...Array.from({ length: 100000 }, (_, k) => n0 + k).map((n) => (4 * n * n + 12 * n) / (n * n)));
    ok(need(6) === 6 && need(1) === 16 && 4 * 36 + 12 * 6 === 6 * 36 && 4 * 36 + 12 * 6 > 5.99 * 36, "m9 Q1f: from n₀ = 6 the smallest c is 6 (tight at n = 6); from n₀ = 1 it is 16");
    EXPECT[`${P}-q1.f`] = String(need(6)); }
  { const T = (n: number): number => (n === 1 ? 1 : 2 * T(n / 2) + n * Math.log2(n));
    ok(Array.from({ length: 31 }, (_, k) => k).every((k) => T(2 ** k) === 2 ** k * (k * (k + 1) / 2 + 1)), "m9 Q1g: T(N) = 2T(N/2) + N log N is N · log N(log N + 1)/2 + N");
    const ns = [2 ** 10, 2 ** 15, 2 ** 20, 2 ** 25];
    ok(flat(T, (N: number) => N * Math.log2(N) ** 2, ns, 1.2) && !flat(T, (N: number) => N * Math.log2(N), ns, 1.2), "m9 Q1g: T(N) is Θ(N log² N), not N log N");
    let lv = 0; for (let i = 0; i < 20; i++) lv += 2 ** i * (2 ** 20 / 2 ** i) * Math.log2(2 ** 20 / 2 ** i);
    ok(lv === 2 ** 20 * (20 * 21 / 2) && 2 ** 3 * (2 ** 20 / 2 ** 3) * Math.log2(2 ** 20 / 2 ** 3) === 2 ** 20 * (20 - 3), "m9 Q1g: level i does N(log N − i), and the levels above the base cases add to N · log N(log N + 1)/2"); }
  // h) in units of N², with L = log₂ N so that N = 2^800 doesn't overflow
  ok(flat((L: number) => 100 + L, (L) => L, [200, 400, 800, 1600], 1.6) && !flat((L: number) => 100 + L, () => 1, [200, 400, 800, 1600], 1.6) && sameCls("100 n^2 + n^2 log n", "n^2 log n"), "m9 Q1h: 100N² + N² log N is Θ(N² log N), not N²");
  { const check = (a: number[]) => { let cmps = 0; for (let i = 0; 2 * i + 1 < a.length; i++) for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length) { cmps++; if (a[c] < a[i]) return { valid: false, cmps }; } return { valid: true, cmps }; };
    ok([1, 2, 10, 1000, 4097].every((N) => { const r = check(Array.from({ length: N }, (_, i) => i)); return r.valid && r.cmps === N - 1; }), "m9 Q1i: checking a valid heap of N values compares all N − 1 parent-child pairs"); }
  ok(Array.from({ length: 200 }, (_, i) => i + 1).every((N) => { let s = 0; for (let i = 1; i <= N; i++) s += i * i; return 6 * s === N * (N + 1) * (2 * N + 1); }) && sameCls("n^3/3 + n^2/2 + n/6", "n^3"), "m9 Q1j: Σ i² is N(N + 1)(2N + 1)/6, Θ(N³)");
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N^1.5", [`${P}-q1.b`]: "2^h", [`${P}-q1.c`]: "N", [`${P}-q1.d`]: "1", [`${P}-q1.g`]: "N log^2 N", [`${P}-q1.h`]: "N^2 log N", [`${P}-q1.i`]: "N", [`${P}-q1.j`]: "N^3" });
  ok(right(`${P}-q1.g`, "n (log n)^2") && right(`${P}-q1.g`, "N log² N") && !right(`${P}-q1.g`, "n log n"), "m9 Q1g: N log² N accepted in either form; N log N not");
  ok(right(`${P}-q1.b`, "2^h") && right(`${P}-q1.b`, "2**h") && !right(`${P}-q1.b`, "2^(h+1)-1") && !right(`${P}-q1.b`, "h^2"), "m9 Q1b: 2^h accepted; the whole-tree count and other forms not");
  ok(right(`${P}-q1.a`, "n sqrt n") && right(`${P}-q1.a`, "O(N^(3/2))") && right(`${P}-q1.h`, "n² log n"), "m9 Q1a, Q1h: equivalent forms accepted");

  /* Q2: the code with a step counter */
  {
    const scale = (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 1; j < i * n; j *= 2) c++; return c; };
    const gs = [2 ** 8, 2 ** 10, 2 ** 12, 2 ** 14];
    ok([3, 10, 100, 1000].every((n) => { let s = 0; for (let i = 1; i <= n; i++) s += Math.ceil(Math.log2(i * n)); return scale(n) === s; }), "m9 Q2a: pass i of scale runs ⌈log₂(i · n)⌉ times");
    ok(gs.every((n) => scale(n) >= n * Math.log2(n) && scale(n) <= 2 * n * Math.log2(n) + n) && flat(scale, (n: number) => n * Math.log2(n), gs, 1.1) && !flat(scale, (n: number) => n * Math.log2(n) ** 2, gs, 1.1) && !flat(scale, (n: number) => n * n, gs, 1.1), "m9 Q2a: scale runs between n log n and 2n log n + n steps: Θ(n log n), not n log² n or n²");
    const sprout = (n: number) => { let c = 0, i = 1; while (i < n) { for (let j = 0; j * j < i; j++) c++; i += i; } return c; };
    const ss = [4 ** 10, 4 ** 13, 4 ** 16, 4 ** 19];
    ok(flat(sprout, Math.sqrt, ss, 1.3) && !flat(sprout, (n: number) => Math.sqrt(n) * Math.log2(n), ss, 1.3) && !flat(sprout, Math.log2, ss, 1.3) && ss.every((n) => sprout(n) < 4 * Math.sqrt(n)), "m9 Q2b: sprout is Θ(√n), under 4√n; not √n log n or log n");
    ok([16, 1000, 4 ** 8].every((n) => { let s = 0; for (let i = 1; i < n; i += i) s += Math.ceil(Math.sqrt(i)); return sprout(n) === s; }), "m9 Q2b: the j loop runs ⌈√i⌉ times for each power of 2 below n");
    let calls = 0;
    const unwind = (n: number): number => { calls++; if (n <= 0) return 0; let total = 0; for (let i = 0; i < n * n; i += n) total++; return total + unwind(n - 1); };
    ok([1, 10, 300, 2000].every((n) => { calls = 0; return unwind(n) === n * (n + 1) / 2 && calls === n + 1; }), "m9 Q2c: unwind makes n + 1 calls whose loops total n(n + 1)/2: Θ(n²)");
    const sift = (n: number) => { const q: number[] = []; let head = 0, deq = 0; for (let i = 0; i < n; i++) q.push(i); while (head < q.length) { const x = q[head++]; deq++; if (x % 2 === 0) q.push(x + 1); } return deq; };
    ok([1, 2, 7, 10, 1001, 100000].every((n) => sift(n) === n + Math.ceil(n / 2)), "m9 Q2d: sift dequeues n + ⌈n/2⌉ times: Θ(n)");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log n", [`${P}-q2.b`]: "sqrt(n)", [`${P}-q2.c`]: "n^2", [`${P}-q2.d`]: "n" });
  }

  /* Q3 */
  ok(G.relate("n log n", "n^1.5").o && 16 * Math.log2(16) <= 16 ** 1.5, "m9 Q3a: Θ(n log n) is always O(n^1.5)");
  ok(G.relate("n", "n^2").o && G.relate("n", "n log n").o && G.relate("n^2", "n^2").o && !G.relate("n^2", "n log n").o, "m9 Q3b: n is both; n² is O(n²) but not O(n log n): sometimes");
  ok(!G.relate("n^2", "n^2.5").omega, "m9 Q3c: Θ(n²) is never Ω(n^2.5)");
  ok(G.relate("n", "log n").omega && G.relate("n", "n").theta && G.relate("log n", "log n").omega && !G.relate("log n", "n").theta, "m9 Q3d: n is both; log n is Ω(log n) but not Θ(n): sometimes");
  ok([4, 16, 256, 2 ** 20, 2 ** 40].every((n) => 2 ** (Math.log2(n) / Math.log2(4)) === Math.sqrt(n)) && !G.relate("sqrt(n)", "n").omega, "m9 Q3e: 2^(log₄ n) = √n, which is never Ω(n)");
  ok(!G.relate("log^2 n", "log n").o, "m9 Q3f: Θ(log² n) is never O(log n)");
  ok([1, 2, 10, 40, 100].every((n) => 2 ** n * 2 ** n === 4 ** n) && G.relate("4^n", "4^n").theta && !G.relate("4^n", "2^n").theta, "m9 Q3g: 2ⁿ · 2ⁿ = 4ⁿ, which is Θ(4ⁿ) (and not Θ(2ⁿ)): always");
  { const big = [2 ** 10, 2 ** 20, 2 ** 40, 2 ** 80];
    ok([(n: number) => n, (n: number) => 3 * n + 5, (n: number) => Math.ceil(n / 7), (n: number) => 100 * n].every((f) => flat((n: number) => Math.log2(f(n)), Math.log2, big, 2) && f(2 ** 80) > 0 && Math.log2(f(2 ** 80)) / 80 > 0.9 && Math.log2(f(2 ** 80)) / 80 < 1.1), "m9 Q3h: the log of each sample Θ(n) function is Θ(log n)"); }
  ok([2, 2 ** 10, 2 ** 30].every((n) => 2 ** Math.log2(n) === n && 2 ** (2 * Math.log2(n)) === n * n) && G.relate("n", "n").theta && !G.relate("n^2", "n").theta && [5, 100, 1e6].every((n) => 2 ** Math.ceil(Math.log2(n)) >= n && 2 ** Math.ceil(Math.log2(n)) < 2 * n), "m9 Q3i: 2^(log n) = n is Θ(n), 2^(2 log n) = n² is not, and the whole-number 2^⌈log n⌉ stays below 2n: sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "sometimes"], ["c", "never"], ["d", "sometimes"], ["e", "never"], ["f", "never"], ["g", "always"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: shave makes one call on n − 1; its i loop doubles its step (i = 0, 2, 6, 14, …), so it runs ⌈log₂(n + 2)⌉ − 1 times, and its k loop 20 */
  {
    let calls = 0, steps = 0, fixed = 0, base = 0;
    const shave = (n: number): number => {
      calls++;
      if (n <= 3) { let s = 0; for (let i = 0; i < n; i++) { s += i; base++; } return s; }
      let total = 0, step = 1;
      for (let i = 0; i < n; i += step) { total += i; step *= 2; steps++; }
      for (let k = 0; k < 20; k++) { total--; fixed++; }
      return total + shave(n - 1);
    };
    const run = (n: number) => { calls = steps = fixed = base = 0; shave(n); return { calls, steps, fixed, base }; };
    for (const n of [4, 10, 100, 1000, 4095, 4096]) {
      const all = run(n), sub = run(n - 1);
      ok(all.calls === sub.calls + 1 && all.calls === n - 2, `m9 Q4: shave(${n}) makes exactly one call on n − 1 (${n - 2} calls in all)`);
      const passes = Math.ceil(Math.log2(n + 2)) - 1;
      ok(all.steps - sub.steps === passes && passes <= Math.log2(n) + 1 && all.fixed - sub.fixed === 20, `m9 Q4: shave(${n}) itself runs its i loop ⌈log₂(n + 2)⌉ − 1 = ${passes} times and its k loop 20 times`);
    }
    ok([0, 1, 2, 3].every((n) => run(n).calls === 1 && run(n).base === n), "m9 Q4: n ≤ 3 makes no call and loops at most 3 times");
  }

  /* Q5: T(1) = 1, T(N) = 16T(N/2) + N² */
  { const T = (n: number): number => (n === 1 ? 1 : 16 * T(n / 2) + n * n);
    for (let k = 0; k <= 10; k++) {
      const N = 2 ** k;
      let levels = 0; for (let i = 0; i <= k; i++) levels += 16 ** i * (N / 2 ** i) ** 2;
      ok(T(N) === levels && 3 * T(N) === 4 * N ** 4 - N * N, `m9 Q5: T(2^${k}) is the level sum, (4N⁴ − N²)/3`);
      ok(4 ** k * N * N === 16 ** k && 16 ** k === N ** 4, `m9 Q5: at level log₂ N the formula 4^i N² gives the N⁴ base cases at N = 2^${k}`);
    }
    const ns = [2 ** 6, 2 ** 8, 2 ** 10, 2 ** 12];
    ok(flat(T, (N: number) => N ** 4, ns, 1.2) && !flat(T, (N: number) => N * N * Math.log2(N), ns, 1.2) && !flat(T, (N: number) => N * N, ns, 1.2) && !flat(T, (N: number) => N ** 4 * Math.log2(N), ns, 1.2) && !flat(T, (N: number) => N ** 3, ns, 1.2), "m9 Q5d: T(N) is Θ(N⁴), not N² log N, N², N⁴ log N or N³"); }
  const m9q5 = html.match(/<section class="page" id="m9-q5".*?<\/section>/s)![0];
  ok((m9q5.match(/data-tree="16T\(N\/2\)\+N\^2"/g) || []).length === 2 && (m9q5.match(/data-levels="N\|N\/2" data-branch="16" data-work="N²\|N²\/4" style/g) || []).length === 2, "m9 Q5a: the level table and the drawn top of the tree are shown in the answer and the solution");
  ok(!/16T\\left\(\\frac\{N\}\{2\}/.test(html.replace(m9q5, "")) && (html.match(/data-tree="16T\(N\/2\)\+N\^2"/g) || []).length === 2, "m9 Q5: 16T(N/2) + N² appears in no other part");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "16^i*(n/2^i)^2", [`${P}-q5.c`]: "log_2(n)", [`${P}-q5.d`]: "N^4" });
  ok(right(`${P}-q5.b`, "4^i*n^2") && right(`${P}-q5.b`, "n^2*(16/4)^i") && right(`${P}-q5.b`, "2^(2i)*n^2") && ["n^2/4^i", "16^i*n^2", "n^2", "8^i*n^2"].every((w) => !right(`${P}-q5.b`, w)), "m9 Q5b: the level work is accepted in either form; the per-call, unhalved, root and unsquared work are not");
  ok(right(`${P}-q5.c`, "log2 n") && right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_16 n") && !right(`${P}-q5.c`, "log_4 n"), "m9 Q5c: log base 2 (or a bare log) accepted, base 16 and base 4 not");
  ok(right(`${P}-q5.d`, "n^4") && right(`${P}-q5.d`, "N^4") && ["n^2 log n", "n^2", "n^4 log n", "n^3"].every((w) => !right(`${P}-q5.d`, w)), "m9 Q5d: N⁴ accepted; the misconceptions are not");

  /* Q6: 0-indexed min heaps */
  {
    const CANDS: Record<string, number[]> = { A: [2, 5, 3, 9, 6, 4, 8], B: [1, 4, 2, 6, 3, 7, 5], C: [3, 9, 4, 10, 12, 5, 6], D: [1, 3, 6, 5, 4, 7, 8, 2] };
    const valid = Object.keys(CANDS).filter((k) => heapOK(CANDS[k], minCmp));
    ok(valid.join() === "A,C" && Object.values(CANDS).every((a) => arrIn(a) && heapIn(a)), "m9 Q6a: of the four arrays, A and C are min heaps; each is drawn as an array and a tree");
    ok(CANDS.B[4] < CANDS.B[1] && CANDS.D[7] < CANDS.D[3] && heapOK(CANDS.D.slice(0, 7), minCmp), "m9 Q6a: B breaks at index 1 over 4; D only at index 3 over 7");
    EXPECT[`${P}-q6.a`] = valid.join(", ");
    for (const s of ["A", "A, C, D", "A, B, C", "none"]) ok(!right(`${P}-q6.a`, s), `m9 Q6a: ${s} is not accepted`);
    ok(right(`${P}-q6.a`, "C A") && right(`${P}-q6.a`, "a, c"), "m9 Q6a: order and case don't matter");
    const H = [2, 4, 5, 6, 8, 9, 7, 13, 11, 16];
    ok(heapOK(H, minCmp) && arrIn(H) && heapIn(H), "m9 Q6: the given array is a min heap; array and tree drawn");
    const sb: number[][] = [], B = heapDelete(H, minCmp, sb);
    ok(heapOK(B, minCmp) && sb.length === 4 && sb.every(arrIn) && heapIn(B) && B.indexOf(16) === 8 && depth(8) === depth(B.length - 1), "m9 Q6b: deleteMin sinks 16 three times, to the bottom level; every step drawn, and the final tree");
    const largerFirst = (() => { const a = [...H]; a[0] = a.pop()!; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= a.length) break; let c = l; if (r < a.length && a[r] > a[l]) c = r; if (a[c] >= a[i]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } return a; })();
    const leftLast = [...sb[2]]; [leftLast[3], leftLast[7]] = [leftLast[7], leftLast[3]];
    ok(sb[0].join(" ") === "16 4 5 6 8 9 7 13 11" && sb[1].join(" ") === "4 16 5 6 8 9 7 13 11" && sb[2].join(" ") === "4 6 5 16 8 9 7 13 11" && largerFirst.join(" ") === "5 4 9 6 8 16 7 13 11" && !heapOK(largerFirst, minCmp) && leftLast.join(" ") === "4 6 5 13 8 9 7 16 11" && !heapOK(leftLast, minCmp), "m9 Q6b: the sink-the-moved, keep-sinking and smaller-child miscons are what those mistakes give");
    const sc: number[][] = [], C = heapInsert(H, 3, minCmp, sc);
    ok(heapOK(C, minCmp) && sc.length === 3 && sc.every(arrIn) && heapIn(C) && C[0] === 2 && C[1] === 3, "m9 Q6c: 3 climbs two levels and stops under the root; every step drawn, and the final tree");
    const past = [...C]; [past[0], past[1]] = [past[1], past[0]];
    ok(sc[0].join(" ") === "2 4 5 6 8 9 7 13 11 16 3" && sc[1].join(" ") === "2 4 5 6 3 9 7 13 11 16 8" && past.join(" ") === "3 2 5 6 4 9 7 13 11 16 8" && !heapOK(past, minCmp), "m9 Q6c: the insert-climbs, keep-climbing and past-root miscons are the arrays those mistakes give");
    ok((sb.length - 1) + (sc.length - 1) <= 8, "m9 Q6: b and c take 5 swaps in all");
    Object.assign(EXPECT, { [`${P}-q6.b`]: B.join(", "), [`${P}-q6.c`]: C.join(" ") });
  }

  /* Q7 */
  {
    const KEYS7 = [50, 40, 30, 10, 20, 25];
    let t = null; const per = [], raws = [], after = [];
    for (const k of KEYS7) { raws.push(bstIns(t, k)); const l: string[] = []; t = avl(t, k, l); per.push(l.join() || "none"); after.push(t); }
    ok(per.join(" ") === "none none single none double double" && pre(t).join(" ") === "30 20 10 25 40 50" && isAVL(t) && isBST(t), "m9 Q7a: 50, 40, 30, 10, 20, 25 take one single rotation (inserting 30) and two doubles (inserting 20 and 25); final pre-order 30 20 10 25 40 50");
    const lowest = (x: Node, k: number) => { let low = null as number | null; const walk = (y: Node | null): void => { if (!y) return; if (k < y[0]) walk(y[1]); else if (k > y[0]) walk(y[2]); if (low === null && Math.abs(bal(y)) > 1) low = y[0]; }; walk(x); return low; };
    const raw20 = raws[4], raw25 = raws[5];
    ok(lowest(raws[2], 30) === 50 && lowest(raw20, 20) === 30 && bal(raw20[1]!) === 2 && bal(raw20[1]![1]!) === -1, "m9 Q7a: 30 unbalances 50 (left-left); 20 unbalances 30 lowest (left-right)");
    ok(lowest(raw25, 25) === 40 && bal(raw25) === 2 && bal(raw25[1]!) === -1 && Math.abs(bal(raw25[1]![2]!)) === 1, "m9 Q7b: 25 unbalances 40 lowest (left-right); 20 and 30 are off by only 1");
    const parentOf = (x: Node | null, k: number, p: number | null = null): number | null => (!x ? null : x[0] === k ? p : parentOf(k < x[0] ? x[1] : x[2], k, x[0]));
    ok(parentOf(raw25, 25) === 30 && parentOf(t, 25) === 20, "m9 Q7b: 25 is inserted under 30 and ends up under 20");
    const step1: Node = [40, rotL(raw25[1]!), raw25[2]];
    ok(["50(40(30,),)", "40(30,50)", "40(30(10,),50)", "40(30(10(,20),),50)", "30(20(10,),)", "20(10,30)", "40(20(10,30),50)", "40(20(10,30(25,)),50)", "40(30(20(10,25),),50)", "30(20(10,25),40(,50))"].every(shapeIn) && str(raws[2]) === "50(40(30,),)" && str(raw20) === "40(30(10(,20),),50)" && str(rotL(raw20[1]![1]!)) === "20(10,)" && str(rotR([30, rotL(raw20[1]![1]!), null])) === "20(10,30)" && str(after[4]) === "40(20(10,30),50)" && str(raw25) === "40(20(10,30(25,)),50)" && str(step1) === "40(30(20(10,25),),50)" && str(rotR(step1)) === str(t), "m9 Q7a: every drawn step is the real insert or rotation");
    let plain = null; for (const k of KEYS7) plain = bstIns(plain, k);
    ok(right(`${P}-q7.a`, pre(t).join(", ")) && pre(plain).join(" ") === "50 40 30 10 20 25", "m9 Q7a: the AVL pre-order accepted; the plain BST order is the no-rotation miscon");
    const wrongSingle = rotR(raw25);
    ok(pre(raw25).join(" ") === "40 20 10 30 25 50" && !isAVL(raw25) && pre(wrongSingle).join(" ") === "20 10 40 30 25 50" && !isAVL(wrongSingle) && pre(step1).join(" ") === "40 30 20 10 25 50" && !isAVL(step1), "m9 Q7a: missed-root, single-on-bend-root and half-double-root are what those mistakes give, and none is balanced");
    EXPECT[`${P}-q7.a`] = pre(t).join(" "); EXPECT[`${P}-q7.b1`] = String(lowest(raw25, 25)); EXPECT[`${P}-q7.b2`] = String(parentOf(t, 25));
    // c, d) the heights an AVL tree of n nodes can have, over every split of n − 1 nodes into two AVL subtrees
    const Hs = [new Set([-1])];
    for (let n = 1; n <= 40; n++) { const s = new Set<number>(); for (let a = 0; a < n; a++) for (const ha of Hs[a]) for (const hb of Hs[n - 1 - a]) if (Math.abs(ha - hb) <= 1) s.add(1 + Math.max(ha, hb)); Hs.push(s); }
    const fewest = (h: number) => Hs.findIndex((s) => s.has(h));
    ok(fewest(3) === 7 && fewest(2) === 4 && fewest(4) === 12 && fewest(5) === 20 && 2 ** 4 - 1 === 15, "m9 Q7c: the fewest nodes for heights 2, 3, 4, 5 are 4, 7, 12, 20; a perfect tree of height 3 has 15");
    // d) the most nodes of an AVL tree of height 3 whose root's left subtree has height 1, over every split
    const most = (h: number) => Math.max(...Hs.map((s, n) => (s.has(h) ? n : -1)));
    const d = Math.max(...[0, 1, 2, 3].filter((hr) => Math.abs(1 - hr) <= 1 && 1 + Math.max(1, hr) === 3).map((hr) => 1 + most(1) + most(hr)));
    ok(d === 11 && most(1) === 3 && most(2) === 7 && most(3) === 15 && 1 + most(1) + fewest(2) === 8, "m9 Q7d: with a left subtree of height 1, the right must have height 2: at most 1 + 3 + 7 = 11 nodes (15 for a perfect tree, 8 with a sparsest right side)");
    for (const [s, n, h] of [["5(3(2(1,),4),6(,7))", 7, 3], ["4(2(1,3),8(6(5,7),10(9,11)))", 11, 3]] as [string, number, number][]) { const x = parse(s); ok(isAVL(x) && isBST(x) && size(x) === n && hgt(x) === h && shapeIn(s), `m9 Q7c/d: the drawn tree is an AVL tree with ${n} nodes and height ${h}`); }
    ok(hgt(parse("4(2(1,3),8(6(5,7),10(9,11)))")![1]) === 1, "m9 Q7d: the drawn tree's left subtree has height 1");
    EXPECT[`${P}-q7.c`] = String(fewest(3)); EXPECT[`${P}-q7.d`] = String(d);
  }
}

/* ================================================================ mock midterm 10 */
{
  const P = "cse332-mt-mock10";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const level = (t: Node|null) => { const out = [], q = [t]; while (q.length) { const x = q.shift(); if (x) { out.push(x[0]); q.push(x[1], x[2]); } } return out; };
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const lowest = (t: Node, k: number) => { let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; }; walk(t); return low; };
  const upMax = (a: number[], i: number, st: number[][] = []) => { a = [...a]; st.push([...a]); while (i > 0 && a[i] > a[(i - 1) >> 1]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; st.push([...a]); } return a; };
  const trunc = Math.trunc;

  /* Q1 */
  { // a) removeLast on a doubly linked list with head and tail
    const make = (n: number) => { const ns = Array.from({ length: n }, (_, v): DNode => ({ v, prev: null, next: null })); ns.forEach((x, i) => { x.prev = ns[i - 1] || null; x.next = ns[i + 1] || null; }); return { head: ns[0], tail: ns[n - 1] }; };
    let hops = 0;
    const removeLast = (L: DList) => { const t = L.tail!; L.tail = t.prev; hops++; if (L.tail) L.tail.next = null; else L.head = null; return t.v; };
    ok([2, 100, 10000].every((n) => { const L = make(n); hops = 0; return removeLast(L) === n - 1 && hops === 1 && L.tail.v === n - 2 && L.tail.next === null; }), "m10 Q1a: removeLast follows tail.prev once, whatever N is");
    EXPECT[`${P}-q1.a`] = "1";
  }
  { // b) the BST from 30, 15, 50, 40, 10, 20, 45
    const ins = [30, 15, 50, 40, 10, 20, 45]; let t = null; for (const k of ins) t = bstIns(t, k);
    ok(pre(t).join(" ") === "30 15 10 20 50 40 45" && shapeIn(t), "m10 Q1b: pre-order 30 15 10 20 50 40 45; the tree is drawn");
    ok(keysOf(t).join(" ") === "10 15 20 30 40 45 50" && level(t).join(" ") === "30 15 50 10 20 40 45" && post(t).join(" ") === "10 20 15 45 40 50 30", "m10 Q1b: the in-order, level-order and post-order miscons are those traversals");
    EXPECT[`${P}-q1.b`] = pre(t).join(", ");
    ok(right(`${P}-q1.b`, "30,15,10,20,50,40,45") && !right(`${P}-q1.b`, ins.join(" ")), "m10 Q1b: commas accepted; the insertion order is not");
  }
  ok([2, 16, 1024, 2 ** 20].every((N) => N ** Math.log2(2) * 2 ** (2 * Math.log2(N)) === N ** 3) && sameCls("n^3 + n^2 log n", "n^3"), "m10 Q1c: N^(log 2) · 2^(2 log N) = N³, which beats N² log N");
  { // d) one insert into N² elements climbs at most the height, log₂(N²) = 2 log₂ N
    const swapsFor = (M: number) => { let h = []; for (let v = 1; v <= M; v++) h.push(v); const st: number[][] = []; heapInsert(h, 0, minCmp, st); return st.length - 1; };
    ok([4, 16, 64, 100].every((N) => swapsFor(N * N) === Math.floor(Math.log2(N * N + 1)) && swapsFor(N * N) <= 2 * Math.log2(N) + 1), "m10 Q1d: a new minimum in a heap of N² climbs ⌊log₂(N² + 1)⌋ ≤ 2 log₂ N + 1 levels");
  }
  { // e) every ascending array is a min heap
    const bad = [];
    for (let n = 1; n <= 200; n++) { const a = Array.from({ length: n }, () => Math.floor(Math.random() * 50)).sort((x, y) => x - y); if (!heapOK(a, minCmp)) bad.push(n); }
    ok(!bad.length && Array.from({ length: 1000 }, (_, i) => i + 1).every((i) => ((i - 1) >> 1) < i), "m10 Q1e: every sorted array, duplicates included, is a min heap: a parent's index is always smaller");
    ok(heapIn([2, 4, 5, 7, 9, 11, 12]) && heapOK([2, 4, 5, 7, 9, 11, 12], minCmp), "m10 Q1e: the drawn sorted array is a min heap");
    EXPECT[`${P}-q1.e1`] = "yes";
  }
  { // f) a sorted singly linked list with head and tail: a search walks from the head, so it can take N steps
    const make = (n: number) => { let head: ListNode | null = null, tail: ListNode | null = null; for (let v = n - 1; v >= 0; v--) { head = { v: 2 * v, next: head }; if (!tail) tail = head; } return { head, tail }; };
    const contains = (L: { head: ListNode | null; tail: ListNode | null }, x: number) => { let steps = 0; if (L.tail!.v === x) return { found: true, steps: 1 }; for (let p = L.head; p; p = p.next) { steps++; if (p.v === x) return { found: true, steps }; if (p.v > x) return { found: false, steps }; } return { found: false, steps }; };
    ok([10, 1000, 100000].every((n) => { const L = make(n), hit = contains(L, 2 * (n - 2)), miss = contains(L, 2 * (n - 2) + 1); return hit.found && hit.steps === n - 1 && !miss.found && miss.steps === n; }), "m10 Q1f: finding the second-largest value, or one just above it, walks N − 1 or N nodes even with the tail reference");
  }
  { // g) log₂ N / log₈ N = 3, so the first term is 3N, which beats √N log² N
    const ns = [2 ** 12, 2 ** 24, 2 ** 48, 2 ** 96], f = (N: number) => (N * Math.log2(N)) / (Math.log2(N) / Math.log2(8)) + Math.sqrt(N) * Math.log2(N) ** 2;
    ok(ns.every((N) => Math.abs(Math.log2(N) / (Math.log2(N) / 3) - 3) < 1e-12) && flat(f, (N) => N, ns.slice(1), 1.1) && sameCls("3n + sqrt(n) log^2 n", "n") && !sameCls("n", "n log n"), "m10 Q1g: log₂ N / log₈ N = 3, and 3N + √N log² N is Θ(N)");
  }
  { // h) 40 elements, 1-indexed: depth d holds indices 2^d to 2^(d+1) − 1
    const N = 40, depth = (i: number) => Math.floor(Math.log2(i)), deepest = Math.max(...Array.from({ length: N }, (_, k) => depth(k + 1)));
    const bottom = Array.from({ length: N }, (_, k) => k + 1).filter((i) => depth(i) === deepest);
    const leaves = Array.from({ length: N }, (_, k) => k + 1).filter((i) => 2 * i > N);
    ok(deepest === 5 && bottom.length === 9 && bottom[0] === 32 && bottom.at(-1) === 40 && leaves.length === 20 && leaves.filter((i) => depth(i) === 4).length === 11 && 2 ** deepest === 32, "m10 Q1h: the bottom row of a 40-element 1-indexed heap is indices 32 to 40 (9 elements); 11 of its 20 leaves are on depth 4");
    EXPECT[`${P}-q1.h`] = String(bottom.length);
  }
  { const T = (n: number): number => (n === 1 ? 1 : T(n - 1) + 2 ** n);
    ok(Array.from({ length: 50 }, (_, k) => k + 1).every((N) => T(N) === 2 ** (N + 1) - 3) && [5, 20, 50].every((N) => 2 ** N <= T(N) && T(N) < 2 ** (N + 1)), "m10 Q1i: T(N) = T(N − 1) + 2^N is 2^(N+1) − 3, between 2^N and 2^(N+1)");
    ok(right(`${P}-q1.i`, "2^(n+1)") && !right(`${P}-q1.i`, "n 2^n"), "m10 Q1i: 2^(N+1) accepted as the same class; N·2^N not"); }
  { // j) 1, N, 2, N − 1, … makes a chain
    const ok1 = [5, 10, 51, 200].every((N) => { const seq = []; for (let lo = 1, hi = N; lo <= hi; lo++, hi--) { seq.push(lo); if (hi !== lo) seq.push(hi); } let t = null; for (const k of seq) t = bstIns(t, k); return seq.length === N && hgt(t) === N - 1; });
    let t6 = null; for (const k of [1, 6, 2, 5, 3, 4]) t6 = bstIns(t6, k);
    ok(ok1 && shapeIn(t6) && str(t6) === "1(,6(2(,5(3(,4),)),))", "m10 Q1j: inserting 1, N, 2, N − 1, … gives a BST of height N − 1; the N = 6 chain is drawn"); }
  Object.assign(EXPECT, { [`${P}-q1.c`]: "N^3", [`${P}-q1.d`]: "log N", [`${P}-q1.f`]: "N", [`${P}-q1.g`]: "N", [`${P}-q1.i`]: "2^N", [`${P}-q1.j`]: "N" });
  ok(right(`${P}-q1.g`, "3n") && right(`${P}-q1.h`, "40 - 31") && !right(`${P}-q1.h`, "20"), "m10 Q1g/h: 3N accepted as N; 40 − 31 accepted, the leaf count not");
  ok(right(`${P}-q1.d`, "log n") && !right(`${P}-q1.d`, "n^2") && right(`${P}-q1.e1`, "yes"), "m10 Q1d/e: log N accepted, N² not; yes accepted");

  /* Q2: the code with a step counter */
  {
    const layers = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) for (let k = 0; k < n; k++) c++; return c; };
    ok([1, 5, 40, 200].every((n) => layers(n) === n * n * (n - 1) / 2), "m10 Q2a: layers runs n · n(n − 1)/2 steps");
    ok(flat(layers, (n: number) => n ** 3, [50, 100, 200, 300], 1.1), "m10 Q2a: layers is Θ(n³)");
    let calls = 0, branch = 0;
    const fork = (n: number): number => { calls++; if (n <= 1) return 1; const a = fork(trunc(n / 2)); if (a < 1) { branch++; return a + fork(trunc(n / 2)) + fork(trunc(n / 2)); } return a + 1; };
    const fk = (n: number) => { calls = branch = 0; fork(n); return calls; };
    ok([1, 2, 3, 16, 100, 1024, 54321, 2 ** 30].every((n) => fk(n) === Math.floor(Math.log2(n)) + 1 && branch === 0), "m10 Q2b: fork never takes the a < 1 branch and makes ⌊log₂ n⌋ + 1 calls");
    ok(flat(fk, (n: number) => Math.log2(n), [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 18], 1.1) && !flat(fk, (n) => n, [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 18], 1.1), "m10 Q2b: fork is Θ(log n), not n");
    const grow = (n: number) => { let c = 0; for (let i = 1; i <= n; i *= 2) for (let j = 0; j < i; j++) c++; return c; };
    ok([1, 5, 64, 1000, 12345].every((n) => grow(n) === 2 ** (Math.floor(Math.log2(n)) + 1) - 1 && grow(n) < 2 * n), "m10 Q2c: grow runs 1 + 2 + 4 + … < 2n steps");
    ok(flat(grow, (n) => n, [1000, 4096, 50000, 2 ** 20], 2.1) && !flat(grow, (n: number) => n * Math.log2(n), [2 ** 10, 2 ** 20, 2 ** 30], 2.1), "m10 Q2c: grow is Θ(n), not n log n");
    const parity = (n: number) => { let c = 0; if (n % 2 === 0) { for (let i = 1; i < n * n; i *= 2) c++; } else { for (let i = 0; i < n; i++) for (let j = 0; j < i; j += 2) c++; } return c; };
    ok([10, 100, 1000, 10000].every((n) => parity(n) === Math.ceil(Math.log2(n * n)) && parity(n) <= 2 * Math.log2(n) + 1), "m10 Q2d: even n runs the doubling loop about 2 log₂ n times");
    ok(flat(parity, (n: number) => n * n, [101, 301, 1001, 3001], 1.1) && [11, 101, 1001].every((n) => parity(n) > n * n / 5), "m10 Q2d: odd n runs about n²/4 steps: the worst case is Θ(n²)");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^3", [`${P}-q2.b`]: "log n", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n^2" });
  }

  /* Q3 */
  ok(!G.relate("log^2 n", "sqrt(n)").omega, "m10 Q3a: Θ(log² n) is never Ω(√n)");
  ok(!G.relate("n log n", "n^2").omega && G.relate("n log n", "n log n").o, "m10 Q3b: O(n log n) is never Ω(n²)");
  ok([16, 2 ** 20, 2 ** 64].every((n) => Math.log2(n * n) === 2 * Math.log2(n) && Math.log2(n) / Math.log2(4) === Math.log2(n) / 2) && G.relate("log n", "log n").theta && G.relate("n", "log n").omega && !G.relate("n", "log n").o, "m10 Q3c: log(n²) = 2 log n and log₄ n = (log n)/2; log n is both, n is Ω but not O: sometimes");
  ok([10, 40, 100].every((n) => Math.abs(3 ** (n / 2) / Math.sqrt(3) ** n - 1) < 1e-9) && Math.sqrt(3) < 1.7321 && !G.relate("1.7321^n", "2^n").omega, "m10 Q3d: 3^(n/2) = (√3)ⁿ with √3 < 2, so it is never Ω(2ⁿ)");
  ok(G.relate("n/log n", "sqrt(n)").omega, "m10 Q3e: Θ(n / log n) is always Ω(√n)");
  ok(G.relate("2^n", "n^2").omega && G.relate("2^n", "2^n").theta && G.relate("n^2", "n^2").omega && !G.relate("n^2", "2^n").theta, "m10 Q3f: 2ⁿ is both; n² is Ω(n²) but not Θ(2ⁿ): sometimes");
  ok(Math.log2(3) > 1.58 && Math.log2(3) < 1.59 && G.relate("n^1.585", "n^2").o, "m10 Q3g: n^(log₂ 3) ≈ n^1.585 is always O(n²)");
  ok(G.relate("n", "n").theta && G.relate("n", "n^2").o && !G.relate("n", "n^2").theta && G.relate("n^2", "n^2").theta, "m10 Q3h: f = g = n, h = n² is not Θ(h); h = n is: sometimes");
  { // i) f ≤ c·g gives g ≤ f + g ≤ (c + 1)·g for positive functions
    const pairs = [["1", "n"], ["n", "n"], ["log n", "n^2"], ["n^2", "n^2"]];
    ok(pairs.every(([f, g]) => G.relate(`${f} + ${g}`, g).theta), "m10 Q3i: f + g is Θ(g) whenever f is O(g)"); }
  Object.assign(EXPECT, Object.fromEntries([["a", "never"], ["b", "never"], ["c", "sometimes"], ["d", "never"], ["e", "always"], ["f", "sometimes"], ["g", "always"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: tiers calls itself on n/3, n/9 and n/27 (m shrinks each pass); its i loop runs (n/27)² times */
  {
    let calls = 0, inner = 0, args: number[] = [];
    const tiers = (n: number, top = true) => {
      calls++;
      if (n < 27) return n;
      let total = 0, m = n;
      for (let k = 0; k < 3; k++) { m = trunc(m / 3); if (top) args.push(m); total += tiers(m, false); }
      for (let i = 0; i < m * m; i++) { total += i % 7; if (top) inner++; }
      return total;
    };
    const run = (n: number) => { calls = inner = 0; args = []; tiers(n); return { calls, inner, args }; };
    const C = (m: number): number => (m < 27 ? 1 : 1 + C(trunc(m / 3)) + C(trunc(m / 9)) + C(trunc(m / 27)));
    for (const n of [27, 80, 100, 1000, 54321]) {
      const r = run(n);
      ok(r.args.join() === [trunc(n / 3), trunc(n / 9), trunc(n / 27)].join() && r.calls === C(n), `m10 Q4: tiers(${n}) calls itself on n/3, n/9 and n/27 (${r.args.join(", ")})`);
      ok(r.inner === trunc(n / 27) ** 2 && r.inner <= (n * n) / 729 && r.inner > ((n - 27) * (n - 27)) / 729, `m10 Q4: tiers(${n})'s i loop runs (n/27)² = ${r.inner} times`);
    }
    ok(run(2187).args.join() === "729,243,81" && run(2187).inner === 81 * 81, "m10 Q4: at n = 2187 the calls are on 729, 243, 81 and the i loop runs 81² times");
    ok([0, 1, 26].every((n) => run(n).calls === 1 && run(n).inner === 0), "m10 Q4: n < 27 makes no call and no loop");
  }

  /* Q5: T(1) = 1, T(N) = 4T(N/2) + N³ */
  { const T = (n: number): number => (n === 1 ? 1 : 4 * T(n / 2) + n ** 3);
    for (let k = 0; k <= 12; k++) {
      const N = 2 ** k;
      let levels = 0; for (let i = 0; i <= k; i++) levels += 4 ** i * (N / 2 ** i) ** 3;
      ok(T(N) === levels && T(N) === 2 * N ** 3 - N * N && N ** 3 <= T(N) && T(N) < 2 * N ** 3, `m10 Q5: T(2^${k}) is the level sum, 2N³ − N²`);
      ok(N ** 3 / 2 ** k === N * N && 4 ** k === N * N, `m10 Q5: at level log₂ N the formula N³/2^i gives the N² base cases at N = 2^${k}`);
    }
    const ns = [2 ** 6, 2 ** 9, 2 ** 12, 2 ** 15];
    ok(flat(T, (N: number) => N ** 3, ns, 1.1) && !flat(T, (N: number) => N ** 3 * Math.log2(N), ns, 1.5) && !flat(T, (N: number) => N * N, ns, 1.5) && !flat(T, (N: number) => N ** 4, ns, 1.5), "m10 Q5d: T(N) is Θ(N³), not N³ log N, N² or N⁴"); }
  const m10q5 = html.match(/<section class="page" id="m10-q5".*?<\/section>/s)![0];
  ok((m10q5.match(/data-tree="4T\(N\/2\)\+N\^3"/g) || []).length === 2 && (m10q5.match(/class="rtree" data-levels="N\|N\/2\|N\/4" data-branch="4" data-work="N³\|N³\/8\|N³\/64"/g) || []).length === 2, "m10 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  ok(!/4T\\left\(\\frac\{N\}\{2\}\\right\) \+ N\^3/.test(html.replace(m10q5, "")) && (html.match(/data-tree="4T\(N\/2\)\+N\^3"/g) || []).length === 2, "m10 Q5: 4T(N/2) + N³ appears in no other part");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "4^i*(n/2^i)^3", [`${P}-q5.c`]: "log_2(n)", [`${P}-q5.d`]: "N^3" });
  ok(right(`${P}-q5.b`, "n^3/2^i") && right(`${P}-q5.b`, "n^3*(1/2)^i") && right(`${P}-q5.b`, "n^3*0.5^i") && ["n^3/8^i", "4^i*n^3", "n^3", "2^i*n^3"].every((w) => !right(`${P}-q5.b`, w)), "m10 Q5b: the level work is accepted in either form; per-call work, unhalved input, N³ per level and the flipped ratio are not");
  ok(right(`${P}-q5.c`, "log2 n") && right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_4 n") && !right(`${P}-q5.c`, "log_8 n"), "m10 Q5c: log base 2 (or a bare log) accepted, base 4 and base 8 not");
  ok(right(`${P}-q5.d`, "n^3") && right(`${P}-q5.d`, "N^3") && ["n^3 log n", "n^2", "n^4"].every((w) => !right(`${P}-q5.d`, w)), "m10 Q5d: N³ accepted; the misconceptions are not");

  /* Q6: the max heap 95 88 70 60 80 65 40 30 55 75 50 */
  {
    const H = [95, 88, 70, 60, 80, 65, 40, 30, 55, 75, 50];
    ok(heapOK(H, maxCmp) && arrIn(H) && heapIn(H), "m10 Q6: the given array is a max heap; array and tree drawn");
    const sa: number[][] = [], A = heapInsert(H, 85, maxCmp, sa);
    ok(heapOK(A, maxCmp) && sa.length === 3 && sa.every(arrIn) && heapIn(A) && A.indexOf(85) === 2, "m10 Q6a: 85 lands at index 11 and climbs twice, to index 2; every step drawn");
    ok(sa[0].join(" ") === "95 88 70 60 80 65 40 30 55 75 50 85" && sa[1].join(" ") === "95 88 70 60 80 85 40 30 55 75 50 65", "m10 Q6a: the no-climb and one-swap miscons are the first two arrays");
    const sb: number[][] = [], B = heapDelete(H, maxCmp, sb);
    ok(heapOK(B, maxCmp) && sb.length === 4 && sb.every(arrIn) && heapIn(B) && B.indexOf(50) === 9, "m10 Q6b: 50 sinks three times, to index 9; every step drawn");
    ok(sb[2].join(" ") === "88 80 70 60 50 65 40 30 55 75" && 2 * 4 + 2 >= sb[2].length && 2 * 4 + 1 < sb[2].length, "m10 Q6b: at index 4, 50 has one child left (index 9): stopping there is the lone-child miscon");
    const smaller = (() => { const a = [...H]; a[0] = a.pop()!; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= a.length) break; const c = r < a.length && a[r] < a[l] ? r : l; if (a[c] <= a[i]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; } return a; })();
    ok(smaller.join(" ") === "70 88 50 60 80 65 40 30 55 75" && !heapOK(smaller, maxCmp), "m10 Q6b: swapping with the smaller child gives the smaller-child miscon, which isn't a heap");
    const ic = [...H]; ic[8] = 90; const sc: number[][] = [], C = upMax(ic, 8, sc);
    ok(heapOK(C, maxCmp) && sc.length === 3 && sc.every(arrIn) && heapIn(C) && C.indexOf(90) === 1, "m10 Q6c: 90 at index 8 climbs twice, to index 1; every step drawn");
    ok(sc[0].join(" ") === "95 88 70 60 80 65 40 30 90 75 50" && sc[1].join(" ") === "95 88 70 90 80 65 40 30 60 75 50", "m10 Q6c: the stay-put and one-swap miscons are the first two arrays");
    // d) the integers that, inserted into the original heap, end at index 2
    const endsAt = (v: number) => heapInsert(H, v, maxCmp, []).indexOf(v);
    const fresh = Array.from({ length: 201 }, (_, v) => v).filter((v) => !H.includes(v));
    const good = fresh.filter((v) => endsAt(v) === 2);
    ok(good.length === 21 && good[0] === 71 && good.at(-1) === 94, `m10 Q6d: the new integers 71 to 94, except 75, 80 and 88, end at index 2 (${good.join(" ")})`);
    ok(fresh.every((v) => right(`${P}-q6.d`, String(v)) === good.includes(v)), "m10 Q6d: the grader accepts exactly those integers from 0 to 200");
    ok(fresh.filter((v) => v > 65 && v <= 70).every((v) => endsAt(v) === 5) && fresh.filter((v) => v > 95).every((v) => endsAt(v) === 0), "m10 Q6d: 66 to 69 stop at index 5 and anything above 95 reaches the root (the stops-below and past-root miscons)");
    Object.assign(EXPECT, { [`${P}-q6.a`]: A.join(", "), [`${P}-q6.b`]: B.join(" "), [`${P}-q6.c`]: C.join(", "), [`${P}-q6.d`]: String(good[good.length >> 1]) });
  }

  /* Q7 */
  {
    const T0 = parse("50(25(10(5,15),30),75(60(,65),90(,95)))");
    ok(isAVL(T0) && isBST(T0) && shapeIn(T0) && hgt(T0) === 3, "m10 Q7: the given tree is a valid AVL tree of height 3, drawn");
    const raw = bstIns(T0, 1), log: string[] = [], T1 = avl(T0, 1, log);
    ok(log.join() === "single" && lowest(raw, 1) === 25 && bal(raw) === 1 && bal(raw[1]!) === 2 && bal(raw[1]![1]!) === 1, "m10 Q7a: after 1, 25 is the only unbalanced node and leans left-left: one single rotation, below the root");
    ok(isAVL(T1) && isBST(T1) && shapeIn(T1) && shapeIn(raw) && str(T1[1]) === "10(5(1,),25(15,30))", "m10 Q7a: the trees before and after are drawn; 15 crosses from 10 to 25");
    ok(shapeIn(raw[1]) && shapeIn(T1[1]) && str(rotR(raw[1]!)) === str(T1[1]), "m10 Q7a: the drawn subtree before and after is one right rotation at 25");
    ok(level(raw).join(" ") === "50 25 75 10 30 60 90 5 15 65 95 1", "m10 Q7a: the plain BST insert gives the no-rotation miscon");
    const dbl: Node = [50, rotR([25, rotL(raw[1]![1]!), raw[1]![2]]), raw[2]];
    ok(level(dbl).join(" ") === "50 15 75 10 25 60 90 5 30 65 95 1" && !isAVL(dbl), "m10 Q7a: a double rotation at 25 gives the double-not-single miscon, which isn't balanced");
    const atRoot = rotR(raw);
    ok(level(atRoot).join(" ") === "25 10 50 5 15 30 75 1 60 90 65 95" && !isAVL(atRoot), "m10 Q7a: rotating at the root instead gives the rotate-root miscon, which isn't balanced");
    EXPECT[`${P}-q7.a`] = level(T1).join(", ");
    EXPECT[`${P}-q7.b`] = String(lowest(raw, 1));
    EXPECT[`${P}-q7.c`] = "ll";
    // d) every integer key from 0 to 120 on the original tree
    const calm: number[] = [], zone: Record<number, number | null> = {};
    for (let k = 0; k <= 120; k++) { if (keysOf(T0).includes(k)) continue; const l: string[] = []; avl(T0, k, l); if (!l.length) calm.push(k); else zone[k] = lowest(bstIns(T0, k), k); }
    const span = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    ok(calm.join() === [...span(26, 29), ...span(31, 49), ...span(51, 59), ...span(76, 89)].join(), "m10 Q7d: exactly the new keys 26–49, 51–59 and 76–89 cause no rotation");
    ok(Object.entries(zone).every(([k, at]) => (Number(k) < 25 ? at === 25 : Number(k) < 75 ? at === 60 : at === 90)), "m10 Q7d: keys below 25 unbalance 25, keys from 61 to 74 unbalance 60, keys above 90 unbalance 90");
    ok(Array.from({ length: 121 }, (_, k) => k).every((k) => right(`${P}-q7.d`, String(k)) === calm.includes(k)), "m10 Q7d: the grader accepts exactly those keys from 0 to 120");
    EXPECT[`${P}-q7.d`] = "40";
  }
}

/* ================================================================ mock midterm 11 */
{
  const P = "cse332-mt-mock11";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));

  /* Q1 */
  { // a) log₂(8^N) + √N log₂(N⁴) = 3N + 4√N log₂ N
    const f = (N: number) => N * Math.log2(8) + Math.sqrt(N) * 4 * Math.log2(N), ns = [2 ** 40, 2 ** 50, 2 ** 60, 2 ** 70];
    ok([16, 64, 256].every((N) => Math.abs(f(N) - (Math.log2(8 ** N) + Math.sqrt(N) * Math.log2(N ** 4))) < 1e-6), "m11 Q1a: the log rules give 3N + 4√N log₂ N");
    ok(flat(f, (N) => N, ns, 1.2) && !flat(f, (N: number) => Math.sqrt(N) * Math.log2(N), ns, 1.2) && !flat(f, (N: number) => N * Math.log2(N), ns, 1.2), "m11 Q1a: f(N) is Θ(N), not √N log N or N log N");
  }
  { const f = (N: number) => { let s = 0; for (let t = N; t >= 1; t /= 2) s += t; return s; };
    ok([1, 2, 64, 2 ** 20].every((N) => f(N) === 2 * N - 1), "m11 Q1b: N + N/2 + … + 1 is 2N − 1"); }
  { // c) children in a 1-indexed heap: walk a complete tree level by level
    const kids = new Map<number, number[]>(); let next = 2; for (let i = 1; next <= 40; i++) { kids.set(i, [next, next + 1]); next += 2; }
    ok(kids.get(13)!.join(" ") === "26 27" && Math.floor(13 / 2) === 6 && [2 * 13 + 1, 2 * 13 + 2].join(" ") === "27 28", "m11 Q1c: index 13's children are 26 and 27 when the root is 1; the 0-indexed formula gives 27, 28; its parent is 6");
    EXPECT[`${P}-q1.c`] = kids.get(13)!.join(", ");
    ok(right(`${P}-q1.c`, "27, 26") && right(`${P}-q1.c`, "26 and 27") && !right(`${P}-q1.c`, "27 28"), "m11 Q1c: either order accepted, the 0-indexed pair not");
  }
  { const f = (N: number) => Math.sqrt(N) * (N + Math.log2(N)) + N * Math.log2(N) ** 2, ns = [2 ** 40, 2 ** 50, 2 ** 60, 2 ** 70];
    ok(flat(f, (N: number) => N ** 1.5, ns, 1.2) && !flat(f, (N: number) => N * Math.log2(N) ** 2, ns, 1.2), "m11 Q1d: √N(N + log N) + N log² N is Θ(N^1.5), not N log² N"); }
  { // e) a complete tree in BST order is AVL; a heap-ordered BST with 3+ nodes is not
    const label = (t: Node | null, lo = { v: 1 }): Node | null => { if (!t) return null; const L = label(t[1], lo); const v = lo.v++; return [v, L, label(t[2], lo)]; };
    const complete = (n: number) => { const shape = (j: number): Node | null => (j > n ? null : [0, shape(2 * j), shape(2 * j + 1)]); return shape(1); };
    ok(Array.from({ length: 64 }, (_, n) => label(complete(n + 1))).every((t) => isBST(t) && isAVL(t)), "m11 Q1e: every complete tree of 1 to 64 nodes in BST order is AVL");
    const shapes = (n: number): (Node | null)[] => (n === 0 ? [null] : Array.from({ length: n }, (_, l) => shapes(l).flatMap((L) => shapes(n - 1 - l).map((R): Node => [0, L, R]))).flat());
    const heapOrd = (t: Node | null): boolean => !t || ((!t[1] || t[1][0] > t[0]) && (!t[2] || t[2][0] > t[0]) && heapOrd(t[1]) && heapOrd(t[2]));
    ok([3, 4, 5, 6, 7, 8, 9].every((n) => shapes(n).map((s) => label(s)).filter(isAVL).every((t) => !heapOrd(t))), "m11 Q1e: no AVL tree of 3 to 9 nodes in BST order is heap-ordered");
    ok(shapes(2).map((s) => label(s)).some((t: Node|null) => isAVL(t) && heapOrd(t)), "m11 Q1e: with 2 nodes (root and right child) it works, so the question says 3 or more");
    const drawn = parse("4(2(1,3),6(5,))"), chain = bstIns(bstIns(bstIns(null, 1), 2), 3);
    ok(isBST(drawn) && isAVL(drawn) && shapeIn(drawn) && heapOrd(chain) && isBST(chain) && !isAVL(chain) && shapeIn(chain), "m11 Q1e: the drawn complete BST is AVL; the drawn heap-ordered chain 1 → 2 → 3 is a BST but not AVL");
    Object.assign(EXPECT, { [`${P}-q1.e1`]: "yes", [`${P}-q1.e2`]: "no" });
  }
  { // g) T(N) = T(N/2) + √N: one call per level, √N · (1/√2)^i at level i
    const T = (n: number): number => (n === 1 ? 1 : T(n / 2) + Math.sqrt(n));
    const ns = [2 ** 20, 2 ** 40, 2 ** 80, 2 ** 160];
    ok(ns.every((N) => T(N) <= Math.sqrt(N) / (1 - Math.SQRT1_2) + 1 && T(N) >= Math.sqrt(N)), "m11 Q1g: √N ≤ T(N) ≤ √N/(1 − 1/√2) + 1");
    ok(flat(T, (N: number) => Math.sqrt(N), ns, 1.1) && !flat(T, (N: number) => Math.sqrt(N) * Math.log2(N), ns, 1.1), "m11 Q1g: T(N) is Θ(√N), not √N log N");
  }
  { // h) the smallest c with n0 = 2
    const need = (n: number) => (4 * n * n + 6 * n + 8) / (n * n);
    const c = Math.max(...Array.from({ length: 10000 }, (_, i) => need(i + 2)));
    ok(c === 9 && need(1) === 18 && need(2) === 9, "m11 Q1h: 4n² + 6n + 8 ≤ c n² from n = 2 needs c = 9 (n0 = 1 would need 18)");
    EXPECT[`${P}-q1.h`] = String(c);
  }
  { // i) balances in the drawn BST
    const t = parse("30(20(10,),40(,60(50,70(,80))))")!, n40 = t[2]!;
    ok(isBST(t) && shapeIn(t) && n40[0] === 40 && bal(n40) === -3 && bal(t) === -2, "m11 Q1i: the drawn tree is a BST; 40 has balance −3 and the root −2");
    const balZero = (x: Node) => (x[1] ? hgt(x[1]) : 0) - (x[2] ? hgt(x[2]) : 0);
    ok(balZero(n40) === -2 && balZero(t) === -2, "m11 Q1i: taking an empty subtree as height 0 gives −2 for 40 (the empty-height-zero miscon)");
    EXPECT[`${P}-q1.i1`] = String(bal(n40)); EXPECT[`${P}-q1.i2`] = String(bal(t));
    ok(right(`${P}-q1.i1`, "−3") && right(`${P}-q1.i2`, "−2"), "m11 Q1i: a typed minus sign is accepted");
  }
  { // j) a queue and a stack
    const Q = [1, 2, 3, 4, 5], S = [];
    for (let k = 0; k < 3; k++) S.push(Q.shift());
    for (let k = 0; k < 2; k++) Q.push(S.pop()!);
    ok(Q.join(" ") === "4 5 3 2" && S.join(" ") === "1", "m11 Q1j: Q ends 4 5 3 2 with 1 left on S");
    { const Q2 = [1, 2, 3, 4, 5], S2 = []; for (let k = 0; k < 3; k++) S2.push(Q2.shift()); for (let k = 0; k < 2; k++) Q2.push(S2.shift()!);
      const Q3 = [1, 2, 3, 4, 5], S3 = []; for (let k = 0; k < 3; k++) S3.push(Q3.shift()); for (let k = 0; k < 2; k++) Q3.unshift(S3.pop()!);
      ok(Q2.join(" ") === "4 5 1 2" && Q3.join(" ") === "2 3 4 5", "m11 Q1j: popping the oldest gives 4 5 1 2; enqueueing at the front gives 2 3 4 5"); }
    ok(html.includes("<tr><td>3 × dequeue, push</td><td>4 5</td><td>3 2 1</td></tr><tr><td>pop, enqueue</td><td>4 5 3</td><td>2 1</td></tr><tr><td>pop, enqueue</td><td>4 5 3 2</td><td>1</td></tr>"), "m11 Q1j: the table matches the simulation");
    EXPECT[`${P}-q1.j`] = Q.join(", ");
  }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "N", [`${P}-q1.b`]: "N", [`${P}-q1.d`]: "N^1.5", [`${P}-q1.f`]: "1", [`${P}-q1.g`]: "sqrt(N)" });

  /* Q2: the code with a step counter */
  {
    const pace = (n: number) => { let count = 0, i = 0, step = 1; while (i < n) { i += step; step++; count++; } return count; };
    ok([1, 3, 6, 10].every((n, k) => pace(n) === k + 1) && pace(11) === 5, "m11 Q2a: i is 1, 3, 6, 10 after passes 1 to 4");
    ok([10, 1000, 10 ** 6, 10 ** 10].every((n) => Math.abs(pace(n) - Math.sqrt(2 * n)) <= 1), "m11 Q2a: pace runs about √(2n) passes: Θ(√n)");
    const ns = [2 ** 10, 2 ** 14, 2 ** 18, 2 ** 20];
    const tally = (n: number) => { let c = 0; for (let i = 0; i < n * n; i++) for (let j = 0; j < 10; j++) c++; return c; };
    ok([1, 7, 100, 300].every((n) => tally(n) === 10 * n * n), "m11 Q2b: tally runs 10n² steps");
    let loops = 0;
    const fold = (n: number): number => { if (n <= 1) return 1; let s = 0; for (let i = 0; i < n; i++) { s += i; loops++; } return s + fold(Math.trunc(n / 2)); };
    const fl = (n: number) => { loops = 0; fold(n); return loops + 1; };
    ok(flat(fl, (n) => n, ns, 1.2) && !flat(fl, (n: number) => n * Math.log2(n), ns, 1.2) && ns.every((n) => fl(n) < 2 * n), "m11 Q2c: fold's loops total under 2n: Θ(n), not n log n");
    { // d) insert 1..n into a min heap, then n deleteMins
      const drain = (n: number) => {
        const h: number[] = []; let ins = 0, del = 0;
        for (let v = 1; v <= n; v++) { h.push(v); let i = h.length - 1; while (i > 0 && h[(i - 1) >> 1] > h[i]) { const q = (i - 1) >> 1; [h[i], h[q]] = [h[q], h[i]]; i = q; ins++; } }
        const built = [...h];
        while (h.length) { const last = h.pop()!; if (!h.length) break; h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= h.length) break; const c = r < h.length && h[r] < h[l] ? r : l; if (h[c] >= h[i]) break; [h[i], h[c]] = [h[c], h[i]]; i = c; del++; } }
        return { built, ins, del, left: h.length };
      };
      ok([7, 100, 1000].every((n) => { const r = drain(n); return r.ins === 0 && r.left === 0 && r.built.every((v, i) => v === i + 1); }), "m11 Q2d: increasing inserts never swap and leave the array 1..n; n deleteMins empty it");
      const ns2 = [2 ** 10, 2 ** 13, 2 ** 16];
      ok(flat((n: number) => drain(n).del + n, (n: number) => n * Math.log2(n), ns2, 1.3) && !flat((n: number) => drain(n).del + n, (n) => n, ns2, 1.3), "m11 Q2d: the deleteMins total Θ(n log n), not n");
      ok(Math.round(drain(2 ** 16).del / 2 ** 16) === 13, "m11 Q2d: at n = 65,536 the deleteMins average about 13 swaps each");
      const sd: number[][] = [], d7 = heapDelete([1, 2, 3, 4, 5, 6, 7], minCmp, sd);
      ok(d7.join(" ") === "2 4 3 7 5 6" && sd.length === 3 && heapIn([1, 2, 3, 4, 5, 6, 7]) && heapIn(d7), "m11 Q2d: for n = 7 the first deleteMin sinks 7 twice; both heaps drawn");
    }
    Object.assign(EXPECT, { [`${P}-q2.a`]: "sqrt n", [`${P}-q2.b`]: "n^2", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n log n" });
  }

  /* Q3 */
  { const pairs = Array.from({ length: 500 }, () => [1 + Math.floor(Math.random() * 1e6), 1 + Math.floor(Math.random() * 1e6)]);
    ok(pairs.every(([f, g]) => (f + g) / 2 <= Math.max(f, g) && Math.max(f, g) <= f + g), "m11 Q3a: (f + g)/2 ≤ max(f, g) ≤ f + g, so max is always Θ(f + g)"); }
  ok(G.relate("log n", "n").o && G.relate("log n", "log n").theta && G.relate("n", "n").o && !G.relate("n", "log n").theta, "m11 Q3b: log n is both; n is O(n) but not Θ(log n): sometimes");
  ok(G.relate("n log n", "n").omega && G.relate("n^2", "n log n").omega && G.relate("n^2", "n").omega && G.relate("n log n", "n log n").omega, "m11 Q3c: Ω(g) with g = Θ(n log n) chains to Ω(n): always");
  ok(G.relate("n^2", "n").omega && G.relate("n^2", "n log n").omega && G.relate("n", "n").omega && !G.relate("n", "n log n").omega, "m11 Q3d: n² is both; n is Ω(n) but not Ω(n log n): sometimes");
  ok(!G.relate("n log n", "n").o && !G.relate("n^2", "n").o && [2 ** 10, 2 ** 20, 2 ** 40].every((n) => Math.max(1, n * Math.log2(n)) / n === Math.log2(n)), "m11 Q3e: max(f, g) ≥ g ≥ c n log n, and n log n is not O(n): never");
  ok(!G.relate("log n", "n").omega, "m11 Q3f: O(log n) is never Ω(n)");
  ok(G.relate("n", "n").theta && G.relate("n", "n^2").o && G.relate("n", "n^2").o, "m11 Q3g: Θ then O chains to O: always");
  ok(G.relate("n + n", "n").theta && G.relate("n^2", "n").omega && !G.relate("n^2 + n", "n").theta, "m11 Q3h: f = g gives Θ(g); f = n², g = n does not: sometimes");
  ok(G.relate("n * n", "n^2").theta && !G.relate("n^2", "n").o, "m11 Q3i: n · Θ(n) is Θ(n²), never O(n)");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "sometimes"], ["c", "always"], ["d", "sometimes"], ["e", "never"], ["f", "never"], ["g", "always"], ["h", "sometimes"], ["i", "never"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: weave makes two calls on n/2 and one on n/4; its i loop runs n times (steps of n up to n²) and its j loop ⌈√n⌉ */
  {
    let calls = 0, half = 0, quarter = 0, iLoop = 0, jLoop = 0;
    const weave = (n: number, top = true): number => {
      calls++;
      if (n < 4) return n * n;
      const sub = (m: number): number => { if (top) { if (m === Math.trunc(n / 2)) half++; else quarter++; } return weave(m, false); };
      const left = sub(Math.trunc(n / 2));
      let mid = sub(Math.trunc(n / 4));
      for (let i = 0; i < n * n; i += n) { mid += i; if (top) iLoop++; }
      for (let j = 0; j * j < n; j++) { mid--; if (top) jLoop++; }
      const r = sub(Math.trunc(n / 2));
      return left + mid + r;
    };
    const run = (n: number) => { calls = half = quarter = iLoop = jLoop = 0; weave(n); return { calls, half, quarter, iLoop, jLoop }; };
    for (const n of [4, 17, 100, 1000, 40000]) {
      const r = run(n);
      ok(r.half === 2 && r.quarter === 1 && r.iLoop === n && r.jLoop === Math.ceil(Math.sqrt(n)), `m11 Q4: weave(${n}) calls itself twice on n/2 and once on n/4; its i loop runs n times and its j loop ⌈√n⌉`);
      const C = (m: number): number => (m < 4 ? 1 : 1 + 2 * C(Math.trunc(m / 2)) + C(Math.trunc(m / 4)));
      ok(r.calls === C(n), `m11 Q4: weave(${n}) makes C(n) = 1 + 2C(n/2) + C(n/4) calls`);
    }
    ok([0, 1, 2, 3].every((n) => run(n).calls === 1), "m11 Q4: n < 4 makes no call");
  }

  /* Q5: T(1) = 1, T(N) = 9T(N/3) + N */
  for (let k = 0; k <= 10; k++) {
    const N = 3 ** k, T = (n: number): number => (n === 1 ? 1 : 9 * T(n / 3) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 9 ** i * (N / 3 ** i);
    ok(T(N) === levels && 2 * T(N) === 3 * N * N - N && N * N <= T(N) && T(N) < 1.5 * N * N, `m11 Q5: T(3^${k}) is the level sum, (3N² − N)/2`);
    ok(3 ** k * N === N * N && 9 ** k === N * N, `m11 Q5: at level log₃ N the formula 3^i N gives the N² base cases at N = 3^${k}`);
  }
  ok(flat((N: number) => { const T = (n: number): number => (n === 1 ? 1 : 9 * T(n / 3) + n); return T(N); }, (N: number) => N * N, [3 ** 5, 3 ** 7, 3 ** 9, 3 ** 11], 1.2), "m11 Q5d: T(N) is Θ(N²)");
  ok((html.match(/data-tree="9T\(N\/3\)\+N"/g) || []).length === 2 && (html.match(/class="rtree" data-levels="N\|N\/3" data-branch="9"/g) || []).length === 2, "m11 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "9^i*(n/3^i)", [`${P}-q5.c`]: "log_3(n)", [`${P}-q5.d`]: "N^2" });
  ok(right(`${P}-q5.b`, "3^i*n") && right(`${P}-q5.b`, "n*3^i") && !right(`${P}-q5.b`, "n/3^i"), "m11 Q5b: the level work is accepted in either form, the per-call work is not");
  ok(right(`${P}-q5.c`, "log3 n") && right(`${P}-q5.c`, "log(n)/log(3)") && !right(`${P}-q5.c`, "log n") && !right(`${P}-q5.c`, "log_9 n"), "m11 Q5c: log base 3 accepted, plain log and base 9 not");

  /* Q6: a min heap built from empty */
  {
    const vals = [6, 3, 8, 2, 9, 5];
    let h: number[] = [], swaps = 0; const st: number[][] = [];
    for (const v of vals) { const s: number[][] = []; h = heapInsert(h, v, minCmp, s); swaps += s.length - 1; st.push(...s); }
    ok(heapOK(h, minCmp) && h.join(" ") === "2 3 5 6 9 8" && swaps === 4, "m11 Q6a: six inserts into an empty min heap make 4 swaps and give 2 3 5 6 9 8");
    ok(st.every(arrIn) && heapIn(h) && arrIn(h), "m11 Q6a: every insert step is drawn, and the final tree");
    { // the keep-climbing miscon: 2 stops after its first swap
      let w: number[] = []; for (const v of vals) { if (v === 2) { w = [...w, 2]; const i = w.length - 1, p = (i - 1) >> 1; [w[i], w[p]] = [w[p], w[i]]; } else w = heapInsert(w, v, minCmp, []); }
      ok(w.join(" ") === "3 2 5 6 9 8" && !heapOK(w, minCmp), "m11 Q6a: stopping 2 after one swap gives the keep-climbing miscon");
    }
    const sd: number[][] = [], D = heapDelete(h, minCmp, sd);
    ok(heapOK(D, minCmp) && D.join(" ") === "3 6 5 8 9" && sd.length === 3 && sd.every(arrIn) && heapIn(D), "m11 Q6b: deleteMin swaps twice and gives 3 6 5 8 9; every step drawn");
    ok(sd[0].join(" ") === "8 3 5 6 9" && sd[1].join(" ") === "3 8 5 6 9", "m11 Q6b: the no-percolate-down and keep-sinking miscons are the arrays before each swap");
    { const w = [8, 3, 5, 6, 9]; [w[0], w[2]] = [w[2], w[0]]; ok(w.join(" ") === "5 3 8 6 9" && !heapOK(w, minCmp), "m11 Q6b: swapping with the larger child gives the smaller-child miscon"); }
    ok(swaps + sd.length - 1 <= 8, "m11 Q6: no more than 8 swaps in the whole question");
    { // c) every min heap on 1..7
      const heaps: number[][] = [];
      const grow = (a: number[], left: number[]): void => { if (!left.length) { heaps.push(a); return; } for (const v of left) if (!a.length || a[(a.length - 1) >> 1] < v) grow([...a, v], left.filter((x) => x !== v)); };
      grow([], [1, 2, 3, 4, 5, 6, 7]);
      const leafMax = heaps.every((a) => 2 * a.indexOf(7) + 1 >= a.length);
      const levelsOrdered = heaps.every((a) => Math.min(...a.slice(3, 7)) > Math.max(a[1], a[2]));
      const ex = [1, 2, 10, 3, 4, 11, 12];
      ok(heaps.length === 80 && leafMax && !levelsOrdered && heapOK(ex, minCmp) && Math.min(...ex.slice(3)) < ex[2] && heapIn(ex), "m11 Q6c: over all 80 min heaps of 1..7, 7 is always at a leaf and depth 2 is not always above depth 1; the example is a heap, drawn");
      const subOK = (a: number[], r: number) => { const loc: [number, number][] = []; const walk = (g: number, j: number) => { if (g >= a.length) return; loc.push([j, a[g]]); walk(2 * g + 1, 2 * j + 1); walk(2 * g + 2, 2 * j + 2); }; walk(r, 0); const sub: number[] = []; for (const [j, v] of loc) sub[j] = v; return sub.length === loc.length && heapOK(sub, minCmp); };
      let subs = true; for (let n = 1; n <= 40; n++) { const a = []; for (let k = 0; k < n; k++) a.push(1 + Math.floor(Math.random() * 1000)); let h: number[] = []; for (const v of a) h = heapInsert(h, v, minCmp, []); for (let r = 0; r < n; r++) if (!subOK(h, r)) subs = false; }
      ok(subs && heaps.every((a) => a.every((_, r: number) => subOK(a, r))), "m11 Q6c: every subtree of every heap tried (sizes 1 to 40, and all 80 on 1..7) is complete and ordered");
      Object.assign(EXPECT, { [`${P}-q6.c1`]: "true", [`${P}-q6.c2`]: "false", [`${P}-q6.c3`]: "true" });
    }
    Object.assign(EXPECT, { [`${P}-q6.a`]: h.join(", "), [`${P}-q6.b`]: D.join(" ") });
  }

  /* Q7: 85, 60, 55, 35, 40, 45, 10 into an empty AVL tree */
  {
    const keys = [85, 60, 55, 35, 40, 45, 10];
    let t: Node | null = null; const per: string[][] = [], snaps: { k: number; raw: Node; t: Node }[] = [];
    for (const k of keys) { const l: string[] = []; const raw = bstIns(t, k); t = avl(t, k, l); per.push(l); snaps.push({ k, raw, t }); }
    const all = per.flat(), singles = all.filter((x) => x === "single").length, doubles = all.length - singles;
    ok(singles === 1 && doubles === 2 && per[2].join() === "single" && per[4].join() === "double" && per[5].join() === "double" && per.filter((l) => l.length).length === 3, "m11 Q7: the single rotation comes with 55, the doubles with 40 and 45; no other insert rotates");
    const r4 = snaps[4].raw;
    ok(Math.abs(bal(r4[1]!)) === 2 && Math.abs(bal(r4)) === 2 && r4[1]![0] === 55 && snaps[4].t[0] === 60, "m11 Q7: after 40 both 55 and the root are off by 2; fixing 55, one level below the root, leaves 60 at the root");
    ok(isAVL(t) && isBST(t) && hgt(t) === 3 && size(t) === 7 && shapeIn(t), "m11 Q7: the final tree is a valid AVL tree of height 3 with 7 nodes, drawn");
    ok(snaps.slice(2).every((s) => shapeIn(s.raw) || shapeIn(s.t)) && [2, 4, 5].every((i) => shapeIn(snaps[i].raw) && shapeIn(snaps[i].t)), "m11 Q7: the tree after each insert is drawn, before and after each rotation");
    const half4: Node = [r4[0], [r4[1]![0], rotL(r4[1]![1]!), r4[1]![2]], r4[2]];
    ok(shapeIn(half4) && str([r4[0], rotR(half4[1]!), r4[2]]) === str(snaps[4].t), "m11 Q7: the double at 55 is drawn halfway (left at 35), and a right rotation at 55 finishes it");
    const r5 = snaps[5].raw, half5: Node = [r5[0], rotL(r5[1]!), r5[2]];
    ok(shapeIn(half5) && str(rotR(half5)) === str(snaps[5].t), "m11 Q7: the double at the root is drawn halfway (left at 40), and a right rotation at 60 finishes it");
    { let b = null; for (const k of keys) b = bstIns(b, k); ok(pre(b).join(" ") === "85 60 55 35 10 40 45", "m11 Q7a: the plain BST is the no-rotation miscon"); }
    { const f = bstIns(bstIns(snaps[4].t, 45), 10); ok(pre(f).join(" ") === "60 40 35 10 55 45 85" && !isAVL(f), "m11 Q7a: skipping the rotation at the root for 45 gives the missed-root miscon"); }
    { const s1 = rotR(snaps[5].raw), f = avl(s1, 10, []); ok(pre(f).join(" ") === "40 35 10 60 55 45 85" && !isAVL(s1), "m11 Q7a: a single right rotation at the root for 45 gives the single-not-double miscon"); }
    { // rotating at the root for 40 (not the lowest unbalanced node) reaches the same tree with 3 singles and no double
      const wrong = rotR(r4); ok(isAVL(wrong), "m11 Q7: a single rotation at the root after 40 happens to balance the tree");
      const l: string[] = []; let w = wrong; for (const k of [45, 10]) w = avl(w, k, l);
      ok(str(w) === str(t) && l.join() === "single", "m11 Q7b,c: that path ends at the same tree with 3 single rotations and no double");
    }
    let M = [1, 2]; while (M.length < 5) M.push(M.at(-1)! + M.at(-2)! + 1);
    ok(M[3] === 7 && 2 ** 3 - 1 === 7, "m11 Q7d: 7 nodes fit in height 2 only when perfect, and the smallest AVL tree of height 3 has 7 nodes");
    EXPECT[`${P}-q7.a`] = pre(t).join(", ");
    Object.assign(EXPECT, { [`${P}-q7.b`]: String(singles), [`${P}-q7.c`]: String(doubles), [`${P}-q7.d`]: String(hgt(t)) });
    ok(right(`${P}-q7.a`, "55 40 35 10 45 60 85") && !right(`${P}-q7.a`, "10 35 40 45 55 60 85"), "m11 Q7a: the pre-order is accepted, the in-order is not");
  }
}

/* ================================================================ mock midterm 12 */
{
  const P = "cse332-mt-mock12";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const depth = (i: number) => { let d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; };

  /* Q1 */
  { // a) contains: a linear scan and a binary search, counted
    const scan = (a: number[], x: number) => { let c = 0; for (const v of a) { c++; if (v === x) break; } return c; };
    const bsearch = (a: number[], x: number) => { let lo = 0, hi = a.length - 1, c = 0; while (lo <= hi) { c++; const m = (lo + hi) >> 1; if (a[m] === x) break; if (a[m] < x) lo = m + 1; else hi = m - 1; } return c; };
    const ns = [2 ** 10, 2 ** 14, 2 ** 18];
    ok(ns.every((n) => { const a = Array.from({ length: n }, (_, i) => 2 * i); return scan(a, -1) === n && bsearch(a, 2 * n) <= Math.floor(Math.log2(n)) + 1 && bsearch(a, 2 * n) >= Math.log2(n); }), "m12 Q1a: a missing key costs n comparisons unsorted, about log₂ n with binary search");
    EXPECT[`${P}-q1.a1`] = "N"; EXPECT[`${P}-q1.a2`] = "log N";
  }
  { const f = (N: number) => 100 * N + N * Math.log2(N) ** 2 + Math.sqrt(N), ns = [2 ** 20, 2 ** 30, 2 ** 40, 2 ** 50];
    ok(flat(f, (N: number) => N * Math.log2(N) ** 2, ns, 1.5) && !flat(f, (N) => N, ns, 1.5) && sameCls("100 n + n log^2 n + sqrt(n)", "n log^2 n"), "m12 Q1b: f is Θ(N log² N), so that is its tight Ω");
    EXPECT[`${P}-q1.b`] = "N log^2 N"; }
  { // c) in-order of every BST on 1..6 is sorted; pre-order of some min heap is not
    const inord = (t: Node | null): number[] => (!t ? [] : [...inord(t[1]), t[0], ...inord(t[2])]);
    const perms = <T>(a: T[]): T[][] => (a.length <= 1 ? [a] : a.flatMap((x, i: number) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
    let allSorted = true;
    for (const order of perms([1, 2, 3, 4, 5, 6])) { let t = null; for (const k of order) t = bstIns(t, k); if (inord(t).join() !== "1,2,3,4,5,6") allSorted = false; }
    const heapPre = (a: number[], i = 0): number[] => (i >= a.length ? [] : [a[i], ...heapPre(a, 2 * i + 1), ...heapPre(a, 2 * i + 2)]);
    ok(allSorted && heapOK([1, 3, 2], minCmp) && heapPre([1, 3, 2]).join() === "1,3,2" && heapIn([1, 3, 2]), "m12 Q1c: every BST on 1..6 lists in order; the min heap 1 3 2 pre-orders as 1, 3, 2 (drawn)");
    EXPECT[`${P}-q1.c1`] = "yes"; EXPECT[`${P}-q1.c2`] = "no";
  }
  { // d) 1..6 into an empty AVL tree
    let t = null; const log = [], snaps = [];
    for (let k = 1; k <= 6; k++) { const l: string[] = []; t = avl(t, k, l); log.push(l.join()); snaps.push(t); }
    ok(log.join("|") === "||single||single|single" && str(t) === "4(2(1,3),5(,6))" && hgt(t) === 2 && isAVL(t), "m12 Q1d: single rotations after 3, 5 and 6 give 4(2(1,3),5(,6)), height 2");
    ok([snaps[2], snaps[4], snaps[5]].every(shapeIn), "m12 Q1d: the trees after each rotation are drawn");
    { let b = null; for (let k = 1; k <= 6; k++) b = bstIns(b, k); const miss = bstIns(snaps[4], 6); ok(hgt(b) === 5 && hgt(miss) === 3 && !isAVL(miss), "m12 Q1d: no rotations gives height 5; skipping the root rotation gives 3"); }
    const few = [1, 2]; for (let h = 2; h <= 3; h++) few[h] = 1 + few[h - 1] + few[h - 2];
    ok(few[3] === 7 && 2 ** 2 - 1 === 3, "m12 Q1d: an AVL tree of height 3 needs 7 nodes; height 1 holds at most 3");
    EXPECT[`${P}-q1.d`] = String(hgt(t));
  }
  { const base = Array.from({ length: 127 }, (_, i) => 2 * i + 10);
    let insMax = 0; for (const v of [1, 9, 11, 100, 300]) { const st: number[][] = []; heapInsert(base, v, minCmp, st); insMax = Math.max(insMax, st.length - 1); }
    const perms = (n: number) => Array.from({ length: 200 }, (_, s) => { let x = s * 7919 + 1; const a = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { x = (x * 48271) % 2147483647; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; });
    let delMax = 0; for (const p of [base, ...perms(127).map((a) => { let h: number[] = []; for (const v of a) h = heapInsert(h, v, minCmp, []); return h; })]) { const st: number[][] = []; heapDelete(p, minCmp, st); delMax = Math.max(delMax, st.length - 1); }
    ok(insMax === 7 && depth(127) === 7 && depth(125) === 6 && delMax === 6, "m12 Q1e: into 127 values an insert makes up to 7 swaps; deleteMin up to 6");
    ok(depth(126) === 6 && heapDelete(base, minCmp, []).length === 126, "m12 Q1e: deleteMin leaves 126 values, whose deepest index, 125, is at depth 6");
    EXPECT[`${P}-q1.e1`] = String(insMax); EXPECT[`${P}-q1.e2`] = String(depth(125));
  }
  { const holds = (n: number) => 3 * n * n + 6 * n + 8 <= 4 * n * n;
    const n0 = Array.from({ length: 100 }, (_, i) => i + 1).find((n) => Array.from({ length: 1000 }, (_, k) => n + k).every(holds));
    ok(n0 === 8 && !holds(7) && 3 * 49 + 42 + 8 === 197, "m12 Q1f: with c = 4 the smallest n₀ is 8; n = 7 fails by 1 (197 > 196)");
    EXPECT[`${P}-q1.f`] = String(n0); }
  { // g) a stack sequence; the same sequence on a queue gives the FIFO miscon
    const ops = ["push 1", "push 2", "push 3", "pop", "push 4", "pop", "pop", "push 5", "pop", "pop"];
    const run = (take: (a: number[]) => number | undefined) => { const a: number[] = [], out: (number | undefined)[] = []; for (const op of ops) { if (op === "pop") out.push(take(a)); else a.push(Number(op.split(" ")[1])); } return out; };
    const st = run((a) => a.pop()), qu = run((a) => a.shift());
    ok(st.join(" ") === "3 4 2 5 1" && qu[2] === 3, "m12 Q1g: the pops return 3 4 2 5 1; a queue's third would be 3");
    ok(html.includes("<tr><td>pop</td><td>3</td><td>1 2</td></tr><tr><td>push 4</td><td></td><td>1 2 4</td></tr><tr><td>pop</td><td>4</td><td>1 2</td></tr><tr><td>pop</td><td>2</td><td>1</td></tr><tr><td>push 5</td><td></td><td>1 5</td></tr><tr><td>pop</td><td>5</td><td>1</td></tr><tr><td>pop</td><td>1</td><td>empty</td></tr>"), "m12 Q1g: the table matches the simulation");
    EXPECT[`${P}-q1.g`] = String(st[2]); }
  ok([2 ** 10, 2 ** 20, 2 ** 30].every((N) => Math.abs(Math.log2(N * N) + N - (2 * Math.log2(N) + N)) < 1e-6) && sameCls("2 log n + n + sqrt(n)", "n"), "m12 Q1h: log(N² · 2ᴺ) = 2 log N + N; with √N it is Θ(N)");
  EXPECT[`${P}-q1.h`] = "N";
  { const T = (N: number) => { let t = 1; for (let k = 2; k <= N; k++) t += k * k; return t; };
    ok([1, 2, 10, 100, 5000].every((N) => T(N) === (N * (N + 1) * (2 * N + 1)) / 6) && [10, 100, 5000].every((N) => T(N) >= N ** 3 / 8 && T(N) <= N ** 3), "m12 Q1i: T(N) = T(N − 1) + N² is N(N + 1)(2N + 1)/6, between N³/8 and N³");
    ok(flat(T, (N: number) => N ** 3, [1000, 4000, 16000], 1.1), "m12 Q1i: Θ(N³)"); EXPECT[`${P}-q1.i`] = "N^3"; }
  { const leaves = Array.from({ length: 100 }, (_, i) => i).filter((i) => 2 * i + 1 >= 100), last = Array.from({ length: 100 }, (_, i) => i).filter((i) => depth(i) === depth(99));
    ok(leaves.length === 50 && leaves[0] === 50 && last.length === 37 && leaves.filter((i) => depth(i) < depth(99)).length === 13, "m12 Q1j: 100 elements have 50 leaves, 37 on the last level and 13 above it");
    EXPECT[`${P}-q1.j`] = String(leaves.length); }

  /* Q2: the code with a step counter */
  {
    const tally = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 1; j < n; j *= 2) c++; return c; };
    ok([5, 64, 1000, 4097].every((n) => tally(n) === n * Math.ceil(Math.log2(n))), "m12 Q2a: tally runs n · ⌈log₂ n⌉ steps");
    ok(flat(tally, (n: number) => n * Math.log2(n), [2 ** 8, 2 ** 11, 2 ** 14], 1.2) && !flat(tally, (n: number) => n * n, [2 ** 8, 2 ** 11, 2 ** 14], 1.2), "m12 Q2a: Θ(n log n), not n²");
    const root = (n: number) => { let i = 0, c = 0; while (i * i <= n) { c++; i++; } return c; };
    ok([0, 1, 15, 16, 100, 99999].every((n) => root(n) === Math.floor(Math.sqrt(n)) + 1) && root(100) === 11, "m12 Q2b: root's loop runs ⌊√n⌋ + 1 times (11 at n = 100)");
    let calls = 0;
    const split = (k: number): number => { calls++; if (k <= 1) return 1; return split(k - 1) + split(k - 1); };
    const capped = (n: number) => { calls = 0; let total = 0; for (let i = 0; i < n; i++) total += split(Math.min(i, 20)); return calls; };
    ok([1, 5, 12, 20].every((k) => { calls = 0; split(k); return calls === (k === 0 ? 1 : 2 ** k - 1); }), "m12 Q2c: split(k) makes 2^k − 1 calls");
    { calls = 0; split(0); ok(calls === 1, "m12 Q2c: split(0) makes 1 call"); }
    const c40 = capped(40), c80 = capped(80);
    ok(c80 - c40 === 40 * (2 ** 20 - 1), "m12 Q2c: past i = 20 every split call costs exactly 2^20 − 1 calls, so capped is linear in n");
    const scan = (arr: number[]) => { const n = arr.length; let steps = 1; if (arr[0] % 2 === 0) return steps; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) steps++; return steps; };
    ok([10, 100, 1000].every((n) => { const odd = Array.from({ length: n }, (_, i) => 2 * i + 1), even = Array.from({ length: n }, (_, i) => 2 * i); return scan(even) === 1 && scan(odd) === 1 + n * (n + 1) / 2; }), "m12 Q2d: arr[0] even returns at once; odd runs n(n + 1)/2 inner steps");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log n", [`${P}-q2.b`]: "sqrt n", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n^2" });
  }

  /* Q3 */
  ok(G.relate("n^2 log n", "n^2.5").o, "m12 Q3a: Θ(n² log n) is always O(n^2.5)");
  ok(G.relate("n", "n").o && G.relate("n", "sqrt(n)").omega && G.relate("1", "n").o && !G.relate("1", "sqrt(n)").omega, "m12 Q3b: n is both; 1 is O(n) but not Ω(√n): sometimes");
  ok(G.relate("log n", "log n").theta && [2, 10, 50].every((n) => Math.abs(Math.log2(n ** 3) - 3 * Math.log2(n)) < 1e-9), "m12 Q3c: log(n³) = 3 log n: always");
  ok(!G.relate("n^2", "n").theta && !G.relate("n^3", "n").theta, "m12 Q3d: Ω(n²) is never Θ(n)");
  { const n = 1e6; ok(G.relate("n^100", "2^n").o && 100 * Math.log2(n) < n * Math.log2(1.01) && 100 * Math.log2(1e4) > 1e4 * Math.log2(1.01), "m12 Q3e: n^100 ≤ 1.01ⁿ eventually (it fails at n = 10⁴ and holds at n = 10⁶): always"); }
  ok(!G.relate("log n", "1").o, "m12 Q3f: Ω(log n) is never O(1)");
  ok(G.relate("n log n", "n").omega && !G.relate("log n", "n").omega && G.relate("log n", "n log n").o, "m12 Q3g: n log n is both; log n is O(n log n) but not Ω(n): sometimes");
  ok(G.relate("n", "n^2").o && !G.relate("n^2", "n").o, "m12 Q3h: f = n, h = n² makes it true; f = n², h = n false (both under g = n²): sometimes");
  ok(G.relate("n^3", "n^3").theta && [3, 50, 1000].every((n) => n * n * n === n * (n * n)), "m12 Q3i: Θ(n) · Θ(n²) is Θ(n³): always");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "sometimes"], ["c", "always"], ["d", "never"], ["e", "always"], ["f", "never"], ["g", "sometimes"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));

  /* Q4: weave makes three calls on n/4 (in the r loop) and one on n/2; its own loops run n² and about log₂ n times */
  {
    let calls = 0, sq = 0, lg = 0;
    const kids: number[] = [];
    const weave = (n: number, top?: boolean): number => {
      calls++;
      if (top === false) kids.push(n);
      if (n <= 1) return 1;
      let total = 0;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { total += i + j; sq++; }
      for (let k = n; k > 0; k = Math.trunc(k / 2)) { total--; lg++; }
      const sub = top === true ? false : undefined;
      for (let r = 0; r < 3; r++) total += weave(Math.trunc(n / 4), sub);
      return total + weave(Math.trunc(n / 2), sub);
    };
    const run = (n: number) => { calls = sq = lg = 0; weave(n); return { calls, sq, lg }; };
    for (const n of [2, 16, 100, 1000, 3000]) {
      kids.length = 0;
      const all = (() => { calls = sq = lg = 0; weave(n, true); return { calls, sq, lg }; })();
      const q = run(Math.trunc(n / 4)), h = run(Math.trunc(n / 2));
      ok(kids.join() === [n / 4, n / 4, n / 4, n / 2].map(Math.trunc).join() && all.calls === 1 + 3 * q.calls + h.calls, `m12 Q4: weave(${n}) calls itself three times on n/4 and once on n/2`);
      ok(all.sq - 3 * q.sq - h.sq === n * n && all.lg - 3 * q.lg - h.lg === Math.floor(Math.log2(n)) + 1, `m12 Q4: weave(${n}) itself loops n² and ⌊log₂ n⌋ + 1 times`);
    }
    ok([0, 1].every((n) => run(n).calls === 1 && run(n).sq === 0), "m12 Q4: n ≤ 1 returns with no loop and no call");
  }

  /* Q5: T(1) = 1, T(N) = 2T(N/4) + 1 */
  { const T = (n: number): number => (n === 1 ? 1 : 2 * T(n / 4) + 1);
    for (let k = 0; k <= 15; k++) {
      const N = 4 ** k, r = 2 ** k;
      let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * 1;
      ok(T(N) === levels && T(N) === 2 * r - 1 && r * r === N, `m12 Q5: T(4^${k}) is the level sum, 2√N − 1, with √N base cases`);
    }
    const ns = [4 ** 6, 4 ** 10, 4 ** 14, 4 ** 18];
    ok(flat(T, Math.sqrt, ns, 1.2) && !flat(T, () => 1, ns, 1.2) && !flat(T, Math.log2, ns, 1.2) && !flat(T, (N) => N, ns, 1.2), "m12 Q5d: T(N) is Θ(√N), not 1, log N or N"); }
  ok((html.match(/data-tree="2T\(N\/4\)\+1"/g) || []).length === 2 && (html.match(/data-levels="N\|N\/4\|N\/16" data-branch="2" data-work="1\|1\|1"/g) || []).length === 2, "m12 Q5a: the level table and the drawn tree are shown in the answer and the solution");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i", [`${P}-q5.c`]: "log_4 n", [`${P}-q5.d`]: "sqrt(N)" });
  ok(right(`${P}-q5.b`, "2^i") && right(`${P}-q5.b`, "8^i/4^i") && !right(`${P}-q5.b`, "1") && !right(`${P}-q5.b`, "4^i"), "m12 Q5b: the level work is accepted, the per-call work and the input shrink are not");
  ok(right(`${P}-q5.c`, "log4 n") && right(`${P}-q5.c`, "(log n)/2") && !right(`${P}-q5.c`, "log_2 n") && !right(`${P}-q5.c`, "log n"), "m12 Q5c: log base 4 accepted, log base 2 and a bare log not");
  ok(right(`${P}-q5.d`, "n^0.5") && right(`${P}-q5.d`, "√n") && right(`${P}-q5.d`, "n^(1/2)") && !right(`${P}-q5.d`, "n") && !right(`${P}-q5.d`, "log n"), "m12 Q5d: √N accepted in any form; N and log N not");

  /* Q6 */
  {
    // a) every min heap of 11 distinct values: where the 2nd and 3rd smallest sit
    const N = 11, a = new Array<number>(N), used = new Array(N + 1).fill(false), at2 = new Set<number>(), at3 = new Set<number>();
    let heaps = 0;
    const fill = (i: number) => {
      if (i === N) { heaps++; at2.add(a.indexOf(2)); at3.add(a.indexOf(3)); return; }
      for (let v = 1; v <= N; v++) if (!used[v] && (i === 0 || a[(i - 1) >> 1] < v)) { used[v] = true; a[i] = v; fill(i + 1); used[v] = false; }
    };
    fill(0);
    const s2 = [...at2].sort((x, y) => x - y).join(","), s3 = [...at3].sort((x, y) => x - y).join(",");
    ok(heaps === 19200 && s2 === "1,2" && s3 === "1,2,3,4,5,6", `m12 Q6a: over all ${heaps} min heaps of 11 distinct values, the 2nd smallest is at ${s2}, the 3rd at ${s3}`);
    for (const h of [[1, 3, 2, 4, 5, 6, 7, 8, 9, 10, 11], [1, 4, 2, 5, 6, 7, 3, 8, 9, 10, 11]]) ok(heapOK(h, minCmp) && heapIn(h), `m12 Q6a: the drawn example heap ${h.join(" ")} is a min heap`);
    ok([[1, 3, 2, 4, 5, 6, 7, 8, 9, 10, 11].indexOf(2), [1, 3, 2, 4, 5, 6, 7, 8, 9, 10, 11].indexOf(3), [1, 4, 2, 5, 6, 7, 3, 8, 9, 10, 11].indexOf(3)].join() === "2,1,6", "m12 Q6a: the examples put 2 at index 2, and 3 at index 1 and at index 6");
    EXPECT[`${P}-q6.a1`] = s2.replace(/,/g, ", "); EXPECT[`${P}-q6.a2`] = s3.replace(/,/g, ", ");
    for (const s of ["1", "1,2,3,4,5,6", "0,1,2"]) ok(!right(`${P}-q6.a1`, s), `m12 Q6a i: ${s} is not accepted`);
    for (const s of ["3,4,5,6", "1,2", "1,2,3,4,5,6,7"]) ok(!right(`${P}-q6.a2`, s), `m12 Q6a ii: ${s} is not accepted`);

    const H = [3, 6, 9, 14, 8, 12, 20, 17, 16, 11, 30];
    ok(heapOK(H, minCmp) && arrIn(H) && heapIn(H), "m12 Q6: the given array is a min heap; array and tree drawn");
    const sb: number[][] = [], B = heapInsert(H, 5, minCmp, sb);
    ok(sb.length === 3 && sb.every(arrIn) && heapIn(B) && B.join(" ") === "3 6 5 14 8 9 20 17 16 11 30 12", "m12 Q6b: 5 climbs twice; every step drawn, and the final tree");
    ok(sb[0].join(" ") === "3 6 9 14 8 12 20 17 16 11 30 5" && sb[1].join(" ") === "3 6 9 14 8 5 20 17 16 11 30 12", "m12 Q6b: the insert-percolate and keep-climbing miscons are the arrays before each swap");
    { const w = [...H, 5]; let i = 11; while (i > 0 && w[i] < w[i >> 1]) { const p = i >> 1; [w[i], w[p]] = [w[p], w[i]]; i = p; }
      ok(w.join(" ") === "3 5 6 14 8 9 20 17 16 11 30 12", "m12 Q6b: the ⌊i/2⌋ parent gives the one-indexed-parent miscon"); }
    const sc: number[][] = [], C = heapDelete(H, minCmp, sc);
    ok(sc.length === 4 && C.join(" ") === "6 8 9 14 11 12 20 17 16 30" && [sc[0], sc[1], sc[2], sc[3]].every(arrIn) && heapIn(C), "m12 Q6c: deleteMin sinks 30 three times; every step drawn, and the final tree");
    ok(sc[0].join(" ") === "30 6 9 14 8 12 20 17 16 11" && sc[2].join(" ") === "6 8 9 14 30 12 20 17 16 11", "m12 Q6c: the delete-sink and keep-sinking miscons are the arrays before the first and last swaps");
    { const w = [...H]; w[0] = w.pop()!; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= w.length) break; let c = l; if (r < w.length && w[r] > w[l]) c = r; if (w[c] >= w[i]) break; [w[i], w[c]] = [w[c], w[i]]; i = c; }
      ok(w.join(" ") === "9 6 20 14 8 12 30 17 16 11" && !heapOK(w, minCmp), "m12 Q6c: swapping with the larger child gives the larger-child miscon, which isn't a heap"); }
    ok(sb.length - 1 + sc.length - 1 === 5, "m12 Q6: five swaps in all");
    Object.assign(EXPECT, { [`${P}-q6.b`]: B.join(", "), [`${P}-q6.c`]: C.join(" ") });
  }

  /* Q7 */
  {
    // a) the four drawn trees
    const trees = { A: "50(30(20(10,),40),70(,80))", B: "40(20(10,30),60(,70(65,)))", C: "40(20(10,30),60(45(35,),70))", D: "25(15(10,20(18,)),40(30,50))" };
    const valid = Object.entries(trees).filter(([, s]) => isBST(parse(s)) && isAVL(parse(s))).map(([k]) => k).join(",");
    ok(valid === "A,D" && Object.values(trees).every(shapeIn), "m12 Q7a: A and D are valid AVL trees; all four drawn");
    ok(isBST(parse(trees.B)) && !isAVL(parse(trees.B)) && Math.abs(bal(parse(trees.B)!)) <= 1 && bal(parse(trees.B)![2]!) === -2, "m12 Q7a: B is a BST, its root is balanced, and 60 is off by 2");
    ok(!isBST(parse(trees.C)) && isAVL(parse(trees.C)), "m12 Q7a: C is balanced everywhere but not a BST");
    EXPECT[`${P}-q7.a`] = "A, D";
    for (const s of ["A,C,D", "A,B,D", "D", "A,B,C,D"]) ok(!right(`${P}-q7.a`, s), `m12 Q7a: ${s} is not accepted`);
    ok(right(`${P}-q7.a`, "d a") && right(`${P}-q7.a`, "a, d"), "m12 Q7a: order and case don't matter");

    // b) insert 33
    const T0 = parse("50(30(20,40(35,45)),70(60,80(,90)))");
    ok(isAVL(T0) && isBST(T0) && shapeIn(T0), "m12 Q7: the given tree is a valid AVL tree, drawn");
    const lowest = (t: Node, k: number) => { let low = null as number | null; const walk = (x: Node | null): void => { if (!x) return; if (k < x[0]) walk(x[1]); else if (k > x[0]) walk(x[2]); if (low === null && Math.abs(bal(x)) > 1) low = x[0]; }; walk(t); return low; };
    const raw = bstIns(T0, 33), log: string[] = [], T1 = avl(T0, 33, log);
    ok(log.join() === "double" && lowest(raw, 33) === 30 && bal(raw[1]!) === -2 && bal(raw[1]![2]!) === 1 && Math.abs(bal(raw)) <= 1, "m12 Q7b: after 33, 30 is the lowest (and only) unbalanced node, right-left: one double rotation");
    ok(isAVL(T1) && isBST(T1) && shapeIn(T1) && shapeIn(raw) && str(T1) === "50(35(30(20,33),40(,45)),70(60,80(,90)))", "m12 Q7b: the trees before and after the rotation are drawn; the result is a valid AVL tree");
    const half: Node = [30, raw[1]![1], rotR(raw[1]![2]!)];
    ok(shapeIn(half) && shapeIn(rotL(half)) && str(rotL(half)) === str(T1[1]), "m12 Q7b: the two drawn steps are a right rotation at 40, then a left rotation at 30");
    ok(pre([50, rotL(raw[1]!), raw[2]]).join(" ") === "50 40 30 20 35 33 45 70 60 80 90" && pre([50, half, raw[2]]).join(" ") === "50 30 20 35 33 40 45 70 60 80 90" && pre(raw).join(" ") === "50 30 20 40 35 33 45 70 60 80 90", "m12 Q7b: the single-rotation, half-a-double and no-rotation miscons are what those mistakes give");
    ok(!isAVL([50, rotL(raw[1]!), raw[2]]) && !isAVL([50, half, raw[2]]), "m12 Q7b: neither wrong tree is balanced");
    EXPECT[`${P}-q7.b`] = pre(T1).join(", ");

    // c) parents that change
    const parents = (t: Node|null) => { const m = new Map<number, number | null>(); const walk = (x: Node | null, p: number | null): void => { if (!x) return; m.set(x[0], p); walk(x[1], x[0]); walk(x[2], x[0]); }; walk(t, null); return m; };
    const p0 = parents(T0), p1 = parents(T1);
    const moved = [...p0.keys()].filter((k) => p0.get(k) !== p1.get(k)).sort((x, y) => x - y);
    ok(moved.join() === "30,35,40" && parents(raw).get(33) !== p1.get(33), "m12 Q7c: 30, 35 and 40 get new parents; 33 also moves but is new");
    EXPECT[`${P}-q7.c`] = String(moved.length);
  }
}

/* ================================================================ mock midterm 13 */
{
  const P = "cse332-mt-mock13";
  const lg = Math.log2;

  /* Q1 */
  { const f = (N: number) => 2 ** (lg(N) / 2) + lg(N) ** 3, ns = [2 ** 200, 2 ** 400, 2 ** 800];
    ok([2 ** 10, 2 ** 40].every((N) => Math.abs(2 ** (lg(N) / 2) - Math.sqrt(N)) < 1e-6 * Math.sqrt(N)) && flat(f, Math.sqrt, ns, 1.2) && !flat(f, (N: number) => lg(N) ** 3, ns, 1.2) && lg(2 ** 16) ** 3 > 2 ** 8 && lg(2 ** 64) ** 3 < 2 ** 32, "m13 Q1a: 2^((log N)/2) = √N, which beats log³ N only past N = 2^16 or so: Θ(√N)");
    EXPECT[`${P}-q1.a`] = "sqrt N"; }
  { const L = [1e4, 1e5, 1e6];
    ok([4, 1024, 2 ** 40].every((N) => Math.abs(lg(N) * lg(N) - lg(N) ** 2) < 1e-9 && Math.abs(lg(N ** 0.5) * 2 - lg(N)) < 1e-9) && flat((l: number) => l * l + 100 * l, (l: number) => l * l, L, 1.05) && !flat((l: number) => l * l + 100 * l, (l) => l, L, 2), "m13 Q1b: log(N^log N) + log(N^100) = log² N + 100 log N (in terms of l = log N): Θ(log² N)");
    EXPECT[`${P}-q1.b`] = "log^2 N"; }
  ok([2, 16, 1024, 2 ** 30].every((N) => Math.abs(N * lg(4) * (lg(N) / lg(4)) - N * lg(N)) < 1e-6 * N * lg(N)), "m13 Q1c: log(4ᴺ) · log₄ N = 2N · (log N)/2 = N log N");
  EXPECT[`${P}-q1.c`] = "N log N";
  { const steps = (M: number) => { let lo = 0, hi = M - 1, c = 0; while (lo <= hi) { c++; const m = Math.floor((lo + hi) / 2); lo = m + 1; } return c; };
    ok([8, 32, 128, 1024].every((N) => steps(N ** 3) === Math.floor(lg(N ** 3)) + 1 && steps(N ** 3) <= 3 * lg(N) + 1), "m13 Q1d i: binary search on N³ elements takes ⌊3 log N⌋ + 1 steps");
    ok([4, 10, 20, 40].every((N) => steps(2 ** N) === N + 1), "m13 Q1d ii: binary search on 2ᴺ elements takes N + 1 steps");
    EXPECT[`${P}-q1.d1`] = "log N"; EXPECT[`${P}-q1.d2`] = "N"; }
  { const h = (n: number) => Math.floor(lg(n)), full9 = 2 ** 10 - 1;
    let k = 0; while (h(full9 + k) < 11) k++;
    ok(h(full9) === 9 && h(full9 + 1) === 10 && h(full9 + 1024) === 10 && k === 1025, "m13 Q1e: from 1023 (full at height 9), 1025 inserts reach height 11; 1 reaches 10, 1024 is full at 10");
    EXPECT[`${P}-q1.e`] = String(k); }
  { const maxNodes = (h: number) => 2 ** (h + 1) - 1;
    ok(maxNodes(3) === 15 && 2 ** 3 === 8, "m13 Q1f: height 3 holds at most 15, so 15 keys is a perfect tree with 8 leaves");
    let t = null; for (const k of [8, 4, 12, 2, 6, 10, 14, 1, 3, 5, 7, 9, 11, 13, 15]) t = bstIns(t, k);
    const leaves = (x: Node | null): number => (!x ? 0 : !x[1] && !x[2] ? 1 : leaves(x[1]) + leaves(x[2]));
    ok(hgt(t) === 3 && leaves(t) === 8, "m13 Q1f: the 15-key BST of height 3 has 8 leaves");
    EXPECT[`${P}-q1.f`] = "8"; }
  { const minH = (n: number) => { let h = 0; while (2 ** (h + 1) - 1 < n) h++; return h; };
    let chain = null; for (let k = 1; k <= 2000; k++) chain = bstIns(chain, k);
    ok(minH(2000) === 10 && minH(1023) === 9 && hgt(chain) === 1999, "m13 Q1g: 2000 keys need height 10 at least; sorted inserts give a chain of height 1999");
    EXPECT[`${P}-q1.g1`] = String(minH(2000)); EXPECT[`${P}-q1.g2`] = String(hgt(chain)); }
  { let i = 1000, d = 0; while (i > 1) { i = Math.floor(i / 2); d++; }
    ok(d === 9 && Math.floor(lg(1000)) === 9, "m13 Q1h: index 1000 (1-indexed) climbs 9 parents to the root: depth 9");
    EXPECT[`${P}-q1.h`] = String(d); }
  { const holds = (n: number) => n * n <= 2 ** n;
    const n0 = Array.from({ length: 50 }, (_, i) => i + 1).find((n) => Array.from({ length: 60 }, (_, k) => n + k).every(holds));
    ok(n0 === 4 && holds(1) && holds(2) && !holds(3) && 16 === 2 ** 4, "m13 Q1i: n² ≤ 2ⁿ holds at 1 and 2, fails at 3, and holds from 4 on");
    EXPECT[`${P}-q1.i`] = String(n0); }
  { const build = (lo: number, hi: number): Node | null => (lo > hi ? null : [((lo + hi) >> 1), build(lo, ((lo + hi) >> 1) - 1), build(((lo + hi) >> 1) + 1, hi)]);
    const t = build(1, 1023);
    const cmps = (x: Node | null, k: number) => { let c = 0; while (x) { c++; x = k < x[0] ? x[1] : x[2]; } return c; };
    const missing = Array.from({ length: 1024 }, (_, i) => i + 0.5);
    ok(hgt(t) === 9 && missing.every((k) => cmps(t, k) === 10), "m13 Q1j: in the shortest 1023-key BST every missing key is compared with 10 keys");
    EXPECT[`${P}-q1.j`] = "10"; }

  /* Q2: the code with a step counter */
  {
    let st = 0;
    const grid = (n: number): number => { st++; if (n <= 1) return 1; let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { c++; st++; } return c + grid(Math.trunc(n / 2)) + grid(Math.trunc(n / 2)); };
    const run = (f: (n: number) => number, n: number) => { st = 0; f(n); return st; };
    const ga = [2 ** 8, 2 ** 10, 2 ** 12];
    ok(flat((n: number) => run(grid, n), (n: number) => n * n, ga, 1.05) && !flat((n: number) => run(grid, n), (n: number) => n * n * lg(n), ga, 1.2) && ga.every((n) => run(grid, n) <= 2 * n * n + 2 * n), "m13 Q2a: grid is Θ(n²), at most about 2n² steps, not n² log n");

    const grow = (n: number): number => { st++; if (n <= 0) return 0; let s = 0; for (let i = 0; i < n; i++) { s++; st++; } return s + grow(n - 1) + grow(n - 1); };
    const loops = (n: number) => { let w = 0; const g = (m: number) => { if (m <= 0) return; w += m; g(m - 1); g(m - 1); }; g(n); return w; };
    ok([1, 2, 5, 10, 16].every((n) => loops(n) === 2 ** (n + 1) - n - 2), "m13 Q2b: grow's loops run 2^(n+1) − n − 2 times in all");
    const gb = [12, 15, 18];
    ok(flat((n: number) => run(grow, n), (n: number) => 2 ** n, gb, 1.05) && !flat((n: number) => run(grow, n), (n: number) => n * 2 ** n, gb, 1.2), "m13 Q2b: grow is Θ(2ⁿ), not n · 2ⁿ");

    let sl = 0;
    const spread = (n: number) => { st++; if (n < 4) return 1; let total = 0; for (let i = 0; i * i < n; i++) { total += i; st++; sl++; } for (let k = 0; k < 4; k++) total += spread(Math.trunc(n / 4)); return total; };
    const gc = [4 ** 6, 4 ** 8, 4 ** 10];
    ok(flat((n: number) => run(spread, n), (n) => n, gc, 1.1) && !flat((n: number) => run(spread, n), Math.sqrt, gc, 1.5) && !flat((n: number) => run(spread, n), (n: number) => Math.sqrt(n) * lg(n), gc, 1.5) && !flat((n: number) => run(spread, n), (n: number) => n * lg(n), gc, 1.5), "m13 Q2c: spread is Θ(n), not √n, √n log n or n log n");
    ok([3, 5, 7].every((k) => { sl = 0; spread(4 ** k); let w = 0; for (let i = 0; i < k; i++) w += 4 ** i * 2 ** (k - i); return sl === w && w === 2 ** k * (2 ** k - 1); }), "m13 Q2c: level i loops 4^i · √n/2^i = 2^i √n times; the loops sum to √n(√n − 1)");

    const fold = (n: number): number => { st++; if (n <= 1) return 1; let t = 0; for (let i = 0; i < n; i++) for (let j = 1; j < n; j *= 2) { t++; st++; } return t + fold(Math.trunc(n / 2)) + fold(Math.trunc(n / 2)); };
    const gd = [2 ** 8, 2 ** 12, 2 ** 16];
    ok(flat((n: number) => run(fold, n), (n: number) => n * lg(n) ** 2, gd, 1.25) && !flat((n: number) => run(fold, n), (n: number) => n * lg(n), gd, 1.25), "m13 Q2d: fold is Θ(n log² n), not n log n");
    ok([2 ** 6, 2 ** 10].every((n) => { let w = 0; for (let i = 0; i < lg(n); i++) w += 2 ** i * (n / 2 ** i) * Math.ceil(lg(n / 2 ** i)); st = 0; fold(n); return st - (2 * n - 1) === w; }), "m13 Q2d: the level sum Σ n(log n − i) matches fold's loop count");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^2", [`${P}-q2.b`]: "2^n", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n log^2 n" });
    ok(right(`${P}-q2.c`, "n") && right(`${P}-q2.c`, "O(n)") && ["sqrt(n)", "sqrt(n) log n", "n log n", "n^1.5"].every((w) => !right(`${P}-q2.c`, w)), "m13 Q2c: n is accepted; √n, √n log n, n log n and n^1.5 are not");
    ok(!/spread\(n \/ 4\)/.test(html.replace(html.match(/<section class="page" id="m13-q2".*?<\/section>/s)![0], "")) && !/for \(int k = 0; k &lt; 8; k\+\+\)/.test(html.match(/<section class="page" id="m13-q2".*?<\/section>/s)![0]), "m13 Q2c: the 4-call √n-loop spread appears only in mock 13, and the old 8-call version is gone");
  }

  /* Q3: each identity numerically, then the classes */
  const ns = [2 ** 4, 2 ** 10, 2 ** 20];
  ok(ns.every((n) => Math.abs(2 ** (lg(n) + lg(lg(n))) - n * lg(n)) < 1e-6 * n * lg(n)), "m13 Q3a: 2^(log n + log log n) = n log n: always");
  ok(ns.every((n) => Math.abs(2 ** (2 * lg(n)) - n * n) < 1e-6 * n * n) && !G.relate("n^2", "n").o, "m13 Q3b: 2^(2 log n) = n², never O(n)");
  ok(ns.every((n) => Math.abs(Math.sqrt(n) * lg(n) - lg(n) * Math.sqrt(n)) < 1e-9) && G.relate("sqrt(n) log n", "sqrt(n)").omega && G.relate("1", "sqrt(n) log n").o && !G.relate("1", "sqrt(n)").omega, "m13 Q3c: log(n^√n) = √n log n is both; 1 is O of it but not Ω(√n): sometimes");
  { const L = [2 ** 10, 2 ** 20, 2 ** 40];
    ok(flat((l: number) => l + lg(l), (l) => l, L, 1.05) && !flat((l: number) => l + lg(l), (l: number) => lg(l), L, 1.5) && [16, 1024].every((n) => Math.abs(lg(n * lg(n)) - (lg(n) + lg(lg(n)))) < 1e-9), "m13 Q3d: log(log(nⁿ)) = log n + log log n, Θ(log n) and not Θ(log log n) (in terms of l = log n): never"); }
  ok([2 ** 16, 2 ** 64, 2 ** 256].every((n) => lg(n) ** 2 < n) && lg(16) ** 2 === 16 && Math.abs(lg(2 ** 10) * 10 - 100) < 1e-9, "m13 Q3e: n^(log n) = 2^(log² n), and log² n < n for large n: always");
  ok([3, 30, 300].every((n) => Math.abs(lg(8 ** (n / 3)) - n) < 1e-9), "m13 Q3f: 8^(n/3) = 2ⁿ: always");
  ok([4, 64, 512].every((n) => Math.abs(2 ** (n + lg(n)) / 2 ** n - n) < 1e-6 * n), "m13 Q3g: 2^(n + log n) / 2ⁿ = n, unbounded: never");
  { const lf = (n: number) => { let s = 0; for (let k = 2; k <= n; k++) s += lg(k); return s; };
    ok(flat(lf, (n: number) => n * lg(n), [1e4, 1e5, 1e6], 1.15) && [1e3, 1e5].every((n) => lf(n) <= n * lg(n) && lf(n) >= (n / 2) * lg(n / 2)), "m13 Q3h: log(n!) is between (n/2) log(n/2) and n log n: always"); }
  ok([4, 1024, 2 ** 40].every((n) => Math.abs(3 ** lg(n) - n ** lg(3)) < 1e-9 * n ** lg(3)) && lg(3) > 1.5 && G.relate("n^1.585", "n^1.5").omega && G.relate("1", "n^1.585").o && !G.relate("1", "n^1.5").omega && !G.relate("n", "n^1.5").omega, "m13 Q3i: 3^(log n) = n^(log 3) ≈ n^1.585, which is Ω(n^1.5); 1 is O of it but not Ω(n^1.5): sometimes");
  Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "never"], ["c", "sometimes"], ["d", "never"], ["e", "always"], ["f", "always"], ["g", "never"], ["h", "always"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));
}

/* ================================================================ mock midterm 14 */
{
  const P = "cse332-mt-mock14";
  const depth = (i: number) => { let d = 0; while (i > 0) { i = (i - 1) >> 1; d++; } return d; };
  const isMin = (a: number[]) => a.every((v: number, i: number) => i === 0 || a[(i - 1) >> 1] < v);
  const isMax = (a: number[]) => a.every((v: number, i: number) => i === 0 || a[(i - 1) >> 1] > v);
  const idx = (n: number) => Array.from({ length: n }, (_, i) => i);
  const anc = (i: number) => { const s = []; while (i > 0) { i = (i - 1) >> 1; s.push(i); } return s; };
  const desc = (i: number, n: number) => { const s: number[] = []; const go = (j: number) => { for (const c of [2 * j + 1, 2 * j + 2]) if (c < n) { s.push(c); go(c); } }; go(i); return s; };
  const build = (n: number, fixed: Record<number, number>) => { const a = Array(n).fill(0), used = new Set(Object.values(fixed)); let v = 1; for (const i of idx(n)) { if (i in fixed) { a[i] = fixed[i]; continue; } while (used.has(v)) v++; a[i] = v++; } return a; };
  const NMIN = [1, 2]; for (let h = 2; h <= 8; h++) NMIN[h] = NMIN[h - 1] + NMIN[h - 2] + 1;
  // every AVL shape as (nodes, height) → { leafMin: shallowest leaf depth set, bottom: nodes-at-depth-h set }
  const memo = new Map<string, { leaf: Set<number>; bottom: Set<number>; } | null>();
  const shapes = (n: number, h: number) => {
    const key = `${n},${h}`; if (memo.has(key)) return memo.get(key);
    let r = null;
    if (n === 0 && h === -1) r = { leaf: new Set([Infinity]), bottom: new Set([0]) };
    else if (n === 1 && h === 0) r = { leaf: new Set([0]), bottom: new Set([1]) };
    else if (n >= 2 && h >= 1) {
      const leaf = new Set<number>(), bottom = new Set<number>();
      for (let nl = 0; nl <= n - 1; nl++) for (const [hl, hr] of [[h - 1, h - 1], [h - 1, h - 2], [h - 2, h - 1]]) {
        const L = shapes(nl, hl), R = shapes(n - 1 - nl, hr); if (!L || !R) continue;
        for (const a of L.leaf) for (const b of R.leaf) leaf.add(1 + Math.min(a, b));
        for (const a of hl === h - 1 ? L.bottom : [0]) for (const b of hr === h - 1 ? R.bottom : [0]) bottom.add(a + b);
      }
      if (leaf.size) r = { leaf, bottom };
    }
    memo.set(key, r); return r;
  };

  /* Q1 */
  { const at5 = idx(50).filter((i) => depth(i) === 5), one = idx(50).filter((i) => (2 * i + 1 < 50) !== (2 * i + 2 < 50));
    ok(at5.length === 19 && one.join() === "24", "m14 Q1a: a 50-element heap has 19 nodes at depth 5 and one node (24) with one child");
    EXPECT[`${P}-q1.a1`] = String(at5.length); EXPECT[`${P}-q1.a2`] = String(one.length); }
  { const shallow = build(31, { 0: 1, 2: 2, 5: 3, 1: 4 }), deep = build(31, { 0: 1, 1: 2, 3: 3, 7: 4 });
    ok(isMin(shallow) && depth(1) === 1 && isMin(deep) && depth(7) === 3 && idx(31).every((i) => anc(i).length === depth(i)), "m14 Q1b: heaps with the 4th-smallest at depth 1 and at depth 3 are valid");
    ok(idx(31).filter((i) => depth(i) >= 4).length === 16 && 4 - 1 === 3, "m14 Q1b: depth 4 would need 4 smaller ancestors, and only 3 values are smaller");
    EXPECT[`${P}-q1.b1`] = "1"; EXPECT[`${P}-q1.b2`] = "3"; }
  { const can = idx(12).filter((i) => { const a = idx(12).map((j) => 13 - (j + 1)); const at = a.indexOf(1); [a[i], a[at]] = [a[at], a[i]]; return isMax(a); });
    ok(can.join() === "6,7,8,9,10,11" && idx(12).filter((i) => 2 * i + 1 >= 12).join() === can.join(), "m14 Q1c: in a 12-element max heap the smallest can be at the 6 leaves, indices 6 to 11");
    EXPECT[`${P}-q1.c`] = String(can.length); }
  { const all6 = new Set<number>(); for (let n = NMIN[6]; n <= 127; n++) if (shapes(n, 6)) for (const d of shapes(n, 6)!.leaf) all6.add(d);
    ok(Math.min(...all6) === 3, `m14 Q1d: over every AVL tree of height 6, the shallowest leaf is at depth ${Math.min(...all6)}`);
    EXPECT[`${P}-q1.d`] = String(Math.min(...all6)); }
  { let rots = 0;
    /** An AVL node with its height: key, left, right, height. */
    type ANode = { k: number; l: ANode | null; r: ANode | null; h: number };
    const H = (t: ANode | null) => (t ? t.h : -1), fix = (t: ANode) => { t.h = 1 + Math.max(H(t.l), H(t.r)); return t; };
    const rotR = (t: ANode) => { rots++; const l = t.l!; t.l = l.r; l.r = fix(t); return fix(l); }, rotL = (t: ANode) => { rots++; const r = t.r!; t.r = r.l; r.l = fix(t); return fix(r); };
    const bal = (t: ANode) => { fix(t); const b = H(t.l) - H(t.r);
      if (b > 1) { if (H(t.l!.l) < H(t.l!.r)) t.l = rotL(t.l!); return rotR(t); }
      if (b < -1) { if (H(t.r!.r) < H(t.r!.l)) t.r = rotR(t.r!); return rotL(t); }
      return t; };
    const put = (t: ANode | null, k: number): ANode => { if (!t) return { k, l: null, r: null, h: 0 }; if (k < t.k) t.l = put(t.l, k); else t.r = put(t.r, k); return bal(t); };
    const show = (t: ANode | null): string => (t ? `${t.k}(${show(t.l)},${show(t.r)})` : "-");
    let t = null; for (const k of [4, 2, 6, 1, 3, 5, 7]) t = put(t, k);
    const perfect = rots === 0 && show(t) === "4(2(1(-,-),3(-,-)),6(5(-,-),7(-,-)))";
    for (const k of [10, 9, 8]) t = put(t, k);
    ok(perfect && show(t) === "4(2(1(-,-),3(-,-)),7(6(5(-,-),-),9(8(-,-),10(-,-))))" && rots === 4, `m14 Q1e: inserting 10, 9, 8 into the perfect 1..7 AVL tree gives ${show(t)} after ${rots} single rotations`);
    EXPECT[`${P}-q1.e1`] = String(t!.r!.k); EXPECT[`${P}-q1.e2`] = String(rots); }
  { const n = 20, sink = (a: number[], i: number) => { let s = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < n && a[l] < a[m]) m = l; if (r < n && a[r] < a[m]) m = r; if (m === i) return s; [a[m], a[i]] = [a[i], a[m]]; i = m; s++; } };
    const calls = idx(n).filter((i) => 2 * i + 1 < n), build = (a: number[]) => calls.slice().reverse().reduce((s, i) => s + sink(a, i), 0);
    const height = (i: number) => { let h = 0; while (2 * i + 1 < n) { i = 2 * i + 1; h++; } return h; }, bound = calls.reduce((s, i) => s + height(i), 0);
    let best = 0, seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 100000 && best < bound; t++) { const a = idx(n).map((i) => i + 1); for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } best = Math.max(best, build(a)); }
    const desc = build(idx(n).map((i) => n - i));
    ok(calls.length === 10 && calls[calls.length - 1] === 9 && bound === 18 && best === 18 && desc === 17, `m14 Q1f: buildHeap on 20 calls percolateDown at ${calls.length} indices; heights add to ${bound}, a search reaches ${best}, a descending array makes ${desc}`);
    EXPECT[`${P}-q1.f1`] = String(calls.length); EXPECT[`${P}-q1.f2`] = String(best); }
  { const n = 41, leaves = idx(n).filter((i) => 2 * i + 1 >= n);
    ok(idx(n).filter((i) => depth(i) === 5).length === 10 && depth(n - 1) === 5 && leaves.length === 21 && leaves.filter((i) => depth(i) === 4).length === 11, "m14 Q1g: height 5 with 10 on the last level is 41 nodes and 21 leaves (11 on depth 4)");
    EXPECT[`${P}-q1.g`] = String(leaves.length); }
  { const lo = build(15, { 0: 1, 2: 2, 6: 3 }), hi = build(15, { 6: 13, 13: 14, 14: 15 });
    ok(isMin(lo) && isMin(hi) && anc(6).length === 2 && desc(6, 15).join() === "13,14", "m14 Q1h: index 6 can hold the 3rd and the 13th smallest; it has 2 ancestors and 2 descendants");
    EXPECT[`${P}-q1.h1`] = String(anc(6).length + 1); EXPECT[`${P}-q1.h2`] = String(15 - desc(6, 15).length); }
  { const up = (a: number[]) => { let i = a.length - 1, s = 0; while (i > 0 && a[(i - 1) >> 1] > a[i]) { const p = (i - 1) >> 1; [a[p], a[i]] = [a[i], a[p]]; i = p; s++; } return s; };
    const down = (a: number[]) => { a[0] = a.pop()!; let i = 0, s = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l] < a[m]) m = l; if (r < a.length && a[r] < a[m]) m = r; if (m === i) return s; [a[m], a[i]] = [a[i], a[m]]; i = m; s++; } };
    const h31 = idx(31).map((i) => i + 2); h31.push(1); const ins = up(h31);
    let worst = 0; for (let t = 0; t < 3000; t++) { const vals = idx(32).map((i) => i + 1).sort(() => Math.random() - 0.5); const a = []; for (const v of vals) { a.push(v); up(a); } worst = Math.max(worst, down(a)); }
    ok(ins === 5 && worst <= 4 && depth(30) === 4, `m14 Q1i: a new minimum climbs 5 from index 31; deleteMin on 32 sinks at most to depth 4 (random worst ${worst})`);
    EXPECT[`${P}-q1.i1`] = String(ins); EXPECT[`${P}-q1.i2`] = String(depth(30)); }
  { const s = shapes(20, 5)!; ok(NMIN[5] === 20 && [...s.bottom].join() === "1", "m14 Q1j: every AVL tree of 20 nodes and height 5 has exactly 1 node at depth 5");
    EXPECT[`${P}-q1.j`] = String([...s.bottom][0]); }

  /* Q2: the code with a step counter */
  {
    const triple = (n: number) => { let c = 0; for (let i = 1; i < n; i *= 3) for (let j = 0; j < i * i; j++) c++; return c; };
    const n3 = [3 ** 5, 3 ** 6, 3 ** 7, 3 ** 7 + 1];
    ok(flat(triple, (n: number) => n * n, n3, 9.5) && flat(triple, (n: number) => n * n, [3 ** 5, 3 ** 6, 3 ** 7], 1.01) && !flat(triple, (n: number) => n * n * Math.log2(n), [3 ** 3, 3 ** 7], 1.3), "m14 Q2a: triple is Θ(n²), not n² log n");
    const towers = (n: number) => { let c = 0; for (let i = 2; i < n; i = i * i) for (let j = 1; j < i; j *= 2) c++; return c; };
    // in log space: i = 2^e with e = 1, 2, 4, …; a pass costs e, and the loop runs while e < log₂ n
    const towersL = (L: number) => { let c = 0; for (let e = 1; e < L; e *= 2) c += e; return c; };
    ok([5, 17, 100, 257, 65536, 65537, 1e6].every((n) => towers(n) === towersL(Math.log2(n))), "m14 Q2b: towers counted in log space matches the loop");
    const Ls = [10, 100, 1000, 1e5, 1e8, 1e8 + 1, 2 ** 20 + 1];
    ok(Ls.every((L) => towersL(L) >= L / 2 && towersL(L) < 2 * L) && !flat((L: number) => towersL(L), (L: number) => Math.log2(L), Ls, 4) && !flat((L: number) => towersL(L), (L: number) => L * Math.log2(L), Ls, 4), "m14 Q2b: towers is between ½ log₂ n and 2 log₂ n: Θ(log n), not log log n or log n log log n");
    const blocks = (n: number) => { let c = 0; for (let i = 1; i < n; i *= 2) for (let j = 0; j < Math.floor(n / i); j++) for (let k = 0; k < i; k++) c++; return c; };
    const nb = [1e4, 1e5, 1e6, 3e6, 2 ** 20, 2 ** 20 + 1];
    ok(flat(blocks, (n: number) => n * Math.log2(n), nb, 1.2) && !flat(blocks, (n) => n, nb, 1.5) && nb.every((n) => blocks(n) <= n * Math.ceil(Math.log2(n))), "m14 Q2c: blocks is Θ(n log n), at most n per pass, not n");
    const stacks = (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 0; j < i; j++) for (let k = 1; k < i; k *= 2) c++; return c; };
    const nd = [500, 1000, 2000, 4000];
    ok(flat(stacks, (n: number) => n * n * Math.log2(n), nd, 1.15) && !flat(stacks, (n: number) => n * n, nd, 1.2) && !flat(stacks, (n: number) => n * Math.log2(n), nd, 2) && !flat(stacks, (n: number) => n ** 3, nd, 2), "m14 Q2d: stacks is Θ(n² log n), not n², n log n or n³");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^2", [`${P}-q2.b`]: "log n", [`${P}-q2.c`]: "n log n", [`${P}-q2.d`]: "n^2 log n" });
  }

  /* Q3: each witness checked numerically; the ratio test grows or stays put over n */
  {
    const grows = (r: (n: number) => number, ns = [10, 100, 1000]) => r(ns[2]) > 2 * r(ns[1]) && r(ns[1]) > r(ns[0]);
    const steady = (r: (n: number) => number, ns = [10, 100, 1000, 1e4]) => { const v = ns.map(r); return Math.max(...v) / Math.min(...v) < 4; };
    ok(steady((n: number) => (2 * n) / n) && steady((n: number) => (2 * n + 5) / (n + 5)), "m14 Q3a: f(2n)/f(n) stays near 2 for linear f: always");
    ok(grows((n: number) => 2 ** (2 * n) / 2 ** n, [5, 10, 20]), "m14 Q3b: f(2n)/f(n) = 2ⁿ for f = 2ⁿ: never O");
    ok(G.relate("n^3", "n^3").omega && !G.relate("1", "n^3").omega, "m14 Q3c: n · n² is Ω(n³), 1 · 1 is not: sometimes");
    ok(steady((n: number) => (n * n + n) / (n * n)) && steady((n: number) => (n ** 3 + 1) / n ** 3), "m14 Q3d: (f + g)/f stays bounded when f ≥ n² and g ≤ n: always");
    ok(steady((n: number) => (n * n) / (n * n)) && grows((n: number) => 2 ** (n * n) / 2 ** (2 * n), [3, 5, 6]), "m14 Q3e: f = g = n agrees; f = g = 2ⁿ gives 2^(n²) against 4ⁿ: sometimes");
    ok(steady((n: number) => ((3 * n + 1) ** 2) / (3 * n * n + 1)) && G.relate("n^2", "n^2").theta, "m14 Q3f: f(n)² and f(n²) are both Θ(n²): always");
    ok(!G.relate("n log n", "n").o && !G.relate("n log n", "1").o, "m14 Q3g: max(f, g) ≥ n log n is never O(g ≤ n): never");
    ok(G.relate("1", "1").o && !G.relate("n^2", "n").o, "m14 Q3h: constants make it true, f = g = n makes n² against 2n: sometimes");
    ok(steady((n: number) => Math.sqrt(3 * n * n + 7) / n) && G.relate("n", "n").theta, "m14 Q3i: √(Θ(n²)) is Θ(n): always");
    Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "never"], ["c", "sometimes"], ["d", "always"], ["e", "sometimes"], ["f", "always"], ["g", "never"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));
  }
}

/* ================================================================ Mock 15 (Q1–Q3 only) */
{
  const P = "cse332-mt-mock15";
  const fl = Math.floor;

  /* Q1 */
  { const T = new Map<number, number>(); const t = (N: number): number => { if (N <= 1) return 1; if (T.has(N)) return T.get(N)!; const v = t(fl(N / 2)) + t(fl(N / 4)) + N; T.set(N, v); return v; };
    const ns = [2 ** 12, 2 ** 18, 2 ** 24, 2 ** 30];
    ok(flat(t, (N) => N, ns, 1.1) && !flat(t, (N: number) => N * Math.log2(N), ns, 1.5) && ns.every((N) => t(N) <= 4 * N + 2), "m15 Q1a: T(N/2) + T(N/4) + N stays under 4N + 2 and is Θ(N)");
    EXPECT[`${P}-q1.a`] = "N"; }
  { // b) a queue made of two stacks, counted in stack operations
    const make = () => { const In: number[] = [], Out: number[] = []; let ops = 0; return { enq: (x: number) => { In.push(x); ops++; return 1; }, deq: () => { const before = ops; if (!Out.length) while (In.length) { Out.push(In.pop()!); ops += 2; } ops++; const v = Out.pop(); return { v, cost: ops - before }; } }; };
    const worst = (N: number) => { const q = make(); let enq = 0; for (let i = 0; i < N; i++) enq = Math.max(enq, q.enq(i)); const first = q.deq(); let rest = 0; for (let i = 1; i < N; i++) rest = Math.max(rest, q.deq().cost); return { enq, first: first.cost, firstV: first.v, rest }; };
    ok([10, 1000, 100000].every((N) => { const w = worst(N); return w.enq === 1 && w.first === 2 * N + 1 && w.firstV === 0 && w.rest === 1; }), "m15 Q1b: with all N in In, one dequeue costs 2N + 1 stack operations (FIFO order kept); enqueue is always 1");
    EXPECT[`${P}-q1.b1`] = "N"; EXPECT[`${P}-q1.b2`] = "1"; }
  { const T = new Map<number, number>(); const t = (N: number): number => { if (N <= 1) return 1; if (T.has(N)) return T.get(N)!; const v = 2 * t(fl(N / 2)) + Math.sqrt(N); T.set(N, v); return v; };
    const ns = [2 ** 12, 2 ** 18, 2 ** 24, 2 ** 30];
    ok(flat(t, (N) => N, ns, 1.1) && !flat(t, (N: number) => Math.sqrt(N) * Math.log2(N), ns, 1.5) && !flat(t, (N: number) => N * Math.log2(N), ns, 1.5), "m15 Q1c: 2T(N/2) + √N is Θ(N), not √N log N or N log N");
    EXPECT[`${P}-q1.c`] = "N"; }
  { let calls = 0; const count = (n: number) => { calls++; if (n <= 1) return; count(fl(n / 2)); count(fl(n / 2)); count(fl(n / 2)); };
    count(20); const base = 81;
    ok(calls === 121 && calls - base === 40, "m15 Q1d: count(20) makes 121 calls, 81 of them base cases");
    EXPECT[`${P}-q1.d`] = String(calls); }
  { // e) k below the top: one index in an array, k hops in a list
    const N = 1000, arr = Array.from({ length: N }, (_, i) => i);
    let head = null; for (const v of arr) head = { v, next: head };
    const listAt = (k: number) => { let x = head, hops = 0; while (hops < k) { x = x!.next; hops++; } return { v: x!.v, hops }; };
    ok(Array.from({ length: N }, (_, k) => k).every((k) => arr[N - 1 - k] === listAt(k).v) && listAt(N - 1).hops === N - 1, "m15 Q1e: index N − 1 − k holds the element k below the top; the list needs k hops, N − 1 at worst");
    EXPECT[`${P}-q1.e1`] = "1"; EXPECT[`${P}-q1.e2`] = "N"; }
  { const t = (N: number): number => (N <= 2 ? 1 : 1 + t(Math.round(Math.sqrt(N))));
    ok([1, 2, 3, 4, 5].every((k) => t(2 ** (2 ** k)) === k + 1) && t(2 ** 16) === 5, "m15 Q1f: T(2^(2^k)) = k + 1 = log log N + 1 (five calls at N = 2^16)");
    ok(sameCls("log log n", "log log n") && !sameCls("log log n", "log n"), "m15 Q1f: log log N is its own class");
    EXPECT[`${P}-q1.f`] = "log log N"; }
  { // g) circular singly linked list with only `last`
    /** A node of a circular list: each node's next is set as soon as all are made. */
    type CNode = { v: number; next: CNode };
    const build = (N: number) => { const nodes = Array.from({ length: N }, (_, i) => ({ v: i }) as CNode); nodes.forEach((x, i) => { x.next = nodes[(i + 1) % N]; }); return nodes[N - 1]; };
    const deq = (last: CNode) => { const first = last.next; last.next = first.next; return { v: first.v, hops: 0 }; };
    const pop = (last: CNode) => { let x = last.next, hops = 0; while (x.next !== last) { x = x.next; hops++; } x.next = last.next; return { v: last.v, newLast: x, hops }; };
    const N = 500, L1 = build(N), d = deq(L1), L2 = build(N), p = pop(L2);
    ok(d.v === 0 && L1.next.v === 1 && p.v === N - 1 && p.newLast.v === N - 2 && p.hops === N - 2, "m15 Q1g: dequeue unlinks last.next in no hops; pop walks N − 2 hops to the node before last");
    EXPECT[`${P}-q1.g1`] = "1"; EXPECT[`${P}-q1.g2`] = "N"; }
  { const T = new Map<number, number>(); const t = (N: number): number => { if (N <= 1) return 1; if (T.has(N)) return T.get(N)!; const v = 3 * t(fl(N / 2)) + N ** 2; T.set(N, v); return v; };
    const ns = [2 ** 10, 2 ** 16, 2 ** 22, 2 ** 28];
    ok(flat(t, (N: number) => N ** 2, ns, 1.1) && !flat(t, (N: number) => N ** 2 * Math.log2(N), ns, 1.5) && ns.every((N) => t(N) <= 4 * N ** 2), "m15 Q1h: 3T(N/2) + N² stays under 4N² and is Θ(N²), not N² log N");
    EXPECT[`${P}-q1.h`] = "N^2"; }
  { const T = new Map<number, number>(); const t = (N: number): number => { if (N <= 1) return 1; if (T.has(N)) return T.get(N)!; const v = 16 * t(fl(N / 4)) + N; T.set(N, v); return v; };
    const ns = [4 ** 5, 4 ** 8, 4 ** 11, 4 ** 14];
    ok(flat(t, (N: number) => N ** 2, ns, 1.1) && !flat(t, (N: number) => N * Math.log2(N), ns, 1.5) && !flat(t, (N: number) => N ** 4, ns, 1.5), "m15 Q1i: 16T(N/4) + N is Θ(N²), not N log N or N⁴");
    EXPECT[`${P}-q1.i`] = "N^2"; }
  { let calls = 0; const fib = (n: number): number => { calls++; return n <= 1 ? 1 : fib(n - 1) + fib(n - 2); };
    const v = fib(6); const c6 = calls; calls = 0; fib(5);
    ok(c6 === 25 && v === 13 && calls === 15, "m15 Q1j: fib(6) makes 25 calls and returns 13; fib(5) makes 15");
    EXPECT[`${P}-q1.j`] = String(c6); }

  /* Q2: the code with a step counter */
  { const mk = () => { const a: number[] = []; let steps = 0; return {
      insert(x: number) { a.push(x); steps++; let i = a.length - 1; while (i > 0 && a[i] < a[(i - 1) >> 1]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; steps++; } },
      removeMin() { const m = a[0], last = a.pop()!; steps++; if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; if (l >= a.length) break; const c = r < a.length && a[r] < a[l] ? r : l; if (a[c] >= a[i]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; steps++; } } return m; },
      size: () => a.length, steps: () => steps }; };
    const combine = (arr: number[]) => { const h = mk(); for (const x of arr) h.insert(x); let cost = 0, passes = 0; while (h.size() > 1) { const x = h.removeMin(), y = h.removeMin(); cost += x + y; h.insert(x + y); passes++; } return { steps: h.steps(), passes, cost }; };
    let sd = 11; const rand = (n: number) => Array.from({ length: n }, () => (sd = (sd * 48271) % 2147483647) % 1000000);
    const down = (n: number) => Array.from({ length: n }, (_, i) => n - i);
    const ns = [2 ** 10, 2 ** 13, 2 ** 16, 2 ** 19];
    ok(combine(down(100)).passes === 99 && combine([1, 2, 3, 4]).cost === 19, "m15 Q2a: the while loop runs n − 1 passes (and [1, 2, 3, 4] costs 3 + 6 + 10 = 19)");
    ok(flat((n) => combine(rand(n)).steps, (n: number) => n * Math.log2(n), ns, 1.3) && !flat((n) => combine(rand(n)).steps, (n) => n, ns, 1.5) && flat((n: number) => combine(down(n)).steps, (n: number) => n * Math.log2(n), ns, 1.3), "m15 Q2a: combine's heap steps grow as n log n on random and decreasing arrays, not n");

    const stackUp = (arr: number[]) => { const s = []; let steps = 0; for (const x of arr) { steps++; while (s.length && s[s.length - 1] < x) { s.pop(); steps++; } s.push(x); } return steps; };
    const inc = (n: number) => Array.from({ length: n }, (_, i) => i), dec = (n: number) => inc(n).reverse(), zig = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 ? n + i : n - i));
    let seed = 7; const rnd = (n: number) => Array.from({ length: n }, () => (seed = (seed * 48271) % 2147483647) % 1000);
    ok([10, 1000, 100000].every((n) => [inc(n), dec(n), zig(n), rnd(n)].every((a) => stackUp(a) <= 2 * n)) && stackUp(inc(1000)) === 2 * 1000 - 1, "m15 Q2b: on increasing, decreasing, zigzag and random arrays stackUp never passes 2n steps");
    ok(flat((n: number) => stackUp(inc(n)), (n) => n, [1e3, 1e4, 1e5], 1.1), "m15 Q2b: Θ(n) on its worst input");

    const rotate = (arr: number[]) => { const q: number[] = []; let head = 0, steps = 0; const size = () => q.length - head;
      for (const x of arr) { steps++; if (x < 0) { while (size() > 1) { head++; steps++; } } else { const k = size(); for (let j = 0; j < k; j++) { q.push(q[head++]); steps++; } q.push(x); } } return steps; };
    const pos = (n: number) => Array.from({ length: n }, (_, i) => i + 1), mixed = (n: number) => Array.from({ length: n }, (_, i) => (i % 10 === 9 ? -1 : 1));
    ok([10, 500, 3000].every((n) => rotate(pos(n)) === n + n * (n - 1) / 2), "m15 Q2c: with no negatives, rotate does n + n(n − 1)/2 steps");
    ok(flat((n: number) => rotate(pos(n)), (n: number) => n * n, [500, 1000, 3000], 1.1) && rotate(mixed(3000)) < rotate(pos(3000)) / 50, "m15 Q2c: Θ(n²) worst case; negatives only make it cheaper");

    const rounds = (n: number) => { let size = 0, steps = 0; for (let i = 1; i <= n; i *= 2) { size += i; steps += i; steps += size; } return steps; };
    ok([1, 2, 7, 100, 1000, 4096, 100000].every((n) => rounds(n) < 6 * n) && [4, 10, 16].every((k) => rounds(2 ** k) >= 3 * 2 ** k), "m15 Q2d: rounds(n) takes under 6n steps, at least 3n at powers of 2");
    ok(flat(rounds, (n) => n, [2 ** 10, 2 ** 16, 2 ** 22], 1.1) && !flat(rounds, (n: number) => n * Math.log2(n), [2 ** 10, 2 ** 16, 2 ** 22], 1.5) && !flat(rounds, (n: number) => Math.log2(n), [2 ** 10, 2 ** 16, 2 ** 22], 1.5), "m15 Q2d: Θ(n), not n log n or log n");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n log n", [`${P}-q2.b`]: "n", [`${P}-q2.c`]: "n^2", [`${P}-q2.d`]: "n" });
  }

  /* Q3: witnesses for every sometimes, the bound for every always and never */
  { const L = Math.log2, ns = [2 ** 10, 2 ** 20, 2 ** 40];
    ok(ns.every((n) => L(7) + 100 * L(n) <= 101 * L(n)) && [2, 10, 50].every((n) => Math.abs(L(7 * n ** 100) - (L(7) + 100 * L(n))) < 1e-6), "m15 Q3a: log(7n^100) = log 7 + 100 log n ≤ 101 log n: always");
    ok(G.relate("n^2", "n").o === false && G.relate("n", "n").o && ns.every((n) => L(n * n) === 2 * L(n)), "m15 Q3b: f = n², g = n meets the log bound but n² is not O(n); f = g = n works: sometimes");
    ok([10, 1e3, 1e6].every((n) => [n, 2 * n, n * n].every((f) => [1, Math.sqrt(n), n].every((g) => f + g >= f && f + g >= n))), "m15 Q3c: g ≥ 1, so f + g ≥ f ≥ n on samples: always");
    ok(!G.relate("4^n", "2^n").o && G.relate("2^n", "2^n").theta, "m15 Q3d: f = 2n, g = n gives 4ⁿ, not Θ(2ⁿ); f = g works: sometimes");
    ok([0.01, 1, 5].every((c) => { const e = (n: number) => c * n * n - n; return e(1e4) > e(1e3) && e(1e4) > 50; }) && !G.relate("2^(n^2)", "2^n").o, "m15 Q3e: c n² − n grows without bound for every c > 0: never");
    { const ceil2 = (n: number) => Math.ceil(n / 2); ok([1, 2, 3, 10, 101].every((n) => n * n <= 4 * ceil2(n) ** 2) && [20, 40, 60].every((n) => 2 ** n / 2 ** ceil2(n) === 2 ** Math.floor(n / 2)), "m15 Q3f: n² ≤ 4⌈n/2⌉² holds; 2ⁿ / 2^⌈n/2⌉ = 2^⌊n/2⌋ is unbounded: sometimes"); }
    ok([10, 1e3, 1e6].every((n) => [n, 3 * n, n * n].every((f) => [n, n * L(n)].every((g) => f * g >= n * n))) && G.relate("n^2", "n^2").theta, "m15 Q3g: Ω(n) times Ω(n) is at least n² on samples: always");
    { let lr = 0; const logRatio = []; for (let n = 1; n <= 64; n++) { lr += L(n) - 1; logRatio.push(lr); } ok(logRatio.every((v, i) => i < 3 || v >= L(0.75) + (i + 1 - 3) - 1e-9) && logRatio[63] > 100, "m15 Q3h: log₂(n!/2ⁿ) ≥ log(3/4) + (n − 3) for n ≥ 4, unbounded: never"); }
    ok(G.relate("n", "n").theta && G.relate("n", "n log n").o && G.relate("n log n", "n log n").o && !G.relate("n log n", "n").o, "m15 Q3i: n is Θ(n); n log n is Ω(n) and O(n log n) but not O(n): sometimes");
    Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "sometimes"], ["c", "always"], ["d", "sometimes"], ["e", "never"], ["f", "sometimes"], ["g", "always"], ["h", "never"], ["i", "sometimes"]].map(([k, v]) => [`${P}-q3.${k}`, v])));
  }
}

/* ================================================================ mock midterm 16 */
{
  const P = "cse332-mt-mock16";
  const pre = (t: Node | null): number[] => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
  const ino = (t: Node | null): number[] => (!t ? [] : [...ino(t[1]), t[0], ...ino(t[2])]);
  const post = (t: Node | null): number[] => (!t ? [] : [...post(t[1]), ...post(t[2]), t[0]]);
  const isBST = (t: Node | null, lo = -Infinity, hi = Infinity): boolean => !t || (t[0] > lo && t[0] < hi && isBST(t[1], lo, t[0]) && isBST(t[2], t[0], hi));
  const isAVL = (t: Node | null): boolean => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
  const build = (keys: number[]) => keys.reduce<Node | null>(bstIns, null);
  const succ = (t: Node | null, k: number) => ino(t)[ino(t).indexOf(k) + 1];
  const find = (t: Node | null, k: number): Node | null => (!t ? null : k === t[0] ? t : find(k < t[0] ? t[1] : t[2], k));
  const isPre = (seq: number[]) => pre(build(seq)).join() === seq.join();
  const allBSTs = (lo: number, hi: number): (Node | null)[] => { if (lo > hi) return [null]; const out: Node[] = []; for (let r = lo; r <= hi; r++) for (const l of allBSTs(lo, r - 1)) for (const rt of allBSTs(r + 1, hi)) out.push([r, l, rt]); return out; };

  /* Q1 */
  { // a) successors in the tree rebuilt from the pre-order
    const t = build([50, 30, 20, 40, 45, 70, 60, 80]);
    ok(str(t) === "50(30(20,40(,45)),70(60,80))" && shapeIn(t), "m16 Q1a: the pre-order rebuilds 50(30(20,40(,45)),70(60,80)), drawn");
    ok(succ(t, 45) === 50 && succ(t, 50) === 60 && succ(t, 30) === 40 && find(t, 40)![2]![0] === 45, "m16 Q1a: successor of 45 is 50, of 50 is 60; 30's successor 40 has a right child (used in d)");
    Object.assign(EXPECT, { [`${P}-q1.a1`]: String(succ(t, 45)), [`${P}-q1.a2`]: String(succ(t, 50)) });
  }
  { // b) which sequences are pre-orders
    const seqs: Record<string, number[]> = { A: [40, 20, 10, 30, 60, 50, 70], B: [40, 20, 30, 10, 60, 50], C: [10, 20, 30, 40, 50] };
    const good = Object.keys(seqs).filter((k) => isPre(seqs[k])).join(",");
    ok(good === "A,C", `m16 Q1b: the pre-orders are ${good}`);
    EXPECT[`${P}-q1.b`] = good;
    for (const s of ["A,B,C", "A", "C", "B"]) ok(!right(`${P}-q1.b`, s), `m16 Q1b: ${s} is not accepted`);
    ok(right(`${P}-q1.b`, "c, a"), "m16 Q1b: order doesn't matter");
  }
  { // c) which BSTs are AVL trees
    const trees: Record<string, string> = { A: "50(30(20,40),70(,80))", B: "50(30(20,),70(60,80(,90)))", C: "50(30(,40(35,)),70(60,80))" };
    ok(Object.values(trees).every((s) => isBST(parse(s)) && shapeIn(s)), "m16 Q1c: all three trees are BSTs, drawn");
    const good = Object.keys(trees).filter((k) => isAVL(parse(trees[k]))).join(",");
    ok(good === "A,B" && Math.abs(bal(parse(trees.C)!)) <= 1 && bal(parse(trees.C)![1]!) === -2, "m16 Q1c: A and B are AVL; C's root is fine but 30 is off by 2");
    EXPECT[`${P}-q1.c`] = good;
    for (const s of ["A,B,C", "A", "B"]) ok(!right(`${P}-q1.c`, s), `m16 Q1c: ${s} is not accepted`);
  }
  { // d) the successor of a two-child node never has a left child, and can have a right one
    let leftSeen = false, rightSeen = false;
    for (const t of allBSTs(1, 7)) {
      const walk = (n: Node | null): void => { if (!n) return; if (n[1] && n[2]) { const s = find(t, succ(t, n[0]))!; if (s[1]) leftSeen = true; if (s[2]) rightSeen = true; } walk(n[1]); walk(n[2]); };
      walk(t);
    }
    ok(!leftSeen && rightSeen, "m16 Q1d: over every BST on 1..7, a two-child node's successor never has a left child and sometimes has a right child");
    Object.assign(EXPECT, { [`${P}-q1.d1`]: "no", [`${P}-q1.d2`]: "yes" });
  }
  { // e) the tallest AVL tree whose root's left subtree has height 2
    const leftTwo = (n: number) => allBSTs(1, n).filter((t) => t![1] && hgt(t![1]) === 2 && isAVL(t)).map(hgt);
    const seen = [11, 12].map((n) => Math.max(...leftTwo(n)));
    const byRule = Math.max(...[0, 1, 2, 3, 4, 5].filter((r) => Math.abs(r - 2) <= 1).map((r) => 1 + Math.max(2, r)));
    const drawn = parse("5(3(2(1,),4),9(7(6,),11(10,12(,13))))")!;
    ok(seen.join() === "3,4" && byRule === 4, "m16 Q1e: over every AVL tree on 11 and 12 keys with a left subtree of height 2, the tallest has height 3 and then 4; balance allows a right subtree of height at most 3");
    ok(isAVL(drawn) && isBST(drawn) && hgt(drawn[1]) === 2 && hgt(drawn[2]) === 3 && hgt(drawn) === 4 && shapeIn(drawn), "m16 Q1e: the drawn tree is an AVL tree of height 4 with a left subtree of height 2");
    EXPECT[`${P}-q1.e`] = String(byRule);
  }
  { // f) post-order decreasing forces a right chain
    const fits = allBSTs(1, 7).filter((t: Node|null) => post(t).join() === [7, 6, 5, 4, 3, 2, 1].join());
    ok(fits.length === 1 && hgt(fits[0]) === 6, "m16 Q1f: over every BST on 1..7, only the right chain has a decreasing post-order");
    const chain = build([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    ok(post(chain).join() === [10, 9, 8, 7, 6, 5, 4, 3, 2, 1].join() && hgt(chain) === 9, "m16 Q1f: the 10-key right chain post-orders decreasing, height 9");
    EXPECT[`${P}-q1.f`] = String(hgt(chain));
  }
  { // g) a rotation gives back the subtree's pre-insert height
    const rotR = (t: Node): Node => [t[1]![0], t[1]![1], [t[0], t[1]![2], t[2]]];
    const changes = new Set<number>();
    const ins = (t: Node | null, k: number): Node => {
      if (!t) return [k, null, null];
      const before = hgt(t);
      const n: Node = k < t[0] ? [t[0], ins(t[1], k), t[2]] : [t[0], t[1], ins(t[2], k)];
      const b = bal(n);
      let r = n;
      if (b > 1) r = bal(n[1]!) >= 0 ? rotR(n) : rotR([n[0], rotL(n[1]!), n[2]]);
      else if (b < -1) r = bal(n[2]!) <= 0 ? rotL(n) : rotL([n[0], n[1], rotR(n[2]!)]);
      if (r !== n) changes.add(hgt(r) - before);
      return r;
    };
    let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
    for (let trial = 0; trial < 200; trial++) { let t = null; const used = new Set(); for (let i = 0; i < 40; i++) { const k = Math.floor(rnd() * 1000); if (used.has(k)) continue; used.add(k); t = ins(t, k); } ok(trial || isAVL(t), "m16 Q1g: the test AVL insert keeps the tree balanced"); }
    ok(changes.size === 1 && changes.has(0), "m16 Q1g: over 200 random AVL builds, every rotated subtree ends at its pre-insert height");
    EXPECT[`${P}-q1.g`] = "0";
  }
  { // h–j) mixed expressions
    const lf = (N: number) => { let s = 0; for (let k = 2; k <= N; k++) s += Math.log2(k); return s; };
    const fh = (N: number) => 4 ** Math.log2(N) / Math.log2(N) + N * lf(N);
    const nsH = [2 ** 8, 2 ** 12, 2 ** 16];
    ok(flat(fh, (N: number) => N * N * Math.log2(N), nsH, 1.3) && !flat(fh, (N: number) => N * N, nsH, 1.3) && Math.abs(4 ** Math.log2(1024) - 1024 ** 2) < 1e-3, "m16 Q1h: 4^(log N) = N², and f is Θ(N² log N), not N²");
    const fi = (N: number) => Math.sqrt(N) * Math.log2(N) + Math.sqrt(N) * Math.log2(N) ** 2 + Math.log2(N) ** 5;
    const nsI = [2 ** 200, 2 ** 400, 2 ** 800];
    ok(flat(fi, (N: number) => Math.sqrt(N) * Math.log2(N) ** 2, nsI, 1.1) && sameCls("sqrt(n) log n + sqrt(n) log^2 n + log^5 n", "sqrt(n) log^2 n"), "m16 Q1i: f is Θ(√N log² N)");
    const fj = (N: number) => Math.sqrt(N) ** 3 + N * Math.log2(N) ** 3 + 2 ** (Math.log2(N) / 2);
    ok(flat(fj, (N: number) => N ** 1.5, [2 ** 150, 2 ** 300, 2 ** 600], 1.1) && Math.abs(2 ** (Math.log2(4096) / 2) - 64) < 1e-9 && sameCls("n^1.5 + n log^3 n + sqrt(n)", "n^1.5"), "m16 Q1j: 2^(log₄ N) = √N, and f is Θ(N^1.5)");
    Object.assign(EXPECT, { [`${P}-q1.h`]: "N^2 log N", [`${P}-q1.i`]: "sqrt(N) log^2 N", [`${P}-q1.j`]: "N^1.5" });
  }

  /* Q2 */
  {
    const bits = (m: number) => { let c = 0; while (m > 1) { m = Math.trunc(m / 2); c++; } return c; };
    const memoA = new Map<number, { steps: number; helper: number; inner: number; }>();
    const mixA = (n: number) => memoA.get(n) || memoA.set(n, mixA0(n)).get(n);
    const mixA0 = (n: number) => { let steps = 0, helper = 0, inner = 0; for (let i = 1; i <= n; i++) { const b = bits(i * i); helper += b; steps += b + 1; for (let j = 1; j * j <= i; j++) { inner++; steps++; } } return { steps, helper, inner }; };
    const nsA = [2 ** 12, 2 ** 16, 2 ** 20];
    ok(flat((n: number) => mixA(n)!.steps, (n: number) => n ** 1.5, nsA, 2) && !flat((n: number) => mixA(n)!.steps, (n: number) => n * Math.log2(n), nsA, 2), "m16 Q2a: mixA is Θ(n^1.5), not n log n");
    ok(mixA(2 ** 20)!.inner > 10 * mixA(2 ** 20)!.helper, "m16 Q2a: the j loop is over 10 times bits' work at n = 2^20, so it dominates");
    let loops = 0;
    const mixB = (n: number): number => { if (n <= 1) { loops++; return 1; } for (let i = 0; i * i < n; i++) loops++; return mixB(Math.trunc(n / 8)) + mixB(Math.trunc(n / 8)); };
    const runB = (n: number) => { loops = 0; mixB(n); return loops; };
    const nsB = [8 ** 6, 8 ** 8, 8 ** 10, 8 ** 12];
    ok(flat(runB, (n: number) => Math.sqrt(n), nsB, 1.1) && !flat(runB, (n: number) => Math.sqrt(n) * Math.log2(n), nsB, 1.3) && !flat(runB, (n) => n, nsB, 1.3) && !flat(runB, Math.log2, nsB, 1.3), "m16 Q2b: mixB is Θ(√n), not √n log n, n or log n");
    ok(nsB.every((n) => runB(n) >= Math.sqrt(n) && runB(n) < Math.sqrt(n) / (1 - Math.SQRT1_2) + 2 * Math.cbrt(n)), "m16 Q2b: the root's √n loop is a floor, and the shrinking levels add less than √n/(1 − 1/√2) plus the n^(1/3) base cases");
    ok(!/mixB\(n \/ 4\)/.test(html) && /mixB\(n \/ 8\) \+ mixB\(n \/ 8\)/.test(html.match(/<section class="page" id="m16-q2".*?<\/section>/s)![0]), "m16 Q2b: the n/8 version replaced the n/4 one that matched mock 4's prune");
    const depth = (m: number): number => (m <= 1 ? 1 : 1 + depth(Math.trunc(m / 2)));
    const mixC = (n: number) => { let j = 0, d = 0; for (let i = 1; i < n; i *= 2) { for (let x = 0; x < i; x++) j++; d += depth(n); } return { j, d, all: j + d }; };
    const nsC = [2 ** 10, 2 ** 15, 2 ** 20];
    ok(flat((n: number) => mixC(n).all, (n) => n, nsC, 1.3) && !flat((n: number) => mixC(n).all, (n: number) => n * Math.log2(n), nsC, 1.3) && mixC(2 ** 20).j > 100 * mixC(2 ** 20).d, "m16 Q2c: mixC is Θ(n), and the j loops dominate depth's log² n");
    let dl = 0, dc = 0;
    const mixD = (n: number): number => { dc++; if (n <= 1) return 0; let s = 0; for (let i = 1; i < n; i *= 2) { s++; dl++; } return s + mixD(n - 1); };
    const runD = (n: number) => { dl = dc = 0; mixD(n); return dl + dc; };
    const nsD = [2 ** 8, 2 ** 10, 2 ** 13];
    ok(flat(runD, (n: number) => n * Math.log2(n), nsD, 1.3) && !flat(runD, (n) => n, nsD, 1.3) && !flat(runD, (n: number) => n * n, nsD, 1.3), "m16 Q2d: mixD is Θ(n log n), not n or n²");
    Object.assign(EXPECT, { [`${P}-q2.a`]: "n^1.5", [`${P}-q2.b`]: "sqrt(n)", [`${P}-q2.c`]: "n", [`${P}-q2.d`]: "n log n" });
    ok(right(`${P}-q2.b`, "sqrt n") && right(`${P}-q2.b`, "n^0.5") && ["sqrt(n) log n", "log n", "n", "n^(1/3)"].every((w) => !right(`${P}-q2.b`, w)), "m16 Q2b: √n accepted in either form; √n log n, log n, n and n^(1/3) are not");
  }

  /* Q3: on a sample of large even and odd n, a ratio that stays put is bounded; one that grows 10× is not */
  {
    const evens = [2 ** 10, 2 ** 14, 2 ** 18], odds = evens.map((n) => n + 1), all = [...evens, ...odds];
    const isO = (f: (n: number) => number, g: (n: number) => number) => { const r = all.map((n) => f(n) / g(n)); return Math.max(...r) < 4 * r[0] + 4; };
    const grows = (f: (n: number) => number, g: (n: number) => number, ns: number[]) => { const r = ns.map((n) => f(n) / g(n)); return r[r.length - 1] > 10 * r[0]; };
    const p = (n: number) => (n % 2 === 0 ? n : n * n);
    const jump = (n: number) => (n % 2 === 0 ? 1 : n * n);
    const n1 = (n: number) => n, n2 = (n: number) => n * n, n15 = (n: number) => n ** 1.5;
    ok([[(n: number) => 3 * n + 5, n1], [n1, () => 1], [(n: number) => 2 * n, (n: number) => Math.sqrt(n)], [n1, (n: number) => n / 4 + 7]].every(([f, g]) => isO(g, f)), "m16 Q3a: with f = Θ(n) and g = O(n), g/f stays bounded on samples, so f is Ω(g): always");
    ok(!G.relate("n^2", "n").theta && !G.relate("n^2", "n").o, "m16 Q3b: not O(n) rules out Θ(n): never");
    ok(G.relate("n", "n^2").o && !G.relate("n", "n^2").theta && G.relate("n", "n").o && G.relate("n log n", "n^2").o && !G.relate("n log n", "n^2").theta && !G.relate("n log n", "n").o, "m16 Q3c: n and n log n are both O(n²) but not Θ(n²); only n is O(n): sometimes");
    ok(all.every((n) => p(n) <= n2(n)), "m16 Q3d: p(n) ≤ n² for every n: always");
    ok(grows(n2, p, evens), "m16 Q3e: n²/p(n) = n on even n grows without bound, so p is not Ω(n²): never");
    ok(all.every((n) => n2(n) <= p(n) + n2(n) && p(n) + n2(n) <= 2 * n2(n)), "m16 Q3f: n² ≤ p(n) + n² ≤ 2n²: always");
    ok(G.relate("n", "n^2").o && !G.relate("n^2", "n").o, "m16 Q3g: f = n, g = n² fits the premise and g is not O(f): never (O both ways would be Θ)");
    ok(isO((n: number) => 2 * n, (n: number) => Math.min(n, n)) && grows((n: number) => n + 1, (n: number) => Math.min(1, n), all), "m16 Q3h: f = g = n gives min n against 2n, Θ; f = 1, g = n gives 1 against n + 1: sometimes");
    const fI = (n: number) => n, gI = (n: number) => n * n - n + 3;
    ok(all.every((n) => fI(n) + gI(n) === n * n + 3) && all.every((n) => gI(n) >= n * n / 2 && gI(n) <= n * n), "m16 Q3i: with f + g = n² + 3 and f = n, g stays between n²/2 and n²: always");
    Object.assign(EXPECT, Object.fromEntries([["a", "always"], ["b", "never"], ["c", "sometimes"], ["d", "always"], ["e", "never"], ["f", "always"], ["g", "never"], ["h", "sometimes"], ["i", "always"]].map(([k, v]) => [`${P}-q3.${k}`, v])));
  }
}

/* ================================================================ Q2 drill: code analysis */
{
  const P = "cse332-mt-d2";
  const num = (q: Q) => Number(q.n) / Number(q.d);
  const growth = (e: string) => { const c = cls(e)!; return (n: number) => num(c.b) ** n * n ** num(c.d) * Math.log2(n) ** num(c.l) * Math.log2(Math.log2(n)) ** num(c.m); };
  // count(n) / want(n) stays flat on ns; count(n) / g(n) does not for every misconception g on the page
  const drill = (pid: string, want: string, f: (n: number) => number, ns: number[], spread = 1.5) => {
    const spec = SPECS.get(pid);
    ok(spec, `${pid}: on the page`);
    if (!spec) return;
    ok(flat(f, growth(want), ns, spread), `d2 ${pid}: the counted steps are Θ(${want})`);
    for (const w of Object.keys(spec.miscon || {})) ok(!flat(f, growth(w), ns, spread), `d2 ${pid}: the counted steps are not Θ(${w})`);
    EXPECT[pid] = want;
  };
  const pow2 = (...ks: number[]) => ks.map((k) => 2 ** k);
  const half = (n: number) => Math.floor(n / 2);
  // a min heap that counts its steps: one per insert or deleteMin, plus one per swap
  const heap = () => {
    const a: number[] = []; let steps = 0;
    return {
      insert(x: number) { a.push(x); steps++; let i = a.length - 1; while (i > 0 && a[(i - 1) >> 1] > a[i]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; steps++; } },
      deleteMin() { const top = a[0]; const last = a.pop()!; steps++; if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let c = l; if (l >= a.length) break; if (r < a.length && a[r] < a[l]) c = r; if (a[c] >= a[i]) break; [a[i], a[c]] = [a[c], a[i]]; i = c; steps++; } } return top; },
      findMin() { steps++; return a[0]; },
      get steps() { return steps; },
    };
  };

  /* pattern 1: a doubling outer loop, inner count tied to i */
  drill(`${P}-p1-1.a`, "n log n", (n: number) => { let c = 0; for (let i = n; i > 0; i = half(i)) for (let j = 0; j < n; j += 2) c++; return c; }, pow2(10, 14, 18, 22));
  drill(`${P}-p1-2.a`, "n", (n: number) => { let c = 0; for (let i = 1; i <= n; i *= 2) for (let j = 0; j < i; j++) c++; return c; }, pow2(10, 14, 18, 22));
  drill(`${P}-p1-3.a`, "n", (n: number) => { let c = 0; for (let i = 1; i < n; i *= 4) for (let j = n; j > 0; j -= i) c++; return c; }, pow2(10, 14, 18, 22));
  drill(`${P}-p1-4.a`, "n log n", (n: number) => { let c = 0; for (let i = 1; i < n; i = 2 * i) for (let j = 0; j < n - i; j += 2) c++; return c; }, pow2(10, 14, 18, 22));
  drill(`${P}-p1-5.a`, "n^2", (n: number) => { let c = 0; for (let i = 1; i < n; i *= 2) { for (let j = 0; j < i * i; j++) c++; for (let k = 0; k < n; k++) c++; } return c; }, pow2(6, 8, 10, 12));
  { // the worked example: 25au flipACoin, the inner count n/i beside each i
    const inner = (n: number, i: number) => { let c = 0; for (let j = i; j < n; j += i) c++; return c; };
    ok([1, 2, 4, 8].map((i) => inner(16, i)).join() === "15,7,3,1" && [1, 2, 4, 8].reduce((s, i) => s + inner(16, i), 0) === 26, "d2 p1 example: at n = 16 the inner loop runs 15, 7, 3, 1 times: 26 in all, under 2n");
  }

  /* pattern 2: recursion, count the calls */
  { const digits = (n: number): number => (n < 3 ? 1 : 1 + digits(Math.floor(n / 3))); drill(`${P}-p2-1.a`, "log n", digits, [3 ** 6, 3 ** 12, 3 ** 18, 3 ** 24]); }
  { const pair = (n: number): number => (n <= 1 ? 1 : 1 + pair(half(n)) + pair(half(n))); drill(`${P}-p2-2.a`, "n", pair, pow2(10, 13, 16, 19)); }
  { const quads = (n: number) => { if (n < 2) return 1; let c = 1; for (let q = 0; q < 4; q++) c += quads(half(n)); return c; }; drill(`${P}-p2-3.a`, "n^2", quads, pow2(4, 6, 8, 10)); }
  { const taper = (n: number): number => { if (n <= 1) return 1; let c = 1; for (let i = 0; i < n; i++) c++; return c + taper(half(n)); }; drill(`${P}-p2-4.a`, "n", taper, pow2(10, 14, 18, 22)); }
  { const loom = (n: number): number => { if (n < 64) return 1; let c = 1; for (let i = 0; i < n; i++) c++; return c + loom(half(n)) + loom(half(n)); }; drill(`${P}-p2-5.a`, "n log n", loom, pow2(12, 16, 20, 22)); }
  { // the worked example: 25au mystery makes about n/2500 leaf calls, each constant
    const calls = (n: number): number => (n < 5000 ? 1 : 1 + calls(half(n)) + calls(half(n)));
    ok(calls(4999) === 1 && calls(5000) === 3 && calls(10000) === 7 && flat(calls, (n) => n, pow2(16, 20, 24), 1.2), "d2 p2 example: mystery's call tree doubles each level; calls grow like n");
  }

  /* pattern 3: the inner count depends on i, write the sum */
  drill(`${P}-p3-1.a`, "n^2", (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) c++; return c; }, [250, 500, 1000, 2000]);
  drill(`${P}-p3-2.a`, "n^3", (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j < i * i; j++) c++; return c; }, [50, 100, 200, 400]);
  drill(`${P}-p3-3.a`, "n", (n: number) => { let c = 0; for (let i = 0; i * i < n; i++) for (let j = 0; j < i; j++) c++; return c; }, [1e4, 1e5, 1e6, 1e7]);
  drill(`${P}-p3-4.a`, "n log n", (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 1; j < i; j *= 2) c++; return c; }, pow2(10, 13, 16, 20));
  drill(`${P}-p3-5.a`, "n^3", (n: number) => { let c = 0; for (let i = 0; i < n * n; i += 3) for (let j = 0; j * j < i; j++) c++; return c; }, [40, 80, 160, 320]);
  { // the worked example: 25wi ski, i up to n², every 10th pass runs i times
    const ski = (n: number) => { let c = 0; for (let i = 0; i < n * n; i++) if (i % 10 === 0) for (let j = 0; j < i; j++) c++; return c; };
    ok(flat(ski, (n: number) => n ** 4, [20, 40, 80], 1.2) && Math.abs(ski(80) / 80 ** 4 - 0.05) < 0.002, "d2 p3 example: ski counts about n⁴/20");
  }

  /* pattern 4: count each loop exactly from its start, test and step */
  drill(`${P}-p4-1.a`, "n log n", (n: number) => { let c = 0; for (let i = 0; i < n * n * n; i += n * n) for (let j = 1; j < n; j *= 2) c++; return c; }, pow2(6, 10, 14, 17));
  drill(`${P}-p4-2.a`, "log n", (n: number) => { let c = 0; for (let i = 1; i < n; i += i) c++; for (let j = n; j > 1; j = Math.floor(j / 3)) c++; return c; }, pow2(10, 20, 30, 40));
  drill(`${P}-p4-3.a`, "sqrt(n) log n", (n: number) => { let c = 0; for (let i = 0; i * i < n; i++) for (let k = 1; k < n * n * n; k *= 2) c++; return c; }, pow2(8, 12, 16, 17));
  drill(`${P}-p4-4.a`, "log n log log n", (n: number) => { let c = 0; for (let j = 1; j < n; j *= 2) for (let i = 2; i < n; i = i * i) c++; return c; }, pow2(8, 16, 30));
  drill(`${P}-p4-5.a`, "log^3 n", (n: number) => { let p = 0, c = 0; for (let i = n; i > 1; i = half(i)) { p++; c++; } for (let j = 0; j < p * p; j++) for (let k = 1; k < n; k *= 4) c++; return c; }, pow2(10, 20, 30, 40));
  { // the worked example: mock 4 squares, i = 2, 4, 16, 256, …
    const passes = (n: number) => { let c = 0; for (let i = 2; i < n; i = i * i) c++; return c; };
    ok(passes(2 ** 16) === 4 && passes(2 ** 16 + 1) === 5 && passes(2 ** 30) === 5 && Math.sqrt(2 ** 30) > 1000 * passes(2 ** 30), "d2 p4 example: squaring reaches 2^16 in 4 passes and 2^30 in 5, far fewer than √n");
  }

  /* pattern 5: branches, early exits, data structures */
  drill(`${P}-p5-1.a`, "n^2", (n: number) => { let c = 0; for (let i = 0; i < n; i++) { if (i % 3 === 0) for (let j = 0; j < n; j++) c++; else c++; } return c; }, [300, 600, 1200, 2400]);
  drill(`${P}-p5-2.a`, "n log n", (n: number) => { let c = 0, next = 1; for (let i = 1; i <= n; i++) { c++; if (i === next) { for (let j = 0; j < n; j++) c++; next *= 2; } } return c; }, pow2(10, 14, 18, 22));
  drill(`${P}-p5-3.a`, "n log n", (n: number) => { const h = heap(); for (let i = 0; i < n; i++) h.insert(n - i); h.findMin(); return h.steps; }, pow2(10, 13, 16, 20));
  { const width = (n: number, t: { s: number }) => { let c = 0; for (let i = 1; i < n; i *= 2) { c++; t.s++; } return c; };
    drill(`${P}-p5-4.a`, "log^2 n", (n: number) => { const t = { s: 0 }; let count = 0; for (let k = 0; k < width(n, t); k++) count++; return t.s + count; }, pow2(10, 20, 30, 40)); }
  drill(`${P}-p5-5.a`, "n log n", (n: number) => { const h = heap(); for (let i = 0; i < n; i++) h.insert(i); let count = 0; while (h.findMin() < half(n)) { h.deleteMin(); count++; } return h.steps; }, pow2(10, 13, 16, 20));
  { const h = heap(); for (let i = 0; i < 1024; i++) h.insert(i); ok(h.steps === 1024, "d2 p5-5: increasing inserts into a min heap never swap"); }
  { const h = heap(); for (let i = 1024; i > 0; i--) h.insert(i); ok(h.steps > 1024 * 8, "d2 p5-3: decreasing inserts climb about log n levels each"); }
  { // the worked example: mock 4 pick, the branch holds for √n values of i
    const taken = (n: number) => { let c = 0; for (let i = 0; i < n; i++) if (i * i < n) c++; return c; };
    ok(taken(10000) === 100 && taken(1e6) === 1000, "d2 p5 example: i * i < n holds for exactly √n values of i");
  }

  /* the mixed page: pattern, then bound */
  const MIX: [pattern: string, want: string, f: (n: number) => number, ns: number[]][] = [
    ["sum", "n^3", (n: number) => { let c = 0; for (let i = 1; i <= n; i++) for (let j = 0; j < i * i * i; j += i) c++; return c; }, [50, 100, 200, 400]],
    ["calls", "2^n", (n: number) => { const f = (k: number): number => (k <= 0 ? 1 : 1 + f(k - 1) + f(k - 1)); return f(n); }, [8, 12, 16, 20]],
    ["branch", "n^2", (n: number) => { let c = 0; if (n % 2 === 1) { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) c++; } else for (let i = 0; i < n; i++) c++; return c; }, [101, 401, 1601, 3201]],
    ["mult", "n log n", (n: number) => { let c = 0; for (let i = 1; i < n; i *= 3) for (let j = 0; j + i < n; j++) c++; return c; }, [3 ** 8, 3 ** 11, 3 ** 14, 3 ** 16]],
    ["exact", "log log n", (n: number) => { let c = 0; while (n > 1) { n = Math.floor(Math.sqrt(n)); c++; } return c; }, pow2(8, 16, 30)],
    ["sum", "n^1.5", (n: number) => { let c = 0; for (let i = 0; i < n; i++) { c++; if (i < 10) for (let j = 0; j < n; j++) c++; } for (let i = 0; i < n; i++) for (let j = 0; j * j < i; j++) c++; return c; }, pow2(12, 14, 16, 18)],
    ["calls", "sqrt(n)", (n: number) => { const f = (k: number) => { if (k < 16) return 1; let c = 1; for (let q = 0; q < 4; q++) c += f(Math.floor(k / 16)); return c; }; return f(n); }, [16 ** 3, 16 ** 5, 16 ** 7, 16 ** 8]],
    ["exact", "n log n", (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let k = 1; k < n * n; k *= 2) c++; const fan = (m: number): number => (m <= 1 ? 1 : 1 + fan(half(m)) + fan(half(m))); return c + fan(n); }, pow2(10, 13, 16, 19)],
    ["mult", "n", (n) => { let c = 0; for (let i = n; i >= 1; i = Math.floor(i / 3)) for (let j = 0; j < i; j++) c++; return c; }, [3 ** 8, 3 ** 11, 3 ** 14, 3 ** 16]],
    ["branch", "n log n", (n: number) => { const h = heap(); for (let i = n; i > 0; i--) h.insert(i); let c = 0; for (let i = 1; i < n; i *= 2) for (let j = 0; j < i; j++) c++; return h.steps + c; }, pow2(10, 13, 16, 20)],
  ];
  MIX.forEach(([pattern, want, f, ns], k) => {
    const id = `${P}-mix-${k + 1}`;
    EXPECT[`${id}.pattern`] = pattern;
    drill(`${id}.bound`, want, f, ns);
  });
  { // the combined ones: the dominant part alone has the same class as the whole
    const sumPart = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let j = 0; j * j < i; j++) c++; return c; };
    const branchPart = (n: number) => 11 * n;
    ok(sumPart(2 ** 18) > 10 * branchPart(2 ** 18), "d2 mix-6: the Σ√i loop is over 10 times the branch's work at n = 2^18");
    const loops = (n: number) => { let c = 0; for (let i = 0; i < n; i++) for (let k = 1; k < n * n; k *= 2) c++; return c; };
    const fan = (m: number): number => (m <= 1 ? 1 : 1 + fan(half(m)) + fan(half(m)));
    ok(fan(2 ** 16) === 2 ** 17 - 1 && loops(2 ** 16) === 2 ** 16 * 32, "d2 mix-8: fan makes 2n − 1 calls; the loops run n · 2 log₂ n");
    const h = heap(); for (let i = 2 ** 16; i > 0; i--) h.insert(i); let c = 0; for (let i = 1; i < 2 ** 16; i *= 2) for (let j = 0; j < i; j++) c++;
    ok(h.steps > 10 * c, "d2 mix-10: the decreasing inserts cost over 10 times the doubling loop at n = 2^16");
  }
}

/* ---------------------------------------------------------------- 1. every auto part: expected value, own key, miscons */
for (const [pid, spec] of SPECS) {
  if (spec.type === "self") continue;
  ok(pid in EXPECT, `${pid}: no expected value in verify.ts`);
  if (pid in EXPECT) ok(G.grade(spec, EXPECT[pid]).status === "correct", `${pid}: the computed answer ${EXPECT[pid]} is not accepted`);
  const own = String(spec.answer).split("|")[0];
  ok(G.grade(spec, own).status === "correct", `${pid}: its own key ${own} is not accepted`);
  for (const wrong of Object.keys(spec.miscon || {})) ok(G.grade(spec, wrong).status === "incorrect", `${pid}: misconception value ${wrong} is accepted`);
  for (const tag of Object.values(spec.miscon || {})) ok(tag in WEEK.messages!, `${pid}: misconception tag ${tag} has no message`);
}
for (const pid of Object.keys(EXPECT)) ok(SPECS.has(pid), `${pid}: expected here but not on the page`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
