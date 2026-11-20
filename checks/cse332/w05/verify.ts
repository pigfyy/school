// Ground truth for every computed answer on site/cse332/w05/.
// 1. Independent implementations written here (not shared with sim.ts): the lectures' insertion sort, in-place heap
//    sort, merge sort, partition and quicksort, Section 5's selection sort, bucket and radix sort, and the hash tables.
//    Every stepper and picture on the page is replayed against them state by state, and every narrated comparison,
//    swap, count and landing index is rechecked.
// 2. The code the steppers show is run (translated line by line to JS) on edge cases and random arrays.
// 3. Every auto-graded key in the page has an expected value here and is graded correct; every misconception value is
//    graded wrong and has a message; every multiple-choice item has exactly one right option.
import { readFileSync } from "node:fs";
import { Grader as G } from "../../../site/core/grader.ts";
import { Cse332W5Sim as Sim } from "../../../site/cse332/w05/sim.ts";
import type { AnswerType, MisconTable } from "../../../site/core/grader.ts";
import type { HashMode, Slot } from "../../../site/core/content.ts";
import type { Decision, Order } from "../../../site/cse332/w05/sim.ts";
const here = new URL(".", import.meta.url).pathname;
const html = readFileSync(`${here}../../../site/cse332/w05/index.html`, "utf8");
const weekJs = readFileSync(`${here}../../../site/cse332/w05/week.ts`, "utf8");

let pass = 0, fail = 0;
const ok = (cond: unknown, msg: string) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}='([^']*)'|\\s${name}="([^"]*)"`).exec(tag); return m ? (m[1] ?? m[2]).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : null; };
const has = (s: string, why: string) => ok(html.includes(s), `page says "${s}" (${why})`);
const V = (t: string) => parseInt(t, 10);
const toks = (s: string) => s.trim().split(/\s+/);
const sp = (a: (string | number)[]) => a.join(" ");
const yn = (b: boolean) => (b ? "yes" : "no");
let seed = 5332;
const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
const randArr = (n: number, max: number) => Array.from({ length: n }, () => String(rnd(max)));
const tagged = (a: string[]) => a.map((x, i) => `${x}#${i}`); // a value with its input position, to test stability
const isSorted = (a: string[]) => a.every((x: string, i: number) => i === 0 || V(a[i - 1]) <= V(x));
const stableSorted = (a: string[]) => isSorted(a) && a.every((x: string, i: number) => i === 0 || V(a[i - 1]) < V(x) || +a[i - 1].split("#")[1] < +x.split("#")[1]);

/* ---------------------------------------------------------------- 1. independent sorts, one state per unit */
function insTrace(arr: string[]) { // after each i: the array, the swaps and where the item landed
  const a = arr.slice(), out = [];
  for (let i = 1; i < a.length; i++) {
    let j = i, sw = 0;
    while (j > 0 && V(a[j]) < V(a[j - 1])) { const t = a[j]; a[j] = a[j - 1]; a[j - 1] = t; j--; sw++; }
    out.push({ i, a: a.slice(), swaps: sw, at: j, cmps: sw + (j > 0 ? 1 : 0) });
  }
  return out;
}
const pdown = (a: string[], k: number, n: number) => { for (;;) { const l = 2 * k + 1, r = l + 1; let m = k; if (l < n && V(a[l]) > V(a[m])) m = l; if (r < n && V(a[r]) > V(a[m])) m = r; if (m === k) return; [a[k], a[m]] = [a[m], a[k]]; k = m; } };
const floyd = (arr: string[]) => { const a = arr.slice(); for (let i = a.length - 1; i >= 0; i--) pdown(a, i, a.length); return a; };
const heapOk = (a: string[], n = a.length) => a.slice(0, n).every((x: string, c: number) => c === 0 || V(a[(c - 1) >> 1]) >= V(x));
function heapTrace(arr: string[]) { const a = floyd(arr), out: { i?: number; a: string[] }[] = [{ a: a.slice() }]; for (let i = a.length - 1; i >= 1; i--) { [a[0], a[i]] = [a[i], a[0]]; pdown(a, 0, i); out.push({ i, a: a.slice() }); } return out; }
function mergeTrace(arr: string[]) {
  const a = arr.slice(), out: { lo: number; mid: number; hi: number; a: string[]; cmps: number; }[] = [];
  const ms = (lo: number, hi: number) => {
    if (lo >= hi) return;
    const mid = (lo + hi) >> 1;
    ms(lo, mid); ms(mid + 1, hi);
    const m = []; let l = lo, r = mid + 1, c = 0;
    while (l <= mid && r <= hi) { c++; m.push(V(a[l]) <= V(a[r]) ? a[l++] : a[r++]); }
    while (l <= mid) m.push(a[l++]);
    while (r <= hi) m.push(a[r++]);
    m.forEach((x, k) => { a[lo + k] = x; });
    out.push({ lo, mid, hi, a: a.slice(), cmps: c });
  };
  ms(0, a.length - 1);
  return out;
}
// the lecture's partition, one state per loop pass, then the placement
function partTrace(a: string[], lo: number, hi: number) {
  const p = a[lo], states = [];
  let b = lo + 1, e = hi, c = 0;
  while (b < e) { c++; if (V(a[b]) < V(p)) b++; else { [a[b], a[e]] = [a[e], a[b]]; e--; } states.push({ a: a.slice(), b, e }); }
  c++;
  const at = V(a[b]) < V(p) ? b : b - 1;
  [a[lo], a[at]] = [a[at], a[lo]];
  states.push({ a: a.slice(), b, e, at, meet: b, kase: V(states.length ? a[b] : a[b]) });
  return { states, at, cmps: c, meet: b };
}
function quickTrace(arr: string[]) { const a = arr.slice(), out: { lo: number; hi: number; p: string; at: number; a: string[]; cmps: number; }[] = []; const qs = (lo: number, hi: number) => { if (lo >= hi) return; const p = a[lo], r = partTrace(a, lo, hi); out.push({ lo, hi, p, at: r.at, a: a.slice(), cmps: r.cmps }); qs(lo, r.at - 1); qs(r.at + 1, hi); }; qs(0, a.length - 1); return out; }
function selTrace(arr: string[]) { const a = arr.slice(), out = []; for (let i = 0; i < a.length - 1; i++) { let m = i; for (let j = i + 1; j < a.length; j++) if (V(a[j]) < V(a[m])) m = j; [a[i], a[m]] = [a[m], a[i]]; out.push({ i, m, a: a.slice(), cmps: a.length - 1 - i }); } return out; }
const bucketOut = (arr: string[], k: number, key = V) => { const b = Array.from({ length: k }, (): string[] => []); arr.forEach((x: string) => b[key(x)].push(x)); return { b, out: b.flat() }; };
function radixTrace(arr: string[]) { let a = arr.slice(); const out = [], max = Math.max(...a.map(V)); for (let pl = 1; pl <= Math.max(1, max); pl *= 10) { const r = bucketOut(a, 10, (x) => Math.floor(V(x) / pl) % 10); out.push({ place: pl, b: r.b, a: r.out }); a = r.out; } return out; }

