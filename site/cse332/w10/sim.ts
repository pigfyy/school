/* CSE 332 week 10 · the programs behind Lectures 22–23 and Section 9, as steps for week 9's scheduler (../w09/sim.ts,
   which the page loads first), and the small graphs and brute-force searches behind Lecture 24. Pure (no DOM), so
   checks/cse332/w10/verify.ts runs every schedule and every subset.
     Lecture 22   increments (plain and with synchronized read/write), the stack's peek, push, pop and isEmpty
     Lecture 23   transferTo (as written, and the three fixes), inserts into a hashtable with one or many locks
     Section 9    UserProfile's id and makeFriends, BubbleTea, PhoneMonitor, TimeMachine, the task graph
     Lecture 24   degrees, Euler paths, Hamiltonian paths, independent sets and vertex covers, all by brute force */
import type { Op, Prog } from "../w09/sim.ts";

/* ---------------------------------------------------------------- Lecture 22 */
/** count++ as a read and a write; synced: each is a synchronized method (one lock, "m") */
export function inc(name: string, synced: boolean): Prog {
  const g = synced ? { lock: "m", unlock: "m" } : {};
  return {
    name,
    ops: [
      { line: 0, ...g, r: ["count"], do: (c) => { c.me.x = Number(c.mem.count); } },
      { line: 1, ...g, w: ["count"], do: (c) => { c.mem.count = Number(c.me.x) + 1; } },
    ],
  };
}
/** a thread that only reads count */
export const reader = (name: string): Prog => ({ name, ops: [{ line: 0, r: ["count"], do: (c) => { c.me.x = Number(c.mem.count); } }] });

/* the stack: items bottom → top, joined by spaces; each synchronized method is one step on lock "this" */
const items = (v: unknown) => String(v ?? "").split(" ").filter(Boolean);
const S_ = { lock: "this", unlock: "this", r: ["stack"], w: ["stack"] };
export const sPush = (line: number, v: string): Op => ({ line, ...S_, do: (c) => { c.mem.stack = [...items(c.mem.stack), v].join(" "); } });
export const sPop = (line: number, into: string): Op => ({ line, ...S_, do: (c) => { const s = items(c.mem.stack); if (!s.length) return "throw"; c.me[into] = s.pop()!; c.mem.stack = s.join(" "); c.out.push(String(c.me[into])); } });
export const sEmpty = (line: number): Op => ({ line, ...S_, w: [], do: (c) => { c.me.empty = items(c.mem.stack).length === 0; c.out.push(String(c.me.empty)); } });
export const PEEK = ["E peek() {", "  E ans = pop();", "  push(ans);", "  return ans;", "}"];
export const PEEK_SYNC = ["synchronized E peek() {", "  E ans = pop();", "  push(ans);", "  return ans;", "}"];
/** peek as pop then push; synced: the whole peek holds "this" (re-entrant, so its pop and push still run) */
export function peek(name: string, synced: boolean): Prog {
  if (!synced) return { name, ops: [sPop(1, "ans"), { line: 2, ...S_, do: (c) => { c.mem.stack = [...items(c.mem.stack), String(c.me.ans)].join(" "); } }, { line: 3, do: () => "end" }] };
  return {
    name, fin: 3,
    ops: [
      { line: 0, lock: "this" },
      sPop(1, "ans"),
      { line: 2, ...S_, do: (c) => { c.mem.stack = [...items(c.mem.stack), String(c.me.ans)].join(" "); return "end"; } },
      { line: 3, unlock: "this" },
    ],
  };
}
/** the other thread: push(x), then isEmpty() */
export const PUSH_EMPTY = ["push(x);", "boolean b = isEmpty();"];
export const pushEmpty = (name: string): Prog => ({ name, ops: [sPush(0, "x"), sEmpty(1)] });
/** push(x), push(y), print(pop()), print(pop()) */
export const PUSH_POP = ["push(x);", "push(y);", "print(pop());", "print(pop());"];
export const pushPop = (name: string): Prog => ({ name, ops: [sPush(0, "x"), sPush(1, "y"), sPop(2, "p1"), sPop(3, "p2")] });

