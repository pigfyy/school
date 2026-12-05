/* CSE 332 w10 · the animated scenes on Lectures 22–24's and Section 9's pages (core/board.ts plays them). The
   concurrency scenes are drawn from runs of week 9's scheduler (../w09/sim.ts) over this week's programs (sim.ts), laid
   out with week 9's lanes (../w09/lanes.ts); the P/NP scenes from sim.ts's graphs. Each is a function of the width
   (narrow: a phone) and pure, so checks/cse332/w10/verify.ts replays every scene at both widths.
     terms      race condition; data race (a write and a read at once); two reads; synchronized steps, still wrong
     peek       peek = pop + push: isEmpty sees the gap; LIFO broken; synchronized peek
     peekrace   peek reads array[end] without the lock, between push's ++end and its store
     deadlock   x.transferTo(1, y) and y.transferTo(1, x): one order works, another deadlocks
     fixes      one BANK lock; one lock at a time; lower account number first
     memory     thread-local, shared immutable, shared mutable
     grain      one lock for the table, one per bucket, and numElements
     profile    Section 9 problem 1: id_counter++ in two constructors; makeFriends both ways
     bubble     problem 2: two addLiquid calls fill a drink past 8
     phone      problem 3: re-entrant checkLimits, the phoneOn data race, a deadlock once checkLimits is public
     time       problem 4: adjustEnergy twice goes negative; which pairs race; the two locks
     workspan   problem 5: work, span and Amdahl's law
     growth     polynomial and exponential running times at a million steps a second
     euler      the seven bridges, degrees, and an Euler path walked edge by edge
     hamilton   checking a Hamiltonian path is fast; finding one tries orders
     classes    P, NP and EXP, with the lecture's problems placed in them
     indset     the party: an independent set and a vertex cover, checked fast, found by trying subsets */
import type { Board, BStep, Cell, Fly, Shape, Tone } from "../../core/board.ts";
import type { Lay } from "../w09/lanes.ts";
import type { Cse332W9Sim, Prog, Run, Th } from "../w09/sim.ts";
import type { Cse332W10Sim, Graph } from "./sim.ts";

type Sh = Record<string, Shape>;
const S9 = (): typeof Cse332W9Sim => globalThis.Cse332W9Sim;
const T = (): typeof Cse332W10Sim => globalThis.Cse332W10Sim;
const K = () => globalThis.Cse332Lanes;
const items = (v: unknown) => String(v ?? "").split(" ").filter(Boolean);

/* ---------------------------------------------------------------- lanes from a run
   Each thread's lit line is where it is; a red line is where it waits for a lock (or threw, or, with next, the step it
   is about to take at a racy moment). off: the listing shown starts at that line of the program's code. */
type LV = { title: string; code: string[]; off?: number; locals?: (th: Th) => [string, string, string][]; done?: (th: Th) => string };
function lanes(G: Lay, progs: Prog[], r: Run, k: number, views: LV[], o: { next?: boolean; calm?: boolean } = {}): Sh {
  const { lane, where } = K(), s = r.states[k], at = where(r, k, views.length), sh: Sh = {};
  views.forEach((v, t) => {
    const th = s.th[t], blocked = at[t].blocked && th.st === "run", off = v.off ?? 0;
    const nextOp = th.st === "run" ? progs[t].ops[th.pc] : undefined;
    const line = o.next && nextOp ? nextOp.line - off : at[t].line == null ? null : at[t].line - off;
    const red = blocked || th.st === "threw" || (!!o.next && !o.calm);
    Object.assign(sh, lane(G, t, {
      title: v.title, code: v.code, hl: red ? null : line, bad: red ? line : null, locals: v.locals?.(th) ?? [],
      tag: blocked ? `waits for ${nextOp?.lock}` : th.st === "threw" ? "threw" : th.st === "done" ? v.done?.(th) ?? "returned" : undefined,
      tagTone: blocked ? "amber" : th.st === "threw" ? "wrong" : "right",
    }));
  });
  return sh;
}
const local = (key: string, name = key) => (th: Th): [string, string, string][] => (th.me[key] === undefined ? [] : [[key, name, K().num(th.me[key])]]);
/** a lock as a cell: its holder (and count when re-entered), the lock's name under it */
function lockCell(x: number, y: number, w: number, h: number, r: Run, k: number, name: string, label = `lock ${name}`, waiting?: string) {
  const { cell, TONE } = K(), l = r.states[k].locks[name];
  const v = l.by === null ? "free" : `held: T${l.by + 1}${l.n ? ` ×${l.n + 1}` : ""}`;
  return cell(x, y, w, h, v, { sub: waiting ? `${label} · ${waiting}` : label, size: 13, tone: l.by === null ? "ink" : TONE[l.by], look: l.by === null ? undefined : "solid" });
}
/** who waits for a lock at state k (a thread whose last try was blocked on it) */
function waiters(progs: Prog[], r: Run, k: number, name: string) {
  const at = K().where(r, k, progs.length), s = r.states[k];
  return progs.map((p, t) => (at[t].blocked && s.th[t].st === "run" && p.ops[s.th[t].pc].lock === name ? `T${t + 1} waits` : "")).filter(Boolean).join(", ") || undefined;
}
/** a chip for each lock just taken */
function lockFlies(r: Run, k: number, names: string[]): Fly[] {
  const { TONE } = K(), a = r.states[k - 1], b = r.states[k], x = r.ran[k - 1];
  if (x.blocked) return [];
  return names.filter((n) => a.locks[n].by === null && b.locks[n].by !== null).map((n) => ({ from: `t${x.t}n`, to: `lk_${n}`, v: `T${x.t + 1}`, tone: TONE[x.t] }));
}