/* ---------------------------------------------------------------- narration checks, shared */
// "x < y is true", "x ≤ y is false"
function checkCmps(tag: string, say: string) {
  for (const m of say.matchAll(/(\d+) (<|≤) (\d+) is (true|false)/g)) ok((m[2] === "<" ? +m[1] < +m[3] : +m[1] <= +m[3]) === (m[4] === "true"), `${tag}: "${m[0]}"`);
}
// "swap a[4] = 12 and a[11] = 11" against the array before the step
function checkSwaps(tag: string, say: string, prev: string[]) {
  for (const m of say.matchAll(/swap a\[(\d+)\] = (\w+) and a\[(\d+)\] = (\w+)/g)) ok(prev[+m[1]] === m[2] && prev[+m[3]] === m[4], `${tag}: "${m[0]}" (array was ${sp(prev)})`);
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

/* ---------------------------------------------------------------- 2. every stepper and picture on the page */
const sortTags = [...html.matchAll(/<div class="(?:panel sort-step|sort-pic)"[^>]*>/g)].map((m) => m[0]);
ok(sortTags.length >= 40, `${sortTags.length} sort steppers and pictures`);
const checked = new Set();
function checkScenario(sort: string, arr: string, extra: { from?: string | number | null; k?: string | number | null } = {}) {
  const key = `${sort}|${arr}|${extra.from || ""}|${extra.k || ""}`;
  if (checked.has(key)) return;
  checked.add(key);
  const a = toks(arr), tag = `${sort} ${arr}`;
  ok(a.length <= 12 && a.every((x: string) => /^\d+[a-z]?$/.test(x)), `${tag}: at most 12 small keys`);
  if (sort === "array") return;
  if (sort === "insertion") {
    const from = Number(extra.from || 1), st = Sim.insertionSteps(arr, from), tr = insTrace(a).filter((x) => x.i >= from);
    ok(st.length === tr.length + 1, `${tag}: one step per insertion from i = ${from}`);
    ok(sp(st[0].a) === sp(a) && insTrace(a).filter((x) => x.i < from).every((x) => x.swaps === 0), `${tag}: starts at the input, and the skipped insertions move nothing`);
    if (from > 1) ok(st[0].say.includes(`The first ${from} items, ${sp(a.slice(0, from))}, are already in order: i = 1 to ${from - 1} each made one comparison and no swaps.`), `${tag}: skip narrated`);
    tr.forEach((x, k) => {
      const s = st[k + 1], prev = st[k].a, t = `${tag} step ${k + 1}`;
      ok(sp(s.a) === sp(x.a) && s.at === x.at && s.swaps === x.swaps, `${t}: ${sp(s.a)} vs ${sp(x.a)}`);
      checkCmps(t, s.say);
      const run = /(\d+) < ([\d, and]+): (\d+) swaps?/.exec(s.say);
      const passed = prev.slice(x.at, x.i).reverse().map(V);
      if (x.swaps) ok(run && run[2].split(/, | and /).map(Number).join() === passed.join() && +run[3] === x.swaps && passed.every((y: number) => +run[1] < y), `${t}: "${run && run[0]}" lists the ${x.swaps} larger items passed`);
      else ok(!run, `${t}: no swaps claimed`);
      ok(s.say.includes(`${x.at > 0 ? `${V(prev[x.i])} < ${V(x.a[x.at - 1])} is false: stop` : "j = 0 stops the loop"}`), `${t}: the loop's last test`);
      ok(s.say.includes(`at index ${x.at}. The sorted prefix is a[0..${x.i}].`) && s.say.startsWith(`i = ${x.i}: insert ${prev[x.i]}.`), `${t}: landing`);
      ok(s.line.join() === (x.swaps ? "1,2,3,4" : "1,2"), `${t}: highlights ${x.swaps ? "the loop and swap" : "the test"}`);
    });
  } else if (sort === "heap") {
    const st = Sim.heapSteps(arr), tr = heapTrace(a);
    ok(st.length === tr.length && st.every((s, k) => sp(s.a) === sp(tr[k].a)), `${tag}: every state matches (${st.map((s) => sp(s.a)).join(" | ")})`);
    ok(heapOk(st[0].a) && st[0].say.includes(heapOk(a) ? `${sp(a)} is already a max heap` : `into the max heap ${sp(tr[0].a)}`), `${tag}: buildHeap narrated`);
    st.slice(1).forEach((s, k: number) => {
      const prev = st[k].a, i = a.length - 1 - k, t = `${tag} extract ${k + 1}`;
      ok(s.size === i && heapOk(s.a, i) && isSorted(s.a.slice(i)) && s.a.slice(i).every((x: string) => s.a.slice(0, i).every((y: string) => V(y) <= V(x))), `${t}: heap a[0..${i - 1}], sorted tail`);
      ok(s.say.startsWith(`i = ${i}: swap a[0] = ${prev[0]} and a[${i}] = ${prev[i]}. ${prev[0]} is in its final place. Percolate ${prev[i]} down through a[0..${i - 1}]: `), `${t}: swap narrated`);
      checkCmps(t, s.say);
      for (const m of s.say.matchAll(/children (\d+) and (\d+), (\d+) < (\d+)/g)) ok(Math.max(+m[1], +m[2]) === +m[4], `${t}: compares with the larger child in "${m[0]}"`);
      ok(s.line.join() === "2,3,4,5", `${t}: highlights the loop body`);
    });
  } else if (sort === "merge") {
    const st = Sim.mergeSteps(arr), tr = mergeTrace(a);
    ok(st.length === tr.length + 1, `${tag}: one step per merge`);
    tr.forEach((x, k) => {
      const s = st[k + 1], t = `${tag} merge ${k + 1}`;
      ok(sp(s.a) === sp(x.a) && s.lo === x.lo && s.mid === x.mid && s.hi === x.hi && s.comparisons === x.cmps, `${t}: a[${x.lo}..${x.hi}] -> ${sp(x.a)}`);
      ok(s.say.startsWith(`low = ${x.lo}, mid = ${x.mid}, high = ${x.hi}: merge ${sp(st[k].a.slice(x.lo, x.mid + 1))} and ${sp(st[k].a.slice(x.mid + 1, x.hi + 1))}.`) && s.say.endsWith(`${plural(x.cmps, "comparison")}: ${sp(x.a.slice(x.lo, x.hi + 1))}.`), `${t}: narrated`);
      checkCmps(t, s.say);
      const now = s.blocks!.find((b) => b.state === "now");
      ok(now && now.lo === x.lo && now.hi === x.hi && sp(now.items) === sp(x.a.slice(x.lo, x.hi + 1)), `${t}: the merged block is drawn`);
      ok(s.blocks!.filter((b) => b.state !== "split").every((b) => isSorted(b.items)), `${t}: every finished block is sorted`);
    });
    ok(st[0].blocks!.every((b) => (b.lo === b.hi) === (b.state === "sorted")), `${tag}: only single items start sorted`);
  } else if (sort === "partition") {
    const st = Sim.partitionSteps(arr), tr = partTrace(a.slice(), 0, a.length - 1);
    ok(st.at(-1)!.at === tr.at && sp(st.at(-1)!.a) === sp(tr.states.at(-1)!.a), `${tag}: pivot lands at ${tr.at}`);
    const loopStates = tr.states.slice(0, -1).map((x) => sp(x.a));
    let from = 0;
    st.slice(1, -1).forEach((s, k: number) => { const j = loopStates.indexOf(sp(s.a), from); ok(j >= 0, `${tag} step ${k + 1}: a state the loop reaches`); from = Math.max(from, j); });
    const fin = st.at(-1)!, prevA = st.at(-2)!.a;
    ok(fin.say.includes(`begin and end meet at a[${tr.meet}] = ${prevA[tr.meet]}`) && fin.say.includes(`lands at index ${tr.at}`) && fin.case === (tr.at === tr.meet ? 1 : 2), `${tag}: placement narrated`);
    ok(fin.a.slice(0, tr.at).every((x: string) => V(x) < V(a[0])) && fin.a.slice(tr.at + 1).every((x: string) => V(x) >= V(a[0])), `${tag}: < pivot left, ≥ pivot right`);
    st.slice(1).forEach((s, k: number) => { checkCmps(`${tag} step ${k + 1}`, s.say); checkSwaps(`${tag} step ${k + 1}`, s.say, st[k].a); });
    const cmpsSaid = st.reduce((n: number, s) => n + [...s.say.matchAll(/ < \d+ is (true|false)/g)].length, 0);
    ok(cmpsSaid === tr.cmps && tr.cmps === a.length - 1, `${tag}: all ${tr.cmps} comparisons narrated`);
    ok(st.slice(1, -1).every((s) => s.line.join() === (s.kind === "run" ? "3,4" : "3,5")) && fin.line.join() === (fin.case === 1 ? "7" : "8"), `${tag}: highlights match each step's branch`);
    // the stepper's two-phase walk: a look never moves anything; the act after it does what the look said
    const w = Sim.partitionWalk(arr), looks = w.filter((s) => s.phase === "look");
    ok(sp(w.at(-1)!.a) === sp(fin.a) && w.at(-1)!.at === tr.at, `${tag} walk: ends where partition does`);
    ok(looks.length === tr.cmps && w.length === 2 * tr.cmps + 1, `${tag} walk: one look and one act per comparison`);
    w.forEach((s, k) => {
      if (s.phase !== "look") return;
      const t = `${tag} walk step ${k}`, next = w[k + 1], m = /(\d+) < (\d+) → (true|false)/.exec(s.badge!.text)!;
      ok(k > 0 && sp(s.a) === sp(w[k - 1].a), `${t}: nothing moves on a look`);
      ok((+m[1] < +m[2]) === (m[3] === "true") && +m[2] === V(a[0]), `${t}: ${m[0]}`);
      checkCmps(t, s.say);
      const bi = +Object.keys(s.marks!).find((i) => s.marks![+i] === "cmp")!;
      ok(V(s.a[bi]) === +m[1], `${t}: the outlined item is the one compared`);
      const swapped = next.badge!.text.startsWith("swap");
      ok(next.phase === "act" && (k === w.length - 2 ? true : swapped === (m[3] === "false")), `${t}: the act does what the look decided`);
      if (m[3] === "false" && k < w.length - 2) { const to = +Object.keys(s.marks!).find((i) => s.marks![+i] === "to")!; ok(next.a[to] === s.a[bi] && next.a[bi] === s.a[to], `${t}: swaps with the item marked`); }
    });
  } else if (sort === "quick") {
    const st = Sim.quickSteps(arr), tr = quickTrace(a);
    ok(st.length === tr.length + 1, `${tag}: one step per partition`);
    tr.forEach((x, k) => {
      const s = st[k + 1], t = `${tag} partition ${k + 1}`;
      ok(sp(s.a) === sp(x.a) && s.at === x.at && s.comparisons === x.cmps && s.lo === x.lo && s.hi === x.hi, `${t}: ${sp(x.a)}`);
      ok(s.say.startsWith(`quicksort(a, ${x.lo}, ${x.hi}): partition around ${x.p} with ${plural(x.cmps, "comparison")}. ${x.p} lands at index ${x.at};`), `${t}: narrated`);
    });
    ok(isSorted(st.at(-1)!.a) && st.total === tr.reduce((n, x) => n + x.cmps, 0), `${tag}: sorted, ${st.total} comparisons`);
  } else if (sort === "selection") {
    const st = Sim.selectionSteps(arr), tr = selTrace(a);
    ok(st.length === tr.length + 1, `${tag}: one step per i`);
    tr.forEach((x, k) => {
      const s = st[k + 1], t = `${tag} step ${k + 1}`;
      ok(sp(s.a) === sp(x.a) && s.min === x.m && s.comparisons === x.cmps, `${t}: ${sp(x.a)}`);
      ok(s.say.startsWith(`i = ${x.i}: the smallest of a[${x.i}..${a.length - 1}] is ${st[k].a[x.m]}, at index ${x.m} (${plural(x.cmps, "comparison")}).`), `${t}: narrated`);
      checkSwaps(t, s.say, st[k].a);
      const lastStep = k === tr.length - 1;
      const want = Object.fromEntries(s.a.map((_, j: number) => [j, j < x.i || (lastStep && j > x.i) ? "sorted" : j === x.i ? "cur" : x.m !== x.i && j === x.m ? "moved" : undefined]).filter(([, r]) => r));
      ok(JSON.stringify(Object.fromEntries(Object.entries(s.marks!).sort())) === JSON.stringify(want), `${t}: sorted prefix, the swapped-in item marked current${lastStep ? ", the last item sorted" : ""}`);
    });
  } else if (sort === "bucket") {
    const k = Number(extra.k), st = Sim.bucketSteps(arr, k), r = bucketOut(a, k);
    ok(JSON.stringify(st[1].buckets) === JSON.stringify(r.b) && sp(st[2].out!) === sp(r.out) && stableSorted(tagged(a).map((x) => x)) !== undefined, `${tag}: buckets and output`);
    ok(a.every((x) => st[1].say.includes(`${x} → bucket ${V(x)}`)) && st[2].say.includes(`: ${sp(r.out)}.`), `${tag}: narrated`);
  } else if (sort === "radix") {
    const st = Sim.radixSteps(arr), tr = radixTrace(a);
    ok(st.length === tr.length + 1 && st[0].say.includes(`The largest value is ${Math.max(...a.map(V))}, so ${tr.length} pass`), `${tag}: ${tr.length} passes`);
    tr.forEach((x, k) => {
      const s = st[k + 1], t = `${tag} pass ${k + 1}`;
      ok(sp(s.a) === sp(x.a) && JSON.stringify(s.buckets) === JSON.stringify(x.b), `${t}: ${sp(x.a)}`);
      for (const m of s.say.matchAll(/(\d+) → (\d)/g)) ok(Math.floor(+m[1] / x.place) % 10 === +m[2], `${t}: "${m[0]}"`);
      ok(s.say.includes(`Read the buckets out in order: ${sp(x.a)}.`), `${t}: read-out narrated`);
    });
    ok(isSorted(st.at(-1)!.a), `${tag}: sorted`);
  } else ok(false, `${tag}: unknown sort`);
}
for (const t of sortTags) {
  const sort = attr(t, "data-sort")!, arr = attr(t, "data-arr")!, at = attr(t, "data-at");
  checkScenario(sort, arr, { from: attr(t, "data-from"), k: attr(t, "data-k") });
  if (at !== null) {
    const n = sort === "insertion" ? Sim.insertionSteps(arr, Number(attr(t, "data-from") || 1)).length : sort === "bucket" ? Sim.bucketSteps(arr, Number(attr(t, "data-k"))).length : Sim.SORTS[sort as Exclude<keyof typeof Sim.SORTS, "insertion" | "bucket">](arr).length;
    ok(+at >= 0 && +at < n, `${t}: step ${at} exists`);
  }
}
// Lecture 13's two-phase steppers: a look never changes anything; the act after it does what the look decided; the
// walk ends where the independent sort does.
function checkWalks(arr: string, k = 0) {
  const a = toks(arr), tag = `walks ${arr}`;
  const looksStill = (w: { a: string[]; phase?: string; merge?: { out: string[] }; buckets?: string[][] }[], name: string) => w.forEach((s, i) => {
    if (s.phase === "look") ok(i > 0 && sp(s.a) === sp(w[i - 1].a) && (!s.merge?.out.length || sp(s.merge.out) === sp(w[i - 1].merge!.out)) && (!s.buckets || (w[i - 1].buckets ?? []).every((b, j) => sp(b) === sp(s.buckets![j]) || s.buckets![j].length === 0)), `${tag} ${name} step ${i}: nothing moves on a look`);
  });
  if (a.length > 1) {
    const mw = Sim.mergeWalk(arr), mt = mergeTrace(a);
    ok(sp(mw.at(-1)!.a) === sp(mt.at(-1)!.a), `${tag} merge: ends sorted like merge sort`);
    ok(mw.filter((s) => s.phase === "look").length === mt.reduce((n, x) => n + x.cmps, 0), `${tag} merge: one look per comparison`);
    looksStill(mw, "merge");
    mw.forEach((s, i) => {
      if (s.phase !== "look") return;
      const m = s.merge!, nx = mw[i + 1].merge!, x = V(m.L[m.l]), y = V(m.R[m.r]), took = nx.out[m.out.length];
      ok(s.badge!.text === `${x} ≤ ${y} → ${x <= y}`, `${tag} merge step ${i}: ${s.badge!.text}`);
      ok(took === (x <= y ? m.L[m.l] : m.R[m.r]) && nx.took === m.out.length, `${tag} merge step ${i}: the act takes the smaller front, the left on a tie`);
    });
    const qw = Sim.quickWalk(arr), qs = Sim.quickSteps(arr);
    ok(qw.length === 2 * qs.length - 1 && qw.every((s, i) => i === 0 || (i % 2 ? s.phase === "look" && sp(s.a) === sp(qs[(i - 1) / 2].a) && s.marks![s.lo!] === "cmp" && s.a[s.lo!] === s.pivot : s.phase === "act" && sp(s.a) === sp(qs[i / 2].a))), `${tag} quick: a look (range, pivot) before each partition`);
    looksStill(qw, "quick");
    qw.forEach((s, i) => {
      if (s.phase !== "act") return;
      const node = s.qtree!.find((x) => x.lo === s.lo && x.hi === s.hi)!;
      ok(node.state === "done" && node.at === s.at && sp(node.items) === sp(s.a.slice(s.lo!, s.hi! + 1)) && s.qtree!.filter((x) => x.state === "now").length === 0, `${tag} quick step ${i}: the call's block shows its partitioned slice`);
      ok(s.qtree!.filter((x) => x.state !== "todo" && x.state !== "now").every((x) => x.state === "base" ? x.lo === x.hi : true), `${tag} quick step ${i}: base cases are single items`);
    });
    ok(qw.at(-1)!.qtree!.every((x) => x.state === "done" || x.state === "base"), `${tag} quick: every call has run at the end`);
  }
  const rw = Sim.radixWalk(arr), rt = radixTrace(a);
  ok(sp(rw.at(-1)!.a) === sp(rt.at(-1)!.a) && rw.length === 1 + 3 * rt.length, `${tag} radix: one look and two acts per pass, ends sorted`);
  rt.forEach((pass, j) => {
    const look = rw[1 + 3 * j], into = rw[2 + 3 * j], out = rw[3 + 3 * j];
    ok(look.badge!.text.endsWith(look.a.map((x) => digitAt(x, pass.place)).join(" ")) && into.buckets!.every((b, d) => sp(b) === sp(pass.b[d])) && sp(out.a) === sp(pass.a), `${tag} radix pass ${pass.place}: digits, buckets, read-out`);
  });
  looksStill(rw, "radix");
  if (k) {
    const bw = Sim.bucketWalk(arr, k), bt = bucketOut(a, k);
    ok(sp(bw.at(-1)!.a) === sp(bt.out), `${tag} bucket: ends ${sp(bt.out)}`);
    bw.forEach((s, i) => {
      if (s.phase !== "look") return;
      const x = a[s.bk!.inAt!], nx = bw[i + 1];
      ok(s.bk!.to === V(x) && nx.buckets![V(x)].at(-1) === x && nx.bk!.placed![0] === V(x), `${tag} bucket step ${i}: ${x} goes to the back of bucket ${V(x)}`);
    });
    looksStill(bw, "bucket");
  }
}
const digitAt = (x: string, place: number) => Math.floor(V(x) / place) % 10;
for (const t of sortTags) if (/sort-step/.test(t)) checkWalks(attr(t, "data-arr")!, Number(attr(t, "data-k") || 0));
// random arrays: every model against the independent sorts
for (let t = 0; t < 150; t++) {
  const n = 1 + rnd(11), a = randArr(n, t % 3 ? 20 : 4).join(" ");
  for (const s of ["insertion", "heap", "merge", "partition", "quick", "selection", "radix"]) if (s !== "partition" || n > 1) checkScenario(s, a);
  checkWalks(a, t % 3 ? 0 : 5);
  checkScenario("bucket", a, { k: 20 });
}
// stability of the models, by input position
for (let t = 0; t < 100; t++) {
  const a = tagged(randArr(2 + rnd(9), 4));
  const end = (steps: { a: string[] }[]) => steps.at(-1)!.a;
  const asT = (x: string) => x.replace("#", "");
  void asT;
  ok(stableSorted(insTrace(a).at(-1)?.a ?? a) && stableSorted(mergeTrace(a).at(-1)?.a ?? a) && stableSorted(bucketOut(a, 4).out), `insertion, merge and bucket sort are stable on ${sp(a)}`);
  ok(isSorted(end(heapTrace(a))) && isSorted(selTrace(a).at(-1)?.a ?? a) && isSorted(quickTrace(a).at(-1)?.a ?? a), `heap, selection and quick sort sort ${sp(a)}`);
}

/* ---------------------------------------------------------------- 3. the code on the page runs, edge cases included */
{
  const js = (lines: string[]) => lines.join("\n")
    .replace(/\/\/.*$/gm, "")
    .replace(/swap a\[([^\]]+)\] and a\[([^\]]+)\];?/g, "{ const t__ = a[$1]; a[$1] = a[$2]; a[$2] = t__; }");
  const insertion = new Function("a", `let i, j; ${js(Sim.CODE.insertion).replace(/a\[j\] < a\[j - 1\]/, "+a[j] < +a[j - 1]")}; return a;`);
  const selection = new Function("a", `let i, j, min; ${js(Sim.CODE.selection).replace(/a\[j\] < a\[min\]/, "+a[j] < +a[min]")}; return a;`);
  const partition = new Function("a", "lo", "hi", `let p, begin, end; ${js(Sim.CODE.partition.slice(1, -1)).replace(/a\[begin\] < p/g, "+a[begin] < +p")}`);
  const quick = (a: number[]) => { const qs = (lo: number, hi: number) => { if (lo >= hi) return; const mid = partition(a, lo, hi); qs(lo, mid - 1); qs(mid + 1, hi); }; qs(0, a.length - 1); return a; };
  const heap = new Function("a", "buildHeap", "percolateDown", `let i, temp; ${js(Sim.CODE.heap)}; return a;`);
  const runHeap = (a: number[]) => heap(a, (x: number[]) => { const b = floyd(x.map(String)); b.forEach((v, k) => { x[k] = +v; }); }, (k: number, n: number) => { const b = a.map(String); pdown(b, k, n); b.forEach((v, q) => { a[q] = +v; }); });
  const mergeCode = /<summary>The merge code<\/summary>\s*<pre class="code">([\s\S]*?)<\/pre>/.exec(html)![1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const merge = new Function("a", "low", "mid", "high", mergeCode.replace(/^merge\(a, low, mid, high\) \{/, "").replace(/\}\s*$/, "").replace("merged = new array of high - low + 1 items;", "let merged = new Array(high - low + 1);").replace(/l = low;  r = mid \+ 1;  m = 0;/, "let l = low, r = mid + 1, m = 0;").replace("for (i = 0;", "for (let i = 0;").replace(/a\[l\] <= a\[r\]/, "+a[l] <= +a[r]"));
  const msBody = js(Sim.CODE.merge.slice(1, -1));
  const msHelper = new Function("a", "low", "high", "merge", "self", `let mid; ${msBody.replace(/ms_helper\(/g, "self(").replace(/merge\(a, low, mid, high\)/, "merge(a, low, mid, high)").replace("mid = (low + high) / 2;", "mid = Math.trunc((low + high) / 2);")}`);
  const mergesort = (a: number[]) => { const self = (x: number[], lo: number, hi: number): void => msHelper(x, lo, hi, merge, self); self(a, 0, a.length - 1); return a; };
  const cases = [[], [5], [3, 3, 3, 3], [2, 1], [1, 2], ...Array.from({ length: 200 }, () => Array.from({ length: rnd(12) }, () => rnd(6)))];
  for (const c of cases) {
    const want = c.slice().sort((x, y) => x - y).join();
    ok(insertion(c.slice()).join() === want, `insertion code sorts [${c}]`);
    ok(selection(c.slice()).join() === want, `selection code sorts [${c}]`);
    ok(quick(c.slice()).join() === want, `partition + quicksort code sorts [${c}]`);
    ok(runHeap(c.slice()).join() === want, `heap sort code sorts [${c}]`);
    ok(mergesort(c.slice()).join() === want, `merge sort code sorts [${c}]`);
  }
  // stable: insertion and merge keep ties in order; selection and quicksort can reorder them
  const tieInsert = new Function("a", `let i, j; ${js(Sim.CODE.insertion).replace(/a\[j\] < a\[j - 1\]/, "a[j].v < a[j - 1].v")}; return a;`);
  ok([...Array(100)].every(() => { const a = Array.from({ length: 8 }, (_, i) => ({ v: rnd(3), i })); return tieInsert(a).every((x: { v: number; i: number }, k: number, b: { v: number; i: number }[]) => k === 0 || b[k - 1].v < x.v || b[k - 1].i < x.i); }), "insertion code keeps ties in input order");
  ok(Sim.selectionSteps("2a 2b 1").at(-1)!.a.join(" ") === "1 2b 2a", "selection sort reorders 2a 2b 1");
  ok(Sim.partitionSteps("7a 7b 7c").at(-1)!.a.join(" ") === "7a 7c 7b", "partition reorders 7a 7b 7c");
}

