// Checks site/cse331/midterm/index.html against the course's official answers.
//  1. Every answer box's key equals the course's answer table, item by item, and no item is missing.
//  2. The Hoare triples and loop checks are rechecked by brute force over small states.
// Run: bun checks/cse331/midterm/verify.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, UNITS, parseUnit } from "./units.ts";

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

console.log(`${official.size} items' keys match the course's answer tables`);
console.log(`${triplesChecked} Hoare triples and ${loopChecks} loop candidates rechecked by brute force`);
if (failures) { console.log(`${failures} failure(s)`); process.exit(1); }
console.log("all good");
