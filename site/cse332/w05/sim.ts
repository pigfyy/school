/* CSE 332 week 5 · pure models of the week's code. No DOM. checks/cse332/w05/verify.ts checks these against its own
   independent implementations and against every answer key on the page.
   - SORT: one step list per stepper (insertion, in-place heap sort, merge sort, partition, quicksort, selection,
     bucket and radix sort), each step one meaningful unit with its array, marks, code lines and narration.
   - HASH: Section 5's hash tables, one state per operation (week 4's tables, with g(k) = 1 + k % R). */
import type { HashKind, HashOp, HashResult, HashScenario, HashStep, Probe, Slot, Tombstone } from "../../core/content.ts";
/* SORT ---------------------------------------------------------------- Lectures 12-13, Section 5
   An item is a token: a number ("8"), or a number with a letter that tells equal keys apart ("7a"). Sorts compare
   values only. A step is { a, marks: { index: role }, ptrs: { index: label }, line: [code line indices], say }.
   Narration uses fixed forms that verify.ts rechecks: "9 < 12 is true", "2 ≤ 1 is false", "swap a[4] = 12 and
   a[11] = 11", "lands at index 7". */
const val = (x: string) => parseInt(x, 10);
const parseArr = (s: string | string[]) => String(s).trim().split(/[\s,]+/).filter(Boolean);
const words = (xs: (string | number)[]) => xs.join(" ");
const tf = (b: boolean) => (b ? "true" : "false");
const range = (lo: number, hi: number) => Array.from({ length: Math.max(0, hi - lo + 1) }, (_, k) => lo + k);
const markAll = (idx: number[], role: string, into: Record<number, string> = {}) => { idx.forEach((i) => { into[i] = role; }); return into; };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : /s$/.test(w) ? "es" : "s"}`;
const listAnd = (xs: (string | number)[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

// The code each stepper highlights. Lecture 12's insertion sort with its swap and bound check fixed, the in-place
// heap sort, Lecture 13's merge sort and partition with their bounds fixed, Section 5's selection sort.
const CODE = {
  insertion: [
    "for (i = 1; i < a.length; i++) {",
    "  j = i;",
    "  while (j > 0 && a[j] < a[j - 1]) {",
    "    swap a[j] and a[j - 1];",
    "    j--;",
    "  }",
    "}",
  ],
  heap: [
    "buildHeap(a);",
    "for (i = a.length - 1; i >= 0; i--) {",
    "  temp = a[i];",
    "  a[i] = a[0];",
    "  a[0] = temp;",
    "  percolateDown(0, i);  // the heap is a[0..i-1]",
    "}",
  ],
  merge: [
    "ms_helper(a, low, high) {",
    "  if (low >= high) return;  // 0 or 1 items",
    "  mid = (low + high) / 2;",
    "  ms_helper(a, low, mid);",
    "  ms_helper(a, mid + 1, high);",
    "  merge(a, low, mid, high);",
    "}",
  ],
  partition: [
    "partition(a, lo, hi) {  // the pivot is at a[lo]",
    "  p = a[lo];",
    "  begin = lo + 1;  end = hi;",
    "  while (begin < end) {",
    "    if (a[begin] < p) begin++;",
    "    else { swap a[begin] and a[end]; end--; }",
    "  }",
    "  if (a[begin] < p) { swap a[lo] and a[begin]; return begin; }",
    "  else { swap a[lo] and a[begin - 1]; return begin - 1; }",
    "}",
  ],
  quick: [
    "quicksort(a, lo, hi) {",
    "  if (lo >= hi) return;  // 0 or 1 items",
    "  // the pivot is the first item, a[lo]",
    "  mid = partition(a, lo, hi);",
    "  quicksort(a, lo, mid - 1);",
    "  quicksort(a, mid + 1, hi);",
    "}",
  ],
  selection: [
    "for (i = 0; i < a.length - 1; i++) {",
    "  min = i;",
    "  for (j = i + 1; j < a.length; j++)",
    "    if (a[j] < a[min]) min = j;",
    "  swap a[i] and a[min];",
    "}",
  ],
  bucket: [
    "buckets = k empty lists;",
    "for (x : a) buckets[x].add(x);",
    "i = 0;",
    "for (b = 0; b < k; b++)",
    "  for (x : buckets[b]) a[i++] = x;",
  ],
  radix: [
    "for each digit, 1's first:",
    "  bucket sort a by that digit",
    "  (each bucket keeps arrival order)",
  ],
};

// Lecture 12: insertion sort, one insertion per step. `from` skips insertions that move nothing: a[0..from-1] must
// already be in order, as in the lecture's picture.
/** One step of a sort stepper: the array (each item a token like "8" or "7a"), marks by index (sorted, cur, moved,
    lt, ge, range, pivot), labels by index, the code lines lit, and the words. Each sort adds its own facts. */
export interface SortStep {
  a: string[]; line: number[]; say: string; marks?: Record<number, string>; ptrs?: Record<number, string>;
  i?: number; x?: string; at?: number; swaps?: number; comparisons?: number; size?: number; top?: string;
  blocks?: MergeBlock[]; lo?: number; mid?: number; hi?: number; total?: number; kind?: string; case?: number;
  pivot?: string; depth?: number; done?: number[]; min?: number; buckets?: string[][]; out?: string[]; place?: number; from?: string[];
  /** Two-phase steppers: "look" shows a comparison with nothing moved, "act" does the move it decided. */
  phase?: "start" | "look" | "act"; badge?: { text: string; tone: "yes" | "no" | "act" | "info" };
  /** The label of the button that leads to this step ("Do it →"); the stepper picks one from phase otherwise. */
  btn?: string;
  /** A merge in progress: the two halves, how far each has been taken, the merged list so far, and what is lit. */
  merge?: { L: string[]; R: string[]; l: number; r: number; out: string[]; look: boolean; took?: number; copied?: number };
  /** Bucket walks: the input row's item being placed (inAt) and how many are placed (used), the bucket it goes to,
      the item just placed ([bucket, position]), the read-out cells just written (outFrom..outTo), and digit width. */
  bk?: { inAt?: number; used?: number; to?: number; placed?: [number, number]; outFrom?: number; outTo?: number; width?: number };
  /** quicksort's recursion picture, one block per call */
  qtree?: QNode[];
}
export type MergeBlock = { lo: number; hi: number; depth: number; items: string[]; state: "now" | "sorted" | "split" };
type InsertionData = Pick<SortStep, "i" | "x" | "at" | "swaps" | "comparisons">;
function insertionSteps(arr: string | string[], from = 1) {
  const a = parseArr(arr).slice(), steps: SortStep[] = [];
  for (let i = 1; i < from; i++) if (val(a[i]) < val(a[i - 1])) throw new Error("the skipped prefix is not sorted");
  const snap = (i: number, extra: { marks?: Record<number, string>; ptrs?: Record<number, string>; line?: number[]; data?: InsertionData }, say: string) => steps.push({ a: a.slice(), marks: markAll(range(0, i), "sorted", extra.marks || {}), ptrs: extra.ptrs || {}, line: extra.line || [], say, ...extra.data });
  snap(from - 1, {}, from > 1
    ? `The first ${from} items, ${words(a.slice(0, from))}, are already in order: i = 1 to ${from - 1} each made one comparison and no swaps. The sorted prefix is a[0..${from - 1}].`
    : `The sorted prefix is a[0..0], just ${a[0]}. Each step inserts the next item into it.`);
  for (let i = from; i < a.length; i++) {
    const x = a[i], passed: string[] = [];
    let j = i;
    while (j > 0 && val(a[j]) < val(a[j - 1])) { passed.push(a[j - 1]); [a[j - 1], a[j]] = [a[j], a[j - 1]]; j--; }
    const swaps = passed.length;
    const run = swaps ? `${val(x)} < ${listAnd(passed.map(val))}: ${plural(swaps, "swap")}${j === 0 ? ", and j = 0 stops the loop" : ""}. ` : "";
    const stop = j > 0 ? `${val(x)} < ${val(a[j - 1])} is false: stop${swaps ? "" : ", no swaps"}. ` : "";
    const marks = markAll(range(j + 1, i), "moved", { [j]: "cur" });
    snap(i, { marks, ptrs: { [j]: "x" }, line: swaps ? [1, 2, 3, 4] : [1, 2], data: { i, x, at: j, swaps, comparisons: swaps + (j > 0 ? 1 : 0) } },
      `i = ${i}: insert ${x}. ${run}${stop}${x} ${swaps ? "lands" : "stays"} at index ${j}. The sorted prefix is a[0..${i}].`);
  }
  return steps;
}

// Lecture 12: a max heap in a[0..size-1], children of i at 2i+1 and 2i+2. Percolate down: swap with the larger
// child while it is larger. Returns the narration of the walk.
function percolate(a: string[], k: number, size: number) {
  const said: string[] = [];
  for (;;) {
    const kids = [2 * k + 1, 2 * k + 2].filter((c) => c < size);
    if (!kids.length) { said.push("no children: stop"); break; }
    const c = kids.length === 2 && val(a[kids[1]]) > val(a[kids[0]]) ? kids[1] : kids[0];
    const lt = val(a[k]) < val(a[c]);
    said.push(`${kids.length === 2 ? `children ${a[kids[0]]} and ${a[kids[1]]}` : `child ${a[kids[0]]}`}, ${val(a[k])} < ${val(a[c])} is ${tf(lt)}${lt ? ": swap" : ": stop"}`);
    if (!lt) break;
    [a[k], a[c]] = [a[c], a[k]]; k = c;
  }
  return said;
}
const isMaxHeap = (a: string[], size = a.length) => range(1, size - 1).every((c) => val(a[Math.floor((c - 1) / 2)]) >= val(a[c]));
function buildHeap(arr: string | string[]) { const a = parseArr(arr).slice(); for (let i = Math.floor(a.length / 2) - 1; i >= 0; i--) percolate(a, i, a.length); return a; }
// Lecture 12: in-place heap sort, one extract per step (swap the max to the end, percolate the new root down)
function heapSteps(arr: string | string[]) {
  const input = parseArr(arr), a = buildHeap(input), steps: SortStep[] = [];
  const was = isMaxHeap(input);
  steps.push({ a: a.slice(), size: a.length, marks: {}, ptrs: {}, line: [0], say: was
    ? `buildHeap(a): ${words(a)} is already a max heap, every node larger than its children. The whole array is the heap.`
    : `buildHeap(a) turns ${words(input)} into the max heap ${words(a)}. The whole array is the heap.` });
  for (let i = a.length - 1; i >= 1; i--) {
    const top = a[0], last = a[i];
    [a[0], a[i]] = [a[i], a[0]];
    const walk = percolate(a, 0, i);
    const tail = i === 1 ? " Then i = 0 swaps a[0] with itself: the array is sorted." : "";
    steps.push({ a: a.slice(), size: i, i, top, marks: markAll(range(i, a.length - 1), "sorted"), ptrs: { [i]: "i" }, line: [2, 3, 4, 5],
      say: `i = ${i}: swap a[0] = ${top} and a[${i}] = ${last}. ${top} is in its final place. Percolate ${last} down through a[0..${i - 1}]: ${walk.join("; ")}.${tail}` });
  }
  return steps;
}

// Lecture 13: merge sort as its recursion levels. Every call is a block { lo, hi, depth }; a step is one merge.
// A block shows its items once sorted (single items from the start), else the unsorted items, dimmed.
type Block = { lo: number; hi: number; depth: number; id: number };
function mergeSteps(arr: string | string[]) {
  const a = parseArr(arr).slice(), blocks: Block[] = [], merges: { b: Block; mid: number }[] = [];
  const plan = (lo: number, hi: number, depth: number) => {
    const b = { lo, hi, depth, id: blocks.length };
    blocks.push(b);
    if (lo < hi) { const mid = Math.floor((lo + hi) / 2); plan(lo, mid, depth + 1); plan(mid + 1, hi, depth + 1); merges.push({ b, mid }); }
  };
  if (a.length) plan(0, a.length - 1, 0);
  const sorted = new Map<number, string[]>(blocks.filter((b) => b.lo === b.hi).map((b) => [b.id, [a[b.lo]]]));
  const view = (now: number): MergeBlock[] => blocks.map((b) => ({ lo: b.lo, hi: b.hi, depth: b.depth, items: sorted.get(b.id) || a.slice(b.lo, b.hi + 1), state: b.id === now ? "now" : sorted.has(b.id) ? "sorted" : "split" }));
  const steps: SortStep[] = [{ a: a.slice(), blocks: view(-1), line: [1], say: `Split until every block has one item. ${a.length === 1 ? "One item" : `Each of the ${a.length} items`} is a base case (low >= high), already sorted.` }];
  let total = 0;
  for (const { b, mid } of merges) {
    const L = a.slice(b.lo, mid + 1), R = a.slice(mid + 1, b.hi + 1), out: string[] = [], said: string[] = [];
    let l = 0, r = 0;
    while (l < L.length && r < R.length) {
      const le = val(L[l]) <= val(R[r]);
      said.push(`${val(L[l])} ≤ ${val(R[r])} is ${tf(le)}, take ${le ? L[l] : R[r]}`);
      out.push(le ? L[l++] : R[r++]);
    }
    const rest = [...L.slice(l), ...R.slice(r)];
    out.push(...rest);
    out.forEach((x, k) => { a[b.lo + k] = x; });
    sorted.set(b.id, out.slice());
    total += said.length;
    steps.push({ a: a.slice(), blocks: view(b.id), line: [5], lo: b.lo, mid, hi: b.hi, comparisons: said.length, total,
      say: `low = ${b.lo}, mid = ${mid}, high = ${b.hi}: merge ${words(L)} and ${words(R)}. ${said.join("; ")}; copy the rest: ${words(rest)}. ${plural(said.length, "comparison")}: ${words(out)}.` });
  }
  return steps;
}

// Lecture 13: the lecture's partition of a[lo..hi] around p = a[lo]. A step is a run of Begin moves, one swap, or
// the final placement of the pivot. Returns the steps and where the pivot landed.
function partitionRun(a: string[], lo: number, hi: number) {
  const p = a[lo], steps: SortStep[] = [], comparisons: boolean[] = [];
  let b = lo + 1, e = hi, run: string[] = [];
  const ptrs = () => (b === e ? { [b]: "begin=end" } : { [b]: "begin", [e]: "end" });
  const marks = () => markAll(range(e + 1, hi), "ge", markAll(range(lo + 1, b - 1), "lt", { [lo]: "pivot" }));
  const snap = (line: number[], say: string, extra: Pick<SortStep, "kind"> = {}) => steps.push({ a: a.slice(), marks: marks(), ptrs: ptrs(), line, say, ...extra });
  snap([1, 2], `The pivot p = ${p} is a[${lo}]. begin = ${b}, end = ${e}.`, { kind: "start" });
  const flush = () => {
    if (!run.length) return;
    const stop = b === e ? ` begin = end = ${b}: the loop stops.` : "";
    snap([3, 4], `${run.join(", ")}: begin moves right to index ${b}.${stop}`, { kind: "run" });
    run = [];
  };
  while (b < e) {
    const lt = val(a[b]) < val(p);
    comparisons.push(lt);
    if (lt) { run.push(`${val(a[b])} < ${val(p)} is true`); b++; continue; }
    flush();
    const x = a[b], y = a[e];
    [a[b], a[e]] = [a[e], a[b]]; e--;
    const stop = b === e ? ` begin = end = ${b}: the loop stops.` : "";
    snap([3, 5], `${val(x)} < ${val(p)} is false: swap a[${b}] = ${x} and a[${e + 1}] = ${y}, and end moves left to index ${e}.${stop}`, { kind: "swap" });
  }
  flush();
  const lt = val(a[b]) < val(p);
  comparisons.push(lt);
  const at = lt ? b : b - 1;
  const meet = `begin and end meet at a[${b}] = ${a[b]}. ${val(a[b])} < ${val(p)} is ${tf(lt)}: `;
  const place = at === lo ? `the pivot goes at a[${b - 1}], where it already is.` : `swap the pivot with a[${at}] = ${a[at]}${lt ? "" : ", just left of begin"}.`;
  [a[lo], a[at]] = [a[at], a[lo]];
  steps.push({ a: a.slice(), marks: markAll(range(at + 1, hi), "ge", markAll(range(lo, at - 1), "lt", { [at]: "cur" })), ptrs: { [b]: "begin=end" }, line: [lt ? 7 : 8], kind: "place", at, case: lt ? 1 : 2,
    say: `${meet}${place} ${p} lands at index ${at}: everything left of it is < ${val(p)}, everything right of it is ≥ ${val(p)}.` });
  return { steps, at, comparisons: comparisons.length };
}
const partitionSteps = (arr: string | string[]) => partitionRun(parseArr(arr).slice(), 0, parseArr(arr).length - 1).steps;

// The same partition for the stepper, two steps per comparison: a "look" step where nothing moves (the two items
// compared are outlined, the comparison and its outcome are shown, and the item it will swap with is marked), then
// an "act" step that does the move. Same comparisons, same states as partitionRun.
function partitionWalk(arr: string | string[]) {
  const a = parseArr(arr).slice(), lo = 0, hi = a.length - 1, p = a[lo], steps: SortStep[] = [];
  let b = lo + 1, e = hi;
  const ptrs = (bb = b, ee = e) => (bb === ee ? { [bb]: "begin=end" } : { [bb]: "begin", [ee]: "end" });
  const marks = (extra: Record<number, string> = {}) => ({ ...markAll(range(e + 1, hi), "ge", markAll(range(lo + 1, b - 1), "lt", { [lo]: "pivot" })), ...extra });
  const push = (s: Omit<SortStep, "a">) => steps.push({ a: a.slice(), ...s });
  push({ line: [1, 2], phase: "start", marks: marks(), ptrs: ptrs(), badge: { text: `p = ${val(p)}, begin = ${b}, end = ${e}`, tone: "info" }, say: `The pivot is p = ${p}, at a[${lo}]. begin starts at ${b} and end at ${e}. Everything between them is unchecked: each item will be compared with ${p} once.` });
  while (b < e) {
    const x = a[b], lt = val(x) < val(p);
    push({ line: [3, 4], phase: "look", marks: marks(lt ? { [b]: "cmp" } : { [b]: "cmp", [e]: "to" }), ptrs: ptrs(),
      badge: { text: `a[begin] < p:  ${val(x)} < ${val(p)} → ${tf(lt)}`, tone: lt ? "yes" : "no" },
      say: lt ? `Compare a[begin] = ${x} with the pivot. ${val(x)} < ${val(p)} is true: ${x} belongs on the left, where it already is. So begin just moves past it.`
        : `Compare a[begin] = ${x} with the pivot. ${val(x)} < ${val(p)} is false: ${x} belongs on the right. It will swap with a[end] = ${a[e]}, the outlined item at the back.` });
    if (lt) {
      b++;
      const stop = b === e ? ` Now begin = end = ${b}: the loop stops.` : "";
      push({ line: [4], phase: "act", marks: marks({ [b - 1]: "lt-new" }), ptrs: ptrs(), badge: { text: `begin: ${b - 1} → ${b}`, tone: "act" },
        say: `begin moves right to index ${b}. ${x} is now inside the less-than side.${stop}` });
    } else {
      const y = a[e];
      [a[b], a[e]] = [a[e], a[b]]; e--;
      const stop = b === e ? ` Now begin = end = ${b}: the loop stops.` : ` begin stays at ${b}: ${y} came from the back unchecked, so it is compared next.`;
      push({ line: [5], phase: "act", marks: marks({ [b]: "moved", [e + 1]: "ge-new" }), ptrs: ptrs(), badge: { text: `swap a[${b}] ↔ a[${e + 1}], end: ${e + 1} → ${e}`, tone: "act" },
        say: `Swap a[${b}] and a[${e + 1}]: ${x} goes to the back, on the at-least side, and ${y} comes to a[${b}]. end moves left to ${e}.${stop}` });
    }
  }
  const lt = val(a[b]) < val(p), at = lt ? b : b - 1;
  push({ line: [lt ? 7 : 8], phase: "look", marks: marks(at === b ? { [b]: "cmp" } : { [b]: "cmp", [at]: "to" }), ptrs: ptrs(),
    badge: { text: `a[begin] < p:  ${val(a[b])} < ${val(p)} → ${tf(lt)}`, tone: lt ? "yes" : "no" },
    say: `begin and end meet at a[${b}] = ${a[b]}, which was never compared. One last comparison decides where the pivot goes. ${val(a[b])} < ${val(p)} is ${tf(lt)}: ${lt ? `${a[b]} belongs left of the pivot, so the pivot swaps with a[${b}] itself.` : `${a[b]} belongs right of the pivot, so the pivot swaps with a[${at}], the last item less than it${at === lo ? ": that's the pivot's own spot" : ""}.`}` });
  const moved = a[at];
  [a[lo], a[at]] = [a[at], a[lo]];
  push({ line: [lt ? 7 : 8], phase: "act", marks: markAll(at !== lo ? [lo] : [], "moved", { ...markAll(range(at + 1, hi), "ge", markAll(range(lo + 1, at - 1), "lt")), [at]: "cur" }), ptrs: { [b]: "begin=end" }, at, case: lt ? 1 : 2,
    badge: { text: at === lo ? `pivot stays at a[${lo}]` : `swap a[${lo}] ↔ a[${at}]`, tone: "act" },
    say: `${at === lo ? `The pivot stays at a[${lo}].` : `Swap a[${lo}] and a[${at}]: ${moved} goes to the front and ${p} to index ${at}.`} ${p} lands at index ${at}: everything left of it is < ${val(p)}, everything right of it is ≥ ${val(p)}. That is its final place in the sorted array.` });
  return steps;
}

// Lecture 13: quicksort with the first item as the pivot, one partition per step
export type QuickCall = { lo: number; hi: number; pivot: string; at: number; depth: number; comparisons: number };
function quickSteps(arr: string | string[]) {
  const a = parseArr(arr).slice(), done = new Set<number>(), steps: SortStep[] = [], calls: QuickCall[] = [];
  let total = 0;
  steps.push({ a: a.slice(), marks: {}, ptrs: {}, line: [], say: `quicksort(a, 0, ${a.length - 1}). Each step is one partition; the pivot is always the first item of its range.`, done: [] });
  const qs = (lo: number, hi: number, depth: number): void => {
    if (lo > hi) return;
    if (lo === hi) { done.add(lo); return; }
    const p = a[lo], r = partitionRun(a, lo, hi);
    total += r.comparisons;
    done.add(r.at);
    const sides: string[] = [];
    for (const [x, y, name] of [[lo, r.at - 1, "left"], [r.at + 1, hi, "right"]] as const) {
      if (x > y) sides.push(`nothing on the ${name}`);
      else if (x === y) { sides.push(`one item on the ${name}, ${a[x]}, already in place`); done.add(x); }
      else sides.push(`a[${x}..${y}] on the ${name} to sort next`);
    }
    calls.push({ lo, hi, pivot: p, at: r.at, depth, comparisons: r.comparisons });
    const marks = markAll([...done], "sorted", markAll(range(lo, hi), "range"));
    marks[r.at] = "cur";
    steps.push({ a: a.slice(), marks, ptrs: { [r.at]: "pivot" }, line: [3], lo, hi, at: r.at, pivot: p, depth, comparisons: r.comparisons, total, done: [...done],
      say: `quicksort(a, ${lo}, ${hi}): partition around ${p} with ${plural(r.comparisons, "comparison")}. ${p} lands at index ${r.at}; ${sides.join(", ")}.` });
    qs(lo, r.at - 1, depth + 1);
    qs(r.at + 1, hi, depth + 1);
  };
  qs(0, a.length - 1, 1);
  return Object.assign(steps, { calls, total });
}

// Section 5: selection sort, one pass (find the smallest of the rest, swap it to the front) per step
function selectionSteps(arr: string | string[]) {
  const a = parseArr(arr).slice(), steps: SortStep[] = [];
  steps.push({ a: a.slice(), marks: {}, ptrs: {}, line: [], say: "Each step finds the smallest item of the unsorted part and swaps it to the front of that part." });
  let total = 0;
  for (let i = 0; i < a.length - 1; i++) {
    let m = i;
    for (let j = i + 1; j < a.length; j++) if (val(a[j]) < val(a[m])) m = j;
    const c = a.length - 1 - i, x = a[i], y = a[m];
    total += c;
    [a[i], a[m]] = [a[m], a[i]];
    const last = i === a.length - 2 ? ` The last item, ${a[i + 1]}, is the largest: sorted.` : "";
    const marks = markAll(range(0, i - 1), "sorted");
    if (m !== i) marks[m] = "moved";
    marks[i] = "cur";
    if (last) marks[i + 1] = "sorted";
    steps.push({ a: a.slice(), marks, ptrs: m !== i ? { [i]: "i", [m]: "min" } : { [i]: "i = min" }, line: [1, 2, 3, 4], i, min: m, comparisons: c, total,
      say: `i = ${i}: the smallest of a[${i}..${a.length - 1}] is ${y}, at index ${m} (${plural(c, "comparison")}). ${m === i ? `It is already at index ${i}: swap a[${i}] with itself.` : `Swap a[${i}] = ${x} and a[${m}] = ${y}.`}${last}` });
  }
  return Object.assign(steps, { total });
}

// Lecture 13: bucket sort of integers 0..k-1 (distribute, then read the buckets out in order) and LSD radix sort,
// one bucket pass per digit. Buckets keep arrival order.
const bucketsBy = (a: string[], k: number, key: (x: string) => number) => { const bs: string[][] = Array.from({ length: k }, () => []); a.forEach((x) => bs[key(x)].push(x)); return bs; };
function bucketSteps(arr: string | string[], k: number): SortStep[] {
  const a = parseArr(arr), bs = bucketsBy(a, k, val), out = bs.flat();
  const empty: string[][] = Array.from({ length: k }, () => []);
  return [
    { a: a.slice(), buckets: empty, out: [], line: [0], say: `${k} empty buckets, numbered 0 to ${k - 1}: one for each possible value.` },
    { a: a.slice(), buckets: bs, out: [], line: [1], say: `Each item goes in the bucket with its own number, in input order: ${a.map((x) => `${x} → bucket ${val(x)}`).join(", ")}.` },
    { a: out.slice(), buckets: bs, out, line: [2, 3, 4], say: `Read the buckets out from 0 to ${k - 1}: ${words(out)}. Each item was handled once, and each bucket looked at once.` },
  ];
}
const digitAt = (x: string, place: number) => Math.floor(val(x) / place) % 10;
const PLACE: Record<number, string> = { 1: "1's", 10: "10's", 100: "100's", 1000: "1000's" };
function radixSteps(arr: string | string[]) {
  let a = parseArr(arr).slice();
  const max = Math.max(0, ...a.map(val)), steps: SortStep[] = [];
  steps.push({ a: a.slice(), buckets: Array.from({ length: 10 }, () => []), out: [], line: [], place: 0, say: `The largest value is ${max}, so ${plural(String(max).length, "pass")} of bucket sort with 10 buckets, one per digit, starting with the 1's digit.` });
  for (let place = 1; place <= Math.max(1, max); place *= 10) {
    const bs = bucketsBy(a, 10, (x) => digitAt(x, place));
    const out = bs.flat();
    const next = place * 10 <= max ? "" : " That was the last digit: sorted.";
    steps.push({ a: out.slice(), from: a.slice(), buckets: bs, out, line: [0, 1, 2], place,
      say: `${PLACE[place]} digit: ${a.map((x) => `${x} → ${digitAt(x, place)}`).join(", ")}. Read the buckets out in order: ${words(out)}.${next}` });
    a = out;
  }
  return steps;
}