/* ---------------------------------------------------------------- 4. hash tables (Section 5, week 4's procedures) */
const TB = "✝";
const md = (x: number, m: number) => ((x % m) + m) % m;
type TableState = { a: Slot[]; probes: number[]; at: number; result: string | null };
function tableRun({ size, mode, R = 0, ops }: { size: number; mode: HashMode; R?: number; ops: string }) {
  const m = size, a: Slot[] = Array.from({ length: m }, () => (mode === "chain" ? [] : null)), out: TableState[] = [{ a: JSON.parse(JSON.stringify(a)), probes: [], at: -1, result: null }];
  const path = (k: number) => Array.from({ length: m }, (_, i) => (mode === "linear" ? (md(k, m) + i) % m : mode === "quadratic" ? (md(k, m) + i * i) % m : (md(k, m) + i * (1 + md(k, R))) % m));
  const push = (r: Omit<TableState, "a">) => out.push({ a: JSON.parse(JSON.stringify(a)), ...r });
  for (const w of ops.trim() ? ops.trim().split(/\s+/) : []) {
    const k = Number(/^\d+$/.test(w) ? w : w.slice(1));
    if (mode === "chain") {
      const b = a[md(k, m)] as number[];
      if (/^\d+$/.test(w)) { if (!b.includes(k)) b.push(k); push({ probes: [md(k, m)], at: md(k, m), result: "placed" }); }
      else push({ probes: [md(k, m)], at: b.includes(k) ? md(k, m) : -1, result: b.includes(k) ? "found" : "missing" });
      continue;
    }
    const probes: number[] = [];
    if (/^\d+$/.test(w)) {
      let tomb = -1, done = false;
      for (const j of path(k)) { probes.push(j); if (a[j] === TB) { if (tomb < 0) tomb = j; continue; } if (a[j] === null || a[j] === k) { const d = a[j] === k ? j : tomb >= 0 ? tomb : j; a[d] = k; push({ probes, at: d, result: "placed" }); done = true; break; } }
      if (!done) push({ probes, at: -1, result: "full" });
    } else {
      let at = -1;
      for (const j of path(k)) { probes.push(j); if (a[j] === k) { at = j; break; } if (a[j] === null) break; }
      if (w[0] === "d" && at >= 0) a[at] = TB;
      push({ probes, at, result: at < 0 ? "missing" : w[0] === "d" ? "deleted" : "found" });
    }
  }
  return out;
}
const hxTags = [...html.matchAll(/<div class="hx-table"[^>]*>/g)].map((m) => m[0]);
ok(hxTags.length >= 25, `${hxTags.length} hash tables drawn`);
const scOf = (t: string) => ({ size: +attr(t, "data-size")!, mode: attr(t, "data-mode") as HashMode, R: +(attr(t, "data-r") || 0), ops: attr(t, "data-ops")! });
for (const t of hxTags) {
  const sc = scOf(t), sim = Sim.hashRun(sc), mine = tableRun(sc);
  ok(sim.length === mine.length, `${t}: ${sim.length} states`);
  mine.forEach((w, j) => {
    const s = sim[j];
    ok(s && JSON.stringify(s.slots) === JSON.stringify(w.a) && s.probes.map((p) => p.at).join() === w.probes.join() && s.at === w.at, `${t} state ${j}: ${JSON.stringify(s && s.slots)} vs ${JSON.stringify(w.a)}`);
    if (!j || !s) return;
    const prev = mine[j - 1].a, say = s.say;
    for (const x of say.matchAll(/g\((\d+)\) = 1 \+ (\d+) % (\d+) = (\d+)/g)) ok(x[1] === x[2] && +x[3] === sc.R && +x[4] === 1 + md(+x[1], sc.R), `${t} state ${j}: ${x[0]}`);
    for (const x of say.replace(/g\(\d+\) = [^.]*\./g, "").matchAll(/(\d+) % (\d+) = (\d+)/g)) ok(md(+x[1], +x[2]) === +x[3], `${t} state ${j}: ${x[0]}`);
    for (const x of say.matchAll(/\((\d+) \+ (\d+)(²|·(\d+))?\) % (\d+) = (\d+)/g)) { const f = sc.mode === "linear" ? +x[2] : sc.mode === "quadratic" ? (+x[2]) ** 2 : +x[2] * +x[4]; ok((+x[1] + f) % +x[5] === +x[6], `${t} state ${j}: ${x[0]}`); }
    if (sc.mode !== "chain") for (const x of say.matchAll(/(?:slot (\d+)|= (\d+)) (is empty|has a tombstone|has (\d+))/g)) { const v = prev[+(x[1] ?? x[2])]; ok(x[3] === "is empty" ? v === null : x[3] === "has a tombstone" ? v === TB : v === +x[4], `${t} state ${j}: "${x[0]}"`); }
    else { const ch = /Chain (\d+) (?:holds ([\d, ]+)|is empty)/.exec(say); if (ch) ok((ch[2] ?? "").replace(/[, ]+$/, "") === (prev[+ch[1]] as number[]).join(", "), `${t} state ${j}: ${ch[0]}`); }
  });
  ok(sc.size <= 11, `${t}: fits a phone`);
}
// solution pictures: one per state, in order; hash prompts draw the empty table
for (const m of html.matchAll(/<article class="task" data-id="([^"]+)"[\s\S]*?<\/article>/g)) {
  const sol = m[0].slice(m[0].indexOf('<div class="solution">'));
  const hx = [...sol.matchAll(/<div class="hx-table"[^>]*>/g)].map((x) => x[0]);
  if (hx.length) {
    const sc = scOf(hx[0]);
    ok(hx.every((p) => JSON.stringify(scOf(p)) === JSON.stringify(sc) && p.includes("data-say")) && hx.map((p) => attr(p, "data-at")).join() === Array.from({ length: tableRun(sc).length - 1 }, (_, i) => i + 1).join(), `${m[1]}: solution draws every table state in order`);
    const pr = /<p class="prompt">[\s\S]*?<div class="hx-table"([^>]*)>/.exec(m[0]);
    ok(pr && attr(pr[0], "data-ops") === "" && +attr(pr[0], "data-size")! === sc.size && attr(pr[0], "data-mode") === sc.mode, `${m[1]}: the prompt draws the empty table`);
  }
  const pics = [...sol.matchAll(/<div class="sort-pic"[^>]*>/g)].map((x) => x[0]);
  const byScenario: Record<string, number[]> = {};
  for (const p of pics) { const k = `${attr(p, "data-sort")} ${attr(p, "data-arr")}`; (byScenario[k] ||= []).push(attr(p, "data-at") === null ? Infinity : +attr(p, "data-at")!); ok(p.includes("data-say"), `${m[1]}: solution picture ${k} has narration`); }
  for (const [k, ats] of Object.entries(byScenario)) ok(ats.every((x: number, i: number) => i === 0 || x > ats[i - 1]), `${m[1]}: ${k} pictures in order`);
}

