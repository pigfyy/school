/* CSE 332 w09 · Lecture 21's animated scenes (core/board.ts plays them). Each is drawn from a run of sim.ts's
   scheduler (Cse332W9Sim), as a function of the width (narrow: a phone), and is pure, so checks/cse332/w09/verify.ts
   replays every scene at both widths and rechecks its numbers against every schedule.
     queue      two enqueues on an empty linked queue: one node is lost
     bank       withdraw(100) and withdraw(75) from 150: an OK order, a lost update, and −25 without the local b
     lock       a busy flag fails; a lock; a throw that never releases; try / finally; closeAccount without the lock
     reentrant  withdraw calls getBalance and setBalance: a plain lock waits on itself, a re-entrant one counts
     sync       ReentrantLock → synchronized (lk) → synchronized (this) → a synchronized method; one lock per account */
import type { Board, BFrame, BStep, Cell, Code, Fly, Line, Shape, Text, Tone } from "../../core/board.ts";
import type { Cse332W9Sim, Run, State } from "./sim.ts";

type Sh = Record<string, Shape>;
type SimApi = typeof Cse332W9Sim;
const sim = (): SimApi => globalThis.Cse332W9Sim;
const cell = (x: number, y: number, w: number, h: number, v?: string, o: Partial<Cell> = {}): Cell => ({ t: "cell", x, y, w, h, v, ...o });
const txt = (x: number, y: number, v: string, o: Partial<Text> = {}): Text => ({ t: "text", x, y, v, ...o });
const ln = (x1: number, y1: number, x2: number, y2: number, o: Partial<Line> = {}): Line => ({ t: "line", x1, y1, x2, y2, ...o });
const code = (x: number, y: number, w: number, lines: string[], o: Partial<Code> = {}): Code => ({ t: "code", x, y, w, lines, ...o });
type FrameOpts = { say?: string; punch?: [string, string?]; fly?: Fly[]; ms?: number; hold?: number };
const fr = (shapes: Sh, o: FrameOpts = {}): BFrame => ({ s: { shapes, say: o.say, punch: o.punch }, fly: o.fly, ms: o.ms, hold: o.hold });

/* ---------------------------------------------------------------- two threads beside shared memory
   Desktop: thread 1's code on the left, thread 2's on the right, shared fields and locks between them (one thread: its
   code on the left, the rest on the right). Phone: shared fields on top, each thread's code below. Each lane has a
   header (T1, what it calls, its locals at the right), its code, and a status line under the code. */