/* the array stack with end, for peek without a lock: push is synchronized but takes two steps, ++end then the store */
export const ARR_PUSH = ["synchronized void push(E val) {", "  array[++end] = val;", "}"];
export const ARR_PEEK = ["E peek() {", "  return array[end];", "}"];
export function arrPush(name: string, v: string): Prog {
  return {
    name,
    ops: [
      { line: 1, lock: "this", r: ["end"], w: ["end"], do: (c) => { c.mem.end = Number(c.mem.end) + 1; } },
      { line: 1, unlock: "this", r: ["end"], w: ["array"], do: (c) => { c.mem[`a${c.mem.end}`] = v; } },
    ],
  };
}
export const ARR_PEEK_SYNC = ["synchronized E peek() {", "  return array[end];", "}"];
/** peek reads array[end]; synced: it takes the stack's lock first */
export function arrPeek(name: string, synced = false): Prog {
  const read: Op = { line: 1, r: ["end", "array"], do: (c) => { const v = c.mem[`a${c.mem.end}`]; c.me.got = v ?? "null"; c.out.push(String(c.me.got)); } };
  return { name, ops: synced ? [{ ...read, lock: "this", unlock: "this" }] : [read] };
}

/* ---------------------------------------------------------------- Lecture 23 */
/** x.transferTo(amt, y) as the lecture writes it: synchronized on this, and deposit is synchronized on a */
export const TRANSFER = ["synchronized void transferTo(", "      int amt, BankAccount a) {", "  this.withdraw(amt);", "  a.deposit(amt);", "}"];
const take = (acct: string, amt: number) => (c: { mem: Record<string, unknown> }) => { c.mem[acct] = Number(c.mem[acct]) + amt; };
export function transfer(name: string, me: string, to: string, amt: number): Prog {
  return {
    name,
    ops: [
      { line: 0, lock: me },
      { line: 2, lock: me, unlock: me, do: take(me, -amt) },
      { line: 3, lock: to },
      { line: 3, unlock: to, do: take(to, amt) },
      { line: 4, unlock: me },
    ],
  };
}
/** option 1: one lock for the whole bank around both steps */
export const TRANSFER_BANK = ["void transferTo(int amt,", "        BankAccount a) {", "  synchronized (BANK) {", "    this.withdraw(amt);", "    a.deposit(amt);", "  }", "}"];
export function transferBank(name: string, me: string, to: string, amt: number): Prog {
  return {
    name,
    ops: [
      { line: 2, lock: "BANK" },
      { line: 3, lock: me, unlock: me, do: take(me, -amt) },
      { line: 4, lock: to, unlock: to, do: take(to, amt) },
      { line: 5, unlock: "BANK" },
    ],
  };
}
/** option 2: withdraw and deposit each lock on their own; never two locks at once */
export const TRANSFER_FINE = ["void transferTo(int amt,", "        BankAccount a) {", "  this.withdraw(amt);  // locks this", "  a.deposit(amt);      // locks a", "}"];
export function transferFine(name: string, me: string, to: string, amt: number): Prog {
  return {
    name,
    ops: [
      { line: 2, lock: me, unlock: me, do: take(me, -amt) },
      { line: 3, lock: to, unlock: to, do: take(to, amt) },
    ],
  };
}
/** option 3: take both locks, lower account number first; … is this.withdraw(amt); a.deposit(amt); */
export const TRANSFER_ORDER = ["void transferTo(int amt,", "        BankAccount a) {", "  if (this.acctNum < a.acctNum)", "    synchronized (this) {", "      synchronized (a) { … }}", "  else", "    synchronized (a) {", "      synchronized (this) { … }}", "}"];
export function transferOrder(name: string, me: string, to: string, amt: number, num: Record<string, number>): Prog {
  const first = num[me] < num[to] ? me : to, second = first === me ? to : me, l = num[me] < num[to] ? [3, 4] : [6, 7];
  return {
    name,
    ops: [
      { line: 2 },
      { line: l[0], lock: first },
      { line: l[1], lock: second },
      { line: l[1], do: (c) => { take(me, -amt)(c); take(to, amt)(c); } },
      { line: l[1], unlock: second },
      { line: l[0], unlock: first, do: () => "end" },
    ],
  };
}
/** a thread that takes locks in the given order, then lets go (for deadlock practice) */
export function lockChain(name: string, locks: string[]): Prog {
  return { name, ops: [...locks.map((l, i) => ({ line: i, lock: l })), ...[...locks].reverse().map((l) => ({ line: locks.length, unlock: l }))] };
}
/** insert into a separate-chaining table of 4 buckets (lines index COARSE, FINE or FINE_COUNT): lock the table or the
    key's bucket, add, then (count) numElements++ with no lock ("race") or under its own lock "size" ("lock") */