/* ---------------------------------------------------------------- 5. expected values for every key */
const ins = (s: string) => insTrace(toks(s)), totalSwaps = (s: string) => ins(s).reduce((n, x) => n + x.swaps, 0), totalCmps = (s: string) => ins(s).reduce((n, x) => n + x.cmps, 0);
const P1 = "5 2 4 6 1 3", H3 = toks("3 1 6 5 2 4"), M1 = mergeTrace(toks("6 3 8 1 5 2 7 4"));
const PT = partTrace(toks("5 2 9 1 7 3"), 0, 5), Q8 = quickTrace(toks("5 5 5 5 5 5 5 5"));
const B5 = bucketOut(toks("2a 0 2b 1 4 0"), 5), R6 = radixTrace(toks("29 13 21 7 18 25")), RS = radixTrace(toks("170 45 75 90 802 24 2 66"));
const L = (ops: string) => tableRun({ size: 10, mode: "linear", ops }).at(-1)!, Qd = (ops: string) => tableRun({ size: 10, mode: "quadratic", ops }).at(-1)!;
const Dd = (ops: string) => tableRun({ size: 10, mode: "double", R: 9, ops }).at(-1)!, Ch = tableRun({ size: 10, mode: "chain", ops: "7 9 48 8 37 57" }).at(-1)!;
const KEYS = "7 9 48 8 37 57";
const at = (st: { at: number }) => String(st.at);
const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));
// the decision tree: its leaves, every leaf consistent with its path, and the path for a = 5, b = 8, c = 2
const leaves: { leaf: Order; depth: number; facts: [q: string, yes: boolean][] }[] = [];
const walkT = (x: Decision, facts: [q: string, yes: boolean][]): void => {
  if (typeof x === "string") { leaves.push({ leaf: x, depth: facts.length, facts }); return; }
  walkT(x.yes, [...facts, [x.q, true]]); walkT(x.no, [...facts, [x.q, false]]);
};
walkT(Sim.DECISION3, []);
const orderOf = (vals: Record<string, number>) => ["a", "b", "c"].sort((x, y) => vals[x] - vals[y]).join("<");
const holdsQ = (q: string, vals: Record<string, number>) => { const [x, , y] = q.split(" "); return vals[x] < vals[y]; };
const reach = (vals: Record<string, number>) => { let x: Decision = Sim.DECISION3, d = 0; while (typeof x !== "string") { x = holdsQ(x.q, vals) ? x.yes : x.no; d++; } return { leaf: x, d }; };
{
  const perms = [[1, 2, 3], [1, 3, 2], [2, 1, 3], [2, 3, 1], [3, 1, 2], [3, 2, 1]].map(([a, b, c]) => ({ a, b, c }));
  ok(leaves.length === 6 && new Set(leaves.map((l) => l.leaf)).size === 6 && perms.every((v) => reach(v).leaf === orderOf(v)), "decision tree: 6 leaves, every input reaches its own order");
  ok(Math.max(...leaves.map((l) => l.depth)) === 3 && leaves.filter((l) => l.depth === 2).map((l) => l.leaf).sort().join() === "a<b<c,b<a<c", "decision tree: height 3; a<b<c and b<a<c take two questions");
}
const ABC = reach({ a: 5, b: 8, c: 2 });
const EXPECT: Record<string, string> = {
  "cse332-w5-l12-qc-inplace": "no", "cse332-w5-l12-qc-sorted8": String(totalCmps("1 2 3 4 5 6 7 8")), "cse332-w5-l12-qc-heap-sorted": "n log n",
  "cse332-w5-l12-trace.after2": sp(ins(P1)[1].a), "cse332-w5-l12-trace.cmp6": String(ins(P1)[2].cmps), "cse332-w5-l12-trace.swaps1": String(ins(P1)[3].swaps), "cse332-w5-l12-trace.total": String(totalSwaps(P1)),
  "cse332-w5-l12-best-worst.sorted": String(totalCmps("1 2 3 4 5 6")), "cse332-w5-l12-best-worst.reversed": String(totalSwaps("6 5 4 3 2 1")), "cse332-w5-l12-best-worst.best": "n", "cse332-w5-l12-best-worst.worst": "n^2",
  "cse332-w5-l12-heap-hand.build": sp(heapTrace(H3)[0].a), "cse332-w5-l12-heap-hand.first": sp(heapTrace(H3)[1].a), "cse332-w5-l12-heap-hand.second": sp(heapTrace(H3)[2].a),
  "cse332-w5-l12-qc-heap-online": "no",
  "cse332-w5-l12-props.ins-stable": "yes", "cse332-w5-l12-props.ins-online": "yes", "cse332-w5-l12-props.heap-inplace": "yes", "cse332-w5-l12-props.heap-adaptive": "no",
  "cse332-w5-l12-props.pick": totalCmps("1 2 3 5 4 6 7 8") < 8 * 3 ? "insertion" : "heap",
  "cse332-w5-l13-qc-merge-small": String(mergeTrace(toks("1 4 2 3")).at(-1)!.cmps), "cse332-w5-l13-qc-part-land": String(partTrace(toks("4 7 1 6 2"), 0, 4).at),
  "cse332-w5-l13-qc-median3": String([8, 10, 11].sort((x, y) => x - y)[1]), "cse332-w5-l13-qc-bucket-ages": yn(10000 + 121 < 10000 * Math.log2(10000)), "cse332-w5-l13-qc-bucket-compare": "no",
  "cse332-w5-l13-qc-radix-passes4": String(radixTrace(["4096", "1"]).length),
  "cse332-w5-l13-merge-trace.left": sp(M1[2].a.slice(0, 4)), "cse332-w5-l13-merge-trace.right": sp(M1[5].a.slice(4)), "cse332-w5-l13-merge-trace.last": String(M1.at(-1)!.cmps), "cse332-w5-l13-merge-trace.merges": String(M1.length),
  "cse332-w5-l13-merge-time.rows": String(Math.log2(16)), "cse332-w5-l13-merge-time.t16": String((function T(n: number): number { return n === 1 ? 0 : 2 * T(n / 2) + n; })(16)), "cse332-w5-l13-merge-time.class": "n log n",
  "cse332-w5-l13-part-trace.meet": String(PT.meet), "cse332-w5-l13-part-trace.case": PT.at === PT.meet ? "at" : "left", "cse332-w5-l13-part-trace.land": String(PT.at), "cse332-w5-l13-part-trace.array": sp(PT.states.at(-1)!.a),
  "cse332-w5-l13-quick-worst.first": String(Q8[0].at), "cse332-w5-l13-quick-worst.parts": String(Q8.length), "cse332-w5-l13-quick-worst.class": "n^2", "cse332-w5-l13-quick-worst.m3": String([1, 4, 7].sort((x, y) => x - y)[1]),
  "cse332-w5-l13-bucket-trace.b0": String(B5.b[0].length), "cse332-w5-l13-bucket-trace.out": sp(B5.out), "cse332-w5-l13-bucket-trace.cost": "nk", "cse332-w5-l13-bucket-trace.billion": yn(1000 + 1e9 < 1000 * Math.log2(1000)),
  "cse332-w5-l13-radix-trace.ones": sp(R6[0].a), "cse332-w5-l13-radix-trace.tens": sp(R6[1].a), "cse332-w5-l13-radix-trace.passes": String(R6.length),
  "cse332-w5-s5-qc-sel-sorted": String(selTrace(toks("1 2 3 4 5 6")).reduce((n, x) => n + x.cmps, 0)), "cse332-w5-s5-qc-leaves4": String(fact(4)),
  "cse332-w5-s5-linear.i8": at(L("7 9 48 8")), "cse332-w5-s5-linear.i37": at(L("7 9 48 8 37")), "cse332-w5-s5-linear.i57": at(L("7 9 48 8 37 57")), "cse332-w5-s5-linear.d17": String(L(`${KEYS} d37 d7 d57 d17`).probes.length),
  "cse332-w5-s5-quad.i8": at(Qd("7 9 48 8")), "cse332-w5-s5-quad.i37": at(Qd("7 9 48 8 37")), "cse332-w5-s5-quad.i57": at(Qd(KEYS)),
  "cse332-w5-s5-chain.c7": sp(Ch.a[7] as number[]), "cse332-w5-s5-chain.c8": sp(Ch.a[8] as number[]), "cse332-w5-s5-chain.lambda": G.qToPlain(G.Q(6n, 10n)),
  "cse332-w5-s5-double.g8": String(1 + (8 % 9)), "cse332-w5-s5-double.i8": at(Dd("7 9 48 8")), "cse332-w5-s5-double.i37": at(Dd("7 9 48 8 37")), "cse332-w5-s5-double.i57": at(Dd(KEYS)),
  "cse332-w5-s5-compare.quad-cluster": "secondary", "cse332-w5-s5-compare.double-cluster": "none", "cse332-w5-s5-compare.half": "no", "cse332-w5-s5-compare.over1": "chain", "cse332-w5-s5-compare.locality": "open",
  "cse332-w5-s5-avl-fill.unique": "n log n", "cse332-w5-s5-avl-fill.same": "n",
  "cse332-w5-s5-all-equal.insertion": "n", "cse332-w5-s5-all-equal.selection": "n^2", "cse332-w5-s5-all-equal.merge": "n log n", "cse332-w5-s5-all-equal.quick": "n^2",
  "cse332-w5-s5-up-down.insertion": "n^2", "cse332-w5-s5-up-down.selection": "n^2", "cse332-w5-s5-up-down.merge": "n log n", "cse332-w5-s5-up-down.quick": "n^2",
  "cse332-w5-s5-radix.ones": sp(RS[0].a), "cse332-w5-s5-radix.tens": sp(RS[1].a), "cse332-w5-s5-radix.hundreds": sp(RS[2].a),
  "cse332-w5-s5-selection.after0": sp(selTrace(toks("3 6 1 5 2"))[0].a), "cse332-w5-s5-selection.after1": sp(selTrace(toks("3 6 1 5 2"))[1].a), "cse332-w5-s5-selection.cmp": String(selTrace(toks("3 6 1 5 2")).reduce((n, x) => n + x.cmps, 0)),
  "cse332-w5-s5-dtree.path": ABC.leaf.replace(/</g, ""), "cse332-w5-s5-dtree.qs": String(ABC.d), "cse332-w5-s5-dtree.leaves5": String(fact(5)),
};
EXPECT["cse332-w5-s5-dtree.path"] = ({ "c<a<b": "cab", "a<b<c": "abc", "a<c<b": "acb", "b<c<a": "bca" } as Record<string, string>)[ABC.leaf];

