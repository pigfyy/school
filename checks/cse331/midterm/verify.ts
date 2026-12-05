// Checks site/cse331/midterm/index.html against the course's official answers.
//  1. Every answer box's key equals the course's answer table, item by item, and no item is missing.
//  2. The Hoare triples and loop checks are rechecked by brute force over small states.
//  3. The 26au midterm's keys equal the official key (materials/cse331/midterm/actual/midterm-key.txt), and every
//     question that can be computed (2, 3, 4, 5, 7, 8) is rechecked by brute force.
// Run: bun checks/cse331/midterm/verify.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import { EXAM } from "./exam.ts";

let failures = 0;
const fail = (msg: string) => { failures++; console.log(`FAIL ${msg}`); };

/* ------------------------------------------------ 1. keys on the page = the course's keys */
const page = readFileSync(join(ROOT, "site/cse331/midterm/index.html"), "utf8");
const onPage = new Map<string, string[]>();
for (const t of page.matchAll(/<article class="task" data-id="([^"]+)"[\s\S]*?<\/article>/g)) {
  const keys = [...t[0].matchAll(/data-part="(p\d+)" data-type="choice" data-answer="([^"]+)"/g)].map((m) => m[2]);
  onPage.set(t[1], keys);
}
const official = new Map<string, string[]>();
for (const u of UNITS) for (const q of parseUnit(u)) for (const it of q.items) {
  official.set(`cse331-mt-${u.id}-q${q.n}-${it.label.toLowerCase()}`, it.keys.map((k) => k.value));
}
// The exam's official key, read from the key's text: each item's worked answer opens with its letter, its box
// headers, then its answers ("a." / "Check (1) Check (2) Check (3)" / "Y N Y").
const keyText = readFileSync(join(ROOT, "materials/cse331/midterm/actual/midterm-key.txt"), "utf8").split("\n");
const examKey = new Map<string, string>(); // "q4-a" -> "YNY"
let inQ = "";
keyText.forEach((line, i) => {
  const h = /^Question (\d+):/.exec(line);
  if (h) { inQ = h[1]; return; }
  if (/^Extra Credit/.test(line)) { inQ = ""; return; }
  const m = /^\s*([a-f])\.\s*$/.exec(line);
  if (!m || !inQ) return;
  const next = keyText.slice(i + 1).filter((l) => l.trim());
  if (/^[A-Z](\s+[A-Z])*$/.test(next[1].trim())) examKey.set(`q${inQ}-${m[1]}`, next[1].trim().replace(/\s+/g, ""));
});
let examItems = 0;
for (const page of EXAM) for (const part of page.parts) for (const it of part.items) {
  const id = `cse331-mt-${page.id}-${it.label}`;
  if (part.written) { official.set(id, []); continue; } // extra credit: written answers, no boxes
  const off = examKey.get(`q${page.q}-${it.label}`);
  if (off !== it.key) fail(`${id}: exam.ts has ${it.key}, the official key has ${off}`);
  examKey.delete(`q${page.q}-${it.label}`);
  official.set(id, [...it.key]);
  examItems++;
}
for (const k of examKey.keys()) fail(`exam ${k}: in the official key but not in exam.ts`);
for (const [id, keys] of official) {
  const mine = onPage.get(id);
  if (!mine) fail(`${id}: missing from the page`);
  else if (mine.join() !== keys.join()) fail(`${id}: page has ${mine.join("")}, the course has ${keys.join("")}`);
}
for (const id of onPage.keys()) if (!official.has(id)) fail(`${id}: on the page but not in the course's units`);
const key = (id: string) => official.get(id)!;

