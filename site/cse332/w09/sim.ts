/* CSE 332 weeks 9 and 10 · concurrency: a tiny scheduler for two or three threads over shared fields, kept pure (no
   DOM) so the scenes are drawn from its runs and checks/cse332/w09 and w10 replay every schedule. Week 10's page loads
   this file too (../w09/sim.ts).
     A thread is a list of atomic steps (Op). A step may acquire or release a lock, wait while a condition holds (a
     busy-wait loop), read and write shared fields, jump, throw or return. Locks are the lecture's re-entrant locks
     (holder + count; the count starts at 0) unless made plain.
     run(progs, init, order)   one schedule: the thread to step at each turn; every state along the way
     explore(progs, init)      every schedule: each one's final state, and whether it got stuck (a deadlock, or a lock
                               left held by a finished thread)
     races(progs, init)        every data race: a reachable state where two threads' next steps touch one field and
                               at least one writes, with no lock (or thread-safe object) in common */

export type Val = number | string | boolean | null;
export type Mem = Record<string, Val>;
export type Ctx = { mem: Mem; me: Mem; out: string[] };
export type Op = {
  /** the line of the thread's code this step runs, 0-based */
  line: number;
  lock?: string;
  unlock?: string;
  /** a busy-wait: the step can't run while this holds */
  wait?: (c: Ctx) => boolean;
  /** next: the step to go to; "throw": an exception leaves the method (through finally, if any); "end": return */
  do?: (c: Ctx) => void | { next: number } | "throw" | "end";
  /** shared fields this step reads and writes, for races(); guard: a thread-safe object's own lock */
  r?: string[];
  w?: string[];
  guard?: string;
};
/** fin: the first step of a finally block, which a throw or return jumps to */
export type Prog = { name: string; ops: Op[]; fin?: number; me?: Mem };
export type Lock = { by: number | null; n: number; plain: boolean };
export type Th = { pc: number; me: Mem; st: "run" | "done" | "threw"; throwing: boolean; out: string[] };
export type State = { mem: Mem; locks: Record<string, Lock>; th: Th[] };
export type Init = { mem: Mem; locks?: Record<string, "re" | "plain"> };
export type Ran = { t: number; line: number; blocked?: boolean };
export type Run = { states: State[]; ran: Ran[] };

const clone = (s: State): State => ({
  mem: { ...s.mem },
  locks: Object.fromEntries(Object.entries(s.locks).map(([k, l]) => [k, { ...l }])),
  th: s.th.map((t) => ({ ...t, me: { ...t.me }, out: [...t.out] })),
});

function start(progs: Prog[], init: Init): State {
  const locks: Record<string, Lock> = {};
  for (const [k, kind] of Object.entries(init.locks || {})) locks[k] = { by: null, n: 0, plain: kind === "plain" };
  return { mem: { ...init.mem }, locks, th: progs.map((p) => ({ pc: 0, me: { ...(p.me || {}) }, st: "run", throwing: false, out: [] })) };
}

const opOf = (progs: Prog[], s: State, t: number): Op | null => (s.th[t].st === "run" ? progs[t].ops[s.th[t].pc] ?? null : null);
const ctx = (s: State, t: number): Ctx => ({ mem: s.mem, me: s.th[t].me, out: s.th[t].out });

/** can thread t take its next step now? */
export function canRun(progs: Prog[], s: State, t: number): boolean {
  const op = opOf(progs, s, t);
  if (!op) return false;
  if (op.lock) {
    const l = s.locks[op.lock];
    if (!l) throw new Error(`no lock ${op.lock}`);
    if (l.by !== null && (l.by !== t || l.plain)) return false;
  }
  if (op.wait && op.wait(ctx(s, t))) return false;
  return true;
}

/** thread t takes one step (it must be able to) */
export function step(progs: Prog[], s0: State, t: number): State {
  if (!canRun(progs, s0, t)) throw new Error(`${progs[t].name} can't run at step ${s0.th[t].pc}`);
  const s = clone(s0), th = s.th[t], p = progs[t], op = p.ops[th.pc];
  let next: number = th.pc + 1;
  if (op.lock) { const l = s.locks[op.lock]; if (l.by === null) { l.by = t; l.n = 0; } else l.n++; }
  if (op.unlock) {
    const l = s.locks[op.unlock];
    if (l.by !== t) throw new Error(`${p.name} releases ${op.unlock}, which it doesn't hold`);
    if (l.n > 0) l.n--; else l.by = null;
  }
  const r = op.do?.(ctx(s, t));
  if (r === "throw" || r === "end") {
    th.throwing ||= r === "throw";
    next = p.fin !== undefined && th.pc < p.fin ? p.fin : p.ops.length;
  } else if (r && typeof r === "object") next = r.next;
  th.pc = next;
  if (th.pc >= p.ops.length) th.st = th.throwing ? "threw" : "done";
  return s;
}