// growth on each family, by doubling n: Θ classes the keys claim
{
  const ratio = (f: (n: number) => number, n: number) => f(2 * n) / f(n);
  const cmpQ = (a: string[]) => quickTrace(a).reduce((s, x) => s + x.cmps, 0);
  const upDown = (n: number) => [...Array.from({ length: n / 2 }, (_, i) => String(n + i + 1)), ...Array.from({ length: n / 2 }, (_, i) => String(n - 2 * i))];
  const eq = (n: number) => Array(n).fill("17");
  const r = (f: (n: number) => number) => ratio(f, 256);
  ok(Math.abs(r((n: number) => insTrace(eq(n)).reduce((s, x) => s + x.cmps, 0)) - 2) < 0.05, "equal keys: insertion sort linear");
  ok(Math.abs(r((n: number) => cmpQ(eq(n))) - 4) < 0.1, "equal keys: quicksort quadratic");
  ok(Math.abs(r((n: number) => selTrace(eq(n)).reduce((s, x) => s + x.cmps, 0)) - 4) < 0.1, "equal keys: selection sort quadratic");
  ok(r((n: number) => mergeTrace(eq(n)).reduce((s, x) => s + x.cmps, 0)) < 2.3 && mergeTrace(eq(256)).reduce((s, x) => s + x.cmps, 0) >= 256 * 8 / 2, "equal keys: merge sort n log n");
  const ud = upDown(10);
  ok(V(ud[0]) > V(ud[5]) && isSorted(ud.slice(0, 5)) && isSorted(ud.slice(5).reverse()), "up-down family has the worksheet's shape");
  ok(Math.abs(r((n: number) => insTrace(upDown(n)).reduce((s, x) => s + x.swaps, 0)) - 4) < 0.1 && insTrace(upDown(256)).reduce((s, x) => s + x.swaps, 0) >= 256 * 256 / 4, "up-down: insertion sort quadratic, at least n²/4 swaps");
  ok(Math.abs(r((n: number) => cmpQ(upDown(n))) - 4) < 0.25, `up-down: the lecture's quicksort quadratic (ratio ${r((n: number) => cmpQ(upDown(n))).toFixed(2)})`);
  ok(r((n: number) => mergeTrace(upDown(n)).reduce((s, x) => s + x.cmps, 0)) < 2.3, "up-down: merge sort n log n");
  const w = quickTrace(toks("11 13 55 67 79 10 8 6 4 2"))[0];
  ok(w.p === "11" && w.a.slice(0, w.at).every((x: string) => V(x) < 11) && w.a.slice(0, w.at).map(V).sort((x: number, y: number) => y - x).join() === "10,8,6,4,2", "up-down: the first partition puts 10 8 6 4 2 left of 11");
}

