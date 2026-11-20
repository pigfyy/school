// Ground truth for every computed answer on site/cse332/w06/ (Lectures 14–16, Section 6).
// 1. Every run the page steps through or draws is replayed against checks/cse332/graphs.ts's own BFS, DFS, cycle
//    finder and Dijkstra's, and every narrated sum and comparison is recomputed.
// 2. Every auto-graded key has an expected value computed here; every multiple-choice and trap answer is backed by a
//    computation below.
import { readFileSync } from "node:fs";
import { Cse332GraphSim as Sim } from "../../../site/cse332/w06/sim.ts";
import type { Graph } from "../../../site/cse332/w06/sim.ts";
import { adj, bellmanFord, bfsRef, cycleRef, dfsRef, fail, ok, pageKeys, pass, pqRef, replay, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const html = readFileSync(`${here}../../../site/cse332/w06/index.html`, "utf8");
const weekTs = readFileSync(`${here}../../../site/cse332/w06/week.ts`, "utf8");
const has = (s: string, why: string) => ok(html.includes(s), `page says "${s}" (${why})`);
const G = Sim.GRAPHS;
const yn = (b: boolean) => (b ? "yes" : "no");

/* ---------------------------------------------------------------- 1. every run on the page */
for (const m of html.matchAll(/<div class="gx-(?:pic|step)" data-algo="([^"]+)" data-graph="([^"]+)"(?: data-start="([^"]*)")?/g)) replay(m[1] as Parameters<typeof replay>[0], m[2], m[3] || "");
// the lecture's own answers
ok(sp(bfsRef(G["lec-bfs"], "1").order) === "1 2 3 5 4 6 8 7", "Lecture 16 BFS: queue 1, 2, 3, 5, 4, 6, 8, 7");
ok(!bfsRef(G["lec-bfs"], "1").layer.has("9"), "Lecture 16 BFS: 9 is not reachable from 1");
ok(sp(dfsRef(G["lec-dfs"], "1").visit) === "1 2 5 8 7 3 4 6", "Lecture 16 DFS: call stack order 1, 2, 5, 8, 7, 3, 4, 6");
const DJ = pqRef(G["lec-dij"], "0", "sum");
ok(sp(DJ.order) === "0 1 2 5 3 4 6 7 8" && DJ.dist.get("3") === 14 && DJ.dist.get("4") === 18 && DJ.dist.get("6") === 20, "Lecture 16 Dijkstra: 1 at 10, 2 at 12, 5 at 13, 3 at 14, 4 at 18, 6 at 20");
const DN = pqRef(G["lec-dij-neg"], "0", "sum");
ok(DN.dist.get("4") === 1 && DN.dist.get("1") === 10 && DN.dist.get("4")! + 8 === 9, "Lecture 16, −13: 4 gets 14 − 13 = 1, then 1 + 8 = 9 beats 1's frozen 10");
// Section 6's official answers
const S6 = bfsRef(G.s6, "S");
ok(["T:S", "X:T", "Y:S", "Z:T"].every((x) => S6.prev.get(x[0]) === x[2]), "Section 6 problem 0: preds T S, X T, Y S, Z T");
const C6 = dfsRef(G["s6-cyc"], "S");
ok(sp(C6.back.sort()) === "Y>X Z>S Z>X", "Section 6 problem 2: back edges Y → X, Z → S, Z → X (cycles (X,Y), (S,X,Y,Z), (X,Y,Z))");

/* ---------------------------------------------------------------- 2. expected values */
const inDeg = (g: Graph, v: string) => g.edges.filter((e) => e.v === v).length;
const outDeg = (g: Graph, v: string) => g.edges.filter((e) => e.u === v).length;
const reach = (g: Graph, s: string, undirected = false) => {
  const seen = new Set([s]), q = [s];
  while (q.length) { const u = q.shift()!; for (const e of g.edges) for (const [a, b] of undirected ? [[e.u, e.v], [e.v, e.u]] : [[e.u, e.v]]) if (a === u && !seen.has(b)) { seen.add(b); q.push(b); } }
  return seen;
};
const strongly = (g: Graph) => g.nodes.every((n) => reach(g, n.id).size === g.nodes.length);
const weakly = (g: Graph) => reach(g, g.nodes[0].id, true).size === g.nodes.length;
function simpleCycles(g: Graph) { // directed, each counted once (by its smallest node)
  const A = adj(g), ids = g.nodes.map((n) => n.id).sort(), found = new Set<string>();
  for (const s of ids) {
    const walk = (u: string, path: string[]) => { for (const [v] of A.get(u)!) { if (v === s) found.add(path.join(">")); else if (!path.includes(v) && v > s) walk(v, [...path, v]); } };
    walk(s, [s]);
  }
  return found.size;
}
const R = G["p14-read"];
const lists = (g: Graph, u: string) => Sim.neighbors(g, u).map((x) => x.v);
const T = G["p16-trav"], BT = bfsRef(T, "A"), DT = dfsRef(T, "A");
const pathTo = (prev: Map<string, string>, t: string) => { const p = [t]; while (prev.has(p[0])) p.unshift(prev.get(p[0])!); return sp(p); };
const PD = pqRef(G["p16-dij"], "A", "sum");
const SN = pqRef(G["p16-neg"], "A", "sum"), SNt = bellmanFord(G["p16-neg"], "A");
const DS6 = dfsRef(G.s6, "S");
const stackWhen = (r: ReturnType<typeof Sim.run>, call: string) => r.steps.find((st) => st.say.includes(`Call ${call}`))!.list.map((x) => x.t);
const negVariant = (w: number): Graph => ({ ...G["neg-bad"], name: "neg-variant", edges: G["neg-bad"].edges.map((e) => (e.key === "C>B" ? { ...e, w } : e)) });

const EXPECT: Record<string, string> = {
  "cse332-w6-l14-qc-guess": String((5 * 4) / 2),
  "cse332-w6-l14-qc-min": String(10 - 1),
  "cse332-w6-l14-qc-oneway": "yes",
  "cse332-w6-l14-read.indeg": String(inDeg(R, "D")),
  "cse332-w6-l14-read.outdeg": String(outDeg(R, "C")),
  "cse332-w6-l14-read.strong": yn(strongly(R)),
  "cse332-w6-l14-read.weak": yn(weakly(R)),
  "cse332-w6-l14-read.cycles": String(simpleCycles(R)),
  "cse332-w6-l14-count.und": String((6 * 5) / 2),
  "cse332-w6-l14-count.dir": String(6 * 5),
  "cse332-w6-l14-count.self": String(6 * 6),
  "cse332-w6-l14-count.conn": String(6 - 1),
  "cse332-w6-l14-count.tree": "no",
  "cse332-w6-l14-model.block": "yes",
  "cse332-w6-l14-model.same": "no",
  "cse332-w6-l14-model.msgs": "weighted",
  "cse332-w6-l14-trap-tree-edges.p": "never",
  "cse332-w6-l14-trap-v-1.p": "sometimes",
  "cse332-w6-l14-trap-weak.p": "sometimes",
  "cse332-w6-l14-trap-connected-min.p": "always",
  "cse332-w6-l15-store.listC": sp(lists(R, "C")),
  "cse332-w6-l15-store.cellAC": lists(R, "A").includes("C") ? "1" : "0",
  "cse332-w6-l15-store.cellCA": lists(R, "C").includes("A") ? "1" : "0",
  "cse332-w6-l15-store.ones": String(R.edges.length),
  "cse332-w6-l15-store.cells": String(R.nodes.length ** 2),
  "cse332-w6-l15-costs.exists-list": "deg",
  "cse332-w6-l15-costs.exists-mat": "one",
  "cse332-w6-l15-costs.nbr-mat": "n",
  "cse332-w6-l15-costs.in-list": "nm",
  "cse332-w6-l15-costs.space": String(100 + 2000),
  "cse332-w6-l15-trap-smaller.p": "sometimes",
  "cse332-w6-l15-trap-matrix-nbrs.p": "sometimes",
  "cse332-w6-l15-trap-symmetric.p": "always",
  "cse332-w6-l16-qc-bfs-from3": String(bfsRef(G["lec-bfs"], "3").layer.get("8")),
  "cse332-w6-l16-qc-bfs-order": "no",
  "cse332-w6-l16-qc-bfs-path": pathTo(bfsRef(G["lec-bfs"], "1").prev, "7"),
  "cse332-w6-l16-qc-dij-path": pathTo(DJ.prev, "8"),
  "cse332-w6-l16-qc-neg2": yn(pqRef(negVariant(-2), "A", "sum").dist.get("B") === bellmanFord(negVariant(-2), "A").get("B")),
  "cse332-w6-l16-bfs.order": sp(BT.order),
  "cse332-w6-l16-bfs.layerF": String(BT.layer.get("F")),
  "cse332-w6-l16-bfs.prevF": BT.prev.get("F")!,
  "cse332-w6-l16-bfs.pathG": pathTo(BT.prev, "G"),
  "cse332-w6-l16-dfs.visit": sp(DT.visit),
  "cse332-w6-l16-dfs.done": sp(DT.done),
  "cse332-w6-l16-dfs.back": DT.back.length === 1 ? DT.back[0].replace(">", "") : "?",
  "cse332-w6-l16-cycle.left": yn(cycleRef(G["p16-diamond-cycle"], "A")),
  "cse332-w6-l16-cycle.right": yn(cycleRef(G["p16-diamond"], "A")),
  "cse332-w6-l16-cycle.rightD": dfsRef(G["p16-diamond"], "A").kind.get("B>D") === "fwd" ? "done" : "?",
  "cse332-w6-l16-dij.order": sp(PD.order),
  "cse332-w6-l16-dij.distB": String(PD.dist.get("B")),
  "cse332-w6-l16-dij.distD": String(PD.dist.get("D")),
  "cse332-w6-l16-dij.prevE": PD.prev.get("E")!,
  "cse332-w6-l16-dij.distF": String(PD.dist.get("F")),
  "cse332-w6-l16-neg.d": String(SN.dist.get("D")),
  "cse332-w6-l16-neg.ok": yn([...SNt].every(([v, d]) => SN.dist.get(v) === d)),
  "cse332-w6-l16-neg.why": "notdone",
  "cse332-w6-l16-times.bfs": "ve",
  "cse332-w6-l16-times.dfs": "ve",
  "cse332-w6-l16-times.dij": "elogv",
  "cse332-w6-l16-times.bfsmat": "v2",
  "cse332-w6-l16-trap-bfs-weight.p": "sometimes",
  "cse332-w6-l16-trap-visited-cycle.p": "sometimes",
  "cse332-w6-l16-trap-neg.p": "sometimes",
  "cse332-w6-l16-trap-final.p": "always",
  "cse332-w6-l16-trap-decrease.p": "sometimes",
  "cse332-w6-s6-qc-treeedges": String(S6.order.length - 1),
  "cse332-w6-s6-bfs.T": S6.prev.get("T")!,
  "cse332-w6-s6-bfs.X": S6.prev.get("X")!,
  "cse332-w6-s6-bfs.Y": S6.prev.get("Y")!,
  "cse332-w6-s6-bfs.Z": S6.prev.get("Z")!,
  "cse332-w6-s6-dfs.visit": sp(DS6.visit),
  "cse332-w6-s6-dfs.done": sp(DS6.done),
  "cse332-w6-s6-dfs.stack": sp(stackWhen(Sim.run("dfs", "s6", "S"), "dfs(Z)").map((t) => t.slice(4, -1))),
  "cse332-w6-s6-cycles.count": String(C6.back.length),
  "cse332-w6-s6-cycles.atY": C6.back.includes("Y>X") ? "YX" : "?",
  "cse332-w6-s6-cycles.atZ": C6.back.includes("Z>S") && C6.back.includes("Z>X") ? "both" : "?",
  "cse332-w6-s6-cycles.XU": yn(C6.kind.get("X>U") === "back"),
  "cse332-w6-s6-trap-tree.p": "sometimes",
  "cse332-w6-s6-trap-firstdone.p": "always",
};
const { keys, mcs } = pageKeys(html, weekTs, EXPECT);

/* ---------------------------------------------------------------- 3. the reasons behind choices, traps and misconceptions */
{
  // home: BFS takes the one-edge S–T (20); least weight is S–B–T (5)
  const H = G.hero, hb = bfsRef(H, "S"), hd = pqRef(H, "S", "sum");
  ok(hb.prev.get("T") === "S" && H.edges.find((e) => e.key === "S-T")!.w === 20 && hd.dist.get("T") === 5 && hd.prev.get("T") === "B", "hero: BFS path S–T costs 20, Dijkstra's finds 5 via B");
  // Lecture 14
  const F = G["p14-forest"];
  ok(F.edges.length === F.nodes.length - 1 && !weakly(F) && simpleCycles({ ...F, directed: true, edges: F.edges.flatMap((e) => [{ ...e, directed: true }]) }) >= 1, "forest check: 4 edges on 5 nodes, disconnected, with a cycle");
  const W = G["w-weak"], add = (u: string, v: string): Graph => ({ ...W, edges: [...W.edges, { u, v, w: null, key: `${u}>${v}`, bend: 0, directed: true }] });
  ok(!strongly(W) && weakly(W) && strongly(add("3", "4")) && !strongly(add("1", "3")) && !strongly(add("2", "1")), "weak graph: only 3 → 4 makes it strongly connected");
  ok(strongly(G["w-strong"]) && inDeg(G["w-degree"], "2") === 3 && outDeg(G["w-degree"], "1") === 2, "word cards: strong graph, degree card's numbers");
  ok(G["w-complete"].edges.length === 6 && G["w-complete-d"].edges.length === 12 && G["w-tree"].edges.length === 4, "complete graphs 6 and 12 edges, tree 4");
  ok((1000 * 999) / 2 === 499500 && 1000 * 999 === 999000, "1,000 users");
  has("\\(\\frac{1000 \\cdot 999}{2} = 499{,}500\\)", "friendships"); has("\\(1000 \\cdot 999 = 999{,}000\\)", "follows");
  // Lecture 15's widget numbers and the sparse/dense table
  const P = G["p15-rep"];
  ok(sp(lists(P, "B")) === "C D" && P.edges.length === 5 && P.nodes.length === 4 && ["A", "B"].every((u) => lists(P, u).includes("C")), "rep widget: B's list C, D; n = 4, m = 5; C in A's and B's lists");
  ok(1000 + 3000 === 4000 && 1000 + 900000 === 901000 && 1000000 / 4000 === 250, "sparse/dense table");
  // Lecture 16
  const d = Sim.run("dfs", "lec-dfs", "1");
  ok(sp(stackWhen(d, "dfs(6)")) === "dfs(1) dfs(3) dfs(4) dfs(6)", "dfs(6) is called with dfs(1), dfs(3), dfs(4) waiting");
  ok(/Mark (\S+) done/.exec(d.steps.find((st) => /Mark \S+ done/.test(st.say))!.say)![1] === "7", "7 is done first");
  const DD = dfsRef(G["lec-dfs"], "1");
  ok(DD.kind.get("6>3") === "back" && DD.kind.get("7>2") === "back" && DD.kind.get("3>2") === "cross", "plain DFS: 7 → 2 and 6 → 3 are back edges, 3 → 2 is cross");
  const c = Sim.run("cycle", "lec-dfs", "1");
  ok(!c.steps.some((st) => st.say.includes("Call hasCycle(3)")) && c.steps.at(-1)!.say.includes("cycleFound is already true, so skip 3"), "hasCycle never calls hasCycle(3)");
  ok(sp([...DJ.decreased.keys()].sort()) === "3 8" && [...DJ.decreased.values()].every((n) => n === 1), "Lecture 16 Dijkstra: only 3 and 8 are lowered, once each");
  ok(cycleRef(G["p16-tri-cycle"], "A") && !cycleRef(G["p16-tri-acyclic"], "A") && dfsRef(G["p16-tri-acyclic"], "A").kind.get("A>C") === "fwd", "triangles: C → A cycle; A → C reaches C done");
  for (const s of ["1", "3"]) { // BFS layers don't depend on neighbor order: shuffle every list and compare
    const g = G["lec-bfs"], base = bfsRef(g, s).layer;
    const rev: Graph = { ...g, edges: g.edges.slice().reverse() };
    ok([...base].every(([v, l]) => bfsRef(rev, s).layer.get(v) === l), `BFS from ${s}: layers are the same in any neighbor order`);
  }
  // problem 4's tie: D finds E at 8 + 3 = 11, not less than 11
  ok(PD.dist.get("D")! + 3 === PD.dist.get("E") && PD.prev.get("E") === "C", "p16-dij: E ties at 11 and keeps previous C");
  // negative edges: neg-ok right, neg-bad wrong; −2 is right again; s7-neg right
  const ok4 = pqRef(G["neg-ok"], "A", "sum"), bad = pqRef(G["neg-bad"], "A", "sum");
  ok(ok4.dist.get("B") === bellmanFord(G["neg-ok"], "A").get("B") && bad.dist.get("B") === 2 && bellmanFord(G["neg-bad"], "A").get("B") === 1, "near miss: B is right at 2 with +4, wrong (2, true 1) with −4");
  ok(SN.order.indexOf("B") < SN.order.indexOf("C") && SN.decreased.get("C") === 1, "p16-neg: B → C lowers C before C is done");
  ok(pqRef({ ...G["p16-neg"], edges: G["p16-neg"].edges.map((e) => (e.key === "B>C" ? { ...e, w: 2 } : e)) }, "A", "sum").dist.get("D") === 4, "forgot-negative value: +2 gives D = 4");
  // the trap's example: D is lowered twice
  const twice: Graph = { name: "twice", directed: false, nodes: "ABCD".split("").map((id) => ({ id, x: 0, y: 0 })),
    edges: [["A", "B", 10], ["A", "C", 1], ["B", "C", 1], ["A", "D", 20], ["C", "D", 5], ["B", "D", 1]].map(([u, v, w]) => ({ u: String(u), v: String(v), w: Number(w), key: `${u}-${v}`, bend: 0, directed: false })) };
  const tw = pqRef(twice, "A", "sum");
  ok(tw.decreased.get("D") === 2 && tw.dist.get("D") === 3, "trap: D goes 20, 6, 3: lowered twice");
  // Section 6
  ok(!bfsRef(G.s6, "Y").layer.has("S") && bfsRef(G.s6, "Y").layer.has("T"), "BFS from Y never reaches S");
  ok(DS6.done[0] === "X", "s6: X is done first");
}

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