/** one schedule: order lists the thread to step at each turn (0-based) */
export function run(progs: Prog[], init: Init, order: number[]): Run {
  let s = start(progs, init);
  const states = [s], ran: Ran[] = [];
  for (const t of order) {
    const op = opOf(progs, s, t);
    if (!op) throw new Error(`${progs[t].name} has finished`);
    if (!canRun(progs, s, t)) { ran.push({ t, line: op.line, blocked: true }); states.push(s); continue; } // it tries, and waits
    s = step(progs, s, t);
    ran.push({ t, line: op.line });
    states.push(s);
  }
  return { states, ran };
}

export type Outcome = { order: number[]; final: State; stuck: boolean };
/** every schedule to its end: a thread that can step is chosen in every possible way */
export function explore(progs: Prog[], init: Init, limit = 200000): Outcome[] {
  const out: Outcome[] = [];
  const go = (s: State, order: number[]) => {
    if (out.length > limit) throw new Error("too many schedules");
    const ready = progs.map((_, t) => t).filter((t) => canRun(progs, s, t));
    if (!ready.length) { out.push({ order, final: s, stuck: s.th.some((th) => th.st === "run") }); return; }
    for (const t of ready) go(step(progs, s, t), [...order, t]);
  };
  go(start(progs, init), []);
  return out;
}

export type Race = { field: string; a: { t: number; line: number; write: boolean }; b: { t: number; line: number; write: boolean } };
/** every pair of steps that could run at the same moment and touch one field, at least one writing, under no common lock */
export function races(progs: Prog[], init: Init): Race[] {
  const found = new Map<string, Race>();
  const seen = new Set<string>();
  const key = (s: State) => JSON.stringify(s);
  const go = (s: State) => {
    const k = key(s);
    if (seen.has(k)) return;
    seen.add(k);
    const ready = progs.map((_, t) => t).filter((t) => canRun(progs, s, t));
    for (let i = 0; i < ready.length; i++) for (let j = i + 1; j < ready.length; j++) {
      const a = progs[ready[i]].ops[s.th[ready[i]].pc], b = progs[ready[j]].ops[s.th[ready[j]].pc];
      // the locks each step runs under: those its thread holds, the one it takes, a thread-safe object's own
      const under = (t: number, op: Op) => new Set([...Object.keys(s.locks).filter((k) => s.locks[k].by === t), op.lock, op.guard].filter(Boolean));
      const ua = under(ready[i], a);
      if ([...under(ready[j], b)].some((l) => ua.has(l))) continue;
      for (const f of new Set([...(a.r || []), ...(a.w || [])])) {
        const aw = (a.w || []).includes(f), bw = (b.w || []).includes(f), br = (b.r || []).includes(f);
        if ((aw && (bw || br)) || (bw && (a.r || []).includes(f))) {
          const race: Race = { field: f, a: { t: ready[i], line: a.line, write: aw }, b: { t: ready[j], line: b.line, write: bw } };
          found.set(`${f}:${ready[i]}:${a.line}:${ready[j]}:${b.line}`, race);
        }
      }
    }
    for (const t of ready) go(step(progs, s, t));
  };
  go(start(progs, init));
  return [...found.values()];
}