/* ---------------------------------------------------------------- 6. the page's keys */
const items: { id: string; tag: string; type: string | null; answer: string | null; miscon: string | null; body: string }[] = [];
let curTask: string | null = null;
for (const m of html.matchAll(/<(article class="task"|div class="check|div class="answer-spec)[^>]*>/g)) {
  const tag = m[0];
  if (tag.startsWith("<article")) { curTask = attr(tag, "data-id"); continue; }
  const isPart = tag.includes("answer-spec");
  const idv = isPart ? `${curTask}.${attr(tag, "data-part")}` : attr(tag, "data-id")!;
  const end = isPart ? m.index + tag.length : html.indexOf('<p class="feedback"', m.index);
  items.push({ id: idv, tag, type: attr(tag, "data-grader"), answer: attr(tag, "data-answer"), miscon: attr(tag, "data-miscon"), body: html.slice(m.index, end) });
}
const messages = new Set([...weekJs.matchAll(/^ {2}"([a-z0-9-]+)":/gm)].map((m) => m[1]));
let keys = 0, mcs = 0;
const seen = new Set<string>(), tagsUsed = new Set<string>();
for (const it of items) {
  ok(!seen.has(it.id), `duplicate id ${it.id}`); seen.add(it.id);
  if (!it.type || it.type === "self") {
    if (/class="opts"/.test(it.body)) { mcs++; ok((it.body.match(/data-correct/g) || []).length === 1, `${it.id}: exactly one correct option`); }
    else if (it.type !== "self") ok(false, `${it.id}: no type and no options`);
    else ok(it.tag.includes(" data-long") && attr(it.tag, "data-template"), `${it.id}: a written answer box with a template`);
    continue;
  }
  keys++;
  const spec = { type: it.type as AnswerType, answer: it.answer!, miscon: it.miscon ? (JSON.parse(it.miscon) as MisconTable) : undefined, messages: {} };
  const want = EXPECT[it.id];
  ok(want !== undefined, `${it.id}: no expected value in verify.ts`);
  if (want === undefined) continue;
  ok(G.grade(spec, want).status === "correct", `${it.id}: expected ${want} is graded correct against key ${it.answer}`);
  if (it.type === "text") ok(G.grade(spec, want.split(" ").join(", ")).status === "correct", `${it.id}: the comma-separated form is accepted too`);
  if (it.type === "text" && want.includes(" ")) ok(G.grade(spec, `[${want.split(" ").join(", ")}]`).status === "correct" && G.grade(spec, `{ ${want} }`).status === "correct", `${it.id}: the bracketed forms are accepted too`);
  if (it.type === "bigo") ok(G.relate(want, it.answer!).theta, `${it.id}: key ${it.answer} is the class`);
  if (it.type === "choice") ok(new RegExp(`(^|\\|)${want}:`).test(attr(it.tag, "data-options")!), `${it.id}: ${want} is one of the options`);
  for (const [wrong, tag] of Object.entries(spec.miscon || {})) { ok(G.grade(spec, wrong).status !== "correct", `${it.id}: misconception ${wrong} is graded wrong`); ok(messages.has(tag), `${it.id}: tag ${tag} has a message`); tagsUsed.add(tag); }
}
for (const k of Object.keys(EXPECT)) ok(seen.has(k), `EXPECT has ${k}, which is not on the page`);
for (const t of messages) ok(tagsUsed.has(t), `message ${t} is used by some answer`);