/* ------------------------------------------------ 2a. Hoare triples: valid iff no small state breaks them */
type State = { x: number; y: number; z: number; lo: number; hi: number; done: boolean; visited: boolean };
const R = [-3, -2, -1, 0, 1, 2, 3];
function* states(): Generator<State> {
  for (const x of R) for (const y of R) for (const z of R) for (const lo of R) for (const hi of R)
    for (const done of [false, true]) for (const visited of [false, true]) yield { x, y, z, lo, hi, done, visited };
}
const LOOP_CAP = 1000;
/** {{ pre }} run {{ post }}; run says "loops" when it would not end. */
const TRIPLES: Record<string, [pre: (s: State) => boolean, run: (s: State) => void | "loops", post: (s: State) => boolean]> = {
  "q1-a": [(s) => s.x === 2 || s.x === -2, (s) => { s.y = s.x * s.x; }, (s) => s.y === 4],
  "q1-b": [(s) => 0 <= s.x, (s) => { s.x = s.x - 1; }, (s) => 0 <= s.x],
  "q1-c": [(s) => s.x === s.y, (s) => { s.x = s.x + 1; }, (s) => s.x === s.y + 2],
  "q1-d": [(s) => s.x < s.y, (s) => { s.x = s.x + 1; }, (s) => s.x <= s.y],
  "q1-e": [() => true, (s) => { if (s.x < 0) s.x = -s.x; }, (s) => 0 < s.x],
  "q1-f": [(s) => s.y === 2 * s.x, (s) => { s.y = s.y + 2; s.x = s.x + 1; }, (s) => s.y === 2 * s.x],
  "q1-g": [(s) => 0 < s.x && 0 < s.y, (s) => { s.x = s.x - s.y; }, (s) => 0 < s.x],
  "q1-h": [(s) => s.x < s.y && s.y < s.x, (s) => { s.x = s.y; }, (s) => s.x === s.y + 1],
  "q2-a": [(s) => 0 < s.y, (s) => { s.x = s.x + s.y; s.y = s.x - s.y; }, (s) => s.y < s.x],
  "q2-b": [() => true, (s) => { if (s.x === 0) { s.y = 0; s.z = 1; } else { s.y = 1; s.z = 0; } }, (s) => s.y === 0 && s.z === 0],
  "q2-c": [(s) => s.done === true || s.done === false, (s) => { let k = 0; while (!s.done) { s.done = true; s.visited = true; if (++k > LOOP_CAP) return "loops"; } }, (s) => s.done && s.visited],
  "q2-d": [(s) => 0 <= s.x, (s) => { s.x = s.x + 1; }, (s) => 1 < s.x],
  "q2-e": [(s) => s.lo <= s.hi, (s) => { if (s.x < s.lo) s.x = s.lo; if (s.hi < s.x) s.x = s.hi; }, (s) => s.lo <= s.x && s.x <= s.hi],
  "q2-f": [(s) => s.x === s.y && s.y === s.z && s.x !== s.z, (s) => { s.x = s.y; }, (s) => s.x !== s.y],
  "q2-g": [(s) => s.x === 0 || s.y === 0, (s) => { if (s.x !== 0) { if (s.y === 0) { s.x = 1; s.y = 1; } } }, (s) => s.x === 0 || s.y === 0],
  "q2-h": [(s) => 0 <= s.x, (s) => { let k = 0; while (0 < s.x) { s.x = s.x; if (++k > LOOP_CAP) return "loops"; } }, (s) => s.x === 0],
};
let triplesChecked = 0;
for (const [name, [pre, run, post]] of Object.entries(TRIPLES)) {
  let valid = true;
  for (const s0 of states()) {
    if (!pre(s0)) continue;
    const s = { ...s0 };
    if (run(s) === "loops") continue; // a valid triple asks nothing of runs that never end
    if (!post(s)) { valid = false; break; }
  }
  const id = `cse331-mt-hoare-${name}`;
  const course = key(id)[0];
  if ((valid ? "T" : "F") !== course) fail(`${id}: brute force says ${valid ? "T" : "F"}, the course says ${course}`);
  triplesChecked++;
}

/* ------------------------------------------------ 2b. loop checks: each check over every small state */
/** A loop question: the states to try, the precondition, the loop test and body, and the postcondition. */
type LoopSetup<V> = { statesAll: V[]; P: (v: V) => boolean; cond: (v: V) => boolean; body: (v: V) => V; Q: (v: V) => boolean };
type Candidates<V> = Record<string, (v: V) => boolean>;
function checks<V>({ statesAll, P, I, cond, body, Q }: LoopSetup<V> & { I: (v: V) => boolean }) {
  let c1 = true, c2 = true, c3 = true;
  for (const s of statesAll) {
    if (P(s) && !I(s)) c1 = false;
    if (I(s) && cond(s)) { const t = body(s); if (!I(t)) c2 = false; }
    if (I(s) && !cond(s) && !Q(s)) c3 = false;
  }
  return [c1, c2, c3].map((b) => (b ? "Y" : "N"));
}

