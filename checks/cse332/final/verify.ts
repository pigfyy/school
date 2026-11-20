// Ground truth for every computed answer on site/cse332/final/ (the practice finals).
// Each exam's official answers are recomputed here by independent code: hash tables, Dijkstra's (and the run the
// page draws, via ../graphs.ts), topological orders, MSTs by brute force, Kruskal's and Prim's last edge under every
// tie order tried, BFS and the lecture's non-recursive DFS, Amdahl's law, parallel suffix sums, and which sorts can
// reach an array. Then every key on the page is graded against these values (../graphs.ts pageKeys).
import { readFileSync } from "node:fs";
import { Cse332GraphSim as Sim } from "../../../site/cse332/w06/sim.ts";
import type { AnswerSpec } from "../../../site/core/grader.ts";
import type { Graph } from "../../../site/cse332/w06/sim.ts";
import { weekConfig } from "../../week-config.ts";
import { adj, fail, mstBrute, ok, pageKeys, pass, pqRef, replay, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const SITE = `${here}../../../site/cse332/final/`;
const html = readFileSync(`${SITE}index.html`, "utf8");
const weekTs = readFileSync(`${SITE}week.ts`, "utf8");
const WEEK = weekConfig(new URL(`file://${SITE}week.ts`), { document: { querySelectorAll: () => [] }, window: { Cse332Exam: { prepare: () => {} } } });
const KEYS = (WEEK.keys || {}) as Record<string, AnswerSpec>;
const G = Sim.GRAPHS;
const yn = (b: boolean) => (b ? "yes" : "no");
let seed = 332;
const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const shuffle = <T,>(a: T[]) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };

/* ---------------------------------------------------------------- tools */
/** Open addressing with double hashing: probe h, h + g, h + 2g, …; null if it never finds a slot. */
function doubleHash(keys: number[], size: number, h: (k: number) => number, g: (k: number) => number) {
  const t: (number | null)[] = Array(size).fill(null), at: Record<number, number | null> = {};
  for (const k of keys) {
    at[k] = null;
    for (let i = 0; i < size; i++) { const j = (h(k) + i * g(k)) % size; if (t[j] === null) { t[j] = k; at[k] = j; break; } }
  }
  return { t, at };
}
const linearAt = (keys: number[], size: number, key: number) => { const t: (number | null)[] = Array(size).fill(null); let res = -1; for (const k of keys) { let j = k % size; while (t[j] !== null) j = (j + 1) % size; t[j] = k; if (k === key) res = j; } return res; };
function topoOrders(g: Graph) {
  const ids = g.nodes.map((n) => n.id), out: string[][] = [];
  const go = (done: string[]) => {
    if (done.length === ids.length) { out.push(done); return; }
    for (const v of ids) if (!done.includes(v) && g.edges.every((e) => e.v !== v || done.includes(e.u))) go([...done, v]);
  };
  go([]);
  return out;
}
const bfsOrder = (g: Graph, s: string) => { const A = adj(g), seen = new Set([s]), q = [s], o: string[] = []; while (q.length) { const u = q.shift()!; o.push(u); for (const [v] of A.get(u)!) if (!seen.has(v)) { seen.add(v); q.push(v); } } return o; };
/** The lecture's non-recursive DFS: mark when pushed, push neighbors in order, pop the last pushed. */
const dfsStack = (g: Graph, s: string) => { const A = adj(g), seen = new Set([s]), st = [s], o: string[] = []; while (st.length) { const u = st.pop()!; o.push(u); for (const [v] of A.get(u)!) if (!seen.has(v)) { seen.add(v); st.push(v); } } return o; };
const dfsRec = (g: Graph, s: string) => { const A = adj(g), seen = new Set<string>(), o: string[] = []; const go = (u: string) => { seen.add(u); o.push(u); for (const [v] of A.get(u)!) if (!seen.has(v)) go(v); }; go(s); return o; };
const pairName = (u: string, v: string) => [u, v].sort((a, b) => (a === "S" ? -1 : b === "S" ? 1 : a.localeCompare(b))).join("");
/** Kruskal's with ties broken in a random order: the last edge it keeps. */
function kruskalLast(g: Graph) {
  const p = new Map(g.nodes.map((n) => [n.id, n.id])), f = (x: string): string => (p.get(x) === x ? x : f(p.get(x)!));
  const edges = shuffle(g.edges).sort((a, b) => (a.w ?? 1) - (b.w ?? 1));
  let last = "", kept = 0;
  for (const e of edges) { const a = f(e.u), b = f(e.v); if (a !== b) { p.set(a, b); last = pairName(e.u, e.v); if (++kept === g.nodes.length - 1) break; } }
  return last;
}
/** Prim's from s with ties broken at random: the last edge it adds. */
function primLast(g: Graph, s: string) {
  const inTree = new Set([s]); let last = "";
  while (inTree.size < g.nodes.length) {
    const cross = g.edges.filter((e) => inTree.has(e.u) !== inTree.has(e.v));
    const w = Math.min(...cross.map((e) => e.w ?? 1));
    const pick = shuffle(cross.filter((e) => (e.w ?? 1) === w))[0];
    inTree.add(inTree.has(pick.u) ? pick.v : pick.u); last = pairName(pick.u, pick.v);
  }
  return last;
}
/** Parallel suffix sum over a power-of-two array: every node's sum and var (var = sum of everything to its right). */
function suffixTree(a: number[]) {
  const nodes = new Map<string, { sum: number; var: number }>();
  const up = (lo: number, hi: number): number => { const s = hi - lo === 1 ? a[lo] : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); nodes.set(`${lo}-${hi}`, { sum: s, var: 0 }); return s; };
  up(0, a.length);
  const down = (lo: number, hi: number, v: number) => { nodes.get(`${lo}-${hi}`)!.var = v; if (hi - lo === 1) return; const mid = (lo + hi) / 2; down(lo, mid, v + nodes.get(`${mid}-${hi}`)!.sum); down(mid, hi, v); };
  down(0, a.length, 0);
  return { nodes, out: a.map((x, i) => x + nodes.get(`${i}-${i + 1}`)!.var) };
}
/** Every array an algorithm passes through, after each iteration. */
function insertionStates(a: number[]) { const b = a.slice(), out: string[] = []; for (let i = 1; i < b.length; i++) { for (let j = i; j > 0 && b[j] < b[j - 1]; j--) [b[j], b[j - 1]] = [b[j - 1], b[j]]; out.push(sp(b)); } return out; }
function selectionStates(a: number[]) { const b = a.slice(), out: string[] = []; for (let i = 0; i < b.length - 1; i++) { let m = i; for (let j = i + 1; j < b.length; j++) if (b[j] < b[m]) m = j; [b[i], b[m]] = [b[m], b[i]]; out.push(sp(b)); } return out; }
function radixStates(a: number[]) { let b = a.slice(); const out: string[] = []; for (let p = 1; p <= Math.max(...a); p *= 10) { const bk: number[][] = Array.from({ length: 10 }, () => []); for (const x of b) bk[Math.floor(x / p) % 10].push(x); b = bk.flat(); out.push(sp(b)); } return out; }
const whichSorts = (start: number[], state: number[]) => {
  const s = sp(state), hit = ([["insertion", insertionStates], ["selection", selectionStates], ["radix", radixStates]] as const).filter(([, f]) => f(start).includes(s)).map(([n]) => n);
  return hit.length ? hit.join(", ") : "none";
};
const avlMin = (h: number): number => (h === 0 ? 1 : h === 1 ? 2 : avlMin(h - 1) + avlMin(h - 2) + 1);
const amdahl = (seqFrac: number, P: number) => 1 / (seqFrac + (1 - seqFrac) / P);