/* ---------------------------------------------------------------- Lecture 21's programs */
/** the queue's nodes from front, following next */
export function listFrom(mem: Mem): string[] {
  const out: string[] = [];
  let at = mem.front;
  while (typeof at === "string" && out.length < 10) { out.push(at); at = mem[`${at}.next`] ?? null; }
  return out;
}
export const ENQUEUE = ["enqueue(x) {", "  if (back == null) {", "    back = new Node(x);", "    front = back;", "  } else {", "    back.next = new Node(x);", "    back = back.next;", "  }", "}"];
export function enqueue(name: string, x: number): Prog {
  const node = `n${x}`;
  return {
    name,
    ops: [
      { line: 1, r: ["back"], do: (c) => (c.mem.back == null ? undefined : { next: 3 }) },
      { line: 2, w: ["back"], do: (c) => { c.mem.back = node; c.mem[`${node}.next`] = null; } },
      { line: 3, r: ["back"], w: ["front"], do: (c) => { c.mem.front = c.mem.back; return "end"; } },
      { line: 5, r: ["back"], w: ["next"], do: (c) => { c.mem[`${node}.next`] = null; c.mem[`${c.mem.back}.next`] = node; } },
      { line: 6, r: ["back", "next"], w: ["back"], do: (c) => { c.mem.back = c.mem[`${c.mem.back}.next`]; } },
    ],
  };
}

const bal = (c: Ctx) => Number(c.mem.balance);
const amt = (c: Ctx) => Number(c.me.amount);
/** the lecture's withdraw, with a local b (lines: 0 header, 1 read, 2 test, 3 throw, 4 write, 5 return) */
export const WITHDRAW = ["int withdraw(int amount) {", "  int b = getBalance();", "  if (amount > b)", "    throw new WithdrawTooLarge…();", "  setBalance(b - amount);", "  return amount;", "}"];
export function withdraw(name: string, amount: number): Prog {
  return {
    name, me: { amount },
    ops: [
      { line: 1, r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 2, do: (c) => (amt(c) > Number(c.me.b) ? undefined : { next: 3 }) },
      { line: 3, do: () => "throw" },
      { line: 4, w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.b) - amt(c); } },
      { line: 5, do: () => "end" },
    ],
  };
}
/** the same without b: getBalance() is called twice (lines: 1 test, 2 throw, 3 read then write, 4 return) */
export const WITHDRAW_NO_B = ["int withdraw(int amount) {", "  if (amount > getBalance())", "    throw new WithdrawTooLarge…();", "  setBalance(getBalance() - amount);", "  return amount;", "}"];
export function withdrawNoB(name: string, amount: number): Prog {
  return {
    name, me: { amount },
    ops: [
      { line: 1, r: ["balance"], do: (c) => { c.me.seen = bal(c); return amt(c) > bal(c) ? undefined : { next: 2 }; } },
      { line: 2, do: () => "throw" },
      { line: 3, r: ["balance"], do: (c) => { c.me.got = bal(c); } },
      { line: 3, w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.got) - amt(c); } },
      { line: 4, do: () => "end" },
    ],
  };
}
/** the busy flag (lines: 1 while, 2 busy = true, 3 read, 4 test, 5 throw, 6 write, 7 busy = false, 8 return) */
export const BUSY = ["int withdraw(int amount) {", "  while (busy) { /* wait */ }", "  busy = true;", "  int b = getBalance();", "  if (amount > b)", "    throw new WithdrawTooLarge…();", "  setBalance(b - amount);", "  busy = false;", "  return amount;", "}"];
export function busyWithdraw(name: string, amount: number): Prog {
  return {
    name, me: { amount },
    ops: [
      { line: 1, r: ["busy"], wait: (c) => c.mem.busy === true },
      { line: 2, w: ["busy"], do: (c) => { c.mem.busy = true; } },
      { line: 3, r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 4, do: (c) => (amt(c) > Number(c.me.b) ? undefined : { next: 5 }) },
      { line: 5, do: () => "throw" },
      { line: 6, w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.b) - amt(c); } },
      { line: 7, w: ["busy"], do: (c) => { c.mem.busy = false; } },
      { line: 8, do: () => "end" },
    ],
  };
}
/** a lock, released at the end but not on a throw (lines: 1 acquire, 2 read, 3 test, 4 throw, 5 write, 6 release, 7 return) */
export const LOCKED = ["int withdraw(int amount) {", "  lk.acquire();", "  int b = getBalance();", "  if (amount > b)", "    throw new WithdrawTooLarge…();", "  setBalance(b - amount);", "  lk.release();", "  return amount;", "}"];
export function lockedWithdraw(name: string, amount: number): Prog {
  return {
    name, me: { amount },
    ops: [
      { line: 1, lock: "lk" },
      { line: 2, r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 3, do: (c) => (amt(c) > Number(c.me.b) ? undefined : { next: 4 }) },
      { line: 4, do: () => "throw" },
      { line: 5, w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.b) - amt(c); } },
      { line: 6, unlock: "lk" },
      { line: 7, do: () => "end" },
    ],
  };
}
/** try / finally (lines: 1 try, 2 acquire, 3 read, 4 test, 5 throw, 6 write, 7 return, 8 finally release) */
export const FINALLY = ["int withdraw(int amount) {", "  try {", "    lk.acquire();", "    int b = getBalance();", "    if (amount > b)", "      throw new WithdrawTooLarge…();", "    setBalance(b - amount);", "    return amount;", "  } finally { lk.release(); }", "}"];
export function finallyWithdraw(name: string, amount: number): Prog {
  return {
    name, me: { amount }, fin: 5,
    ops: [
      { line: 2, lock: "lk" },
      { line: 3, r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 4, do: (c) => (amt(c) > Number(c.me.b) ? undefined : { next: 4 }) },
      { line: 5, do: () => "throw" },
      { line: 6, w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.b) - amt(c); return "end"; } },
      { line: 8, unlock: "lk" },
    ],
  };
}
/** closeAccount, which takes no lock (lines: 1 read, 2 write 0, 3 return) */
export const CLOSE = ["int closeAccount() {", "  int b = getBalance();", "  setBalance(0);", "  return b;", "}"];
export function closeAccount(name: string): Prog {
  return {
    name,
    ops: [
      { line: 1, r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 2, w: ["balance"], do: (c) => { c.mem.balance = 0; } },
      { line: 3, do: (c) => { c.out.push(String(c.me.b)); return "end"; } },
    ],
  };
}
/** withdraw, getBalance and setBalance all lock lk: withdraw's steps, with the calls' own steps inside.
    Lines index REENTRANT: 0-4 withdraw, 6-8 getBalance, 10-12 setBalance */