/* WALKS ---------------------------------------------------------------- Lecture 13's steppers, two-phase
   Each decision gets a "look" step that moves nothing (what is compared or chosen is outlined, and a badge says the
   comparison and its outcome), then an "act" step that does the move. The states match the coarse step lists above. */
function mergeWalk(arr: string | string[]) {
  const a = parseArr(arr).slice(), blocks: Block[] = [], merges: { b: Block; mid: number }[] = [];
  const plan = (lo: number, hi: number, depth: number) => {
    const b = { lo, hi, depth, id: blocks.length };
    blocks.push(b);
    if (lo < hi) { const mid = Math.floor((lo + hi) / 2); plan(lo, mid, depth + 1); plan(mid + 1, hi, depth + 1); merges.push({ b, mid }); }
  };
  if (a.length) plan(0, a.length - 1, 0);
  const sorted = new Map<number, string[]>(blocks.filter((b) => b.lo === b.hi).map((b) => [b.id, [a[b.lo]]]));
  const view = (now: number): MergeBlock[] => blocks.map((b) => ({ lo: b.lo, hi: b.hi, depth: b.depth, items: sorted.get(b.id) || a.slice(b.lo, b.hi + 1), state: b.id === now ? "now" : sorted.has(b.id) ? "sorted" : "split" }));
  const steps: SortStep[] = [{ a: a.slice(), blocks: view(-1), line: [1], phase: "start", badge: { text: `${a.length} blocks of one item: each already sorted`, tone: "info" },
    say: `Split until every block has one item. ${a.length === 1 ? "One item" : `Each of the ${a.length} items`} is a base case (low >= high), already sorted. Now merge back up, two sorted blocks at a time.` }];
  let total = 0;
  for (const { b, mid } of merges) {
    const L = a.slice(b.lo, mid + 1), R = a.slice(mid + 1, b.hi + 1), out: string[] = [];
    let l = 0, r = 0, first = true;
    while (l < L.length && r < R.length) {
      const le = val(L[l]) <= val(R[r]), x = le ? L[l] : R[r];
      const tie = val(L[l]) === val(R[r]) ? " On a tie the left one goes first: that keeps merge sort stable." : "";
      steps.push({ a: a.slice(), blocks: view(b.id), line: [5], phase: "look", lo: b.lo, mid, hi: b.hi, merge: { L, R, l, r, out: out.slice(), look: true },
        badge: { text: `${val(L[l])} ≤ ${val(R[r])} → ${tf(le)}`, tone: le ? "yes" : "no" }, btn: first ? "Next merge →" : "Next comparison →",
        say: `${first ? `Merge ${words(L)} (left) and ${words(R)} (right) into a[${b.lo}..${b.hi}]. ` : ""}Compare the two fronts: ${val(L[l])} ≤ ${val(R[r])} is ${tf(le)}, so ${x} ${le ? "(left)" : "(right)"} is the smaller one and goes next.${tie}` });
      first = false;
      out.push(le ? L[l++] : R[r++]);
      total++;
      const took = out.length - 1;
      if (l < L.length && r < R.length) {
        steps.push({ a: a.slice(), blocks: view(b.id), line: [5], phase: "act", lo: b.lo, mid, hi: b.hi, merge: { L, R, l, r, out: out.slice(), look: false, took },
          badge: { text: `take ${x}`, tone: "act" }, say: `${x} moves to the merged row. The ${le ? "left" : "right"} side's next item is now its front.` });
        continue;
      }
      const rest = [...L.slice(l), ...R.slice(r)], side = l < L.length ? "left" : "right", empty = l < L.length ? "right" : "left";
      out.push(...rest);
      out.forEach((y, k) => { a[b.lo + k] = y; });
      sorted.set(b.id, out.slice());
      steps.push({ a: a.slice(), blocks: view(b.id), line: [5], phase: "act", lo: b.lo, mid, hi: b.hi, total, merge: { L, R, l: L.length, r: R.length, out: out.slice(), look: false, took, copied: rest.length },
        badge: { text: `take ${x}, copy ${words(rest)}`, tone: "act" },
        say: `${x} moves to the merged row. The ${empty} side is empty, so the rest of the ${side} side, ${words(rest)}, is copied without comparing. a[${b.lo}..${b.hi}] = ${words(out)}: sorted.${b.depth === 0 ? ` That was the last merge: ${total} comparisons in all.` : ""}` });
    }
  }
  return steps;
}