// misconception values are what the named mistake produces
{
  ok(sp((H3.length && heapTrace(H3)[0].a.slice().map((x, i: number, a: string[]) => (i === 0 ? a[5] : i === 5 ? a[0] : x))) as string[]) === "3 5 4 1 2 6", "heap first extract: 3 5 4 1 2 6 is the array before percolating");
  ok((() => { const b = heapTrace(H3)[1].a.slice(); [b[0], b[4]] = [b[4], b[0]]; return sp(b); })() === "2 3 4 1 5 6", "heap second extract: 2 3 4 1 5 6 is the array before percolating");
  ok(PT.meet === 4 && PT.at === 3 && partTrace(toks("4 7 1 6 2"), 0, 4).meet === 3, "case-flip values are the meeting index");
  ok(totalSwaps("1 2 3 4 5 6") === 0 && 6 * 6 === 36 && totalCmps("1 2 3 4 5 6 7 8") === 7 && totalSwaps("8 7 6 5 4 3 2 1") === 28, "best/worst miscon values");
  ok(mergeTrace(toks("1 4 2 3")).at(-1)!.cmps === 3 && M1.at(-1)!.cmps === 7, "merge comparisons: copies would count 4 and 8");
  ok(sp(radixTrace(["29", "13", "21", "7", "18", "25"].map(String)).at(-1)!.a) === "7 13 18 21 25 29" && sp(bucketOut(toks("29 13 21 7 18 25"), 10, (x) => Math.floor(V(x) / 10)).out) === "7 13 18 29 21 25", "radix: msd-first gives 7 13 18 29 21 25");
  ok(sp(bucketOut(toks("170 90 802 2 24 45 75 66"), 10, (x) => Math.floor(V(x) / 10) % 10).out) === "802 2 24 45 66 170 75 90" && sp(["2", "802", "24", "45", "66", "170", "75", "90"]) !== sp(RS[1].a), "radix 10's pass: swapping 802 and 2 is the unstable mistake");
  ok(L("7 9 48 8").at === 0 && Qd("7 9 48 8").at === 2 && Qd(KEYS).at === 6 && L(KEYS).at === 2 && Dd("7 9 48 8").at !== Qd("7 9 48 8").at, "hash miscon values: linear vs quadratic vs double");
  ok(L(`${KEYS} d37 d7 d57 d17`).probes.join() === "7,8,9,0,1,2,3", "delete(17) looks at 7, 8, 9, 0, 1, 2, 3");
  ok(Q8.length === 7 && Q8.every((x) => x.at === x.lo) && Math.round(8 * Math.log2(8) / 8) === 3, "8 equal keys: 7 partitions, each pivot stays at the front");
}

