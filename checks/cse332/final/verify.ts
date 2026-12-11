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

/* ---------------------------------------------------------------- 24au */
{
  const Q = "cse332-fin-24au";
  // Q1–Q3
  Object.assign(EXPECT, { [`${Q}-q1.b49`]: "n^2", [`${Q}-q1.w49`]: "n^2 log n", [`${Q}-q1.b1013`]: "1", [`${Q}-q1.w1013`]: "n^2" });
  // Q1 line 10-13 worst case: keys arrive in increasing order, so no add to a min heap percolates up
  { const heap: number[] = []; let swaps = 0; for (let k = 0; k < 200; k++) { heap.push(k); let i = heap.length - 1; while (i > 0 && heap[(i - 1) >> 1] > heap[i]) { [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]]; i = (i - 1) >> 1; swaps++; } } ok(swaps === 0, "24au Q1: sorted adds to a min heap never percolate up"); }
  // compare log₂ f − log₂ g at growing n: rising without bound → C, falling → B, flat → A
  const lg = Math.log2;
  const big = (lf: (n: number) => number, lgg: (n: number) => number) => { const d = [2 ** 16, 2 ** 32, 2 ** 64].map((n) => lf(n) - lgg(n)); return d[2] > d[1] + 1 && d[1] > d[0] + 1 ? "C" : d[2] < d[1] - 1 && d[1] < d[0] - 1 ? "B" : "A"; };
  EXPECT[`${Q}-q2.p1`] = big((n) => lg(n) * lg(n), (n) => 2 * lg(n)); // log of n^{log n} vs log of n²
  EXPECT[`${Q}-q2.p2`] = big((n) => lg(n * lg(n)), (n) => 2 * lg(n)); // log₂(n^n) = n log n
  EXPECT[`${Q}-q2.p3`] = big(() => 1, (n) => lg(n)); // n^{log_n 2} = 2
  ok(EXPECT[`${Q}-q2.p1`] === "C" && EXPECT[`${Q}-q2.p2`] === "B" && EXPECT[`${Q}-q2.p3`] === "B", "24au Q2: C, B, B as the official key");
  ok(Math.abs(Math.pow(1e6, Math.log(2) / Math.log(1e6)) - 2) < 1e-9, "n^{log_n 2} = 2");
  // Q3: T(n) = T(n − 1) + n on a list where each call removes only its first number (e.g. distinct primes)
  { let calls = 0, work = 0; const f = (xs: number[]): void => { calls++; if (!xs.length || xs[0] <= 0) return; work += xs.length; f(xs.filter((x) => x % xs[0] !== 0)); }; const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29]; f(primes); ok(calls === 11 && work === 55, "24au Q3: 10 primes → 10 + 9 + … + 1 = 55 loop steps"); }
  Object.assign(EXPECT, { [`${Q}-q3.rec`]: "n1n", [`${Q}-q3.theta`]: "n^2" });
  // Q4: every assignment of 8 distinct values to A..H that is a valid max heap
  {
    const N = 8, par = (i: number) => (i - 1) >> 1, H = 7, perms: number[][] = [];
    const go = (a: number[], rest: number[]) => { if (!rest.length) { if (a.every((v, i) => i === 0 || a[par(i)] > v)) perms.push(a); return; } rest.forEach((v, k) => go([...a, v], rest.filter((_, j) => j !== k))); };
    go([], [1, 2, 3, 4, 5, 6, 7, 8]);
    const verdict = (f: (a: number[]) => boolean) => { const t = perms.filter(f).length; return t === perms.length ? "always" : t === 0 ? "never" : "sometimes"; };
    const leafAfterInsert = (a: number[]) => { // insert any new value: does H's index stay a leaf?
      return [0, 4.5, 9].every((x) => { const b = [...a, x]; let i = N; while (i > 0 && b[par(i)] < b[i]) { [b[i], b[par(i)]] = [b[par(i)], b[i]]; i = par(i); } const at = b.indexOf(a[H]); return 2 * at + 1 >= b.length; });
    };
    const leafAfterRemove = (a: number[]) => { const b = a.slice(1, -1); b.unshift(a[H]); let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < b.length && b[l] > b[m]) m = l; if (r < b.length && b[r] > b[m]) m = r; if (m === i) break; [b[i], b[m]] = [b[m], b[i]]; i = m; } return 2 * b.indexOf(a[H]) + 1 >= b.length; };
    Object.assign(EXPECT, {
      [`${Q}-q4.s1`]: verdict((a) => a[1] < a[2]), [`${Q}-q4.s2`]: verdict((a) => a[H] < a[2]), [`${Q}-q4.s3`]: verdict((a) => a[H] === Math.min(...a)),
      [`${Q}-q4.s4`]: "sometimes", [`${Q}-q4.s5`]: verdict(leafAfterInsert), [`${Q}-q4.s6`]: verdict(leafAfterRemove),
    });
    ok([1, 2, 3, 5, 6].every((k) => EXPECT[`${Q}-q4.s${k}`] === (k === 5 ? "always" : "sometimes")), `24au Q4: S S S _ A S over ${perms.length} heaps`);
    // statement 4: insert 1..8 ascending: 8 ends at the root, so H is not the last added; descending: H = 1 is
    const build = (xs: number[]) => { const b: number[] = []; for (const x of xs) { b.push(x); let i = b.length - 1; while (i > 0 && b[par(i)] < b[i]) { [b[i], b[par(i)]] = [b[par(i)], b[i]]; i = par(i); } } return b; };
    ok(build([8, 7, 6, 5, 4, 3, 2, 1])[H] === 1 && build([1, 2, 3, 4, 5, 6, 7, 8])[H] !== 8, "statement 4 is sometimes: true for descending inserts, false for ascending");
  }
  // Q5: AVL inserts, recording rotations
  {
    type N = { k: number; l: N | null; r: N | null };
    const h = (n: N | null): number => (n ? 1 + Math.max(h(n.l), h(n.r)) : -1);
    const build = (s: string): N | null => { let i = 0; const t = (): N | null => { if (i >= s.length || ",)".includes(s[i])) return null; let j = i; while (j < s.length && !"(),".includes(s[j])) j++; const n: N = { k: Number(s.slice(i, j)), l: null, r: null }; i = j; if (s[i] === "(") { i++; n.l = t(); i++; n.r = t(); i++; } return n; }; return t(); };
    const rotR = (n: N) => { const x = n.l!; n.l = x.r; x.r = n; return x; }, rotL = (n: N) => { const x = n.r!; n.r = x.l; x.l = n; return x; };
    const insert = (n: N | null, k: number, rots: string[]): N => {
      if (!n) return { k, l: null, r: null };
      if (k < n.k) n.l = insert(n.l, k, rots); else n.r = insert(n.r, k, rots);
      const b = h(n.l) - h(n.r);
      if (b > 1) { if (k > n.l!.k) { n.l = rotL(n.l!); rots.push("left"); } rots.push("right"); return rotR(n); }
      if (b < -1) { if (k < n.r!.k) { n.r = rotR(n.r!); rots.push("right"); } rots.push("left"); return rotL(n); }
      return n;
    };
    const parentOf = (t: N, k: number): string => { let p: N | null = null, c: N | null = t; while (c && c.k !== k) { p = c; c = k < c.k ? c.l : c.r; } return p ? String(p.k) : "root"; };
    const run = (k: number) => { const rots: string[] = []; const t = insert(build("10(6(2(,4),8),18(14(12,16),20))"), k, rots); const name = rots.join(" then "); return { rot: ({ "": "none", left: "left", right: "right", "left then right": "lr", "right then left": "rl" } as Record<string, string>)[name] ?? name, parent: parentOf(t, k), before: parentOf(build("10(6(2(,4),8),18(14(12,16),20))")!, k) }; };
    const r21 = run(21), r13 = run(13), r17 = run(17);
    ok(r21.rot === "none" && r21.parent === "20", "row 1 (given): 21, none, 20");
    const fits = (rot: string, parent: string) => [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 22, 23].filter((k) => { const r = run(k); return r.rot === rot && r.parent === parent; });
    const v2 = fits("rl", "6"), v5 = fits("left", "4");
    ok(v2.length === 1 && v5.length === 1, `rows 2 and 5 have one integer answer each: ${v2}, ${v5}`);
    Object.assign(EXPECT, { [`${Q}-q5.v2`]: String(v2[0]), [`${Q}-q5.p2`]: run(v2[0]).parent, [`${Q}-q5.r3`]: r13.rot, [`${Q}-q5.p3`]: r13.parent, [`${Q}-q5.r4`]: r17.rot, [`${Q}-q5.p4`]: r17.parent, [`${Q}-q5.v5`]: String(v5[0]), [`${Q}-q5.r5`]: run(v5[0]).rot });
    ok(run(3).before === "4" && run(17).before === "16", "misconception values: 3's and 17's parents before rotating are 4 and 16");
  }
  // Q6
  {
    const keys = [3, 13, 20, 73, 30, 41], Hh = doubleHash(keys, 10, (k) => k % 10, (k) => 1 + (k % 7));
    ok(Hh.t.join(",") === "13,73,,3,,,30,20,41,", "24au Q6: the official table 13, 73, _, 3, _, _, 30, 20, 41, _");
    for (const k of keys) EXPECT[`${Q}-q6.k${k}`] = String(Hh.at[k]);
    // the misconception: probing h, h + 1, … in the double-hashing table as it stood when the key arrived
    const linearIn = (k: number) => { const t = doubleHash(keys.slice(0, keys.indexOf(k)), 10, (x) => x % 10, (x) => 1 + (x % 7)).t; let j = k % 10; while (t[j] !== null) j = (j + 1) % 10; return j; };
    ok(linearIn(13) === 4 && linearIn(20) === 1 && linearIn(41) === 2, "linear-probing values for 13, 20, 41 in the double-hashing table");
    ok((3 + 4) % 10 === 7 && (0 + 3) % 10 === 3, "73's and 30's first probes land on taken slots 7 and 3");
  }
  // Q7
  Object.assign(EXPECT, { [`${Q}-q7.p1`]: "stable", [`${Q}-q7.a1`]: "merge", [`${Q}-q7.p2`]: "noncomp", [`${Q}-q7.a2`]: "bucket" });
  // Q11 and Q12: add each option's edges and test the property
  {
    type E = [string, string];
    const nodes = "ABCDEF".split("");
    const und: E[] = [["A", "D"], ["B", "E"], ["C", "F"]];
    const comps = (es: E[]) => { const p = new Map(nodes.map((n) => [n, n])); const f = (x: string): string => (p.get(x) === x ? x : f(p.get(x)!)); let cyc = false; for (const [a, b] of es) { const x = f(a), y = f(b); if (x === y) cyc = true; else p.set(x, y); } return { pieces: new Set(nodes.map(f)).size, cyc }; };
    const U: E[][] = [[], [["A", "B"]], [["A", "B"], ["A", "E"]], [["A", "B"], ["A", "E"], ["B", "C"]]];
    const U2: E[][] = [[], [["F", "B"], ["C", "A"]], [["E", "A"], ["D", "E"]], [["A", "B"], ["B", "C"], ["C", "D"]]];
    const pick = (opts: E[][], has: (es: E[]) => boolean) => { const ok2 = opts.map((o, i) => [i, o.length] as const).filter(([i]) => has([...und, ...opts[i]])); if (!ok2.length) return "E"; ok2.sort((x, y) => x[1] - y[1]); return "ABCD"[ok2[0][0]]; };
    EXPECT[`${Q}-q11.p1`] = pick(U, (es) => comps(es).pieces === 1);
    EXPECT[`${Q}-q11.p2`] = pick(U2, (es) => !comps(es).cyc);
    EXPECT[`${Q}-q11.p3`] = pick(U2, (es) => !comps(es).cyc && comps(es).pieces === 1);
    ok(EXPECT[`${Q}-q11.p1`] === "D" && EXPECT[`${Q}-q11.p2`] === "A" && EXPECT[`${Q}-q11.p3`] === "B", "24au Q11: D, A, B as the official key");
    const dir: E[] = [["A", "D"], ["D", "A"], ["B", "E"], ["E", "B"], ["C", "F"], ["F", "C"]];
    const reach = (es: E[], s: string) => { const seen = new Set([s]), q = [s]; while (q.length) { const u = q.shift()!; for (const [a, b] of es) if (a === u && !seen.has(b)) { seen.add(b); q.push(b); } } return seen; };
    const strong = (es: E[]) => nodes.every((n) => reach(es, n).size === nodes.length);
    const weak = (es: E[]) => reach([...es, ...es.map(([a, b]) => [b, a] as E)], "A").size === nodes.length;
    const acyclic = (es: E[]) => { const indeg = new Map(nodes.map((n) => [n, 0])); es.forEach(([, b]) => indeg.set(b, indeg.get(b)! + 1)); const q = nodes.filter((n) => !indeg.get(n)); let seen = 0; while (q.length) { const u = q.shift()!; seen++; for (const [a, b] of es) if (a === u) { indeg.set(b, indeg.get(b)! - 1); if (!indeg.get(b)) q.push(b); } } return seen === nodes.length; };
    const D: E[][] = [[], [["A", "B"], ["B", "F"]], [["A", "B"], ["B", "F"], ["C", "D"]], [["A", "B"], ["B", "A"], ["B", "F"], ["F", "B"]]];
    const pickD = (has: (es: E[]) => boolean) => { const ok2 = D.map((o, i) => [i, o.length] as const).filter(([i]) => has([...dir, ...D[i]])); if (!ok2.length) return "E"; ok2.sort((x, y) => x[1] - y[1]); return "ABCD"[ok2[0][0]]; };
    EXPECT[`${Q}-q12.p1`] = pickD(strong); EXPECT[`${Q}-q12.p2`] = pickD(weak); EXPECT[`${Q}-q12.p3`] = pickD(acyclic);
    ok(EXPECT[`${Q}-q12.p1`] === "C" && EXPECT[`${Q}-q12.p2`] === "B" && EXPECT[`${Q}-q12.p3`] === "E", "24au Q12: C, B, E as the official key");
    // the drawn graphs match these edge lists
    ok(G["f24au-star"].edges.map((e) => e.key).sort().join() === "A-D,B-E,C-F" && G["f24au-star-d"].edges.map((e) => e.key).sort().join() === dir.map(([a, b]) => `${a}>${b}`).sort().join(), "the star pictures are the edges tested");
  }
  // Q13–Q15: the directed graph from 3
  {
    const Dg = G["f24au-dir"];
    // every BFS and stack-DFS order over every neighbor order
    const orders = (kind: "bfs" | "dfs") => {
      const A = adj(Dg), out = new Set<string>();
      const perm = <T,>(xs: T[]): T[][] => (xs.length < 2 ? [xs] : xs.flatMap((x, i) => perm([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p])));
      const choices = [...A.keys()].map((u) => perm(A.get(u)!.map(([v]) => v)));
      const combos = choices.reduce<string[][][]>((acc, c) => acc.flatMap((a) => c.map((x) => [...a, x])), [[]]);
      const ids = [...A.keys()];
      for (const combo of combos) {
        const nb = new Map(ids.map((u, i) => [u, combo[i]])), seen = new Set(["3"]), ds = ["3"], o: string[] = [];
        while (ds.length) { const u = kind === "bfs" ? ds.shift()! : ds.pop()!; o.push(u); for (const v of nb.get(u)!) if (!seen.has(v)) { seen.add(v); ds.push(v); } }
        out.add(sp(o));
      }
      return [...out];
    };
    const bfs = orders("bfs"), dfs = orders("dfs");
    const acceptedBfs = ["3 1 5 4 2 6 7", "3 1 5 2 4 6 7", "3 5 1 2 4 6 7", "3 5 1 4 2 6 7"];
    ok(bfs.every((o) => acceptedBfs.includes(o)) && bfs.length === 2, `24au Q13: strict BFS gives ${bfs.join(" / ")}; the key also accepts [2 and 4] either way, as the official answer does`);
    ok(sp(dfs.sort()) === sp(["3 1 4 2 6 7 5", "3 5 2 6 7 4 1"].sort()) && dfs.length === 2, `24au Q14: the stack DFS gives exactly the two official orders: ${dfs.join(" / ")}`);
    EXPECT[`${Q}-q13.bfs`] = bfs[0];
    EXPECT[`${Q}-q14.dfs`] = dfs[0];
    replay("dijkstra", "f24au-dir", "3");
    const dj = pqRef(Dg, "3", "sum");
    EXPECT[`${Q}-q15.dij`] = sp(dj.order);
    ok(sp(dj.order) === "3 1 5 4 2 6 7", "24au Q15: Dijkstra's order 3 1 5 4 2 6 7");
  }
  // Q16, Q17
  {
    const U = G["f24au-und"];
    const ws = U.edges.map((e) => e.w!).sort((a, b) => a - b);
    const k = Sim.run("kruskal", "f24au-und"), kept = k.steps.at(-1)!.out.map((e) => U.edges.find((x) => x.key === e.replace("–", "-"))!.w!);
    ok(kept.slice(0, 3).join() === ws.slice(0, 3).join(), "Kruskal's keeps the three lightest edges first");
    Object.assign(EXPECT, { [`${Q}-q16.e1`]: String(kept[0]), [`${Q}-q16.e2`]: String(kept[1]), [`${Q}-q16.e3`]: String(kept[2]) });
    const p = pqRef(U, "3", "edge"), pw = p.order.slice(1).map((v) => p.dist.get(v)!);
    Object.assign(EXPECT, { [`${Q}-q17.e1`]: String(pw[0]), [`${Q}-q17.e2`]: String(pw[1]), [`${Q}-q17.e3`]: String(pw[2]) });
    ok(sp(kept.slice(0, 3)) === "1 2 6" && sp(pw.slice(0, 3)) === "1 7 2", "24au Q16 1, 2, 6 and Q17 1, 7, 2 as the official key");
    ok(pw.reduce((a, b) => a + b, 0) === mstBrute(U).best && kept.reduce((a, b) => a + b, 0) === mstBrute(U).best, "both trees weigh the brute-force minimum");
  }
  // Q18
  EXPECT[`${Q}-q18.p2`] = "taskint";
  // Q19: prefix sums over [1..8] with 4 leaves of 2
  {
    const a = [1, 2, 3, 4, 5, 6, 7, 8], sum = new Map<string, number>(), left = new Map<string, number>();
    const up = (lo: number, hi: number): number => { const v = hi - lo <= 2 ? a.slice(lo, hi).reduce((x, y) => x + y, 0) : up(lo, (lo + hi) / 2) + up((lo + hi) / 2, hi); sum.set(`${lo}-${hi}`, v); return v; };
    const down = (lo: number, hi: number, l: number) => { left.set(`${lo}-${hi}`, l); if (hi - lo <= 2) return; const m = (lo + hi) / 2; down(lo, m, l); down(m, hi, l + sum.get(`${lo}-${m}`)!); };
    up(0, 8); down(0, 8, 0);
    ok([["0-8", 36, 0], ["0-4", 10, 0], ["4-8", 26, 10], ["0-2", 3, 0], ["2-4", 7, 3], ["4-6", 11, 10], ["6-8", 15, 21]].every(([k, s, l]) => sum.get(String(k)) === s && left.get(String(k)) === l), "24au Q19: the official tree");
    Object.assign(EXPECT, { [`${Q}-q19.p1`]: "lohisum", [`${Q}-q19.root`]: String(sum.get("0-8")), [`${Q}-q19.s48`]: String(sum.get("4-8")), [`${Q}-q19.l48`]: String(left.get("4-8")), [`${Q}-q19.l24`]: String(left.get("2-4")), [`${Q}-q19.l68`]: String(left.get("6-8")) });
    ok(sum.get("4-6") === 11 && left.get("4-6") === 10, "misconception values: 10 is the parent's leftSum, 11 the left sibling's sum");
  }
  // Q20: T_P = S + (1 − S)/P with S = 1/6, as exact fractions
  {
    const frac = (P: number): [number, number] => { let n = P + 5, d = 6 * P; const g = (x: number, y: number): number => (y ? g(y, x % y) : x); const k = g(n, d); n /= k; d /= k; return [n, d]; };
    for (const [P, part] of [[2, "t2"], [5, "t5"], [10, "t10"]] as const) { const [n, d] = frac(P); EXPECT[`${Q}-q20.${part}`] = `${n}/${d}`; ok(Math.abs(1 / amdahl(1 / 6, P) - n / d) < 1e-12, `T_${P} = ${n}/${d}`); }
    ok(EXPECT[`${Q}-q20.t2`] === "7/12" && EXPECT[`${Q}-q20.t5`] === "1/3" && EXPECT[`${Q}-q20.t10`] === "1/4", "24au Q20: 7/12, 1/3, 1/4 as the official key");
  }
  // Q22, Q24, Q25 (official answers; reasoning on the page)
  Object.assign(EXPECT, { [`${Q}-q22.p1`]: "yes", [`${Q}-q22.p2`]: "yes", [`${Q}-q22.p3`]: "no", [`${Q}-q24.p`]: "bi", [`${Q}-q25.p1`]: "yes", [`${Q}-q25.p2`]: "no", [`${Q}-q25.p3`]: "no" });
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

const { keys, mcs } = pageKeys(html, weekTs, EXPECT, KEYS);
console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
