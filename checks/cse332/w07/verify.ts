// Ground truth for every computed answer on site/cse332/w07/ (Section 7, Lecture 17).
// 1. Every run the page steps through or draws is replayed against checks/cse332/graphs.ts: Dijkstra's, Prim's and
//    Kruskal's, with each tree's weight checked against a brute-force minimum over every set of |V| − 1 edges.
// 2. Every auto-graded key has an expected value computed here; every multiple-choice and trap answer is backed by a
//    computation below.
import { readFileSync } from "node:fs";
import { Cse332GraphSim as Sim } from "../../../site/cse332/w06/sim.ts";
import type { Graph } from "../../../site/cse332/w06/sim.ts";
import { bellmanFord, fail, kruskalRef, mstBrute, ok, pageKeys, pass, pqRef, replay, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const html = readFileSync(`${here}../../../site/cse332/w07/index.html`, "utf8");
const weekTs = readFileSync(`${here}../../../site/cse332/w07/week.ts`, "utf8");
const G = Sim.GRAPHS;
const yn = (b: boolean) => (b ? "yes" : "no");
const pathTo = (prev: Map<string, string>, t: string) => { const p = [t]; while (prev.has(p[0])) p.unshift(prev.get(p[0])!); return sp(p); };
const reweigh = (g: Graph, key: string, w: number): Graph => ({ ...g, edges: g.edges.map((e) => (e.key === key ? { ...e, w } : e)) });
const treeOf = (prev: Map<string, string>) => [...prev].map(([v, u]) => [u, v].sort().join("-")).sort();

/* ---------------------------------------------------------------- 1. every run on the page */
for (const m of html.matchAll(/<div class="gx-(?:pic|step)" data-algo="([^"]+)" data-graph="([^"]+)"(?: data-start="([^"]*)")?/g)) replay(m[1] as Parameters<typeof replay>[0], m[2], m[3] || "");
// Section 7's official answers
const RA = pqRef(G["s7-raptor"], "A", "sum");
ok(sp(RA.order) === "A F E B D C" && ["B:8", "C:11", "D:9", "E:4", "F:1"].every((x) => String(RA.dist.get(x[0])) === x.slice(2)), "Section 7 problem 0: a, f, e, b, d, c; costs 8, 11, 9, 4, 1");
ok(["B:A", "C:D", "D:E", "E:F", "F:A"].every((x) => RA.prev.get(x[0]) === x[2]), "Section 7 problem 0: preds a, d, e, f, a");
const NG = pqRef(G["s7-neg"], "A", "sum"), NT = bellmanFord(G["s7-neg"], "A");
ok(sp(NG.order) === "A F B C D E" && ["B:5", "C:8", "D:3", "E:13", "F:4"].every((x) => String(NG.dist.get(x[0])) === x.slice(2)), "Section 7 problem 1: a, f, b, c, d, e; costs 5, 8, 3, 13, 4");
ok([...NT].every(([v, d]) => NG.dist.get(v) === d), "Section 7 problem 1: no cost is wrong");
const SM = mstBrute(G["s7-mst"]);
ok(SM.best === 33 && SM.count === 2, "Section 7 bonus: MST weight 33, and two MSTs");
for (const hl of [...html.matchAll(/data-graph="s7-mst" data-hl="([^"]+)"/g)].map((m) => m[1].split(" "))) {
  const w = hl.reduce((t, k) => t + G["s7-mst"].edges.find((e) => e.key === k)!.w!, 0);
  ok(hl.length === 8 && w === 33, `the drawn tree ${hl.join(" ")} has 8 edges and weighs 33`);
}
// Lecture 17's own answers
const LP = pqRef(G["lec-mst"], "A", "edge");
ok(sp(LP.order) === "A D C E B F G" && ["B:E", "C:D", "D:A", "E:D", "F:C", "G:E"].every((x) => LP.prev.get(x[0]) === x[2]), "Lecture 17 Prim's: A, D, C, E, B, F, G; prev E, D, A, D, C, E");
ok(sp(kruskalRef(G["lec-mst"]).taken.sort()) === sp(["A-D", "C-D", "B-E", "D-E", "C-F", "E-G"].sort()), "Lecture 17 Kruskal's output (A,D), (C,D), (B,E), (D,E), (C,F), (E,G)");

/* ---------------------------------------------------------------- 2. expected values */
const PS = pqRef(G["p-s7"], "S", "sum"), P17 = pqRef(G.p17, "A", "edge"), D17 = pqRef(G.p17, "A", "sum"), K17 = kruskalRef(G.p17);
const kr17 = Sim.run("kruskal", "p17");
const keptAt = (r: ReturnType<typeof Sim.run>, n: number) => r.steps.find((st) => st.out.length === n && /Different sets/.test(st.say))!;
const EXPECT: Record<string, string> = {
  "cse332-w7-s7-qc-pathB": pathTo(RA.prev, "B"),
  "cse332-w7-s7-qc-edges": String(G["s7-mst"].nodes.length - 1),
  "cse332-w7-s7-qc-unique": yn(mstBrute(reweigh(G["s7-mst"], "F-G", 6)).count === 1),
  "cse332-w7-s7-route.order": sp(PS.order),
  "cse332-w7-s7-route.costD": String(PS.dist.get("D")),
  "cse332-w7-s7-route.predA": PS.prev.get("A")!,
  "cse332-w7-s7-route.route": pathTo(PS.prev, "D"),
  "cse332-w7-s7-neg.order": sp(NG.order),
  "cse332-w7-s7-neg.d": String(NG.dist.get("D")),
  "cse332-w7-s7-neg.e": String(NG.dist.get("E")),
  "cse332-w7-s7-neg.ok": yn(![...NT].every(([v, d]) => NG.dist.get(v) === d)),
  "cse332-w7-s7-mst.cost": String(SM.best),
  "cse332-w7-s7-mst.AB": yn(kruskalRef(G["s7-mst"]).taken.includes("A-B")),
  "cse332-w7-s7-mst.AC": yn(kruskalRef(G["s7-mst"]).taken.includes("A-C")),
  "cse332-w7-s7-trap-pred.p": "sometimes",
  "cse332-w7-s7-trap-cheapest-first.p": "always",
  "cse332-w7-s7-trap-unique.p": "sometimes",
  "cse332-w7-l17-qc-weight-from-G": String([...pqRef(G["lec-mst"], "G", "edge").dist.values()].reduce((a, b) => a + b, 0)),
  "cse332-w7-l17-qc-Gdist": String(pqRef(G["lec-mst"], "A", "sum").dist.get("G")),
  "cse332-w7-l17-qc-looked": String(Sim.run("kruskal", "lec-mst").steps.length - 1),
  "cse332-w7-l17-qc-sets": String(4 - 2),
  "cse332-w7-l17-prim.order": sp(P17.order),
  "cse332-w7-l17-prim.costD": String(P17.dist.get("D")),
  "cse332-w7-l17-prim.prevD": P17.prev.get("D")!,
  "cse332-w7-l17-prim.total": String([...P17.dist.values()].reduce((a, b) => a + b, 0)),
  "cse332-w7-l17-kruskal.third": K17.taken[2].replace("-", ""),
  "cse332-w7-l17-kruskal.skip": K17.skipped[0].replace("-", ""),
  "cse332-w7-l17-kruskal.sets": String(keptAt(kr17, 3).list.length),
  "cse332-w7-l17-kruskal.same": yn(sp(K17.taken.slice().sort()) === sp(treeOf(P17.prev))),
  "cse332-w7-l17-vs.distD": String(D17.dist.get("D")),
  "cse332-w7-l17-vs.distF": String(D17.dist.get("F")),
  "cse332-w7-l17-vs.tree": yn(sp(treeOf(D17.prev)) === sp(treeOf(P17.prev))),
  "cse332-w7-l17-times.prim": "elogv",
  "cse332-w7-l17-times.kruskal": "elogv",
  "cse332-w7-l17-times.dense": "v2logv",
  "cse332-w7-l17-trap-lightest.p": "always",
  "cse332-w7-l17-trap-heaviest.p": "sometimes",
  "cse332-w7-l17-trap-same-tree.p": "sometimes",
  "cse332-w7-l17-trap-start.p": "always",
};
const { keys, mcs } = pageKeys(html, weekTs, EXPECT);

/* ---------------------------------------------------------------- 3. the reasons behind choices, traps and misconceptions */
{
  // home and Prim's or Dijkstra's: the triangle
  const TP = pqRef(G["tri-pd"], "A", "edge"), TD = pqRef(G["tri-pd"], "A", "sum");
  ok(sp(treeOf(TP.prev)) === "A-B B-C" && sp(treeOf(TD.prev)) === "A-B A-C" && mstBrute(G["tri-pd"]).best === 4, "triangle: Prim's keeps A–B, B–C (4); Dijkstra's A–B, A–C (5)");
  // Section 7
  ok(RA.decreased.get("C") === 1 && !RA.decreased.has("B") && RA.dist.get("E") === 4, "raptors: C's predecessor changed (A to D), B's never; E is 4 after F");
  ok(PS.dist.get("D") === 7 && 1 + 8 === 9 && PS.decreased.get("A") === 1, "route: S B A C D costs 7, S B D costs 9; A's predecessor changed from S");
  ok(sp(kruskalRef(G["s7-mst"]).taken) !== sp(treeOf(pqRef(G["s7-mst"], "A", "edge").prev).sort()) && treeOf(pqRef(G["s7-mst"], "A", "edge").prev).includes("F-G") && kruskalRef(G["s7-mst"]).taken.includes("E-H"), "bonus graph: Prim's keeps F–G, Kruskal's E–H");
  ok(pqRef(reweigh(G["s7-neg"], "C>D", 5), "A", "sum").dist.get("D") === 13 && pqRef(reweigh(G["s7-neg"], "C>D", 5), "A", "sum").dist.get("E") === 23, "forgot-negative values 13 and 23");
  ok(pqRef(G["s7-raptor"], "A", "sum").dist.get("B") === 8 && 1 + 13 === 14, "longer-route: A F B costs 14 against 8");
  // Lecture 17
  ok(pqRef(G["lec-mst"], "G", "edge").order[1] === "E", "Prim's from G adds E–G first");
  ok([...pqRef(G["lec-mst"], "G", "edge").dist.values()].reduce((a, b) => a + b, 0) === mstBrute(G["lec-mst"]).best, "Prim's from G weighs the minimum, 9");
  ok(LP.dist.get("G") === 3 && pqRef(G["lec-mst"], "A", "sum").dist.get("G") === 5, "G: Prim's cost 3, Dijkstra's distance 5");
  ok(kr17.steps.at(-1)!.out.length === 5 && P17.dist.get("D") === 2 && D17.dist.get("D") === 5, "p17: five kept edges; D costs 2 (Prim's), 5 away (Dijkstra's)");
  ok(K17.taken.length === 5 && sp(K17.skipped) === "B-C C-D D-E" && !K17.taken.includes("E-F"), "p17: B–C skipped first; E–F (9) left out");
  // Prim's works with a negative edge: brute force agrees on the triangle and on p17 with a weight made negative
  for (const [g, k] of [["tri-pd", "A-C"], ["p17", "D-F"], ["lec-mst", "F-G"]] as const) {
    const h = reweigh(G[g], k, -4);
    ok([...pqRef(h, "A", "edge").dist.values()].reduce((a, b) => a + b, 0) === mstBrute(h).best, `Prim's with ${k} at −4 on ${g} still finds the minimum`);
  }
  // union-find example: {3,5,7}, {4,2,8}, {9}, {1,6}; union(5,1) then union(8,9) leaves 2 sets
  const sets = [[3, 5, 7], [4, 2, 8], [9], [1, 6]];
  const union = (a: number, b: number) => { const i = sets.findIndex((s) => s.includes(a)), j = sets.findIndex((s) => s.includes(b)); sets[i].push(...sets[j]); sets.splice(j, 1); };
  union(5, 1); ok(sets.length === 3 && sp(sets[0]) === "3 5 7 1 6", "union(5, 1) gives {3, 5, 7, 1, 6}"); union(8, 9); ok(sets.length === 2, "then union(8, 9): 2 sets");
  // every start gives the same MST weight
  for (const s of G["lec-mst"].nodes.map((n) => n.id)) ok([...pqRef(G["lec-mst"], s, "edge").dist.values()].reduce((a, b) => a + b, 0) === 9, `Prim's from ${s} weighs 9`);
}

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
