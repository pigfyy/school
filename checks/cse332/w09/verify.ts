// Ground truth for every computed answer on site/cse332/w09/ (Lecture 21, Locks).
// 1. Every schedule: the lecture's programs (sim.ts) are run in every possible interleaving (explore), so each answer
//    about "can it happen" or "what can it end as" is a fact about all orders, not one picked by hand. The scheduler
//    itself is checked first against small facts computed by hand-written loops here.
// 2. Every animated scene is replayed at both widths: shapes inside the picture, text inside its box, both ends of
//    every flight, every narrated sum; then its end values are compared with the scheduler's outcome sets.
// 3. Every auto-graded key has an expected value computed here.
import { readFileSync } from "node:fs";
import { Cse332W9Sim as S } from "../../../site/cse332/w09/sim.ts";
import "../../../site/cse332/w09/lanes.ts";
import type { Init, Prog, State } from "../../../site/cse332/w09/sim.ts";
import { Cse332W9Boards as Scenes } from "../../../site/cse332/w09/scenes.ts";
import { checkScenes, v } from "../concurrency.ts";
import { arithmetic, fail, ok, pageKeys, pass, sp } from "../graphs.ts";

const here = new URL(".", import.meta.url).pathname;
const root = `${here}../../../`;
const html = readFileSync(`${root}site/cse332/w09/index.html`, "utf8");
const weekTs = readFileSync(`${root}site/cse332/w09/week.ts`, "utf8");

/* ---------------------------------------------------------------- 0. the scheduler itself */
// interleavings of a steps and b steps: C(a + b, a); two 2-step threads with no waiting have 6 schedules
const cnt = S.explore([S.increments("T1", 1), S.increments("T2", 1)], { mem: { count: 0 } });
ok(cnt.length === 6 && sp(S.distinct(cnt.map((o) => o.final.mem.count as number))) === "1 2", "count++ in two threads: 6 schedules, ends 1 or 2");
// a plain loop over every interleaving of 4 + 4 steps (70), for the counter with two increments each
{
  const finals = new Set<number>();
  for (let mask = 0; mask < 256; mask++) {
    if ([...Array(8)].filter((_, i) => mask >> i & 1).length !== 4) continue;
    let count = 0; const x = [0, 0], pc = [0, 0];
    for (let i = 0; i < 8; i++) { const t = mask >> i & 1; if (pc[t] % 2 === 0) x[t] = count; else count = x[t] + 1; pc[t]++; }
    finals.add(count);
  }
  const r = S.explore([S.increments("T1", 2), S.increments("T2", 2)], { mem: { count: 0 } });
  ok(r.length === 70 && sp(S.distinct(r.map((o) => o.final.mem.count as number))) === sp([...finals].sort()), `two increments each: 70 schedules, ends ${sp([...finals].sort())} (a plain loop agrees)`);
}

/* every reachable state, for "can both be inside at once" questions */
function reachable(progs: Prog[], init: Init): State[] {
  const seen = new Map<string, State>();
  const go = (s: State) => { const k = JSON.stringify(s); if (seen.has(k)) return; seen.set(k, s); progs.forEach((_, t) => { if (S.canRun(progs, s, t)) go(S.step(progs, s, t)); }); };
  go(S.run(progs, init, []).states[0]);
  return [...seen.values()];
}
const bal = (o: { final: State }) => o.final.mem.balance as number;
const W = (a: number, b: number, start: number) => S.explore([S.withdraw("T1", a), S.withdraw("T2", b)], { mem: { balance: start } });

