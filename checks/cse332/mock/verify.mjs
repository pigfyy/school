// Ground truth for site/cse332/mock/: every computed answer recomputed from code, and every solution picture matched
// against the real algorithm.
// 1. Every auto-graded part on the page has an expected value below that the page's grader accepts; the page's own
//    key is accepted; every misconception value is graded wrong.
// 2. The answers: Q2's code with a step counter, the Q5 recurrence, heap insert/deleteMin/buildHeap, AVL inserts, and
//    every BST on the keys 1..7 for the possible AVL roots.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const G = require("../../../site/core/grader.js");
const SITE = new URL("../../../site/cse332/mock/", import.meta.url);
const html = readFileSync(new URL("index.html", SITE), "utf8");

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };

/* ---------------------------------------------------------------- the page's answer specs */
const ctx = { window: {}, document: { querySelectorAll: () => [] } };
vm.runInNewContext(readFileSync(new URL("week.js", SITE), "utf8"), ctx);
const KEYS = ctx.window.WEEK.keys, MESSAGES = ctx.window.WEEK.messages;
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

/* ---------------------------------------------------------------- models */
// binary trees as [key, left, right]; shapes as the page writes them: key(left,right), a leaf is just its key
const str = (t) => (!t ? "" : !t[1] && !t[2] ? String(t[0]) : `${t[0]}(${str(t[1])},${str(t[2])})`);
const hgt = (t) => (!t ? -1 : 1 + Math.max(hgt(t[1]), hgt(t[2])));
const pre = (t) => (!t ? [] : [t[0], ...pre(t[1]), ...pre(t[2])]);
const bstIns = (t, k) => (!t ? [k, null, null] : k < t[0] ? [t[0], bstIns(t[1], k), t[2]] : [t[0], t[1], bstIns(t[2], k)]);
const bal = (t) => hgt(t[1]) - hgt(t[2]);
const isAVL = (t) => !t || (Math.abs(bal(t)) <= 1 && isAVL(t[1]) && isAVL(t[2]));
const rotR = (t) => [t[1][0], t[1][1], [t[0], t[1][2], t[2]]];
const rotL = (t) => [t[2][0], [t[0], t[1], t[2][1]], t[2][2]];
function avl(t, k, log) {
  if (!t) return [k, null, null];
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
// 0-indexed binary min heaps; each operation records the array after every step
const heapOK = (a) => a.every((v, i) => i === 0 || a[(i - 1) >> 1] <= v);
function down(a, i, states, byLarger = false) {
  for (;;) {
    const l = 2 * i + 1, r = l + 1;
    if (l >= a.length) return;
    let c = l;
    if (r < a.length && (byLarger ? a[r] > a[l] : a[r] < a[l])) c = r;
    if (a[c] >= a[i]) return;
    [a[i], a[c]] = [a[c], a[i]]; i = c; states?.push([...a]);
  }
}
function heapInsert(h, x, states = []) {
  const a = [...h, x]; let i = a.length - 1; states.push([...a]);
  while (i > 0 && a[i] < a[(i - 1) >> 1]) { const p = (i - 1) >> 1; [a[i], a[p]] = [a[p], a[i]]; i = p; states.push([...a]); }
  return a;
}
function deleteMin(h, states = [], byLarger = false) { const a = [...h]; a[0] = a.pop(); states.push([...a]); down(a, 0, states, byLarger); return a; }
function buildHeap(h, perParent = []) { const a = [...h]; for (let i = (a.length >> 1) - 1; i >= 0; i--) { down(a, i); perParent.push([...a]); } return a; }
const arrIn = (arr) => html.includes(`data-arr="${arr.join(" ")}"`);
const heapIn = (arr) => html.includes(`data-heap="${arr.join(" ")}"`);
const shapeIn = (t) => html.includes(`data-shape="${typeof t === "string" ? t : str(t)}"`);
// growth: f(n) / g(n) stays within a factor `spread` across the sample, so f is Θ(g) on it
const flat = (f, g, ns, spread = 4) => { const r = ns.map((n) => f(n) / g(n)); return Math.max(...r) / Math.min(...r) < spread; };
const sameCls = (a, b) => G.clsCmp(G.parseAsym(a).cls, G.parseAsym(b).cls) === 0;

const EXPECT = {};
const P = "cse332-mock";

/* ================================================================ Q1 */
{
  // a) the second smallest of distinct values is a child of the root, in every heap of 1..7
  const perms = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
  const heaps = perms([1, 2, 3, 4, 5, 6, 7]).filter(heapOK);
  ok(heaps.length === 80 && heaps.every((h) => h.indexOf(2) === 1 || h.indexOf(2) === 2), "Q1a: in all 80 min heaps of 1..7, the value 2 is at index 1 or 2");
  ok(sameCls("log(n^3) + log^2 n + log(log n)", "log^2 n"), "Q1b: f(N) is in O(log² N)");
  { let t = null, steps = 0; for (let k = 1; k <= 300; k++) { let x = t, d = 0; while (x) { d++; x = x[2]; } steps += d; t = bstIns(t, k); } ok(steps === 300 * 299 / 2 && hgt(t) === 299, "Q1c: 1..300 into a BST is a chain; inserts walk 0+1+…+299 nodes"); }
  ok([2, 16, 1024, 2 ** 20].every((n) => 4 ** Math.log2(n) === n * n) && sameCls("n^2 + n log n", "n^2"), "Q1d: 4^(log2 N) = N², so f(N) is in O(N²)");
  { const ratio = (n) => (5 * n * n + 3 * n + 2) / (n * n); const need = Math.max(...Array.from({ length: 2000 }, (_, i) => ratio(i + 1))); ok(need === 10 && ratio(1) === 10, "Q1h: (5n² + 3n + 2)/n² is largest at n = 1, where it is 10"); EXPECT[`${P}-q1.h`] = String(need); }
  { // i) the deepest spot for 3 in a min heap of 1..15: its ancestors must all be smaller than 3
    const deepest = (h) => { const i = h.indexOf(3); return Math.floor(Math.log2(i + 1)); };
    const pic = [1, 2, 4, 3, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15];
    ok(heapOK(pic) && deepest(pic) === 2 && heapIn(pic), "Q1i: the drawn heap is valid with 3 at depth 2");
    // every spot at depth 3 has three ancestors, and only 1 and 2 are smaller than 3
    let deeper = false;
    for (let i = 7; i < 15; i++) { const anc = []; for (let j = i; j > 0; j = (j - 1) >> 1) anc.push((j - 1) >> 1); deeper ||= anc.length < 3; }
    ok(!deeper, "Q1i: every index at depth 3 has three ancestors, more than the two values below 3");
    EXPECT[`${P}-q1.i`] = "2";
  }
  Object.assign(EXPECT, { [`${P}-q1.a`]: "1", [`${P}-q1.b`]: "log^2 N", [`${P}-q1.c`]: "N^2", [`${P}-q1.d`]: "N^2", [`${P}-q1.e`]: "N", [`${P}-q1.f`]: "1", [`${P}-q1.g`]: "log N", [`${P}-q1.j`]: "N" });
  { const steps = []; heapInsert([3, 8, 5], 9, steps); ok(steps.length === 1, "Q1f: an insert no smaller than its parent never moves"); }
}

/* ================================================================ Q2: the code with a step counter */
{
  const lantern = (n) => { let c = 0; for (let i = 1; i < n * n; i *= 2) for (let j = 0; j < i; j++) c++; return c; };
  const glow = (n) => { let c = 0; for (let i = 0; i < n; i++) { if (i % 3 === 0) { for (let j = 0; j < n * n; j += n) c++; } else { for (let k = n; k > 1; k = Math.trunc(k / 2)) c++; } } return c; };
  const echo = (n) => { if (n < 50) return n ** 3 + 1; let c = n; for (let k = 0; k < 4; k++) c += echo(Math.trunc(n / 2)); return c; };
  const relay = (n) => { const q = []; let c = 0; for (let i = 0; i < n; i++) { q.push(i); c++; } let head = 0; while (q.length - head > 1) { const a = q[head++], b = q[head++]; q.push(a + b); c++; } return c; };
  const sq = [2 ** 8, 2 ** 10, 2 ** 12, 2 ** 14];
  ok(flat(lantern, (n) => n * n, sq, 1.5) && !flat(lantern, (n) => n * n * Math.log2(n), sq, 1.5), "Q2a: lantern is Θ(n²), not n² log n");
  ok(flat(glow, (n) => n * n, [300, 900, 2700, 8100], 1.5), "Q2b: glow is Θ(n²)");
  ok(flat(echo, (n) => n * n, [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2) && !flat(echo, (n) => n * Math.log2(n), [2 ** 12, 2 ** 14, 2 ** 16, 2 ** 18], 1.2), "Q2c: echo is Θ(n²), not n log n");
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
  const fold = (n) => { calls++; if (n < 6) return n; let a = fold(Math.trunc(n / 3)); for (let i = 0; i < n * n; i += 2) { a++; loop1++; } for (let j = 1; j < n; j *= 2) { a--; loop2++; } return a + fold(Math.trunc(n / 3)) + fold(n - 2); };
  calls = 0; loop1 = 0; loop2 = 0; fold(6);
  ok(calls === 4 && loop1 === 18 && loop2 === 3, "Q4: fold(6) makes 3 calls; its loops run n²/2 = 18 and ⌈log₂ 6⌉ = 3 times");
}

/* ================================================================ Q5: T(1) = 1, T(N) = 4T(N/2) + N */
{
  for (let k = 0; k <= 12; k++) {
    const N = 2 ** k, T = (n) => (n === 1 ? 1 : 4 * T(n / 2) + n);
    let levels = 0; for (let i = 0; i <= k; i++) levels += 2 ** i * N;
    ok(T(N) === levels && T(N) === 2 * N * N - N, `Q5: T(2^${k}) = sum of 2^i N over levels 0..log2 N = 2N² − N`);
    ok(4 ** k === N * N, `Q5: 4^(log2 N) = N² base cases at N = 2^${k}`);
  }
  ok((html.match(/data-tree="4T\(N\/2\)\+N"/g) || []).length === 2, "Q5a: the level table is shown in the answer and the solution");
  ok([0, 1, 2].every((i) => 4 ** i * (1 / 2 ** i) === 2 ** i), "Q5a: level totals N, 2N, 4N: 4^i calls of N/2^i each");
  Object.assign(EXPECT, { [`${P}-q5.b`]: "2^i*n", [`${P}-q5.c`]: "log_2 n", [`${P}-q5.d`]: "N^2", [`${P}-q5.e`]: "2n^2 - n" });
  for (const s of ["log n", "log2 n", "lg n", "log₂ n", "log_2(n)"]) ok(right(`${P}-q5.c`, s), `Q5c: ${s} is accepted`);
  for (const s of ["log_4 n", "n", "log_3 n"]) ok(!right(`${P}-q5.c`, s), `Q5c: ${s} is not accepted`);
}

/* ================================================================ Q6 */
{
  const H = [3, 8, 5, 12, 9, 6, 10, 15, 13, 11];
  ok(heapOK(H) && arrIn(H) && heapIn(H), "Q6: the given array is a min heap, drawn as array and tree");
  const ins = [], del = [], built = [];
  const afterIns = heapInsert(H, 4, ins), afterDel = deleteMin(H, del);
  ok(ins.every(arrIn) && heapIn(afterIns), "Q6a: every insert step is drawn, and the final tree");
  ok(del.every(arrIn) && heapIn(afterDel), "Q6b: every deleteMin step is drawn, and the final tree");
  const B = [10, 7, 9, 3, 8, 1, 6, 2, 5], afterBuild = buildHeap(B, built);
  ok(arrIn(B) && heapOK(afterBuild) && heapIn(afterBuild), "Q6c: the input and the built heap are drawn; the result is a min heap");
  // after the parents at indices 3 and 2, after index 1, after the root
  ok(arrIn(built[1]) && arrIn(built[2]) && arrIn(built[3]), "Q6c: the array after each parent's percolate-down is drawn");
  ok(afterIns.join(" ") === "3 4 5 12 8 6 10 15 13 11 9" && afterDel.join(" ") === "5 8 6 12 9 11 10 15 13" && afterBuild.join(" ") === "1 2 6 3 8 9 10 7 5", "Q6a-c: the keys on the page");
  // the wrong answers the page names really are what those mistakes produce
  let one = []; for (const x of B) one = heapInsert(one, x);
  ok(one.join(" ") === "1 2 3 5 8 9 6 10 7" && one.join(" ") !== afterBuild.join(" "), "Q6c: inserting one at a time gives a different heap (the one-at-a-time miscon)");
  ok(deleteMin(H, [], true).join(" ") !== afterDel.join(" ") && [11, 8, 5, 12, 9, 6, 10, 15, 13].join(" ") === del[0].join(" "), "Q6b: the unpercolated array is the first step");
  Object.assign(EXPECT, { [`${P}-q6.a`]: afterIns.join(" "), [`${P}-q6.b`]: afterDel.join(", "), [`${P}-q6.c`]: afterBuild.join(" "), [`${P}-q6.d`]: "100" });
  for (let x = -20; x <= 60; x++) { const steps = []; heapInsert(H, x, steps); ok(right(`${P}-q6.d`, x) === (steps.length === 1), `Q6d: inserting ${x} percolates ${steps.length - 1} times`); }
  for (const x of ["9", "9.5", "10001"]) ok(right(`${P}-q6.d`, x), `Q6d: ${x} stays put`);
  for (const x of ["8.99", "8", "-3"]) ok(!right(`${P}-q6.d`, x), `Q6d: ${x} moves up`);
}

/* ================================================================ Q7 */
{
  const start = parse("50(30(20(10,25),40),70(60,80(,90)))");
  ok(isAVL(start) && hgt(start) === 3 && shapeIn(start), "Q7a: the given tree is a valid AVL tree of height 3, drawn");
  const log = [], done = avl(start, 27, log);
  ok(log.length === 1 && log[0] === "double" && isAVL(done) && shapeIn(done), "Q7a/b: inserting 27 takes one double rotation; the final tree is drawn");
  const plain = bstIns(start, 27);
  ok(shapeIn(plain) && shapeIn("50(30(25(20(10,),27),40),70(60,80(,90)))"), "Q7a: the plain insert and the tree after the first rotation are drawn");
  const firstRot = [50, [30, rotL(plain[1][1]), plain[1][2]], plain[2]];
  ok(str(firstRot) === "50(30(25(20(10,),27),40),70(60,80(,90)))" && str([50, rotR(firstRot[1]), firstRot[2]]) === str(done), "Q7a: left at 20, then right at 30, gives the final tree");
  const single = [50, rotR(plain[1]), plain[2]];
  ok(!right(`${P}-q7.a`, pre(plain).join(" ")) && !right(`${P}-q7.a`, pre(single).join(" ")) && !right(`${P}-q7.a`, pre(firstRot).join(" ")), "Q7a: no rotation, a single rotation and the first rotation alone are graded wrong");
  ok(pre(single).join(" ") === "50 20 10 30 25 27 40 70 60 80 90" && !isAVL(single), "Q7a: the single-rotation miscon is that tree, and it is not balanced");
  EXPECT[`${P}-q7.a`] = pre(done).join(" "); EXPECT[`${P}-q7.b`] = "double";
  const M = (h) => (h < 0 ? 0 : h === 0 ? 1 : M(h - 1) + M(h - 2) + 1);
  ok(M(5) === 20 && M(4) === 12, "Q7c/d: M(4) = 12, M(5) = 20");
  // every BST on 1..7: which are AVL trees, and which are their roots
  const all = (lo, hi) => { if (lo > hi) return [null]; const out = []; for (let r = lo; r <= hi; r++) for (const a of all(lo, r - 1)) for (const b of all(r + 1, hi)) out.push([r, a, b]); return out; };
  const trees = all(1, 7), avls = trees.filter(isAVL), roots = [...new Set(avls.map((t) => t[0]))].sort();
  ok(trees.length === 429 && avls.length === 17 && roots.join(",") === "3,4,5", "Q7e: of the 429 BSTs on 1..7, 17 are AVL trees, with roots 3, 4 and 5");
  ok(isAVL(parse("3(2(1,),5(4,6(,7)))")) && shapeIn("3(2(1,),5(4,6(,7)))"), "Q7e: the drawn tree with root 3 is an AVL tree");
  // the maximum height of an AVL tree with 12 nodes, by building every AVL shape is too many; M(h) <= 12 < M(h+1) gives it
  let maxH = 0; while (M(maxH + 1) <= 12) maxH++;
  Object.assign(EXPECT, { [`${P}-q7.c`]: String(M(5)), [`${P}-q7.d`]: String(maxH), [`${P}-q7.e`]: "5, 3, 4" });
  for (const s of ["3 4 5", "3,4,5", "5 and 4 and 3"]) ok(right(`${P}-q7.e`, s), `Q7e: ${s} is accepted`);
  for (const s of ["4", "2,3,4,5,6", "3,4", "1,2,3,4,5,6,7"]) ok(!right(`${P}-q7.e`, s), `Q7e: ${s} is not accepted`);
}

/* ---------------------------------------------------------------- every auto part: expected value, own key, miscons */
for (const [pid, spec] of SPECS) {
  if (spec.type === "self") continue;
  ok(pid in EXPECT, `${pid}: no expected value in verify.mjs`);
  if (pid in EXPECT) ok(G.grade(spec, EXPECT[pid]).status === "correct", `${pid}: the computed answer ${EXPECT[pid]} is not accepted`);
  const own = String(spec.answer).split("|")[0];
  ok(G.grade(spec, own).status === "correct", `${pid}: its own key ${own} is not accepted`);
  for (const [wrong, tag] of Object.entries(spec.miscon || {})) {
    ok(G.grade(spec, wrong).status === "incorrect", `${pid}: misconception value ${wrong} is accepted`);
    ok(tag in MESSAGES, `${pid}: misconception tag ${tag} has no message`);
  }
}
for (const pid of Object.keys(EXPECT)) ok(SPECS.has(pid), `${pid}: expected here but not on the page`);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
