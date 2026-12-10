// Checks site/cse331/midterm/index.html against the course's official answers.
//  1. Every answer box's key equals the course's answer table, item by item, and no item is missing.
//  2. The Hoare triples and loop checks are rechecked by brute force over small states.
//  3. The 26au midterm's keys equal the official key (materials/cse331/midterm/actual/midterm-key.txt), and every
//     question that can be computed (2, 3, 4, 5, 7, 8) is rechecked by brute force.
//  4. The course's mock midterm's keys equal its key (materials/cse331/midterm/mock/mock-midterm-key.txt), and its
//     questions 1 to 5 are rechecked by brute force.
//  5. The extra mock (extra-mock.ts) has no official key: every key that can be computed (questions 2 to 8) is
//     computed here by brute force.
//  6. So does the second extra mock (extra-mock-2.ts), its subtyping question included.
//  7. So does the third (extra-mock-3.ts).
//  8. And the fourth (extra-mock-4.ts).
// Run: bun checks/cse331/midterm/verify.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import { MIDTERM } from "./exam.ts";
import { MOCK } from "./mock.ts";
import { EXTRA_MOCK } from "./extra-mock.ts";
import { EXTRA_MOCK_2 } from "./extra-mock-2.ts";
import { EXTRA_MOCK_3 } from "./extra-mock-3.ts";
import { EXTRA_MOCK_4 } from "./extra-mock-4.ts";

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
// An exam's official key, read from the key's text: each item's worked answer opens with its letter, its box
// headers, then its answers ("a." / "Check (1) Check (2) Check (3)" / "Y N Y").
function readKey(path: string) {
  const keyText = readFileSync(join(ROOT, path), "utf8").split("\n");
  const examKey = new Map<string, string>(); // "q4-a" -> "YNY"
  let inQ = "";
  keyText.forEach((line, i) => {
    const h = /^Question (\d+):/.exec(line);
    if (h) { inQ = h[1]; return; }
    if (/^Extra Credit/.test(line)) { inQ = ""; return; }
    const m = /^\s*([a-h])\.\s*$/.exec(line);
    if (!m || !inQ) return;
    const next = keyText.slice(i + 1).filter((l) => l.trim());
    if (/^[A-Z](\s+[A-Z])*$/.test(next[1].trim())) examKey.set(`q${inQ}-${m[1]}`, next[1].trim().replace(/\s+/g, ""));
  });
  return examKey;
}
const EXAMS = [
  { exam: MIDTERM, key: readKey("materials/cse331/midterm/actual/midterm-key.txt") },
  { exam: MOCK, key: readKey("materials/cse331/midterm/mock/mock-midterm-key.txt") },
  { exam: EXTRA_MOCK, key: null }, // ours: its keys are computed in section 5
  { exam: EXTRA_MOCK_2, key: null }, // section 6
  { exam: EXTRA_MOCK_3, key: null }, // section 7
  { exam: EXTRA_MOCK_4, key: null }, // section 8
];
const examItems = new Map<string, number>();
for (const { exam, key: examKey } of EXAMS) {
  let n = 0;
  for (const page of exam.pages) for (const part of page.parts) for (const it of part.items) {
    const id = `cse331-mt-${page.id}-${it.label}`;
    if (part.written) { official.set(id, []); continue; } // extra credit: written answers, no boxes
    official.set(id, [...it.key]);
    n++;
    if (!examKey) continue;
    const off = examKey.get(`q${page.q}-${it.label}`);
    if (off !== it.key) fail(`${id}: ${exam.name} has ${it.key}, the official key has ${off}`);
    examKey.delete(`q${page.q}-${it.label}`);
  }
  if (examKey) for (const k of examKey.keys()) fail(`${exam.name} ${k}: in the official key but not on the page`);
  examItems.set(exam.name, n);
}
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
const bruteChecked = new Map<string, number>(); // page prefix ("exam", "mock", "xmock") -> items
function agree(page: string, label: string, got: string) {
  const id = `cse331-mt-${page}-${label}`, want = key(id).join("");
  if (got !== want) fail(`${id}: brute force says ${got}, the key says ${want}`);
  const prefix = page.split("-")[0];
  bruteChecked.set(prefix, (bruteChecked.get(prefix) ?? 0) + 1);
}
/** valid iff no small state that meets the precondition ends outside the postcondition */
type Triple = [pre: (s: State) => boolean, run: (s: State) => void | "loops", post: (s: State) => boolean];
function validTriple([pre, run, post]: Triple, all: Iterable<State> = states()) {
  for (const s0 of all) {
    if (!pre(s0)) continue;
    const s = { ...s0 };
    if (run(s) !== "loops" && !post(s)) return "F";
  }
  return "T";
}
/** one test's coverage: what it hit, the loop's pass count included; a suite has a kind of coverage when it hits
 * everything of that kind that some allowed input reaches */
function coverage(trace: (input: number[]) => Set<string>, allowed: number[][], suite: number[][]) {
  const reachable = new Set(allowed.flatMap((x) => [...trace(x)]));
  const hit = new Set(suite.flatMap((x) => [...trace(x)]));
  return ["stmt", "branch", "loop"].map((kind) => ([...reachable].every((r) => !r.startsWith(kind) || hit.has(r)) ? "Y" : "N")).join("");
}
const loopCount = (passes: number) => `loop ${passes === 0 ? "0" : passes === 1 ? "1" : "2+"}`;
const yn = (b: boolean) => (b ? "Y" : "N");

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
const EXAM_TRIPLES: Record<string, Triple> = {
  a: [(s) => s.x === 0 || s.y === 0, (s) => { s.x = s.y; }, (s) => s.x === 0],
  b: [(s) => s.x === s.y, (s) => { if (s.x !== s.y) { s.x = 0; s.y = 1; } }, (s) => s.x === s.y],
  c: [() => true, (s) => { s.y = s.x < 0 ? -1 : 1; }, (s) => 0 <= s.x * s.y],
  d: [(s) => s.x !== 0, (s) => { if (s.x < 0) s.x = -s.x; if (0 < s.x) s.x = -s.x; }, (s) => 0 < s.x],
  e: [(s) => s.x !== s.y, (s) => { let k = 0; while (s.x !== s.y) { s.x = s.y; s.y = s.x; if (++k > LOOP_CAP) return "loops"; } }, () => false],
  f: [() => true, (s) => { let k = 0; if (s.x === 0) { while (s.x === 0) { s.x = 0; if (++k > LOOP_CAP) return "loops"; } } else s.y = 0; }, (s) => s.y === 0],
};
for (const [label, t] of Object.entries(EXAM_TRIPLES)) agree("exam-q3", label, validTriple(t));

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