const TONE: Tone[] = ["s1", "s2", "amber"];
type Lay = { W: number; H: number; narrow: boolean; cs: number; fs: number; mid: { x: number; y: number; w: number; h: number }; lanes: { x: number; y: number; w: number; codeY: number; tagY: number }[] };
function layout(narrow: boolean, n: number, lines: number, midH: number): Lay {
  const cs = narrow ? 11 : 12.5, fs = narrow ? 12 : 13, codeH = lines * cs * 1.55 + cs, head = 34, laneH = head + codeH + 26;
  if (!narrow) {
    const PW = n === 2 ? 300 : 420, xs = n === 2 ? [0, 860 - PW] : [0], H = Math.max(midH, laneH);
    const mid = n === 2 ? { x: PW + 12, y: 0, w: 860 - 2 * PW - 24, h: H } : { x: PW + 24, y: 0, w: 860 - PW - 24, h: H };
    return { W: 860, H, narrow, cs, fs, mid, lanes: xs.map((x) => ({ x, y: 0, w: PW, codeY: head, tagY: head + codeH + 13 })) };
  }
  const lanes = Array.from({ length: n }, (_, i) => { const y = midH + 14 + i * (laneH + 8); return { x: 0, y, w: 340, codeY: y + head, tagY: y + head + codeH + 13 }; });
  return { W: 340, H: midH + 14 + n * (laneH + 8) - 8, narrow, cs, fs, mid: { x: 0, y: 0, w: 340, h: midH }, lanes };
}
type LaneView = { title: string; code: string[]; hl?: number | null; bad?: number | null; locals?: [string, string, string][]; tag?: string; tagTone?: Tone };
function lane(G: Lay, i: number, o: LaneView): Sh {
  const L = G.lanes[i], id = `t${i}`, sh: Sh = {};
  sh[`${id}n`] = cell(L.x, L.y + 2, 34, 26, `T${i + 1}`, { look: "solid", tone: TONE[i], size: 12 });
  sh[`${id}t`] = txt(L.x + 42, L.y + 15, o.title, { anchor: "start", size: G.fs, mono: true });
  (o.locals || []).forEach(([key, name, v], j) => { sh[`${id}${key}`] = cell(L.x + L.w - (j + 1) * 92 + 4, L.y + 2, 88, 26, `${name} = ${v}`, { size: 12, tone: TONE[i], look: "fill" }); });
  sh[`${id}c`] = code(L.x, L.codeY, L.w, o.code, { hl: o.hl == null ? [] : [o.hl], bad: o.bad == null ? [] : [o.bad], size: G.cs });
  if (o.tag) sh[`${id}g`] = txt(L.x, L.tagY, o.tag, { anchor: "start", size: G.fs - 1, tone: o.tagTone ?? "soft" });
  return sh;
}
/** where each thread is after k steps of a run: the line it last ran (or tried: blocked) */
function where(r: Run, k: number, n: number) {
  const at: { line: number | null; blocked: boolean }[] = Array.from({ length: n }, () => ({ line: null, blocked: false }));
  r.ran.slice(0, k).forEach((x) => { at[x.t] = { line: x.line, blocked: !!x.blocked }; });
  return at;
}
const lockText = (s: State, name: string) => { const l = s.locks[name]; return l.by === null ? "free" : `T${l.by + 1}`; };
/** frames for states k0+1 … k1 of a run */
function play(r: Run, k0: number, k1: number, paint: (k: number) => Sh, flyOf: (k: number) => Fly[] | undefined, o: { ms?: number; hold?: number; last?: FrameOpts } = {}): BFrame[] {
  const out: BFrame[] = [];
  for (let k = k0 + 1; k <= k1; k++) out.push(fr(paint(k), { fly: flyOf(k), ms: o.ms ?? 650, hold: o.hold ?? 450, ...(k === k1 ? o.last : {}) }));
  return out;
}
const num = (v: unknown) => (v === undefined || v === null ? "?" : String(v).replace("-", "−"));