export const COARSE = ["void insert(int k) {", "  synchronized (table) {", "    buckets[k % 4].add(k);", "  }", "}"];
export const FINE = ["void insert(int k) {", "  synchronized (buckets[k % 4]) {", "    buckets[k % 4].add(k);", "  }", "}"];
export const FINE_COUNT = ["void insert(int k) {", "  synchronized (buckets[k % 4]) {", "    buckets[k % 4].add(k);", "    numElements++;", "  }", "}"];
export function insert(name: string, key: number, fine: boolean, count: false | "race" | "lock" = false): Prog {
  const b = key % 4, lk = fine ? `b${b}` : "table";
  const ops: Op[] = [
    { line: 1, lock: lk },
    { line: 2, r: [`b${b}`], w: [`b${b}`], do: (c) => { c.mem[`b${b}`] = [...items(c.mem[`b${b}`]), String(key)].join(" "); } },
  ];
  if (count === "race") ops.push({ line: 3, r: ["size"], w: ["size"], do: (c) => { c.mem.size = Number(c.mem.size) + 1; } });
  if (count === "lock") ops.push({ line: 3, lock: "size", unlock: "size", r: ["size"], w: ["size"], do: (c) => { c.mem.size = Number(c.mem.size) + 1; } });
  ops.push({ line: count ? 4 : 3, unlock: lk });
  return { name, ops };
}

/* ---------------------------------------------------------------- Section 9 */
/** UserProfile(): id = id_counter++ (a read, then a write); locked: in one synchronized block */
export function newProfile(name: string, locked: boolean): Prog {
  if (locked) return { name, ops: [{ line: 1, lock: "idLock", unlock: "idLock", r: ["id_counter"], w: ["id_counter"], do: (c) => { c.me.id = Number(c.mem.id_counter); c.mem.id_counter = Number(c.me.id) + 1; } }] };
  return {
    name,
    ops: [
      { line: 1, r: ["id_counter"], do: (c) => { c.me.id = Number(c.mem.id_counter); } },
      { line: 1, w: ["id_counter"], do: (c) => { c.mem.id_counter = Number(c.me.id) + 1; } },
    ],
  };
}
/** a.makeFriends(b): lock a, then b (as written: synchronized method, then synchronized (newFriend)); ordered: the lower
    id first. lines: where each step is in the listing shown [first lock, second lock, body, end] */
export const FRIENDS = ["synchronized void makeFriends(", "      UserProfile newFriend) {", "  synchronized (newFriend) {", "    /* add each to the other */", "  }", "}"];
export const FRIENDS_ORDER = ["void makeFriends(UserProfile f) {", "  UserProfile first =", "      f.id < id ? f : this;", "  UserProfile second = (the other);", "  synchronized (first) {", "    synchronized (second) {", "      /* add each to the other */", "  }}", "}"];
export function makeFriends(name: string, me: string, other: string, ids: Record<string, number> | null): Prog {
  const [first, second] = ids && ids[other] < ids[me] ? [other, me] : [me, other], L = ids ? [4, 5, 6, 7] : [0, 2, 3, 4];
  return {
    name,
    ops: [
      { line: L[0], lock: first },
      { line: L[1], lock: second },
      { line: L[2], do: (c) => { c.mem[`${me}.n`] = Number(c.mem[`${me}.n`] ?? 0) + 1; c.mem[`${other}.n`] = Number(c.mem[`${other}.n`] ?? 0) + 1; } },
      { line: L[3], unlock: second },
      { line: L[3], unlock: first },
    ],
  };
}
/** BubbleTea.addLiquid("Tea"): hasCapacity() (size < 8), then push; the stack is thread-safe (its own lock). sync:
    hasCapacity is synchronized on the BubbleTea */