/* ---------------------------------------------------------------- 7. numbers in the prose, and the page rules */
{
  const hero = quickTrace(toks("17 17 17 17 17 17"));
  ok(hero.length === 5 && hero.map((x) => x.hi - x.lo + 1).join() === "6,5,4,3,2" && hero.reduce((n, x) => n + x.cmps, 0) === 15 && totalCmps("17 17 17 17 17 17") === 5, "hero: 5 partitions of 6..2 items, 15 comparisons; insertion sort 5");
  has("That is 5 partitions, of 6, 5, 4, 3 and 2 items: 15 comparisons, where insertion sort needs 5.", "hero numbers");
  const ms8 = mergeTrace(toks("5 8 2 9 4 1 3 7"));
  ok(ms8.reduce((n, x) => n + x.cmps, 0) === 16 && 8 * Math.log2(8) === 24, "merge example: 16 comparisons, bound 24");
  has("Here \\(n = 8\\): 3 rows, at most 24 comparisons, and the run above used 16.", "merge rows");
  ok(sp(radixTrace(toks("478 537 9 721 3 38 143 67"))[2].b[0]) === "3 9 38 67", "radix bucket 0 of the 100's pass");
  has("Look at bucket 0 of the 100's pass: 3, 9, 38, 67", "radix example");
  ok(selTrace(toks("3 6 1 5 2")).reduce((n, x) => n + x.cmps, 0) === 4 + 3 + 2 + 1, "selection 3 6 1 5 2 comparisons"); has("\\(4 + 3 + 2 + 1 = 10\\)", "selection sum");
  ok(ins(P1).map((x) => x.swaps).join(" + ") === "1 + 1 + 0 + 4 + 3", "insertion trace swaps"); has("\\(1 + 1 + 0 + 4 + 3 = 9\\)", "insertion sum");
  ok(Dd("7 9 48 8").probes.join() === "8,7,6" && [37, 57].map((k) => 1 + (k % 9)).join() === "2,4", "double hashing: 8 walks 8, 7, 6; 37 and 57 step 2 and 4");
  has("8 steps by 9, so it walks 8, 7, 6", "double hint"); has("37 and 57 share home 7 but step by 2 and 4", "double answer");
  ok(tableRun({ size: 10, mode: "quadratic", ops: KEYS }).slice(5).map((s) => s.probes.join()).join(" ") === "7,8,1 7,8,1,6", "quadratic: 37 and 57 walk 7, 8, 1"); has("37 and 57 both tried 7, 8, 1", "compare solution");
  ok(heapTrace(H3)[0].a.join() === "6,5,4,1,2,3" && floyd(["3", "1", "6", "5", "2", "4"]).join() === "6,5,4,1,2,3", "heap hint: buildHeap of 3 1 6 5 2 4");
  ok((10000 + 121) < 10000 * Math.log2(10000) && 1000 * Math.log2(1000) < 1e4 + 1, "bucket sort size comparisons");
  ok([2, 4, 8, 16].map((n) => (function T(m: number): number { return m === 1 ? 0 : 2 * T(m / 2) + m; })(n)).join() === "2,8,24,64", "T(2), T(4), T(8), T(16)"); has("\\(T(2) = 2\\), \\(T(4) = 8\\), \\(T(8) = 24\\), \\(T(16) = 2 \\cdot 24 + 16 = 64\\)", "recurrence check");

  const pages = [...html.matchAll(/<section class="page" id="([^"]+)"/g)].map((m) => m[1]);
  ok(pages.filter((p) => /^(l12|l13|s5)-/.test(p)).every((p) => html.includes(`<li><a href="#${p}">`)), "every session page is in the rail");
  ok(["l12-goals", "l13-goals", "s5-goals"].every((p) => pages.includes(p)) && ["l12-practice", "l13-practice", "s5-practice"].every((p) => pages.includes(p)), "each session has a goals page and one practice page");
  ok(!pages.some((p) => /quiz|cyu/.test(p)) && !/cyu-list|Check your understanding|details class="notes"|[Ss]lides? \d|talking points/.test(html), "no quiz pages, teaching notes or slide numbers");
  ok(!/brute force/i.test(html), "no brute-force buttons");
  for (const p of pages.filter((x) => /-(goals)$/.test(x))) { const sec = html.slice(html.indexOf(`id="${p}"`), html.indexOf("</section>", html.indexOf(`id="${p}"`))); ok(sec.includes("What this") && /<ol class="goals">/.test(sec), `${p}: point and linked list of pages`); }
}

for (const [m, p] of [[1, 1], [9, 1], [10, 2], [99, 2], [100, 3], [999, 3], [1000, 4], [804, 3]]) ok(Math.floor(Math.log10(m) + 1e-9) + 1 === p && String(m).length === p, `radix: m = ${m} has ${p} base-10 digits, so ${p} passes`);

console.log(`verify-answers: ${pass} passed, ${fail} failed (${keys} auto-graded answer keys, ${mcs} multiple-choice items)`);
process.exit(fail ? 1 : 0);