/* ---------------------------------------------------------------- 1. the lecture's programs, every schedule */
const Q = S.explore([S.enqueue("T1", 1), S.enqueue("T2", 2)], { mem: { front: null, back: null } });
const qLists = S.distinct(Q.map((o) => S.listFrom(o.final.mem).join(",")));
ok(sp(qLists) === "n1 n1,n2 n2 n2,n1", `two enqueues on an empty queue end as ${sp(qLists)}: a node can be lost`);
const bank = W(100, 75, 150);
ok(sp(S.distinct(bank.map(bal))) === "50 75", "withdraw(100) and withdraw(75) from 150 end at 50 or 75");
ok(bank.some((o) => o.final.th.every((t) => t.st === "done")), "some order lets both withdrawals succeed (175 from 150)");
const noB = S.explore([S.withdrawNoB("T1", 100), S.withdrawNoB("T2", 75)], { mem: { balance: 150 } });
ok(S.distinct(noB.map(bal)).includes("-25"), "without b, the balance can reach −25");
const busyInit = { mem: { balance: 150, busy: false } };
const busyBoth = reachable([S.busyWithdraw("T1", 100), S.busyWithdraw("T2", 75)], busyInit).some((s) => s.th.every((t) => t.st === "run" && t.pc >= 2 && t.pc <= 6));
ok(busyBoth, "the busy flag: both threads can be between busy = true and busy = false at once");
const lockInit = (balance: number) => ({ mem: { balance }, locks: { lk: "re" as const } });
const locked = reachable([S.lockedWithdraw("T1", 100), S.lockedWithdraw("T2", 75)], lockInit(150));
ok(!locked.some((s) => s.th.every((t) => t.st === "run" && t.pc >= 1 && t.pc <= 5)), "with lk, the two critical sections never overlap");
ok(sp(S.distinct(S.explore([S.lockedWithdraw("T1", 100), S.lockedWithdraw("T2", 75)], lockInit(150)).map(bal))) === "50 75", "with lk: 50 or 75, and never both withdrawals");
ok(S.explore([S.lockedWithdraw("T1", 100), S.lockedWithdraw("T2", 75)], lockInit(150)).every((o) => o.final.th.some((t) => t.st === "threw")), "with lk, one of the two always throws");
const throwThen = S.explore([S.lockedWithdraw("T1", 500), S.lockedWithdraw("T2", 10)], lockInit(150));
ok(throwThen.some((o) => o.stuck && o.order[0] === 0), "no finally: after withdraw(500) throws, withdraw(10) waits forever");
const fin = S.explore([S.finallyWithdraw("T1", 500), S.finallyWithdraw("T2", 10)], lockInit(150));
ok(fin.every((o) => !o.stuck && o.final.locks.lk.by === null && bal(o) === 140), "with finally: never stuck, lk free, balance 140");
const closeLocked: Prog = { name: "close", fin: 3, ops: [{ line: 1, lock: "lk" }, { line: 2, do: (c) => { c.me.b = c.mem.balance; } }, { line: 3, do: (c) => { c.mem.balance = 0; return "end"; } }, { line: 4, unlock: "lk" }] };
const C = S.explore([S.finallyWithdraw("T1", 100), S.closeAccount("T2")], lockInit(150)), CL = S.explore([S.finallyWithdraw("T1", 100), closeLocked], lockInit(150));
ok(C.some((o) => bal(o) === 50 && o.final.th[1].out[0] === "150"), "closeAccount without lk: it can pay out 150 and leave 50");
ok(CL.every((o) => bal(o) === 0), "closeAccount with lk too: the account always ends at 0");
const plain = S.explore([S.reentrantWithdraw("T1", 100)], { mem: { balance: 150 }, locks: { lk: "plain" } });
const re = S.explore([S.reentrantWithdraw("T1", 100)], { mem: { balance: 150 }, locks: { lk: "re" } });
ok(plain.length === 1 && plain[0].stuck && plain[0].final.locks.lk.by === 0, "a plain lock: withdraw waits on itself at getBalance");
ok(re.length === 1 && !re[0].stuck && bal(re[0]) === 50 && re[0].final.locks.lk.by === null, "a re-entrant lock: 50, and lk is free at the end");