type V1 = { n: number; i: number; s: number };
const q1States: V1[] = [];
for (let n = -1; n <= 4; n++) for (let i = -2; i <= 5; i++) for (let s = -4; s <= 12; s++) q1States.push({ n, i, s });
const Q1: LoopSetup<V1> = {
  statesAll: q1States,
  P: (v) => 0 <= v.n && v.i === 0 && v.s === 0,
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, i: v.i + 1, s: v.s + 2 }),
  Q: (v) => v.s === 2 * v.n,
};
const Q1_CANDIDATES: Candidates<V1> = {
  a: (v) => v.s === 2 * v.i,
  b: (v) => 0 <= v.i && v.i <= v.n && v.s === 2 * v.i,
  c: (v) => v.i <= v.n && v.s === 2 * v.i,
  d: (v) => 0 <= v.i && v.i <= v.n,
  e: (v) => v.s === 2 * v.i + 2,
  f: (v) => v.i < v.n && v.s === 2 * v.i,
};

const arrays: number[][] = [[]];
for (let len = 1; len <= 3; len++) {
  const grow = (pre: number[]): number[][] => (pre.length === len ? [pre] : [-1, 0, 1].flatMap((x) => grow([...pre, x])));
  arrays.push(...grow([]));
}
type V2 = { a: number[]; n: number; i: number };
const q2States: V2[] = [];
for (const a of arrays) for (let i = -1; i <= 4; i++) q2States.push({ a, n: a.length, i });
const noNeg = (a: number[], i: number) => a.slice(0, i).every((x: number) => x >= 0);
const allPos = (a: number[], i: number) => a.slice(0, i).every((x: number) => x > 0);
const inRange = (v: V2) => 0 <= v.i && v.i <= v.n;
const Q2: LoopSetup<V2> = {
  statesAll: q2States,
  P: (v) => v.i === 0,
  cond: (v) => v.i < v.n && 0 <= v.a[v.i],
  body: (v) => ({ ...v, i: v.i + 1 }),
  Q: (v) => inRange(v) && noNeg(v.a, v.i) && (v.i === v.n || v.a[v.i] < 0),
};
const Q2_CANDIDATES: Candidates<V2> = {
  a: (v) => inRange(v) && noNeg(v.a, v.i),
  b: (v) => inRange(v),
  c: (v) => inRange(v) && allPos(v.a, v.i),
  d: (v) => inRange(v) && (v.i === 0 || 0 <= v.a[0]),
  e: (v) => 0 <= v.i && v.i < v.n && noNeg(v.a, v.i),
  f: (v) => v.i === 0,
};
let loopChecks = 0;
// each row pairs a setup with candidates over the same state type
for (const [q, setup, cands] of [[1, Q1, Q1_CANDIDATES], [2, Q2, Q2_CANDIDATES]] as [number, LoopSetup<unknown>, Candidates<unknown>][]) {
  for (const [c, I] of Object.entries(cands)) {
    const got = checks({ ...setup, I }).join("");
    const id = `cse331-mt-loops-q${q}-${c}`;
    const course = key(id).join("");
    if (got !== course) fail(`${id}: brute force says ${got}, the course says ${course}`);
    loopChecks++;
  }
}

/* ------------------------------------------------ 3. the 26au midterm by brute force */
let examChecks = 0;
function agree(page: string, label: string, got: string) {
  const id = `cse331-mt-${page}-${label}`, want = key(id).join("");
  if (got !== want) fail(`${id}: brute force says ${got}, the key says ${want}`);
  examChecks++;
}