/* ---------------------------------------------------------------- 23sp */
const EXPECT: Record<string, string> = {};
{
  const Q = "cse332-fin-23sp";
  // Q1
  ok(Array.from({ length: 6 }, (_, h) => h).every((h) => 2 ** (h + 1) - 1 === Array.from({ length: h + 1 }, (_, d) => 2 ** d).reduce((a, b) => a + b)), "heap of height h holds at most 2^(h+1) − 1");
  Object.assign(EXPECT, { [`${Q}-q1.a`]: "true", [`${Q}-q1.b`]: "2^(h+1)-1", [`${Q}-q1.c1`]: "down", [`${Q}-q1.c2`]: "bottom", [`${Q}-q1.d`]: "log n", [`${Q}-q1.e`]: String(avlMin(3)) });
  // Q2
  const sp2 = amdahl(1 / 4, 5);
  ok(Math.abs(sp2 - 2.5) < 1e-12 && amdahl(1 / 4, 1e9) < 4 + 1e-6, "Amdahl: 2.5 with 5 processors, 4 at most");
  Object.assign(EXPECT, { [`${Q}-q2.a`]: "eloge", [`${Q}-q2.b`]: "ve", [`${Q}-q2.c`]: "n", [`${Q}-q2.d`]: "merge sort", [`${Q}-q2.e`]: "5/2" });
  // Q3
  const keys = [82, 4, 57, 13, 24, 17, 32];
  const H = doubleHash(keys, 10, (k) => k % 10, (k) => 2 + (k % 3));
  for (const k of keys) EXPECT[`${Q}-q3.a${k}`] = String(H.at[k]);
  ok(H.t.join(",") === "32,17,82,13,4,,24,57,,", "23sp Q3a: the official table 32, 17, 82, 13, 4, _, 24, 57, _, _");
  ok(linearAt(keys, 10, 24) === 5 && linearAt(keys, 10, 17) === 8, "linear probing would put 24 at 5 and 17 at 8");
  ok((2 + 4) % 10 === 6 && H.t[6] === 24, "32's first probe after home is 6, already 24's");
  EXPECT[`${Q}-q3.b`] = String(keys.length / 10);
  Object.assign(EXPECT, { [`${Q}-q3.c1`]: "valid", [`${Q}-q3.c2`]: "invalid", [`${Q}-q3.c3`]: "valid", [`${Q}-q3.c4`]: "invalid", [`${Q}-q3.c5`]: "valid", [`${Q}-q3.d`]: "iii" });
  // Q4: the directed graph
  const D = G["f23sp-dag"];
  replay("dijkstra", "f23sp-dag", "A");
  const dj = pqRef(D, "A", "sum");
  for (const v of "BCXYZ") { EXPECT[`${Q}-q4.b${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q4.p${v}`] = dj.prev.get(v)!; }
  EXPECT[`${Q}-q4.c`] = sp(dj.order);
  const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
  EXPECT[`${Q}-q4.d`] = path("B");
  ok(dj.decreased.get("X") === 1 && 4 + 6 === 10 && 7 + 3 === 10, "X drops from 7 to 4; the other two ways into B cost 10");
  const topo = topoOrders(D);
  ok(topo.length === 3 && topo.every((o) => html.includes(sp(o))), `exactly 3 topological orders, all accepted: ${topo.map(sp).join(" / ")}`);
  EXPECT[`${Q}-q4.a`] = sp(topo[0]);
  const n = D.nodes.length;
  EXPECT[`${Q}-q4.e`] = yn(D.edges.length === n * (n - 1));
  ok(!D.edges.some((e) => e.key === "B>Y") && !D.edges.some((e) => e.key === "C>Z"), "no B → Y and no C → Z edge, as the official answer says");
  // Q4: the undirected graph
  const M = G["f23sp-mst"], mb = mstBrute(M);
  EXPECT[`${Q}-q4.h`] = String(mb.best);
  const kLast = new Set<string>(), pLast = new Set<string>();
  for (let i = 0; i < 3000; i++) { kLast.add(kruskalLast(M)); pLast.add(primLast(M, "S")); }
  EXPECT[`${Q}-q4.f`] = [...kLast].join(", ");
  EXPECT[`${Q}-q4.g`] = [...pLast].join(", ");
  ok(sp([...kLast].sort()) === "AW BX CY DZ" && sp([...pLast].sort()) === "AB AC BD CD", `last edges: Kruskal's ${[...kLast]}, Prim's ${[...pLast]}`);
  EXPECT[`${Q}-q4.i`] = sp(bfsOrder(M, "S"));
  EXPECT[`${Q}-q4.j`] = sp(dfsStack(M, "S"));
  ok(sp(dfsRec(M, "S")) === "S W A B D C Y Z X", "the recursive DFS (the misconception value) visits S W A B D C Y Z X");
  // Q6
  Object.assign(EXPECT, { [`${Q}-q6.a1`]: "yes", [`${Q}-q6.a2`]: "no", [`${Q}-q6.a3`]: "yes", [`${Q}-q6.b1`]: "no", [`${Q}-q6.b2`]: "no", [`${Q}-q6.b3`]: "no" });
  // Q7
  const sx = suffixTree([3, -5, 20, 7, -2, 8, 13, 22]), nd = (k: string) => sx.nodes.get(k)!;
  ok(sp(suffixTree([3, 14, -1, 4, 5, 5, 6, 1]).out) === "37 34 20 21 17 12 7 1", "the question's own example gives 37 34 20 21 17 12 7 1");
  EXPECT[`${Q}-q7.root`] = String(nd("0-8").sum);
  EXPECT[`${Q}-q7.var04`] = String(nd("0-4").var);
  EXPECT[`${Q}-q7.var48`] = String(nd("4-8").var);
  EXPECT[`${Q}-q7.var02`] = String(nd("0-2").var);
  EXPECT[`${Q}-q7.out`] = sp(sx.out);
  ok([["0-4", 25, 41], ["4-8", 41, 0], ["0-2", -2, 68], ["2-4", 27, 41], ["4-6", 6, 35], ["6-8", 35, 0]].every(([k, s, v]) => nd(String(k)).sum === s && nd(String(k)).var === v), "the solution's sums and vars for every inner node");
  ok(sp([0, 1, 2, 3, 4, 5, 6, 7].map((i) => nd(`${i}-${i + 1}`).var)) === "63 68 48 41 43 35 22 0", "leaf vars 63 68 48 41 43 35 22 0");
  Object.assign(EXPECT, { [`${Q}-q7.c`]: "rsum", [`${Q}-q7.d`]: "var" });
  // Q8
  const start = [22, 10, 14, 37, 14, 4, 3];
  const arrays: Record<string, number[]> = { a: [3, 4, 14, 37, 14, 10, 22], b: [10, 22, 3, 14, 14, 37, 4], c: [10, 22, 3, 14, 14, 4, 37], d: [10, 14, 14, 22, 37, 4, 3] };
  for (const [p, arr] of Object.entries(arrays)) EXPECT[`${Q}-q8.${p}`] = whichSorts(start, arr);
  ok(EXPECT[`${Q}-q8.a`] === "selection" && EXPECT[`${Q}-q8.b`] === "none" && EXPECT[`${Q}-q8.c`] === "radix" && EXPECT[`${Q}-q8.d`] === "insertion", "Q8 a–d match the official bubbles");
  Object.assign(EXPECT, { [`${Q}-q8.e`]: "false", [`${Q}-q8.f`]: "t2n", [`${Q}-q8.g`]: "2t2n" });
  // Q9
  Object.assign(EXPECT, { [`${Q}-q9.a`]: "nondeterministic polynomial", [`${Q}-q9.b`]: "inside", [`${Q}-q9.c`]: "NP, P", [`${Q}-q9.d`]: "NP-complete, NP", [`${Q}-q9.e`]: "NP, P" });
}