export const ADD_LIQUID = ["void addLiquid(String liquid) {", "  if (hasCapacity()) {", "    if (liquid.equals(\"Milk\")) {", "      while (hasCapacity())", "        drink.push(\"Milk\");", "    } else {", "      drink.push(liquid);", "    }", "  }", "}"];
export function addTea(name: string, sync: boolean): Prog {
  const g = sync ? { lock: "tea", unlock: "tea" } : {};
  return {
    name,
    ops: [
      { line: 1, ...g, r: ["drink"], guard: "drink", do: (c) => (Number(c.mem.drink) < 8 ? undefined : "end") },
      { line: 6, r: ["drink"], w: ["drink"], guard: "drink", do: (c) => { c.mem.drink = Number(c.mem.drink) + 1; } },
    ],
  };
}
/** PhoneMonitor: accessPhone(minutes), with checkLimits inside it; checkLimits alone (once it's public) */
export const PHONE = [
  "void accessPhone(int minutes) {",
  "  if (phoneOn) {",
  "    synchronized (accessesLock) {",
  "      synchronized (minutesLock) {",
  "        numAccesses++;",
  "        numMinutes += minutes;",
  "        checkLimits(); }}}}",
  "void checkLimits() {",
  "  synchronized (minutesLock) {",
  "    synchronized (accessesLock) {",
  "      if (numAccesses >= maxAccesses",
  "          || numMinutes >= maxMinutes)",
  "        phoneOn = false; }}}",
];
const limits = (line0: number): Op[] => [
  { line: 8, lock: "minutesLock" },
  { line: 9, lock: "accessesLock" },
  { line: 10, r: ["numAccesses", "numMinutes"], w: ["phoneOn"], do: (c) => { if (Number(c.mem.numAccesses) >= 10 || Number(c.mem.numMinutes) >= 200) c.mem.phoneOn = false; } },
  { line: line0, unlock: "accessesLock" },
  { line: line0, unlock: "minutesLock" },
];
export function accessPhone(name: string, minutes: number): Prog {
  return {
    name, me: { minutes },
    ops: [
      { line: 1, r: ["phoneOn"], do: (c) => (c.mem.phoneOn ? undefined : "end") },
      { line: 2, lock: "accessesLock" },
      { line: 3, lock: "minutesLock" },
      { line: 4, r: ["numAccesses"], w: ["numAccesses"], do: (c) => { c.mem.numAccesses = Number(c.mem.numAccesses) + 1; } },
      { line: 5, r: ["numMinutes"], w: ["numMinutes"], do: (c) => { c.mem.numMinutes = Number(c.mem.numMinutes) + Number(c.me.minutes); } },
      { line: 6 },
      ...limits(12),
      { line: 6, unlock: "minutesLock" },
      { line: 6, unlock: "accessesLock" },
    ],
  };
}
export const checkLimits = (name: string): Prog => ({ name, ops: limits(12) });
/** TimeMachine's methods, each as steps (lines index TIME) */
export const TIME = [
  "boolean hasEnergy() {", "  return energy >= 100; }",
  "void adjustEnergy(int charge) {", "  if (energy + charge < 0) return;", "  energy = energy + charge; }",
  "void setFuture(int newFuture) {", "  future = newFuture; }",
  "boolean backToTheFuture() {", "  if (!hasEnergy() && now != future)", "    return false;", "  now = future;", "  energy = energy - 100;", "  print(future + \" \" + energy);", "  return true; }",
];
type Locks = { energy?: string; future?: string };
const g1 = (l: string | undefined) => (l ? { lock: l, unlock: l } : {});
export function hasEnergy(name: string, L: Locks = {}): Prog {
  return { name, ops: [{ line: 1, ...g1(L.energy), r: ["energy"], do: (c) => { c.me.has = Number(c.mem.energy) >= 100; } }] };
}
export function adjustEnergy(name: string, charge: number, L: Locks = {}): Prog {
  const ops: Op[] = [
    { line: 3, r: ["energy"], do: (c) => { c.me.e0 = Number(c.mem.energy); return Number(c.mem.energy) + charge < 0 ? "end" : undefined; } },
    { line: 4, r: ["energy"], do: (c) => { c.me.e = Number(c.mem.energy); } },
    { line: 4, w: ["energy"], do: (c) => { c.mem.energy = Number(c.me.e) + charge; } },
  ];
  if (!L.energy) return { name, me: { charge }, ops };
  return { name, me: { charge }, fin: 4, ops: [{ line: 3, lock: L.energy }, ...ops.slice(0, 2), { ...ops[2], do: (c) => { c.mem.energy = Number(c.me.e) + charge; return "end"; } }, { line: 4, unlock: L.energy }] };
}
export function setFuture(name: string, year: number, L: Locks = {}): Prog {
  return { name, ops: [{ line: 6, ...g1(L.future), w: ["future"], do: (c) => { c.mem.future = year; } }] };
}
export function backToTheFuture(name: string, L: Locks = {}): Prog {
  const body: Op[] = [
    { line: 8, r: ["energy", "now", "future"], do: (c) => (Number(c.mem.energy) < 100 && c.mem.now !== c.mem.future ? "end" : undefined) },
    { line: 10, r: ["future"], w: ["now"], do: (c) => { c.mem.now = c.mem.future; } },
    { line: 11, r: ["energy"], w: ["energy"], do: (c) => { c.mem.energy = Number(c.mem.energy) - 100; } },
    { line: 12, r: ["future", "energy"], do: (c) => { c.out.push(`${c.mem.future} ${c.mem.energy}`); return "end"; } },
  ];
  if (!L.energy) return { name, ops: body };
  return { name, fin: 6, ops: [{ line: 7, lock: L.energy }, { line: 7, lock: L.future! }, ...body, { line: 13, unlock: L.energy }, { line: 13, unlock: L.future! }] };
}