/* ================================================================ Lecture 22 */
function terms(narrow: boolean): Board {
  const { cell, fr, layout, play, num, TONE } = K(), S = S9(), W = T();
  const plain = [W.inc("T1", false), W.inc("T2", false)], synced = [W.inc("T1", true), W.inc("T2", true)], readers = [W.reader("T1"), W.reader("T2")];
  const init = { mem: { count: 0 }, locks: { m: "re" as const } };
  const rA = S.run(plain, init, S.order("1 1 2 2")), rB = S.run(plain, init, S.order("1 2 1 2")), rS = S.run(synced, init, S.order("1 2 1 2")), rR = S.run(readers, init, []);
  const INC = ["int x = count;", "count = x + 1;"], SYNC = ["int x = read();   // synchronized", "write(x + 1);     // synchronized"], READ = ["int x = count;"];
  const G = layout(narrow, 2, 2, narrow ? 64 : 0);
  const M = narrow ? { cx: 10, cy: 4, cw: 150, lx: 180, ly: 4, lw: 150, h: 50 } : { cx: G.mid.x + 43, cy: 4, cw: 150, lx: G.mid.x + 43, ly: 62, lw: 150, h: 44 };
  const paint = (r: Run, progs: Prog[], code: string[], k: number, o: { tone?: Tone; next?: boolean; calm?: boolean; lock?: boolean } = {}): Sh => {
    const sh: Sh = { count: cell(M.cx, M.cy, M.cw, narrow ? M.h : 50, num(r.states[k].mem.count), { sub: "count", size: 18, tone: o.tone ?? "ink", look: o.tone ? "fill" : undefined }) };
    if (o.lock) sh.lk_m = lockCell(M.lx, narrow ? M.ly : M.ly, M.lw, narrow ? M.h : 44, r, k, "m", "read/write lock");
    return { ...sh, ...lanes(G, progs, r, k, [0, 1].map(() => ({ title: progs === readers ? "read count" : "count++", code, locals: local("x") })), { next: o.next, calm: o.calm }) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (x.blocked) return undefined;
    if (b.th[x.t].me.x !== a.th[x.t].me.x) return [{ from: "count", to: `t${x.t}x`, v: num(b.th[x.t].me.x), tone: TONE[x.t] }];
    if (b.mem.count !== a.mem.count) return [{ from: `t${x.t}x`, to: "count", v: num(b.mem.count), tone: TONE[x.t] }];
    return undefined;
  };
  const steps: BStep[] = [
    { title: "One order: one, then the other", say: `Two threads each add 1 to count, which starts at 0. Thread 1 reads and writes, then thread 2: 0 + 1 + 1 = ${rA.states[4].mem.count}.`, frames: [fr(paint(rA, plain, INC, 0)), ...play(rA, 0, 4, (k) => paint(rA, plain, INC, k, { tone: k === 4 ? "right" : undefined }), flyOf(rA))] },
    { title: "Another order: both read 0", say: `Same code: both read 0, so both write 1. Count ends at ${rB.states[4].mem.count}.`, frames: [fr(paint(rB, plain, INC, 0)), ...play(rB, 0, 4, (k) => paint(rB, plain, INC, k, { tone: k === 4 ? "wrong" : undefined }), flyOf(rB), { last: { punch: ["A race condition: the result depends on the schedule."] } })] },
    { title: "A data race: a write and a read at once", say: "Here thread 1 is about to write count while thread 2 is about to read it, and nothing stops both happening at the same moment. That is a data race; two writes would be one too.", frames: [fr(paint(rA, plain, INC, 1, { next: true, tone: "wrong" }))] },
    { title: "Two reads: no data race", say: "If both threads only read, nothing changes. Reads at the same moment are never a data race.", frames: [fr(paint(rR, readers, READ, 0, { next: true, calm: true, tone: "right" }))] },
    {
      title: "Locked steps, still wrong", say: `Make read() and write() synchronized. No two accesses to count can overlap now: no data race. But read, read, write, write still ends at ${rS.states[4].mem.count}.`,
      frames: [fr(paint(rS, synced, SYNC, 0, { lock: true })), ...play(rS, 0, 4, (k) => paint(rS, synced, SYNC, k, { lock: true, tone: k === 4 ? "wrong" : undefined }), flyOf(rS), { last: { punch: ["A bad interleaving: a race condition with no data race.", "Each step is safe; the gap between them isn't."] } })],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* a stack drawn as a column of slots, bottom first */
function stackShapes(x: number, y0: number, w: number, h: number, n: number, st: string[], tone: (i: number) => Tone | undefined): Sh {
  const { cell, txt } = K(), sh: Sh = {};
  for (let i = 0; i < n; i++) sh[`s${i}`] = cell(x, y0 - (i + 1) * (h + 4), w, h, st[i] ?? "", { look: st[i] ? "fill" : "ghost", tone: st[i] ? tone(i) ?? "accent" : undefined, size: 14 });
  sh.stackLab = txt(x + w / 2, y0 + 10, "stack", { size: 12, tone: "soft" });
  return sh;
}
function peek(narrow: boolean): Board {
  const { fr, layout, play, TONE } = K(), S = S9(), W = T(), init = { mem: { stack: "" }, locks: { this: "re" as const } };
  const pA = [W.peek("T1", false), W.pushEmpty("T2")], pB = [W.peek("T1", false), W.pushPop("T2")], pC = [W.peek("T1", true), W.pushPop("T2")];
  const rA = S.run(pA, init, S.order("2 1 2 1 1")), rB = S.run(pB, init, S.order("2 1 2 1 1 2 2")), rC = S.run(pC, init, S.order("2 1 1 2 1 1 2 2 2"));
  const G = layout(narrow, 2, W.PEEK.length, narrow ? 140 : 0);
  const M = narrow ? { sx: 30, sy: 122, sw: 110, sh: 24, lx: 180, ly: 40, lw: 150 } : { sx: G.mid.x + 18, sy: G.H - 22, sw: 90, sh: 26, lx: G.mid.x + 124, ly: 50, lw: 110 };
  const paint = (r: Run, progs: Prog[], codes: string[][], k: number, o: { lock?: boolean; t2done?: (th: Th) => string } = {}): Sh => {
    const s = r.states[k], st = items(s.mem.stack), sh: Sh = stackShapes(M.sx, M.sy, M.sw, M.sh, 4, st, (i) => (st[i] === "x" ? "accent" : "s3"));
    if (o.lock) sh.lk_this = lockCell(M.lx, M.ly, M.lw, 44, r, k, "this", "lock this", waiters(progs, r, k, "this"));
    return { ...sh, ...lanes(G, progs, r, k, [{ title: "peek()", code: codes[0], locals: local("ans") }, { title: codes[1] === W.PUSH_EMPTY ? "push, isEmpty" : "push ×2, pop ×2", code: codes[1], locals: local("empty", "b"), done: o.t2done }]) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = items(r.states[k - 1].mem.stack), b = items(r.states[k].mem.stack);
    if (x.blocked) return undefined;
    if (b.length > a.length) return [{ from: x.t === 0 ? "t0ans" : "t1n", to: `s${b.length - 1}`, v: b.at(-1)!, tone: TONE[x.t] }];
    if (b.length < a.length) return [{ from: `s${a.length - 1}`, to: x.t === 0 ? "t0ans" : "t1n", v: a.at(-1)!, tone: TONE[x.t] }];
    return undefined;
  };
  const prints = (th: Th) => `printed ${th.out.join(", then ")}`;
  const isEmptyDone = (th: Th) => `isEmpty() = ${th.out[0]}`;
  const A = [W.PEEK, W.PUSH_EMPTY], B = [W.PEEK, W.PUSH_POP], C = [W.PEEK_SYNC, W.PUSH_POP];
  const steps: BStep[] = [
    { title: "peek: pop, then push it back", say: "Every stack method is synchronized; peek is not. It pops the top, then pushes it back, and in between the stack is missing its top.", frames: [fr(paint(rA, pA, A, 0)), ...play(rA, 0, 2, (k) => paint(rA, pA, A, k, { t2done: isEmptyDone }), flyOf(rA))] },
    { title: "isEmpty looks in the gap", say: `Thread 2 pushed x and never popped, yet isEmpty() returns ${rA.states.at(-1)!.th[1].out[0]}.`, frames: play(rA, 2, rA.ran.length, (k) => paint(rA, pA, A, k, { t2done: isEmptyDone }), flyOf(rA), { last: { punch: ["No data race: every access holds the lock.", "Still wrong: a bad interleaving exposed peek's middle state."] } }) },
    { title: "push, push, pop, pop: out of order", say: `Thread 2 should print y, then x. peek pops x and pushes it back on top of y, so thread 2 ${prints(rB.states.at(-1)!.th[1])}.`, frames: [fr(paint(rB, pB, B, 0, { t2done: prints })), ...play(rB, 0, rB.ran.length, (k) => paint(rB, pB, B, k, { t2done: prints }), flyOf(rB), { ms: 550, hold: 350, last: { punch: ["Stack order is broken."] } })] },
    {
      title: "Fix: a synchronized peek", say: "peek now holds the stack's lock from its pop to its push, so thread 2's push waits. Re-entrant: peek's own pop and push still get in.",
      frames: [fr(paint(rC, pC, C, 0, { lock: true, t2done: prints })), ...play(rC, 0, rC.ran.length, (k) => paint(rC, pC, C, k, { lock: true, t2done: prints }), flyOf(rC), { ms: 550, hold: 350, last: { punch: [`A bigger critical section: thread 2 ${prints(rC.states.at(-1)!.th[1])}.`] } })],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

function peekrace(narrow: boolean): Board {
  const { cell, txt, fr, layout, play, TONE } = K(), S = S9(), W = T(), init = { mem: { end: 0, a0: "x" }, locks: { this: "re" as const } };
  const pA = [W.arrPeek("T1"), W.arrPush("T2", "y")], pB = [W.arrPeek("T1", true), W.arrPush("T2", "y")];
  const rA = S.run(pA, init, S.order("2 1 2")), rB = S.run(pB, init, S.order("2 1 2 1"));
  const G = layout(narrow, 2, 3, narrow ? 118 : 0);
  const M = narrow ? { ax: 10, ay: 6, aw: 76, ey: 68, ew: 140, lx: 180 } : { ax: G.mid.x + 2, ay: 6, aw: 58, ey: 74, ew: 104, lx: G.mid.x + 128 };
  const paint = (r: Run, progs: Prog[], code: string, k: number, o: { bad?: boolean } = {}): Sh => {
    const s = r.states[k], sh: Sh = {};
    for (let i = 0; i < 4; i++) {
      const v = s.mem[`a${i}`];
      sh[`a${i}`] = cell(M.ax + i * M.aw, M.ay, M.aw - 6, 38, v == null ? "null" : String(v), { size: 13, look: v == null ? "ghost" : "fill", tone: v == null ? undefined : "accent", sub: `[${i}]` });
    }
    sh.end = cell(M.ax, M.ey, M.ew, 44, String(s.mem.end), { sub: "end", size: 16, tone: o.bad ? "wrong" : "ink", look: o.bad ? "fill" : undefined });
    sh.lk_this = lockCell(M.lx, M.ey, narrow ? 150 : 104, 44, r, k, "this", "lock", waiters(progs, r, k, "this"));
    if (!narrow) sh.arrLab = txt(G.mid.x + G.mid.w / 2, M.ay + 54, "array", { size: 11, tone: "soft" });
    return { ...sh, ...lanes(G, progs, r, k, [{ title: "peek()", code: code === "sync" ? W.ARR_PEEK_SYNC : W.ARR_PEEK, locals: local("got", "ans"), done: (th) => `returned ${th.out[0]}` }, { title: "push(y)", code: W.ARR_PUSH }]) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (x.blocked) return undefined;
    if (b.mem.end !== a.mem.end) return [{ from: "t1n", to: "end", v: String(b.mem.end), tone: TONE[1] }];
    const slot = Object.keys(b.mem).find((key) => /^a\d$/.test(key) && b.mem[key] !== a.mem[key]);
    if (slot) return [{ from: "t1n", to: slot, v: String(b.mem[slot]), tone: TONE[1] }];
    if (b.th[0].me.got !== a.th[0].me.got) return [{ from: `a${a.mem.end}`, to: "t0got", v: String(b.th[0].me.got), tone: TONE[0] }];
    return undefined;
  };
  const steps: BStep[] = [
    { title: "peek without the lock", say: "push is synchronized; this peek just returns array[end], with no lock. The stack holds x, so end is 0.", frames: [fr(paint(rA, pA, "", 0))] },
    { title: "push: end first, then the store", say: "array[++end] = val is two steps: end becomes 1, then val is stored. Thread 2 has done the first.", frames: play(rA, 0, 1, (k) => paint(rA, pA, "", k), flyOf(rA), { hold: 700 }) },
    { title: "peek reads in between", say: `peek reads end = 1 and array[1], which is still empty: it returns ${rA.states.at(-1)!.th[0].out[0]}. Then push stores y.`, frames: play(rA, 1, 3, (k) => paint(rA, pA, "", k, { bad: true }), flyOf(rA), { last: { punch: ["A data race on end and array:", "one thread reads with no lock while another writes."] } }) },
    { title: "Fix: peek takes the lock too", say: `Synchronized, peek waits while push holds the lock, then reads ${rB.states.at(-1)!.th[0].out[0]}.`, frames: [fr(paint(rB, pB, "sync", 0)), ...play(rB, 0, rB.ran.length, (k) => paint(rB, pB, "sync", k), flyOf(rB), { last: { punch: ["Reads of shared, changing state need the lock as well."] } })] },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ Lecture 23 */
/* accounts x and y with their locks (and BANK) in the middle */
function accounts(G: Lay, r: Run, progs: Prog[], k: number, extra: string[] = []): Sh {
  const { cell } = K(), s = r.states[k], narrow = G.narrow, sh: Sh = {};
  const cw = narrow ? 150 : 110, xs = narrow ? [10, 180] : [G.mid.x + 2, G.mid.x + G.mid.w - 112], y0 = narrow ? 2 : 14;
  ["x", "y"].forEach((a, i) => {
    sh[`acc_${a}`] = cell(xs[i], y0, cw, 46, String(s.mem[a]), { sub: `account ${a}`, size: 16 });
    sh[`lk_${a}`] = lockCell(xs[i], y0 + 54, cw, 40, r, k, a, `lock ${a}`, waiters(progs, r, k, a));
  });
  extra.forEach((n, i) => { sh[`lk_${n}`] = lockCell(narrow ? 10 : G.mid.x + 2, y0 + 104 + i * 48, narrow ? 320 : G.mid.w - 4, 40, r, k, n, `lock ${n}`, waiters(progs, r, k, n)); });
  return sh;
}
const accFlies = (r: Run) => (k: number): Fly[] | undefined => {
  const { TONE } = K(), x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
  if (x.blocked) return undefined;
  const f: Fly[] = ["x", "y"].filter((n) => a.mem[n] !== b.mem[n]).map((n) => ({ from: `t${x.t}n`, to: `acc_${n}`, v: Number(b.mem[n]) > Number(a.mem[n]) ? "+1" : "−1", tone: TONE[x.t] }));
  return [...f, ...lockFlies(r, k, Object.keys(b.locks))];
};
function deadlock(narrow: boolean): Board {
  const { fr, layout, play } = K(), S = S9(), W = T(), init = { mem: { x: 10, y: 20 }, locks: { x: "re" as const, y: "re" as const } };
  const progs = [W.transfer("T1", "x", "y", 1), W.transfer("T2", "y", "x", 1)];
  const rOK = S.run(progs, init, S.order("1 1 1 1 1 2 2 2 2 2")), rD = S.run(progs, init, S.order("1 2 1 2 1 2"));
  const G = layout(narrow, 2, W.TRANSFER.length, narrow ? 100 : 0);
  const views: LV[] = [{ title: "x.transferTo(1, y)", code: W.TRANSFER }, { title: "y.transferTo(1, x)", code: W.TRANSFER }];
  const paint = (r: Run, k: number): Sh => ({ ...accounts(G, r, progs, k), ...lanes(G, progs, r, k, views) });
  const steps: BStep[] = [
    { title: "Two transfers, two locks", say: "Thread 1 calls x.transferTo(1, y) while thread 2 calls y.transferTo(1, x). transferTo is synchronized on this, and deposit on a.", frames: [fr(paint(rOK, 0))] },
    { title: "One order works", say: "Thread 1 runs whole, then thread 2. Each holds two locks for a moment and lets both go; 1 moves each way.", frames: play(rOK, 0, rOK.ran.length, (k) => paint(rOK, k), accFlies(rOK), { ms: 450, hold: 250 }) },
    { title: "Each locks its own account", say: "Now thread 1 locks x and thread 2 locks y before either asks for the other's.", frames: [fr(paint(rD, 0)), ...play(rD, 0, 4, (k) => paint(rD, k), accFlies(rD))] },
    { title: "Each waits for the other", say: "Thread 1 needs lock y for deposit; thread 2 holds it. Thread 2 needs lock x; thread 1 holds it.", frames: play(rD, 4, 6, (k) => paint(rD, k), accFlies(rD), { hold: 800, last: { punch: ["Deadlock: a cycle of threads, each waiting for a lock the next one holds.", "Neither can ever go on."] } }) },
  ];
  return { w: G.W, h: G.H, steps };
}
function fixes(narrow: boolean): Board {
  const { fr, layout, play } = K(), S = S9(), W = T(), init = { mem: { x: 10, y: 20 }, locks: { x: "re" as const, y: "re" as const, BANK: "re" as const } };
  const num = { x: 1, y: 2 };
  const p1 = [W.transferBank("T1", "x", "y", 1), W.transferBank("T2", "y", "x", 1)], p2 = [W.transferFine("T1", "x", "y", 1), W.transferFine("T2", "y", "x", 1)];
  const p3 = [W.transferOrder("T1", "x", "y", 1, num), W.transferOrder("T2", "y", "x", 1, num)];
  const r1 = S.run(p1, init, S.order("1 2 1 1 1 2 2 2 2")), r2 = S.run(p2, init, S.order("1 2 1 2")), r3 = S.run(p3, init, S.order("1 2 1 2 1 1 1 1 2 2 2 2 2"));
  const G = layout(narrow, 2, W.TRANSFER_ORDER.length, narrow ? 150 : 0);
  const v = (code: string[]): LV[] => [{ title: "x.transferTo(1, y)", code }, { title: "y.transferTo(1, x)", code }];
  const paint = (r: Run, progs: Prog[], code: string[], k: number, extra: string[] = []): Sh => ({ ...accounts(G, r, progs, k, extra), ...lanes(G, progs, r, k, v(code)) });
  const o = { ms: 450, hold: 280 };
  const steps: BStep[] = [
    { title: "Fix 1: one lock for the whole bank", say: "Deadlock needs threads that each take several locks, hold them at once, in different orders. Fix 1 breaks the first: transferTo takes one BANK lock first.", frames: [fr(paint(r1, p1, W.TRANSFER_BANK, 0, ["BANK"])), ...play(r1, 0, r1.ran.length, (k) => paint(r1, p1, W.TRANSFER_BANK, k, ["BANK"]), accFlies(r1), { ...o, last: { punch: ["Thread 2 waits at BANK holding nothing: no cycle.", "But only one transfer in the whole bank runs at a time."] } })] },
    { title: "Fix 2: one lock at a time", say: "Fix 2 breaks \"held at once\": transferTo takes no lock itself; withdraw and deposit each lock their own account and let go.", frames: [fr(paint(r2, p2, W.TRANSFER_FINE, 0)), ...play(r2, 0, r2.ran.length, (k) => paint(r2, p2, W.TRANSFER_FINE, k), accFlies(r2), o)] },
    { title: "Fix 3: the lower number first", say: "Fix 3 breaks \"different orders\": x is account 1 and y account 2, so both threads lock x first. Thread 2 waits for x while holding nothing.", frames: [fr(paint(r3, p3, W.TRANSFER_ORDER, 0)), ...play(r3, 0, r3.ran.length, (k) => paint(r3, p3, W.TRANSFER_ORDER, k), accFlies(r3), { ...o, last: { punch: ["It needs a field every lock has: comparable, unique, and never changing.", "Here, acctNum."] } })] },
  ];
  return { w: G.W, h: G.H, steps };
}

function memory(narrow: boolean): Board {
  const { cell, txt, fr } = K();
  const BINS: [string, string, Tone][] = [["thread-local", "no sync needed", "s1"], ["shared, immutable", "reads only: no sync", "s3"], ["shared, mutable", "needs a lock", "wrong"]];
  const ITEMS: [string, number][] = [["each thread's Random", 0], ["a task's local sum", 0], ["a String", 1], ["a list never changed", 1], ["an account's balance", 2], ["a hashtable's buckets", 2]];
  const G = narrow ? { W: 340, H: 512, iw: 164, ih: 32, bw: 340, poolY: (i: number) => Math.floor(i / 2) * 38, poolX: (i: number) => (i % 2) * 176, binX: () => 0, binY: (b: number) => 130 + b * 144 }
    : { W: 860, H: 290, iw: 270, ih: 34, bw: 280, poolY: (i: number) => Math.floor(i / 3) * 42, poolX: (i: number) => (i % 3) * 295, binX: (b: number) => b * 290, binY: () => 110 };
  const fs = narrow ? 11 : 12.5;
  const draw = (placed: number): Sh => {
    const sh: Sh = {};
    BINS.forEach(([name, note, tone], b) => {
      if (b >= placed) return;
      const x = G.binX(b), y = G.binY(b);
      sh[`bin${b}`] = cell(x, y, narrow ? G.bw : G.bw - 10, 44, name, { sub: note, tone, look: "solid", size: 14 });
    });
    ITEMS.forEach(([name, b], i) => {
      const at = ITEMS.filter(([, bb], j) => bb === b && j < i).length;
      const inBin = b < placed;
      const x = inBin ? G.binX(b) + (narrow ? at * 176 : 0) : G.poolX(i), y = inBin ? G.binY(b) + 54 + (narrow ? 0 : at * 42) : G.poolY(i);
      sh[`it${i}`] = cell(x, y, G.iw, G.ih, name, { size: fs, tone: inBin ? BINS[b][2] : "ink", look: inBin ? "fill" : undefined, bold: false });
    });
    if (placed >= 3 && !narrow) sh.lockNote = txt(G.binX(2) + 135, G.binY(2) + 150, "every read and write under the lock", { size: 12, tone: "wrong" });
    return sh;
  };
  const steps: BStep[] = [
    { title: "Every piece of memory is one of three kinds", say: "All memory a thread touches is thread-local, shared and immutable, or shared and mutable. Only the last kind needs synchronization.", frames: [fr(draw(0))] },
    { title: "Thread-local: don't share", say: "Each thread has its own copy, so no other thread can race with it. Most objects should be here, like each thread's own Random.", frames: [fr(draw(1))] },
    { title: "Shared and immutable: don't change", say: "One copy that nothing ever writes. Reads at once are not data races, so no lock. Make a new object instead of changing one.", frames: [fr(draw(2))] },
    { title: "Shared and mutable: lock it", say: "Everything else gets a lock held for every read and every write, even ones that \"seem safe\". Then still watch for bad interleavings.", frames: [fr(draw(3), { punch: ["Share less, change less, lock the rest."] })] },
  ];
  return { w: G.W, h: G.H, steps };
}

function grain(narrow: boolean): Board {
  const { cell, fr, layout, play, TONE } = K(), S = S9(), W = T();
  const init = { mem: { b0: "8", b1: "1", b2: "", b3: "3", size: 3 }, locks: { table: "re" as const, b0: "re" as const, b1: "re" as const, b2: "re" as const, b3: "re" as const, size: "re" as const } };
  const pC = [W.insert("T1", 5, false), W.insert("T2", 7, false)], pF = [W.insert("T1", 5, true), W.insert("T2", 7, true)], pN = [W.insert("T1", 5, true, "race"), W.insert("T2", 7, true, "race")];
  const rC = S.run(pC, init, S.order("1 2 1 1 2 2 2")), rF = S.run(pF, init, S.order("1 2 1 2 1 2")), rN = S.run(pN, init, S.order("1 2 1 2"));
  const G = layout(narrow, 2, W.FINE_COUNT.length, narrow ? 160 : 0);
  const M = narrow ? { bx: 0, by: 0, bw: 190, bh: 34, sx: 204, sw: 136 } : { bx: G.mid.x + 2, by: 4, bw: G.mid.w - 4, bh: 28, sx: G.mid.x + 2, sw: (G.mid.w - 12) / 2 };
  const paint = (r: Run, progs: Prog[], code: string[], k: number, o: { table?: boolean; next?: boolean } = {}): Sh => {
    const s = r.states[k], sh: Sh = {};
    for (let b = 0; b < 4; b++) {
      const l = s.locks[`b${b}`];
      sh[`lk_b${b}`] = cell(M.bx, M.by + b * (M.bh + 4), M.bw, M.bh, `${b}: ${items(s.mem[`b${b}`]).join(" ")}`, { size: 13, tone: l.by === null ? "ink" : TONE[l.by], look: l.by === null ? undefined : "fill", sub: undefined });
    }
    const y2 = narrow ? 0 : M.by + 4 * (M.bh + 4) + 6;
    if (o.table) sh.lk_table = lockCell(M.sx, y2, M.sw, 44, r, k, "table", "table", waiters(progs, r, k, "table"));
    sh.size = cell(narrow ? M.sx : M.sx + M.sw + 8, narrow ? 54 : y2, M.sw, 44, String(s.mem.size), { sub: "numElements", size: 16, tone: o.next ? "wrong" : "ink", look: o.next ? "fill" : undefined });
    return { ...sh, ...lanes(G, progs, r, k, [{ title: "insert(5)", code }, { title: "insert(7)", code }], { next: o.next }) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (x.blocked) return undefined;
    const bk = [0, 1, 2, 3].find((i) => a.mem[`b${i}`] !== b.mem[`b${i}`]);
    if (bk !== undefined) return [{ from: `t${x.t}n`, to: `lk_b${bk}`, v: items(b.mem[`b${bk}`]).at(-1)!, tone: TONE[x.t] }];
    return lockFlies(r, k, ["table"]);
  };
  const steps: BStep[] = [
    { title: "One lock for the whole table", say: "Coarse-grained: every insert locks the table. 5 goes to bucket 1 and 7 to bucket 3, yet thread 2 waits.", frames: [fr(paint(rC, pC, W.COARSE, 0, { table: true })), ...play(rC, 0, rC.ran.length, (k) => paint(rC, pC, W.COARSE, k, { table: true }), flyOf(rC))] },
    { title: "A lock per bucket", say: "Fine-grained: each insert locks only its own bucket. Different buckets, different locks: both insert at once.", frames: [fr(paint(rF, pF, W.FINE, 0)), ...play(rF, 0, rF.ran.length, (k) => paint(rF, pF, W.FINE, k), flyOf(rF))] },
    {
      title: "numElements spoils it", say: "Count the elements too: every insert does numElements++. Two bucket locks don't guard one shared field, so both can update it at once: a data race. Lock it, and every insert waits on that one lock again.",
      frames: [fr(paint(rN, pN, W.FINE_COUNT, 0)), ...play(rN, 0, 4, (k) => paint(rN, pN, W.FINE_COUNT, k, { next: k === 4 }), flyOf(rN), { last: { punch: ["Fine-grained: more at once. Coarse: simpler, and resize or a count is easy.", "Start coarse; go finer only where it's too slow."] } })],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ Section 9 */
function profile(narrow: boolean): Board {
  const { cell, fr, layout, play, num, TONE } = K(), S = S9(), W = T();
  const CTOR = ["UserProfile() {", "  id = id_counter++;", "  numFriends = 0;", "}"], CTOR_LOCK = ["UserProfile() {", "  synchronized (id_counter_lock)", "    { id = id_counter++; }", "  numFriends = 0;", "}"];
  const ids = { A: 1, B: 2 };
  const p1 = [W.newProfile("T1", false), W.newProfile("T2", false)], p2 = [W.newProfile("T1", true), W.newProfile("T2", true)];
  const p3 = [W.makeFriends("T1", "A", "B", null), W.makeFriends("T2", "B", "A", null)], p4 = [W.makeFriends("T1", "A", "B", ids), W.makeFriends("T2", "B", "A", ids)];
  const r1 = S.run(p1, { mem: { id_counter: 5 } }, S.order("1 2 1 2")), r2 = S.run(p2, { mem: { id_counter: 5 }, locks: { idLock: "re" } }, S.order("1 2"));
  const locksAB = { mem: {}, locks: { A: "re" as const, B: "re" as const } };
  const r3 = S.run(p3, locksAB, S.order("1 2 1 2")), r4 = S.run(p4, locksAB, S.order("1 2 1 1 1 1 2 2 2 2 2"));
  const G = layout(narrow, 2, W.FRIENDS_ORDER.length, narrow ? 100 : 0);
  const cw = narrow ? 150 : 110, xs = narrow ? [10, 180] : [G.mid.x + 2, G.mid.x + G.mid.w - 112];
  const ctr = (r: Run, progs: Prog[], code: string[], off: number, k: number, lock = false): Sh => {
    const sh: Sh = { ctr: cell(narrow ? 10 : G.mid.x + 43, narrow ? 4 : 30, 150, 50, num(r.states[k].mem.id_counter), { sub: "id_counter", size: 18 }) };
    if (lock) sh.lk_idLock = lockCell(narrow ? 180 : G.mid.x + 43, narrow ? 4 : 96, 150, 50, r, k, "idLock", "id_counter_lock", waiters(progs, r, k, "idLock"));
    const same = r.states[k].th.every((t) => t.me.id !== undefined) && r.states[k].th[0].me.id === r.states[k].th[1].me.id;
    return { ...sh, ...lanes(G, progs, r, k, [0, 1].map(() => ({ title: "new UserProfile()", code, off, locals: local("id"), done: () => (same ? "same id!" : "done") }))) };
  };
  const friends = (r: Run, progs: Prog[], code: string[], k: number): Sh => {
    const sh: Sh = {};
    ["A", "B"].forEach((p, i) => {
      sh[`prof${p}`] = cell(xs[i], narrow ? 2 : 14, cw, 46, p, { sub: `id ${ids[p as "A" | "B"]}`, size: 16 });
      sh[`lk_${p}`] = lockCell(xs[i], narrow ? 54 : 68, cw, 40, r, k, p, `lock ${p}`, waiters(progs, r, k, p));
    });
    return { ...sh, ...lanes(G, progs, r, k, [{ title: "A.makeFriends(B)", code }, { title: "B.makeFriends(A)", code }]) };
  };
  const ctrFly = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (b.th[x.t].me.id !== a.th[x.t].me.id) return [{ from: "ctr", to: `t${x.t}id`, v: num(b.th[x.t].me.id), tone: TONE[x.t] }];
    if (b.mem.id_counter !== a.mem.id_counter) return [{ from: `t${x.t}id`, to: "ctr", v: num(b.mem.id_counter), tone: TONE[x.t] }];
    return undefined;
  };
  const lkFly = (r: Run) => (k: number) => lockFlies(r, k, ["A", "B"]);
  const end1 = r1.states.at(-1)!, end2 = r2.states.at(-1)!;
  const steps: BStep[] = [
    { title: "id_counter++: a read, then a write", say: "Two threads make a profile at the same time, with id_counter at 5. Each reads id_counter before the other writes it.", frames: [fr(ctr(r1, p1, CTOR, 0, 0)), ...play(r1, 0, 2, (k) => ctr(r1, p1, CTOR, 0, k), ctrFly(r1))] },
    { title: "Two profiles, one id", say: `Both write 5 + 1 = ${end1.mem.id_counter}. Both profiles got id ${end1.th[0].me.id}.`, frames: play(r1, 2, 4, (k) => ctr(r1, p1, CTOR, 0, k), ctrFly(r1), { last: { punch: ["A data race on id_counter: ids aren't unique."] } }) },
    { title: "Fix: a lock for the counter", say: `A static lock object guards id_counter, so each read-and-write happens as one: ids ${end2.th[0].me.id} and ${end2.th[1].me.id}.`, frames: [fr(ctr(r2, p2, CTOR_LOCK, -1, 0, true)), ...play(r2, 0, 2, (k) => ctr(r2, p2, CTOR_LOCK, -1, k, true), ctrFly(r2))] },
    { title: "makeFriends both ways", say: "makeFriends locks this, then newFriend. A.makeFriends(B) and B.makeFriends(A) at once: each holds one profile and waits for the other.", frames: [fr(friends(r3, p3, W.FRIENDS, 0)), ...play(r3, 0, r3.ran.length, (k) => friends(r3, p3, W.FRIENDS, k), lkFly(r3), { last: { punch: ["Deadlock."] } })] },
    { title: "Fix: the lower id first", say: "Lock the profile with the lower id first; ids are unique and never change. Both threads start with A (id 1), so thread 2 waits holding nothing.", frames: [fr(friends(r4, p4, W.FRIENDS_ORDER, 0)), ...play(r4, 0, r4.ran.length, (k) => friends(r4, p4, W.FRIENDS_ORDER, k), lkFly(r4), { ms: 450, hold: 280 })] },
  ];
  return { w: G.W, h: G.H, steps };
}

function bubble(narrow: boolean): Board {
  const { cell, ln, txt, fr, layout, play, TONE } = K(), S = S9(), W = T();
  const p1 = [W.addTea("T1", false), W.addTea("T2", false)], p2 = [W.addTea("T1", true), W.addTea("T2", true)];
  const r1 = S.run(p1, { mem: { drink: 7 } }, S.order("1 2 1 2")), r2 = S.run(p2, { mem: { drink: 7 }, locks: { tea: "re" } }, S.order("1 2 1 2"));
  const G = layout(narrow, 2, W.ADD_LIQUID.length, narrow ? 76 : 0);
  const slot = (i: number) => (narrow ? { x: 4 + i * 37, y: 24, w: 33, h: 30 } : { x: G.mid.x + 70, y: G.H - 40 - (i + 1) * 24, w: 96, h: 21 });
  const paint = (r: Run, progs: Prog[], k: number): Sh => {
    const s = r.states[k], n = Number(s.mem.drink), sh: Sh = {};
    const pushedBy = r.ran.slice(0, k).filter((x) => !x.blocked && x.line === 6).map((x) => x.t);
    for (let i = 0; i < 9; i++) {
      const by = i >= 7 ? pushedBy[i - 7] : undefined, q = slot(i);
      sh[`c${i}`] = cell(q.x, q.y, q.w, q.h, i < n ? (by === undefined ? "Tea" : `T${by + 1}`) : "", { look: i < n ? "fill" : "ghost", tone: i < n ? (i >= 8 ? "wrong" : by === undefined ? "s3" : TONE[by]) : undefined, size: 11, bold: false });
    }
    const top = slot(7), cap = narrow ? ln(top.x + top.w + 2, 18, top.x + top.w + 2, 58, { tone: "wrong", dash: true }) : ln(top.x - 14, top.y - 2, top.x + top.w + 14, top.y - 2, { tone: "wrong", dash: true });
    sh.cap = cap;
    sh.capLab = narrow ? txt(4, 9, `drink.size() = ${n}; the most is 8`, { anchor: "start", size: 11, tone: "soft" }) : txt(top.x + top.w + 20, top.y - 2, "max 8", { anchor: "start", size: 12, tone: "wrong" });
    if (!narrow) sh.sizeLab = txt(top.x + top.w / 2, G.H - 22, `size() = ${n}`, { size: 12, tone: n > 8 ? "wrong" : "soft" });
    return { ...sh, ...lanes(G, progs, r, k, [0, 1].map(() => ({ title: "addLiquid(\"Tea\")", code: W.ADD_LIQUID, done: () => "pushed" }))) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = Number(r.states[k - 1].mem.drink), b = Number(r.states[k].mem.drink);
    return b > a ? [{ from: `t${x.t}n`, to: `c${b - 1}`, v: "Tea", tone: TONE[x.t] }] : undefined;
  };
  const steps: BStep[] = [
    { title: "Room for one more", say: "The drink holds 7 and may hold 8. The Stack is thread-safe: each push or size() is one step no thread can split. Two threads call addLiquid(\"Tea\").", frames: [fr(paint(r1, p1, 0))] },
    { title: "Both check: 7 < 8", say: "hasCapacity() is true for both threads, because each checks before either pushes.", frames: play(r1, 0, 2, (k) => paint(r1, p1, k), flyOf(r1)) },
    { title: "Both push", say: `Both push: the drink now holds ${r1.states.at(-1)!.mem.drink}.`, frames: play(r1, 2, 4, (k) => paint(r1, p1, k), flyOf(r1), { last: { punch: ["A race condition, not a data race:", "the stack is safe, but the check and the push are separate steps."] } }) },
    { title: "A synchronized hasCapacity(): no help", say: `Locking hasCapacity() makes the check safe, not the gap after it. Same order, same ${r2.states.at(-1)!.mem.drink}, and less concurrency.`, frames: [fr(paint(r2, p2, 0)), ...play(r2, 0, 4, (k) => paint(r2, p2, k), flyOf(r2))] },
  ];
  return { w: G.W, h: G.H, steps };
}

function phone(narrow: boolean): Board {
  const { cell, fr, layout, play, TONE } = K(), S = S9(), W = T();
  const locks = { accessesLock: "re" as const, minutesLock: "re" as const };
  const p1 = [W.accessPhone("T1", 5), W.accessPhone("T2", 5)], p3 = [W.accessPhone("T1", 5), W.checkLimits("T2")];
  const r1 = S.run(p1, { mem: { phoneOn: true, numAccesses: 9, numMinutes: 0 }, locks }, S.order("1 1 1 1 1 1 1 1 2 1"));
  const r3 = S.run(p3, { mem: { phoneOn: true, numAccesses: 0, numMinutes: 0 }, locks }, S.order("1 1 2 1 2"));
  const G = layout(narrow, 2, W.PHONE.length, narrow ? 164 : 0);
  const M = narrow ? { x: 0, w: 340, half: 164 } : { x: G.mid.x + 2, w: G.mid.w - 4, half: (G.mid.w - 12) / 2 };
  const paint = (r: Run, progs: Prog[], titles: string[], k: number, o: { race?: boolean } = {}): Sh => {
    const s = r.states[k], sh: Sh = {};
    sh.phoneOn = cell(M.x, narrow ? 0 : 20, narrow ? M.half : M.w, 46, String(s.mem.phoneOn), { sub: "phoneOn", size: 16, tone: o.race ? "wrong" : s.mem.phoneOn ? "ink" : "amber", look: o.race || !s.mem.phoneOn ? "fill" : undefined });
    sh.acc = cell(narrow ? M.half + 12 : M.x, narrow ? 0 : 76, narrow ? 76 : M.half, 46, String(s.mem.numAccesses), { sub: "numAccesses", size: 16 });
    sh.min = cell(narrow ? M.half + 100 : M.x + M.half + 8, narrow ? 0 : 76, narrow ? 64 : M.half, 46, String(s.mem.numMinutes), { sub: "minutes", size: 16 });
    sh.lk_accessesLock = lockCell(M.x, narrow ? 56 : 140, M.w, 46, r, k, "accessesLock", "accessesLock", waiters(progs, r, k, "accessesLock"));
    sh.lk_minutesLock = lockCell(M.x, narrow ? 110 : 196, M.w, 46, r, k, "minutesLock", "minutesLock", waiters(progs, r, k, "minutesLock"));
    return { ...sh, ...lanes(G, progs, r, k, titles.map((title) => ({ title, code: W.PHONE })), { next: o.race }) };
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (x.blocked) return undefined;
    const f: Fly[] = [];
    if (a.mem.numAccesses !== b.mem.numAccesses) f.push({ from: `t${x.t}n`, to: "acc", v: String(b.mem.numAccesses), tone: TONE[x.t] });
    if (a.mem.numMinutes !== b.mem.numMinutes) f.push({ from: `t${x.t}n`, to: "min", v: String(b.mem.numMinutes), tone: TONE[x.t] });
    if (a.mem.phoneOn !== b.mem.phoneOn) f.push({ from: `t${x.t}n`, to: "phoneOn", v: String(b.mem.phoneOn), tone: TONE[x.t] });
    const re = ["accessesLock", "minutesLock"].filter((n) => a.locks[n].by === x.t && b.locks[n].n > a.locks[n].n);
    return [...f, ...lockFlies(r, k, ["accessesLock", "minutesLock"]), ...re.map((n) => ({ from: `t${x.t}n`, to: `lk_${n}`, v: "+1", tone: TONE[x.t] }))];
  };
  const both = ["accessPhone(5)", "accessPhone(5)"];
  const steps: BStep[] = [
    { title: "checkLimits inside accessPhone", say: "numAccesses is 9; the limit is 10. Thread 1 takes accessesLock, then minutesLock, and calls checkLimits, which takes them again in the other order. Re-entrant: it holds both, so it doesn't wait.", frames: [fr(paint(r1, p1, both, 0)), ...play(r1, 0, 8, (k) => paint(r1, p1, both, k), flyOf(r1), { ms: 500, hold: 300 })] },
    { title: "A data race on phoneOn", say: "Thread 2 reads phoneOn at its first line with no lock, while thread 1, holding both locks, writes it: a data race. Thread 2 saw true, so it goes on to use the phone.", frames: [fr(paint(r1, p1, both, 8, { race: true }), { hold: 900 }), ...play(r1, 8, 10, (k) => paint(r1, p1, both, k), flyOf(r1))] },
    { title: "checkLimits made public: deadlock", say: "Now another thread can call checkLimits directly. Thread 1 holds accessesLock and wants minutesLock; thread 2 holds minutesLock and wants accessesLock.", frames: [fr(paint(r3, p3, ["accessPhone(5)", "checkLimits()"], 0)), ...play(r3, 0, r3.ran.length, (k) => paint(r3, p3, ["accessPhone(5)", "checkLimits()"], k), flyOf(r3), { last: { punch: ["Deadlock: the two locks taken in opposite orders.", "While private, only a thread already holding both could call it."] } })] },
  ];
  return { w: G.W, h: G.H, steps };
}

function time(narrow: boolean): Board {
  const { cell, txt, fr, layout, play, num, TONE } = K(), S = S9(), W = T();
  const init = { mem: { now: 1985, future: 2015, energy: 100 } }, L = { energy: "energyLock", future: "futureLock" };
  const p1 = [W.adjustEnergy("T1", -100), W.adjustEnergy("T2", -100)], r1 = S.run(p1, init, S.order("1 2 1 1 2 2"));
  const G = layout(narrow, 2, 3, narrow ? 64 : 0);
  // the race table: every pair of calls, the fields that pair races on (from races()); then the same with the locks
  type Mk = (n: string, l?: typeof L) => Prog;
  const M: Record<string, Mk> = { hasEnergy: (n, l) => W.hasEnergy(n, l), adjustEnergy: (n, l) => W.adjustEnergy(n, -50, l), setFuture: (n, l) => W.setFuture(n, 1955, l), backToTheFuture: (n, l) => W.backToTheFuture(n, l) };
  const PAIRS: [string, string][] = [["hasEnergy", "adjustEnergy"], ["adjustEnergy", "adjustEnergy"], ["setFuture", "setFuture"], ["setFuture", "backToTheFuture"], ["adjustEnergy", "backToTheFuture"], ["backToTheFuture", "backToTheFuture"]];
  const FIELDS = ["energy", "future", "now"];
  const raceOn = (a: string, b: string, locked: boolean) => new Set(S.races([M[a]("T1", locked ? L : undefined), M[b]("T2", locked ? L : undefined)], { mem: { ...init.mem, energy: 200 }, locks: { energyLock: "re", futureLock: "re" } }).map((r) => r.field));
  const TB = narrow ? { W: 340, rowH: 58, lw: 340, fx: (j: number) => j * 114, fw: 108, fy: 26, top: 8 } : { W: 860, rowH: 42, lw: 420, fx: (j: number) => 440 + j * 140, fw: 130, fy: 0, top: 30 };
  const tableH = TB.top + PAIRS.length * TB.rowH + 10, H = Math.max(G.H, tableH + 4);
  const table = (locked: boolean): Sh => {
    const sh: Sh = {};
    if (!narrow) FIELDS.forEach((f, j) => { sh[`fh${j}`] = txt(TB.fx(j) + TB.fw / 2, 12, f, { size: 12, tone: "soft", mono: true }); });
    PAIRS.forEach(([a, b], i) => {
      const y = TB.top + i * TB.rowH, on = raceOn(a, b, locked);
      sh[`p${i}`] = cell(0, y, TB.lw, narrow ? 22 : 34, `${a} ∥ ${b}`, { size: narrow ? 11 : 13, bold: false });
      FIELDS.forEach((f, j) => {
        sh[`r${i}_${j}`] = cell(TB.fx(j), y + TB.fy, TB.fw, narrow ? 26 : 34, on.has(f) ? (narrow ? `${f}: race` : "race") : narrow ? f : "–", { size: 11, tone: on.has(f) ? "wrong" : locked ? "right" : "faint", look: on.has(f) ? "solid" : locked ? "fill" : undefined, bold: false });
      });
    });
    return sh;
  };
  const paint = (k: number): Sh => {
    const s = r1.states[k], sh: Sh = {};
    const xs = narrow ? [0, 116, 232] : [G.mid.x + 43, G.mid.x + 43, G.mid.x + 43], ys = narrow ? [4, 4, 4] : [4, 64, 112];
    sh.energy = cell(xs[0], ys[0], narrow ? 108 : 150, narrow ? 50 : 50, num(s.mem.energy), { sub: "energy", size: 18, tone: Number(s.mem.energy) < 0 ? "wrong" : "ink", look: Number(s.mem.energy) < 0 ? "fill" : undefined });
    sh.now = cell(xs[1], ys[1], narrow ? 108 : 70, narrow ? 50 : 40, String(s.mem.now), { sub: "now", size: 13 });
    sh.future = cell(narrow ? xs[2] : xs[2] + 80, ys[2] - (narrow ? 0 : 48), narrow ? 108 : 70, narrow ? 50 : 40, String(s.mem.future), { sub: "future", size: 13 });
    return { ...sh, ...lanes(G, p1, r1, k, [0, 1].map(() => ({ title: "adjustEnergy(-100)", code: W.TIME.slice(2, 5), off: 2, locals: local("e") }))) };
  };
  const flyOf = (k: number): Fly[] | undefined => {
    const x = r1.ran[k - 1], a = r1.states[k - 1], b = r1.states[k];
    if (b.th[x.t].me.e !== a.th[x.t].me.e) return [{ from: "energy", to: `t${x.t}e`, v: num(b.th[x.t].me.e), tone: TONE[x.t] }];
    if (b.mem.energy !== a.mem.energy) return [{ from: `t${x.t}e`, to: "energy", v: num(b.mem.energy), tone: TONE[x.t] }];
    return undefined;
  };
  const steps: BStep[] = [
    { title: "Two adjustEnergy(−100) at once", say: `energy must never go below 0. Both tests see 100, enough for −100. Then 100 − 100 = 0, and 0 − 100 = ${num(r1.states.at(-1)!.mem.energy)}.`, frames: [fr(paint(0)), ...play(r1, 0, r1.ran.length, paint, flyOf, { last: { punch: ["Data races on energy, and the rule is broken."] } })] },
    { title: "Every pair of calls that races", say: "Each row runs two calls at once, with no locks. A red field is one they can touch at the same moment, one of them writing.", frames: [fr(table(false))] },
    { title: "The fix: energyLock and futureLock", say: "Each method locks the field it touches; backToTheFuture takes energyLock, then futureLock, and no method takes them in the other order. now is written only while both are held.", frames: [fr(table(true), { punch: ["No pair races now, and no deadlock: one order for the two locks."] })] },
  ];
  return { w: G.W, h: H, steps };
}

function workspan(narrow: boolean): Board {
  const { cell, ln, fr } = K(), W = T(), d = W.DAG, ws = W.workSpan(), a4 = W.amdahl(20, 4), a8 = W.amdahl(20, 8);
  const G = narrow ? { W: 340, nx: (x: number) => 10 + x * 100, ny: (y: number) => 8 + y * 78, nw: 70, nh: 42, px: 0, py: 250, pw: 340, H: 370 } : { W: 860, nx: (x: number) => 20 + x * 150, ny: (y: number) => 10 + y * 92, nw: 86, nh: 46, px: 520, py: 10, pw: 340, H: 250 };
  const at = (id: string) => d.nodes.find((n) => n.id === id)!;
  const onPath = (a: string, b?: string) => (b ? ws.path.indexOf(b) === ws.path.indexOf(a) + 1 && ws.path.includes(a) : ws.path.includes(a));
  const draw = (stage: number): Sh => {
    const sh: Sh = {};
    for (const [a, b] of d.edges) {
      const p = at(a), q = at(b), lit = stage >= 2 && onPath(a, b);
      sh[`e${a}${b}`] = ln(G.nx(p.x) + G.nw / 2, G.ny(p.y) + G.nh, G.nx(q.x) + G.nw / 2, G.ny(q.y), { arrow: true, tone: lit ? "accent" : "faint", wide: lit });
    }
    for (const n of d.nodes) sh[n.id] = cell(G.nx(n.x), G.ny(n.y), G.nw, G.nh, n.id, { sub: `work ${n.w}`, size: 14, tone: stage >= 2 && onPath(n.id) ? "accent" : "ink", look: stage >= 2 && onPath(n.id) ? "fill" : undefined });
    const half = (G.pw - 12) / 2;
    if (stage >= 1) sh.work = cell(G.px, G.py, half, 50, String(stage >= 1 ? ws.work : ""), { sub: "work", size: 18, tone: "s1", look: "fill" });
    if (stage >= 2) sh.span = cell(G.px + half + 12, G.py, half, 50, String(ws.span), { sub: "span", size: 18, tone: "accent", look: "fill" });
    if (stage >= 3) {
      const third = (G.pw - 16) / 3;
      [["P = 4", `${a4[0]}/${a4[1]} = ${a4[0] / a4[1]}`], ["P = 8", `${a8[0]}/${a8[1]} ≈ ${(a8[0] / a8[1]).toFixed(1)}`], ["P → ∞", "1/0.2 = 5"]].forEach(([p, v], i) => {
        sh[`am${i}`] = cell(G.px + i * (third + 8), G.py + 64, third, 50, v, { sub: p, size: narrow ? 11 : 13, tone: "amber", look: "fill" });
      });
    }
    return sh;
  };
  const steps: BStep[] = [
    { title: "Seven tasks", say: "Section 9's task graph: an arrow means the task below waits for the one above. Each task's work is its time on one processor.", frames: [fr(draw(0))] },
    { title: "Work: all of it, one processor", say: `Work = ${d.nodes.map((n) => n.w).join(" + ")} = ${ws.work}.`, frames: [fr(draw(1), { fly: d.nodes.map((n) => ({ from: n.id, to: "work", v: String(n.w), tone: "s1" as Tone })) })] },
    { title: "Span: the heaviest chain", say: `Span = ${ws.path.join(" → ")}: ${ws.path.map((id) => at(id).w).join(" + ")} = ${ws.span}. T1 → T3 → T5 ties: 1 + 2 + 4 = 7.`, frames: [fr(draw(2), { fly: ws.path.map((id) => ({ from: id, to: "span", v: String(at(id).w), tone: "accent" as Tone })) })] },
    { title: "Amdahl's law: 20% sequential", say: "Speedup with P processors ≤ 1 / (S + (1 − S) / P), here with S = 0.2. More processors change neither work nor span.", frames: [fr(draw(3), { punch: ["At most 2.5 with 4 processors, 10/3 with 8, never 5."] })] },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ Lecture 24 */
/** the lecture's table: running time at a million steps a second */
export const GROWTH: { n: string; v: string[] }[] = [
  { n: "10", v: ["< 1 sec", "< 1 sec", "< 1 sec"] },
  { n: "30", v: ["< 1 sec", "< 1 sec", "18 min"] },
  { n: "50", v: ["< 1 sec", "< 1 sec", "36 years"] },
  { n: "100", v: ["< 1 sec", "1 sec", "10¹⁷ years"] },
  { n: "1,000,000", v: ["12 days", "31,710 years", "very long"] },
];
function growth(narrow: boolean): Board {
  const { cell, fr } = K(), COLS = ["n²", "n³", "2ⁿ"];
  const G = narrow ? { W: 340, nw: 76, cw: 84, gap: 4, rh: 40, fs: 11 } : { W: 860, nw: 160, cw: 220, gap: 8, rh: 46, fs: 14 };
  const H = (GROWTH.length + 1) * (G.rh + 6) + 4;
  const draw = (rows: number, tone = false): Sh => {
    const sh: Sh = { h_n: cell(0, 0, G.nw, G.rh, "n", { look: "solid", tone: "ink", size: G.fs + 1 }) };
    COLS.forEach((c, j) => { sh[`h${j}`] = cell(G.nw + G.gap + j * (G.cw + G.gap), 0, G.cw, G.rh, c, { look: "solid", tone: tone ? (j < 2 ? "right" : "wrong") : "accent", size: G.fs + 2 }); });
    GROWTH.slice(0, rows).forEach((r, i) => {
      const y = (i + 1) * (G.rh + 6);
      sh[`n${i}`] = cell(0, y, G.nw, G.rh, r.n, { size: G.fs, bold: true });
      r.v.forEach((v, j) => { const slow = !v.startsWith("<") && v !== "1 sec"; sh[`v${i}_${j}`] = cell(G.nw + G.gap + j * (G.cw + G.gap), y, G.cw, G.rh, v, { size: G.fs, bold: false, tone: slow ? "wrong" : "ink", look: slow ? "fill" : undefined }); });
    });
    return sh;
  };
  const steps: BStep[] = [
    { title: "A million steps a second", say: "How long n², n³ and 2ⁿ steps take at a million steps a second. At n = 10, all under a second.", frames: [fr(draw(1))] },
    { title: "n = 30: 2ⁿ takes 18 minutes", say: "2³⁰ steps is about a billion: 18 minutes. The polynomials still finish in under a second.", frames: [fr(draw(2))] },
    { title: "n = 50 and 100", say: "At n = 50, 2ⁿ takes 36 years; at n = 100, about 10¹⁷ years. n³ at n = 100 is one second.", frames: [fr(draw(3)), fr(draw(4))] },
    { title: "Polynomials get slow too, but slowly", say: "At a million items even n² takes 12 days, and n³ thousands of years. Most natural problems land at a small power of n or at an exponential.", frames: [fr(draw(5))] },
    { title: "Tractable: polynomial", say: "We call a problem tractable if some algorithm solves it in O(nᵖ) time for some p: the class P. Exponential-only problems are intractable.", frames: [fr(draw(5, true), { punch: ["P: solvable in polynomial time. Tractable.", "Needs 2ⁿ or worse: intractable."] })] },
  ];
  return { w: G.W, h: H, steps };
}

/* a graph: nodes as boxes, edges as lines; parallel edges spread apart */
function graphShapes(g: Graph, place: (c: number, r: number) => [number, number], nw: number, nh: number, o: { node?: (n: string) => Partial<Cell>; edge?: (i: number) => { tone?: Tone; wide?: boolean } } = {}): Sh {
  const { cell, ln } = K(), sh: Sh = {};
  const ctr = (n: string) => { const [x, y] = place(...g.at[n]); return [x + nw / 2, y + nh / 2]; };
  g.edges.forEach(([a, b], i) => {
    const same = g.edges.map((e, j) => [e, j] as const).filter(([[p, q]]) => (p === a && q === b) || (p === b && q === a));
    const k = same.findIndex(([, j]) => j === i), spread = (k - (same.length - 1) / 2) * 16;
    const [x1, y1] = ctr(a), [x2, y2] = ctr(b), L = Math.hypot(x2 - x1, y2 - y1), ux = -(y2 - y1) / L, uy = (x2 - x1) / L;
    const e = o.edge?.(i) ?? {};
    sh[`e${i}`] = ln(x1 + ux * spread, y1 + uy * spread, x2 + ux * spread, y2 + uy * spread, { tone: e.tone ?? "soft", wide: e.wide ?? true });
  });
  for (const n of g.nodes) { const [x, y] = place(...g.at[n]); sh[`v_${n}`] = cell(x, y, nw, nh, n, { size: 15, ...(o.node?.(n) ?? {}) }); }
  return sh;
}

function euler(narrow: boolean): Board {
  const { fr } = K(), W = T(), B = W.GRAPHS.bridges, Kt = W.GRAPHS.kite;
  const G = narrow ? { W: 340, place: (c: number, r: number): [number, number] => [20 + c * 118, 6 + r * 92], nw: 64, nh: 48, H: 250 } : { W: 860, place: (c: number, r: number): [number, number] => [180 + c * 200, 6 + r * 100], nw: 100, nh: 50, H: 260 };
  const degB = W.degrees(B), degK = W.degrees(Kt), path = W.eulerPath(Kt)!;
  const withDeg = (deg: Record<string, number>) => (n: string) => ({ sub: `degree ${deg[n]}`, tone: (deg[n] % 2 ? "wrong" : "right") as Tone, look: "fill" as const });
  const walk = (upTo: number) => {
    const used = new Set<number>();
    for (let i = 0; i < upTo; i++) { const a = path[i], b = path[i + 1]; used.add(Kt.edges.findIndex(([p, q], j) => !used.has(j) && ((p === a && q === b) || (p === b && q === a)))); }
    return graphShapes(Kt, G.place, G.nw, G.nh, { node: withDeg(degK), edge: (i) => (used.has(i) ? { tone: "accent", wide: true } : { tone: "faint", wide: true }) });
  };
  const odd = (deg: Record<string, number>) => Object.values(deg).filter((d) => d % 2).length;
  const steps: BStep[] = [
    { title: "Seven bridges", say: "Four land masses joined by seven bridges. Is there a walk that crosses every bridge exactly once? As a graph: a path that uses every edge once, an Euler path.", frames: [fr(graphShapes(B, G.place, G.nw, G.nh))] },
    { title: "Count each node's degree", say: `A has ${degB.A} edges; B, C and D have ${degB.B}, ${degB.C} and ${degB.D}. All ${odd(degB)} degrees are odd.`, frames: [fr(graphShapes(B, G.place, G.nw, G.nh, { node: withDeg(degB) }), { punch: ["Euler path ⇔ connected, with 0 or 2 odd-degree nodes.", "Four odd here: no Euler path."] })] },
    { title: "A graph that has one", say: `Here only A and D have odd degree (${degK.A} and ${degK.D}), so a path exists: it starts at one and ends at the other.`, frames: [fr(graphShapes(Kt, G.place, G.nw, G.nh, { node: withDeg(degK) }))] },
    {
      title: `Walk it: ${path.join(", ")}`, say: "Each edge once. Checking connectivity and counting degrees is fast, so the Euler path problem is in P.",
      frames: path.slice(1).map((n, i) => fr(walk(i + 1), { fly: [{ from: `v_${path[i]}`, to: `v_${n}`, v: "→", tone: "accent" }], ms: 600, hold: 250 })),
    },
  ];
  return { w: G.W, h: G.H, steps };
}

function hamilton(narrow: boolean): Board {
  const { cell, fr } = K(), W = T(), g = W.GRAPHS.ham, all = W.perms(g.nodes), good = all.filter((p) => W.isHamPath(g, p));
  const G = narrow ? { W: 340, place: (c: number, r: number): [number, number] => [30 + c * 110, 4 + r * 70], nw: 60, nh: 42, py: 196, H: 240 } : { W: 860, place: (c: number, r: number): [number, number] => [30 + c * 150, 6 + r * 90], nw: 80, nh: 46, py: 10, H: 240 };
  const cand = ["A", "B", "D", "E", "C"], tries = [all[0], all[1]];
  const PX = narrow ? 0 : 440, PW = narrow ? 340 : 420;
  const lit = (seq: string[], upTo: number) => {
    const on = new Set<number>();
    for (let i = 1; i <= upTo; i++) on.add(g.edges.findIndex(([p, q]) => (p === seq[i - 1] && q === seq[i]) || (p === seq[i] && q === seq[i - 1])));
    return on;
  };
  const pic = (seq: string[] | null, upTo: number, extra: Sh = {}): Sh => {
    const on = seq ? lit(seq, upTo) : new Set<number>(), seen = new Set(seq ? seq.slice(0, upTo + 1) : []);
    return { ...graphShapes(g, G.place, G.nw, G.nh, { node: (n) => (seen.has(n) ? { tone: "accent", look: "fill" } : {}), edge: (i) => (on.has(i) ? { tone: "accent", wide: true } : { tone: "faint", wide: true }) }), ...extra };
  };
  const seqRow = (seq: string[], ok: boolean | null, y: number, id: string): Sh => {
    const sh: Sh = {}, cw = (PW - 70) / 5;
    seq.forEach((n, i) => { sh[`${id}${i}`] = cell(PX + i * cw, y, cw - 6, 36, n, { size: 14, tone: ok === null ? "ink" : ok ? "right" : "wrong", look: ok === null ? undefined : "fill" }); });
    if (ok !== null) sh[`${id}v`] = cell(PX + 5 * cw, y, 60, 36, ok ? "path" : "no", { size: 12, tone: ok ? "right" : "wrong", look: "solid" });
    return sh;
  };
  const steps: BStep[] = [
    { title: "Every node exactly once", say: "A Hamiltonian path visits every node of the graph exactly once. It looks like the Euler path problem, with nodes in place of edges.", frames: [fr(pic(null, 0))] },
    {
      title: "Checking a given path is fast", say: `Given ${cand.join(", ")}: each node appears once, and each next pair is an edge. A few checks per node: polynomial time.`,
      frames: cand.slice(1).map((n, i) => fr(pic(cand, i + 1, seqRow(cand, i === 3 ? W.isHamPath(g, cand) : null, G.py, "c")), { fly: [{ from: `v_${cand[i]}`, to: `v_${n}`, v: "→", tone: "accent" }], ms: 500, hold: 250 })),
    },
    {
      title: "Finding one: try every order", say: `With no answer given, the known way is to try orders of the nodes: ${tries[0].join("")} fails (${tries[0][2]}–${tries[0][3]} is not an edge); ${tries[1].join("")} works. In all, ${good.length} of the ${all.length} orders are paths.`,
      frames: [fr({ ...pic(tries[0], 2), ...seqRow(tries[0], W.isHamPath(g, tries[0]), G.py, "t") }), fr({ ...pic(tries[1], 4), ...seqRow(tries[1], W.isHamPath(g, tries[1]), G.py, "t") })],
    },
    {
      title: "n! orders", say: "n nodes have n! orders, and n! grows faster than 2ⁿ: 5! = 120, 10! = 3,628,800, 20! ≈ 2.4 × 10¹⁸.",
      frames: [fr({ ...pic(null, 0), ...seqRow(["5!", "120", "10!", "3.6M", "20!"], null, G.py, "f") }, { punch: ["Easy to check, and no fast way to find one is known.", "Hamiltonian path: no polynomial algorithm known."] })],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

function classes(narrow: boolean): Board {
  const { cell, ln, txt, fr } = K();
  const P = ["sorting", "shortest path", "Euler path"], NP = ["Hamiltonian path", "independent set", "vertex cover", "factoring"], EXP = ["chess", "checkers", "go"];
  const G = narrow ? { W: 340, H: 470, exp: [0, 0, 340, 470], np: [10, 150, 320, 310], p: [20, 330, 300, 130], cw: 140, ch: 32 } : { W: 860, H: 330, exp: [0, 0, 860, 330], np: [10, 60, 640, 260], p: [20, 170, 420, 140], cw: 190, ch: 34 };
  const box = (id: string, r: number[], label: string, tone: Tone): Sh => {
    const [x, y, w, h] = r, o = { tone, wide: true };
    return { [`${id}t`]: ln(x, y + 1, x + w, y + 1, o), [`${id}b`]: ln(x, y + h - 1, x + w, y + h - 1, o), [`${id}l`]: ln(x + 1, y, x + 1, y + h, o), [`${id}r`]: ln(x + w - 1, y, x + w - 1, y + h, o), [`${id}L`]: txt(x + 10, y + 16, label, { anchor: "start", size: 13, bold: true, tone }) };
  };
  const chips = (names: string[], r: number[], tone: Tone, id: string, cols: number): Sh => Object.fromEntries(names.map((n, i) => [`${id}${i}`, cell(r[0] + 10 + (i % cols) * (G.cw + 8), r[1] + 30 + Math.floor(i / cols) * (G.ch + 6), G.cw, G.ch, n, { size: 12, tone, look: "solid", bold: false })]));
  const draw = (stage: number): Sh => {
    let sh: Sh = {};
    if (stage >= 3) sh = { ...sh, ...box("bx", G.exp, "EXP: solvable in O(2^(nᵖ))", "wrong"), ...chips(EXP, narrow ? [G.exp[0], G.exp[1], 0, 0] : [G.exp[0] + 650, G.exp[1], 0, 0], "wrong", "x", 1) };
    if (stage >= 2) sh = { ...sh, ...box("bn", G.np, "NP: an answer checks in O(nᵖ)", "s2"), ...chips(NP, narrow ? [G.np[0], G.np[1], 0, 0] : [G.np[0] + 440, G.np[1], 0, 0], "s2", "n", narrow ? 2 : 1) };
    sh = { ...sh, ...box("bp", G.p, "P: solvable in O(nᵖ)", "s1"), ...chips(P, G.p, "s1", "p", narrow ? 2 : 2) };
    return sh;
  };
  const steps: BStep[] = [
    { title: "P: polynomial time", say: "P is the set of problems some algorithm solves in O(nᵖ) time, for some p: sorting, shortest paths, Euler paths.", frames: [fr(draw(1))] },
    { title: "NP: checkable in polynomial time", say: "NP is the set of problems where a proposed answer can be checked in polynomial time: Hamiltonian path, independent set, vertex cover, factoring. Every P problem is in NP: to check, just solve.", frames: [fr(draw(2))] },
    { title: "EXP: exponential time", say: "EXP holds the problems solvable in O(2^(nᵖ)) time, including P and NP. Chess, checkers and go strategies are in EXP but not known to be in NP.", frames: [fr(draw(3))] },
    { title: "P = NP?", say: "Membership depends on the best possible algorithm. Nobody knows a polynomial algorithm for the NP problems outside P, or a proof there isn't one.", frames: [fr(draw(3), { punch: ["P ⊆ NP ⊂ EXP. Is P = NP? Unknown."] })] },
  ];
  return { w: G.W, h: G.H, steps };
}

function indset(narrow: boolean): Board {
  const { cell, fr } = K(), W = T(), g = W.GRAPHS.party, subs = W.subsets(g.nodes);
  const maxIS = Math.max(...subs.filter((s) => W.isIndependent(g, s)).map((s) => s.length)), minVC = Math.min(...subs.filter((s) => W.isCover(g, s)).map((s) => s.length));
  const S1 = subs.find((s) => s.length === maxIS && W.isIndependent(g, s) && s.includes("Ann"))!, C1 = subs.find((s) => s.length === minVC && W.isCover(g, s) && s.includes("Bo"))!;
  const G = narrow ? { W: 340, place: (c: number, r: number): [number, number] => [4 + c * 84, 4 + r * 74], nw: 64, nh: 40, py: 204, H: 260 } : { W: 860, place: (c: number, r: number): [number, number] => [20 + c * 130, 10 + r * 90], nw: 84, nh: 46, py: 30, H: 250 };
  const PX = narrow ? 0 : 560, PW = narrow ? 340 : 300;
  const pic = (inSet: string[], tone: Tone, edge: (a: string, b: string) => Tone | undefined, info: [string, string][] = []): Sh => {
    const sh = graphShapes(g, G.place, G.nw, G.nh, { node: (n) => (inSet.includes(n) ? { tone, look: "solid" } : {}), edge: (i) => { const t = edge(...g.edges[i]); return { tone: t ?? "faint", wide: true }; } });
    info.forEach(([v, sub], i) => { sh[`i${i}`] = cell(narrow ? PX + i * 116 : PX, narrow ? G.py : G.py + i * 64, narrow ? 108 : PW, 50, v, { sub, size: 14, tone: "accent", look: "fill" }); });
    return sh;
  };
  const steps: BStep[] = [
    { title: "Who can come to the party?", say: "An edge joins two guests who don't get along. Invite as many as possible so that no two invited guests share an edge: a largest independent set.", frames: [fr(pic([], "accent", () => undefined))] },
    { title: "Checking a guest list is fast", say: `Given {${S1.join(", ")}}: look at every edge; none joins two of them. It is independent, size ${S1.length}.`, frames: [fr(pic(S1, "right", (a, b) => (S1.includes(a) || S1.includes(b) ? "right" : undefined), [[`size ${S1.length}`, "independent"]]))] },
    { title: "Finding the largest: try subsets", say: `With no list given, the known way is to try subsets: ${g.nodes.length} guests have ${subs.length}. The largest independent set has ${maxIS}.`, frames: [fr(pic(S1, "right", (a, b) => (S1.includes(a) || S1.includes(b) ? "right" : undefined), [[String(subs.length), "subsets tried"], [String(maxIS), "largest independent"]]))] },
    { title: "Vertex cover: touch every edge", say: `A vertex cover is a set that has an end of every edge. {${C1.join(", ")}} does, and trying all ${subs.length} subsets finds none smaller than ${minVC}.`, frames: [fr(pic(C1, "s2", (a, b) => (C1.includes(a) || C1.includes(b) ? "s2" : "wrong"), [[String(minVC), "smallest cover"]]), { punch: ["Both: an answer is quick to check; no fast way to find one is known.", "Both are in NP."] })] },
  ];
  return { w: G.W, h: G.H, steps };
}

export const Cse332W10Boards = { terms, peek, peekrace, deadlock, fixes, memory, grain, profile, bubble, phone, time, workspan, growth, euler, hamilton, classes, indset };
type BoardsApi = typeof Cse332W10Boards;
declare global { var Cse332W10Boards: BoardsApi }
globalThis.Cse332W10Boards = Cse332W10Boards;
