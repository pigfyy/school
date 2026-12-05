// Ground truth for every computed answer on site/cse332/w10/ (Lectures 22–24, Section 9).
// 1. Concurrency: every program (sim.ts, on week 9's scheduler) is run in every possible interleaving (explore), and
//    every pair of steps that could run at the same moment is checked for a data race (races). "Can it deadlock",
//    "can it print x, then y", "what's the lowest it can end at" are facts about all schedules.
// 2. P and NP: Euler paths by backtracking over edges, Hamiltonian paths over every order, independent sets and
//    vertex covers over every subset; the running-time table recomputed at a million steps a second.
// 3. Every animated scene replayed at both widths (shapes inside, text fits, flights have both ends, narrated sums),
//    with its end values read off its own shapes and compared with the searches above.
// 4. Every auto-graded key has an expected value computed here.
import { readFileSync } from "node:fs";
import { Cse332W9Sim as S } from "../../../site/cse332/w09/sim.ts";
import type { Init, Outcome, Prog, State } from "../../../site/cse332/w09/sim.ts";
import "../../../site/cse332/w09/lanes.ts";
import { Cse332W10Sim as W } from "../../../site/cse332/w10/sim.ts";
import type { Graph } from "../../../site/cse332/w10/sim.ts";
import { Cse332W10Boards as Scenes, GROWTH } from "../../../site/cse332/w10/scenes.ts";
import type { Shape } from "../../../site/core/board.ts";
import { checkScenes, v } from "../concurrency.ts";
import { arithmetic, fail, ok, pageKeys, pass, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const root = `${here}../../../`;
const html = readFileSync(`${root}site/cse332/w10/index.html`, "utf8");
const weekTs = readFileSync(`${root}site/cse332/w10/week.ts`, "utf8");
const yn = (b: boolean) => (b ? "yes" : "no");
const stuck = (os: Outcome[]) => os.some((o) => o.stuck);
const outs = (os: Outcome[], t: number) => S.distinct(os.map((o) => o.final.th[t].out.join(",")));
const mem = (os: Outcome[], f: string) => os.map((o) => Number(o.final.mem[f]));
const R = { this: "re" as const };

/* ---------------------------------------------------------------- 1. Lecture 22 */
const count0 = { mem: { count: 0 }, locks: { m: "re" as const } };
const incPlain = [W.inc("T1", false), W.inc("T2", false)], incSync = [W.inc("T1", true), W.inc("T2", true)];
const getters: Prog[] = [0, 1].map((t) => ({ name: `g${t}`, ops: [{ line: 0, lock: "m", unlock: "m", r: ["count"], do: (c) => { c.me.x = c.mem.count; } }] }));
const printEnd: Prog = { name: "peek", ops: [{ line: 0, r: ["end"], do: (c) => { c.out.push(String(c.mem.end)); } }] };
const K = {
  a: S.races(incPlain, count0).length > 0 ? "dr" : "?",
  b: S.races(incSync, count0).length === 0 && S.distinct(mem(S.explore(incSync, count0), "count")).length > 1 ? "bad" : "?",
  c: S.races(getters, count0).length === 0 && S.distinct(S.explore(getters, count0).map((o) => o.final.th.map((t) => t.me.x).join())).length === 1 ? "none" : "?",
  d: S.races([printEnd, W.arrPush("T2", "y")], { mem: { end: 0, a0: "x" }, locks: R }).some((r) => r.field === "end") ? "dr" : "?",
};
ok(sp(Object.values(K)) === "dr bad none dr", `problem 1: ${sp(Object.values(K))}`);
const empty = { mem: { stack: "" }, locks: R };
const pe = S.explore([W.peek("T1", false), W.pushEmpty("T2")], empty), pes = S.explore([W.peek("T1", true), W.pushEmpty("T2")], empty);
const pp = S.explore([W.peek("T1", false), W.pushPop("T2")], empty), pps = S.explore([W.peek("T1", true), W.pushPop("T2")], empty);
ok(S.races([W.peek("T1", false), W.pushEmpty("T2")], empty).length === 0 && S.races([W.peek("T1", false), W.pushPop("T2")], empty).length === 0, "peek = pop + push: no data race");
ok(outs(pe, 1).includes("true") && !outs(pes, 1).includes("true"), "isEmpty can say true after push(x); never with a synchronized peek");
ok(outs(pp, 1).includes("x,y") && outs(pp, 1).includes("y,x") && !outs(pps, 1).includes("x,y"), "thread 2 can print x, then y; never with a synchronized peek");
const arr = S.explore([W.arrPeek("T1"), W.arrPush("T2", "y")], { mem: { end: 0, a0: "x" }, locks: R }), arrS = S.explore([W.arrPeek("T1", true), W.arrPush("T2", "y")], { mem: { end: 0, a0: "x" }, locks: R });
ok(sp(outs(arr, 0)) === "null x y" && !outs(arrS, 0).includes("null"), "unlocked array peek returns x, null or y; locked, never null");
ok(S.races([W.arrPeek("T1"), W.arrPush("T2", "y")], { mem: { end: 0, a0: "x" }, locks: R }).length > 0 && S.races([W.arrPeek("T1", true), W.arrPush("T2", "y")], { mem: { end: 0, a0: "x" }, locks: R }).length === 0, "array peek: a data race unlocked, none locked");

/* ---------------------------------------------------------------- Lecture 23 */
const acct = { mem: { x: 10, y: 20 }, locks: { x: "re" as const, y: "re" as const, BANK: "re" as const } };
const tr = S.explore([W.transfer("T1", "x", "y", 1), W.transfer("T2", "y", "x", 1)], acct);
ok(stuck(tr) && tr.filter((o) => !o.stuck).every((o) => o.final.mem.x === 10 && o.final.mem.y === 20), `transferTo both ways: ${tr.filter((o) => o.stuck).length} of ${tr.length} schedules deadlock; the rest end 10 and 20`);
ok(!stuck(S.explore([W.transfer("T1", "x", "y", 1), W.transfer("T2", "x", "y", 1)], acct)), "both transfer x to y: never stuck");
const fixes = {
  bank: S.explore([W.transferBank("T1", "x", "y", 1), W.transferBank("T2", "y", "x", 1)], acct),
  fine: S.explore([W.transferFine("T1", "x", "y", 1), W.transferFine("T2", "y", "x", 1)], acct),
  order: S.explore([W.transferOrder("T1", "x", "y", 1, { x: 1, y: 2 }), W.transferOrder("T2", "y", "x", 1, { x: 1, y: 2 })], acct),
};
for (const [k, os] of Object.entries(fixes)) ok(!stuck(os) && os.every((o) => o.final.mem.x === 10 && o.final.mem.y === 20), `fix ${k}: never stuck, balances right`);
function reachable(progs: Prog[], init: Init): State[] {
  const seen = new Map<string, State>();
  const go = (s: State) => { const k = JSON.stringify(s); if (seen.has(k)) return; seen.set(k, s); progs.forEach((_, t) => { if (S.canRun(progs, s, t)) go(S.step(progs, s, t)); }); };
  go(S.run(progs, init, []).states[0]);
  return [...seen.values()];
}
const held = (s: State, t: number, names: string[]) => names.filter((n) => s.locks[n].by === t).length;
ok(reachable([W.transferFine("T1", "x", "y", 1), W.transferFine("T2", "y", "x", 1)], acct).every((s) => [0, 1].every((t) => held(s, t, ["x", "y"]) <= 1)), "fix 2: no thread ever holds two account locks");
ok(reachable([W.transferBank("T1", "x", "y", 1), W.transferBank("T2", "y", "x", 1)], acct).every((s) => [0, 1].every((t) => held(s, t, ["x", "y"]) === 0 || s.locks.BANK.by === t)), "fix 1: account locks only inside BANK");
const ord = (me: string, to: string) => W.transferOrder("t", me, to, 1, { x: 7, y: 3 }).ops.find((o) => o.lock)!.lock;
const chains = (sets: string[][]) => stuck(S.explore(sets.map((l, i) => W.lockChain(`T${i + 1}`, l)), { mem: {}, locks: { A: "re", B: "re", C: "re" } }));
const cyc = { a: chains([["A", "B"], ["B", "A"]]), b: chains([["A", "B"], ["A", "B"]]), c: chains([["A", "B"], ["B", "C"], ["C", "A"]]), d: chains([["A", "B"], ["B", "C"], ["A", "C"]]) };
ok(sp(Object.values(cyc).map(yn)) === "yes no yes no", "lock-order sets: a, c deadlock; b, d don't");
// one lock can't deadlock; one agreed order can't either (every pair of orders on up to three locks)
const orders = [["A"], ["B"], ["A", "B"], ["A", "C"], ["B", "C"], ["A", "B", "C"]];
ok(orders.every((a) => orders.every((b) => !chains([a, b]))), "trap: threads that all follow the order A, B, C never deadlock");
ok(!chains([["A"], ["A"], ["A"]]), "trap: one lock, three threads: never stuck");
const insRace = S.races([W.insert("T1", 5, true, "race"), W.insert("T2", 7, true, "race")], { mem: { b1: "1", b3: "3", size: 3 }, locks: { b1: "re", b3: "re", size: "re", table: "re" } });
ok(insRace.some((r) => r.field === "size") && S.races([W.insert("T1", 5, true, "lock"), W.insert("T2", 7, true, "lock")], { mem: { b1: "1", b3: "3", size: 3 }, locks: { b1: "re", b3: "re", size: "re", table: "re" } }).length === 0, "numElements: a data race with bucket locks only; none with its own lock");
const coarseBoth = reachable([W.insert("T1", 5, false), W.insert("T2", 7, false)], { mem: { b1: "1", b3: "3" }, locks: { table: "re" } }).some((s) => s.th.every((t) => t.pc === 2));
const fineBoth = reachable([W.insert("T1", 5, true), W.insert("T2", 7, true)], { mem: { b1: "1", b3: "3" }, locks: { b1: "re", b3: "re" } }).some((s) => s.th.every((t) => t.pc === 2));
ok(!coarseBoth && fineBoth, "two inserts into different buckets: inside at once only with a lock per bucket");

/* ---------------------------------------------------------------- Section 9 */
const ids3 = S.explore([0, 1, 2].map((t) => W.newProfile(`T${t}`, false)), { mem: { id_counter: 5 } });
const idsLocked = S.explore([W.newProfile("T1", true), W.newProfile("T2", true)], { mem: { id_counter: 5 }, locks: { idLock: "re" } });
ok(S.explore([W.newProfile("T1", false), W.newProfile("T2", false)], { mem: { id_counter: 5 } }).some((o) => o.final.th[0].me.id === o.final.th[1].me.id), "two constructors can give one id");
ok(idsLocked.every((o) => o.final.th[0].me.id !== o.final.th[1].me.id && o.final.mem.id_counter === 7), "with id_counter_lock: always two ids, counter 7");
ok(S.races([W.newProfile("T1", false), W.newProfile("T2", false)], { mem: { id_counter: 5 } }).some((r) => r.field === "id_counter"), "a data race on id_counter");
const AB = { mem: {}, locks: { A: "re" as const, B: "re" as const } };
const mf = S.explore([W.makeFriends("T1", "A", "B", null), W.makeFriends("T2", "B", "A", null)], AB), mfo = S.explore([W.makeFriends("T1", "A", "B", { A: 1, B: 2 }), W.makeFriends("T2", "B", "A", { A: 1, B: 2 })], AB);
ok(stuck(mf) && !stuck(mfo), "makeFriends both ways can deadlock; by id, never");
const tea = (sync: boolean, n: number, k: number) => S.explore(Array.from({ length: k }, (_, t) => W.addTea(`T${t}`, sync)), { mem: { drink: n }, locks: { tea: "re" } });
ok(sp(S.distinct(mem(tea(false, 7, 2), "drink"))) === "8 9" && sp(S.distinct(mem(tea(true, 7, 2), "drink"))) === "8 9", "two addLiquid from 7: 8 or 9, synchronized hasCapacity or not");
const teaRaces = (sync: boolean) => S.races([W.addTea("T1", sync), W.addTea("T2", sync)], { mem: { drink: 7 }, locks: { tea: "re" } }).length;
ok(teaRaces(false) === 0 && teaRaces(true) === 0 && !stuck(tea(false, 7, 2)) && !stuck(tea(true, 7, 2)), "BubbleTea: no data race, no deadlock either way");
const phoneInit = (n: number) => ({ mem: { phoneOn: true, numAccesses: n, numMinutes: 0 }, locks: { accessesLock: "re" as const, minutesLock: "re" as const } });
const ph = S.explore([W.accessPhone("T1", 5), W.accessPhone("T2", 5)], phoneInit(9)), phPub = S.explore([W.accessPhone("T1", 5), W.checkLimits("T2")], phoneInit(0));
const phRaces = S.races([W.accessPhone("T1", 5), W.accessPhone("T2", 5)], phoneInit(9));
ok(!stuck(ph) && phRaces.length > 0 && phRaces.every((r) => r.field === "phoneOn"), "PhoneMonitor: no deadlock; its only data race is on phoneOn");
ok(stuck(phPub) && S.races([W.accessPhone("T1", 5), W.checkLimits("T2")], phoneInit(9)).some((r) => r.field === "phoneOn"), "checkLimits public: a deadlock, and the data race stays");
const tmInit = { mem: { now: 1985, future: 2015, energy: 200 }, locks: { energyLock: "re" as const, futureLock: "re" as const } };
const TL = { energy: "energyLock", future: "futureLock" };
const mk: Record<string, (n: string, l?: typeof TL) => Prog> = { hasEnergy: (n, l) => W.hasEnergy(n, l), adjustEnergy: (n, l) => W.adjustEnergy(n, -50, l), setFuture: (n, l) => W.setFuture(n, 1955, l), backToTheFuture: (n, l) => W.backToTheFuture(n, l) };
const M4 = ["hasEnergy", "adjustEnergy", "setFuture"], M4b = [...M4, "backToTheFuture"];
const pairs = (ms: string[]) => ms.flatMap((a, i) => ms.slice(i).map((b) => [a, b] as const));
const racesOf = (a: string, b: string, l?: typeof TL) => S.races([mk[a]("T1", l), mk[b]("T2", l)], tmInit);
const tmRace = pairs(M4).some(([a, b]) => racesOf(a, b).length > 0), tmRaceB = pairs(M4b).some(([a, b]) => a === "backToTheFuture" || b === "backToTheFuture" ? racesOf(a, b).length > 0 : false);
const tmStuck = pairs(M4b).some(([a, b]) => stuck(S.explore([mk[a]("T1"), mk[b]("T2")], tmInit)));
ok(tmRace && tmRaceB && !tmStuck, "TimeMachine: data races before and after backToTheFuture; no locks, no deadlock");
ok(pairs(M4b).every(([a, b]) => racesOf(a, b, TL).length === 0 && !stuck(S.explore([mk[a]("T1", TL), mk[b]("T2", TL)], tmInit))), "the official fix (energyLock, futureLock): no pair races, none deadlocks");
{ // now is written only while both locks are held
  const p = W.backToTheFuture("T1", TL), r = S.run([p], tmInit, p.ops.map(() => 0)), k = r.states.findIndex((s, i) => i > 0 && s.mem.now !== r.states[i - 1].mem.now);
  ok(k > 0 && r.states[k - 1].locks.energyLock.by === 0 && r.states[k - 1].locks.futureLock.by === 0, "backToTheFuture writes now while holding both locks");
}
const energy3 = S.explore([0, 1, 2].map((t) => W.adjustEnergy(`T${t}`, -100)), { mem: { now: 1985, future: 2015, energy: 100 } });
const ws = W.workSpan(), ws6 = W.workSpan({ ...W.DAG, nodes: W.DAG.nodes.map((n) => (n.id === "T6" ? { ...n, w: 5 } : n)) });
// work and span by every path, independently
function allPaths(d: typeof W.DAG) {
  const w = (id: string) => d.nodes.find((n) => n.id === id)!.w, out: number[] = [];
  const go = (id: string, acc: number) => { const kids = d.edges.filter(([a]) => a === id).map(([, b]) => b); if (!kids.length) out.push(acc + w(id)); kids.forEach((k) => go(k, acc + w(id))); };
  go("T1", 0);
  return { span: Math.max(...out), work: d.nodes.reduce((a, n) => a + n.w, 0), chains: out };
}
const ap = allPaths(W.DAG);
ok(ws.work === 13 && ws.span === 7 && ap.work === 13 && ap.span === 7 && sp(ws.path) === "T1 T2 T5", "Section 9 problem 5d: work 13, span 7 along T1 → T2 → T5 (official)");
ok(ap.chains.filter((c) => c === 7).length === 2, "two chains weigh 7: T1 → T2 → T5 and T1 → T3 → T5");
ok(ws6.span === 8 && allPaths({ ...W.DAG, nodes: W.DAG.nodes.map((n) => (n.id === "T6" ? { ...n, w: 5 } : n)) }).span === 8, "T6 at 5: span 8");
ok(sp(W.amdahl(20, 4)) === "5 2" && sp(W.amdahl(20, 8)) === "10 3" && Math.abs(1 / (0.2 + 0.8 / 4) - 2.5) < 1e-12 && Math.abs(1 / (0.2 + 0.1) - 10 / 3) < 1e-12, "Amdahl, S = 0.2: 5/2 with 4, 10/3 with 8");

/* ---------------------------------------------------------------- Lecture 24 */
const G = W.GRAPHS;
const euler = (g: Graph) => W.eulerPath(g) !== null;
for (const [name, g] of Object.entries(G)) {
  const degSum = Object.values(W.degrees(g)).reduce((a, b) => a + b, 0);
  ok(degSum === 2 * g.edges.length && W.oddCount(g) % 2 === 0, `${name}: degrees add to 2|E|, so an even number are odd`);
  if (W.connected(g)) ok(euler(g) === [0, 2].includes(W.oddCount(g)), `${name}: Euler path by search ⇔ 0 or 2 odd degrees`);
}
{ // Euler's theorem on every simple graph of 4 nodes, by search
  const pairs4: [string, string][] = [["A", "B"], ["A", "C"], ["A", "D"], ["B", "C"], ["B", "D"], ["C", "D"]];
  let n = 0;
  for (let m = 1; m < 64; m++) {
    const g: Graph = { nodes: ["A", "B", "C", "D"], edges: pairs4.filter((_, i) => m >> i & 1), at: {} };
    if (!W.connected(g)) continue;
    n++;
    ok(euler(g) === [0, 2].includes(W.oddCount(g)), `Euler's theorem on graph ${m}`);
  }
  ok(n > 30, `Euler's theorem checked on ${n} connected graphs`);
}
ok(sp(W.eulerPath(G.kite)!) === "A B D A C D", "the lecture's second graph: A, B, D, A, C, D");
const bridges8: Graph = { ...G.bridges, edges: [...G.bridges.edges, ["B", "C"]] };
ok(euler(bridges8) && W.oddCount(bridges8) === 2 && W.oddCount(G.bridges) === 4, "an eighth bridge B–C makes an Euler path");
const hamAll = W.perms(G.ham.nodes);
ok(hamAll.length === 120 && W.perms([1, 2, 3, 4, 5, 6]).length === 720, "5 nodes: 120 orders; 6 nodes: 720");
ok(W.isHamPath(G.ham, ["A", "B", "D", "E", "C"]) && W.isHamPath(G.ham, ["A", "C", "E", "D", "B"]) && !W.isHamPath(G.ham, ["A", "B", "C", "D", "E"]) && !W.isHamPath(G.ham, ["B", "D", "E", "C", "B"]), "the proposed Hamiltonian paths: yes, yes, no, no");
ok(sp(hamAll[0]) === "A B C D E" && !W.isEdge(G.ham, "C", "D") && W.isHamPath(G.ham, hamAll[1]), "brute force's first two orders: ABCDE fails at C–D, ABCED works");
const party = G.party, subs = W.subsets(party.nodes);
const maxIS = Math.max(...subs.filter((s) => W.isIndependent(party, s)).map((s) => s.length)), minVC = Math.min(...subs.filter((s) => W.isCover(party, s)).map((s) => s.length));
ok(subs.length === 64 && maxIS === 3 && minVC === 3, "the party: 64 subsets, largest independent set 3, smallest cover 3");
ok(W.isIndependent(party, ["Bo", "Cy", "Ed"]) && W.isCover(party, ["Ann", "Di", "Flo"]) && !W.isIndependent(party, ["Ann", "Di", "Ed"]) && W.isIndependent(party, ["Ann", "Di", "Flo"]), "the party's sets as the page says");
ok(subs.filter((s) => s.length === 4).length === 15 && W.subsets(Array.from({ length: 10 }, (_, i) => i)).length === 1024, "15 sets of 4 guests; 10 guests have 1024 subsets");
// the running-time table, recomputed at a million steps a second
const SUP: Record<string, string> = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
const fmt = (steps: number) => {
  const s = steps / 1e6;
  if (s < 1) return "< 1 sec";
  if (s < 60) return `${Math.round(s)} sec`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  const d = s / 86400, y = s / (365 * 86400);
  if (d < 365) return `${Math.round(d)} days`;
  if (y < 1e6) return `${Math.round(y).toLocaleString("en-US")} years`;
  if (!(y < 1e25)) return "very long";
  return `10${String(Math.round(Math.log10(y))).split("").map((c) => SUP[c]).join("")} years`;
};
for (const row of GROWTH) {
  const n = Number(row.n.replaceAll(",", ""));
  ok(sp(["n²", "n³", "2ⁿ"].map((f) => fmt(W.RATES[f](n)))) === sp(row.v), `growth n = ${row.n}: ${row.v.join(" | ")}`);
}
ok(fmt(1e4 ** 2) === "2 min" && 1e4 ** 2 / 1e6 === 100, "n² at n = 10,000: 100 seconds (the lecture's 2 min)");
ok([4, 5, 10, 20].every((n) => W.RATES["n!"](n) > 2 ** n) && W.RATES["n!"](3) < 2 ** 3, "n! > 2ⁿ from n = 4 on; 3! = 6 < 8");

/* ---------------------------------------------------------------- 3. the scenes */
checkScenes(Scenes, html, arithmetic);
for (const narrow of [false, true]) {
  const at = (name: keyof typeof Scenes, k: number): Record<string, Shape> => Scenes[name](narrow).steps[k].frames.at(-1)!.s.shapes;
  const w = narrow ? " (phone)" : "";
  ok(v(at("terms", 0), "count") === "2" && v(at("terms", 1), "count") === "1" && v(at("terms", 4), "count") === "1" && S.distinct(mem(S.explore(incSync, count0), "count")).includes("1"), `terms${w}: 2, then 1, then 1 with locks (all outcomes of the search)`);
  ok(v(at("peek", 1), "t1g") === "isEmpty() = true" && v(at("peek", 2), "t1g") === "printed x, then y" && v(at("peek", 3), "t1g") === "printed y, then x", `peek${w}: isEmpty true; x then y; fixed, y then x`);
  ok(v(at("peekrace", 2), "t0g") === "returned null" && v(at("peekrace", 3), "t0g") === "returned y", `peekrace${w}: null, then y with the lock`);
  ok(v(at("deadlock", 3), "lk_x").startsWith("held: T1") && v(at("deadlock", 3), "lk_y").startsWith("held: T2") && v(at("deadlock", 3), "t0g") === "waits for y" && v(at("deadlock", 3), "t1g") === "waits for x", `deadlock${w}: each holds one and waits for the other`);
  ok([0, 1, 2].every((k) => v(at("fixes", k), "acc_x") === "10" && v(at("fixes", k), "acc_y") === "20" && v(at("fixes", k), "lk_x") === "free"), `fixes${w}: every fix ends 10 and 20, locks free`);
  ok(v(at("profile", 1), "t0id") === "id = 5" && v(at("profile", 1), "t1id") === "id = 5" && v(at("profile", 2), "t1id") === "id = 6" && v(at("profile", 3), "t1g") === "waits for A", `profile${w}: one id twice; then 5 and 6; then the deadlock`);
  ok(v(at("bubble", 2), "c8") === "T2" && v(at("bubble", 3), "c8") === "T2" && Math.max(...mem(tea(false, 7, 2), "drink")) === 9, `bubble${w}: a ninth cup, as the search allows`);
  ok(v(at("phone", 0), "lk_accessesLock") === "held: T1 ×2" && v(at("phone", 2), "t0g") === "waits for minutesLock" && v(at("phone", 2), "t1g") === "waits for accessesLock", `phone${w}: re-entered twice; then each waits for the other`);
  ok(v(at("time", 0), "energy") === "−100" && Math.min(...mem(S.explore([W.adjustEnergy("T1", -100), W.adjustEnergy("T2", -100)], { mem: { now: 1985, future: 2015, energy: 100 } }), "energy")) === -100, `time${w}: energy −100, the search's lowest`);
  const raceCells = (k: number) => Object.entries(at("time", k)).filter(([id]) => /^r\d+_\d+$/.test(id) && v(at("time", k), id).includes("race")).length;
  ok(raceCells(1) > 0 && raceCells(2) === 0, `time${w}: races without locks, none with them`);
  ok(v(at("workspan", 1), "work") === "13" && v(at("workspan", 2), "span") === "7", `workspan${w}: 13 and 7`);
  ok(v(at("euler", 1), "v_A") === "A" && (at("euler", 1).v_A as { sub?: string }).sub === `degree ${W.degrees(G.bridges).A}`, `euler${w}: A's degree ${W.degrees(G.bridges).A}`);
  ok(Scenes.euler(narrow).steps[3].title === "Walk it: A, B, D, A, C, D", `euler${w}: walks the lecture's path`);
  ok(v(at("indset", 2), "i1") === String(maxIS) && v(at("indset", 3), "i0") === String(minVC), `indset${w}: ${maxIS} and ${minVC}`);
}

/* ---------------------------------------------------------------- 4. expected values */
const EXPECT: Record<string, string> = {
  "cse332-w10-l22-kind.a": K.a, "cse332-w10-l22-kind.b": K.b, "cse332-w10-l22-kind.c": K.c, "cse332-w10-l22-kind.d": K.d,
  "cse332-w10-l22-empty.t": yn(outs(pe, 1).includes("true")),
  "cse332-w10-l22-empty.throw": yn(pe.some((o) => o.final.th[0].st === "threw")),
  "cse332-w10-l22-empty.sync": yn(outs(pes, 1).includes("true")),
  "cse332-w10-l22-lifo.yx": yn(outs(pp, 1).includes("y,x")),
  "cse332-w10-l22-lifo.xy": yn(outs(pp, 1).includes("x,y")),
  "cse332-w10-l22-lifo.sync": yn(outs(pps, 1).includes("x,y")),
  "cse332-w10-l22-arr.n": String(outs(arr, 0).length),
  "cse332-w10-l22-arr.null": yn(outs(arr, 0).includes("null")),
  "cse332-w10-l22-trap-dr.p": "always", "cse332-w10-l22-trap-sync.p": "sometimes", "cse332-w10-l22-trap-rr.p": "never", "cse332-w10-l22-trap-peek.p": "never",
  "cse332-w10-l23-cycle.a": yn(cyc.a), "cse332-w10-l23-cycle.b": yn(cyc.b), "cse332-w10-l23-cycle.c": yn(cyc.c), "cse332-w10-l23-cycle.d": yn(cyc.d),
  "cse332-w10-l23-which.f1": "many", "cse332-w10-l23-which.f2": "once", "cse332-w10-l23-which.f3": "order",
  "cse332-w10-l23-order.t1": String(ord("x", "y")), "cse332-w10-l23-order.t2": String(ord("y", "x")),
  "cse332-w10-l23-order.dl": yn(stuck(S.explore([W.transferOrder("T1", "x", "y", 1, { x: 7, y: 3 }), W.transferOrder("T2", "y", "x", 1, { x: 7, y: 3 })], acct))),
  "cse332-w10-l23-kind.a": "local", "cse332-w10-l23-kind.b": "imm", "cse332-w10-l23-kind.c": "mut", "cse332-w10-l23-kind.d": "imm",
  "cse332-w10-l23-table.more": fineBoth && !coarseBoth ? "fine" : "coarse", "cse332-w10-l23-table.resize": "coarse", "cse332-w10-l23-table.count": yn(insRace.some((r) => r.field === "size")),
  "cse332-w10-l23-trap-two.p": "always", "cse332-w10-l23-trap-order.p": "always", "cse332-w10-l23-trap-fine.p": "sometimes", "cse332-w10-l23-trap-imm.p": "always",
  "cse332-w10-s9-qc-three": String(Math.min(...mem(ids3, "id_counter"))),
  "cse332-w10-s9-qc-cups": String(Math.max(...mem(tea(false, 6, 3), "drink"))),
  "cse332-w10-s9-qc-energy": String(Math.min(...mem(energy3, "energy"))),
  "cse332-w10-s9-qc-t6": String(ws6.span),
  "cse332-w10-s9-p1.ctor": "dr", "cse332-w10-s9-p1.ctorfix": "static", "cse332-w10-s9-p1.mf": stuck(mf) ? "dl" : "none", "cse332-w10-s9-p1.mffix": stuck(mfo) ? "?" : "id",
  "cse332-w10-s9-p2.rc": yn(S.distinct(mem(tea(false, 7, 2), "drink")).length > 1), "cse332-w10-s9-p2.dl": yn(stuck(tea(false, 7, 2))), "cse332-w10-s9-p2.dr": yn(teaRaces(false) > 0),
  "cse332-w10-s9-p2.rc2": yn(S.distinct(mem(tea(true, 7, 2), "drink")).length > 1), "cse332-w10-s9-p2.dl2": yn(stuck(tea(true, 7, 2))), "cse332-w10-s9-p2.dr2": yn(teaRaces(true) > 0),
  "cse332-w10-s9-p3.rc": yn(phRaces.length > 0), "cse332-w10-s9-p3.dl": yn(stuck(ph)), "cse332-w10-s9-p3.dr": yn(phRaces.length > 0),
  "cse332-w10-s9-p3.rc2": "yes", "cse332-w10-s9-p3.dl2": yn(stuck(phPub)), "cse332-w10-s9-p3.dr2": "yes",
  "cse332-w10-s9-p4.rc": yn(tmRace), "cse332-w10-s9-p4.dl": yn(pairs(M4).some(([a, b]) => stuck(S.explore([mk[a]("T1"), mk[b]("T2")], tmInit)))), "cse332-w10-s9-p4.dr": yn(tmRace),
  "cse332-w10-s9-p4.rc2": yn(tmRaceB), "cse332-w10-s9-p4.dl2": yn(tmStuck), "cse332-w10-s9-p4.dr2": yn(tmRaceB), "cse332-w10-s9-p4.now": "both",
  "cse332-w10-s9-p5.work": String(ws.work), "cse332-w10-s9-p5.span": String(ws.span), "cse332-w10-s9-p5.more": "neither",
  "cse332-w10-s9-p5.p4": W.amdahl(20, 4).join("/"), "cse332-w10-s9-p5.p8": W.amdahl(20, 8).join("/"),
  "cse332-w10-s9-trap-safe.p": "sometimes", "cse332-w10-s9-trap-two.p": "sometimes",
  "cse332-w10-l24-qc-sec": String(1e4 ** 2 / 1e6),
  "cse332-w10-l24-qc-720": String(W.perms([1, 2, 3, 4, 5, 6]).length),
  "cse332-w10-l24-qc-subsets": String(W.subsets(Array.from({ length: 10 }, (_, i) => i)).length),
  "cse332-w10-l24-euler.sq": yn(euler(G.square)), "cse332-w10-l24-euler.star": yn(euler(G.star)), "cse332-w10-l24-euler.br": yn(euler(G.bridges)),
  "cse332-w10-l24-ham.a": yn(W.isHamPath(G.ham, ["A", "B", "D", "E", "C"])), "cse332-w10-l24-ham.b": yn(W.isHamPath(G.ham, ["A", "B", "C", "D", "E"])), "cse332-w10-l24-ham.c": yn(W.isHamPath(G.ham, ["B", "D", "E", "C", "B"])), "cse332-w10-l24-ham.n": String(hamAll.length),
  "cse332-w10-l24-party.is1": yn(W.isIndependent(party, ["Bo", "Cy", "Ed"])), "cse332-w10-l24-party.max": String(maxIS), "cse332-w10-l24-party.vc1": yn(W.isCover(party, ["Ann", "Di", "Flo"])), "cse332-w10-l24-party.min": String(minVC),
  "cse332-w10-l24-class.euler": "p", "cse332-w10-l24-class.ham": "np", "cse332-w10-l24-class.vc": "np", "cse332-w10-l24-class.sp": "p", "cse332-w10-l24-class.chess": "exp",
  "cse332-w10-l24-trap-pnp.p": "always", "cse332-w10-l24-trap-exp.p": "sometimes", "cse332-w10-l24-trap-odd.p": "always", "cse332-w10-l24-trap-fact.p": "always",
};
const { keys, mcs } = pageKeys(html, weekTs, EXPECT);

/* ---------------------------------------------------------------- 5. the reasons behind choices and misconceptions */
ok(Math.max(...mem(ids3, "id_counter")) === 8 && !mem(ids3, "id_counter").includes(5), "three constructors: 6 to 8; 8 is no overlap, 5 impossible (misconceptions)");
ok(Math.max(...mem(tea(false, 6, 3), "drink")) === 9 && mem(tea(false, 6, 3), "drink").includes(8) && Math.max(...mem(tea(false, 5, 3), "drink")) === 8, "three teas from 6: up to 9 (8 if each checks after the pushes); from 5, never past 8");
ok(Math.min(...mem(energy3, "energy")) === -200 && mem(energy3, "energy").includes(-100) && mem(energy3, "energy").includes(0), "three adjustEnergy(−100): −200 lowest; −100 and 0 also possible");
ok(W.amdahl(20, 4)[0] / W.amdahl(20, 4)[1] !== 4, "Amdahl misconception 4: dividing everything by 4");
ok(2 ** 6 === 64 && 2 ** 5 === 32 && W.perms([1, 2, 3, 4, 5]).length === 120, "2ⁿ misconceptions: 64 and 32 subsets, not orders");
ok(ord("x", "y") === "y" && ord("y", "x") === "y", "fix 3 with acctNum 7 and 3: both threads lock y first");
ok(!stuck(S.explore([W.peek("T1", true), W.pushPop("T2")], empty)) && pps.every((o) => o.final.locks.this.by === null), "synchronized peek: re-entrant, never stuck, the lock always freed");

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