/** One call in quicksort's recursion picture: its range and depth, the items it holds (before it runs; after its
    partition once done), where its pivot landed, and its state: waiting, running now, partitioned, or a base case. */
export type QNode = { lo: number; hi: number; depth: number; state: "todo" | "now" | "done" | "base"; items: string[]; at?: number };
function quickWalk(arr: string | string[]) {
  const a = parseArr(arr).slice(), n = a.length, done = new Set<number>(), nodes: QNode[] = [], steps: SortStep[] = [];
  let total = 0;
  const tree = () => nodes.map((x) => ({ ...x, items: x.items.slice() }));
  const fresh = (lo: number, hi: number, depth: number): QNode | null => {
    if (lo > hi) return null;
    const node: QNode = { lo, hi, depth, state: lo === hi ? "base" : "todo", items: a.slice(lo, hi + 1) };
    if (lo === hi) done.add(lo);
    nodes.push(node);
    return node;
  };
  const span = (lo: number, hi: number) => (lo === hi ? `a[${lo}]` : `a[${lo}..${hi}]`);
  const root = fresh(0, n - 1, 0);
  steps.push({ a: a.slice(), marks: markAll([...done], "sorted"), ptrs: {}, line: [], qtree: tree(), phase: "start", badge: { text: `quicksort(a, 0, ${n - 1})`, tone: "info" },
    say: `quicksort(a, 0, ${n - 1}). Each call takes two presses: first its range and pivot, with nothing moved; then the partition: smaller items to the pivot's left, the rest to its right, and the pivot in its final place. Below the array, each row is one level of calls. Dashed blocks are calls still waiting.` });
  const waiting: string[] = []; // ranges called later, most recent first (the call stack's pending right sides)
  const qs = (node: QNode | null, why: string): void => {
    if (!node || node.state === "base") return;
    const { lo, hi } = node, p = a[lo];
    node.state = "now";
    const look = markAll([...done], "sorted", markAll(range(lo, hi), "range"));
    look[lo] = "cmp";
    const wait = waiting.length ? ` Still waiting: ${waiting.map((r) => `quicksort of ${r}`).join(", then ")}.` : "";
    steps.push({ a: a.slice(), marks: look, ptrs: { [lo]: "pivot", ...(hi > lo ? { [hi]: "hi" } : {}) }, line: [1, 2], phase: "look", lo, hi, pivot: p, qtree: tree(),
      badge: { text: `quicksort(a, ${lo}, ${hi}): pivot ${p}`, tone: "info" }, btn: "Next call →",
      say: `${why} It sorts ${span(lo, hi)}: ${words(a.slice(lo, hi + 1))}. The pivot is its first item, ${p}. Partition will send every item less than ${val(p)} to its left and the rest to its right.${wait}` });
    const r = partitionRun(a, lo, hi);
    total += r.comparisons;
    done.add(r.at);
    node.state = "done"; node.at = r.at; node.items = a.slice(lo, hi + 1);
    const L = a.slice(lo, r.at), R = a.slice(r.at + 1, hi + 1);
    const left = fresh(lo, r.at - 1, node.depth + 1), right = fresh(r.at + 1, hi, node.depth + 1);
    const act = markAll([...done], "sorted", markAll(range(r.at + 1, hi), "ge", markAll(range(lo, r.at - 1), "lt")));
    act[r.at] = "cur";
    for (const i of done) if (i !== r.at) act[i] = "sorted";
    const sideSay = (xs: string[], name: string, nd: QNode | null) => (!xs.length ? `nothing goes ${name}` : `${words(xs)} ${xs.length === 1 ? "goes" : "go"} ${name}${nd?.state === "base" ? ` (one item: already in place)` : ""}`);
    const next = left && left.state === "todo" ? `Next: the left side, ${span(left.lo, left.hi)}${right && right.state === "todo" ? `; the right side, ${span(right.lo, right.hi)}, waits until the left is sorted` : ""}.`
      : right && right.state === "todo" ? `Next: the right side, ${span(right.lo, right.hi)}.` : waiting.length ? `Both sides are done. Back to the waiting call: quicksort of ${waiting[0]}.` : "";
    steps.push({ a: a.slice(), marks: act, ptrs: { [r.at]: "pivot" }, line: [3], phase: "act", lo, hi, at: r.at, pivot: p, comparisons: r.comparisons, total, done: [...done], qtree: tree(),
      badge: { text: `${p} → index ${r.at}: ${L.length} left, ${R.length} right`, tone: "act" },
      say: `Partition (${plural(r.comparisons, "comparison")}): ${sideSay(L, "left", left)}, ${sideSay(R, "right", right)}. ${p} lands at index ${r.at}, its final place. ${next}`.trim() });
    const rightTodo = right && right.state === "todo";
    if (rightTodo) waiting.unshift(span(right!.lo, right!.hi));
    qs(left, `This call is the left side of the call on ${span(lo, hi)}.`);
    if (rightTodo) waiting.shift();
    qs(right, `This call is the right side of the call on ${span(lo, hi)}; ${left ? "its left side is done" : "its left side had nothing to sort"}.`);
  };
  qs(root, "The first call covers the whole array.");
  const last = steps.at(-1)!;
  last.say = `${last.say} Every item is in its final place: sorted, ${total} comparisons in all.`;
  return Object.assign(steps, { total });
}