/* nested synchronized calls: the lecture's count at each acquire */
function layers(calls: string[]): number[] { // "+" acquires, "-" releases; returns the count after each acquire
  const ops = calls.map((c) => (c === "+" ? { line: 0, lock: "m" } : { line: 0, unlock: "m" }));
  const r = S.run([{ name: "t", ops }], { mem: {}, locks: { m: "re" } }, calls.map(() => 0));
  return calls.map((c, i) => (c === "+" ? r.states[i + 1].locks.m.n : -1)).filter((n) => n >= 0);
}
const fgh = layers(["+", "+", "+", "-", "-", "-"]); // f → g → h
const tally = layers(["+", "+", "-", "+", "+", "-", "-", "-"]); // a: b, then c → b
const tallyEnd = S.run([{ name: "t", ops: ["+", "+", "-", "+", "+", "-", "-", "-"].map((c) => (c === "+" ? { line: 0, lock: "m" } : { line: 0, unlock: "m" })) }], { mem: {}, locks: { m: "re" } }, [0, 0, 0, 0, 0, 0, 0, 0]).states.at(-1)!;

/* ---------------------------------------------------------------- 2. the scenes, at both widths */
checkScenes(Scenes, html, arithmetic);
for (const narrow of [false, true]) {
  const at = (name: keyof typeof Scenes, k: number) => Scenes[name](narrow).steps[k].frames.at(-1)!.s.shapes;
  const w = narrow ? " (phone)" : "";
  ok(v(at("queue", 3), "n2") === "2" && (at("queue", 3).n2 as { sub?: string }).sub === "lost" && v(at("queue", 3), "front") === "node 1", `queue${w}: front at node 1, node 2 lost, as in ${qLists[0]}`);
  ok(v(at("bank", 1), "bal") === "50" && v(at("bank", 1), "paid") === "paid out: 100", `bank${w}: the OK order ends 50, 100 paid`);
  ok(v(at("bank", 2), "bal") === "50" && v(at("bank", 2), "paid") === "paid out: 175" && S.distinct(bank.map(bal)).includes("50"), `bank${w}: the lost update ends 50 with 175 paid, an outcome of the full search`);
  ok(v(at("bank", 3), "bal") === "−25", `bank${w}: without b, −25`);
  ok(v(at("lock", 0), "busy") === "true" && v(at("lock", 0), "t0b") === "b = 150" && v(at("lock", 0), "t1b") === "b = 150", `lock${w}: the busy flag lets both read 150`);
  ok(v(at("lock", 1), "lk") === "held: T1" && v(at("lock", 1), "t1g") === "waits for lk", `lock${w}: T1 holds lk, T2 waits`);
  ok(v(at("lock", 3), "lk") === "held: T2" && v(at("lock", 3), "t1g") === "threw: too large", `lock${w}: T2 threw and still holds lk`);
  ok(v(at("lock", 4), "lk") === "free" && v(at("lock", 4), "bal") === "50", `lock${w}: with finally, lk ends free at 50`);
  ok(v(at("lock", 5), "bal") === "50" && v(at("lock", 5), "t1g") === "returned 150", `lock${w}: closeAccount pays 150, withdraw leaves 50`);
  ok(v(at("reentrant", 1), "holder") === "T1" && v(at("reentrant", 1), "t0g") === "waits for lk, which it holds", `reentrant${w}: the plain lock waits on itself`);
  ok(v(at("reentrant", 2), "count") === "0" && v(at("reentrant", 3), "holder") === "none" && v(at("reentrant", 3), "bal") === "50", `reentrant${w}: count back to 0, then free, balance 50`);
}