export const REENTRANT = [
  "void withdraw(int amount) {", "  lk.acquire();", "  int b = getBalance();", "  setBalance(b - amount);", "  lk.release(); }",
  "",
  "int getBalance() {", "  lk.acquire(); int b = balance;", "  lk.release(); return b; }",
  "",
  "void setBalance(int x) {", "  lk.acquire(); balance = x;", "  lk.release(); }",
];
export function reentrantWithdraw(name: string, amount: number): Prog {
  return {
    name, me: { amount },
    ops: [
      { line: 1, lock: "lk" },
      { line: 2 },
      { line: 7, lock: "lk", r: ["balance"], do: (c) => { c.me.b = bal(c); } },
      { line: 8, unlock: "lk" },
      { line: 3 },
      { line: 11, lock: "lk", w: ["balance"], do: (c) => { c.mem.balance = Number(c.me.b) - amt(c); } },
      { line: 12, unlock: "lk" },
      { line: 4, unlock: "lk" },
    ],
  };
}

/* ---------------------------------------------------------------- small counters, for practice */
/** x = count; count = x + 1, k times (lines: 0 read, 1 write) */
export function increments(name: string, k: number, field = "count"): Prog {
  const ops: Op[] = [];
  for (let i = 0; i < k; i++) {
    ops.push({ line: 0, r: [field], do: (c) => { c.me.x = Number(c.mem[field]); } });
    ops.push({ line: 1, w: [field], do: (c) => { c.mem[field] = Number(c.me.x) + 1; } });
  }
  return { name, ops };
}

/** the outcomes of every schedule, as a sorted list of distinct strings */
export const distinct = (xs: (string | number)[]) => [...new Set(xs.map(String))].sort((a, b) => (Number(a) - Number(b)) || (a < b ? -1 : a > b ? 1 : 0));
/** "1 1 2 2" (1-based thread numbers) → [0, 0, 1, 1] */
export const order = (s: string) => s.trim().split(/\s+/).map((x) => Number(x) - 1);

export const Cse332W9Sim = {
  run, explore, races, step, canRun, listFrom, distinct, order,
  enqueue, withdraw, withdrawNoB, busyWithdraw, lockedWithdraw, finallyWithdraw, closeAccount, reentrantWithdraw, increments,
  ENQUEUE, WITHDRAW, WITHDRAW_NO_B, BUSY, LOCKED, FINALLY, CLOSE, REENTRANT,
};
type SimApi = typeof Cse332W9Sim;
declare global { var Cse332W9Sim: SimApi }
globalThis.Cse332W9Sim = Cse332W9Sim;