/** Section 9's task graph (problem 5d) */
export const DAG = {
  nodes: [
    { id: "T1", w: 1, x: 1, y: 0 }, { id: "T2", w: 2, x: 0, y: 1 }, { id: "T3", w: 2, x: 1, y: 1 }, { id: "T4", w: 2, x: 2, y: 1 },
    { id: "T5", w: 4, x: 0.5, y: 2 }, { id: "T6", w: 1, x: 1.5, y: 2 }, { id: "T7", w: 1, x: 2.5, y: 2 },
  ],
  edges: [["T1", "T2"], ["T1", "T3"], ["T1", "T4"], ["T2", "T5"], ["T3", "T5"], ["T3", "T6"], ["T4", "T7"]] as [string, string][],
};
/** work = all the work; span = the heaviest chain, and that chain */
export function workSpan(d = DAG) {
  const w = (id: string) => d.nodes.find((n) => n.id === id)!.w;
  const best = new Map<string, { len: number; path: string[] }>();
  const from = (id: string): { len: number; path: string[] } => {
    if (best.has(id)) return best.get(id)!;
    const kids = d.edges.filter(([a]) => a === id).map(([, b]) => from(b));
    const top = kids.reduce((m, k) => (k.len > m.len ? k : m), { len: 0, path: [] as string[] });
    const r = { len: w(id) + top.len, path: [id, ...top.path] };
    best.set(id, r);
    return r;
  };
  const roots = d.nodes.filter((n) => !d.edges.some(([, b]) => b === n.id)).map((n) => from(n.id));
  const span = roots.reduce((m, r) => (r.len > m.len ? r : m));
  return { work: d.nodes.reduce((a, n) => a + n.w, 0), span: span.len, path: span.path };
}
/** Amdahl's law: the best speedup with P processors when a fraction S (in hundredths) is sequential, as a fraction */
export function amdahl(S100: number, P: number): [number, number] {
  const num = 100 * P, den = S100 * P + (100 - S100);
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(num, den);
  return [num / g, den / g];
}

