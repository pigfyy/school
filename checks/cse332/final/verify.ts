// Ground truth for every computed answer on site/cse332/final/ (the practice finals).
// Each exam's official answers are recomputed here by independent code: hash tables, Dijkstra's (and the run the
// page draws, via ../graphs.ts), topological orders, MSTs by brute force, Kruskal's and Prim's last edge under every
// tie order tried, BFS and the lecture's non-recursive DFS, Amdahl's law, parallel suffix sums, and which sorts can
// reach an array. Then every key on the page is graded against these values (../graphs.ts pageKeys).
import { readFileSync } from "node:fs";
import { Cse332GraphSim as Sim } from "../../../site/cse332/w06/sim.ts";
import { Grader } from "../../../site/core/grader.ts";
import type { AnswerSpec } from "../../../site/core/grader.ts";
import type { Graph } from "../../../site/cse332/w06/sim.ts";
import { weekConfig } from "../../week-config.ts";
import { adj, bellmanFord, bfsRef, dfsRef, fail, mstBrute, ok, pageKeys, pass, pqRef, replay, sp } from "../graphs.ts";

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


/* ---------------------------------------------------------------- 24sp */
{
  const Q = "cse332-fin-24sp";
  // Q1
  ok(Array.from({ length: 6 }, (_, h) => h + 1).every((n, h) => n === h + 1), "a chain of height h has h + 1 nodes");
  ok(Math.abs(amdahl(0.2, 1e12) - 5) < 1e-6 && Math.abs(1 / (1 - 0.2) - 1.25) < 1e-12, "Amdahl: 1 / 0.2 = 5 at the limit");
  Object.assign(EXPECT, { [`${Q}-q1.a`]: "n^2", [`${Q}-q1.b`]: "h+1", [`${Q}-q1.d`]: "priority queue", [`${Q}-q1.e`]: "n", [`${Q}-q1.f`]: "5", [`${Q}-q1.g`]: "n", [`${Q}-q1.h`]: "log n", [`${Q}-q1.i`]: "pnr", [`${Q}-q1.j`]: "nnm" });
  // Q2: quadratic probing and chaining, size 9
  const S4_KEYS = [9, 5, 20, 16, 2, 22, 12];
  const S4_quad = (() => { const t: (number | null)[] = Array(9).fill(null), at: Record<number, number | null> = {}; for (const k of S4_KEYS) { at[k] = null; for (let i = 0; i < 9; i++) { const j = (k % 9 + i * i) % 9; if (t[j] === null) { t[j] = k; at[k] = j; break; } } } return { t, at }; })();
  ok(S4_quad.t.join(",") === "9,12,20,2,22,5,,16," && Object.values(S4_quad.at).every((v) => v !== null), "24sp Q2a: the official probing table; nothing fails");
  for (const k of [2, 22, 12]) EXPECT[`${Q}-q2.q${k}`] = String(S4_quad.at[k]);
  ok(linearAt(S4_KEYS, 9, 12) === 6, "linear probing would put 12 at 6");
  const S4_chains: number[][] = Array.from({ length: 9 }, () => []);
  for (const k of S4_KEYS) S4_chains[k % 9].push(k);
  ok(S4_chains.map((c) => c.join(" ")).join("|") === "9||20 2|12|22|5||16|", "24sp Q2a: the official chains");
  EXPECT[`${Q}-q2.c2`] = sp(S4_chains[2]);
  EXPECT[`${Q}-q2.c3`] = sp(S4_chains[3]);
  const S4_lambda = S4_KEYS.length / 9;
  EXPECT[`${Q}-q2.b`] = "7/9"; EXPECT[`${Q}-q2.c`] = "7/9";
  EXPECT[`${Q}-q2.d`] = S4_lambda >= 0.5 && !(S4_lambda > 1) ? "probing" : "?";
  // Q3: median-of-3, then the lecture's partition (scan in from both ends, swap, place the pivot)
  const S4_A = [28, 91, 58, 60, 68, 73, 13, 82, 50, 72, 97];
  const S4_mid = Math.floor((S4_A.length - 1) / 2);
  const S4_pivot = [S4_A[0], S4_A[S4_mid], S4_A.at(-1)!].sort((x, y) => x - y)[1];
  EXPECT[`${Q}-q3.a`] = String(S4_pivot);
  function S4_partition(a0: number[], p: number, front: boolean) {
    const a = a0.slice(), pi = a.indexOf(p), swap = (x: number, y: number) => { [a[x], a[y]] = [a[y], a[x]]; };
    if (front) {
      swap(0, pi);
      let i = 1, j = a.length - 1;
      for (;;) { while (i <= j && a[i] < p) i++; while (j >= i && a[j] >= p) j--; if (i >= j) break; swap(i, j); }
      swap(0, j);
    } else {
      swap(a.length - 1, pi);
      let i = 0, j = a.length - 2;
      for (;;) { while (i <= j && a[i] < p) i++; while (j >= i && a[j] >= p) j--; if (i >= j) break; swap(i, j); }
      swap(a.length - 1, i);
    }
    return a;
  }
  const S4_front = S4_partition(S4_A, S4_pivot, true), S4_back = S4_partition(S4_A, S4_pivot, false);
  ok(sp(S4_front) === "50 72 58 60 68 28 13 73 82 91 97" && sp(S4_back) === "28 72 58 60 68 50 13 73 97 91 82", "24sp Q3b: both official partitions");
  ok([S4_front, S4_back].every((a) => a.indexOf(S4_pivot) === 7 && a.slice(0, 7).every((x) => x < S4_pivot) && a.slice(8).every((x) => x > S4_pivot)), "both partitions put 73 at index 7 with smaller items left");
  EXPECT[`${Q}-q3.b`] = sp(S4_front);
  Object.assign(EXPECT, { [`${Q}-q3.c`]: "in-place, comparison", [`${Q}-q3.d`]: "tn1", [`${Q}-q3.e`]: "bucket", [`${Q}-q3.f`]: "insertion", [`${Q}-q3.g`]: "merge" });
  // Q4: the undirected graph
  const S4_U = G["f24sp-und"], S4_mst = mstBrute(S4_U);
  ok(S4_mst.best === 33 && S4_mst.count === 2, "24sp Q4: MST weight 33, two MSTs (F–H and G–H tie)");
  const S4_kept = Sim.run("kruskal", "f24sp-und").steps.flatMap((st) => (/Different sets/.test(st.say) ? [Number(/weight (\d+)/.exec(st.say)![1])] : []));
  ok(sp(S4_kept.slice(0, 3)) === "1 2 4", "Kruskal's keeps weights 1, 2, 4 first (3 closes a cycle)");
  EXPECT[`${Q}-q4.a`] = "none";
  EXPECT[`${Q}-q4.b1`] = String(S4_kept[0]); EXPECT[`${Q}-q4.b2`] = String(S4_kept[1]); EXPECT[`${Q}-q4.b3`] = String(S4_kept[2]);
  EXPECT[`${Q}-q4.c`] = String(S4_mst.best);
  const S4_reweigh = (key: string, w: number): Graph => ({ ...S4_U, edges: S4_U.edges.map((e) => (e.key === key ? { ...e, w } : e)) });
  ok(mstBrute(S4_reweigh("F-H", 6)).count === 1 && mstBrute(S4_reweigh("G-H", 8)).count === 1 && mstBrute(S4_reweigh("A-B", 10)).count === 2, "changing F–H or G–H makes the MST unique; changing A–B doesn't");
  EXPECT[`${Q}-q4.d`] = "F H";
  EXPECT[`${Q}-q4.e`] = sp(bfsOrder(S4_U, "E"));
  EXPECT[`${Q}-q4.f`] = sp(dfsStack(S4_U, "E"));
  ok(sp(bfsOrder(S4_U, "E")) === "E A D F G B H C" && sp(dfsStack(S4_U, "E")) === "E G H F B C D A", "24sp Q4e, f: the official BFS and DFS");
  ok(sp(dfsRec(S4_U, "E")) === "E A B C F H G D", "the recursive DFS (the misconception value) visits E A B C F H G D");
  // Q5: the directed graph
  const S4_D = G["f24sp-dir"];
  const S4_topo = topoOrders(S4_D);
  ok(S4_topo.length === 2 && S4_topo.every((o) => html.includes(sp(o))), `24sp Q5a: exactly the two official orders: ${S4_topo.map(sp).join(" / ")}`);
  EXPECT[`${Q}-q5.a`] = sp(S4_topo[0]);
  const S4_in = new Map(S4_D.nodes.map((n) => [n.id, S4_D.edges.filter((e) => e.v === n.id).length]));
  const S4_maxIn = Math.max(...S4_in.values());
  ok([...S4_in].filter(([, d]) => d === S4_maxIn).length === 1, "one node has the greatest in-degree");
  EXPECT[`${Q}-q5.b`] = [...S4_in].find(([, d]) => d === S4_maxIn)![0];
  EXPECT[`${Q}-q5.c`] = S4_D.edges.length < S4_D.nodes.length ** 2 / 4 ? "list" : "matrix";
  const S4_list = (u: string) => sp(Sim.neighbors(S4_D, u).map((x) => x.v));
  for (const u of "CDEG") EXPECT[`${Q}-q5.d${u}`] = S4_list(u);
  ok(S4_list("A") === "B" && S4_list("B") === "D" && S4_list("F") === "" && S4_list("H") === "", "the rest of the official adjacency list");
  replay("dijkstra", "f24sp-dir", "A");
  const S4_dj = pqRef(S4_D, "A", "sum");
  ok(!S4_dj.dist.has("C"), "C is never reached from A");
  EXPECT[`${Q}-q5.eC`] = "∞";
  for (const v of "BDEFGH") EXPECT[`${Q}-q5.e${v}`] = String(S4_dj.dist.get(v));
  EXPECT[`${Q}-q5.pF`] = S4_dj.prev.get("F")!;
  ok(["B:3:A", "D:13:B", "E:18:D", "F:18:D", "G:22:E", "H:25:G"].every((x) => { const [v, d, p] = x.split(":"); return String(S4_dj.dist.get(v)) === d && S4_dj.prev.get(v) === p; }), "24sp Q5e: the official table");
  EXPECT[`${Q}-q5.f`] = sp(S4_dj.order);
  const S4_path = (t: string) => { const p = [t]; while (S4_dj.prev.has(p[0])) p.unshift(S4_dj.prev.get(p[0])!); return sp(p); };
  EXPECT[`${Q}-q5.g`] = S4_path("F");
  ok(18 + 11 === 29, "F through E would cost 29");
  // Q6
  EXPECT[`${Q}-q6.rec`] = "ct2";
  // the official code, run: the AVL tree it builds from the examples
  type S4_Node = { key: number; height: number; left: S4_Node | null; right: S4_Node | null } | null;
  const S4_build = (arr: number[], lo: number, hi: number): S4_Node => { if (hi <= lo) return null; const mid = lo + Math.floor((hi - lo) / 2), l = S4_build(arr, lo, mid), r = S4_build(arr, mid + 1, hi); return { key: arr[mid], height: Math.max(-1, l?.height ?? -1, r?.height ?? -1) + 1, left: l, right: r }; };
  const S4_shape = (t: S4_Node): string => (!t ? "" : t.left || t.right ? `${t.key}(${S4_shape(t.left)},${S4_shape(t.right)})` : String(t.key));
  ok(S4_shape(S4_build([1, 2, 3, 4, 5, 6, 7], 0, 7)) === "4(2(1,3),6(5,7))" && S4_shape(S4_build([1, 2, 3, 4], 0, 4)) === "3(2(1,),4)" && S4_build([], 0, 0) === null, "24sp Q6: the official code builds the examples' trees");
  ok(html.includes('data-shape="4(2(1,3),6(5,7))"') && html.includes('data-shape="3(2(1,),4)"'), "the page draws those trees");
  // Q7: prefix sum of even-length string lengths
  const S4_words = ["My", "fav", "lecture", "this", "quarter", "is", "parallel", "prefix"], S4_vals = S4_words.map((w) => (w.length % 2 === 0 ? w.length : 0));
  const S4_sum = new Map<string, number>(), S4_from = new Map<string, number>();
  const S4_up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? S4_vals[lo] : S4_up(lo, (lo + hi) / 2) + S4_up((lo + hi) / 2, hi); S4_sum.set(`${lo}-${hi}`, v); return v; };
  const S4_down = (lo: number, hi: number, f: number) => { S4_from.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const mid = (lo + hi) / 2; S4_down(lo, mid, f); S4_down(mid, hi, f + S4_sum.get(`${lo}-${mid}`)!); };
  S4_up(0, 8); S4_down(0, 8, 0);
  const S4_out = S4_vals.map((x, i) => x + S4_from.get(`${i}-${i + 1}`)!);
  ok(sp(S4_out) === "2 2 2 6 6 8 16 22", "24sp Q7: the official output");
  ok([["0-4", 6, 0], ["4-8", 16, 6], ["0-2", 2, 0], ["2-4", 4, 2], ["4-6", 2, 6], ["6-8", 14, 8]].every(([k, s, f]) => S4_sum.get(String(k)) === s && S4_from.get(String(k)) === f), "24sp Q7: every inner node's sum and fromL");
  const S4_ex = ["hi", "my", "name", "seems", "to", "be", "Cookie", "Monster"].map((w) => (w.length % 2 ? 0 : w.length)); let S4_run = 0;
  ok(S4_ex.map((x) => (S4_run += x)).join(" ") === "2 4 8 8 10 12 18 18", "the question's own example");
  ok(S4_words.reduce((t, w) => t + w.length, 0) === 39, "counting every length gives 39 (the misconception value)");
  Object.assign(EXPECT, { [`${Q}-q7.root`]: String(S4_sum.get("0-8")), [`${Q}-q7.fl48`]: String(S4_from.get("4-8")), [`${Q}-q7.fl68`]: String(S4_from.get("6-8")), [`${Q}-q7.out`]: sp(S4_out), [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lsum" });
  // Q8, Q9
  Object.assign(EXPECT, { [`${Q}-q8.a1`]: "yes", [`${Q}-q8.a2`]: "no", [`${Q}-q8.a3`]: "no", [`${Q}-q8.b1`]: "yes", [`${Q}-q8.b2`]: "yes", [`${Q}-q8.b3`]: "yes" });
  Object.assign(EXPECT, { [`${Q}-q9.a`]: "nondeterministic polynomial", [`${Q}-q9.b`]: "inside", [`${Q}-q9.c`]: "NP-complete, NP", [`${Q}-q9.d`]: "NP, P", [`${Q}-q9.e`]: "neither" });
}

/* ---------------------------------------------------------------- 25au */
{
  const Q = "cse332-fin-25au";
  // Q1
  ok(2 ** 6 === 64 && 2 ** 7 - 1 === 127, "25au Q1e: height-6 binary heap holds 64..127 nodes");
  ok(Math.abs(amdahl(1 / 4, 9) - 3) < 1e-12, "25au Q1j: Amdahl with S=1/4, P=9 gives 3x");
  Object.assign(EXPECT, {
    [`${Q}-q1.a`]: "false", [`${Q}-q1.b`]: "tn1", [`${Q}-q1.c`]: "1", [`${Q}-q1.d`]: "n",
    [`${Q}-q1.e`]: "64", [`${Q}-q1.f`]: "8", [`${Q}-q1.g`]: "log n", [`${Q}-q1.h`]: "n log n",
    [`${Q}-q1.i`]: "ve", [`${Q}-q1.j`]: "3",
  });
  // Q2: double hashing
  {
    const keys = [71, 3, 6, 42, 13, 2];
    const H = doubleHash(keys, 10, (k) => k % 10, (k) => (k % 3) + 2);
    ok(H.t.join(",") === "2,71,42,3,,,6,,,13", "25au Q2a: official table 2, 71, 42, 3, _, _, 6, _, _, 13");
    for (const k of keys) EXPECT[`${Q}-q2.a${k}`] = String(H.at[k]);
    ok(linearAt(keys, 10, 13) === 4 && (2 + 4) % 10 === 6 && H.t[6] === 6, "25au Q2a misconceptions");
    Object.assign(EXPECT, { [`${Q}-q2.b`]: "6/10", [`${Q}-q2.c`]: "log n", [`${Q}-q2.d`]: "n" });
  }
  // Q3: Dijkstra from A
  {
    const D = G["f25au-dij"];
    replay("dijkstra", "f25au-dij", "A");
    const dj = pqRef(D, "A", "sum");
    for (const v of "BCDEFG") { EXPECT[`${Q}-q3.d${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q3.p${v}`] = dj.prev.get(v)!; }
    EXPECT[`${Q}-q3.b`] = sp(dj.order);
    const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
    EXPECT[`${Q}-q3.c`] = path("C");
    ok(sp(dj.order) === "A F G B D E C" && path("C") === "A F G D E C", "25au Q3: official order and path");
    ok(dj.decreased.get("C") === 1 && dj.decreased.get("D") === 1 && dj.decreased.get("E") === 1, "25au Q3: C, D, E each decrease once");
  }
  // Q4: Kruskal, Prim, BFS
  {
    const M = G["f25au-mst"];
    replay("kruskal", "f25au-mst");
    replay("prim", "f25au-mst", "A");
    const mb = mstBrute(M);
    ok(mb.best === 14 && mb.count === 1, "25au Q4: unique MST of weight 14");
    // Kruskal state right after processing C-Y (weight 2)
    const p = new Map(M.nodes.map((n) => [n.id, n.id])), f = (x: string): string => (p.get(x) === x ? x : f(p.get(x)!));
    for (const e of [...M.edges].sort((a, b) => a.w! - b.w!)) {
      const a = f(e.u), b = f(e.v);
      if (a !== b) p.set(a, b);
      if (e.key === "C-Y") break;
    }
    const sizes = new Map<string, number>();
    for (const n of M.nodes) { const r = f(n.id); sizes.set(r, (sizes.get(r) ?? 0) + 1); }
    EXPECT[`${Q}-q4.a1`] = String(sizes.size);
    EXPECT[`${Q}-q4.a2`] = String(Math.max(...sizes.values()));
    EXPECT[`${Q}-q4.b`] = String(mb.best);
    EXPECT[`${Q}-q4.c`] = mb.count === 1 ? "true" : "false";
    EXPECT[`${Q}-q4.d`] = sp(bfsOrder(M, "Z"));
    ok(sizes.size === 4 && Math.max(...sizes.values()) === 2 && EXPECT[`${Q}-q4.d`] === "Z X Y A C B", "25au Q4: official answers");
  }
  // Q5
  Object.assign(EXPECT, { [`${Q}-q5.a`]: "n^2", [`${Q}-q5.b`]: "true", [`${Q}-q5.c`]: "false", [`${Q}-q5.d`]: "false", [`${Q}-q5.e`]: "2t2n" });
  // Q6: verify FindRangeTask on exam's examples
  {
    const findRange = (a: number[]): number => {
      const go = (lo: number, hi: number): [number, number] => {
        if (hi - lo === 1) return [a[lo], a[lo]];
        const mid = lo + Math.floor((hi - lo) / 2), l = go(lo, mid), r = go(mid, hi);
        return [Math.min(l[0], r[0]), Math.max(l[1], r[1])];
      };
      const [mn, mx] = go(0, a.length);
      return mx - mn + 1;
    };
    ok(findRange([20, 3, 5, 10, 11, 100]) === 98 && findRange([99, 100, 100, -3, 99]) === 104, "25au Q6: FindRangeTask matches examples");
  }
  // Q7: parallel prefix count > 7
  {
    const runPP = (arr: number[]) => {
      const ones = arr.map((x) => (x > 7 ? 1 : 0)), cnt = new Map<string, number>(), fl = new Map<string, number>();
      const up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? ones[lo] : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); cnt.set(`${lo}-${hi}`, v); return v; };
      const down = (lo: number, hi: number, f: number) => { fl.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const m = (lo + hi) / 2; down(lo, m, f); down(m, hi, f + cnt.get(`${lo}-${m}`)!); };
      up(0, arr.length); down(0, arr.length, 0);
      return { cnt, fl, out: ones.map((x, i) => x + fl.get(`${i}-${i + 1}`)!) };
    };
    ok(sp(runPP([3, 7, 10, 13, 8, 7, -6, 12]).out) === "0 0 1 2 3 3 3 4", "25au Q7: prompt example");
    const r = runPP([8, 6, 30, 7, 3, -5, 8, 22]);
    ok(sp(r.out) === "1 1 2 2 2 2 3 4", "25au Q7: official output");
    ok([["0-8", 4, 0], ["0-4", 2, 0], ["4-8", 2, 2], ["0-2", 1, 0], ["2-4", 1, 1], ["4-6", 0, 2], ["6-8", 2, 2]].every(([k, c, f]) => r.cnt.get(String(k)) === c && r.fl.get(String(k)) === f), "25au Q7: every inner node");
    Object.assign(EXPECT, { [`${Q}-q7.root`]: String(r.cnt.get("0-8")), [`${Q}-q7.fl48`]: String(r.fl.get("4-8")), [`${Q}-q7.fl68`]: String(r.fl.get("6-8")), [`${Q}-q7.out`]: sp(r.out), [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lcount" });
  }
  // Q8, Q9
  Object.assign(EXPECT, { [`${Q}-q8.a1`]: "yes", [`${Q}-q8.a2`]: "yes", [`${Q}-q8.a3`]: "no", [`${Q}-q8.b1`]: "yes", [`${Q}-q8.b2`]: "no", [`${Q}-q8.b3`]: "yes" });
  {
    const snow = (n: number) => { let c = 0; for (let i = 0; i < n * n; i++) if (i % 5 === 0) c += i; return c; };
    const sled = (n: number): number => (n < 5 ? 0 : n + sled(n - 2));
    ok(Math.abs(snow(40) / snow(20) - 16) < 0.2 && Math.abs(sled(200) / sled(100) - 4) < 0.1, "25au Q9: snow ~ n^4, sled ~ n^2");
    Object.assign(EXPECT, { [`${Q}-q9.a`]: "n^4", [`${Q}-q9.b`]: "n^2" });
  }
}

/* ---------------------------------------------------------------- 25wi */
{
  const Q = "cse332-fin-25wi";
  // Q1, Q2
  {
    const T = (n: number): number => (n <= 1 ? 1 : 2 * T(n / 2) + 1);
    ok([1, 2, 4, 8, 16, 32, 64].every((n) => T(n) === 2 * n - 1), "25wi Q1b: T(N) = 2T(N/2) + 1 = 2N − 1 = O(N)");
    const par = (k: number) => Math.floor((k - 1) / 2);
    ok(Array.from({ length: 50 }, (_, i) => i).every((i) => par(par(4 * i + 3)) === i), "25wi Q1c: 4i + 3 is always a grandchild of i");
    ok(2 ** (7 + 1) - 1 === 255 && (7 * 6) / 2 === 21, "25wi Q1e (255) and Q2a (21)");
    ok(Math.abs(amdahl(1 / 5, 6) - 3) < 1e-12, "25wi Q2e: parallel fraction 4/5 gives 3x on 6 processors");
    Object.assign(EXPECT, {
      [`${Q}-q1.a`]: "true", [`${Q}-q1.b`]: "n", [`${Q}-q1.c`]: "true", [`${Q}-q1.d`]: "log n", [`${Q}-q1.e`]: "255",
      [`${Q}-q2.a`]: "21", [`${Q}-q2.b`]: "true", [`${Q}-q2.c`]: "n^2", [`${Q}-q2.d`]: "n", [`${Q}-q2.e`]: "4/5",
    });
  }
  // Q3: quadratic probing
  {
    const keys = [1, 5, 11, 25, 40, 50, 21, 37];
    const t: (number | null)[] = Array(10).fill(null), at: Record<number, number | null> = {};
    for (const k of keys) { at[k] = null; for (let i = 0; i < 10; i++) { const j = (k % 10 + i * i) % 10; if (t[j] === null) { t[j] = k; at[k] = j; break; } } }
    ok(t.join(",") === "40,1,11,,50,5,25,21,37,", "25wi Q3a: official table 40, 1, 11, _, 50, 5, 25, 21, 37, _");
    for (const k of [11, 25, 50, 21, 37]) EXPECT[`${Q}-q3.a${k}`] = String(at[k]);
    ok(linearAt(keys, 10, 50) === 3, "linear probing puts 50 at 3");
    Object.assign(EXPECT, { [`${Q}-q3.b`]: "8/10", [`${Q}-q3.c1`]: "2" });
  }
  // Q4: directed & undirected graphs
  {
    const D = G["f25wi-dir"];
    replay("dijkstra", "f25wi-dir", "s");
    const dj = pqRef(D, "s", "sum");
    for (const v of "abcdef") { EXPECT[`${Q}-q4.d${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q4.p${v}`] = dj.prev.get(v)!; }
    EXPECT[`${Q}-q4.b`] = sp(dj.order);
    const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
    EXPECT[`${Q}-q4.c`] = path("d");
    ok(sp(dj.order) === "s a b f e c d" && path("d") === "s a b e c d", "25wi Q4: Dijkstra order and path");
    ok(dj.dist.get("b") === 7 && dj.dist.get("f") === 7, "25wi Q4: b and f tie at 7");
    ok(topoOrders(D).length === 0, "25wi Q4d: directed graph has cycles, so no topological order");
    const reach = (from: string) => { const seen = new Set([from]), q = [from]; while (q.length) { const u = q.shift()!; for (const e of D.edges) if (e.u === u && !seen.has(e.v)) { seen.add(e.v); q.push(e.v); } } return seen; };
    EXPECT[`${Q}-q4.d`] = "none";
    EXPECT[`${Q}-q4.e`] = yn(D.nodes.every((n) => reach(n.id).size === D.nodes.length));
    ok(EXPECT[`${Q}-q4.e`] === "no" && !reach("a").has("s"), "25wi Q4e: not strongly connected");

    const U = G["f25wi-und"], mb = mstBrute(U);
    EXPECT[`${Q}-q4.g`] = String(mb.best);
    const kLast = new Set<string>();
    for (let i = 0; i < 3000; i++) kLast.add(kruskalLast(U));
    EXPECT[`${Q}-q4.f`] = [...kLast].sort().join(", ");
    ok(sp([...kLast].sort()) === "AB DG EG" && mb.best === 8, `25wi Q4f,g: last edges ${[...kLast].sort()}, MST cost ${mb.best}`);
    EXPECT[`${Q}-q4.h`] = sp(bfsOrder(U, "F"));
    ok(EXPECT[`${Q}-q4.h`] === "F C D G A B E", "25wi Q4h: BFS from F");
  }
  // Q5: verify FindzTask on examples
  {
    const findz = (a: string[]): [number, number] => {
      const go = (lo: number, hi: number): [number, number] => {
        if (hi - lo === 1) return a[lo][0] === "z" ? [1, a[lo].length] : [0, 0];
        const mid = lo + Math.floor((hi - lo) / 2), l = go(lo, mid), r = go(mid, hi);
        return [l[0] + r[0], Math.max(l[1], r[1])];
      };
      return go(0, a.length);
    };
    ok(sp(findz(["zoo", "zebra", "hope", "a", "zipper"])) === "3 6" && sp(findz(["zany", "is", "the", "zest"])) === "2 4" && sp(findz(["apple", "banana"])) === "0 0", "25wi Q5: FindzTask matches examples");
  }
  // Q6
  Object.assign(EXPECT, { [`${Q}-q6.a1`]: "yes", [`${Q}-q6.a2`]: "no", [`${Q}-q6.a3`]: "yes", [`${Q}-q6.b1`]: "yes", [`${Q}-q6.b2`]: "no", [`${Q}-q6.b3`]: "yes" });
  // Q7: parallel prefix count multiples of mult
  {
    const runPP = (arr: number[], mult: number) => {
      const ones = arr.map((x) => (x % mult === 0 ? 1 : 0)), cnt = new Map<string, number>(), fl = new Map<string, number>();
      const up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? ones[lo] : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); cnt.set(`${lo}-${hi}`, v); return v; };
      const down = (lo: number, hi: number, f: number) => { fl.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const m = (lo + hi) / 2; down(lo, m, f); down(m, hi, f + cnt.get(`${lo}-${m}`)!); };
      up(0, arr.length); down(0, arr.length, 0);
      return { cnt, fl, out: ones.map((x, i) => x + fl.get(`${i}-${i + 1}`)!) };
    };
    ok(sp(runPP([2, 12, 7, 3, 12, 5, -6, 0], 3).out) === "0 1 1 2 3 3 4 5", "25wi Q7: prompt example");
    const r = runPP([3, 8, 2, 6, 100, 4, 17, 4], 4);
    ok(sp(r.out) === "0 1 1 1 2 3 3 4", "25wi Q7: official output");
    ok([["0-8", 4, 0], ["0-4", 1, 0], ["4-8", 3, 1], ["0-2", 1, 0], ["2-4", 0, 1], ["4-6", 2, 1], ["6-8", 1, 3]].every(([k, c, f]) => r.cnt.get(String(k)) === c && r.fl.get(String(k)) === f), "25wi Q7: every inner node");
    Object.assign(EXPECT, { [`${Q}-q7.root`]: String(r.cnt.get("0-8")), [`${Q}-q7.fl48`]: String(r.fl.get("4-8")), [`${Q}-q7.fl68`]: String(r.fl.get("6-8")), [`${Q}-q7.out`]: sp(r.out), [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lcount" });
  }
  // Q8, Q9
  {
    const partitions = (n: number): number => (n <= 1 ? 0 : 1 + partitions(n - 1));
    ok(partitions(10) === 9 && partitions(50) === 49, "25wi Q8a: always-max pivot partitions N − 1 = O(N) times");
    const fun = (n: number) => { let c = 0; for (let k = n; k > 0; k = Math.floor(k / 2)) for (let j = n; j > 0; j--) c++; return c; };
    ok([8, 16, 32, 64].every((n) => fun(n) === n * (Math.log2(n) + 1)), "25wi Q9b: fun(n) = n(log₂ n + 1) = O(n log n)");
    Object.assign(EXPECT, { [`${Q}-q8.a`]: "n", [`${Q}-q8.b`]: "true", [`${Q}-q8.c`]: "2t2n", [`${Q}-q8.d1`]: "omega", [`${Q}-q8.d2`]: "n log n", [`${Q}-q9.a1`]: "c1", [`${Q}-q9.a2`]: "t23n", [`${Q}-q9.b`]: "n log n" });
  }
}

/* ---------------------------------------------------------------- Mock 1 */
{
  const Q = "cse332-fin-m1";
  // Q1, Q2
  {
    const T = (n: number): number => (n <= 1 ? 1 : 4 * T(n / 2) + n);
    ok([1, 2, 4, 8, 16, 32].every((n) => T(n) === 2 * n * n - n), "m1 Q1b: T(N) = 4T(N/2) + N = 2N² − N = O(N²)");
    const par1 = (k: number) => Math.floor(k / 2);
    ok(Array.from({ length: 50 }, (_, idx) => idx + 1).every((i) => par1(par1(4 * i + 2)) === i), "m1 Q1c: 1-indexed 4i + 2 is always a grandchild of i");
    ok(2 ** (5 + 1) - 1 === 63 && 6 * 5 === 30, "m1 Q1e: max BST height 5 = 63; Q2a: 6*5=30");
    ok(Math.abs(amdahl(3 / 8, 5) - 2) < 1e-12, "m1 Q2e: parallel fraction 5/8 gives 2x on 5 processors");
    Object.assign(EXPECT, {
      [`${Q}-q1.a`]: "true", [`${Q}-q1.b`]: "n^2", [`${Q}-q1.c`]: "true", [`${Q}-q1.d`]: "1", [`${Q}-q1.e`]: "63",
      [`${Q}-q2.a`]: "30", [`${Q}-q2.b`]: "false", [`${Q}-q2.c`]: "n", [`${Q}-q2.d`]: "n", [`${Q}-q2.e`]: "5/8",
    });
  }
  // Q3: double hashing with cycle failure on 26
  {
    const keys = [12, 22, 6, 42, 18, 32, 26];
    const H = doubleHash(keys, 10, (k) => k % 10, (k) => (k % 3) + 2);
    ok(H.t.join(",") === "32,,12,,42,22,6,,18," && H.at[26] === null, "m1 Q3a: 26 fails to insert");
    for (const k of [22, 42, 32]) EXPECT[`${Q}-q3.a${k}`] = String(H.at[k]);
    EXPECT[`${Q}-q3.a26`] = "none";
    ok(linearAt(keys, 10, 22) === 3 && (2 + 4) % 10 === 6 && H.t[6] === 6, "m1 Q3a misconceptions");
    Object.assign(EXPECT, { [`${Q}-q3.b`]: "6/10", [`${Q}-q3.c1`]: "yes" });
  }
  // Q4: directed & undirected graphs
  {
    const D = G["fmock1-dir"];
    replay("dijkstra", "fmock1-dir", "A");
    const dj = pqRef(D, "A", "sum");
    for (const v of "BCDEFG") { EXPECT[`${Q}-q4.d${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q4.p${v}`] = dj.prev.get(v)!; }
    EXPECT[`${Q}-q4.b`] = sp(dj.order);
    const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
    EXPECT[`${Q}-q4.c`] = path("E");
    ok(sp(dj.order) === "A F D B C G E" && path("E") === "A D B G E", "m1 Q4: Dijkstra order and path");
    ok(dj.dist.get("C") === 9 && dj.dist.get("G") === 9, "m1 Q4: C and G tie at 9");
    const reach = (from: string, und = false) => {
      const seen = new Set([from]), q = [from];
      while (q.length) {
        const u = q.shift()!;
        for (const e of D.edges) {
          if (e.u === u && !seen.has(e.v)) { seen.add(e.v); q.push(e.v); }
          if (und && e.v === u && !seen.has(e.u)) { seen.add(e.u); q.push(e.u); }
        }
      }
      return seen;
    };
    EXPECT[`${Q}-q4.d1`] = yn(reach("A", true).size === D.nodes.length);
    EXPECT[`${Q}-q4.d2`] = yn(D.nodes.every((n) => reach(n.id).size === D.nodes.length));
    // Part e: adding G->C:-5 keeps DAG acyclic, true dist(C)=4, Dijkstra returns 9
    const Dneg: Graph = { ...D, edges: [...D.edges, { u: "G", v: "C", w: -5, key: "G>C", bend: 0, directed: true }] };
    const djNeg = pqRef(Dneg, "A", "sum");
    ok(djNeg.dist.get("C") === 9 && djNeg.dist.get("G")! - 5 === 4, "m1 Q4e: Dijkstra freezes C at 9, missing G->C (-5) = 4");
    EXPECT[`${Q}-q4.e1`] = "no";

    const U = G["fmock1-und"], mb = mstBrute(U);
    EXPECT[`${Q}-q4.g`] = String(mb.best);
    const kLast = new Set<string>();
    for (let i = 0; i < 3000; i++) kLast.add(kruskalLast(U));
    EXPECT[`${Q}-q4.f`] = [...kLast].sort().join(", ");
    ok(sp([...kLast].sort()) === "BC BE FG" && mb.best === 10, `m1 Q4f,g: last edges ${[...kLast].sort()}, MST cost ${mb.best}`);
    EXPECT[`${Q}-q4.h`] = sp(bfsOrder(U, "F"));
    ok(EXPECT[`${Q}-q4.h`] === "F A D G B E C", "m1 Q4h: BFS from F");
  }
  // Q5: verify AboveTask on examples
  {
    const avgAbove = (a: number[], k: number): number => {
      const go = (lo: number, hi: number): [number, number] => {
        if (hi - lo === 1) return a[lo] > k ? [a[lo], 1] : [0, 0];
        const mid = lo + Math.floor((hi - lo) / 2), l = go(lo, mid), r = go(mid, hi);
        return [l[0] + r[0], l[1] + r[1]];
      };
      const [s, c] = go(0, a.length);
      return c === 0 ? 0 : s / c;
    };
    ok(avgAbove([4, 12, 7, 15, 3, 18], 10) === 15 && avgAbove([2, 5, 1], 10) === 0, "m1 Q5: AboveTask matches examples");
  }
  // Q6
  Object.assign(EXPECT, { [`${Q}-q6.a1`]: "yes", [`${Q}-q6.a2`]: "no", [`${Q}-q6.a3`]: "no", [`${Q}-q6.b1`]: "yes", [`${Q}-q6.b2`]: "no", [`${Q}-q6.b3`]: "yes" });
  // Q7: parallel prefix sum of negative numbers
  {
    const runPP = (arr: number[]) => {
      const vals = arr.map((x) => (x < 0 ? x : 0)), sum = new Map<string, number>(), fl = new Map<string, number>();
      const up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? vals[lo] : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); sum.set(`${lo}-${hi}`, v); return v; };
      const down = (lo: number, hi: number, f: number) => { fl.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const m = (lo + hi) / 2; down(lo, m, f); down(m, hi, f + sum.get(`${lo}-${m}`)!); };
      up(0, arr.length); down(0, arr.length, 0);
      return { sum, fl, out: vals.map((x, i) => x + fl.get(`${i}-${i + 1}`)!) };
    };
    ok(sp(runPP([-3, 5, -2, 0, 8, -4, 1, -6]).out) === "-3 -3 -5 -5 -5 -9 -9 -15", "m1 Q7: prompt example");
    const r = runPP([4, -6, 3, -2, -5, 9, 0, -4]);
    ok(sp(r.out) === "0 -6 -6 -8 -13 -13 -13 -17", "m1 Q7: official output");
    ok([["0-8", -17, 0], ["0-4", -8, 0], ["4-8", -9, -8], ["0-2", -6, 0], ["2-4", -2, -6], ["4-6", -5, -8], ["6-8", -4, -13]].every(([k, s, f]) => r.sum.get(String(k)) === s && r.fl.get(String(k)) === f), "m1 Q7: every inner node");
    ok([4, -6, 3, -2, -5, 9, 0, -4].reduce((a, b) => a + b, 0) === -1, "m1 Q7: sum of all entries is -1 (misconception value)");
    Object.assign(EXPECT, { [`${Q}-q7.root`]: String(r.sum.get("0-8")), [`${Q}-q7.fl48`]: String(r.fl.get("4-8")), [`${Q}-q7.fl68`]: String(r.fl.get("6-8")), [`${Q}-q7.out`]: sp(r.out), [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lsum" });
  }
  // Q8, Q9
  {
    const hail = (n: number) => { let s = 0; for (let i = 1; i < n; i *= 2) for (let j = 0; j < i; j++) s++; return s; };
    ok([8, 16, 32, 64, 128].every((n) => hail(n) === n - 1), "m1 Q9b: hail(2^k) = 2^k − 1 = O(n)");
    Object.assign(EXPECT, { [`${Q}-q8.a1`]: "n", [`${Q}-q8.b1`]: "true", [`${Q}-q8.b2`]: "false", [`${Q}-q8.c`]: "n", [`${Q}-q8.d`]: "tn1n", [`${Q}-q9.a1`]: "c1", [`${Q}-q9.a2`]: "3t2n2", [`${Q}-q9.b`]: "n" });
  }
}

/* ---------------------------------------------------------------- Mock 2 */
{
  const Q = "cse332-fin-m2";
  // Q1
  {
    const T = (n: number): number => (n <= 1 ? 1 : T(n / 2) + n);
    ok([1, 2, 4, 8, 16, 32, 64].every((n) => T(n) === 2 * n - 1), "m2 Q1b: T(N) = T(N/2) + N = 2N − 1 = O(N)");
    ok(avlMin(4) === 12 && 4 + 1 === 5 && 2 ** 5 - 1 === 31 && 2 ** 4 === 16, "m2 Q1c: fewest AVL nodes at height 4 is 12; chain 5, full 31, smallest heap 16");
    // Q1c by brute force: every AVL shape of height ≤ 4, by (height → fewest nodes)
    const fewest = new Map<number, number>([[-1, 0]]);
    for (let h = 0; h <= 4; h++) { let best = Infinity; for (const hl of [h - 1, h - 2]) for (const hr of [h - 1, h - 2]) if (Math.max(hl, hr) === h - 1 && fewest.has(hl) && fewest.has(hr)) best = Math.min(best, 1 + fewest.get(hl)! + fewest.get(hr)!); fewest.set(h, best); }
    ok(fewest.get(4) === 12, `m2 Q1c: smallest AVL tree of height 4 by search has ${fewest.get(4)} nodes`);
    // Q1d: in a min heap the maximum can sit at any leaf, so all ~N/2 leaves must be checked
    const N = 15, leaves = Array.from({ length: N }, (_, i) => i).filter((i) => 2 * i + 1 >= N);
    const heapWithMaxAt = (leaf: number) => { const a = Array.from({ length: N }, (_, i) => i + 1); a[leaf] = 1000; return a; };
    ok(leaves.length === 8 && leaves.every((leaf) => { const a = heapWithMaxAt(leaf); return a.every((x, i) => i === 0 || a[Math.floor((i - 1) / 2)] <= x) && a.indexOf(Math.max(...a)) === leaf; }), "m2 Q1d: a valid min heap of 15 can hold its maximum at any of its 8 leaves");
    // Q1e: random AVL inserts never need more than one (single or double) rotation
    type AV = { k: number; h: number; l: AV | null; r: AV | null } | null;
    const ht = (t: AV) => (t ? t.h : -1), fix = (t: NonNullable<AV>) => { t.h = 1 + Math.max(ht(t.l), ht(t.r)); return t; };
    const rotR = (t: NonNullable<AV>) => { const l = t.l!; t.l = l.r; l.r = fix(t); return fix(l); };
    const rotL = (t: NonNullable<AV>) => { const r = t.r!; t.r = r.l; r.l = fix(t); return fix(r); };
    let rotations = 0;
    const ins = (t: AV, k: number): NonNullable<AV> => {
      if (!t) return { k, h: 0, l: null, r: null };
      if (k < t.k) t.l = ins(t.l, k); else t.r = ins(t.r, k);
      fix(t);
      const bal = ht(t.l) - ht(t.r);
      if (bal > 1) { rotations++; if (k > t.l!.k) t.l = rotL(t.l!); return rotR(t); }
      if (bal < -1) { rotations++; if (k < t.r!.k) t.r = rotR(t.r!); return rotL(t); }
      return t;
    };
    let worst = 0, root: AV = null;
    const keys = shuffle(Array.from({ length: 3000 }, (_, i) => i)).concat(Array.from({ length: 500 }, (_, i) => 10000 + i));
    for (const k of keys) { rotations = 0; root = ins(root, k); worst = Math.max(worst, rotations); }
    ok(worst === 1, `m2 Q1e: over ${keys.length} AVL inserts, at most ${worst} rotation per insert`);
    // a: a worst case of Ω(N log N) says nothing about the best case: insertion sort's comparisons on sorted vs reversed input
    const insCmp = (a: number[]) => { const b = a.slice(); let c = 0; for (let i = 1; i < b.length; i++) for (let j = i; j > 0; j--) { c++; if (b[j] < b[j - 1]) [b[j], b[j - 1]] = [b[j - 1], b[j]]; else break; } return c; };
    const n1 = 512, best1 = insCmp(Array.from({ length: n1 }, (_, i) => i)), worst1 = insCmp(Array.from({ length: n1 }, (_, i) => n1 - i));
    ok(best1 === n1 - 1 && worst1 === (n1 * (n1 - 1)) / 2 && worst1 > n1 * Math.log2(n1) && best1 < n1 * Math.log2(n1) / 4, `m2 Q1a: insertion sort on ${n1}: best ${best1} comparisons (O(N)), worst ${worst1} (Ω(N log N))`);
    Object.assign(EXPECT, { [`${Q}-q1.a`]: "false", [`${Q}-q1.b`]: "n", [`${Q}-q1.c`]: String(fewest.get(4)), [`${Q}-q1.d`]: "n", [`${Q}-q1.e`]: worst === 1 ? "true" : "false" });
  }
  // Q2
  {
    // a: brute force over every directed graph on 4 vertices: the fewest edges for strong connectivity is 4 = n
    const strong = (n: number, es: [number, number][]) => Array.from({ length: n }, (_, s) => { const seen = new Set([s]), q = [s]; while (q.length) { const u = q.shift()!; for (const [a, b] of es) if (a === u && !seen.has(b)) { seen.add(b); q.push(b); } } return seen.size === n; }).every(Boolean);
    const all4: [number, number][] = []; for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) if (a !== b) all4.push([a, b]);
    let min4 = Infinity; for (let m = 0; m < 1 << all4.length; m++) { const es = all4.filter((_, i) => m & (1 << i)); if (es.length < min4 && strong(4, es)) min4 = es.length; }
    const cyc7: [number, number][] = Array.from({ length: 7 }, (_, i) => [i, (i + 1) % 7]);
    ok(min4 === 4 && strong(7, cyc7) && !strong(7, cyc7.slice(1)), "m2 Q2a: fewest edges is n (brute force n = 4; a 7-cycle works; 6 edges leave a vertex with no way out)");
    // b: worst case, all N keys in one AVL tree: Σ log i = log N! = Θ(N log N)
    const logFact = (n: number) => Array.from({ length: n }, (_, i) => Math.log2(i + 1)).reduce((a, b) => a + b, 0);
    ok([1e3, 1e4, 1e5].every((n) => logFact(n) / (n * Math.log2(n)) > 0.85 && logFact(n) / (n * Math.log2(n)) < 1), "m2 Q2b: log₂ N! / (N log₂ N) → 1");
    // c: distinct weights → one MST, checked on random graphs
    let uniq = true;
    for (let t = 0; t < 40; t++) {
      const ids = "ABCDEF".split(""), ws = shuffle(Array.from({ length: 15 }, (_, i) => i + 1)); let wi = 0;
      const edges = ids.flatMap((u, i) => ids.slice(i + 1).filter(() => rnd() < 0.7).map((v) => ({ u, v, w: ws[wi++], key: `${u}-${v}`, bend: 0, directed: false })));
      const g: Graph = { name: "rand", directed: false, nodes: ids.map((id) => ({ id, x: 0, y: 0 })), edges };
      if (bfsOrder(g, "A").length === ids.length && mstBrute(g).count !== 1) uniq = false;
    }
    ok(uniq, "m2 Q2c: random connected graphs with distinct weights each have exactly one MST");
    // d: left.fork(); left.join(); right.compute(); runs the halves one after the other: span 2T(N/2) + 1 = 2N − 1
    const spanJoinFirst = (n: number): number => (n <= 1 ? 1 : spanJoinFirst(n / 2) + spanJoinFirst(n / 2) + 1);
    const spanCorrect = (n: number): number => (n <= 1 ? 1 : Math.max(spanCorrect(n / 2), spanCorrect(n / 2)) + 1);
    ok([2, 16, 1024].every((n) => spanJoinFirst(n) === 2 * n - 1 && spanCorrect(n) === Math.log2(n) + 1), "m2 Q2d: join before compute gives span 2N − 1 = O(N); the right order gives log₂ N + 1");
    // e: Amdahl's law backwards
    ok(Math.abs(amdahl(0.2, 16) - 4) < 1e-12 && amdahl(0.2, 15) < 4 && amdahl(0.2, 4) < 4 && amdahl(0.2, 5) < 4 && amdahl(0.2, 1e12) < 5, "m2 Q2e: 16 processors give exactly 4x; 15, 5 and 4 fall short");
    const P = Array.from({ length: 100 }, (_, i) => i + 1).find((p) => amdahl(0.2, p) >= 4 - 1e-12)!;
    Object.assign(EXPECT, { [`${Q}-q2.a`]: String(cyc7.length), [`${Q}-q2.b`]: "n log n", [`${Q}-q2.c`]: uniq ? "true" : "false", [`${Q}-q2.d`]: "n", [`${Q}-q2.e`]: String(P) });
  }
  // Q3: quadratic probing with a key that never finds a slot, then one more key after it
  {
    const keys = [13, 24, 33, 17, 43, 23, 53, 30];
    const t: (number | null)[] = Array(10).fill(null), at: Record<number, number | null> = {};
    for (const k of keys) { at[k] = null; for (let i = 0; i < 10; i++) { const j = (k % 10 + i * i) % 10; if (t[j] === null) { t[j] = k; at[k] = j; break; } } }
    ok(t.join(",") === "30,,43,13,24,,,33,17,23" && at[53] === null && at[30] === 0, "m2 Q3a: official table 30, _, 43, 13, 24, _, _, 33, 17, 23; 53 fails, then 30 lands at 0");
    const probes53 = new Set(Array.from({ length: 100 }, (_, i) => (3 + i * i) % 10));
    ok(sp([...probes53].sort((a, b) => a - b)) === "2 3 4 7 8 9" && [0, 1, 5, 6].every((j) => (t[j] === null || t[j] === 30) && !probes53.has(j)), "m2 Q3a: 53's probes only ever visit 3, 4, 7, 2, 9, 8 and miss 0, 1, 5, 6 (empty when 53 tries; 30 fills 0 later)");
    for (const k of [33, 17, 43, 23]) EXPECT[`${Q}-q3.a${k}`] = String(at[k]);
    EXPECT[`${Q}-q3.a53`] = "none";
    ok(linearAt(keys, 10, 33) === 5 && linearAt(keys, 10, 43) === 6, "m2 Q3a: linear probing would put 33 at 5 and 43 at 6");
    const tableBefore43 = [null, null, null, 13, 24, null, null, 33, 17, null];
    let lin43 = 3; while (tableBefore43[lin43] !== null) lin43 = (lin43 + 1) % 10;
    ok(lin43 === 5, "m2 Q3a: stepping linearly from 3 in the correct table would put 43 at 5");
    const placed = t.filter((x) => x !== null).length;
    EXPECT[`${Q}-q3.b`] = `${placed}/10`;
    ok(placed === 7 && keys.length === 8, "m2 Q3b: 7 of 8 keys placed (8/10 is the misconception)");
    // c: lazy-delete 33, then find(23)
    const lazy: (number | "DEL" | null)[] = t.map((x) => (x === 33 ? "DEL" : x));
    const find = (k: number, stopAtDeleted: boolean) => { let n = 0; for (let i = 0; i < 10; i++) { const j = (k % 10 + i * i) % 10, v = lazy[j]; n++; if (v === null || (stopAtDeleted && v === "DEL")) return { n, found: false }; if (v === k) return { n, found: true }; } return { n, found: false }; };
    const f23 = find(23, false), stop = find(23, true);
    ok(f23.found && f23.n === 5 && !stop.found && stop.n === 3, "m2 Q3c: find(23) inspects 3, 4, 7, 2, 9 = 5 slots; stopping at the deleted slot gives up after 3");
    const q3at = html.indexOf('id="m2-q3"');
    ok(!html.slice(q3at, html.indexOf('data-part="c1"', q3at)).includes("slot 7"), "m2 Q3c: the prompt doesn't name the deleted slot");
    EXPECT[`${Q}-q3.c1`] = String(f23.n);
    // d, e: Java's String.hashCode, run on equal books from different years
    const jhash = (s: string) => { let h = 0; for (const ch of s) h = (Math.imul(h, 31) + ch.charCodeAt(0)) | 0; return h; };
    type Book = { title: string; author: string; year: number };
    const codes: Record<string, (b: Book) => number> = {
      i: () => 42, ii: (b) => (jhash(b.title) + b.year) | 0, iii: (b) => b.title.length, iv: (b) => (Math.imul(31, jhash(b.title)) + jhash(b.author)) | 0,
    };
    const titles = ["Dune", "Emma", "Beloved", "Ulysses", "Middlemarch", "Hamlet", "Persuasion", "Invisible Man", "Kindred", "Watership Down", "Neuromancer", "Gilead"];
    const authors = ["Herbert", "Austen", "Morrison", "Joyce", "Eliot", "Butler"];
    const books: Book[] = titles.flatMap((title, i) => authors.slice(0, 3).map((author, j) => ({ title, author, year: 1900 + 7 * i + j })));
    const valid = (f: (b: Book) => number) => books.every((b) => f(b) === f({ ...b, year: b.year + 13 }));
    const dPart: Record<string, string> = { i: "d1", ii: "d2", iii: "d3", iv: "d4" };
    for (const [name, f] of Object.entries(codes)) EXPECT[`${Q}-q3.${dPart[name]}`] = valid(f) ? "valid" : "invalid";
    ok(EXPECT[`${Q}-q3.d1`] === "valid" && EXPECT[`${Q}-q3.d2`] === "invalid" && EXPECT[`${Q}-q3.d3`] === "valid" && EXPECT[`${Q}-q3.d4`] === "valid", "m2 Q3d: i, iii, iv valid; ii (uses year) invalid");
    const collisions = (f: (b: Book) => number) => { const c = new Map<number, number>(); for (const b of books) c.set(f(b), (c.get(f(b)) ?? 0) + 1); return [...c.values()].reduce((s, n) => s + (n * (n - 1)) / 2, 0); };
    const ranked = ["i", "iii", "iv"].sort((a, b) => collisions(codes[b]) - collisions(codes[a]));
    ok(collisions(codes.i) > collisions(codes.iii) && collisions(codes.iii) > collisions(codes.iv), `m2 Q3e: collisions i ${collisions(codes.i)} > iii ${collisions(codes.iii)} > iv ${collisions(codes.iv)}`);
    EXPECT[`${Q}-q3.e`] = ranked[0];
  }
  // Q4: the directed graph
  {
    const D = G["fmock2-dir"];
    ok(D.nodes.length === 7 && D.edges.length === 14, "m2 Q4: directed graph has 7 vertices and 14 edges");
    replay("dijkstra", "fmock2-dir", "A");
    const dj = pqRef(D, "A", "sum"), bf = bellmanFord(D, "A");
    ok(!dj.dist.has("C") && bf.get("C") === Infinity, "m2 Q4a: C is never reached from A (no edge enters C)");
    EXPECT[`${Q}-q4.dC`] = "∞";
    EXPECT[`${Q}-q4.pC`] = "-";
    ok(D.edges.some((e) => e.u === "C" && e.v === "A" && e.w === 3), "m2 Q4a: following C → A backwards would give C distance 3 (the misconception)");
    for (const v of "BDEFG") { EXPECT[`${Q}-q4.d${v}`] = String(dj.dist.get(v)); EXPECT[`${Q}-q4.p${v}`] = dj.prev.get(v)!; ok(dj.dist.get(v) === bf.get(v), `m2 Q4a: ${v}'s distance ${dj.dist.get(v)} is the true least cost`); }
    ok(["B:5:G", "D:8:B", "E:8:G", "F:10:E", "G:2:A"].every((x) => { const [v, d, p] = x.split(":"); return String(dj.dist.get(v)) === d && dj.prev.get(v) === p; }), "m2 Q4a: the official table");
    // the misconception values: every earlier distance and predecessor each node had
    const history = (() => {
      const A = adj(D), dist = new Map([["A", 0]]), prev = new Map<string, string>(), done = new Set<string>(), seen = new Map<string, string[]>();
      for (;;) {
        const open = [...dist.keys()].filter((v) => !done.has(v)).sort((a, b) => dist.get(a)! - dist.get(b)! || a.localeCompare(b));
        if (!open.length) break;
        const u = open[0]; done.add(u);
        for (const [v, w] of A.get(u)!) if (!done.has(v) && (!dist.has(v) || dist.get(u)! + w < dist.get(v)!)) { dist.set(v, dist.get(u)! + w); prev.set(v, u); seen.set(v, [...(seen.get(v) ?? []), `${dist.get(v)}:${u}`]); }
      }
      return seen;
    })();
    ok(sp(history.get("B")!) === "6:A 5:G" && sp(history.get("D")!) === "11:A 9:G 8:B" && sp(history.get("F")!) === "17:B 14:D 10:E" && sp(history.get("E")!) === "8:G", `m2 Q4a: B ${history.get("B")}, D ${history.get("D")}, F ${history.get("F")}, E ${history.get("E")}`);
    EXPECT[`${Q}-q4.b`] = sp(dj.order);
    ok(sp(dj.order) === "A G B D E F" && dj.dist.get("D") === dj.dist.get("E"), "m2 Q4b: D and E tie at 8; D goes first");
    const path = (t: string) => { const p = [t]; while (dj.prev.has(p[0])) p.unshift(dj.prev.get(p[0])!); return sp(p); };
    EXPECT[`${Q}-q4.c`] = path("F");
    const cKey: AnswerSpec = { type: "text", answer: html.match(/data-part="c" data-grader="text" data-answer="(A G E F[^"]*)"/)![1].replace(/&gt;/g, ">") };
    ok(["A -> G -> E -> F", "A->G->E->F", "A → G → E → F", "A, G, E, F"].every((x) => Grader.grade(cKey, x).status === "correct"), "m2 Q4c: arrow notation is accepted");
    const bfsPath = bfsRef(D, "A");
    ok(path("F") === "A G E F" && sp([bfsPath.prev.get(bfsPath.prev.get("F")!)!, bfsPath.prev.get("F")!, "F"]) === "A B F" && 6 + 12 === 18, "m2 Q4c: A G E F costs 10; the fewest-edge path A B F costs 18");
    // d: +5 on every edge can change the shortest path
    const tri: Graph = { name: "plus5", directed: true, nodes: ["s", "x", "t"].map((id) => ({ id, x: 0, y: 0 })), edges: [["s", "x", 2], ["x", "t", 2], ["s", "t", 6]].map(([u, v, w]) => ({ u: String(u), v: String(v), w: Number(w), key: `${u}>${v}`, bend: 0, directed: true })) };
    const plus5 = (g: Graph): Graph => ({ ...g, edges: g.edges.map((e) => ({ ...e, w: (e.w ?? 1) + 5 })) });
    const before = pqRef(tri, "s", "sum"), after = pqRef(plus5(tri), "s", "sum");
    ok(before.prev.get("t") === "x" && before.dist.get("t") === 4 && after.prev.get("t") === "s" && after.dist.get("t") === 11, "m2 Q4d: s→x→t (4) beats s→t (6), but after +5 s→t (11) beats s→x→t (14)");
    const dPlus = pqRef(plus5(D), "A", "sum");
    ok(dj.prev.get("B") === "G" && dj.dist.get("B") === 5 && dPlus.prev.get("B") === "A" && dPlus.dist.get("B") === 11, "m2 Q4d: on the graph itself, A→G→B (5) beats A→B (6), but after +5 A→B (11) beats A→G→B (15)");
    EXPECT[`${Q}-q4.d1`] = "no";
  }
  // Q4: the undirected graph
  {
    const U = G["fmock2-und"], mb = mstBrute(U);
    ok(U.nodes.length === 7 && U.edges.length === 12, "m2 Q4: undirected graph has 7 vertices and 12 edges");
    replay("prim", "fmock2-und", "A");
    replay("kruskal", "fmock2-und");
    const pLast = new Set<string>(), kLast = new Set<string>();
    for (let i = 0; i < 3000; i++) { pLast.add(primLast(U, "A")); kLast.add(kruskalLast(U)); }
    EXPECT[`${Q}-q4.e`] = [...pLast].sort().join(", ");
    ok(sp([...pLast].sort()) === "CF CG FG" && sp([...kLast].sort()) === "BC EF", `m2 Q4e: Prim's from A ends on ${[...pLast].sort()}; Kruskal's ends on ${[...kLast].sort()}`);
    EXPECT[`${Q}-q4.f`] = String(mb.best);
    EXPECT[`${Q}-q4.g`] = [...kLast].sort().join(", ");
    ok(mb.best === 12 && mb.count === 6, `m2 Q4f: MST cost ${mb.best} (${mb.count} different MSTs)`);
    ok([...pLast].every((e) => !kLast.has(e)), "m2 Q4e, g: Prim's and Kruskal's possible last edges are disjoint");
    // the edge keys accept hyphens, en dashes and either vertex order
    const eKey = KEYS[`${Q}-q4.e`], gKey = KEYS[`${Q}-q4.g`];
    ok(["C-F, C-G, F-G", "FC, GC, GF", "f–c, g-c, FG", "CF CG FG"].every((x) => Grader.grade(eKey, x).status === "correct") && Grader.grade(eKey, "C-F, C-G").status !== "correct", "m2 Q4e: hyphenated and reversed edge names grade correct; a partial set doesn't");
    ok(["B-C, E-F", "CB, FE", "e–f, c-b"].every((x) => Grader.grade(gKey, x).status === "correct") && Grader.grade(gKey, "B-C, E-F, C-F").status !== "correct", "m2 Q4g: hyphenated and reversed edge names grade correct; an extra edge doesn't");
    ok(Object.keys(eKey.aliases ?? {}).length === 12 * 5 && !/[A-Z]/.test(Object.values(eKey.aliases ?? {}).join("")), "m2 Q4e, g: 5 aliases for each of the 12 edges, all lowercase");
    EXPECT[`${Q}-q4.h`] = sp(dfsRec(U, "F"));
    ok(sp(dfsRec(U, "F")) === "F C B A D E G" && sp(dfsRef(U, "F").visit) === "F C B A D E G", "m2 Q4h: recursive DFS from F");
    ok(sp(adj(U).get("E")!.map(([v]) => v)) === "A B D F", "m2 Q4h: E's neighbors A, B, D, F are all visited when DFS reaches E, so it backtracks to D");
    ok(sp(bfsOrder(U, "F")) === "F C E G B A D" && sp(dfsStack(U, "F")) === "F G D B A E C", "m2 Q4h misconceptions: BFS F C E G B A D; stack DFS F G D B A E C");
  }
  // Q5: IsSortedTask, run on the examples and on random arrays against a sequential scan
  {
    type Res = { sorted: boolean; first: number; last: number };
    const task = (a: number[], boundary = true) => {
      const go = (lo: number, hi: number): Res => {
        if (hi - lo === 1) return { sorted: true, first: a[lo], last: a[lo] };
        const mid = lo + Math.floor((hi - lo) / 2), l = go(lo, mid), r = go(mid, hi);
        return { sorted: l.sorted && r.sorted && (!boundary || l.last <= r.first), first: l.first, last: r.last };
      };
      return go(0, a.length).sorted;
    };
    const seq = (a: number[]) => a.every((x, i) => i === 0 || a[i - 1] <= x);
    ok(task([1, 3, 3, 7, 9]) && !task([4, 2, 5, 8]) && !task([1, 5, 3, 6]) && task([42]), "m2 Q5: IsSortedTask matches all four examples");
    ok(task([1, 5, 3, 6], false), "m2 Q5: without the boundary check, {1, 5, 3, 6} would wrongly return true");
    let agree = true;
    for (let t = 0; t < 2000; t++) { const n = 1 + Math.floor(rnd() * 12), a = Array.from({ length: n }, () => Math.floor(rnd() * 6)); if (rnd() < 0.5) a.sort((x, y) => x - y); if (task(a) !== seq(a)) agree = false; }
    ok(agree, "m2 Q5: IsSortedTask agrees with a sequential scan on 2000 random arrays");
  }
  // Q6: the answers follow from the line-by-line reasons on the page
  {
    const sec = html.slice(html.indexOf('id="m2-q6"'), html.indexOf("</section>", html.indexOf('id="m2-q6"')));
    const code = [...sec.matchAll(/^(?:<pre class="code">)?(\d+)(?: +(.*))?$/gm)].map((m) => ({ n: Number(m[1]), s: m[2] ?? "" }));
    ok(code.length === 56 && code.every((c, i) => c.n === i + 1), "m2 Q6: the class is lines 1–48 and the new method 49–56");
    const line = (n: number) => code[n - 1].s.trim();
    ok(line(25) === "if (diningDollars &lt; cost) {" && line(28) === "diningLock.acquire();" && line(29) === "diningDollars -= cost;", "m2 Q6a: line 25 reads diningDollars before line 28 takes the lock");
    ok(["diningDollars += amt;", "diningDollars -= cost;", "diningDollars += amt;"].every((s, i) => line([14, 29, 43][i]) === s), "m2 Q6: diningDollars is written on lines 14, 29, 43");
    // b: the new method only reads both fields, and only between taking both locks and releasing them
    ok(line(52) === "int total = diningDollars + huskyCash;" && code.slice(48).every((c) => !/(diningDollars|huskyCash) *[-+]?=/.test(c.s)), "m2 Q6b: getTotalBalance reads both balances on line 52 and writes neither");
    ok(line(53) === "cashLock.release();" && line(54) === "diningLock.release();" && line(55) === "return total;", "m2 Q6b: line 52 runs holding both locks (taken on 50–51, released on 53–54)");
    ok(line(35) === "cashLock.acquire();" && line(36) === "diningLock.acquire();" && line(50) === "diningLock.acquire();" && line(51) === "cashLock.acquire();", "m2 Q6b: lines 35–36 take cash then dining; lines 50–51 take dining then cash");
    // every path releases what it took: an if-block that returns early is its own path, and the count resumes after it
    const balanced = (from: number, to: number) => {
      let held = 0; const saved: number[] = [];
      for (let n = from; n <= to; n++) {
        const s = line(n);
        if (/^if \(.*\{$/.test(s)) saved.push(held);
        else if (s === "}" && saved.length) held = saved.pop()!;
        if (/acquire\(\)/.test(s)) held++;
        if (/release\(\)/.test(s)) held--;
        if (/return/.test(s) && held !== 0) return false;
      }
      return true;
    };
    ok(balanced(34, 47) && balanced(49, 56) && balanced(12, 16) && balanced(18, 22) && balanced(24, 32), "m2 Q6: every return holds no lock");
    // a deadlock needs two methods taking the two locks in opposite orders
    const order = (from: number, to: number) => code.slice(from - 1, to).map((c) => /(\w+)\.acquire/.exec(c.s)?.[1]).filter(Boolean).join(">");
    const methodsA = [[12, 16], [18, 22], [24, 32], [34, 47]], methodsB = [...methodsA, [49, 56]];
    const deadlock = (ms: number[][]) => new Set(ms.map(([a, b]) => order(a, b)).filter((o) => o.includes(">"))).size > 1;
    const deadlockA = deadlock(methodsA), deadlockB = deadlock(methodsB);
    ok(order(34, 47) === "cashLock>diningLock" && order(49, 56) === "diningLock>cashLock", "m2 Q6b: opposite lock orders");
    // b asks what is new: deadlock appears; the read under both locks adds no race condition and no data race
    Object.assign(EXPECT, { [`${Q}-q6.a1`]: "yes", [`${Q}-q6.a2`]: yn(deadlockA), [`${Q}-q6.a3`]: "yes", [`${Q}-q6.b1`]: "no", [`${Q}-q6.b2`]: yn(!deadlockA && deadlockB), [`${Q}-q6.b3`]: "no" });
    // the official fix takes the locks in one order everywhere and checks under the lock
    const fix = sec.slice(sec.indexOf('<div class="part-ans" data-part="c">'));
    const fixOrders = [...fix.matchAll(/public \w+ (?:convertCashToDining\(int amt\)|getTotalBalance\(\)) \{([\s\S]*?)\n {4}\}/g)].map((m) => [...m[1].matchAll(/(\w+)\.acquire/g)].map((x) => x[1]).join(">"));
    ok(fixOrders.length === 2 && fixOrders.every((o) => o === "cashLock>diningLock"), "m2 Q6c: convertCashToDining and getTotalBalance both take cashLock then diningLock in the fix");
    ok(!/data-part="c"[^>]*data-template="[^"]*ReentrantLock \w+ =/.test(sec), "m2 Q6c: the template doesn't declare the locks");
    ok(/public boolean spendDining\(int cost\) \{\s*diningLock\.acquire\(\);\s*if \(diningDollars &lt; cost\) \{\s*diningLock\.release\(\);\s*return false;/.test(fix), "m2 Q6c: spendDining checks under diningLock and releases before return false");
  }
  // Q7: parallel prefix maximum
  {
    const runMax = (arr: number[], init: number) => {
      const mx = new Map<string, number>(), fl = new Map<string, number>();
      const up = (lo: number, hi: number): number => { const v = hi - lo === 1 ? arr[lo] : Math.max(up(lo, (lo + hi) / 2), up((lo + hi) / 2, hi)); mx.set(`${lo}-${hi}`, v); return v; };
      const down = (lo: number, hi: number, f: number) => { fl.set(`${lo}-${hi}`, f); if (hi - lo === 1) return; const m = (lo + hi) / 2; down(lo, m, f); down(m, hi, Math.max(f, mx.get(`${lo}-${m}`)!)); };
      up(0, arr.length); down(0, arr.length, init);
      return { mx, fl, out: arr.map((x, i) => Math.max(x, fl.get(`${i}-${i + 1}`)!)) };
    };
    const running = (a: number[]) => a.map((_, i) => Math.max(...a.slice(0, i + 1)));
    ok(sp(runMax([2, -5, 4, 4, -1, 7, 3, 10], -Infinity).out) === "2 2 4 4 4 7 7 10" && sp(running([2, -5, 4, 4, -1, 7, 3, 10])) === "2 2 4 4 4 7 7 10", "m2 Q7: prompt example");
    const input = [-3, -7, 2, -1, 5, 4, 8, 1], r = runMax(input, -Infinity);
    ok(sp(r.out) === sp(running(input)) && sp(r.out) === "-3 -3 2 2 5 5 8 8", "m2 Q7: official output, equal to a sequential running max");
    ok([["0-8", 8, -Infinity], ["0-4", 2, -Infinity], ["4-8", 8, 2], ["0-2", -3, -Infinity], ["2-4", 2, -3], ["4-6", 5, 2], ["6-8", 8, 5]].every(([k, m, f]) => r.mx.get(String(k)) === m && r.fl.get(String(k)) === f), "m2 Q7: every inner node's max and fromLeft");
    ok(sp(input.map((_, i) => r.fl.get(`${i}-${i + 1}`)!)) === "-Infinity -3 -3 2 2 5 5 8", "m2 Q7: leaf fromLefts −∞, −3, −3, 2, 2, 5, 5, 8");
    ok(sp(runMax(input, 0).out) === "0 0 2 2 5 5 8 8" && runMax(input, 0).fl.get("2-4") === 0, "m2 Q7: starting fromLeft at 0 gives the misconceptions 0 0 2 2 5 5 8 8 and lo 2–4 fromLeft 0");
    ok(!/Integer\.MIN_VALUE/.test(html.slice(html.indexOf('id="m2-q7"'), html.indexOf('data-part="root"', html.indexOf('id="m2-q7"')))), "m2 Q7a: the prompt doesn't give away root.fromLeft");
    ok(!/−∞|-∞|MIN_VALUE/.test((WEEK.messages as Record<string, string>)["m2-pmax-zero-init"] || ""), "m2 Q7a: zero-init feedback doesn't leak Q7b's −∞ answer");
    ok(sp(runMax([-5, -9, -2, -7], Number.MIN_SAFE_INTEGER).out) === "-5 -5 -2 -2" && sp(runMax([-5, -9, -2, -7], 0).out) !== "-5 -5 -2 -2" && sp(runMax([-5, -9, -2, -7], -1).out) !== "-5 -5 -2 -2", "m2 Q7b: only the minimum value works for all-negative arrays");
    Object.assign(EXPECT, { [`${Q}-q7.root`]: String(r.mx.get("0-8")), [`${Q}-q7.fl24`]: String(r.fl.get("2-4")), [`${Q}-q7.fl48`]: String(r.fl.get("4-8")), [`${Q}-q7.fl68`]: String(r.fl.get("6-8")), [`${Q}-q7.out`]: sp(r.out), [`${Q}-q7.b`]: "min", [`${Q}-q7.c`]: "from", [`${Q}-q7.d`]: "lmax" });
  }
  // Q8
  {
    const start = [34, 12, 25, 41, 12, 5, 18];
    const heapStates = (a: number[]) => {
      const b = a.slice(), n = b.length, out: string[] = [];
      const down = (i: number, sz: number) => {
        for (;;) {
          let m = i; const l = 2 * i + 1, r = 2 * i + 2;
          if (l < sz && b[l] > b[m]) m = l;
          if (r < sz && b[r] > b[m]) m = r;
          if (m === i) break;
          [b[i], b[m]] = [b[m], b[i]]; i = m;
        }
      };
      for (let i = Math.floor(n / 2) - 1; i >= 0; i--) down(i, n);
      out.push(sp(b));
      for (let sz = n - 1; sz > 0; sz--) { [b[0], b[sz]] = [b[sz], b[0]]; down(0, sz); out.push(sp(b)); }
      return out;
    };
    const whichM2 = (s0: number[], st: number[]) => {
      const s = sp(st), hit = ([["insertion", insertionStates], ["heap", heapStates], ["radix", radixStates]] as const).filter(([, f]) => f(s0).includes(s)).map(([n]) => n);
      return hit.length ? hit.join(", ") : "none";
    };
    const arrays: Record<string, number[]> = { a1: [25, 18, 5, 12, 12, 34, 41], a2: [12, 34, 5, 25, 41, 12, 18], a3: [41, 12, 12, 34, 25, 5, 18], a4: [12, 25, 34, 41, 12, 5, 18] };
    for (const [p, arr] of Object.entries(arrays)) EXPECT[`${Q}-q8.${p}`] = whichM2(start, arr);
    ok(EXPECT[`${Q}-q8.a1`] === "heap" && EXPECT[`${Q}-q8.a2`] === "none" && EXPECT[`${Q}-q8.a3`] === "radix" && EXPECT[`${Q}-q8.a4`] === "insertion", "m2 Q8a: heap, none, radix, insertion");
    // b1: median-of-three looks at the first, middle and last only
    const qs = [29, 35, 41, 17, 52, 11, 23], three = [qs[0], qs[(qs.length - 1) / 2], qs[qs.length - 1]].sort((a, b) => a - b);
    const med3 = three[1], medAll = qs.slice().sort((a, b) => a - b)[(qs.length - 1) / 2];
    ok(med3 === 23 && qs[0] === 29 && medAll === 29 && qs[3] === 17, `m2 Q8b1: median of 29, 17, 23 is ${med3}; the first element and the whole array's median are both 29; the middle is 17`);
    EXPECT[`${Q}-q8.b1`] = String(med3);
    Object.assign(EXPECT, { [`${Q}-q8.c1`]: "insertion", [`${Q}-q8.c2`]: "heap", [`${Q}-q8.c3`]: "merge" });
  }
  // Q9
  {
    // a: count sleet's work: loop iterations ≈ log₂ n, two calls on n − 1
    const loops = (n: number) => { let c = 0; for (let i = n; i > 1; i = Math.floor(i / 2)) c++; return c; };
    ok([4, 8, 16, 1024].every((n) => loops(n) === Math.log2(n)), "m2 Q9a: the loop runs log₂ n times");
    let prints = 0; const sleet = (n: number): number => { if (n <= 2) return 1; for (let i = n; i > 1; i = Math.floor(i / 2)) prints++; return sleet(n - 1) + sleet(n - 1); };
    const rec = (n: number): number => (n <= 2 ? 0 : 2 * rec(n - 1) + loops(n));
    ok([3, 6, 10, 14].every((n) => { prints = 0; sleet(n); return prints === rec(n); }), "m2 Q9a: sleet's prints follow T(n) = 2T(n − 1) + log₂ n exactly");
    // b: glacier counts exactly n(n + 1)/2 · ⌈log₂ n⌉
    const glacier = (n: number) => { let s = 0; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) for (let k = 1; k < n; k *= 2) s++; return s; };
    ok([2, 8, 16, 64, 100].every((n) => glacier(n) === ((n * (n + 1)) / 2) * Math.ceil(Math.log2(n))), "m2 Q9b: glacier(n) = n(n+1)/2 · ⌈log₂ n⌉");
    const ratio = glacier(256) / glacier(128);
    ok(ratio > 4.2 && ratio < 5 && glacier(128) / (128 * 128 * 7) < 1, `m2 Q9b: doubling n multiplies the count by ${ratio.toFixed(2)} (n² log n: 4 · 8/7 ≈ 4.57; n² would be 4, n³ 8)`);
    Object.assign(EXPECT, { [`${Q}-q9.a1`]: "c1", [`${Q}-q9.a2`]: "2tn1log", [`${Q}-q9.b`]: "n^2 log n" });
  }
}

const { keys, mcs } = pageKeys(html, weekTs, EXPECT, KEYS);
console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