// Q2: each spec as its precondition and its one allowed result, over every short list of 0..2 and every x and y.
type Call = { list: number[]; x: number; y: number };
type ReplaceSpec = { pre: (c: Call) => boolean; post: (c: Call) => number[] };
const count = (c: Call) => c.list.filter((v) => v === c.x).length;
const replaceFirst = (c: Call) => { const i = c.list.indexOf(c.x); return c.list.map((v, j) => (j === i ? c.y : v)); };
const replaceAll = (c: Call) => c.list.map((v) => (v === c.x ? c.y : v));
const SPECS: Record<string, ReplaceSpec> = {
  A: { pre: (c) => count(c) <= 1, post: replaceAll }, // at most one occurrence: replacing it is replacing all
  B: { pre: () => true, post: replaceFirst },
  C: { pre: (c) => count(c) >= 1, post: replaceFirst },
  D: { pre: () => true, post: replaceAll },
};
const calls: Call[] = []; // every list of up to 3 values from 0..2
for (const list of arrays) for (const x of [0, 1, 2]) for (const y of [0, 1, 2]) calls.push({ list: list.map((v) => v + 1), x, y });
// s1 is at least as strong as s2: it allows every call s2 allows, and there promises no other result
const atLeast = (s1: ReplaceSpec, s2: ReplaceSpec) => calls.every((c) => !s2.pre(c) || (s1.pre(c) && s1.post(c).join() === s2.post(c).join()));
const strength = (a: string, b: string) => {
  const ab = atLeast(SPECS[a], SPECS[b]), ba = atLeast(SPECS[b], SPECS[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AB", b: "AC", c: "BC", d: "BD", e: "AD", f: "CD" })) agree("exam-q2", label, strength(pair[0], pair[1]));

// Q3: valid iff no small state that meets the precondition ends outside the postcondition.
const EXAM_TRIPLES: Record<string, [pre: (s: State) => boolean, run: (s: State) => void | "loops", post: (s: State) => boolean]> = {
  a: [(s) => s.x === 0 || s.y === 0, (s) => { s.x = s.y; }, (s) => s.x === 0],
  b: [(s) => s.x === s.y, (s) => { if (s.x !== s.y) { s.x = 0; s.y = 1; } }, (s) => s.x === s.y],
  c: [() => true, (s) => { s.y = s.x < 0 ? -1 : 1; }, (s) => 0 <= s.x * s.y],
  d: [(s) => s.x !== 0, (s) => { if (s.x < 0) s.x = -s.x; if (0 < s.x) s.x = -s.x; }, (s) => 0 < s.x],
  e: [(s) => s.x !== s.y, (s) => { let k = 0; while (s.x !== s.y) { s.x = s.y; s.y = s.x; if (++k > LOOP_CAP) return "loops"; } }, () => false],
  f: [() => true, (s) => { let k = 0; if (s.x === 0) { while (s.x === 0) { s.x = 0; if (++k > LOOP_CAP) return "loops"; } } else s.y = 0; }, (s) => s.y === 0],
};
for (const [label, [pre, run, post]] of Object.entries(EXAM_TRIPLES)) {
  let valid = true;
  for (const s0 of states()) {
    if (!pre(s0)) continue;
    const s = { ...s0 };
    if (run(s) !== "loops" && !post(s)) { valid = false; break; }
  }
  agree("exam-q3", label, valid ? "T" : "F");
}

// Q4: the three loop checks over every nonempty array of length up to 4 from -1..1, every i and both flags.
type V4 = { a: number[]; n: number; i: number; sorted: boolean };
const isSorted = (a: number[], r = a.length) => a.slice(0, r).every((v, j) => j === 0 || a[j - 1] <= v);
const q4States: V4[] = [];
for (const a of arrays) for (const extra of [null, -1, 0, 1]) {
  const arr = extra === null ? a : [...a, extra];
  if (!arr.length) continue;
  for (let i = -1; i <= arr.length + 2; i++) for (const sorted of [false, true]) q4States.push({ a: arr, n: arr.length, i, sorted });
}
const Q4: LoopSetup<V4> = {
  statesAll: q4States,
  P: (v) => v.i === 1 && v.sorted,
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, sorted: v.a[v.i] < v.a[v.i - 1] ? false : v.sorted, i: v.i + 1 }),
  Q: (v) => v.sorted === isSorted(v.a),
};
const in4 = (v: V4) => 1 <= v.i && v.i <= v.n;
const Q4_CANDIDATES: Candidates<V4> = {
  a: (v) => in4(v) && v.sorted && isSorted(v.a, v.i),
  b: (v) => in4(v) && !v.sorted && !isSorted(v.a, v.i),
  c: (v) => in4(v) && (!v.sorted || isSorted(v.a, v.i)),
  d: (v) => in4(v) && v.sorted === isSorted(v.a, v.i),
  e: (v) => in4(v) && (!isSorted(v.a, v.i) || v.sorted),
  f: (v) => in4(v) && v.sorted === isSorted(v.a),
};
for (const [label, I] of Object.entries(Q4_CANDIDATES)) agree("exam-q4", label, checks({ ...Q4, I }).join(""));

// Q5: every state UniqueList reaches in up to 6 calls of add and remove on "a", "b", "c", against a plain list.
type Reached = { index: Map<string, number>; list: string[] };
const reached: Reached[] = [];
const explore = (index: Map<string, number>, list: string[], depth: number) => {
  reached.push({ index, list });
  if (depth === 6) return;
  for (const s of ["a", "b", "c"]) {
    const added = new Map(index);
    if (!added.has(s)) added.set(s, added.size);
    explore(added, list.includes(s) ? list : [...list, s], depth + 1);
    const removed = new Map(index);
    if (removed.has(s)) {
      const old = removed.get(s)!;
      removed.delete(s);
      for (const t of removed.keys()) if (old < removed.get(t)!) removed.set(t, removed.get(t)! - 1);
    }
    explore(removed, list.filter((t) => t !== s), depth + 1);
  }
};
explore(new Map(), [], 0);
const vals = (m: Map<string, number>) => [...m.values()];
const CLAIMS: Record<string, (m: Map<string, number>) => boolean> = {
  a: (m) => vals(m).every((v) => 0 <= v && v < m.size),
  b: (m) => vals(m).includes(0),
  c: (m) => new Set(vals(m)).size === m.size,
  d: (m) => [...m.keys()].every((s) => [...m.keys()].every((t) => !(s < t) || m.get(s)! < m.get(t)!)),
  e: (m) => vals(m).reduce((x, y) => x + y, 0) === (m.size * (m.size - 1)) / 2,
};
for (const [label, claim] of Object.entries(CLAIMS)) agree("exam-q5", label, reached.every((r) => claim(r.index)) ? "T" : "F");
const byValue = (m: Map<string, number>) => [...m.keys()].sort((s, t) => m.get(s)! - m.get(t)!);
const AFS: Record<string, (m: Map<string, number>) => string[]> = {
  A: (m) => [...m.keys()].sort(),
  B: (m) => byValue(m).reverse(),
  C: byValue,
};
agree("exam-q5", "f", Object.keys(AFS).filter((k) => reached.every((r) => AFS[k](r.index).join() === r.list.join())).join(""));

// Q7: every pair of records from a few names, NetIDs and ages; Java's String.hashCode, in 32 bits.
type Rec = { first: string; last: string; netid: string; age: number };
const javaHash = (s: string) => [...s].reduce((h, ch) => (Math.imul(31, h) + ch.charCodeAt(0)) | 0, 0);
const recs: Rec[] = [];
for (const first of ["Al", "Alice"]) for (const last of ["Li", "Lee"]) for (const netid of ["al", "ali", "bo"]) for (const age of [20, 21]) recs.push({ first, last, netid, age });
const EQ: ((r: Rec, s: Rec) => boolean)[] = [
  (r, s) => r.netid === s.netid,
  (r, s) => r.netid === s.netid && r.age === s.age,
  (r, s) => r.first === s.first && r.last === s.last,
];
const HASHES: Record<string, (r: Rec) => number> = {
  a: (r) => r.age * r.age,
  b: (r) => r.first.length + r.last.length,
  c: (r) => r.netid.length,
  d: (r) => r.age * 331 + (javaHash(r.netid) % 331),
};
for (const [label, h] of Object.entries(HASHES)) {
  agree("exam-q7", label, EQ.map((eq) => (recs.every((r) => recs.every((s) => !eq(r, s) || h(r) === h(s))) ? "Y" : "N")).join(""));
}

// Q8: digits, traced. Coverage asks only for the statements, branch outcomes and pass counts (0, 1, 2+) that some
// allowed input reaches.
function traceDigits(n: number) {
  const hit = new Set<string>(["stmt d = 0"]);
  let d = 0, passes = 0;
  while (true) {
    hit.add("branch while true"); passes++;
    if (n % 10 !== 0) { hit.add("branch if1 true"); hit.add("stmt d = d + 1"); d++; } else hit.add("branch if1 false");
    n = Math.trunc(n / 10); hit.add("stmt n = n / 10");
    if (n === 0) { hit.add("branch if2 true"); hit.add("stmt break"); break; }
    hit.add("branch if2 false");
  }
  hit.add("stmt return d");
  hit.add(`loop ${passes === 0 ? "0" : passes === 1 ? "1" : "2+"}`);
  return hit;
}
const reachable = new Set<string>();
for (let n = 0; n <= 5000; n++) for (const h of traceDigits(n)) reachable.add(h);
const SUITES: Record<string, number[]> = { a: [0, 5, 9], b: [0, 11, 111], c: [7, 22, 111], d: [10, 101, 100] };
for (const [label, suite] of Object.entries(SUITES)) {
  const hit = new Set(suite.flatMap((n) => [...traceDigits(n)]));
  agree("exam-q8", label, ["stmt", "branch", "loop"].map((kind) => ([...reachable].every((r) => !r.startsWith(kind) || hit.has(r)) ? "Y" : "N")).join(""));
}

console.log(`${official.size} items' keys match the course's answer tables (${examItems} of them the 26au midterm's official key)`);
console.log(`26au midterm: ${examChecks} items rechecked by brute force (questions 2, 3, 4, 5, 7, 8)`);
console.log(`${triplesChecked} Hoare triples and ${loopChecks} loop candidates rechecked by brute force`);
if (failures) { console.log(`${failures} failure(s)`); process.exit(1); }
console.log("all good");