/* ---------------------------------------------------------------- Lecture 24 */
export type Graph = { nodes: string[]; edges: [string, string][]; at: Record<string, [number, number]> };
export const GRAPHS: Record<string, Graph> = {
  // the seven bridges: A is the island in the middle; B and C the two banks; D the other island
  bridges: { nodes: ["A", "B", "C", "D"], edges: [["A", "B"], ["A", "B"], ["A", "C"], ["A", "C"], ["A", "D"], ["B", "D"], ["C", "D"]], at: { A: [0, 1], B: [1, 0], C: [1, 2], D: [2, 1] } },
  // the lecture's second graph, whose Euler path is A, B, D, A, C, D
  kite: { nodes: ["A", "B", "C", "D"], edges: [["A", "B"], ["B", "D"], ["D", "A"], ["A", "C"], ["C", "D"]], at: { A: [0, 1], B: [1, 0], C: [1, 2], D: [2, 1] } },
  // made up: five nodes for Hamiltonian paths
  ham: { nodes: ["A", "B", "C", "D", "E"], edges: [["A", "B"], ["A", "C"], ["B", "C"], ["B", "D"], ["C", "E"], ["D", "E"]], at: { A: [0, 1], B: [1, 0], C: [1, 2], D: [2, 0], E: [2, 2] } },
  // made up: six guests, an edge between two who don't get along
  party: { nodes: ["Ann", "Bo", "Cy", "Di", "Ed", "Flo"], edges: [["Ann", "Bo"], ["Ann", "Cy"], ["Bo", "Di"], ["Cy", "Di"], ["Di", "Ed"], ["Ed", "Flo"], ["Cy", "Flo"]], at: { Ann: [0, 1], Bo: [1, 0], Cy: [1, 2], Di: [2, 1], Ed: [3, 0], Flo: [3, 2] } },
  // practice: a square with one diagonal; a star
  square: { nodes: ["A", "B", "C", "D"], edges: [["A", "B"], ["B", "C"], ["C", "D"], ["D", "A"], ["A", "C"]], at: { A: [0, 0], B: [1, 0], C: [1, 1], D: [0, 1] } },
  star: { nodes: ["A", "B", "C", "D"], edges: [["A", "B"], ["A", "C"], ["A", "D"]], at: { A: [1, 1], B: [0, 0], C: [2, 0], D: [1, 2] } },
};
export const degrees = (g: Graph) => Object.fromEntries(g.nodes.map((n) => [n, g.edges.filter(([a, b]) => a === n || b === n).length]));
export const oddCount = (g: Graph) => Object.values(degrees(g)).filter((d) => d % 2).length;
export function connected(g: Graph) {
  const seen = new Set([g.nodes[0]]), todo = [g.nodes[0]];
  while (todo.length) { const n = todo.pop()!; for (const [a, b] of g.edges) for (const [p, q] of [[a, b], [b, a]]) if (p === n && !seen.has(q)) { seen.add(q); todo.push(q); } }
  return seen.size === g.nodes.length;
}
/** an Euler path by trying every way through the edges (backtracking), or null */
export function eulerPath(g: Graph): string[] | null {
  const used = g.edges.map(() => false);
  const go = (path: string[]): string[] | null => {
    if (path.length === g.edges.length + 1) return path;
    const at = path[path.length - 1];
    for (let i = 0; i < g.edges.length; i++) {
      if (used[i]) continue;
      const [a, b] = g.edges[i], next = a === at ? b : b === at ? a : null;
      if (next === null) continue;
      used[i] = true;
      const r = go([...path, next]);
      used[i] = false;
      if (r) return r;
    }
    return null;
  };
  for (const s of g.nodes) { const r = go([s]); if (r) return r; }
  return null;
}
export const isEdge = (g: Graph, a: string, b: string) => g.edges.some(([p, q]) => (p === a && q === b) || (p === b && q === a));
/** is seq a Hamiltonian path: every node once, each next pair an edge */
export const isHamPath = (g: Graph, seq: string[]) => seq.length === g.nodes.length && new Set(seq).size === seq.length && seq.every((n) => g.nodes.includes(n)) && seq.every((n, i) => i === 0 || isEdge(g, seq[i - 1], n));
export function perms<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
export const subsets = <T>(xs: T[]): T[][] => xs.reduce<T[][]>((all, x) => [...all, ...all.map((s) => [...s, x])], [[]]);
export const isIndependent = (g: Graph, s: string[]) => !g.edges.some(([a, b]) => s.includes(a) && s.includes(b));
export const isCover = (g: Graph, s: string[]) => g.edges.every(([a, b]) => s.includes(a) || s.includes(b));
/** the lecture's table: time to run f(n) steps at a million steps a second */
export const RATES: Record<string, (n: number) => number> = { "n²": (n) => n ** 2, "n³": (n) => n ** 3, "2ⁿ": (n) => 2 ** n, "n!": (n) => { let f = 1; for (let i = 2; i <= n; i++) f *= i; return f; } };

export const Cse332W10Sim = {
  inc, reader, peek, pushEmpty, pushPop, arrPush, arrPeek, transfer, transferBank, transferFine, transferOrder, lockChain, insert,
  newProfile, makeFriends, addTea, accessPhone, checkLimits, hasEnergy, adjustEnergy, setFuture, backToTheFuture, workSpan, amdahl,
  GRAPHS, degrees, oddCount, connected, eulerPath, isEdge, isHamPath, perms, subsets, isIndependent, isCover, RATES, DAG,
  PEEK, PEEK_SYNC, PUSH_EMPTY, PUSH_POP, ARR_PUSH, ARR_PEEK, TRANSFER, TRANSFER_BANK, TRANSFER_FINE, TRANSFER_ORDER, PHONE, TIME, COARSE, FINE, FINE_COUNT, FRIENDS, FRIENDS_ORDER, ARR_PEEK_SYNC, ADD_LIQUID,
};
type SimApi = typeof Cse332W10Sim;
declare global { var Cse332W10Sim: SimApi }
globalThis.Cse332W10Sim = Cse332W10Sim;