/* ---------------------------------------------------------------- 23wi */
{
  const Q = "cse332-fin-23wi";
  Object.assign(EXPECT, { [`${Q}-q1.a`]: "log n", [`${Q}-q1.c`]: "n^2 log n", [`${Q}-q1.d`]: "log n", [`${Q}-q1.e`]: "n" });
  // Q2: Amdahl's law backwards — 1 / (S + (1 − S)/6) = 4
  const S = 1 / 10;
  ok(Math.abs(amdahl(S, 6) - 4) < 1e-12 && Math.abs(amdahl(1 - 2 / 3, 6) - 4) > 0.5, "Amdahl: parallel fraction 9/10 gives 4x on 6 processors; 2/3 doesn't");
  Object.assign(EXPECT, { [`${Q}-q2.a`]: "true", [`${Q}-q2.b`]: "v2", [`${Q}-q2.c`]: "v-1", [`${Q}-q2.d`]: "n log n", [`${Q}-q2.e`]: "9/10" });
  // Q3
  const keys = [91, 3, 66, 12, 31, 23, 11];
  const quad = (() => { const t: (number | null)[] = Array(10).fill(null), at: Record<number, number | null> = {}; for (const k of keys) { at[k] = null; for (let i = 0; i < 10; i++) { const j = (k % 10 + i * i) % 10; if (t[j] === null) { t[j] = k; at[k] = j; break; } } } return { t, at }; })();
  const dbl = doubleHash(keys, 10, (k) => k % 10, (k) => 1 + (k % 4));
  ok(quad.t.join(",") === "11,91,12,3,23,31,66,,," && dbl.t.join(",") === ",91,12,3,,31,66,23,,11", "23wi Q3: both official tables");
  for (const k of [31, 23, 11]) { EXPECT[`${Q}-q3.a${k}`] = String(quad.at[k]); EXPECT[`${Q}-q3.b${k}`] = String(dbl.at[k]); }
  ok(linearAt(keys, 10, 31) === 4 && linearAt(keys, 10, 11) === 7 && linearAt(keys, 10, 23) === 5, "linear probing would put 31 at 4, 23 at 5, 11 at 7");
  EXPECT[`${Q}-q3.c`] = "7/10";
  // Q4
  const D = G["f23wi-dag"];
  replay("dijkstra", "f23wi-dag", "A");
  const dj = pqRef(D, "A", "sum");
  for (const v of "BCXYZ") { EXPECT[`${Q}-q4.b${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q4.p${v}`] = dj.prev.get(v)!; }
  EXPECT[`${Q}-q4.c`] = sp(dj.order);
  const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
  EXPECT[`${Q}-q4.d`] = path("C");
  ok(dj.dist.get("C") === dj.dist.get("X") && sp(dj.order).endsWith("C X"), "C and X tie at 8; C goes first");
  const topo = topoOrders(D);
  ok(topo.length === 7 && topo.every((o) => html.includes(sp(o))), `all ${topo.length} topological orders are accepted`);
  EXPECT[`${Q}-q4.a`] = sp(topo[0]);
  const reach = (from: string) => { const seen = new Set([from]), q = [from]; while (q.length) { const u = q.shift()!; for (const e of D.edges) if (e.u === u && !seen.has(e.v)) { seen.add(e.v); q.push(e.v); } } return seen; };
  ok(!reach("X").has("B"), "no path from X to B");
  EXPECT[`${Q}-q4.e`] = yn(D.nodes.every((n) => reach(n.id).size === D.nodes.length));
  const M = G["f23wi-mst"];
  EXPECT[`${Q}-q4.f`] = String(mstBrute(M).best);
  EXPECT[`${Q}-q4.g`] = sp(dfsStack(M, "A"));
  EXPECT[`${Q}-q4.h`] = sp(bfsOrder(M, "A"));
  // Q6
  Object.assign(EXPECT, { [`${Q}-q6.a1`]: "no", [`${Q}-q6.a2`]: "no", [`${Q}-q6.a3`]: "no", [`${Q}-q6.b`]: "yes", [`${Q}-q6.c1`]: "no", [`${Q}-q6.c2`]: "no", [`${Q}-q6.c3`]: "no", [`${Q}-q6.d1`]: "yes", [`${Q}-q6.d2`]: "no", [`${Q}-q6.d3`]: "yes" });
  // Q7: prefix count of 'n' in "nonsense"
  const chars = "nonsense".split(""), ones = chars.map((c) => (c === "n" ? 1 : 0));
  const sums = new Map<string, number>(), from = new Map<string, number>();
  const up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? ones[lo] : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); sums.set(`${lo}-${hi}`, v); return v; };
  const down = (lo: number, hi: number, f: number) => { from.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const mid = (lo + hi) / 2; down(lo, mid, f); down(mid, hi, f + sums.get(`${lo}-${mid}`)!); };
  up(0, 8); down(0, 8, 0);
  const out = ones.map((x, i) => x + from.get(`${i}-${i + 1}`)!);
  ok(sp(out) === "1 1 2 2 2 3 3 3" && [0, 1, 2, 3, 4, 5, 6, 7].map((i) => from.get(`${i}-${i + 1}`)).join(" ") === "0 1 1 2 2 2 3 3", "23wi Q7: the official tree and output");
  const ex = "aaabbaab".split("").map((c) => (c === "b" ? 1 : 0)); let run = 0;
  ok(ex.map((x) => (run += x)).join(" ") === "0 0 0 1 2 2 2 3", "the question's own example");
  Object.assign(EXPECT, { [`${Q}-q7.root`]: String(sums.get("0-8")), [`${Q}-q7.fl48`]: String(from.get("4-8")), [`${Q}-q7.fl68`]: String(from.get("6-8")), [`${Q}-q7.out`]: sp(out), [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lcount" });
  // Q8, Q9
  Object.assign(EXPECT, { [`${Q}-q8.a`]: "bucket sort", [`${Q}-q8.b`]: "true", [`${Q}-q8.c`]: "2t2n", [`${Q}-q8.d`]: "tn1", [`${Q}-q8.e`]: "pack", [`${Q}-q8.f`]: "log n" });
  Object.assign(EXPECT, { [`${Q}-q9.a`]: "nondeterministic polynomial", [`${Q}-q9.b`]: "inside", [`${Q}-q9.c`]: "NP, P", [`${Q}-q9.d`]: "NP-complete, NP", [`${Q}-q9.e`]: "NP, P" });
}

const { keys, mcs } = pageKeys(html, weekTs, EXPECT, KEYS);
console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