function bucketWalk(arr: string | string[], k: number) {
  const input = parseArr(arr), n = input.length, bs: string[][] = Array.from({ length: k }, () => []), out: string[] = [];
  const steps: SortStep[] = [];
  const snap = (s: Omit<SortStep, "a" | "buckets" | "out" | "from">) => steps.push({ a: out.length === n ? out.slice() : input.slice(), from: input.slice(), buckets: bs.map((b) => b.slice()), out: out.slice(), ...s });
  snap({ line: [0], phase: "start", bk: { used: 0 }, badge: { text: `${k} empty buckets, 0 to ${k - 1}`, tone: "info" }, say: `${k} empty buckets, numbered 0 to ${k - 1}: one for each possible value. Each item goes in the bucket with its own number.` });
  input.forEach((x, i) => {
    const v = val(x), ahead = bs[v].length ? ` Bucket ${v} already holds ${words(bs[v])}; ${x} goes behind, since it arrived later.` : "";
    snap({ line: [1], phase: "look", bk: { inAt: i, used: i, to: v }, badge: { text: `${x} → bucket ${v}`, tone: "info" }, btn: "Next item →",
      say: `Next input item: a[${i}] = ${x}. Its value is ${v}, so it goes in bucket ${v}.${ahead}` });
    bs[v].push(x);
    snap({ line: [1], phase: "act", bk: { used: i + 1, placed: [v, bs[v].length - 1] }, badge: { text: `bucket ${v}: ${words(bs[v])}`, tone: "act" }, say: `${x} is now at the back of bucket ${v}.${i === n - 1 ? " Every item is in a bucket." : ""}` });
  });
  let skipped: number[] = [];
  bs.forEach((b, j) => {
    if (!b.length) { skipped.push(j); return; }
    const from = out.length;
    out.push(...b);
    const skip = skipped.length ? `Bucket${skipped.length > 1 ? "s" : ""} ${listAnd(skipped)} ${skipped.length > 1 ? "are" : "is"} empty: nothing to copy. ` : "";
    skipped = [];
    const lastFull = bs.slice(j + 1).every((x) => !x.length);
    snap({ line: [2, 3, 4], phase: "act", bk: { used: n, outFrom: from, outTo: out.length - 1 }, badge: { text: `bucket ${j} → ${words(b)}`, tone: "act" }, btn: "Read next bucket →",
      say: `${skip}Copy bucket ${j}, front to back: ${words(b)} goes to a[${from}..${out.length - 1}].${lastFull ? ` ${bs.length - 1 > j ? `The rest are empty. ` : ""}Sorted: ${words(out)}. Each item was handled twice and each bucket looked at once: Θ(n + k).` : ""}` });
  });
  return steps;
}