/* ---------------------------------------------------------------- 3. expected values */
const trio = W(50, 120, 200);
const rq21 = S.run([S.enqueue("T1", 1), S.enqueue("T2", 2)], { mem: { front: null, back: null } }, S.order("2 2 2 1 1 1"));
const r200 = S.run([S.withdraw("T1", 50), S.withdraw("T2", 120)], { mem: { balance: 200 } }, S.order("1 2 1 1 1 2 2 2"));
const neg = S.explore([S.withdrawNoB("T1", 100), S.withdrawNoB("T2", 100)], { mem: { balance: 150 } });
const two2 = S.explore([S.increments("T1", 2), S.increments("T2", 2)], { mem: { count: 0 } }).map((o) => o.final.mem.count as number);
const yn = (b: boolean) => (b ? "yes" : "no");
const EXPECT: Record<string, string> = {
  "cse332-w9-l21-qc-200": String(r200.states.at(-1)!.mem.balance),
  "cse332-w9-l21-qc-depth": String(fgh[2]),
  "cse332-w9-l21-orders.seq": String(S.run([S.withdraw("T1", 50), S.withdraw("T2", 120)], { mem: { balance: 200 } }, S.order("1 1 1 1 2 2 2 2")).states.at(-1)!.mem.balance),
  "cse332-w9-l21-orders.max": String(Math.max(...trio.map(bal))),
  "cse332-w9-l21-orders.n": String(S.distinct(trio.map(bal)).length),
  "cse332-w9-l21-count.max": String(Math.max(...two2)),
  "cse332-w9-l21-count.min": String(Math.min(...two2)),
  "cse332-w9-l21-busy.both": yn(busyBoth),
  "cse332-w9-l21-busy.why": "split",
  "cse332-w9-l21-throw.held": yn(S.run([S.lockedWithdraw("T1", 500)], lockInit(150), [0, 0, 0, 0]).states.at(-1)!.locks.lk.by === 0),
  "cse332-w9-l21-throw.t2": throwThen.some((o) => o.stuck) ? "forever" : "ok",
  "cse332-w9-l21-throw.fix": "finally",
  "cse332-w9-l21-layers.inb": String(tally[1]),
  "cse332-w9-l21-layers.inner": String(tally[3]),
  "cse332-w9-l21-layers.after": tallyEnd.locks.m.by === null ? "free" : "held",
  "cse332-w9-l21-same.v1": "a",
  "cse332-w9-l21-same.v2": "a",
  "cse332-w9-l21-same.v3": "lk",
  "cse332-w9-l21-trap-reads.p": "never",
  "cse332-w9-l21-trap-stale.p": "always",
  "cse332-w9-l21-trap-holder.p": "never",
  "cse332-w9-l21-trap-lock.p": "sometimes",
};
const { keys, mcs } = pageKeys(html, weekTs, EXPECT);

/* ---------------------------------------------------------------- 4. the reasons behind choices, traps and misconceptions */
ok(sp(S.listFrom(rq21.states.at(-1)!.mem)) === "n2 n1", "quick check: thread 2 first gives the queue 2, 1");
ok(r200.states.at(-1)!.th.every((t) => t.st === "done") && 200 - 50 - 120 === 30 && 200 - 50 === 150, "200: both succeed when both read first; 30 is the one-at-a-time answer, 150 the other writer's");
ok(Math.min(...neg.map(bal)) === -50, "without b, two withdraw(100) from 150 can reach −50");
ok(sp(S.distinct(trio.map(bal))) === "30 80 150", "problem 1: 30, 80 and 150");
ok(!two2.includes(1) && two2.includes(2), "problem 2: never 1 (misconception), 2 is possible");
ok(sp(fgh) === "0 1 2" && sp(tally) === "0 1 1 2", "counts: f g h give 0 1 2; a b c b give 0 1 1 2");
ok(S.races([S.increments("A", 0), S.increments("B", 0)], { mem: { count: 0 } }).length === 0 && S.races([{ name: "r1", ops: [{ line: 0, r: ["x"] }] }, { name: "r2", ops: [{ line: 0, r: ["x"] }] }], { mem: { x: 0 } }).length === 0, "two reads are never a data race");
for (const [a, b, start] of [[100, 75, 150], [50, 120, 200], [30, 30, 100], [80, 90, 100]]) {
  // both reads before the first write: the last write erases the other
  const all = S.explore([S.withdraw("T1", a), S.withdraw("T2", b)], { mem: { balance: start } });
  for (const o of all) {
    const r = S.run([S.withdraw("T1", a), S.withdraw("T2", b)], { mem: { balance: start } }, o.order);
    const reads = r.ran.map((x, i) => (x.line === 1 ? i : -1)).filter((i) => i >= 0), firstWrite = r.ran.findIndex((x) => x.line === 4);
    if (reads.length === 2 && (firstWrite < 0 || reads[1] < firstWrite)) ok([start, start - a, start - b].includes(bal(o)) && bal(o) !== start - a - b, `trap: both read ${start} first, withdraw ${a} and ${b}: one shows (${bal(o)})`);
  }
}
ok(!re[0].stuck, "trap: the holder never waits on its own re-entrant lock");

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);