/* ------------------------------------------------ 4. the course's mock midterm by brute force */
// Q1: each spec as a precondition and the results it allows, over every list of 1 to 3 values from 1..3.
type Store = { pre: (l: number[]) => boolean; ok: (l: number[], r: number[]) => boolean };
const lists = arrays.filter((l) => l.length).map((l) => l.map((v) => v + 2));
const sameLength = (l: number[]) => lists.filter((r) => r.length === l.length);
const largestFirst = (l: number[], r: number[]) => r[0] === Math.max(...l);
const restKept = (l: number[], r: number[]) => largestFirst(l, r) && r.slice(1).join() === l.slice(1).join();
const STORE: Record<string, Store> = {
  A: { pre: () => true, ok: largestFirst },
  B: { pre: (l) => isSorted(l), ok: largestFirst },
  C: { pre: () => true, ok: restKept },
  D: { pre: (l) => new Set(l).size === l.length, ok: restKept },
};
// s1 is at least as strong as s2: it allows every call s2 allows, and there allows no result s2 forbids
const storeAtLeast = (s1: Store, s2: Store) => lists.every((l) => !s2.pre(l) || (s1.pre(l) && sameLength(l).every((r) => !s1.ok(l, r) || s2.ok(l, r))));
const storeStrength = (a: string, b: string) => {
  const ab = storeAtLeast(STORE[a], STORE[b]), ba = storeAtLeast(STORE[b], STORE[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AB", b: "AC", c: "BC", d: "AD", e: "CD", f: "BD" })) agree("mock-q1", label, storeStrength(pair[0], pair[1]));

// Q2: collatz, traced; allowed inputs are 0 < n and 0 <= steps.
function traceCollatz([n0, steps]: number[]) {
  const hit = new Set<string>(["stmt int i = 0", "stmt return n"]);
  let n = n0, passes = 0;
  for (let i = 0; ; i++) {
    if (!(i < steps)) { hit.add("branch for false"); break; }
    hit.add("branch for true"); passes++;
    if (n % 2 === 0) { hit.add("branch if true"); hit.add("stmt n = n / 2"); n = n / 2; }
    else { hit.add("branch if false"); hit.add("stmt n = 3 * n + 1"); n = 3 * n + 1; }
  }
  hit.add(loopCount(passes));
  return hit;
}
const collatzInputs: number[][] = [];
for (let n = 1; n <= 40; n++) for (let steps = 0; steps <= 6; steps++) collatzInputs.push([n, steps]);
const COLLATZ: Record<string, number[][]> = { a: [[1, 0], [2, 1], [4, 2]], b: [[1, 0], [2, 1], [1, 5]], c: [[1, 5]], d: [[3, 2], [3, 0], [3, 1]] };
for (const [label, suite] of Object.entries(COLLATZ)) agree("mock-q2", label, coverage(traceCollatz, collatzInputs, suite));

// Q3: the triples, with z standing for n.
const loops = (s: State, cond: (s: State) => boolean, body: (s: State) => void) => {
  for (let k = 0; cond(s); k++) { if (k > LOOP_CAP) return "loops" as const; body(s); }
};
const MOCK_TRIPLES: Record<string, Triple> = {
  a: [(s) => s.x + s.y === 10, (s) => { s.x = 0; }, (s) => s.y === 10],
  b: [(s) => 0 <= s.x, (s) => { s.y = s.x < 0 ? -1 : s.x + 1; }, (s) => 0 < s.y],
  c: [(s) => s.x + s.y === s.z, (s) => { s.x = s.x - s.y; s.y = 2 * s.y; }, (s) => s.x + s.y === s.z],
  d: [() => true, (s) => { s.y = s.x === 0 ? 0 : 1; s.x = 0; }, (s) => s.y === 0],
  e: [(s) => 0 <= s.x, (s) => { if (0 < s.x) s.y = s.x; }, (s) => 0 <= s.y],
  f: [(s) => s.x === 0 || s.y === 0, (s) => { if (s.x !== 0 && s.y !== 0) { s.x = 1; s.y = 1; } }, (s) => s.x === 0 || s.y === 0],
  g: [(s) => 0 <= s.x, (s) => loops(s, (t) => 0 < t.x, (t) => { t.x -= 2; }), (s) => s.x === 0],
  h: [(s) => s.x !== s.y, (s) => loops(s, (t) => t.x !== t.y, (t) => { const tmp = t.x; t.x = t.y; t.y = tmp; }), () => false],
};
// triple a's x + y = 10 needs values beyond -3..3
const wideXY: State[] = [];
for (let x = -12; x <= 12; x++) for (let y = -12; y <= 12; y++) wideXY.push({ x, y, z: 0, lo: 0, hi: 0, done: false, visited: false });
for (const [label, t] of Object.entries(MOCK_TRIPLES)) agree("mock-q3", label, validTriple(t, label === "a" ? wideXY : states()));

// Q4: count the positive elements, over arrays of up to 3 values from -1..1.
type VC = { a: number[]; n: number; i: number; count: number };
const vcStates: VC[] = [];
for (const a of arrays) for (let i = -1; i <= 4; i++) for (let count = -1; count <= 4; count++) vcStates.push({ a, n: a.length, i, count });
const positives = (a: number[], r = a.length) => a.slice(0, r).filter((v) => 0 < v).length;
const inN = (v: VC) => 0 <= v.i && v.i <= v.n;
const COUNT: LoopSetup<VC> = {
  statesAll: vcStates,
  P: (v) => v.i === 0 && v.count === 0,
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, count: 0 < v.a[v.i] ? v.count + 1 : v.count, i: v.i + 1 }),
  Q: (v) => v.count === positives(v.a),
};
const COUNT_CANDIDATES: Candidates<VC> = {
  a: (v) => inN(v) && 0 <= v.count && v.count <= v.i,
  b: (v) => inN(v) && v.count === positives(v.a, v.i),
  c: (v) => inN(v) && v.count === 1 + positives(v.a, v.i),
  d: (v) => v.i === 0 && v.count === 0,
};
for (const [label, I] of Object.entries(COUNT_CANDIDATES)) agree("mock-q4", label, checks({ ...COUNT, I }).join(""));

// Q5: every Line reachable in up to 7 calls of take and serve, against the tickets it should hold.
type LineState = { issued: number; served: number; peak: number; tickets: number[] };
const lines: LineState[] = [];
const walkLine = (l: LineState, depth: number) => {
  lines.push(l);
  if (depth === 7) return;
  const issued = l.issued + 1;
  walkLine({ issued, served: l.served, peak: Math.max(l.peak, issued - l.served), tickets: [...l.tickets, issued] }, depth + 1);
  walkLine(l.served < l.issued ? { ...l, served: l.served + 1, tickets: l.tickets.slice(1) } : l, depth + 1);
};
walkLine({ issued: 0, served: 0, peak: 0, tickets: [] }, 0);
const LINE_CLAIMS: Record<string, (l: LineState) => boolean> = {
  a: (l) => l.served <= l.issued,
  b: (l) => l.peak === l.issued - l.served,
  c: (l) => l.issued - l.served <= l.peak,
  d: (l) => l.peak === l.issued,
  e: (l) => l.peak <= l.issued,
};
for (const [label, claim] of Object.entries(LINE_CLAIMS)) agree("mock-q5", label, lines.every(claim) ? "T" : "F");
const span = (from: number, to: number) => (from <= to ? [...Array(to - from + 1).keys()].map((k) => from + k) : []);
const LINE_AFS: Record<string, (l: LineState) => number[]> = {
  A: (l) => span(1, l.issued - l.served),
  B: (l) => span(l.served, l.issued - 1),
  C: (l) => span(l.served + 1, l.issued),
  D: (l) => span(l.served + 1, l.issued).reverse(),
};
agree("mock-q5", "f", Object.keys(LINE_AFS).filter((k) => lines.every((l) => LINE_AFS[k](l).join() === l.tickets.join())).join(""));

/* ------------------------------------------------ 5. the extra mock by brute force */
// Q2: find, each spec as a precondition and the indexes it allows, over every list of up to 3 values from 1..3.
type FindCall = { list: number[]; x: number };
type FindSpec = { pre: (c: FindCall) => boolean; ok: (c: FindCall, r: number) => boolean };
const findCalls: FindCall[] = [];
for (const l of arrays) for (const x of [1, 2, 3]) findCalls.push({ list: l.map((v) => v + 2), x });
const RESULTS = [-7, -2, -1, 0, 1, 2, 3];
const occurs = (c: FindCall) => c.list.includes(c.x);
const FIND: Record<string, FindSpec> = {
  A: { pre: occurs, ok: (c, r) => c.list[r] === c.x },
  B: { pre: () => true, ok: (c, r) => r === c.list.indexOf(c.x) },
  C: { pre: occurs, ok: (c, r) => r === c.list.indexOf(c.x) },
  D: { pre: () => true, ok: (c, r) => (occurs(c) ? 0 <= r && c.list[r] === c.x : r < 0) },
};
const findAtLeast = (s1: FindSpec, s2: FindSpec) => findCalls.every((c) => !s2.pre(c) || (s1.pre(c) && RESULTS.every((r) => !s1.ok(c, r) || s2.ok(c, r))));
const findStrength = (a: string, b: string) => {
  const ab = findAtLeast(FIND[a], FIND[b]), ba = findAtLeast(FIND[b], FIND[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AB", b: "CA", c: "BC", d: "CD", e: "DA", f: "DB" })) agree("xmock-q2", label, findStrength(pair[0], pair[1]));

// Q3: the triples.
const XMOCK_TRIPLES: Record<string, Triple> = {
  a: [(s) => s.x === s.y, (s) => { s.x += 1; s.y += 1; }, (s) => s.x === s.y],
  b: [(s) => 0 < s.x, (s) => { s.y = s.x - 1; }, (s) => 0 < s.y],
  c: [() => true, (s) => { s.z = s.x < s.y ? s.y : s.x; }, (s) => s.x <= s.z && s.y <= s.z],
  d: [(s) => s.x === 0 || s.x === 1, (s) => { s.x = s.x === 0 ? 1 : 0; s.y = s.x; }, (s) => s.x + s.y === 1],
  e: [(s) => s.x < 10, (s) => loops(s, (t) => t.x < 10, (t) => { t.x += 3; }), (s) => s.x === 10],
  f: [() => true, (s) => loops(s, (t) => t.x !== 0, (t) => { t.x -= 1; }), (s) => s.x === 0],
};
for (const [label, t] of Object.entries(XMOCK_TRIPLES)) agree("xmock-q3", label, validTriple(t));

// Q4: the largest element, over nonempty arrays of up to 4 values from -1..1, every i and every m from -2..5.
type VM = { a: number[]; n: number; i: number; m: number };
const vmStates: VM[] = [];
for (const v of q4States) if (!v.sorted) for (let m = -2; m <= 5; m++) vmStates.push({ a: v.a, n: v.n, i: v.i, m });
const largest = (a: number[], r = a.length) => Math.max(...a.slice(0, r));
const in1 = (v: VM) => 1 <= v.i && v.i <= v.n;
const MAX: LoopSetup<VM> = {
  statesAll: vmStates,
  P: (v) => v.i === 1 && v.m === v.a[0],
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, m: v.m < v.a[v.i] ? v.a[v.i] : v.m, i: v.i + 1 }),
  Q: (v) => v.m === largest(v.a),
};
const MAX_CANDIDATES: Candidates<VM> = {
  a: (v) => in1(v) && v.m === largest(v.a, v.i),
  b: (v) => in1(v) && v.a.slice(0, v.i).includes(v.m),
  c: (v) => in1(v) && v.a.slice(0, v.i).every((x) => x <= v.m),
  d: (v) => v.i === 1 && v.m === v.a[0],
  e: (v) => in1(v) && v.m === largest(v.a),
  f: (v) => 1 <= v.i && v.i < v.n && v.m === largest(v.a, v.i),
};
for (const [label, I] of Object.entries(MAX_CANDIDATES)) agree("xmock-q4", label, checks({ ...MAX, I }).join(""));

// Q5: every BoundedQueue of capacity 1 to 3 reachable in up to 7 calls, against the queue it should hold.
type BQ = { items: number[]; front: number; size: number; queue: number[] };
const queues: BQ[] = [];
const walkQueue = (q: BQ, depth: number) => {
  queues.push(q);
  if (depth === 7) return;
  const len = q.items.length;
  if (q.size < len) for (const x of [1, 2, 3]) {
    const items = [...q.items];
    items[(q.front + q.size) % len] = x;
    walkQueue({ items, front: q.front, size: q.size + 1, queue: [...q.queue, x] }, depth + 1);
  }
  if (0 < q.size) walkQueue({ ...q, front: (q.front + 1) % len, size: q.size - 1, queue: q.queue.slice(1) }, depth + 1);
};
for (const capacity of [1, 2, 3]) walkQueue({ items: new Array(capacity).fill(0), front: 0, size: 0, queue: [] }, 0);
const QUEUE_CLAIMS: Record<string, (q: BQ) => boolean> = {
  a: (q) => 0 <= q.front && q.front < q.items.length,
  b: (q) => 0 <= q.size && q.size <= q.items.length,
  c: (q) => q.front + q.size <= q.items.length,
  d: (q) => q.size !== 0 || q.front === 0,
  e: (q) => q.front + q.size < 2 * q.items.length,
};
for (const [label, claim] of Object.entries(QUEUE_CLAIMS)) agree("xmock-q5", label, queues.every(claim) ? "T" : "F");
const upTo = (k: number) => [...Array(k).keys()];
const QUEUE_AFS: Record<string, (q: BQ) => number[]> = {
  A: (q) => q.items.slice(0, q.size),
  B: (q) => upTo(q.size).map((j) => q.items[(q.front + j) % q.items.length]),
  C: (q) => upTo(q.size).map((j) => q.items[(q.front + q.size - 1 - j) % q.items.length]),
  D: (q) => upTo(q.items.length).map((j) => q.items[(q.front + j) % q.items.length]),
};
agree("xmock-q5", "f", Object.keys(QUEUE_AFS).filter((k) => queues.every((q) => QUEUE_AFS[k](q).join() === q.queue.join())).join(""));

// Q6: each overriding method as a precondition and the outcomes it allows. A subclass is a behavioral subtype when,
// on every call Account allows, it allows the call and only outcomes Account allows, and every balance its own
// methods can reach from a new account keeps Account's class-wide promise, balance >= 0.
type Outcome = number | "throws";
type AccountMethod = { pre: (balance: number, amount: number) => boolean; post: (balance: number, amount: number) => Outcome[] };
const ACCOUNT: Record<string, AccountMethod> = {
  deposit: { pre: (_b, a) => 0 < a, post: (b, a) => [b + a] },
  withdraw: { pre: (b, a) => 0 < a && a <= b, post: (b, a) => [b - a] },
};
const OVERRIDES: Record<string, [method: string, AccountMethod]> = {
  a: ["withdraw", { pre: (b, a) => 0 < a && a + 1 <= b, post: (b, a) => [b - a - 1] }],
  b: ["withdraw", { pre: (_b, a) => 0 < a, post: (b, a) => [a <= b ? b - a : b] }],
  c: ["deposit", { pre: (_b, a) => 0 < a && a <= 100, post: (b, a) => [b + a] }],
  d: ["withdraw", { pre: (_b, a) => 0 < a, post: (b, a) => [a <= b ? b - a : "throws"] }],
  e: ["deposit", { pre: (_b, a) => 0 < a, post: (b, a) => [b + a] }], // the log is new state Account cannot see
  f: ["withdraw", { pre: (b, a) => 0 < a && a <= b + 100, post: (b, a) => [b - a] }],
};
const AMOUNTS = [-1, 0, 1, 2, 3, 5, 50, 150];
for (const [label, [name, sub]] of Object.entries(OVERRIDES)) {
  const sup = ACCOUNT[name];
  let ok = true;
  for (let b = 0; b <= 8; b++) for (const a of AMOUNTS) {
    if (sup.pre(b, a) && (!sub.pre(b, a) || !sub.post(b, a).every((o) => sup.post(b, a).includes(o)))) ok = false;
  }
  const methods = Object.values({ ...ACCOUNT, [name]: sub });
  const seen = new Set([0]);
  for (const todo = [0]; todo.length;) {
    const b = todo.pop()!;
    if (b < 0) ok = false;
    for (const m of methods) for (const a of AMOUNTS) if (m.pre(b, a)) for (const o of m.post(b, a)) {
      if (o !== "throws" && o < 400 && !seen.has(o)) { seen.add(o); todo.push(o); }
    }
  }
  agree("xmock-q6", label, yn(ok));
}

// Q7: every interval with ends in -3..3, each made twice, as two objects with their own identity hash codes.
type Iv = { lo: number; hi: number; identity: number };
const intervals: Iv[] = [];
for (let lo = -3; lo <= 3; lo++) for (let hi = lo; hi <= 3; hi++) for (let k = 0; k < 2; k++) intervals.push({ lo, hi, identity: intervals.length });
const IV_EQ: ((p: Iv, q: Iv) => boolean)[] = [
  (p, q) => p.lo === q.lo && p.hi === q.hi,
  (p, q) => p.hi - p.lo === q.hi - q.lo,
  (p, q) => p.lo + p.hi === q.lo + q.hi,
];
const IV_HASHES: Record<string, (p: Iv) => number> = {
  a: (p) => p.hi - p.lo,
  b: (p) => p.lo + p.hi,
  c: (p) => (p.hi - p.lo) % 2,
  d: (p) => p.identity,
};
for (const [label, h] of Object.entries(IV_HASHES)) {
  agree("xmock-q7", label, IV_EQ.map((eq) => yn(intervals.every((p) => intervals.every((q) => !eq(p, q) || h(p) === h(q))))).join(""));
}

// Q8: evenDigitSum, traced; allowed inputs are 0 <= n.
function traceEvenDigits([n0]: number[]) {
  const hit = new Set<string>(["stmt int s = 0", "stmt return s"]);
  let n = n0, passes = 0;
  while (true) {
    if (!(n > 0)) { hit.add("branch while false"); break; }
    hit.add("branch while true"); passes++;
    const d = n % 10; hit.add("stmt int d = n % 10");
    if (d % 2 === 0) { hit.add("branch if true"); hit.add("stmt s = s + d"); } else hit.add("branch if false");
    n = Math.trunc(n / 10); hit.add("stmt n = n / 10");
  }
  hit.add(loopCount(passes));
  return hit;
}
const digitInputs = upTo(5001).map((n) => [n]);
const EVEN_SUITES: Record<string, number[]> = { a: [0, 12, 35], b: [0, 8, 46], c: [5, 13], d: [0, 3, 2, 31] };
for (const [label, suite] of Object.entries(EVEN_SUITES)) agree("xmock-q8", label, coverage(traceEvenDigits, digitInputs, suite.map((n) => [n])));

/* ------------------------------------------------ 6. the second extra mock by brute force */
// Q2: indexOfMax, each spec as a precondition and the indexes it allows, over every array of up to 3 values from 0..2.
type MaxSpec = { pre: (a: number[]) => boolean; ok: (a: number[], r: number) => boolean };
const maxArrays = arrays.map((a) => a.map((v) => v + 1));
const topOf = (a: number[]) => Math.max(...a);
const firstTop = (a: number[]) => a.indexOf(topOf(a));
const MAX_SPECS: Record<string, MaxSpec> = {
  A: { pre: (a) => a.length > 0, ok: (a, r) => a[r] === topOf(a) },
  B: { pre: (a) => new Set(a).size === a.length, ok: (a, r) => r === (a.length ? firstTop(a) : 0) },
  C: { pre: (a) => a.length > 0, ok: (a, r) => r === firstTop(a) },
  D: { pre: () => true, ok: (a, r) => r === (a.length ? firstTop(a) : -1) },
};
const maxAtLeast = (s1: MaxSpec, s2: MaxSpec) => maxArrays.every((a) => !s2.pre(a) || (s1.pre(a) && RESULTS.every((r) => !s1.ok(a, r) || s2.ok(a, r))));
const maxStrength = (a: string, b: string) => {
  const ab = maxAtLeast(MAX_SPECS[a], MAX_SPECS[b]), ba = maxAtLeast(MAX_SPECS[b], MAX_SPECS[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AB", b: "CA", c: "BC", d: "DB", e: "AD", f: "DC" })) agree("ymock-q2", label, maxStrength(pair[0], pair[1]));

// Q3: the triples.
const YMOCK_TRIPLES: Record<string, Triple> = {
  a: [(s) => s.x === s.y, (s) => { s.x = s.x * 2; s.y = s.y + s.y; }, (s) => s.x === s.y],
  b: [(s) => s.x < s.y, (s) => { if (s.x < 0) s.x = -s.x; }, (s) => s.x < s.y],
  c: [() => true, (s) => { s.y = s.x; if (s.y < 0) s.y = -s.y; }, (s) => 0 <= s.y && (s.y === s.x || s.y === -s.x)],
  d: [(s) => 0 <= s.x, (s) => loops(s, (t) => t.x > 1, (t) => { t.x -= 2; }), (s) => s.x === 0 || s.x === 1],
  e: [(s) => s.x === 1, (s) => loops(s, (t) => t.x !== 0, (t) => { t.x -= 2; }), () => false],
  f: [() => true, (s) => { if (s.x > 0) s.y = 1; else if (s.x < 0) s.y = -1; s.x = s.x * s.y; }, (s) => 0 < s.x],
};
for (const [label, t] of Object.entries(YMOCK_TRIPLES)) agree("ymock-q3", label, validTriple(t));

// Q4: the search loop, over arrays of up to 3 values from 0..2, every i, x in 0..1 and both flags.
type VF = { a: number[]; n: number; i: number; x: number; found: boolean };
const vfStates: VF[] = [];
for (const a of arrays) for (let i = -1; i <= 4; i++) for (const x of [0, 1]) for (const found of [false, true]) vfStates.push({ a: a.map((v) => v + 1), n: a.length, i, x, found });
const occursIn = (v: VF, r: number) => v.a.slice(0, r).includes(v.x);
const in0 = (v: VF) => 0 <= v.i && v.i <= v.n;
const implies = (p: boolean, q: boolean) => !p || q;
const SEARCH: LoopSetup<VF> = {
  statesAll: vfStates,
  P: (v) => v.i === 0 && !v.found,
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, found: v.a[v.i] === v.x ? true : v.found, i: v.i + 1 }),
  Q: (v) => v.found === occursIn(v, v.n),
};
const SEARCH_CANDIDATES: Candidates<VF> = {
  a: (v) => in0(v) && v.found === occursIn(v, v.i),
  b: (v) => in0(v) && implies(v.found, occursIn(v, v.i)),
  c: (v) => in0(v) && implies(occursIn(v, v.i), v.found),
  d: (v) => in0(v) && !v.found,
  e: (v) => in0(v) && v.found === occursIn(v, v.n),
  f: (v) => in0(v) && implies(!v.found, !occursIn(v, v.i)),
};
for (const [label, I] of Object.entries(SEARCH_CANDIDATES)) agree("ymock-q4", label, checks({ ...SEARCH, I }).join(""));

// Q5: every MinStack reachable in up to 6 calls of push (1..3) and pop, against the stack it should hold.
type MS = { items: number[]; mins: number[] };
const stacks: MS[] = [];
const last = (l: number[]) => l[l.length - 1];
const walkStack = (s: MS, depth: number) => {
  stacks.push(s);
  if (depth === 6) return;
  for (const x of [1, 2, 3]) walkStack({ items: [...s.items, x], mins: [...s.mins, s.mins.length ? Math.min(x, last(s.mins)) : x] }, depth + 1);
  if (s.items.length) walkStack({ items: s.items.slice(0, -1), mins: s.mins.slice(0, -1) }, depth + 1);
};
walkStack({ items: [], mins: [] }, 0);
const STACK_CLAIMS: Record<string, (s: MS) => boolean> = {
  a: (s) => s.items.length === s.mins.length,
  b: (s) => s.mins.every((m, i) => i === 0 || m !== s.mins[i - 1]),
  c: (s) => s.mins.every((m, i) => m <= s.items[i]),
  d: (s) => !s.items.length || last(s.mins) === last(s.items),
  e: (s) => s.mins.every((m, i) => i === 0 || m === s.items[i] || m === s.mins[i - 1]),
};
for (const [label, claim] of Object.entries(STACK_CLAIMS)) agree("ymock-q5", label, stacks.every(claim) ? "T" : "F");
// the stack itself, bottom to top, is the push order: items is built by appending pushes and dropping from the end
const STACK_AFS: Record<string, (s: MS) => number[]> = {
  A: (s) => s.items,
  B: (s) => [...s.items].reverse(),
  C: (s) => s.mins,
  D: (s) => [...s.items].sort((p, q) => q - p),
};
const pushOrder: number[][] = [];
const walkRef = (stack: number[], depth: number) => { pushOrder.push(stack); if (depth === 6) return; for (const x of [1, 2, 3]) walkRef([...stack, x], depth + 1); if (stack.length) walkRef(stack.slice(0, -1), depth + 1); };
walkRef([], 0);
agree("ymock-q5", "f", Object.keys(STACK_AFS).filter((k) => stacks.every((s, j) => STACK_AFS[k](s).join() === pushOrder[j].join())).join(""));

// Q6: each overriding method as a precondition and the outcomes it allows, on queues of up to 3 items from "a", "b".
// A subclass is a behavioral subtype when, on every call Queue allows, it allows the call and only outcomes Queue allows.
type QState = string[];
type QOut = string | null | "EmptyQueueException";
type QCall = { method: "peek" | "drop" | "add"; arg: number | string | null };
type QSpec = { pre: (q: QState, c: QCall) => boolean; post: (q: QState, c: QCall) => QOut[] };
const qStates: QState[] = [[]];
for (const len of [1, 2, 3]) {
  const grow = (pre: string[]): string[][] => (pre.length === len ? [pre] : ["a", "b"].flatMap((x) => grow([...pre, x])));
  qStates.push(...grow([]));
}
const qCalls: QCall[] = [
  { method: "peek", arg: null },
  ...[-1, 0, 1, 2, 3, 4].map((n): QCall => ({ method: "drop", arg: n })),
  ...["a", "b", null].map((s): QCall => ({ method: "add", arg: s })),
];
const after = (q: QState) => JSON.stringify(q); // a mutator's outcome is the queue it leaves
const QUEUE: Record<QCall["method"], QSpec> = {
  peek: { pre: () => true, post: (q) => [q.length ? q[0] : "EmptyQueueException"] },
  drop: { pre: (q, c) => 0 < Number(c.arg) && Number(c.arg) <= q.length, post: (q, c) => [after(q.slice(Number(c.arg)))] },
  add: { pre: (_q, c) => c.arg !== null, post: (q, c) => [after([...q, String(c.arg)])] },
};
const QUEUE_OVERRIDES: Record<string, [QCall["method"], QSpec]> = {
  a: ["peek", { pre: () => true, post: (q) => [q.length ? q[0] : null] }],
  b: ["drop", { pre: (q, c) => 0 <= Number(c.arg) && Number(c.arg) <= q.length, post: (q, c) => [after(q.slice(Number(c.arg)))] }],
  c: ["drop", { pre: (_q, c) => 0 < Number(c.arg), post: (q, c) => [after(q.slice(Math.min(Number(c.arg), q.length)))] }],
  d: ["drop", { pre: (q, c) => 0 < Number(c.arg) && Number(c.arg) <= q.length, post: (q, c) => [after(q.slice(0, q.length - Number(c.arg)))] }],
  e: ["add", { pre: (_q, c) => c.arg !== null, post: (q, c) => [after(q.includes(String(c.arg)) ? q : [...q, String(c.arg)])] }],
  f: ["add", { pre: () => true, post: (q, c) => [after([...q, c.arg === null ? "null" : String(c.arg)])] }],
};
for (const [label, [method, sub]] of Object.entries(QUEUE_OVERRIDES)) {
  const sup = QUEUE[method];
  const ok = qStates.every((q) => qCalls.filter((c) => c.method === method).every((c) =>
    !sup.pre(q, c) || (sub.pre(q, c) && sub.post(q, c).every((o) => sup.post(q, c).includes(o)))));
  agree("ymock-q6", label, yn(ok));
}

// Q7: every fraction with num in -4..4 and den in 1..4.
type Fr = { num: number; den: number };
const fractions: Fr[] = [];
for (let num = -4; num <= 4; num++) for (let den = 1; den <= 4; den++) fractions.push({ num, den });
const FR_EQ: ((p: Fr, q: Fr) => boolean)[] = [
  (p, q) => p.num === q.num && p.den === q.den,
  (p, q) => p.num * q.den === q.num * p.den,
  (p, q) => p.num === q.num,
];
const FR_HASHES: Record<string, (p: Fr) => number> = {
  a: (p) => p.num,
  b: (p) => p.num * p.den,
  c: (p) => Math.sign(p.num),
  d: (p) => Math.trunc(p.num / p.den), // Java's int division rounds toward zero
};
for (const [label, h] of Object.entries(FR_HASHES)) {
  agree("ymock-q7", label, FR_EQ.map((eq) => yn(fractions.every((p) => fractions.every((q) => !eq(p, q) || h(p) === h(q))))).join(""));
}

// Q8: halvings, traced; allowed inputs are 0 < n.
function traceHalvings([n0]: number[]) {
  const hit = new Set<string>(["stmt int k = 0", "stmt return k"]);
  let n = n0, passes = 0;
  while (true) {
    if (!(n > 1)) { hit.add("branch while false"); break; }
    hit.add("branch while true"); passes++;
    if (n % 2 === 1) { hit.add("branch if true"); hit.add("stmt n = n - 1"); n -= 1; } else hit.add("branch if false");
    n = Math.trunc(n / 2); hit.add("stmt n = n / 2"); hit.add("stmt k = k + 1");
  }
  hit.add(loopCount(passes));
  return hit;
}
const halvingInputs = upTo(5000).map((n) => [n + 1]);
const HALVING_SUITES: Record<string, number[]> = { a: [1, 2, 4], b: [3, 8], c: [1, 3, 6], d: [7] };
for (const [label, suite] of Object.entries(HALVING_SUITES)) agree("ymock-q8", label, coverage(traceHalvings, halvingInputs, suite.map((n) => [n])));

/* ------------------------------------------------ 7. the third extra mock by brute force */
// Q2: isqrt, each spec as a precondition and the results it allows, over x in -5..34 and results in -8..8.
type SqrtSpec = { pre: (x: number) => boolean; ok: (x: number, r: number) => boolean };
const floorRoot = (x: number, r: number) => 0 <= r && r * r <= x && x < (r + 1) * (r + 1);
const SQRT_SPECS: Record<string, SqrtSpec> = {
  A: { pre: (x) => 0 <= x, ok: floorRoot },
  B: { pre: (x) => 0 <= x, ok: (x, r) => r * r <= x },
  C: { pre: () => true, ok: (x, r) => (0 <= x ? floorRoot(x, r) : r === -1) },
  D: { pre: (x) => upTo(7).some((k) => k * k === x), ok: (x, r) => r * r === x },
};
const sqrtXs = upTo(40).map((k) => k - 5), sqrtRs = upTo(17).map((k) => k - 8);
const sqrtAtLeast = (s1: SqrtSpec, s2: SqrtSpec) => sqrtXs.every((x) => !s2.pre(x) || (s1.pre(x) && sqrtRs.every((r) => !s1.ok(x, r) || s2.ok(x, r))));
const sqrtStrength = (a: string, b: string) => {
  const ab = sqrtAtLeast(SQRT_SPECS[a], SQRT_SPECS[b]), ba = sqrtAtLeast(SQRT_SPECS[b], SQRT_SPECS[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AB", b: "BC", c: "BD", d: "DA", e: "CD", f: "CA" })) agree("zmock-q2", label, sqrtStrength(pair[0], pair[1]));

// Q3: the triples.
const ZMOCK_TRIPLES: Record<string, Triple> = {
  a: [(s) => 0 < s.x && 0 < s.y, (s) => { s.x = s.x + s.y; s.y = s.x - s.y; s.x = s.x - s.y; }, (s) => s.x > s.y],
  b: [() => true, (s) => { if (s.x > s.y) { s.x = s.y; s.y = s.x; } }, (s) => s.x <= s.y],
  c: [(s) => s.x >= s.y, (s) => { s.x = s.x - 1; }, (s) => s.x > s.y - 1],
  d: [(s) => s.x === s.y, (s) => loops(s, (t) => t.x === t.y, (t) => { t.x = t.y; t.y = t.x + 1; t.x = t.y - 1; }), (s) => s.y === s.x + 1],
  e: [(s) => 0 <= s.x, (s) => loops(s, (t) => t.x !== 0, (t) => { t.x -= 1; t.y += 1; }), (s) => s.y >= 0],
  f: [() => true, (s) => loops(s, (t) => t.x !== 1, (t) => { t.x = Math.trunc(t.x / 2); }), (s) => s.x === 1],
};
for (const [label, t] of Object.entries(ZMOCK_TRIPLES)) agree("zmock-q3", label, validTriple(t));

// Q4: the early-exit scan, over arrays of up to 3 values from -1..1, every i and both flags.
type VO = { a: number[]; n: number; i: number; ok: boolean };
const voStates: VO[] = [];
for (const a of arrays) for (let i = -1; i <= 4; i++) for (const ok of [false, true]) voStates.push({ a, n: a.length, i, ok });
const noNegIn = (v: VO, r: number) => v.a.slice(0, r).every((x) => x >= 0);
const inO = (v: VO) => 0 <= v.i && v.i <= v.n;
const SCAN: LoopSetup<VO> = {
  statesAll: voStates,
  P: (v) => v.i === 0 && v.ok,
  cond: (v) => v.ok && v.i < v.n,
  body: (v) => ({ ...v, ok: v.a[v.i] < 0 ? false : v.ok, i: v.i + 1 }),
  Q: (v) => v.ok === noNegIn(v, v.n),
};
const SCAN_CANDIDATES: Candidates<VO> = {
  a: (v) => inO(v) && v.ok === noNegIn(v, v.i),
  b: (v) => inO(v) && implies(v.ok, noNegIn(v, v.i)),
  c: (v) => inO(v) && v.ok === noNegIn(v, v.n),
  d: (v) => inO(v) && v.ok,
  e: (v) => inO(v) && v.ok && noNegIn(v, v.i),
  f: (v) => inO(v) && implies(v.ok, noNegIn(v, v.n)),
};
for (const [label, I] of Object.entries(SCAN_CANDIDATES)) agree("zmock-q4", label, checks({ ...SCAN, I }).join(""));

// Q5: every LazySet reachable in up to 7 calls of add, remove (1 or 2) and purge, against the set it should hold.
type LS = { items: number[]; live: boolean[]; set: number[] };
const lazySets: LS[] = [];
const holds = (s: LS, x: number) => s.items.some((v, i) => v === x && s.live[i]);
const walkLazy = (s: LS, depth: number) => {
  lazySets.push(s);
  if (depth === 7) return;
  for (const x of [1, 2]) {
    walkLazy(holds(s, x) ? s : { items: [...s.items, x], live: [...s.live, true], set: s.set.includes(x) ? s.set : [...s.set, x] }, depth + 1);
    walkLazy({ items: s.items, live: s.live.map((l, i) => (s.items[i] === x ? false : l)), set: s.set.filter((v) => v !== x) }, depth + 1);
  }
  walkLazy({ items: s.items.filter((_, i) => s.live[i]), live: s.live.filter((l) => l), set: s.set }, depth + 1);
};
walkLazy({ items: [], live: [], set: [] }, 0);
const LAZY_CLAIMS: Record<string, (s: LS) => boolean> = {
  a: (s) => new Set(s.items).size === s.items.length,
  b: (s) => s.items.length === s.live.length,
  c: (s) => s.items.every((v, i) => s.live[i] || s.items.slice(i + 1).includes(v)),
  d: (s) => s.items.every((v, i) => s.items.every((w, j) => i === j || v !== w || !s.live[i] || !s.live[j])),
  e: (s) => s.items.every((v, i) => s.items.every((w, j) => !(i < j && v === w) || !s.live[i])),
};
for (const [label, claim] of Object.entries(LAZY_CLAIMS)) agree("zmock-q5", label, lazySets.every(claim) ? "T" : "F");
const asSet = (l: number[]) => [...new Set(l)].sort().join();
const LAZY_AFS: Record<string, (s: LS) => number[]> = {
  A: (s) => s.items,
  B: (s) => s.items.filter((_, i) => s.live[i]),
  C: (s) => s.items.filter((_, i) => !s.live[i]),
  D: (s) => s.items.filter((v) => !s.items.some((w, j) => w === v && !s.live[j])),
};
agree("zmock-q5", "f", Object.keys(LAZY_AFS).filter((k) => lazySets.every((s) => asSet(LAZY_AFS[k](s)) === asSet(s.set))).join(""));

// Q6: each method as a precondition and the outcomes it allows, on playlists of up to 2 songs from "a", "b", locked
// or not. An outcome is what the call returns or throws plus the playlist it leaves. A subclass is a behavioral subtype
// when, on every state it can be in, every call Playlist allows is allowed with only outcomes Playlist allows, and no
// method of its own (new ones included) changes a locked playlist: Playlist's class-wide promise.
type PL = { songs: string[]; locked: boolean };
type PLCall = { method: string; arg: number | string | null };
type PLSpec = { pre: (p: PL, c: PLCall) => boolean; post: (p: PL, c: PLCall) => string[] };
const plStates: PL[] = [];
for (const songs of [[], ["a"], ["b"], ["a", "a"], ["a", "b"], ["b", "a"], ["b", "b"]]) for (const locked of [false, true]) plStates.push({ songs, locked });
const plCalls: PLCall[] = [
  { method: "isLocked", arg: null }, { method: "size", arg: null }, { method: "unlock", arg: null },
  ...[-1, 0, 1, 2].flatMap((i): PLCall[] => [{ method: "get", arg: i }, { method: "removeAt", arg: i }]),
  ...["a", "b", null].map((s): PLCall => ({ method: "add", arg: s })),
];
const leaves = (p: PL, ret: unknown = null) => `${JSON.stringify(ret)} ${JSON.stringify(p)}`;
const LOCKED = (p: PL) => `"LockedException" ${JSON.stringify(p)}`;
const idx = (p: PL, c: PLCall) => 0 <= Number(c.arg) && Number(c.arg) < p.songs.length;
const PLAYLIST: Record<string, PLSpec> = {
  isLocked: { pre: () => true, post: (p) => [leaves(p, p.locked)] },
  size: { pre: () => true, post: (p) => [leaves(p, p.songs.length)] },
  get: { pre: idx, post: (p, c) => [leaves(p, p.songs[Number(c.arg)])] },
  add: { pre: (_p, c) => c.arg !== null, post: (p, c) => [p.locked ? LOCKED(p) : leaves({ ...p, songs: [...p.songs, String(c.arg)] })] },
  removeAt: { pre: idx, post: (p, c) => [p.locked ? LOCKED(p) : leaves({ ...p, songs: p.songs.filter((_, j) => j !== Number(c.arg)) })] },
};
const PLAYLIST_SUBS: Record<string, { states: (p: PL) => boolean; methods: Record<string, PLSpec> }> = {
  a: { states: (p) => !p.locked, methods: { // OpenPlaylist: never locked
    isLocked: { pre: () => true, post: (p) => [leaves(p, false)] },
    add: { pre: (_p, c) => c.arg !== null, post: (p, c) => [leaves({ ...p, songs: [...p.songs, String(c.arg)] })] } } },
  b: { states: () => true, methods: { // QuietPlaylist
    add: { pre: (_p, c) => c.arg !== null, post: (p, c) => [leaves(p.locked ? p : { ...p, songs: [...p.songs, String(c.arg)] })] } } },
  c: { states: () => true, methods: { // PeekPlaylist
    get: { pre: (_p, c) => 0 <= Number(c.arg), post: (p, c) => [leaves(p, p.songs[Number(c.arg)] ?? null)] } } },
  d: { states: () => true, methods: { // KeepOnePlaylist
    removeAt: { pre: idx, post: (p, c) => [p.locked ? LOCKED(p) : leaves(p.songs.length === 1 ? p : { ...p, songs: p.songs.filter((_, j) => j !== Number(c.arg)) })] } } },
  e: { states: () => true, methods: { // UnlockablePlaylist
    unlock: { pre: () => true, post: (p) => [leaves({ ...p, locked: false })] } } },
  f: { states: () => true, methods: { // NoRepeatPlaylist
    add: { pre: (p, c) => c.arg !== null && !p.songs.includes(String(c.arg)), post: (p, c) => [p.locked ? LOCKED(p) : leaves({ ...p, songs: [...p.songs, String(c.arg)] })] } } },
};
for (const [label, sub] of Object.entries(PLAYLIST_SUBS)) {
  const methods = { ...PLAYLIST, ...sub.methods };
  let ok = true;
  for (const p of plStates.filter(sub.states)) for (const c of plCalls) {
    const sup = PLAYLIST[c.method], mine = methods[c.method];
    if (sup && sup.pre(p, c) && (!mine.pre(p, c) || !mine.post(p, c).every((o) => sup.post(p, c).includes(o)))) ok = false;
    if (mine && p.locked && mine.pre(p, c) && mine.post(p, c).some((o) => !o.endsWith(` ${JSON.stringify(p)}`))) ok = false;
  }
  agree("zmock-q6", label, yn(ok));
}

// Q7: every duration with min in 0..3 and sec in 0..150, each made twice, as two objects with their own identity hash codes.
type Du = { min: number; sec: number; identity: number };
const durations: Du[] = [];
for (let min = 0; min <= 3; min++) for (let sec = 0; sec <= 150; sec++) for (let k = 0; k < 2; k++) durations.push({ min, sec, identity: durations.length });
const DU_EQ: ((p: Du, q: Du) => boolean)[] = [
  (p, q) => p.min === q.min && p.sec === q.sec,
  (p, q) => 60 * p.min + p.sec === 60 * q.min + q.sec,
  (p, q) => p.sec % 60 === q.sec % 60,
];
const DU_HASHES: Record<string, (p: Du) => number> = {
  a: (p) => 60 * p.min + p.sec,
  b: (p) => p.identity,
  c: (p) => (60 * p.min + p.sec) % 60,
  d: (p) => p.min,
};
for (const [label, h] of Object.entries(DU_HASHES)) {
  agree("zmock-q7", label, DU_EQ.map((eq) => yn(durations.every((p) => durations.every((q) => !eq(p, q) || h(p) === h(q))))).join(""));
}

// Q8: zeroDigits, traced; allowed inputs are 0 < n.
function traceZeroDigits([n0]: number[]) {
  const hit = new Set<string>(["stmt int z = 0", "stmt return z"]);
  let n = n0, passes = 0;
  while (true) {
    if (!(n > 0)) { hit.add("branch while false"); break; }
    hit.add("branch while true"); passes++;
    if (n % 10 === 0) { hit.add("branch if true"); hit.add("stmt z = z + 1"); } else hit.add("branch if false");
    n = Math.trunc(n / 10); hit.add("stmt n = n / 10");
  }
  hit.add(loopCount(passes));
  return hit;
}
const ZERO_SUITES: Record<string, number[]> = { a: [7], b: [10], c: [5, 23], d: [3, 100] };
for (const [label, suite] of Object.entries(ZERO_SUITES)) agree("zmock-q8", label, coverage(traceZeroDigits, halvingInputs, suite.map((n) => [n])));

/* ------------------------------------------------ 8. the fourth extra mock by brute force */
// Q2: removeNeg, each spec as a precondition and the outcomes it allows (the list it leaves, or "throw" with the list
// unchanged), over every list of up to 3 values from -2..1. The outcomes tried are every subsequence of the list.
type NegSpec = { pre: (l: number[]) => boolean; ok: (l: number[], r: number[] | "throw") => boolean };
const negLists: number[][] = [[]];
for (let len = 1; len <= 3; len++) for (const l of negLists.filter((x) => x.length === len - 1)) for (const v of [-2, -1, 0, 1]) negLists.push([...l, v]);
const subsequences = (l: number[]) => upTo(1 << l.length).map((mask) => l.filter((_, j) => mask & (1 << j)));
const sameList = (r: number[] | "throw", l: number[]) => r !== "throw" && r.join() === l.join();
const negs = (l: number[]) => l.filter((v) => v < 0).length;
const dropFirstNeg = (l: number[]) => { const j = l.findIndex((v) => v < 0); return l.filter((_, k) => k !== j); };
const dropAllNeg = (l: number[]) => l.filter((v) => v >= 0);
const NEG_SPECS: Record<string, NegSpec> = {
  A: { pre: (l) => negs(l) <= 1, ok: (l, r) => sameList(r, dropAllNeg(l)) }, // at most one: removing it is removing all
  B: { pre: (l) => negs(l) >= 1, ok: (l, r) => sameList(r, dropFirstNeg(l)) },
  C: { pre: () => true, ok: (l, r) => sameList(r, dropAllNeg(l)) },
  D: { pre: () => true, ok: (l, r) => (negs(l) === 0 ? r === "throw" : sameList(r, dropFirstNeg(l))) },
};
const negAtLeast = (s1: NegSpec, s2: NegSpec) => negLists.every((l) => !s2.pre(l) ||
  (s1.pre(l) && [...subsequences(l), "throw" as const].every((r) => !s1.ok(l, r) || s2.ok(l, r))));
const negStrength = (a: string, b: string) => {
  const ab = negAtLeast(NEG_SPECS[a], NEG_SPECS[b]), ba = negAtLeast(NEG_SPECS[b], NEG_SPECS[a]);
  return ab && ba ? "same" : ab ? "S" : ba ? "W" : "I";
};
for (const [label, pair] of Object.entries({ a: "AC", b: "AB", c: "DB", d: "AD", e: "BC", f: "CD" })) agree("vmock-q2", label, negStrength(pair[0], pair[1]));

// Q3: the triples. Java's int / rounds toward zero, as Math.trunc does.
const VMOCK_TRIPLES: Record<string, Triple> = {
  a: [(s) => s.x === 2 * s.y, (s) => { s.y = s.y + 1; s.x = s.x + 1; }, (s) => s.x === 2 * s.y - 1],
  b: [(s) => s.x === 0 || s.x === 1, (s) => { if (s.x === 0) s.x = 1; if (s.x === 1) s.x = 0; }, (s) => s.x === 1],
  c: [() => true, (s) => { s.y = Math.trunc(s.x / 2); }, (s) => 2 * s.y <= s.x],
  d: [(s) => s.x !== s.y, (s) => { if (s.x < s.y) { s.z = s.x; s.x = s.y; s.y = s.z; } }, (s) => s.x > s.y],
  e: [(s) => s.x > 0, (s) => loops(s, (t) => t.x > 0, (t) => { t.y = t.x; t.x = t.y - t.x; }), () => false],
  f: [() => true, (s) => { if (s.x < 0) return loops(s, (t) => t.x < 0, (t) => { t.x -= 1; }); s.y = s.x; }, (s) => 0 <= s.y],
};
for (const [label, t] of Object.entries(VMOCK_TRIPLES)) agree("vmock-q3", label, validTriple(t));

// Q4: all elements equal, over nonempty arrays of up to 4 values from -1..1, every i in -1..n+2 and both flags.
type VE = { a: number[]; n: number; i: number; same: boolean };
const veStates: VE[] = [];
for (const a of arrays) for (const extra of [null, -1, 0, 1]) {
  const arr = extra === null ? a : [...a, extra];
  if (!arr.length) continue;
  for (let i = -1; i <= arr.length + 2; i++) for (const same of [false, true]) veStates.push({ a: arr, n: arr.length, i, same });
}
const allEqual = (a: number[], r = a.length) => a.slice(0, r).every((v) => v === a[0]);
const inE = (v: VE) => 1 <= v.i && v.i <= v.n;
const ALL_EQUAL: LoopSetup<VE> = {
  statesAll: veStates,
  P: (v) => v.i === 1 && v.same,
  cond: (v) => v.i < v.n,
  body: (v) => ({ ...v, same: v.a[v.i] !== v.a[v.i - 1] ? false : v.same, i: v.i + 1 }),
  Q: (v) => v.same === allEqual(v.a),
};
const ALL_EQUAL_CANDIDATES: Candidates<VE> = {
  a: (v) => inE(v) && v.same === allEqual(v.a, v.i),
  b: (v) => inE(v) && !v.same && !allEqual(v.a, v.i),
  c: (v) => inE(v) && (!v.same || allEqual(v.a, v.i)),
  d: (v) => inE(v) && (!allEqual(v.a, v.i) || v.same),
  e: (v) => 1 <= v.i && v.i < v.n && v.same === allEqual(v.a, v.i),
  f: (v) => inE(v) && v.same && allEqual(v.a, v.i),
};
for (const [label, I] of Object.entries(ALL_EQUAL_CANDIDATES)) agree("vmock-q4", label, checks({ ...ALL_EQUAL, I }).join(""));

// Q5: every RunList reachable in up to 6 calls of append('a' or 'b'), removeLast (when not empty) and appendAll (of
// itself, or of any list reachable in up to 2 calls), against the list of chars it should hold.
type RL = { chars: string[]; counts: number[]; list: string };
const rlAppend = (s: RL, ch: string): RL => {
  const last = s.chars.length - 1;
  if (last >= 0 && s.chars[last] === ch) return { chars: s.chars, counts: s.counts.map((k, j) => (j === last ? k + 1 : k)), list: s.list + ch };
  return { chars: [...s.chars, ch], counts: [...s.counts, 1], list: s.list + ch };
};
const rlRemoveLast = (s: RL): RL => {
  const last = s.counts.length - 1, counts = s.counts.map((k, j) => (j === last ? k - 1 : k));
  const list = s.list.slice(0, -1);
  return counts[last] === 0 ? { chars: s.chars.slice(0, last), counts: counts.slice(0, last), list } : { chars: s.chars, counts, list };
};
const rlAppendAll = (s: RL, o: RL): RL => ({ chars: [...s.chars, ...o.chars], counts: [...s.counts, ...o.counts], list: s.list + o.list });
const rlWalk = (start: RL, depth: number, others: RL[], out: RL[]) => {
  const go = (s: RL, d: number) => {
    out.push(s);
    if (d === depth) return;
    for (const ch of ["a", "b"]) go(rlAppend(s, ch), d + 1);
    if (s.list.length) go(rlRemoveLast(s), d + 1);
    for (const o of [s, ...others]) go(rlAppendAll(s, o), d + 1);
  };
  go(start, 0);
  return out;
};
const rlEmpty: RL = { chars: [], counts: [], list: "" };
const rlSmall = rlWalk(rlEmpty, 2, [], []);
const runLists = rlWalk(rlEmpty, 5, rlSmall, []);
const RUN_CLAIMS: Record<string, (s: RL) => boolean> = {
  a: (s) => s.chars.length === s.counts.length,
  b: (s) => s.counts.some((k) => k >= 1),
  c: (s) => s.counts.every((k) => k >= 1),
  d: (s) => s.chars.every((ch, k) => k === 0 || s.chars[k - 1] !== ch),
  e: (s) => s.counts.reduce((x, y) => x + y, 0) >= s.chars.length,
};
for (const [label, claim] of Object.entries(RUN_CLAIMS)) agree("vmock-q5", label, runLists.every(claim) ? "T" : "F");
const spell = (s: RL, order: number[]) => order.map((k) => s.chars[k].repeat(s.counts[k])).join("");
const RUN_AFS: Record<string, (s: RL) => string> = {
  A: (s) => s.chars.join(""),
  B: (s) => spell(s, upTo(s.chars.length)),
  C: (s) => spell(s, upTo(s.chars.length).reverse()),
  D: (s) => [...new Set(s.chars)].map((ch) => ch.repeat(s.counts.filter((_, k) => s.chars[k] === ch).reduce((x, y) => x + y, 0))).join(""),
};
agree("vmock-q5", "f", Object.keys(RUN_AFS).filter((k) => runLists.every((s) => RUN_AFS[k](s) === s.list)).join(""));
// get(i), as written, returns the i-th char of the list on every reachable state
const rlGet = (s: RL, i0: number) => { let i = i0, k = 0; while (i >= s.counts[k]) { i -= s.counts[k]; k++; } return s.chars[k]; };
if (!runLists.every((s) => [...s.list].every((ch, i) => rlGet(s, i) === ch))) fail("vmock-q5: RunList.get does not return the list's chars");

// Q6: each method as a precondition and the outcomes it allows, on reserved and public shelves of capacity 1 to 3
// holding up to 2 books, each light or heavy. An outcome is what the call returns, or the exception it throws, plus
// the shelf it leaves. A subclass is a behavioral subtype when, on every state it can be in, every call Shelf allows is
// allowed with only outcomes Shelf allows, and every outcome of every method it has (new ones included) keeps Shelf's
// class-wide promises: the capacity never changes, and the shelf never holds more than its capacity.
type SH = { books: string[]; cap: number; reserved: boolean };
type SHCall = { method: string; arg: string | null };
type SHOutcome = { ret: unknown; after: SH };
type SHSpec = { pre: (p: SH, c: SHCall) => boolean; post: (p: SH, c: SHCall) => SHOutcome[] };
const LIGHT = "light", HEAVY = "heavy";
const shStates: SH[] = [];
for (const books of [[], [LIGHT], [HEAVY], [LIGHT, LIGHT], [LIGHT, HEAVY], [HEAVY, LIGHT], [HEAVY, HEAVY]])
  for (const cap of [1, 2, 3]) for (const reserved of [false, true]) shStates.push({ books, cap, reserved });
const shCalls: SHCall[] = [
  ...["titles", "capacity", "size", "take", "puts"].map((method) => ({ method, arg: null })),
  ...[LIGHT, HEAVY, null].map((arg) => ({ method: "put", arg })),
];
const shOut = (ret: unknown, after: SH): SHOutcome[] => [{ ret, after }];
const thrown = (name: string) => ({ throws: name });
const putEnd = (p: SH, c: SHCall) => p.books.length < p.cap ? shOut(true, { ...p, books: [...p.books, String(c.arg)] }) : shOut(false, p);
const takeLast = (p: SH) => shOut(p.books.at(-1), { ...p, books: p.books.slice(0, -1) });
const SHELF: Record<string, SHSpec> = {
  titles: { pre: () => true, post: (p) => (p.reserved ? shOut(thrown("ReservedException"), p) : shOut([...p.books], p)) },
  capacity: { pre: () => true, post: (p) => shOut(p.cap, p) },
  size: { pre: () => true, post: (p) => shOut(p.books.length, p) },
  put: { pre: (_p, c) => c.arg !== null, post: putEnd },
  take: { pre: (p) => p.books.length > 0, post: takeLast },
};
const fits = (p: SH) => p.books.length <= p.cap;
const SHELF_SUBS: Record<string, { states: (p: SH) => boolean; methods: Record<string, SHSpec> }> = {
  a: { states: (p) => fits(p) && !p.reserved, methods: { // PublicShelf: never reserved, so titles never throws
    titles: { pre: () => true, post: (p) => shOut([...p.books], p) } } },
  b: { states: fits, methods: { // StrictShelf
    put: { pre: (p, c) => c.arg !== null && p.books.length < p.cap, post: (p, c) => shOut(true, { ...p, books: [...p.books, String(c.arg)] }) } } },
  c: { states: fits, methods: { // CountingShelf: the count is its own state, so puts() only reads
    put: { pre: (_p, c) => c.arg !== null, post: putEnd },
    puts: { pre: () => true, post: (p) => shOut("count", p) } } },
  d: { states: (p) => p.cap === p.books.length + 1, methods: { // EndlessShelf
    capacity: { pre: () => true, post: (p) => shOut(p.books.length + 1, p) },
    put: { pre: (_p, c) => c.arg !== null, post: (p, c) => shOut(true, { ...p, books: [...p.books, String(c.arg)], cap: p.books.length + 2 }) },
    take: { pre: (p) => p.books.length > 0, post: (p) => shOut(p.books.at(-1), { ...p, books: p.books.slice(0, -1), cap: p.books.length }) } } },
  e: { states: fits, methods: { // WeightLimitedShelf: an unchecked TooHeavyException on a heavy book
    put: { pre: (_p, c) => c.arg !== null, post: (p, c) => (c.arg === HEAVY ? shOut(thrown("TooHeavyException"), p) : putEnd(p, c)) } } },
  f: { states: fits, methods: { // TolerantShelf
    take: { pre: () => true, post: (p) => (p.books.length ? takeLast(p) : shOut(null, p)) } } },
};
const sameOutcome = (x: SHOutcome, y: SHOutcome) => JSON.stringify(x) === JSON.stringify(y);
for (const [label, sub] of Object.entries(SHELF_SUBS)) {
  const methods: Record<string, SHSpec> = { ...SHELF, ...sub.methods };
  let ok = true;
  for (const p of shStates.filter(sub.states)) for (const c of shCalls) {
    const sup = SHELF[c.method], mine = methods[c.method];
    if (sup && sup.pre(p, c) && (!mine.pre(p, c) || !mine.post(p, c).every((o) => sup.post(p, c).some((s) => sameOutcome(o, s))))) ok = false;
    if (mine && mine.pre(p, c) && mine.post(p, c).some((o) => o.after.cap !== p.cap || o.after.books.length > o.after.cap)) ok = false;
  }
  agree("vmock-q6", label, yn(ok));
}

// Q7: every domino with ends in 0..6.
type Dom = { left: number; right: number };
const dominoes: Dom[] = upTo(7).flatMap((left) => upTo(7).map((right) => ({ left, right })));
const DOM_EQ: ((p: Dom, q: Dom) => boolean)[] = [
  (p, q) => p.left === q.left,
  (p, q) => (p.left === q.left && p.right === q.right) || (p.left === q.right && p.right === q.left),
  (p, q) => p.left + p.right === q.left + q.right,
];
const DOM_HASHES: Record<string, (p: Dom) => number> = {
  a: (p) => p.left + p.right,
  b: (p) => 7 * p.left + p.right,
  c: (p) => p.left,
  d: (p) => Math.max(p.left, p.right),
};
for (const [label, h] of Object.entries(DOM_HASHES)) {
  agree("vmock-q7", label, DOM_EQ.map((eq) => yn(dominoes.every((p) => dominoes.every((q) => !eq(p, q) || h(p) === h(q))))).join(""));
}

// Q8: oddDigits, traced; allowed inputs are 0 <= n. while (true) only ever takes its true branch, so its false branch
// is never reachable, and neither is a run of zero passes.
function traceOddDigits([n0]: number[]) {
  const hit = new Set<string>(["stmt int odd = 0", "stmt return odd"]);
  let n = n0, passes = 0;
  while (true) {
    hit.add("branch while true"); passes++;
    if (n % 2 === 1) { hit.add("branch if odd true"); hit.add("stmt odd = odd + 1"); } else hit.add("branch if odd false");
    n = Math.trunc(n / 10); hit.add("stmt n = n / 10");
    if (n === 0) { hit.add("branch if zero true"); hit.add("stmt break"); break; }
    hit.add("branch if zero false");
  }
  hit.add(loopCount(passes));
  return hit;
}
const oddInputs = upTo(5000).map((n) => [n]);
const ODD_SUITES: Record<string, number[]> = { a: [0, 3], b: [24, 10], c: [5, 13, 777], d: [0, 12, 35] };
for (const [label, suite] of Object.entries(ODD_SUITES)) agree("vmock-q8", label, coverage(traceOddDigits, oddInputs, suite.map((n) => [n])));

const fromCourse = official.size - [EXTRA_MOCK, EXTRA_MOCK_2, EXTRA_MOCK_3, EXTRA_MOCK_4].reduce((n, e) => n + (examItems.get(e.name) ?? 0), 0);
console.log(`${fromCourse} items' keys match the course's answers: the practice units, the 26au midterm's official key (${examItems.get(MIDTERM.name)} items) and the mock's key (${examItems.get(MOCK.name)} items)`);
console.log(`brute force agrees with every key it rechecks: the 26au midterm ${bruteChecked.get("exam")} items, the course's mock ${bruteChecked.get("mock")}, extra mock 1 ${bruteChecked.get("xmock")} of its ${examItems.get(EXTRA_MOCK.name)}, extra mock 2 ${bruteChecked.get("ymock")} of its ${examItems.get(EXTRA_MOCK_2.name)}, extra mock 3 ${bruteChecked.get("zmock")} of its ${examItems.get(EXTRA_MOCK_3.name)}, extra mock 4 ${bruteChecked.get("vmock")} of its ${examItems.get(EXTRA_MOCK_4.name)}`);
console.log(`${triplesChecked} Hoare triples and ${loopChecks} loop candidates of the practice units rechecked by brute force`);
if (failures) { console.log(`${failures} failure(s)`); process.exit(1); }
console.log("all good");