function radixWalk(arr: string | string[]) {
  let a = parseArr(arr).slice();
  const max = Math.max(0, ...a.map(val)), width = String(max).length, steps: SortStep[] = [];
  const empty = () => Array.from({ length: 10 }, (): string[] => []);
  steps.push({ a: a.slice(), from: a.slice(), buckets: empty(), out: [], line: [], place: 0, phase: "start", bk: { width }, badge: { text: `largest ${max}: ${plural(width, "pass")}`, tone: "info" },
    say: `The largest value is ${max}, ${plural(width, "digit")}, so ${plural(width, "pass")} of bucket sort with 10 buckets, one per digit value. Shorter numbers count as having leading zeros (9 is 0${width > 2 ? "0" : ""}9). Start with the 1's digit.` });
  for (let place = 1; place <= Math.max(1, max); place *= 10) {
    const ds = a.map((x) => digitAt(x, place)), bs = bucketsBy(a, 10, (x) => digitAt(x, place)), out = bs.flat(), last = place * 10 > max;
    steps.push({ a: a.slice(), from: a.slice(), buckets: empty(), out: [], line: [0], place, phase: "look", bk: { width }, badge: { text: `${PLACE[place]} digits: ${ds.join(" ")}`, tone: "info" }, btn: "Next digit →",
      say: `Pass ${String(place).length}: look only at the ${PLACE[place]} digit, highlighted. Each item goes in the bucket for that digit, in the order the items stand now.` });
    steps.push({ a: a.slice(), from: a.slice(), buckets: bs, out: [], line: [1, 2], place, phase: "act", bk: { width }, badge: { text: `into buckets by the ${PLACE[place]} digit`, tone: "act" },
      say: `${a.map((x, i) => `${x} → ${ds[i]}`).join(", ")}. Items with the same digit keep their order inside a bucket.` });
    steps.push({ a: out.slice(), from: a.slice(), buckets: bs, out, line: [1, 2], place, phase: "act", bk: { width, outFrom: 0, outTo: out.length - 1 }, badge: { text: `read out: ${words(out)}`, tone: "act" }, btn: "Read out →",
      say: `Read the buckets out from 0 to 9: ${words(out)}. Now the items are sorted by their last ${plural(String(place).length, "digit")}.${last ? " That was the last digit: sorted." : ""}` });
    a = out;
  }
  return steps;
}