/* ================================================================ the queue */
function queue(narrow: boolean): Board {
  const S = sim(), progs = [S.enqueue("T1", 1), S.enqueue("T2", 2)], init = { mem: { front: null, back: null } };
  const r = S.run(progs, init, S.order("1 2 2 2 1 1"));
  const G = layout(narrow, 2, S.ENQUEUE.length, narrow ? 150 : 0);
  const M = narrow ? { fx: 20, bx: 190, py: 8, ny: 92, cw: 130, h: 40 } : { fx: G.mid.x + 4, bx: G.mid.x + G.mid.w - 104, py: 60, ny: 170, cw: 100, h: 42 };
  const nodeX = (x: number) => (x === 1 ? M.fx : M.bx);
  const paint = (k: number, o: { lost?: boolean } = {}): Sh => {
    const s = r.states[k], at = where(r, k, 2), sh: Sh = {};
    const val = (p: unknown) => (p == null ? "null" : `node ${String(p).slice(1)}`);
    sh.front = cell(M.fx, M.py, M.cw, M.h, val(s.mem.front), { sub: "front", size: 13 });
    sh.back = cell(M.bx, M.py, M.cw, M.h, val(s.mem.back), { sub: "back", size: 13 });
    const live = new Set(S.listFrom(s.mem));
    for (const x of [1, 2]) {
      const id = `n${x}`;
      if (!(`${id}.next` in s.mem)) continue;
      const gone = o.lost && !live.has(id);
      sh[id] = cell(nodeX(x), M.ny, M.cw, M.h, String(x), { sub: gone ? "lost" : `next: ${val(s.mem[`${id}.next`])}`, tone: gone ? "wrong" : TONE[x - 1], look: "fill", dim: gone });
    }
    for (const p of ["front", "back"] as const) {
      const to = s.mem[p];
      if (typeof to !== "string") continue;
      const px = p === "front" ? M.fx : M.bx, tx = nodeX(Number(to.slice(1)));
      sh[`a${p}`] = ln(px + M.cw / 2, M.py + M.h, tx + M.cw / 2, M.ny, { arrow: true, tone: "soft" });
    }
    [0, 1].forEach((t) => Object.assign(sh, lane(G, t, { title: `enqueue(${t + 1})`, code: S.ENQUEUE, hl: at[t].line, tag: s.th[t].st === "done" ? "returned" : undefined })));
    return sh;
  };
  const steps: BStep[] = [
    { title: "Two threads, one empty queue", say: "Thread 1 calls enqueue(1) and thread 2 calls enqueue(2) on one linked queue. It starts empty: back is null.", frames: [fr(paint(0))] },
    { title: "Thread 1: the queue is empty", say: "Thread 1 tests back == null: true. Then the scheduler pauses it, between two lines.", frames: play(r, 0, 1, paint, () => undefined) },
    { title: "Thread 2 runs all of enqueue(2)", say: "Thread 2 also finds back == null, makes node 2, and points front at it. The queue holds 2.", frames: play(r, 1, 4, paint, () => undefined) },
    {
      title: "Thread 1 carries on as if empty", say: "Thread 1 already decided the queue was empty. It points back, then front, at node 1.",
      frames: [...play(r, 4, 6, paint, () => undefined), fr(paint(6, { lost: true }), { punch: ["Node 2 is lost: nothing points to it.", "Each enqueue alone is right; interleaved, they break the queue."] })],
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ the bank account */
function bankMid(G: Lay) {
  return G.narrow ? { x: 100, y: 10, w: 140, h: 56, paidY: 90 } : { x: G.mid.x + (G.mid.w - 150) / 2, y: 70, w: 150, h: 60, paidY: 170 };
}
function bank(narrow: boolean): Board {
  const S = sim(), init = { mem: { balance: 150 } };
  const progs = [S.withdraw("T1", 100), S.withdraw("T2", 75)];
  const ok = S.run(progs, init, S.order("1 1 1 1 2 2 2")), bad = S.run(progs, init, S.order("1 2 2 2 2 1 1 1"));
  const progs2 = [S.withdrawNoB("T1", 100), S.withdrawNoB("T2", 75)], noB = S.run(progs2, init, S.order("1 2 1 1 2 2 1 2"));
  const G = layout(narrow, 2, S.WITHDRAW_NO_B.length + 1, narrow ? 110 : 0), B = bankMid(G);
  const paid = (r: Run, k: number) => r.states[k].th.filter((th) => th.st === "done").reduce((a, th) => a + Number(th.me.amount), 0);
  const paint = (r: Run, codeL: string[], k: number, o: { local?: "b" | "got"; tone?: Tone } = {}): Sh => {
    const s = r.states[k], at = where(r, k, 2), sh: Sh = {};
    sh.bal = cell(B.x, B.y, B.w, B.h, num(s.mem.balance), { sub: "balance", size: 20, tone: o.tone ?? "ink", look: o.tone ? "fill" : undefined });
    sh.paid = txt(B.x + B.w / 2, B.paidY, `paid out: ${paid(r, k)}`, { size: G.fs, tone: "soft" });
    [0, 1].forEach((t) => {
      const th = s.th[t], key = o.local ?? "b", v = th.me[key];
      Object.assign(sh, lane(G, t, {
        title: `withdraw(${th.me.amount})`, code: codeL, hl: th.st === "threw" ? null : at[t].line, bad: th.st === "threw" ? at[t].line : null,
        locals: v === undefined ? [] : [[key, key, num(v)]],
        tag: th.st === "threw" ? "threw: too large" : th.st === "done" ? `returned ${th.me.amount}` : undefined, tagTone: th.st === "threw" ? "wrong" : "right",
      }));
    });
    return sh;
  };
  const flyOf = (r: Run, local: string) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (b.th[x.t].me[local] !== a.th[x.t].me[local]) return [{ from: "bal", to: `t${x.t}${local}`, v: num(b.th[x.t].me[local]), tone: TONE[x.t] }];
    if (b.mem.balance !== a.mem.balance) return [{ from: `t${x.t}${local}`, to: "bal", v: num(b.mem.balance), tone: TONE[x.t] }];
    return undefined;
  };
  const okEnd = ok.states.at(-1)!, badEnd = bad.states.at(-1)!, nbEnd = noB.states.at(-1)!;
  const steps: BStep[] = [
    { title: "One account, two withdrawals", say: "The balance is 150. Thread 1 calls withdraw(100) while thread 2 calls withdraw(75). Each reads the balance into b, tests it, then writes.", frames: [fr(paint(ok, S.WITHDRAW, 0))] },
    {
      title: "An OK order: one, then the other", say: `Thread 1 runs whole: 150 − 100 = ${ok.states[4].mem.balance}. Thread 2 reads ${ok.states[5].th[1].me.b}; 75 > ${ok.states[5].th[1].me.b}, so it throws.`,
      frames: play(ok, 0, ok.ran.length, (k) => paint(ok, S.WITHDRAW, k, { tone: k === ok.ran.length ? "right" : undefined }), flyOf(ok, "b"), { ms: 550, hold: 350, last: { punch: [`Balance ${okEnd.mem.balance}, paid out 100.`, "One withdrawal fails, as it should."] } }),
    },
    {
      title: "A bad order: both read 150", say: `Thread 2 reads before thread 1 writes. Both tests pass, and the last write wins: 150 − 100 = ${badEnd.mem.balance}.`,
      frames: play(bad, 0, bad.ran.length, (k) => paint(bad, S.WITHDRAW, k, { tone: k === bad.ran.length ? "wrong" : undefined }), flyOf(bad, "b"), { ms: 550, hold: 350, last: { punch: [`Paid out ${paid(bad, bad.ran.length)} from 150.`, "Thread 2's write is lost: a lost update."] } }),
    },
    {
      title: "Without the local b", say: `Calling getBalance() each time doesn't help. Both tests see 150; then 150 − 100 = 50, and 50 − 75 = ${nbEnd.mem.balance}.`.replace("= -", "= −"),
      frames: play(noB, 0, noB.ran.length, (k) => paint(noB, S.WITHDRAW_NO_B, k, { local: "got", tone: k === noB.ran.length ? "wrong" : undefined }), flyOf(noB, "got"), { ms: 550, hold: 350, last: { punch: [`The balance goes to ${num(nbEnd.mem.balance)}.`, "A thread can be paused between any two steps, even inside one line."] } }),
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ busy flag, locks, finally, closeAccount */
function lock(narrow: boolean): Board {
  const S = sim(), init = { mem: { balance: 150, busy: false }, locks: { lk: "re" as const } };
  const busy = S.run([S.busyWithdraw("T1", 100), S.busyWithdraw("T2", 75)], init, S.order("1 2 1 2 1 2"));
  const L = S.run([S.lockedWithdraw("T1", 100), S.lockedWithdraw("T2", 75)], init, S.order("1 2 1 1 1 1 1 2 2 2 2"));
  const F = S.run([S.finallyWithdraw("T1", 100), S.finallyWithdraw("T2", 75)], init, S.order("1 2 1 1 1 1 2 2 2 2 2"));
  const C = S.run([S.finallyWithdraw("T1", 100), S.closeAccount("T2")], init, S.order("1 1 1 2 2 2 1 1"));
  const G = layout(narrow, 2, S.BUSY.length, narrow ? 110 : 0);
  const M = narrow ? { bx: 16, by: 10, lx: 184, w: 140, h: 52 } : { bx: G.mid.x + 30, by: 50, lx: G.mid.x + 30, ly: 150, w: G.mid.w - 60, h: 56 };
  const lockPos = narrow ? { x: M.lx, y: M.by } : { x: M.lx, y: 150 };
  type Mode = "busy" | "lock" | "close";
  const paint = (r: Run, codes: string[][], titles: string[], mode: Mode, k: number, o: { tone?: Tone; held?: boolean } = {}): Sh => {
    const s = r.states[k], at = where(r, k, 2), sh: Sh = {};
    sh.bal = cell(M.bx, M.by, M.w, M.h, num(s.mem.balance), { sub: "balance", size: 18, tone: o.tone ?? "ink", look: o.tone ? "fill" : undefined });
    if (mode === "busy") sh.busy = cell(lockPos.x, lockPos.y, M.w, M.h, String(s.mem.busy), { sub: "busy", size: 16, tone: s.mem.busy ? "amber" : "ink", look: s.mem.busy ? "fill" : undefined });
    else {
      const by = s.locks.lk.by;
      sh.lk = cell(lockPos.x, lockPos.y, M.w, M.h, lockText(s, "lk") === "free" ? "free" : `held: ${lockText(s, "lk")}`, { sub: "lock lk", size: 15, tone: by === null ? "ink" : o.held ? "wrong" : TONE[by], look: by === null ? undefined : "solid" });
    }
    [0, 1].forEach((t) => {
      const th = s.th[t], b = th.me.b, blocked = at[t].blocked && th.st === "run";
      Object.assign(sh, lane(G, t, {
        title: titles[t], code: codes[t], hl: blocked || th.st === "threw" ? null : at[t].line, bad: blocked || th.st === "threw" ? at[t].line : null,
        locals: b === undefined ? [] : [["b", "b", num(b)]],
        tag: blocked ? "waits for lk" : th.st === "threw" ? "threw: too large" : th.st === "done" ? (r === C && t === 1 ? `returned ${th.out[0]}` : `returned ${th.me.amount}`) : undefined,
        tagTone: blocked ? "amber" : th.st === "threw" ? "wrong" : "right",
      }));
    });
    return sh;
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const x = r.ran[k - 1], a = r.states[k - 1], b = r.states[k];
    if (x.blocked) return undefined;
    if (b.th[x.t].me.b !== a.th[x.t].me.b) return [{ from: "bal", to: `t${x.t}b`, v: num(b.th[x.t].me.b), tone: TONE[x.t] }];
    if (b.mem.balance !== a.mem.balance) return [{ from: x.t === 1 && r === C ? "t1n" : `t${x.t}b`, to: "bal", v: num(b.mem.balance), tone: TONE[x.t] }];
    if (b.mem.busy !== a.mem.busy) return [{ from: `t${x.t}n`, to: "busy", v: String(b.mem.busy), tone: TONE[x.t] }];
    if (b.locks.lk.by !== a.locks.lk.by && b.locks.lk.by !== null) return [{ from: `t${x.t}n`, to: "lk", v: `T${x.t + 1}`, tone: TONE[x.t] }];
    return undefined;
  };
  const W2 = [S.LOCKED, S.LOCKED], WT = ["withdraw(100)", "withdraw(75)"];
  const lEnd = L.ran.length, after = (r: Run, k: number) => r.states[k];
  const steps: BStep[] = [
    {
      title: "A busy flag?", say: "Wait while busy, then set it. Both threads test busy before either sets it, so both get in and both read 150.",
      frames: play(busy, 0, busy.ran.length, (k) => paint(busy, [S.BUSY, S.BUSY], WT, "busy", k), flyOf(busy), { ms: 550, hold: 350, last: { punch: ["Testing and setting are two steps.", "Another thread can run between them."] } }),
    },
    { title: "A lock: test and set in one step", say: "acquire takes a free lock and marks it held, in one step nothing can split. Thread 2's acquire waits while thread 1 holds lk.", frames: play(L, 0, 2, (k) => paint(L, W2, WT, "lock", k), flyOf(L), { hold: 700 }) },
    {
      title: "Thread 1 withdraws, then releases", say: `Alone in the method, thread 1 does 150 − 100 = ${after(L, 5).mem.balance} and releases lk. Thread 2's waiting acquire now gets it.`,
      frames: play(L, 2, 8, (k) => paint(L, W2, WT, "lock", k), flyOf(L)),
    },
    {
      title: "A throw skips release", say: `Thread 2 reads ${after(L, 9).th[1].me.b}; 75 > ${after(L, 9).th[1].me.b}, so it throws. The exception leaves before lk.release(): lk stays held by a thread that has finished.`,
      frames: play(L, 7, lEnd, (k) => paint(L, W2, WT, "lock", k, { held: k === lEnd }), flyOf(L), { last: { punch: ["Every later withdraw waits forever.", "The lock must be released however the method ends."] } }),
    },
    {
      title: "try … finally: release however it ends", say: "A finally block runs when the try block ends, by return or by exception. The same order now ends with lk free.",
      frames: play(F, 0, F.ran.length, (k) => paint(F, [S.FINALLY, S.FINALLY], WT, "lock", k, { tone: k === F.ran.length ? "right" : undefined }), flyOf(F), { ms: 450, hold: 280, last: { punch: [`lk is ${lockText(F.states.at(-1)!, "lk")}, the balance ${F.states.at(-1)!.mem.balance}.`] } }),
    },
    {
      title: "Every method that uses balance", say: `closeAccount takes no lock, so it runs in the middle of withdraw: it pays out ${C.states.at(-1)!.th[1].out[0]}, then withdraw writes 150 − 100 = ${C.states.at(-1)!.mem.balance}.`,
      frames: play(C, 0, C.ran.length, (k) => paint(C, [S.FINALLY, S.CLOSE], ["withdraw(100)", "closeAccount()"], "close", k, { tone: k === C.ran.length ? "wrong" : undefined }), flyOf(C), { ms: 550, hold: 350, last: { punch: ["A lock only stops threads that take it too.", "Every method that reads or writes balance must take lk."] } }),
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ re-entrant locks */
function reentrant(narrow: boolean): Board {
  const S = sim(), progs = [S.reentrantWithdraw("T1", 100)];
  const plain = S.run(progs, { mem: { balance: 150 }, locks: { lk: "plain" } }, S.order("1 1 1"));
  const re = S.run(progs, { mem: { balance: 150 }, locks: { lk: "re" } }, S.order("1 1 1 1 1 1 1 1"));
  const G = layout(narrow, 1, S.REENTRANT.length, narrow ? 130 : 0);
  const M = narrow ? { x: 0, y: 10, w: 104, gap: 118, h: 52 } : { x: G.mid.x + 10, y: 80, w: 116, gap: 134, h: 56 };
  const paint = (r: Run, kind: string, k: number, o: { stuck?: boolean } = {}): Sh => {
    const s = r.states[k], at = where(r, k, 1), l = s.locks.lk, sh: Sh = {}, blocked = at[0].blocked;
    if (!narrow) sh.kind = txt(G.mid.x + 10, 40, kind, { anchor: "start", size: 15, bold: true, tone: "accent" });
    sh.holder = cell(M.x, M.y, M.w, M.h, l.by === null ? "none" : `T${l.by + 1}`, { sub: "holder", size: 16, tone: l.by === null ? "ink" : o.stuck ? "wrong" : "s1", look: l.by === null ? undefined : "fill" });
    sh.count = cell(M.x + M.gap, M.y, M.w, M.h, l.by === null ? "–" : String(l.n), { sub: "count", size: 16, tone: l.by === null ? "ink" : "s1", look: l.by === null ? undefined : "fill" });
    sh.bal = cell(M.x + 2 * M.gap, M.y, M.w, M.h, num(s.mem.balance), { sub: "balance", size: 16 });
    const b = s.th[0].me.b;
    Object.assign(sh, lane(G, 0, {
      title: "withdraw(100)", code: S.REENTRANT, hl: blocked ? null : at[0].line, bad: blocked ? at[0].line : null, locals: b === undefined ? [] : [["b", "b", num(b)]],
      tag: blocked ? "waits for lk, which it holds" : s.th[0].st === "done" ? "returned" : undefined, tagTone: blocked ? "wrong" : "right",
    }));
    return sh;
  };
  const flyOf = (r: Run) => (k: number): Fly[] | undefined => {
    const a = r.states[k - 1], b = r.states[k];
    if (r.ran[k - 1].blocked) return undefined;
    if (b.th[0].me.b !== a.th[0].me.b) return [{ from: "bal", to: "t0b", v: num(b.th[0].me.b), tone: "s1" }];
    if (b.mem.balance !== a.mem.balance) return [{ from: "t0b", to: "bal", v: num(b.mem.balance), tone: "s1" }];
    if (b.locks.lk.n !== a.locks.lk.n && b.locks.lk.by !== null && a.locks.lk.by !== null) return [{ from: "t0n", to: "count", v: String(b.locks.lk.n), tone: "s1" }];
    return undefined;
  };
  const counts = re.states.map((s) => (s.locks.lk.by === null ? "free" : String(s.locks.lk.n)));
  const steps: BStep[] = [
    { title: "withdraw calls getBalance", say: "All three methods take lk. withdraw already holds lk when it calls getBalance, which asks for lk again.", frames: [fr(paint(plain, "a plain lock", 0))] },
    {
      title: "A plain lock waits on itself", say: "withdraw acquires lk. getBalance's acquire finds lk held, so it waits for the holder to release: itself.",
      frames: play(plain, 0, plain.ran.length, (k) => paint(plain, "a plain lock", k, { stuck: k === plain.ran.length }), flyOf(plain), { hold: 650, last: { punch: ["The thread waits forever for a lock it holds."] } }),
    },
    {
      title: "Re-entrant: a holder and a count", say: `A re-entrant lock remembers its holder. withdraw's acquire: holder T1, count ${counts[1]}. getBalance's acquire by the holder doesn't wait: count ${counts[3]}. Its release: count ${counts[4]}, still held.`,
      frames: play(re, 0, 4, (k) => paint(re, "a re-entrant lock", k), flyOf(re), { hold: 600 }),
    },
    {
      title: "setBalance, then the last release", say: `setBalance takes it again (count ${counts[6]}), writes 150 − 100 = ${re.states[6].mem.balance}, releases (count ${counts[7]}). withdraw's release at count 0 frees lk.`,
      frames: play(re, 4, re.ran.length, (k) => paint(re, "a re-entrant lock", k), flyOf(re), { hold: 600, last: { punch: ["The holder's acquire adds 1; release takes 1 off.", "A release at count 0 frees the lock."] } }),
    },
  ];
  return { w: G.W, h: G.H, steps };
}

/* ================================================================ synchronized */
function sync(narrow: boolean): Board {
  const V: { title: string; code: string[]; lock: "lk" | "this"; say: string }[] = [
    { title: "ReentrantLock: lock, then finally unlock", lock: "lk", say: "Java's ReentrantLock has lock() and unlock(). Put the body in try and unlock() in finally, so the lock is released however the method ends.", code: ["class BankAccount {", "  private int balance = 0;", "  private ReentrantLock lk =", "      new ReentrantLock();", "  void withdraw(int amount) {", "    lk.lock();", "    try {", "      int b = getBalance();", "      if (amount > b) throw …;", "      setBalance(b - amount);", "    } finally { lk.unlock(); }", "  }", "}"] },
    { title: "synchronized (lk) { … }", lock: "lk", say: "synchronized (lk) acquires lk at { and releases it at }, even on a return or a throw. Any object can be the lock; an int can't.", code: ["class BankAccount {", "  private int balance = 0;", "  private Object lk = new Object();", "  void withdraw(int amount) {", "    synchronized (lk) {", "      int b = getBalance();", "      if (amount > b) throw …;", "      setBalance(b - amount);", "    }", "  }", "}"] },
    { title: "synchronized (this): the account is the lock", lock: "this", say: "There is one lock per account anyway, so use the account object itself. Two accounts, two locks: T3 on b doesn't wait for T1 on a; T2 on a does.", code: ["class BankAccount {", "  private int balance = 0;", "  void withdraw(int amount) {", "    synchronized (this) {", "      int b = getBalance();", "      if (amount > b) throw …;", "      setBalance(b - amount);", "    }", "  }", "}"] },
    { title: "A synchronized method", lock: "this", say: "synchronized before a method means synchronized (this) around its whole body. It is the same lock, written shorter.", code: ["class BankAccount {", "  private int balance = 0;", "  synchronized int getBalance() {", "    return balance; }", "  synchronized void setBalance(int x) {", "    balance = x; }", "  synchronized void withdraw(int amt) {", "    int b = getBalance();", "    if (amt > b) throw …;", "    setBalance(b - amt); }", "}"] },
  ];
  const lines = Math.max(...V.map((v) => v.code.length));
  const cs = narrow ? 11 : 12.5, codeH = lines * cs * 1.55 + cs;
  const G = narrow ? { W: 340, codeX: 0, codeY: 0, codeW: 340, px: 0, py: codeH + 20, pw: 340 } : { W: 860, codeX: 0, codeY: 0, codeW: 370, px: 400, py: 10, pw: 460 };
  const H = narrow ? G.py + 210 : Math.max(codeH, 260);
  const accW = narrow ? 150 : 190, accX = [G.px + 4, G.px + G.pw - accW - 4], accY = G.py + 70;
  const paint = (v: number, k: number): Sh => {
    const sh: Sh = { code: code(G.codeX, G.codeY, G.codeW, V[v].code, { hl: V[v].code.map((l, i) => (/lock\(|unlock|synchronized/.test(l) ? i : -1)).filter((i) => i >= 0), size: cs }) };
    const two = v >= 2;
    (two ? [0, 1] : [0]).forEach((a) => {
      const name = a ? "b" : "a";
      sh[`acc${a}`] = cell(accX[a], accY, accW, 56, name, { sub: `account ${name}`, size: 18, tone: "ink" });
      const held = k >= 1 && (a === 0 || k >= 2);
      sh[`lk${a}`] = cell(accX[a] + accW / 2 - 50, accY + 66, 100, 34, held ? `held: T${a ? 3 : 1}` : "free", { sub: V[v].lock === "this" ? `lock: ${name}` : `${name}.lk`, size: 12, tone: held ? TONE[a ? 2 : 0] : "ink", look: held ? "solid" : undefined });
    });
    // threads: T1 and T3 hold their account's lock; T2 waits at a's
    sh.t0 = cell(accX[0] + 6, accY - 50, 46, 30, "T1", { look: "solid", tone: "s1", size: 12 });
    if (k >= 1) sh.t1 = cell(accX[0] + accW - 52, accY - 50, 46, 30, "T2", { look: "fill", tone: "s2", size: 12 });
    if (k >= 1) sh.w1 = txt(accX[0] + accW / 2, accY - 64, "T2 waits", { size: 12, tone: "amber" });
    if (two && k >= 2) sh.t2 = cell(accX[1] + accW / 2 - 23, accY - 50, 46, 30, "T3", { look: "solid", tone: "amber", size: 12 });
    return sh;
  };
  const steps: BStep[] = V.map((v, i) => ({
    title: v.title, say: v.say,
    frames: i < 2
      ? [fr(paint(i, 0)), fr(paint(i, 1), { fly: [{ from: "t0", to: "lk0", v: "T1", tone: "s1" }] })]
      : [fr(paint(i, 1)), fr(paint(i, 2), { fly: [{ from: "t2", to: "lk1", v: "T3", tone: "amber" }], ...(i === 3 ? { punch: ["One lock per account: the account itself.", "Re-entrant: withdraw can call getBalance on the same lock."] as [string, string] } : {}) })],
  }));
  return { w: G.W, h: H, steps };
}

export const Cse332W9Boards = { queue, bank, lock, reentrant, sync };
type BoardsApi = typeof Cse332W9Boards;
declare global { var Cse332W9Boards: BoardsApi }
globalThis.Cse332W9Boards = Cse332W9Boards;