// Section 5: the decision tree that sorts three items a, b, c with comparisons
/** A comparison sort's decision tree: a question with a subtree for each answer, or a leaf naming the order found. */
export type Order = `${string}<${string}<${string}`;
export type Decision = Order | { q: string; yes: Decision; no: Decision };
const DECISION3: Decision = {
  q: "a < b",
  yes: { q: "b < c", yes: "a<b<c", no: { q: "a < c", yes: "a<c<b", no: "c<a<b" } },
  no: { q: "a < c", yes: "b<a<c", no: { q: "b < c", yes: "b<c<a", no: "c<b<a" } },
};

// a still picture of an array, no sort run
const arraySteps = (arr: string | string[]): SortStep[] => [{ a: parseArr(arr), marks: {}, ptrs: {}, line: [], say: "" }];
const SORTS = { array: arraySteps, insertion: insertionSteps, heap: heapSteps, merge: mergeSteps, partition: partitionSteps, quick: quickSteps, selection: selectionSteps, bucket: bucketSteps, radix: radixSteps };

/* HASH ---------------------------------------------------------------- Section 5's hash tables (week 4's lessons)
   Keys are whole numbers and h(k) = k, so a key's home slot is k % size. hashRun plays one scenario and returns one
   state per operation (state 0 is the empty table), each with its probes and a narration in a fixed form that
   verify.ts rechecks: "k % m = j", "i = 2: (8 + 2) % 10 = 0 is empty", "slot 9 has 9".
   mode: "chain" (a list per slot, new keys on the end) | "linear" | "quadratic" | "double" (g(k) = 1 + k % R).
   ops: "7 9 f17 d37": insert 7, insert 9, find 17, delete 37 with a tombstone. */
const TOMB: Tombstone = "✝";
const mod = (x: number, m: number) => ((x % m) + m) % m;
const OPS: Record<string, HashKind> = { f: "find", d: "delete" };
const parseOps = (s: string): HashOp[] => (s.trim() ? s.trim().split(/\s+/) : []).map((w) => (/^\d+$/.test(w) ? { kind: "insert", key: Number(w) } : { kind: OPS[w[0]], key: Number(w.slice(1)) }));
const PROBE: Record<string, { at: (h: number, i: number, m: number, s: number) => number; expr: (h: number, i: number, s: number) => string }> = {
  linear: { at: (h, i, m) => (h + i) % m, expr: (h, i) => `(${h} + ${i})` },
  quadratic: { at: (h, i, m) => (h + i * i) % m, expr: (h, i) => `(${h} + ${i}²)` },
  double: { at: (h, i, m, s) => (h + i * s) % m, expr: (h, i, s) => `(${h} + ${i}·${s})` },
};
const holds = (v: Slot) => (v === null ? "is empty" : v === TOMB ? "has a tombstone" : `has ${v}`);
const list = (xs: (number | string)[]) => xs.join(", ");

function hashRun({ size, mode, R = 0, ops }: HashScenario) {
  const slots: Slot[] = Array.from({ length: size }, () => (mode === "chain" ? [] : null));
  let n = 0, opi = -1;
  const steps: HashStep[] = [];
  const snap = (op: HashOp | null, extra: HashResult) => steps.push({ size, mode, n, op, opi, slots: slots.map((v) => (Array.isArray(v) ? [...v] : v)), probes: [], at: -1, ...extra });
  snap(null, { say: `An empty table of size ${size}.` });

  function walk(k: number, stop: (v: Slot) => boolean) {
    const h = mod(k, size), s = mode === "double" ? 1 + mod(k, R) : 0, P = PROBE[mode], probes: (Probe & { v: Slot })[] = [];
    for (let i = 0; i < size; i++) {
      const at = P.at(h, i, size, s), v = slots[at]!;
      probes.push({ i, at, v });
      if (stop(v)) break;
    }
    const lines = probes.map(({ i, at, v }) => `i = ${i}: ${i ? `${P.expr(h, i, s)} % ${size} = ${at}` : `slot ${at}`} ${holds(v)}`);
    const head = `${k} % ${size} = ${h}.${mode === "double" ? ` g(${k}) = 1 + ${k} % ${R} = ${s}.` : ""}`;
    return { probes, lines, head };
  }
  const sentences = (lines: string[]) => lines.map((l) => `${l}.`).join(" ");

  function insertOpen(k: number): HashResult {
    const w = walk(k, (v) => v === null || v === k);
    const last = w.probes.at(-1)!, tomb = w.probes.find((p) => p.v === TOMB);
    const probes = w.probes.map(({ i, at }) => ({ i, at }));
    if (last.v === k) return { probes, at: last.at, result: "dup", say: `insert ${k}: ${w.head} ${sentences(w.lines.slice(0, -1))} ${w.lines.at(-1)}: ${k} is already there, so insert just updates its value.`.replace(/ {2}/g, " ") };
    if (last.v !== null && !tomb) return { probes, at: -1, result: "full", say: `insert ${k}: ${w.head} Probes i = 0 to ${size - 1} visit ${list(w.probes.map((p) => p.at))}, all taken. From i = ${size} on the indices repeat, so the insert fails.` };
    const at = tomb ? tomb.at : last.at;
    slots[at] = k; n++;
    const end = tomb ? `${w.lines.at(-1)}, so ${k} isn't in the table. It goes in the first tombstone's slot, ${at}.` : `${w.lines.at(-1)}, so ${k} goes there.`;
    return { probes, at, result: "placed", say: `insert ${k}: ${w.head} ${sentences(w.lines.slice(0, -1))} ${end}`.replace(/ {2}/g, " ") };
  }
  function findOpen(k: number, verb: string) {
    const w = walk(k, (v) => v === null || v === k);
    const last = w.probes.at(-1)!, probes = w.probes.map(({ i, at }) => ({ i, at }));
    const tail = last.v === k ? `: found after ${w.probes.length} probe${w.probes.length > 1 ? "s" : ""}.` : last.v === null ? `: ${k} is not in the table.` : `. From i = ${size} on the indices repeat: ${k} is not in the table.`;
    const lines = w.lines.map((l, j) => (j < w.lines.length - 1 && w.probes[j].v === TOMB ? `${l}: keep going` : l));
    return { probes, at: last.v === k ? last.at : -1, result: last.v === k ? "found" : "missing", say: `${verb} ${k}: ${w.head} ${sentences(lines.slice(0, -1))} ${lines.at(-1)}${tail}`.replace(/ {2}/g, " ") };
  }
  function chainOp(kind: HashKind, k: number): HashResult {
    const h = mod(k, size), b = slots[h] as number[], has = b.indexOf(k);
    const holdsTxt = b.length ? `Chain ${h} holds ${list(b)}` : `Chain ${h} is empty`;
    const probes = [{ i: 0, at: h }];
    if (kind === "find") return { probes, at: has >= 0 ? h : -1, hit: k, result: has >= 0 ? "found" : "missing", say: `find ${k}: ${k} % ${size} = ${h}. ${holdsTxt}${has >= 0 ? `: found on comparison ${has + 1}.` : `${b.length ? `: ${b.length} comparison${b.length > 1 ? "s" : ""}, no match` : ""}, so ${k} is not in the table.`}` };
    if (kind === "delete") { if (has >= 0) { b.splice(has, 1); n--; } return { probes, at: has >= 0 ? h : -1, result: has >= 0 ? "deleted" : "missing", say: `delete ${k}: ${k} % ${size} = ${h}. ${holdsTxt}${has >= 0 ? `: remove ${k} from it.` : ", so there is nothing to delete."}` }; }
    if (has >= 0) return { probes, at: h, hit: k, result: "dup", say: `insert ${k}: ${k} % ${size} = ${h}. ${holdsTxt}, so insert just updates ${k}'s value.` };
    b.push(k); n++;
    return { probes, at: h, hit: k, result: "placed", say: `insert ${k}: ${k} % ${size} = ${h}. ${b.length > 1 ? `Chain ${h} holds ${list(b.slice(0, -1))}. ${k} isn't there, so it goes on the end.` : `Chain ${h} is empty, so ${k} starts it.`}` };
  }

  for (const op of parseOps(ops)) {
    opi++;
    const k = op.key!;
    if (mode === "chain") { snap(op, chainOp(op.kind, k)); continue; }
    if (op.kind === "insert") { snap(op, insertOpen(k)); continue; }
    const f = findOpen(k, op.kind);
    if (op.kind === "find" || f.result !== "found") { snap(op, f); continue; }
    slots[f.at] = TOMB; n--;
    snap(op, { probes: f.probes, at: f.at, result: "deleted", say: `${f.say.replace(/: found after .*$/, ": found.")} Slot ${f.at} gets a tombstone (${TOMB}).` });
  }
  return steps;
}

export const Cse332W5Sim = {
  val, parseArr, CODE, SORTS, insertionSteps, percolate, isMaxHeap, buildHeap, heapSteps, mergeSteps, partitionRun, partitionSteps, partitionWalk, mergeWalk, quickWalk, bucketWalk, radixWalk, quickSteps,
  selectionSteps, bucketSteps, radixSteps, digitAt, DECISION3,
  TOMB, parseOps, hashRun,
};
type Cse332W5SimApi = typeof Cse332W5Sim;
declare global { var Cse332W5Sim: Cse332W5SimApi }
globalThis.Cse332W5Sim = Cse332W5Sim;
