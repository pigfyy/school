/* CSE 332 practice midterms: answer keys the markup can't hold, wrong-answer feedback, and this folder's widgets.
   - Parts in place: each .answer-spec stays right under its exam part (the engine gathers them into one box; they
     are moved back), and each .part-ans gets its own Show answer button, remembered in the problem's saved record.
   - svg.htree[data-shape="7(3(2,5),10)"] or [data-heap="23 16 20"] draws a binary tree; .arr[data-arr] an array;
     svg.rtree[data-levels="N|N/4|N/16"][data-branch="3"] the first levels of a recursion tree, with an optional
     data-work="N²|N²/9|…" written under each call.
   - .exam-timer[data-exam]: a countdown per exam that survives a reload; 60 minutes, or data-minutes.
   - Exam mode (a switch by each timer and on the home page; off by default, remembered in this browser): no Check,
     Show answer, hints or solution while answering; one Submit per question grades every part, shows every official
     answer and opens the solution. The submit is saved in the problem's record (examSubmitted, an exam-submit
     event); Try again clears it like the engine's Clear. body.exam-on and .task.exam-done drive week.css. */
import type { AnswerSpec, Misconception } from "../../core/grader.ts";
import type { ItemFields, ItemRecord, PartState } from "../../core/store.ts";
/** A node of an exam picture: a key as the exam prints it, and its index when the tree is a heap's array. */
type ExamNode = { key: string; left: ExamNode | null; right: ExamNode | null; i?: number };
type Spot = { x: number; y: number };
type TimerState = { used: number; since: number | null };
type TimerBox = HTMLElement & { _paint?: () => void };
const week = (globalThis.WEEK ||= {});

// log base b of n, however it is typed: log_3 n, log3(n), log base 3 of n, or by change of base, log(n)/log(3).
// Plain "log n" is wrong: the exam asks for the base.
const SUB = "₀₁₂₃₄₅₆₇₈₉";
function logBase(b: number): AnswerSpec & { misconceptions: Misconception[] } {
  const direct = [`log${b}`, `log_${b}`, `log_{${b}}`, `log${SUB[b]}`, `log base ${b} of`, `log base ${b}`].flatMap((p) => ["n", "(n)"].flatMap((a) => [`${p}${a}`, `${p} ${a}`]));
  const fns = ["log", "ln", "lg", "log2", "log_2", `log${SUB[2]}`, "log10", "log_10"];
  const quotients = (top: string, bot: string) => [`${top}/${bot}`, `(${top})/(${bot})`, `(${top})/${bot}`].flatMap((q) => [q, q.replace("/", " / "), q.replace("/", " /"), q.replace("/", "/ ")]);
  const changed = fns.flatMap((f) => [`${f} n`, `${f}(n)`].flatMap((top) => [`${f} ${b}`, `${f}(${b})`].flatMap((bot) => quotients(top, bot))));
  // log₄ n = (log₂ n) / 2, and in this course a bare log is log₂
  const half = b === 4 ? ["log", "lg", "log2", "log_2", `log${SUB[2]}`].flatMap((f) => [`${f} n`, `${f}(n)`].flatMap((top) => quotients(top, "2"))) : [];
  return {
    type: "text",
    answer: [`log_${b} n`, ...direct, ...changed, ...half].join("|"),
    misconceptions: [{ when: "log n|log(n)|logn|o(log n)", kind: "log-needs-base", message: `The exam asks for the base: log${SUB[b]} n.` }],
  };
}
const PRESENT_AU = { 2: "key-present", 3: "key-present", 5: "key-present", 7: "key-present", 10: "key-present" };
const LOG2 = ["log_2 n", "log2 n", "log n", "log(n)", "logn", "lg n", "lg(n)", "log_2(n)", "log2(n)", "log₂ n", "log₂(n)", "log base 2 of n"].join("|");
week.keys = {
  // mock Q5c: in this course a bare log is base 2, so log n is accepted
  "cse332-mt-mock-q5.c": { type: "text", answer: LOG2, misconceptions: [{ when: "log_4 n|log4 n|log_4(n)|log4(n)", kind: "base-is-shrink", message: "The base cases sit where the input reaches 1. The input halves at each level." }] },
  // mock Q6d: any number 9 or more lands under 9 and stays
  "cse332-mt-mock-q6.d": { type: "range", answer: "9|>9", miscon: { 8: "smaller-moves-up" } },
  // mock Q7e: the keys that can be the root of an AVL tree holding 1..7
  "cse332-mt-mock-q7.e": { type: "set", tokens: ["1", "2", "3", "4", "5", "6", "7"], answer: "3,4,5", misconceptions: [
    { when: "4", kind: "only-perfect", message: "4 works, but it isn't the only one. AVL subtrees may differ in height by 1." },
    { when: "2,3,4,5,6", kind: "too-lopsided", message: "Check the extremes: with 2 at the root, the left side has 1 node and the right side 5. Can 5 nodes fit in height 1?" },
  ] },
  // 25au Q6: any integer key at most 1 causes a single rotation; 8, 9 and any integer from 11 up cause none.
  "cse332-mt-25au-q6.b": { type: "range", integer: true, answer: "1|<1", miscon: PRESENT_AU },
  "cse332-mt-25au-q6.c": { type: "range", integer: true, answer: "11|8|9|>11", miscon: PRESENT_AU },
  "cse332-mt-25au-q5.c": logBase(4),
  "cse332-mt-mock2-q5.c": logBase(3),
  "cse332-mt-25wi-q5.c": logBase(3),
  // 25wi Q6c: ii) any number below 55 moves up past 55; iv) any number from 64 up stays under 64
  "cse332-mt-25wi-q6.c2": { type: "range", answer: "54|<55", miscon: { 55: "equal-no-swap" } },
  "cse332-mt-25wi-q6.c4": { type: "range", answer: "64|>64" },
  // 23sp Q7b: an order makes no percolateUp exactly when each value arrives under a parent at least as big, that is,
  // when the order read as an array is a max heap
  "cse332-mt-23sp-q7.b": { type: "text", answer: maxHeapOrders([99, 37, 11, 10, 9, 3, 2, 1]).flatMap((a) => [a.join(" "), a.join(", ")]).join("|"), misconceptions: [
    { when: "1 2 3 9 10 11 37 99|1, 2, 3, 9, 10, 11, 37, 99", kind: "ascending-order", message: "Smallest first makes every new value climb all the way up. Which order lets each value stay where it lands?" },
  ] },
  // mock 3 Q5c: the input halves, so the base cases are at log₂ N; a bare log is base 2
  "cse332-mt-mock3-q5.c": { type: "text", answer: LOG2, misconceptions: [{ when: "log_8 n|log8 n|log_8(n)|log8(n)", kind: "base-is-shrink", message: "The base cases sit where the input reaches 1. The input halves at each level." }] },
  // mock 3 Q6c: the values that can be at index 2 of a min heap holding 1..7
  "cse332-mt-mock3-q6.c": { type: "set", tokens: ["1", "2", "3", "4", "5", "6", "7"], answer: "2,3,4,5", misconceptions: [
    { when: "2|3|2,3", kind: "index2-not-small", message: "Index 2 doesn't need a small value. It only has to be larger than the root and smaller than its own two children. How large can it be?" },
    { when: "3,4,5", kind: "two-at-index2", message: "2 can be at index 2 too: it only has to be larger than the root." },
    { when: "2,3,4,5,6|2,3,4,5,6,7|3,4,5,6,7", kind: "two-larger-children", message: "Index 2 has two children, and both must hold larger values. Which values still leave two larger ones?" },
  ] },
  "cse332-mt-mock4-q5.c": logBase(3),
  // mock 4 Q6e: the one swap that makes 90 72 85 70 74 60 81 65 30 73 a max heap
  "cse332-mt-mock4-q6.e": { type: "set", tokens: ["90", "72", "85", "70", "74", "60", "81", "65", "30", "73"], answer: "72,81", misconceptions: [
    { when: "72,74", kind: "parent-child-swap", message: "That fixes index 1, but 72 then sits above 73. Which value could take index 1 and leave a spot where 72 fits?" },
  ] },
  // mock 4 Q7d: the keys that can be the root of an AVL tree holding 1..10
  "cse332-mt-mock4-q7.d": { type: "set", tokens: ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"], answer: "3,4,5,6,7,8", misconceptions: [
    { when: "4,5,6,7", kind: "seven-perfect", message: "Check 3 and 8: one side gets 2 keys, the other 7. How short can a tree of 7 nodes be?" },
    { when: "5,6", kind: "only-even-split", message: "The two sides don't need the same number of keys, only heights within 1 of each other." },
  ] },
  "cse332-mt-mock5-q5.c": logBase(4),
  // mock 5 Q6d: the indices that can hold 9 in a min heap of 1..10
  "cse332-mt-mock5-q6.d": { type: "set", tokens: ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"], answer: "4,5,6,7,8,9", misconceptions: [
    { when: "5,6,7,8,9", kind: "one-child-node", message: "Look at index 4: in a heap of 10 it has only one child. Could 9 sit there?" },
    { when: "9", kind: "nine-not-last", message: "9 doesn't have to be last. It only needs every child it has to hold a larger value." },
    { when: "1,2,3,4,5,6,7,8,9|2,3,4,5,6,7,8,9|3,4,5,6,7,8,9", kind: "two-larger-children-9", message: "Indices 1, 2 and 3 each have two children, and both would have to hold values larger than 9." },
  ] },
  // mock 5 Q7d: on the final tree, any integer key from 86 to 89 or above 90 causes a single rotation
  "cse332-mt-mock5-q7.d": { type: "range", integer: true, answer: "95|86|87|88|89|>90", miscon: {
    ...Object.fromEntries([71, 72, 73, 74, 75, 76, 77, 78, 79, 81, 82, 83, 84].map((k) => [k, "zigzag-key"])),
    ...Object.fromEntries([10, 20, 25, 30, 50, 70, 80, 85, 90].map((k) => [k, "key-present"])),
  } },
  // mock 5 Q7e: the heights an AVL tree of 20 nodes can have
  "cse332-mt-mock5-q7.e": { type: "set", tokens: Array.from({ length: 21 }, (_, i) => String(i)), answer: "4,5", misconceptions: [
    { when: "4", kind: "min-only-20", message: "4 is possible, but it's the shortest. How tall can the sparsest AVL tree with 20 nodes be?" },
    { when: "5", kind: "max-only-20", message: "5 is possible, but it's the tallest. How short can a tree of 20 nodes be?" },
    { when: "4,5,6", kind: "six-too-tall", message: "Height 6 needs at least 33 nodes in an AVL tree." },
  ] },
  "cse332-mt-mock6-q5.c": logBase(4),
  // mock 6 Q7c: the listed keys that, inserted into the original tree, cause no rotation
  "cse332-mt-mock6-q7.c": { type: "set", tokens: ["10", "33", "45", "52", "68", "73", "77", "85", "99"], answer: "10,45,77,85", misconceptions: [
    { when: "45,77,85", kind: "leaf-below-ok", message: "Going below a leaf doesn't always unbalance anything. Check 10: after it lands under 20, is any node on its path off by 2?" },
    { when: "10,33,45,73,77,85,99", kind: "only-child-below", message: "Check the keys that land under a node's only child, like 33 under 35: what are 40's two subtree heights then?" },
  ] },
  // mock 12 Q5c: the input shrinks by 4, so the base cases are at log₄ N
  "cse332-mt-mock12-q5.c": { ...logBase(4), misconceptions: [...logBase(4).misconceptions, { when: "log_2 n|log2 n|log_2(n)|log2(n)|log₂ n|log₂(n)", kind: "m12-h-base-is-quarter", message: "Each call splits in 2, but each child's input is a quarter of its parent's. When does N/4ⁱ reach 1?" }] },
  // mock 12 Q6a: where the second- and third-smallest of 11 distinct values can sit in a 0-indexed min heap
  "cse332-mt-mock12-q6.a1": { type: "set", tokens: Array.from({ length: 11 }, (_, i) => String(i)), answer: "1,2", misconceptions: [
    { when: "1", kind: "m12-second-either-child", message: "1 works, but the root has two children. Could the second-smallest be the right one?" },
    { when: "1,2,3,4,5,6", kind: "m12-second-one-ancestor", message: "Every ancestor of a node holds a smaller value. How many values are smaller than the second-smallest?" },
  ] },
  "cse332-mt-mock12-q6.a2": { type: "set", tokens: Array.from({ length: 11 }, (_, i) => String(i)), answer: "1,2,3,4,5,6", misconceptions: [
    { when: "3,4,5,6", kind: "m12-third-at-depth-one", message: "Depth 2 works, but the third-smallest can also be a child of the root: put the second-smallest at the root's other child." },
    { when: "1,2", kind: "m12-third-under-second", message: "Those work, but the third-smallest can also sit one level lower, as a child of the second-smallest." },
  ] },
  // mock 12 Q7a: the drawn trees that are valid AVL trees
  "cse332-mt-mock12-q7.a": { type: "set", tokens: ["A", "B", "C", "D"], answer: "A,D", misconceptions: [
    { when: "A,C,D", kind: "m12-avl-needs-bst", message: "An AVL tree is a BST first. In C, check every key in 40's right subtree against 40." },
    { when: "A,B,D", kind: "m12-check-every-node", message: "B's root is balanced, but check every node: what are 60's two subtree heights?" },
    { when: "D", kind: "m12-lopsided-can-be-valid", message: "A looks lopsided, but check each node's two subtree heights: is any pair off by more than 1?" },
  ] },
  // mock 9 Q5c: 16T(N/2) + N² halves the input, so the base cases are at log₂ N; a bare log is base 2
  "cse332-mt-mock9-q5.c": { type: "text", answer: LOG2, misconceptions: [{ when: "log_16 n|log16 n|log_16(n)|log16(n)|log_4 n|log4 n|log_4(n)|log4(n)", kind: "m9-h-base-is-branching", message: "16 is how many calls each call makes. The base cases sit where the input reaches 1, and the input halves at each level." }] },
  // mock 9 Q6a: the arrays that are valid 0-indexed min heaps
  "cse332-mt-mock9-q6.a": { type: "set", tokens: ["A", "B", "C", "D"], answer: "A,C", misconceptions: [
    { when: "A", kind: "m9-cousins-ok", message: "C is valid too. A heap only compares each parent with its own two children: is 9 above a smaller child?" },
    { when: "A,C,D", kind: "m9-check-bottom", message: "Check every parent, the ones near the bottom too: look at index 7 in D and its parent." },
    { when: "A,B,C|A,B", kind: "m9-check-each-child", message: "Check both children of every parent in B: look at index 1." },
  ] },
  // mock 8 Q5: 3T(N/2) + N has 3^(log₂ N) = N^(log₂ 3) base cases, and they dominate. The usual ways of writing
  // either form are accepted; for the Θ bound, so are the decimals 1.58 to 1.59 for log₂ 3.
  "cse332-mt-mock8-q5.c1": { type: "text", answer: LOG2, misconceptions: [{ when: "log_3 n|log3 n|log_3(n)|log3(n)", kind: "m8-base-is-calls", message: "The base cases sit where the input reaches 1. Each level halves the input." }] },
  ...(() => {
    const e = ["log_2 3", "log_2(3)", "log2 3", "log2(3)", "log 3", "log(3)", "log3", "lg 3", "lg(3)", "log₂ 3", "log₂(3)", "log_{2} 3", "log_{2}(3)"];
    const a = ["log_2 n", "log_2(n)", "log2 n", "log2(n)", "log n", "log(n)", "logn", "lg n", "lg(n)", "log₂ n", "log₂(n)"];
    const count = [...e.flatMap((x) => [`n^(${x})`, `n^{${x}}`, `n^${x}`]), ...a.flatMap((x) => [`3^(${x})`, `3^{${x}}`, `3^${x}`])];
    const decimals = ["1.58", "1.585", "1.5849", "1.59"].flatMap((x) => [`n^${x}`, `n^(${x})`]);
    const wrap = (xs: string[]) => xs.flatMap((x) => [x, `Θ(${x})`, `theta(${x})`, `O(${x})`]).join("|");
    return {
      "cse332-mt-mock8-q5.c2": { type: "text", answer: count.join("|"), misconceptions: [
        { when: "n|3n|n/2", kind: "m8-leaves-not-n", message: "That's the input size. Each level has 3 times as many calls as the one above: how many calls are on the bottom level?" },
        { when: "3^n", kind: "m8-levels-not-n", message: "The tree doesn't have N levels. The input halves at each level, so how many levels are there?" },
      ] },
      "cse332-mt-mock8-q5.d": { type: "text", answer: wrap([...count, ...decimals]), misconceptions: [
        { when: wrap(["n log n", "nlogn", "n log(n)", "n*log n"]), kind: "m8-levels-not-equal", message: "The calls triple per level but the input only halves, so the levels don't all do N." },
        { when: wrap(["n"]), kind: "m8-top-not-bottom", message: "That's the root's work. Here each level does 3/2 times the work of the one above: which level does the most?" },
        { when: wrap(["n^2"]), kind: "m8-three-not-four", message: "That's what 4 calls per level would give. With 3 calls per level, how many base cases are there?" },
        { when: wrap(["3^n"]), kind: "m8-levels-not-n", message: "The tree doesn't have N levels. The input halves at each level, so how many levels are there?" },
      ] },
    };
  })(),
  // mock 8 Q6c: the indices that can hold the smallest value of a max heap of 9: the leaves
  "cse332-mt-mock8-q6.c": { type: "set", tokens: ["0", "1", "2", "3", "4", "5", "6", "7", "8"], answer: "4,5,6,7,8", misconceptions: [
    { when: "7,8", kind: "m8-bottom-row-only", message: "Indices 7 and 8 work, but they aren't the only nodes with no children. Which other indices have no child in a heap of 9?" },
    { when: "8", kind: "m8-last-index-only", message: "The smallest value doesn't have to be last. It only needs to have no children." },
    { when: "3,4,5,6,7,8", kind: "m8-index3-has-children", message: "Index 3 has children at 7 and 8, and both would have to be smaller than it." },
  ] },
  // mock 7 Q1g: the leaves of the BST whose pre-order is 8 3 1 6 4 7 10 14 13
  "cse332-mt-mock7-q1.g": { type: "set", tokens: ["8", "3", "1", "6", "4", "7", "10", "14", "13"], answer: "1,4,7,13", misconceptions: [
    { when: "1,7,13", kind: "m7-seven-under-four", message: "Check where 7 goes. It is larger than 6, so it is in 6's right subtree, not under 4." },
    { when: "13", kind: "m7-last-key-only", message: "The last key in pre-order is a leaf, but it isn't the only one. Rebuild the tree: after each node come its smaller keys, then its larger ones." },
  ] },
  // mock 7 Q5c: the input halves, so the base cases are at log₂ N; a bare log is base 2
  "cse332-mt-mock7-q5.c": logBase(4),
  // mock 10 Q5c: 4T(N/2) + N³ halves the input, so the base cases are at log₂ N; a bare log is base 2
  "cse332-mt-mock10-q5.c": { type: "text", answer: LOG2, misconceptions: [{ when: "log_4 n|log4 n|log_4(n)|log4(n)|log_8 n|log8 n|log_8(n)|log8(n)", kind: "m10-h-base-is-branching", message: "4 is how many calls each call makes. The base cases sit where the input reaches 1, and the input halves at each level." }] },
  // mock 10 Q6d: a new integer inserted into 95 88 70 60 80 65 40 30 55 75 50 ends at index 2 when it is 71 to 94
  "cse332-mt-mock10-q6.d": (() => {
    const heap = [95, 88, 70, 60, 80, 65, 40, 30, 55, 75, 50];
    const fresh = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((v) => !heap.includes(v));
    return { type: "range", integer: true, answer: ["90", ...fresh(71, 94)].join("|"), miscon: {
      ...Object.fromEntries(heap.map((v) => [v, "m10-already-in"])),
      ...Object.fromEntries(fresh(66, 70).map((v) => [v, "m10-stops-below"])),
      ...Object.fromEntries(fresh(96, 200).map((v) => [v, "m10-past-root"])),
    } };
  })(),
  // mock 10 Q7d: on the original tree, the new integer keys 26–49, 51–59 and 76–89 cause no rotation
  "cse332-mt-mock10-q7.d": (() => {
    const tree = [5, 10, 15, 25, 30, 50, 60, 65, 75, 90, 95];
    const fresh = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i).filter((v) => !tree.includes(v));
    return { type: "range", integer: true, answer: ["40", ...fresh(26, 49), ...fresh(51, 59), ...fresh(76, 89)].join("|"), miscon: {
      ...Object.fromEntries(tree.map((k) => [k, "key-present"])),
      ...Object.fromEntries(fresh(0, 24).map((k) => [k, "m10-under-ten"])),
      ...Object.fromEntries(fresh(61, 74).map((k) => [k, "m10-under-65"])),
      ...Object.fromEntries(fresh(91, 120).map((k) => [k, "m10-under-95"])),
    } };
  })(),
  "cse332-mt-mock11-q5.c": logBase(3),
  "cse332-mt-mock16-q1.b": { type: "set", tokens: ["A", "B", "C"], answer: "A,C", misconceptions: [
    { when: "A,B,C", kind: "m16-preorder-left-before-right", message: "In B, 30 is larger than 20, so it starts 20's right subtree. Where must 10 go, and can it still come after that?" },
    { when: "A", kind: "m16-chain-is-preorder", message: "A chain is a binary search tree too. What pre-order does a tree of only right children give?" },
  ] },
  "cse332-mt-mock16-q1.c": { type: "set", tokens: ["A", "B", "C"], answer: "A,B", misconceptions: [
    { when: "A,B,C", kind: "m16-avl-every-node", message: "C's root is balanced, but check every node: what are 30's two subtree heights?" },
    { when: "A", kind: "m16-avl-leaf-depths", message: "Leaves at different depths are fine. Balance compares the two subtree heights of each node." },
  ] },
};
function maxHeapOrders(values: number[]) {
  const out: number[][] = [];
  const grow = (a: number[], left: number[]): void => {
    if (!left.length) { out.push(a); return; }
    for (const v of new Set(left)) if (!a.length || a[(a.length - 1) >> 1] >= v) grow([...a, v], left.filter((_, i) => i !== left.indexOf(v)));
  };
  grow([], values);
  return out;
}

// Each part checks on its own (a choice, Enter, its Check button), and Show solution opens one step per click even
// where a part has a scaffold to type into.
document.querySelectorAll<HTMLElement>(".task[data-id]").forEach((task) => { task.dataset.partChecks = ""; task.dataset.oneStep = ""; });

// The engine builds each problem's answer boxes in one place; a slot marks where each box sat in the exam.
// Exam pages have no hints, so a plain wrong answer there points to Show answer; the Q2 drill points to its hints.
const WRONG = "Not quite. Try again, or press Show answer.";
const WRONG_HINTS = "Not quite. Try again, or open a hint.";
document.querySelectorAll<HTMLElement>(".task .answer-spec").forEach((spec) => {
  const slot = document.createElement("span");
  slot.className = "spec-slot";
  spec.before(slot);
  const task = spec.closest<HTMLElement>(".task")!;
  const pid = `${task.dataset.id}.${spec.dataset.part}`;
  week.keys![pid] = { wrongMessage: task.querySelector(".hints") ? WRONG_HINTS : WRONG, ...week.keys![pid] };
});

week.messages = {
  "not-tight": "That's a valid upper bound, but not the tightest one.",
  "too-small": "That bound grows too slowly. Find the dominant term.",
  "simplify-terms": "Correct bound. The exam wants it simplified, though: drop the non-dominant terms.",
  "simplify-constant": "Correct bound. The exam wants it simplified, though: drop the constant factor.",
  "simplify-base": "Correct bound. The exam wants it simplified, though: log bases don't change a Big-O bound, so write log n.",
  "poly-beats-log": "Any positive power of N, however small, eventually grows faster than a log.",
  "count-not-cost": "That counts the inserts. Each insert also costs the log of the tree's size at the time.",
  "distinct-keys": "That assumes every key is different. Can a heap hold the same value twice?",
  "best-is-worst": "That's the worst case. In the best case, where in the tree could the key already be?",
  "cube-exponent": "Cubing changes the base of an exponential: (3^N)^3 is not in O(3^N).",
  "one-removal": "That's one removal. How many removals are there?",
  "bst-unbalanced": "A plain binary search tree has no balance rule, so it can be a long chain.",
  "inner-every-time": "That gives the inner loop n steps on every outer pass. It runs n / i times, and i doubles each pass.",
  "levels-times-top": "That multiplies the top level's work by the number of levels. Here each level does less work than the one above.",
  "key-present": "That key is already in the tree. Inserting it again only updates its value: no new node.",
  "no-percolate-up": "That's the array before percolating up. Compare the new item with its parent.",
  "no-percolate-down": "That's the array right after moving the last item to the root. Percolate it down.",
  "equal-no-swap": "A new key moves up only past a parent that is strictly larger. An equal key stays put.",
  "half-in-loop": "The loop steps i by 2 from 0, so i is always even. Which branch runs?",
  "first-rotation-only": "That's the tree after the first rotation. The insert needs one more.",
  "no-rotation": "That's the plain BST insert. Check every node on the way back up: is each one still balanced?",
  "max-not-min": "That's the tallest an AVL tree with 21 nodes can be. The question asks for the shortest.",
  "root-child": "No search needed. Where in the heap can the second smallest value be?",
  "pow-log": "4^(log₂ N) isn't a constant. Rewrite 4 as 2².",
  "resize-worst": "When the array is full, that enqueue first copies all N items into a bigger array.",
  "best-heap-insert": "That's the worst case. In the best case, how far does the new item move?",
  "has-index": "You're given where the item is, so there is no search. How far can it move?",
  "c-at-n0": "With n₀ = 1 the bound has to hold at n = 1 too. Plug n = 1 into both sides.",
  "ancestors": "Every ancestor of 3 is smaller than 3. How many values are smaller than 3?",
  "traversal-linear": "A traversal visits each node once. It doesn't search for each one.",
  "geometric-sum": "The inner loop runs i times, and i doubles: 1 + 2 + 4 + … up to n². That sum is about twice its last term.",
  "levels-even": "Each level here does twice the work of the one above, so the bottom level dominates.",
  "one-per-pass": "Each pass removes two items and adds one back. How much does the queue shrink per pass?",
  "base-is-shrink": "The base cases sit where the input reaches 1. The input halves at each level.",
  "per-call-not-level": "That's the work of one call at level i. How many calls are on that level?",
  "input-not-halved": "That counts the calls but gives each one the full input N. Each level halves the input.",
  "one-at-a-time": "That's inserting the values one at a time. buildHeap percolates each parent down instead, from the last parent back to the root.",
  "smaller-child": "When percolating down, swap with the smaller of the two children.",
  "left-to-right": "buildHeap works from the last parent back to the root, percolating each one down.",
  "smaller-moves-up": "That number is smaller than its parent, so it percolates up.",
  "single-not-double": "That's a single rotation at 30. From 30, 27 went left and then right: a zig-zag needs a double rotation.",
  "full-tree": "That's the most nodes a tree of that height can hold. The question asks for the fewest.",
  "height-off-by-one": "Count heights from 0: a single node has height 0.",
  "min-not-max": "That's the shortest a 12-node tree can be. The question asks for the tallest AVL tree.",
  "no-shift": "A circular array doesn't shift the other items. Removing just moves the front index forward.",
  "log-of-size": "deleteMin costs the log of the heap's size. What is log₂ of 2^N?",
  "sqrt-outer": "The outer loop stops once i·i reaches n. How many values of i is that?",
  "mod-branch": "n % 3 == 0 is only one case. The worst case can take the other branch.",
  "first-loop": "That's the second loop. The first one also runs: it doubles i all the way up to n.",
  "heap-avl-log": "Each deleteMin and each AVL insert costs log n, and there are n of each.",
  "k-loop-n": "Count all three loops: the k loop runs n times for every (i, j) pair.",
  "levels-equal": "Every level does the same N work. How many levels are there?",
  "straight-line": "From 3, 7 went right and then right again: a straight line needs one single rotation, not a double.",
  "max-in-leaves": "A min heap only orders each parent above its children. Where can the largest value be, and how many places is that?",
  "log-of-exp": "log(2^N) isn't a log of N: the log undoes the power.",
  "no-back-ref": "With no back reference, how does enqueue find the last node?",
  "levels-not-work": "That counts the levels. Each call also does work equal to its input.",
  "stored-height": "No walk needed. What does each AVL node store?",
  "n0-check": "The bound has to hold at n₀ and every n after it. Plug your n₀ into 3n² + 10n ≤ 4n².",
  "spine-walk": "Finding the largest key means walking down the tree. How long can that path be?",
  "avl-height-log": "An AVL tree is balanced: one path from the root is only as long as its height.",
  "two-below": "In a max heap, index 1 has two children, and both must be smaller than it.",
  "largest-not-smallest": "That value can be at index 1, but the question asks for the smallest one that can.",
  "last-parent": "Where would that index's left child be? Check that it's inside the array.",
  "leaf-not-parent": "That's the last node, and it has no children. Which is the last node with a child?",
  "sorted-end": "The array is sorted largest first. Where is the smallest item, and does anything have to move to remove it?",
  "break-early": "Look at the break: when does the inner loop stop?",
  "inner-log-too": "The inner loop isn't constant: it doubles j up to i, and i grows to n.",
  "two-calls": "Each call makes two calls on n − 1. How many calls are there at each level?",
  "decreasing-climb": "The values arrive largest first. How far does each new one percolate up?",
  "one-insert": "That's one insert. How many inserts are there?",
  "input-not-shrunk": "That counts the calls but gives each one the full work N². Each level divides the input by 3.",
  "levels-equal-sq": "Every level does the same N² work. How many levels are there?",
  "keep-climbing": "Keep going: compare the new value with its new parent too.",
  "larger-child": "In a max heap, swap with the larger of the two children.",
  "decrease-down": "That's the array right after the change. In a max heap a smaller value can move down: compare it with its children.",
  "stop-down": "Stop as soon as the value is at least as large as both of its children.",
  "count-every-insert": "Check the tree after every insert in the order: more than one of them breaks the balance.",
  "double-not-singles": "Count a double rotation as one double rotation, not as two singles.",
  "rl-is-double": "Look at the insert of 45: from the unbalanced node it went right, then left. What does a zig-zag need?",
  "nodes-not-leaves": "That's the number of nodes. How many of them have no children?",
  "full-leaves": "That's the leaves of a full tree of height 4. The smallest AVL tree is far from full.",
  "heap-no-search": "A heap doesn't order left against right, so there is no single path to follow. How many nodes might you have to look at?",
  "sum-of-n": "Each call does work equal to its input: N + (N − 1) + … + 1. What does that sum come to?",
  "parent-not-grand": "That's the parent. Go up one more level.",
  "one-indexed": "That's the 1-indexed formula, ⌊i/2⌋. This array starts at index 0, so the parent of i is ⌊(i − 1)/2⌋.",
  "exp-beats-poly": "An exponential with a base above 1 eventually outgrows any power of N.",
  "pre-not-post": "That's pre-order (the node first). Post-order visits both subtrees before the node.",
  "in-not-post": "That's in-order, which for a BST is sorted order. Post-order visits both subtrees, then the node.",
  "five-is-constant": "Each deleteMin costs log N, and 5 is a constant number of them.",
  "tail-no-prev": "The last node is easy to reach, but after the pop the node before it becomes the last. How do you find that node?",
  "sqrt-inner": "The inner loop stops once j·j reaches i. How many values of j is that?",
  "doubling-inner": "j doubles on each pass, so the inner loop doesn't run i² times. How many doublings reach i²?",
  "inner-not-constant": "The inner loop isn't constant: it doubles j up to i², and i grows to n.",
  "calls-double": "Each call makes two calls, so the calls double at each level. How many calls are at the bottom level?",
  "quarter-levels": "The calls double at each level, but the input shrinks by 4 each time: there are log₄ n levels, not log₂ n.",
  "increasing-no-climb": "Each new value is larger than everything already in the heap. How far does it percolate up?",
  "step-by-n": "findMin returns n², but j moves by n on each pass. How many passes is that?",
  "full-work-halved": "That counts the calls but gives each one the full work N². Each level halves the input.",
  "square-the-input": "The work per call is its input squared: (N/2^i)².",
  "levels-grow": "The levels don't all do the same work: level i does twice the work of level i − 1. Which level dominates?",
  "single-not-double-lr": "That's a single rotation at 60. From 60, 45 went left and then right: a zig-zag needs a double rotation.",
  "root-still-ok": "The root's subtrees have heights 2 and 3: still within 1. Look lower on the path to 45.",
  "child-still-ok": "That node's subtrees still differ by at most 1. Keep going up the path toward the root.",
  "min-not-max-40": "That's the shortest a 40-node tree can be. The question asks for the tallest AVL tree.",
  "taller-side": "That's the left subtree, the taller one. How tall is the right one, and how small can it be?",
  "whole-tree": "That's the whole tree. How many nodes are in the root's right subtree alone?",
  "top-at-zero": "With the top at index 0, where do the other elements have to go to make room?",
  "count-calls": "Each call does constant work, so count the calls. Each level has four times as many as the one above.",
  "heap-not-bst": "A heap isn't a search tree: nothing tells you whether the value is under the left child or the right one.",
  "omega-n0-all": "The bound has to hold at n₀ and at every n after it. Check 2ⁿ ≥ n³ just above your n₀.",
  "square-of-log": "log²(√N) is (log √N)², and log √N is ½ log N. Square that.",
  "inorder-not-post": "That's the in-order traversal, the keys in sorted order. Post-order visits both subtrees before their root.",
  "count-removals": "That's the cost of emptying the whole heap. There are only N deleteMins.",
  "removals-cost-log": "Each deleteMin percolates down the heap. How tall is a heap of N² elements?",
  "square-not-double": "i doesn't double: it squares. How many squarings take 2 past n?",
  "inner-n": "That's the outer loop alone. The inner loop runs n times on every pass.",
  "pop-work": "That counts the pushes and pops. After each pop, the inner loop runs x times.",
  "doubling-sum": "The popped values are 1, 2, 4, … up to n. Their sum is less than twice the largest one.",
  "levels-equal-root": "That's one level. Each level of calls does √n work in total. How many levels are there?",
  "branch-rare": "The inner loop runs only while i·i < n. For how many values of i is that?",
  "buildheap-linear": "Most nodes sit near the bottom and percolate down only a level or two. Add up how far each one can move.",
  "leaves-by-index": "In the array, index i has a child only if 2i + 1 is a real index. Which indices fail that?",
  "square-the-input-3": "Each call's work is its input squared: (N/3ⁱ)², not N²/3ⁱ.",
  "levels-not-equal": "The calls multiply by 5 per level, but the work per call shrinks by 9. The levels don't all do N².",
  "top-dominates": "That treats every level as N². Here each level does 5/9 of the level above: a shrinking geometric series.",
  "preorder-not-level": "That reads the tree root, left subtree, right subtree. The array lists it level by level, left to right.",
  "use-result": "This deleteMax runs on the heap after part b's insert, not on the original heap.",
  "missed-single": "That has the first rotation but not the second. Check every node on the way back up after each insert.",
  "first-two-steps": "The case comes from the first two steps down from the lowest unbalanced node. Which way did the new key go at each?",
  "pivot-not-unbalanced": "That node moves in the rotation, but it wasn't out of balance. Which is the lowest node whose subtrees differ in height by 2?",
  "lowest-unbalanced": "That node is out of balance too, but the fix starts at the lowest unbalanced node on the way back up.",
  "tail-no-prev-q": "The last node is easy to reach, but after the dequeue the node before it becomes the last. How do you find that node?",
  "root-log-under-n": "√N times a power of log N still grows slower than N. Divide both by √N and compare.",
  "log-each-level": "The levels don't each do constant work: the call on N/2ⁱ does log(N/2ⁱ) = log N − i. Add that up over the log N levels.",
  "path-nodes": "That's the height, which counts edges. A path that long from the root passes through one more node.",
  "min-path-100": "That's for the shortest 100-node tree. In the worst case the AVL tree is as tall as its balance rule allows.",
  "avl-not-chain": "An AVL tree can't be a chain: every node's subtrees differ in height by at most 1.",
  "c-from-one": "That c makes the bound hold from n = 1. Here it only has to hold from n = 4 on.",
  "back-end-free": "The front stays at index 0, but an enqueue adds at the back, at index N. Does anything have to move?",
  "inorder-not-pre": "That's the in-order traversal, the keys in sorted order. Pre-order visits each root before its subtrees.",
  "reverse-post": "Reversing a post-order gives the root, then the right subtree, then the left. Pre-order visits the left subtree first.",
  "given-post": "That's the post-order you were given. Rebuild the tree, then read it root first.",
  "depth-adds-up": "Each insert walks down to the new node's spot. Even in a balanced tree, most nodes are about log N deep.",
  "chose-worst-order": "That's the worst order, sorted. You choose the order: which one keeps the tree short?",
  "sqrt-count": "There are √N inserts, not N.",
  "tail-push-free": "A push adds after the last node, and the list keeps a reference to it. Does a push ever walk the list?",
  "inner-grows-to-n": "The inner loop runs i² times, and i² climbs to almost n. Add up i² over the outer passes.",
  "outer-alone": "That's the outer loop alone. Each pass also runs the inner loop i² times.",
  "count-calls-3": "Each call does constant work, so count the calls. Each level has three times as many as the one above.",
  "nine-not-three": "The input shrinks by 9 at each level, not by 3: there are only log₉ n levels.",
  "each-comes-back": "A value larger than 1 goes back in the queue, halved. How many times does each value come out before it reaches 1?",
  "one-value-trips": "That's how many times one value comes out. The queue starts with n of them.",
  "return-early": "Look at the return: once count passes n, the function ends. How far does i get by then?",
  "passes-not-steps": "That counts the outer passes. Each pass also runs the inner loop i times; add those up.",
  "input-not-quartered": "That counts the calls but gives each one the full work N². Each level divides the input by 4.",
  "square-the-input-4": "Each call's work is its input squared: (N/4ⁱ)², not N²/4ⁱ.",
  "keep-sinking": "Keep going: the value still has a child smaller than it.",
  "use-result-min": "This deleteMin runs on the heap after part a's insert, not on the original heap.",
  "use-result-c": "This insert goes into the heap from part b), after its deleteMin, not into the original heap.",
  "single-not-double-85": "That's a single rotation at 80. From 80, 85 went right and then left: a zig-zag needs a double rotation.",
  "count-both-doubles": "Check every insert that unbalances a node and the first two steps from that node: more than one of them bends.",
  "zigzag-key": "That key goes right at 70 and then left, toward 80: a zig-zag, which takes a double rotation.",
  "start-past-end": "The heap already fills indices 0 to 39. Where does a new element go first?",
  "depth-one-indexed": "That's where index 31 would sit if the root were index 1. Here the root is index 0: which indices are at depth 4?",
  "one-term": "That's the largest term alone. The sum adds N terms, and most of them are close to it.",
  "log-terms-grow": "The terms aren't constant: each is a log, and the top half of them are all at least log N − 1.",
  "calls-triple": "Each call makes three calls on N − 1. How many calls are there at each level?",
  "delete-best": "That's the worst case. After the last element moves to the root, how soon can it stop sinking?",
  "fewest-not-most": "That's the fewest elements a heap of that height can hold. The question asks for the most.",
  "root-vs-log": "Compare N with √N log N: divide both by √N. Which is bigger, √N or log N?",
  "log-of-power": "log(N^√N) is √N · log N, not N log N: the exponent comes down in front.",
  "max-climbs": "In a max heap, a value larger than everything already there doesn't stay put. How far does each new value climb?",
  "four-to-the-log": "The sum is within a constant of its last term. What is 4^(log₂ N)?",
  "log-in-exponent": "The sum stops at i = log₂ N, not at N. What is its last term?",
  "avl-no-short-path": "In a plain BST the root could have an empty side. Can an AVL tree with many nodes have an empty child near the root?",
  "inner-shrinks": "The inner loop runs n − i times, not i times. How many outer passes run it at least n/2 times?",
  "outer-log": "The outer loop doubles i, so it makes only about log₂ n passes.",
  "log-per-level": "Each call's loop runs the log of its own input, and most calls are near the bottom, where that is small. Add up the levels.",
  "count-inserts": "That's the deleteMax loop alone. The insert loop runs first, n times.",
  "sqrt-not-log": "The j loop stops once j·j passes n. How many values of j is that?",
  "constant-inner": "The k loop is a constant 1000, but the j loop grows with n.",
  "input-not-quartered-n": "That counts the calls but gives each one the full input N. Each level divides the input by 4.",
  "levels-not-equal-4": "The calls double per level, but each call's input shrinks by 4. The levels don't all do N.",
  "halving-levels": "That treats every level as N. Here each level does half the work of the level above: a shrinking geometric series.",
  "bottom-not-top": "That's the bottom level's work. The levels shrink going down, so which level does the most?",
  "increase-up": "That's the array right after the change. In a max heap a larger value can move up: compare it with its parent.",
  "keep-sinking-max": "Keep going: compare the value with its new children too.",
  "remove-check-parent": "That's the array right after moving the last element in. Check it against its new parent too, not only its children.",
  "swaps-not-levels": "Count swaps, not levels: how many ancestors does index 9 have?",
  "whole-height": "That's the height of the whole heap. How far below index 2 does the tree go?",
  "post-of-plain": "That's the post-order of the tree before the rotation. Use the tree after the insert is finished.",
  "plain-bst-chain": "That's what a plain BST would give: a chain. An AVL tree rotates to stay balanced.",
  "max-avl-height": "That's the tallest an AVL tree of 12 nodes can be. Which shape do ascending inserts actually build?",
  "m7-h-extra-resize": "That counts a resize of the array of 128. It never fills: 100 pushes stop well short of 128.",
  "m7-h-copies-plus-writes": "That adds the 100 writes of the new elements. Count only the copies the resizes make.",
  "m7-h-missed-resize": "Check push 65. The array of 64 is full then too, and that resize copies 64 elements.",
  "m7-logs-multiply": "log(N³) · log(N²) is a product of two logs. Bring each exponent down in front: what is the product?",
  "m7-n0-too-small": "Try n = 5 in both sides: is 2n² + 5n + 6 at most 3n² there?",
  "m7-n0-equal-counts": "Check the integer just below yours. The definition needs f(n) ≤ c · g(n), so equality is enough.",
  "m7-pre-not-in": "That's pre-order (the node first). In-order visits the left subtree, then the node, then the right subtree.",
  "m7-post-not-in": "That's post-order (the node last). In-order visits the left subtree, then the node, then the right subtree.",
  "m7-edges-not-nodes": "That counts the nodes. How many edges does a tree have, if every node but the root has one edge up to its parent?",
  "m7-internal-not-edges": "That's the number of nodes that aren't leaves. The leaves have edges too: one each, up to the parent.",
  "m7-heap-1024": "Height 9 holds at most 2¹⁰ − 1 = 1023 elements. Where does the 1024th one go?",
  "m7-log-of-square": "log(n²) = 2 log n: squaring the input only doubles the log, and the constant drops.",
  "m7-avl-is-balanced": "That's a plain BST's worst case. An AVL tree stays balanced: how tall can a tree of N² elements be?",
  "m7-bigger-base": "Compare N · 2^N with 3^N: what happens to their ratio, N · (2/3)^N, as N grows?",
  "m7-heap-not-sorted": "A heap isn't sorted. Each next value in order needs a deleteMin: what does each one cost?",
  "m7-one-delete": "That's one deleteMin. Printing every value takes N of them.",
  "m7-ramp-outer-only": "That counts the outer passes. The inner loop runs i times on pass i: add those up.",
  "m7-ramp-inner-not-n": "The inner loop doesn't run n times. It runs i times, and i stays below √n.",
  "m7-ramp-outer-not-n": "The outer loop doesn't run n times. It stops once i · i reaches n.",
  "m7-halving-not-linear": "i is halved each pass, not decreased by 1. How many halvings take n² down to 1?",
  "m7-two-calls-linear": "Each call makes two calls on n − 1, not one. How many calls are there at each level?",
  "m7-early-return-best": "That's when the return fires, for even n. The worst case is an n where it never does.",
  "m7-h-input-not-quartered": "That counts the calls but gives each one the full input N. Each level divides the input by 4.",
  "m7-h-levels-not-equal": "That's level 0's work. Level 1 has 8 calls on N/4 each: 8 · N/4 = 2N, not N.",
  "m7-h-root-dominates": "The root does N, but the levels below do more: 2N, 4N, … Which level is the largest?",
  "m7-h-levels-all-n": "That treats every level as N work. Here each level does twice the one above, so the bottom level dominates.",
  "m7-h-log2-levels": "The input shrinks by 4 per level, so there are log₄ N levels, not log₂ N. What is 2^(log₄ N)?",
  "m7-insert-no-climb": "That's the array right after 9 goes in at the end. Compare it with its parent.",
  "m7-climb-once": "Keep going: compare 9 with its new parent too.",
  "m7-one-child-stop": "Check index 4's children again after the delete. Does it still have one?",
  "m7-left-child-always": "Swap with the smaller child, whichever side it is on.",
  "m7-child-one-indexed": "That's the formula for a 1-indexed heap. Here the root is index 0, and its left child is index 1.",
  "m7-right-not-left": "That's the left child. Where does the right child sit?",
  "m7-parent-one-indexed": "That's the formula for a 1-indexed heap. Try it here on index 2, whose parent is the root.",
  "m7-parent-try-two": "Try it on index 2: its parent is the root, index 0.",
  "m7-first-to-grow": "That's the insert that makes the height 4. The question asks how many still leave height 3.",
  "m7-capacity-not-more": "Height 3 holds at most 15 elements in all, and the heap already has 11.",
  "m7-single-not-double": "From 50, 20 went left and then right: a zig-zag needs a double rotation.",
  "m7-which-insert": "Both 8 and 20 caused a rotation. Check each path from the unbalanced node: a straight line is a single rotation, a bend is a double.",
  "m7-double-at-child": "That node is part of the rotation, but it was balanced. Which node was off by 2?",
  "m7-bst-height": "That's the plain BST's height. The rotations made the AVL tree shorter.",
  "m7-avl-not-bst": "That's the AVL tree. Build the plain BST with no rotations: how long is its longest path?",
  "m8-front-moves": "Each dequeue moves front forward one slot.",
  "m8-back-wraps": "The array has only 8 slots: after slot 7, back wraps around to slot 0.",
  "m8-back-is-open": "back is the first open slot, where the next enqueue goes, not the slot of the newest element.",
  "m8-log-in-denominator": "Dividing by log N puts a term in a smaller class than the term alone. Keep the bound tight.",
  "m8-log-power-vs-root": "Divide both terms by N^1.5. Which grows faster, √N / log N or log² N?",
  "m8-height-counts-nodes": "Height counts the edges on the longest path, not the nodes: a single node has height 0.",
  "m8-bst-not-balanced": "That's the height of a balanced tree. A plain BST isn't balanced: what if the keys arrive in sorted order?",
  "m8-limit-is-log": "The sum stops at i = log₂ N, not at N.",
  "m8-squares-cubed": "A sum of m squares is about m³/3 (see the formula sheet), not m².",
  "m8-removelast-walks": "removeLast isn't O(1) here. With no reference to the last node, how does it reach the second-to-last one?",
  "m8-each-call-walks": "Each of the √N calls walks the list again, and the list stays longer than N/2 nodes.",
  "m8-only-sqrt-calls": "There are only √N calls, not N.",
  "m8-n0-is-3": "That c works from n = 1. With n₀ = 3, only n ≥ 3 has to work.",
  "m8-c-is-leading": "With c = 1, n² + 6n + 9 ≤ n² fails for every n. The lower-order terms need room at n₀.",
  "m8-floyd-not-inserts-q1": "That's Floyd's buildHeap. Inserting one value at a time can make every value climb to the root.",
  "m8-one-insert": "That's the cost of one insert. There are N of them.",
  "m8-avl-height-off-by-one": "That's the fewest nodes for height 3. Height 4 needs one more level.",
  "m8-heap-not-avl": "That's the fewest elements in a heap of height 4. An AVL tree can be sparser: its subtrees' heights may differ by 1.",
  "m8-perfect-not-fewest": "That's a perfect tree, the most nodes for its height, not the fewest.",
  "m8-rotate-every-level": "After one rotation, single or double, that subtree is back to the height it had before the insert. Does any ancestor still need fixing?",
  "m8-find-first": "decreaseKey is O(log N) once you know the index. Here you have only the value. How do you find it?",
  "m8-inner-steps-by-i": "The inner loop doesn't run n times for every i: j jumps by i. How many passes is that for one i?",
  "m8-harmonic-not-geometric": "The terms n/i shrink, but i goes up by 1, not by doubling, so they don't add up to a constant times n.",
  "m8-outer-log3": "The inner loop runs n² times, and the outer loop makes about log₃ n passes. Multiply.",
  "m8-outer-not-n": "i triples each pass, so the outer loop makes only about log₃ n passes, not n.",
  "m8-one-call-per-level": "There is only one call per level, and its loop shrinks by 3 each time: n + n/3 + n/9 + … is a shrinking geometric series.",
  "m8-loop-in-each-call": "That counts the calls. Each call also runs a loop as long as its own input.",
  "m8-condition-reruns": "The loop condition runs before every pass, and each time it calls countDown(n). What does one call cost?",
  "m8-per-call-not-level": "That's one call's work. Level i has 3^i calls.",
  "m8-input-not-halved": "That gives every call the full input N. Each level halves the input.",
  "m8-levels-not-equal": "The calls triple per level but the input only halves, so the levels don't all do N.",
  "m8-floyd-keep-sinking": "Keep going: after the swap at the root, compare the moved value with its new children too.",
  "m8-floyd-top-down": "buildHeap starts at the last node with a child and works back to the root, not from the root down.",
  "m8-floyd-not-inserts": "That's what inserting the values one at a time gives. buildHeap percolates down, from the last parent back to the root.",
  "m8-insert-no-climb": "That's the array right after 72 goes in. Compare it with its parent.",
  "m8-insert-keep-climbing": "Keep going: compare 72 with its new parent too.",
  "m8-no-rotation": "That's the plain BST insert. Check the heights on the way back up: is any node off by 2?",
  "m8-single-not-double": "From the unbalanced node, the new key went left and then right. A zig-zag needs a double rotation.",
  "m8-fix-at-root": "The root is unbalanced too, but the fix starts at the lowest unbalanced node on the path from 47.",
  "m8-root-not-lowest": "30 is unbalanced too, but it isn't the lowest. Walk up from 47 and stop at the first node that is off by 2.",
  "m8-check-heights": "That node's two subtrees differ by at most 1. Walk up from 47 and compare the heights at each node.",
  "m8-lr-not-rl": "Name the case by the two steps from the unbalanced node down toward 47: which way first, which way second?",
  "m8-pre-not-post": "That's the pre-order. Post-order lists each node after both of its subtrees.",
  "m8-in-not-post": "That's the in-order (sorted) traversal. Post-order lists each node after both of its subtrees.",
  "m8-post-of-raw": "That's the post-order of the tree before the rotation. Use the tree after the insert is finished.",
  "m8-ignore-equal": "That's the fewest nodes for height 5 with no extra rule. Here both of the root's subtrees must have the same height.",
  "m8-wrong-height": "That's the fewest for height 6. The tree has height 5, so its subtrees have height 4.",
  "m9-log-vs-root": "N log(N²) is 2N log N. Divide both terms by N: which grows faster, log N or √N?",
  "m9-all-nodes": "That counts every node in the tree. The leaves are only the bottom level.",
  "m9-bst-unbalanced": "That's for a balanced tree. A plain BST has no balance rule: what shape do keys inserted in sorted order make?",
  "m9-head-pop": "The top is the first node, so pop only changes the head reference. Does it have to walk the list?",
  "m9-64-new-level": "Count how many nodes fit in height 5: 1 + 2 + 4 + 8 + 16 + 32. Where does the next node go?",
  "m9-c-from-one": "That c makes the bound hold from n = 1. Here it only has to hold from n = 6 on.",
  "m9-c-leading-only": "c = 4 only covers the 4n² term. The 12n term needs room too, at every n from 6 on.",
  "m9-calls-vs-input": "The calls double at each level, but each call's input halves. How much work does a whole level do?",
  "m9-levels-shrink-slowly": "The top level does N log N, but the levels below it don't shrink by a constant factor. How much does level i do, and how many levels are there?",
  "m9-constant-loses": "100 is a constant, but log N keeps growing. Which term is bigger once log N passes 100?",
  "m9-check-every-parent": "A violation can be at any parent, not only along one path. How many parents does the check have to look at?",
  "m9-no-percolate": "Checking moves nothing, so nothing percolates. Each parent is compared with its children once.",
  "m9-doubling-not-linear": "j doubles, so the inner loop doesn't run i · n times. How many doublings take j from 1 to i · n?",
  "m9-log-of-product": "The log of a product is a sum: log(i · n) = log i + log n, not log i · log n. How big can that sum get when i ≤ n?",
  "m9-root-sum": "Each pass runs the j loop about √i times, not √n, and i is small in most passes. Add √1 + √2 + √4 + … up.",
  "m9-passes-only": "That counts the passes of the while loop. Each pass also runs the j loop about √i times.",
  "m9-root-not-i": "The j loop stops once j·j reaches i, so it runs about √i times, not i.",
  "m9-step-by-n": "The loop counts by n up to n², so it runs n times per call, not n².",
  "m9-one-call-loop": "That's one call's loop. There are n calls, on n, n − 1, …, 1, and each runs its own loop.",
  "m9-queue-not-nested": "The while loop isn't inside another loop. Count how many times each value can come out of the queue.",
  "m9-nothing-halves": "Nothing is halved here. An odd value leaves for good, and an even one comes back once, as an odd value.",
  "m9-h-input-not-halved": "That gives every call the full work N². Each call's input is N/2ⁱ, and its work is that input squared.",
  "m9-h-levels-not-equal": "The calls multiply by 16 per level, but each call's work only shrinks by 4. The levels don't all do N².",
  "m9-h-halve-not-square": "A call on N/2ⁱ does (N/2ⁱ)² = N²/4ⁱ work, not N²/2ⁱ. Square the input before you multiply by the 16ⁱ calls.",
  "m9-h-levels-grow": "That treats every level as N². Here each level does 4 times the work of the level above, so the bottom level dominates.",
  "m9-h-top-not-bottom": "That's the root's work. The levels grow by 4 each time: how much work does the bottom level, at log₂ N, do?",
  "m9-h-no-log-factor": "The levels grow by 4 each time, so the bottom level is 3/4 of the whole sum. A growing geometric series adds no log factor.",
  "m9-h-leaves-not-cubed": "There are 16^(log₂ N) base cases. 16 = 2⁴, so that is (2^(log₂ N))⁴. What power of N is it?",
  "m9-sink-the-moved": "That's the array right after the last element moves to the root. It is larger than its children: percolate it down.",
  "m9-insert-climbs": "That's the array right after the new value goes in at the end. Compare it with its parent.",
  "m9-h-past-root": "3 is larger than the root, 2, so it stops under the root. Compare before every swap, the last one too.",
  "m9-h-missed-root": "That's the tree right after 25 goes in. Check 40: its left subtree has height 2 and its right 0.",
  "m9-h-single-on-bend-root": "That's a single rotation at 40. From 40, 25 went left and then right: a zig-zag needs a double rotation.",
  "m9-h-half-double-root": "That's only the first half of the double rotation. 40 is still unbalanced: finish with a rotation at 40.",
  "m9-h-subtree-moves": "25 was inserted under 30, but the double rotation moves 30's left child. Where does it go when 30 rises above 20?",
  "m9-perfect-is-most": "That's a perfect tree of height 3, the most nodes it can have. The question asks for the fewest.",
  "m9-heap-fewest": "That's the fewest for a complete tree (a heap) of height 3. An AVL tree may leave a whole side shorter.",
  "m9-perfect-ignores-left": "That's a perfect tree of height 3, but its left subtree has height 2. Here the left subtree has height 1.",
  "m9-count-the-root": "That adds up the two subtrees. Count the root as well.",
  "m9-fewest-not-most": "That gives the right subtree the fewest nodes for its height. The question asks for the most.",
  "m10-doubly-prev": "That's the singly linked case, where you walk from the head to find the node before the tail. Here every node has a prev reference.",
  "m10-insert-order": "That's the order the keys were inserted. Build the tree first, then read it root, left subtree, right subtree.",
  "m10-in-not-pre": "That's in-order, which for a BST is sorted order. Pre-order visits each node before its subtrees.",
  "m10-level-not-pre": "That's level order, top row first. Pre-order finishes a node's whole left subtree before going right.",
  "m10-post-not-pre": "That's post-order (the node last). Pre-order puts each node before its subtrees.",
  "m10-square-in-exponent": "2^(2 log N) is (2^(log N))², not 2 · 2^(log N). Simplify it again.",
  "m10-log-two-is-one": "In this course logs are base 2. What is log₂ 2?",
  "m10-insert-scan": "Insert doesn't look at every element. It only climbs from the new leaf toward the root. How tall is a heap of N² elements?",
  "m10-insert-best": "That's the best case, when the new value stays where it lands. In the worst case it climbs all the way up.",
  "m10-no-random-access": "Binary search jumps to the middle element. In a linked list, how do you reach the middle node?",
  "m10-ends-not-middle": "The head and tail give the smallest and largest values at once. A value in between still has to be found.",
  "m10-base-ratio": "log₂ N and log₈ N differ only by a constant factor. What is log₂ N / log₈ N?",
  "m10-root-vs-n": "Divide both terms by √N. Which grows faster, √N or log² N?",
  "m10-leaves-not-level": "That counts the leaves. Some leaves sit one level up: count only the bottom row.",
  "m10-count-both-ends": "The bottom row runs from index 32 to index 40. Count both ends.",
  "m10-level-capacity": "That's how many slots the deepest level has room for. The heap fills only some of them.",
  "m10-halving-terms": "Not every step adds 2^N. The terms are 2^N, 2^(N−1), 2^(N−2), …: what kind of sum is that?",
  "m10-work-not-constant": "Each step adds 2^N, not a constant. The top term alone is 2^N.",
  "m10-alternating-balanced": "Alternating ends doesn't balance a BST. Draw the first five inserts: where does each new key land?",
  "m10-middle-not-constant": "The innermost loop runs n times, not a constant. Count the j loop's passes too.",
  "m10-h-branch-never-runs": "Can a < 1 ever be true? fork(1) returns 1, and every other call returns at least 1 too. The extra calls never run.",
  "m10-inner-not-n": "The inner loop runs i times, not n. Add 1 + 2 + 4 + … up to n.",
  "m10-outer-only": "That counts the outer passes only. Each pass also runs the inner loop i times.",
  "m10-even-branch": "That's the even branch. The worst case includes odd n: what does the else branch cost?",
  "m10-h-per-call": "That's the work of one call at level i. The level has 4ⁱ calls.",
  "m10-h-input-not-halved": "That counts the calls but gives each one the full work N³. Each level halves the input, and the work is the input cubed.",
  "m10-h-levels-equal": "Not every level does N³. Each level has 4 times the calls, but each call's cubed work shrinks by 8.",
  "m10-h-ratio-flipped": "The calls grow by 4 and each call's work shrinks by 8, so each level does 4/8 = half the work of the one above, not twice.",
  "m10-h-levels-shrink": "That treats every level as N³. Here each level does half the work of the level above: a shrinking geometric series.",
  "m10-h-bottom-not-top": "N² is the bottom level: the 4^(log₂ N) base cases. The levels shrink, so which level does the most work?",
  "m10-h-leaves-not-top": "The levels shrink by half, so nothing beats the root's N³. The sum is less than 2N³.",
  "m10-insert-no-climb": "That's the array right after 85 is placed. Compare it with its parent.",
  "m10-climb-again": "Keep going: compare 85 with its new parent too.",
  "m10-lone-child": "At index 4, 50 still has one child, at index 9. A single child counts: compare with it.",
  "m10-smaller-child-max": "In a max heap the sinking value swaps with the larger child, so the larger one can move up above its sibling.",
  "m10-delete-no-sink": "That's the array right after the last element moves to the root. Now percolate it down.",
  "m10-increase-stays": "That's the array right after the change. In a max heap a larger value can move up: compare it with its parent.",
  "m10-increase-once": "Keep going: compare 90 with its new parent too.",
  "m10-already-in": "That value is already in the heap. Pick one that isn't.",
  "m10-stops-below": "That one passes 65 but not 70, so it stops at index 5. What does it need to pass 70 as well?",
  "m10-past-root": "That one is larger than 95, so it keeps climbing to the root. It has to stop below 95.",
  "m10-no-rotation": "That's the plain BST insert. Walk back up from 1 and check each node's balance.",
  "m10-double-not-single": "From the unbalanced node, the new key went left and then left again. A straight line takes one single rotation.",
  "m10-rotate-root": "The root isn't the node that is off by 2. Fix the lowest unbalanced node.",
  "m10-child-not-unbalanced": "That node's two sides differ by at most 1. Keep walking up from the new leaf.",
  "m10-root-balanced": "Check the root's two sides after the insert: they differ by only 1. Which node below it is off by 2?",
  "m10-under-ten": "That key lands under 10, which gets taller. Compare 25's two sides then.",
  "m10-under-65": "That key lands under 65, and 60 has no left child. Compare 60's two sides then.",
  "m10-under-95": "That key lands under 95, and 90 has no left child. Compare 90's two sides then.",
  "m11-h-log-of-power": "log₂(a^b) = b · log₂ a. So log₂(8^N) is N · log₂ 8 = 3N, a linear term, not a log.",
  "m11-h-root-log-vs-n": "Compare 3N with 4√N log N: divide both by √N. Which grows faster, √N or log N?",
  "m11-terms-shrink": "There are about log N terms, but they halve. Is the sum anywhere near N for each of them?",
  "m11-count-not-sum": "That's how many terms there are. Add up their values: the first term alone is N.",
  "m11-zero-indexed-children": "That's the 0-indexed formula, 2i + 1 and 2i + 2. With the root at index 1, the children of i are 2i and 2i + 1.",
  "m11-parent-not-children": "That's the parent of index 13. The question asks for its children.",
  "m11-power-beats-log2": "Multiply out first: √N · N = N^1.5. Then compare N^1.5 with N log² N by dividing both by N.",
  "m11-multiply-out": "√N · (N + log N) has an N^1.5 term in it. Multiply it out.",
  "m11-head-push": "The top is the head: a push makes a new node point at the old head. Does that walk the list?",
  "m11-root-levels-shrink": "Each level does √ of its own input, and the inputs halve, so the levels shrink: √N, √N/1.41, √N/2, … Add up a shrinking series.",
  "m11-root-not-count": "log N counts the levels. Each level also does √ of its input, and the top level alone does √N.",
  "m11-c-at-one": "That's the c for n0 = 1. Here the proof only has to work from n = 2 up.",
  "m11-leading-only": "c = 4 covers only the n² term. At n = 2, 6n + 8 adds 20 more.",
  "m11-empty-height-zero": "An empty subtree has height −1, not 0. A single node is height 0.",
  "m11-balance-sign": "Balance is the left subtree's height minus the right subtree's, in that order.",
  "m11-stack-pops-newest": "A stack pops the value pushed most recently. Which of 1, 2 and 3 went onto S last?",
  "m11-enqueue-at-back": "Enqueue adds at the back of the queue, behind the values already there.",
  "m11-step-grows": "i doesn't go up by 1 each pass: step grows too. How big is i after k passes?",
  "m11-step-not-doubling": "step goes up by 1 each pass, so i doesn't double. After k passes i is 1 + 2 + … + k.",
  "m11-inner-ten": "The inner loop always runs 10 times, whatever n is.",
  "m11-outer-n-squared": "The outer loop runs while i < n · n: that is n² passes, not n.",
  "m11-one-call-halves": "There is one call per level, not two. The loops add up to n + n/2 + n/4 + …, not n per level.",
  "m11-loop-per-call": "That counts the calls. Each call also runs a loop as long as its input.",
  "m11-deletes-sink": "The inserts are cheap here, but each deleteMin moves the last element to the root. How far can it sink?",
  "m11-n-deletes": "That's one deleteMin. The second loop does n of them.",
  "m11-input-not-thirded": "That counts the calls but gives each one the full input N. Each level divides the input by 3.",
  "m11-levels-not-equal-9": "The calls multiply by 9 per level, but each call's input shrinks only by 3. The levels don't all do N.",
  "m11-levels-grow-3": "That treats every level as N. Here each level does 3 times the work of the one above, so the bottom level dominates.",
  "m11-top-not-bottom": "That's the root's work. The levels grow going down, so which level does the most?",
  "m11-heap-not-sorted": "A heap doesn't keep the whole array sorted, only each parent below its children. Insert the values one at a time, in the order given.",
  "m11-h-missed-root-45": "Check the root after 45 goes in: its left side has height 2 and its right side height 0.",
  "m11-h-single-not-double-45": "From the root, 45 went left and then right: a zig-zag, which takes a double rotation, not a single one.",
  "m11-h-rotate-root-40": "When 40 goes in, both 55 and the root are off by 2. Fix the lowest unbalanced node, 55: from there 40 went left, then right.",
  "m11-h-two-zigzags": "Two inserts end in a zig-zag below the node they unbalance: 40 (at 55) and 45 (at the root). Each takes a double rotation.",
  "m11-h-seven-not-perfect": "Seven nodes fit in height 2 only as a perfect tree. Is the final tree perfect? Follow the path down to 10.",
  "m12-unsorted-no-halving": "Binary search needs a sorted array. In an unsorted one, how many elements might a missing x be compared with?",
  "m12-binary-search-halves": "That's a scan of the whole array. Binary search throws away half of what's left with each comparison.",
  "m12-omega-smallest-term": "That's a true lower bound, but not a tight one. A tight bound names the term that sets the growth rate.",
  "m12-omega-drops-logs": "That's true, but not tight: the N log² N term grows faster than N.",
  "m12-avl-not-chain": "That's the plain BST chain. An AVL tree rotates when a node gets off by 2.",
  "m12-avl-missed-root": "Check every node on the way back up after 6 goes in, the root included.",
  "m12-h-insert-new-level": "127 values fill levels 0 to 6 exactly. Where does the 128th value go, and how many levels is that from the root?",
  "m12-h-swaps-not-values": "Each swap moves the value up or down one level. Count levels, not values.",
  "m12-h-delete-shrinks": "deleteMin removes a value before the moved one sinks. How deep is a heap of 126 values?",
  "m12-n0-check-the-integer": "Check that n₀ really works: plug it into 3n² + 6n + 8 ≤ 4n² and compare the two sides.",
  "m12-stack-not-fifo": "That's the order a queue would give back. A stack pops the newest value still on it.",
  "m12-log-of-product": "The log of a product is the sum of the logs: log(N²) + log(2ᴺ). What is log(2ᴺ)?",
  "m12-squares-add-up": "That's the top call's work alone. The calls are on N, N − 1, …, 1, and each does its own square: add them up.",
  "m12-leaves-one-level": "The leaves sit on two levels: the last one and part of the level above it. Which indices have no child?",
  "m12-doubling-inner": "The inner loop doubles j, so it runs only about log₂ n times per pass.",
  "m12-outer-linear": "That's one pass of the inner loop. The outer loop runs it n times.",
  "m12-square-bound": "The loop stops once i · i passes n, not once i passes n. How large does i get?",
  "m12-square-not-log": "i goes up by 1 each pass, not doubling. It stops once i · i passes n.",
  "m12-cap-ignored": "split is exponential in its argument, but look at the argument: can it ever be more than 20?",
  "m12-best-not-worst": "That's the best case, when arr[0] is even. The worst case is the input that makes the most work.",
  "m12-triangle-sum": "The inner loop runs n − i times, so the passes add up to n + (n − 1) + … + 1.",
  "m12-h-one-call": "That's one call's work. Level i has 2ⁱ calls: multiply.",
  "m12-h-calls-not-shrink": "4 is how much the input shrinks. Each call makes 2 calls, so level i has 2ⁱ calls.",
  "m12-h-work-is-input": "Each call does 1 unit of work, whatever its input. The + 1 in the recurrence is the work per call.",
  "m12-h-root-only": "That's the root's work. The levels double going down: which level does the most?",
  "m12-h-levels-equal": "That treats every level as doing 1. Level i does 2ⁱ, so the bottom level dominates.",
  "m12-h-base-2-leaves": "The tree bottoms out at level log₄ N, not log₂ N. What is 2^(log₄ N)?",
  "m12-insert-percolate": "That's the array right after 5 is placed. Compare it with its parent and percolate up.",
  "m12-insert-keep-climbing": "Keep going: compare 5 with its new parent too.",
  "m12-one-indexed-parent": "That uses the 1-indexed parent, ⌊i/2⌋. In this 0-indexed array the parent of i is ⌊(i − 1)/2⌋.",
  "m12-delete-sink": "That's the array right after the last element moves to the root. Now percolate it down.",
  "m12-delete-keep-sinking": "Keep going: index 4 still has one child, at index 9. Is it smaller?",
  "m12-delete-larger-child": "In a min heap the sinking value swaps with the smaller child, so the new parent is smaller than both.",
  "m12-no-rotation": "That's the plain BST insert. Check each node's subtree heights on the way back up.",
  "m12-single-not-double": "That's a single rotation at 30. From 30, 33 went right and then left: a zig-zag needs a double rotation.",
  "m12-half-a-double": "That's only the first rotation of the double rotation. 30 is still unbalanced: rotate again.",
  "m12-count-the-new-node": "33 wasn't in the tree before the insert, so it doesn't count.",
  "m12-moved-node-parent": "Count the node that moved up too: what was its parent before, and what is it now?",
  "d2-geo-column": "That multiplies the biggest pass by the number of passes. The inner count changes with i: write it beside i = 1, 2, 4, … and add the column. A column that doubles or halves adds up to about its biggest entry.",
  "d2-inner-ignored": "That counts only the outer loop. Each pass also runs the inner loop: how many times?",
  "d2-outer-passes": "That counts one pass. Count the outer passes too: i halves from n down to 1.",
  "d2-halving-passes": "The outer loop doesn't run n times: i doubles or halves, so count how many steps that takes.",
  "d2-n-minus-i": "Write the column for n − i: subtracting i barely dents n until the last pass. Most passes still run about n times.",
  "d2-both-inner": "Both inner loops run on every pass. Add each one's column on its own; the bigger total sets the bound.",
  "d2-halves-so-log": "Halving gives the number of levels, but this function calls itself more than once. Count the calls on each level: they multiply going down.",
  "d2-one-call": "One call per call, so the tree is a single path. How long is the path?",
  "d2-constant-work": "Each call does constant work, not n. Count the calls in the whole tree instead of the work per level.",
  "d2-a-from-loop": "Check a: the loop runs its call several times, and every pass is a recursive call. The bottom level has a to the power of the number of levels calls.",
  "d2-power-flip": "Rewrite a^(log_b n) as n^(log_b a): the exponent is log_b a, not a.",
  "d2-work-shrinks": "The loop runs over the call's own input, and that shrinks every level. Add the levels' work instead of giving every level n.",
  "d2-loop-in-call": "Each call also runs a loop over its own input. Add that work level by level.",
  "d2-base-constant": "The base case runs only for small n, so whatever it computes costs a constant. n * n there is one multiplication, not a loop.",
  "d2-sum-not-max": "Too small: the inner loop runs about n times on the early passes. Write the inner count for pass i and add it up.",
  "d2-inner-squared": "The inner loop runs about i² times, not i. Write that count and sum it.",
  "d2-sum-overshoot": "Too big. Write the sum of the inner counts and use the table: the sum of i^k is about M^(k+1).",
  "d2-forgot-inner": "That is only the outer loop's passes. Pass i also runs an inner loop that depends on i: add those counts.",
  "d2-outer-range": "Check where the outer loop stops. Its test isn't i < n: find M first.",
  "d2-log-sum": "The sum of log i isn't (log n)²: there are n passes, and half of them run at least log(n/2) times.",
  "d2-forgot-outer": "That is one pass of the inner loop. How many outer passes are there?",
  "d2-sqrt-late": "The inner loop stops when j² reaches i, and i gets close to n² here. How long are the late passes?",
  "d2-inner-sqrt": "The inner test is j * j < i, so the inner loop runs about √i times, not i.",
  "d2-step-size": "Check the outer loop's step: passes = (how far it goes) ÷ (how far each step goes).",
  "d2-doubling-bound": "A doubling loop up to a bound B runs log₂ B times, however big B is. It never runs B times.",
  "d2-i-plus-i": "i += i adds i to itself: 1, 2, 4, 8, … It doesn't step by 1.",
  "d2-add-not-multiply": "These loops run one after the other, not one inside the other: add their counts.",
  "d2-sqrt-outer": "The outer test is i * i < n: it stops once i reaches √n, not n.",
  "d2-log-of-power": "log(n³) is 3 · log n, a constant times log n. It isn't (log n)³.",
  "d2-squaring": "i = i * i squares i: 2, 4, 16, 256, 65536. That reaches n in far fewer steps than doubling does.",
  "d2-squaring-counts": "Don't forget the inner loop: i squares itself, but it still takes more than a constant number of passes to reach n.",
  "d2-p-is-log": "p isn't n: the first loop counts halvings, so p is about log₂ n. Then the next loop runs up to p², not n².",
  "d2-branch-fraction": "A fixed fraction of the passes is still Θ(n) passes. Multiply them by the inner loop's cost.",
  "d2-branch-always": "The inner loop doesn't run on every pass. Count how many passes take the branch.",
  "d2-branch-ignored": "The expensive branch does run sometimes. List the values of i that take it, then multiply by its cost.",
  "d2-heap-climb": "Each new value is smaller than everything already in the heap, so it percolates all the way to the root. That isn't O(1).",
  "d2-heap-many": "That is one heap operation. The function makes many of them: count them, then multiply.",
  "d2-heap-height": "A heap operation climbs or sinks at most the heap's height, about log₂ n levels. It never touches every value.",
  "d2-deletemin": "The inserts are cheap here, but deleteMin isn't O(1): the last value moves to the root and sinks.",
  "d2-cond-call": "The loop condition runs before every pass, and each check calls width again. Price one call, then count the checks.",
  "d2-best-case": "That's the cheap branch. Q2 asks for the worst case: which values of n send it down the other branch?",
  "d2-step-by-i": "Read the inner loop's step: j goes up by i, so it runs (its bound) ÷ i times.",
  "d2-chip-calls": "n − 1 means n levels, but each call makes two calls. Count the calls on each level.",
  "d2-root-steps": "n becomes √n each pass: the exponent of n halves. Count the halvings of log₂ n, not of n.",
  "d2-minor-pattern": "That pattern is in this function, but its part is the smaller one. Which part sets the bound?",
  "d2-minor-part": "That is the recursion's cost, and it's the smaller part. Price the nested loops too.",
  "m13-log-power-wins": "log³ N is bigger for small N, but Big-O is about large N. What is 2^((log N)/2) as a power of N, and which wins in the end?",
  "m13-half-exponent": "Halving the exponent doesn't halve the value: 2^((log N)/2) is the square root of 2^(log N).",
  "m13-exponent-is-log": "log(N^k) = k · log N, and here k is log N itself, not a constant. What is log N · log N?",
  "m13-log-of-exponential": "log(4ᴺ) is N · log 4, not log N. The exponent comes down as a factor.",
  "m13-base-is-constant": "log₄ N is (log N)/2: changing the base only changes a constant factor. It doesn't make the factor a constant.",
  "m13-log-of-cube": "log(N³) = 3 log N. The power comes out of the log as a constant factor.",
  "m13-search-halves": "Binary search halves the range each step, so it takes about log M steps on M elements, not M.",
  "m13-log-of-2-to-n": "log(2ᴺ) is N, not log N. How many halvings does 2ᴺ take to reach 1?",
  "m13-height-10-first": "One insert makes it height 10. Height 11 needs more: what is the fewest elements a heap of height 11 has?",
  "m13-full-is-not-taller": "1024 more makes a full heap of height 10. One more element starts a new level.",
  "m13-forced-perfect": "How many nodes can a tree of height 3 hold at most? With exactly that many, every level is full.",
  "m13-min-height-ceil": "Height 10 holds up to 2¹¹ − 1 = 2047 nodes, which is enough for 2000.",
  "m13-min-height-too-small": "Height 9 holds at most 2¹⁰ − 1 = 1023 nodes. That isn't enough for 2000.",
  "m13-height-counts-edges": "Height counts edges, not nodes. A chain of 2000 nodes has how many edges?",
  "m13-bst-not-balanced": "That's the shortest a BST can be. A plain BST has no balancing: what if the keys arrive in sorted order?",
  "m13-depth-floor": "Depth d holds 1-indexed positions 2^d to 2^(d+1) − 1. Which range holds 1000?",
  "m13-n0-must-hold-after": "It holds there, but n₀ needs it to hold for every n after too. Try n = 3.",
  "m13-n0-equality-counts": "≤ includes equality: at n = 4, 16 ≤ 16 holds.",
  "m13-height-is-edges": "Height 9 counts edges. The path from the root to a leaf has how many nodes?",
  "m13-shortest-is-perfect": "This tree is as short as possible, so it isn't a chain. A search visits one node per level.",
  "m13-null-not-a-key": "Falling off the leaf onto a null child isn't a comparison with a key. Count the keys on the path.",
  "m13-levels-shrink": "Add the levels instead of assuming each costs n²: level i has 2^i calls on n/2^i, each doing (n/2^i)².",
  "m13-inner-is-squared": "One call on n runs its double loop n · n times, not n.",
  "m13-loop-shrinks-down": "Not every call loops n times. Most calls are near the bottom, where n − i is small. Add 2^i(n − i) over the levels.",
  "m13-two-calls-double": "Each call makes two calls on n − 1, so the calls double on every one of the n levels.",
  "m13-h-levels-grow": "That's the root's loop alone. Level i has 4^i calls each looping √n/2^i times: 2^i · √n. The levels grow, so the bottom one sets the total.",
  "m13-h-levels-not-equal": "The levels don't tie. 4 calls per level but each loop only shrinks by 2 (√4), so each level does twice the one above.",
  "m13-h-loop-is-root": "The loop runs while i² < n: √n times, not n. Redo the level sum with √(n/4^i) per call.",
  "m13-log-per-level": "Each call does m log m, and the levels each do n(log n − i). Add those over the log n levels.",
  "m13-inner-is-doubling": "The inner loop doubles j, so it runs about log n times per outer pass, not n.",
  "m14-depth-not-full": "Depth 5 could hold 32, but the heap runs out first. How many nodes do depths 0 to 4 use up?",
  "m14-one-child-last": "Look at the last element, index 49. Is it a left child or a right child? Its parent may be missing the other child.",
  "m14-fourth-not-forced-down": "Being 4th-smallest only caps how deep it can be. Could the 2nd and 3rd smallest both sit in the other subtree of the root?",
  "m14-fourth-ancestors": "Every ancestor holds a smaller value. How many values are smaller than the 4th-smallest?",
  "m14-min-any-leaf": "Any node with a child is larger than that child, so the smallest is a leaf. But which leaf? Can each one hold it?",
  "m14-min-leaves-two-levels": "Count the leaves on both of the last two levels: index i is a leaf when 2i + 1 is past the end of the array.",
  "m14-leaves-not-all-deep": "That's the tree's height, the deepest leaf. Look for the shallowest one: go to the shorter child at every step.",
  "m14-leaf-depth-balance": "A leaf at depth 1 sits next to a sibling subtree of height h − 1. Is that within the AVL balance?",
  "m14-h-no-rebalance": "That's the plain BST insert. After each insert, walk back up and check every node's balance: some node goes out of balance twice.",
  "m14-h-single-not-double": "Look at where the new key sits under the unbalanced node: in its right child's left subtree. That case needs a double rotation, not a single one.",
  "m14-h-double-counts-two": "The question counts a double rotation as two single rotations. How many double rotations were there?",
  "m14-h-third-insert-double": "After inserting 8, which node is the lowest one out of balance, and which of its grandchildren's subtrees holds 8?",
  "m14-h-leaves-skipped": "buildHeap skips the leaves: percolateDown starts at the last node with a child. Which index is that for 20 values?",
  "m14-h-last-parent": "The last parent is the parent of index 19, which is index 9. Count 9 down to 0.",
  "m14-h-swaps-each-log": "Not every percolateDown can sink 4 levels. A node sinks at most its own height. Add up the heights of the nodes it visits.",
  "m14-h-swaps-perfect": "The bottom level isn't full: depth 4 holds only indices 15 to 19. Which nodes actually have something 2 levels below them?",
  "m14-h-one-input": "That's one input. Choose the values so that every percolateDown sinks all the way to the bottom of its subtree.",
  "m14-leaves-above-last": "Some nodes on depth 4 have no children either. Which of the 16 are parents of the 10 on depth 5?",
  "m14-leaves-pairs": "10 nodes on depth 5 need only 5 parents, not 0 or 10. How many depth-4 nodes are left childless?",
  "m14-rank-is-index": "The index isn't the rank: a heap doesn't sort. Count the ancestors of index 6; each must be smaller.",
  "m14-rank-ancestors": "Index 6 is at depth 2, so it has two ancestors, and both hold smaller values.",
  "m14-rank-descendants": "Index 6 has children at 13 and 14. Both hold larger values, so the value can't be the largest or second-largest.",
  "m14-insert-new-level": "31 elements fill depths 0 to 4 exactly. Where does the 32nd go, and how far up can it climb?",
  "m14-delete-shrinks": "The last element moves to the root first, so only 31 elements are left. How deep is the bottom now?",
  "m14-fib-deepest": "With 20 nodes and height 5, this is a fewest-node AVL tree. At each node, how many children reach the bottom level?",
  "m14-geometric-last-term": "The passes aren't all n². i² goes 1, 9, 81, …: a geometric sum is about its last term.",
  "m14-inner-ignored": "That counts only the outer passes. Add up what the inner loop does in each.",
  "m14-squaring-sum": "Each pass costs log i, and log i doubles every pass: 1, 2, 4, 8, …. A doubling sum is about its last term.",
  "m14-inner-doubles": "j doubles up to i, so a pass costs log i, not i.",
  "m14-h-blocks-geometric": "n/i does shrink, but the k loop runs i times for each j. Multiply the two inner loops: what does one pass cost?",
  "m14-h-blocks-each-n": "Each pass costs about n, but the outer loop doubles. How many passes are there?",
  "m14-h-middle-ignored": "The j loop runs i times, and the k loop runs in full for each j. Pass i costs about i log i.",
  "m14-h-doubling-ignored": "The k loop doubles up to i, so it runs about log i times, not once.",
  "m14-h-doubling-linear": "k doubles, so it runs about log i times, not i times.",
  "m15-levels-shrink": "Add up one level of the tree: N/2 + N/4 is less than N. What happens to the work as you go down?",
  "m15-top-level-is-n": "The root call alone does N work, so the total can't be smaller than N.",
  "m15-worst-one-call": "Most dequeues are cheap, but the question asks for one call in the worst case. What if Out is empty and In holds everything?",
  "m15-enqueue-one-push": "Read enqueue again: it never touches Out. How many stack operations does it make?",
  "m15-root-levels-grow": "Write out level i: 2^i calls, each doing √(N/2^i). Does that grow or shrink as i goes up?",
  "m15-calls-count-base": "The base-case calls are calls too. Count the level where n reaches 1.",
  "m15-calls-only-leaves": "Those are only the calls at the bottom. Add the calls on every level above them.",
  "m15-calls-integer-halving": "Follow the integer division: 20, 10, 5, then what? Count the levels again.",
  "m15-array-index-jump": "An array reaches any index in one step. Which index holds the element k below the top?",
  "m15-list-walks": "A singly linked list can only reach a node by following next from the head. How many hops for k below the top?",
  "m15-root-not-half": "√N is much smaller than N/2. Write N = 2^m: what does a square root do to m?",
  "m15-circular-reaches-first": "The first node is last.next, one step from the reference you have. Which node's next has to change to unlink it?",
  "m15-pop-needs-predecessor": "After the pop, the node before last becomes last. How do you find it with only next references?",
  "m15-h-levels-shrink": "The levels aren't equal. Write level i: 3^i calls of (N/2^i)² each. Does that grow or shrink as i goes up?",
  "m15-i-levels-grow": "The levels aren't equal. Write level i: 16^i calls of N/4^i each. The levels grow, so count the base cases at the bottom.",
  "m15-i-base-log4": "The input shrinks by 4 each level, so the base cases sit at level log₄ N, not log₂ N. What is 16^(log₄ N)?",
  "m15-value-not-calls": "That is what fib(6) returns. Count how many times fib is called instead.",
  "m15-calls-recount": "That is the count for fib(5). Build up C(n) = 1 + C(n − 1) + C(n − 2) one more step.",
  "m15-calls-full-tree": "The two calls aren't on the same argument, so the tree isn't full. Count C(n) = 1 + C(n − 1) + C(n − 2) from the bottom.",
  "m15-heap-shrinks": "The heap does shrink, but only by one per pass. How many passes run while it still holds at least n/2 values?",
  "m15-heap-many-ops": "That is the cost of one heap operation. How many does the function make?",
  "m15-heap-height": "A heap operation moves a value at most the heap's height, never past every value.",
  "m15-pops-bounded-by-pushes": "One pass can pop a lot, but count over the whole run: how many values are ever pushed, and how often can each be popped?",
  "m15-worst-input-no-shrink": "A negative value only makes later passes cheaper. What does the worst input look like, and how big does the queue get?",
  "m15-rounds-not-passes": "There are only log n passes, but each pass touches every value in the queue. How big is the queue on the pass with i?",
  "m15-rounds-not-n-each": "Only the last pass costs about n. The pass with i costs about 3i, and i doubles: add 1 + 2 + 4 + … + n.",
  "m16-succ-not-right-child": "The right child is larger, but is it the next larger key? Look below it, and above.",
  "m16-succ-is-larger": "The successor is the next larger key, not the one before it.",
  "m16-h-right-may-be-taller": "Nothing says the left side is the taller one. How tall may the right subtree be?",
  "m16-h-balance-is-one": "For height 5 the right subtree would need height 4. How far apart may the root's two subtree heights be?",
  "m16-postorder-not-balanced": "Nothing says the tree is balanced. Which key does post-order list last, and what does that say about its left subtree?",
  "m16-rotation-restores-height": "Compare the height before the insert, not just before the rotation. What does the rotation give back?",
  "m16-log-factorial": "log(N!) isn't N. It is the sum log 1 + log 2 + … + log N.",
  "m16-four-to-the-log": "Rewrite 4 as 2²: what is (2^(log₂ N))²?",
  "m16-polylog-loses": "Any power of n beats any power of log n. Divide each term by log² N and compare.",
  "m16-log-of-power": "A power inside a log comes out as a factor: log(N^√N) = √N log N.",
  "m16-power-beats-polylog": "Rewrite each term as a power of N, and remember that a power beats any power of log.",
  "m16-helper-not-dominant": "That part is there, but it is the smaller one. Price the other loop too and see which one wins.",
  "m16-root-bound": "The inner loop stops once j² passes i. How many values of j is that?",
  "m16-h-levels-not-equal": "The levels don't tie here. Each level has 2 times the calls, but each call's loop shrinks by √8 ≈ 2.8. Do the levels grow or shrink?",
  "m16-h-calls-not-loops": "That counts levels, not work. The root's loop alone runs √n times.",
  "m16-root-loop-not-n": "The loop runs while i² < n. That's √n times, not n.",
  "m16-doubling-sum": "The inner loop runs i times, and i doubles: 1 + 2 + 4 + … up to n. What does a doubling sum add up to?",
  "m16-calls-not-loops": "There are about n calls, and each one also loops. How many times does the call on k loop?",
  "m16-log-loop-per-call": "The loop doubles i, so the call on k loops about log k times, not k.",
};

week.widgets = function ({ $, $$, el, store, ITEMS, REDRAW, specFor }) {
  /* ---------------------------------------------------------------- parts in place, one Show answer each */
  $$(".task[data-id]").forEach((task) => {
    const id = task.dataset.id!;
    const specs = $$(".answer-spec", task);
    $$(".spec-slot", task).forEach((slot, i) => slot.replaceWith(specs[i]));
    // the shared Check button, feedback and work box go below the last part
    const myWork = $(".my-work", task)!, actions = $(".task-actions", task);
    if (actions && !myWork.contains(actions)) actions.before(myWork);
    else task.insertBefore(myWork, $(".hints", task) || $(".solution", task) || null);

    const checkAll = $(".check-btn", task);
    const reveals = $$(":scope > .part-ans", task).map((ans) => {
      const part = ans.dataset.part!;
      const mine: HTMLElement[] = [];
      for (let n = ans.previousElementSibling as HTMLElement | null; n && !n.matches(".part-ans"); n = n.previousElementSibling as HTMLElement | null) if (n.matches(".answer-spec")) mine.push(n);
      const typed = mine.some((s) => $("input[type=text]", s));
      const btn = el("button", { class: "btn", type: "button", "aria-expanded": "false" });
      const row = el("div", { class: "part-tools" });
      if (typed && checkAll) {
        const check = el("button", { class: "btn primary", type: "button", text: "Check" });
        check.addEventListener("click", () => ITEMS.get(id)!.check!(mine.map((s) => s.dataset.part!)));
        row.append(check);
      }
      row.append(btn);
      ans.before(row);
      btn.addEventListener("click", () => {
        const s = store.get(id) || ({ parts: {}, work: "", hintsRevealed: 0 } as ItemFields);
        const open = !(s.shown || {})[part];
        if (open) store.event(id, "problem", "reveal", { part });
        store.put(id, "problem", { ...s, title: s.title || task.closest<HTMLElement>(".page")!.dataset.title, shown: { ...(s.shown || {}), [part]: open } });
        paint();
      });
      return { ans, btn, part };
    });
    function paint() {
      const shown = (store.get(id) || ({} as ItemFields)).shown || {};
      reveals.forEach(({ ans, btn, part }) => {
        ans.hidden = !shown[part];
        btn.textContent = shown[part] ? "Hide answer" : "Show answer";
        btn.setAttribute("aria-expanded", String(Boolean(shown[part])));
      });
    }
    const item = ITEMS.get(id);
    if (item) { const restore = item.restore; item.restore = () => { restore(); paint(); }; }
    $$(".task-actions .btn.quiet", task).forEach((b) => b.addEventListener("click", paint));
    paint();
  });

  /* ---------------------------------------------------------------- pictures */
  const NS = "http://www.w3.org/2000/svg";
  const svgEl = (tag: string, attrs: Record<string, string | number> = {}, text?: string) => {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    if (text != null) e.textContent = text;
    return e;
  };
  const narrow = () => innerWidth < 600;
  // "7(3(2,5),10)": a key, then (left,right) with either side left empty; a leaf is just its key
  function parseShape(s: string) {
    let i = 0;
    const tree = (): ExamNode | null => {
      if (i >= s.length || s[i] === "," || s[i] === ")") return null;
      let j = i; while (j < s.length && !"(),".includes(s[j])) j++;
      const n: ExamNode = { key: s.slice(i, j).trim(), left: null, right: null };
      i = j;
      if (s[i] === "(") { i++; n.left = tree(); i++; n.right = tree(); i++; }
      return n;
    };
    return tree();
  }
  function heapTree(arr: string[]) {
    const nodes = arr.map((key, i): ExamNode => ({ key, left: null, right: null, i }));
    nodes.forEach((n, i) => { n.left = nodes[2 * i + 1] || null; n.right = nodes[2 * i + 2] || null; });
    return nodes[0] || null;
  }
  const kf = (k: string) => String(k).replace(/^-/, "−");
  function drawTree(svg: SVGElement, t: ExamNode | null, marks: (x: ExamNode) => string) {
    const d = narrow() ? { gap: 38, dy: 54, r: 15, pad: 22, top: 22 } : { gap: 46, dy: 60, r: 17, pad: 26, top: 24 };
    const spots = new Map<ExamNode, Spot>();
    let rank = 0, depth = 0;
    const walk = (x: ExamNode | null, dep: number): void => { if (!x) return; depth = Math.max(depth, dep); walk(x.left, dep + 1); spots.set(x, { x: d.pad + (rank++ + 0.5) * d.gap, y: d.top + dep * d.dy }); walk(x.right, dep + 1); };
    walk(t, 0);
    const W = Math.max(rank, 3) * d.gap + 2 * d.pad, H = d.top + depth * d.dy + d.r + 10;
    const off = ((Math.max(rank, 3) - rank) * d.gap) / 2;
    svg.replaceChildren();
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.style.width = `${W}px`;
    if (!t) { svg.append(svgEl("text", { x: W / 2, y: H / 2, "text-anchor": "middle", class: "av-empty" }, "(empty)")); return; }
    const lines = svgEl("g"), nodes = svgEl("g");
    for (const [x, p] of spots) {
      for (const c of [x.left, x.right]) if (c) { const q = spots.get(c)!; lines.append(svgEl("line", { x1: p.x + off, y1: p.y, x2: q.x + off, y2: q.y, class: "av-edge" })); }
      const cls = ["av-node", marks(x)].filter(Boolean).join(" ");
      const g = svgEl("g", { class: cls, transform: `translate(${(p.x + off).toFixed(1)},${p.y.toFixed(1)})` });
      g.append(svgEl("circle", { r: d.r }), svgEl("text", { y: 5, "text-anchor": "middle" }, kf(x.key)));
      nodes.append(g);
    }
    svg.append(lines, nodes);
  }
  function say(t: ExamNode | null) {
    if (!t) return "An empty tree.";
    const parts = [`Root ${kf(t.key)}.`];
    const w = (x: ExamNode | null): void => { if (!x || (!x.left && !x.right)) return; parts.push(`${kf(x.key)}: left ${x.left ? kf(x.left.key) : "empty"}, right ${x.right ? kf(x.right.key) : "empty"}.`); w(x.left); w(x.right); };
    w(t);
    return parts.join(" ");
  }
  const list = (s?: string) => (s || "").split(",").map((x) => x.trim()).filter(Boolean);
  const pictures: (() => void)[] = [];
  $$<SVGSVGElement>("svg.htree").forEach((svg) => {
    const heap = svg.dataset.heap != null;
    const t = heap ? heapTree(svg.dataset.heap!.trim().split(/\s+/)) : parseShape(svg.dataset.shape!);
    const roles = ["new", "bad", "cmp"].map((r): [string, Set<string>] => [r, new Set(list(svg.dataset[r]))]);
    // heap pictures mark array indices (keys can repeat); shape pictures mark keys
    const marks = (x: ExamNode) => roles.filter(([, s]) => s.has(heap ? String(x.i) : x.key)).map(([r]) => r).join(" ");
    if (!svg.hasAttribute("aria-label")) svg.setAttribute("aria-label", say(t));
    svg.setAttribute("role", "img");
    pictures.push(() => drawTree(svg, t, marks));
  });
  $$<SVGSVGElement>("svg.rtree").forEach((svg) => {
    const levels = svg.dataset.levels!.split("|"), b = Number(svg.dataset.branch || 2), work = svg.dataset.work ? svg.dataset.work.split("|") : null;
    svg.setAttribute("role", "img");
    if (!svg.hasAttribute("aria-label")) svg.setAttribute("aria-label", levels.map((s, i) => `level ${i}: ${b ** i} call${i ? "s" : ""} on ${s}`).join("; "));
    pictures.push(() => {
      const last = b ** (levels.length - 1), w = 52, W = Math.max(last * w, 260) + 16, dy = work ? 78 : 64, H = levels.length * dy;
      svg.replaceChildren();
      svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const at = (lev: number, k: number) => ({ x: 8 + (W - 16) * ((k + 0.5) / b ** lev), y: 20 + lev * dy });
      const lines = svgEl("g"), boxes = svgEl("g");
      levels.forEach((label, lev) => {
        for (let k = 0; k < b ** lev; k++) {
          const p = at(lev, k);
          if (lev) { const q = at(lev - 1, Math.floor(k / b)); lines.append(svgEl("line", { x1: q.x, y1: q.y + 12, x2: p.x, y2: p.y - 12, class: "av-edge" })); }
          const g = svgEl("g", { class: "rt-node", transform: `translate(${p.x.toFixed(1)},${p.y})` });
          g.append(svgEl("rect", { x: -22, y: -12, width: 44, height: 24, rx: 12 }), svgEl("text", { y: 4.5, "text-anchor": "middle" }, label));
          if (work) g.append(svgEl("text", { y: 28, "text-anchor": "middle", class: "rt-work" }, work[lev]));
          boxes.append(g);
        }
      });
      svg.append(lines, boxes);
    });
  });
  $$(".arr[data-arr]").forEach((box) => {
    const vals = box.dataset.arr!.trim().split(/\s+/), slots = Math.max(vals.length, Number(box.dataset.slots || 0));
    const hot = new Set(list(box.dataset.cmp)), fresh = new Set(list(box.dataset.new));
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", `Array: ${vals.join(", ")}`);
    for (let i = 0; i < slots; i++) {
      const v = vals[i];
      box.append(el("span", { class: `arr-cell${v == null ? " empty" : ""}${hot.has(String(i)) ? " cmp" : ""}${fresh.has(String(i)) ? " new" : ""}` }, el("b", { text: v == null ? "" : kf(v) }), el("i", { text: String(i) })));
    }
  });
  const paintAll = () => pictures.forEach((p) => p());
  paintAll();
  let wasNarrow = narrow();
  REDRAW.add(() => { if (narrow() !== wasNarrow) { wasNarrow = !wasNarrow; paintAll(); } });

  /* ---------------------------------------------------------------- exam mode: nothing checked until Submit */
  // A per-browser preference (not an answer, so not in the store). Off by default.
  const MODE_KEY = "cse332-midterm-exam-mode";
  let examOn = false;
  try { examOn = localStorage.getItem(MODE_KEY) === "on"; } catch { /* private mode */ }
  const switches: HTMLButtonElement[] = [];
  const makeSwitch = () => {
    const btn = el("button", { class: "exam-switch", type: "button", role: "switch", "aria-checked": "false" },
      el("span", { class: "sw-track", "aria-hidden": "true" }, el("span", { class: "sw-knob" })),
      el("span", { class: "sw-text" }, el("b", { text: "Exam mode" }), ": check everything when you submit"));
    btn.addEventListener("click", () => {
      examOn = !examOn;
      try { localStorage.setItem(MODE_KEY, examOn ? "on" : "off"); } catch { /* private mode */ }
      applyMode();
    });
    switches.push(btn);
    return btn;
  };
  $$(".exam-timer[data-exam]").forEach((timer) => {
    const head = el("div", { class: "exam-head" });
    timer.before(head);
    head.append(timer, makeSwitch());
  });
  const cards = $("#home .exam-cards");
  if (cards) cards.before(el("div", { class: "exam-head" }, makeSwitch()));

  const blank = (v: unknown) => !String(v ?? "").trim();
  const exams = $$(".task.exam[data-id]").map((task) => {
    const id = task.dataset.id!, page = task.closest<HTMLElement>(".page")!;
    const qn = (page.id.match(/q(\d+)$/) || [])[1];
    const specs = $$(".answer-spec", task).map((spec) => ({ spec, part: spec.dataset.part!, input: $<HTMLInputElement | HTMLTextAreaElement>("input, textarea", spec)!, self: specFor(`${id}.${spec.dataset.part}`, spec).type === "self" }));
    const auto = specs.filter((p) => !p.self), self = specs.filter((p) => p.self);
    const submitted = () => Boolean((store.get(id) || ({} as ItemFields)).examSubmitted);

    const top = el("p", { class: "exam-score", role: "status" });
    ($(":scope > .exam-rules", task) || $(":scope > h2", task))!.after(top);
    const submit = el("button", { class: "btn primary", type: "button", text: `Submit Q${qn}` });
    const again = el("button", { class: "btn", type: "button", text: "Try again" });
    const line = el("p", { class: "exam-score", role: "status" });
    const bar = el("div", { class: "exam-bar" }, el("div", { class: "row" }, submit, again), line);
    $(".my-work", task)!.after(bar);

    // Before Submit, a choice only records the pick and Enter does nothing: the engine's own handlers grade.
    task.addEventListener("click", (e) => {
      const b = examOn && (e.target as Element).closest<HTMLElement>(".answer-spec .choice-btns button");
      if (!b) return;
      e.stopPropagation();
      const input = $<HTMLInputElement>("input[type=hidden]", b.closest(".answer-spec")!)!;
      input.value = b.dataset.value!;
      input.dispatchEvent(new Event("input"));
    }, true);
    task.addEventListener("keydown", (e) => {
      if (examOn && e.key === "Enter" && (e.target as Element).matches(".answer-spec input[type=text]")) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    // Changing an answer after a submit (possible only with exam mode off) makes that submit stale.
    specs.forEach(({ spec, input }) => input.addEventListener("input", () => {
      spec.classList.remove("exam-unread");
      const s = store.get(id);
      if (s && s.examSubmitted) store.put(id, "problem", { ...s, examSubmitted: null });
    }));

    submit.addEventListener("click", () => {
      const tries = () => ((store.get(id) || ({} as Partial<ItemRecord>)).attempts || []).length;
      const before = tries();
      if (auto.some((p) => !blank(p.input.value))) {
        // Earlier practice feedback is still in the notes (hidden); empty them so a failed read shows only its own notes.
        auto.forEach((p) => { const fb = $(".part-fb", p.spec)!; fb.textContent = ""; fb.className = "part-fb"; });
        ITEMS.get(id)!.check!();
        if (tries() === before) { // the engine couldn't read a box: it marked it, so show just that note
          auto.forEach((p) => { if ($(".part-fb", p.spec)!.textContent) p.spec.classList.add("exam-unread"); });
          line.textContent = "Some answers couldn't be read. Fix the boxes with a note under them, then submit again.";
          ($(".exam-unread", task) || task).scrollIntoView({ block: "center" });
          return;
        }
      }
      const s = store.get(id) || ({ parts: {}, work: "", hintsRevealed: 0 } as ItemFields);
      const right = auto.filter((p) => s.parts?.[p.part]?.correct === true).length;
      // The submitted answers go in the event too, so Try again never drops them (written parts have no attempt).
      const answers = Object.fromEntries(specs.map((p) => [p.part, p.input.value]));
      store.event(id, "problem", "exam-submit", { right, graded: auto.length, written: self.length, answers, work: $<HTMLTextAreaElement>(".my-work textarea", task)?.value || "" });
      store.put(id, "problem", { ...s, title: s.title || page.dataset.title, examSubmitted: new Date().toISOString() });
      ITEMS.get(id)!.restore();
    });
    again.addEventListener("click", () => {
      if (!confirm(`Start Q${qn} over? Your answers on this page are cleared; past attempts stay in your history.`)) return;
      closeSolution(task);
      store.clear(id);
      ITEMS.get(id)!.restore();
      task.scrollIntoView({ block: "start" });
    });

    function paintExam() {
      const done = examOn && submitted();
      task.classList.toggle("exam-done", done);
      submit.hidden = done;
      again.hidden = !done;
      specs.forEach(({ spec, input }) => {
        input.readOnly = done;
        $$<HTMLButtonElement>(".choice-btns button", spec).forEach((b) => { b.disabled = done; });
      });
      if (!done) {
        top.textContent = "";
        if (!$(".exam-unread", task)) line.textContent = examOn ? "Nothing is checked until you submit." : "";
        return;
      }
      const s = store.get(id) || ({} as ItemFields);
      const res = (p: { part: string }) => s.parts?.[p.part] || ({} as Partial<PartState>);
      auto.forEach((p) => {
        const fb = $(".part-fb", p.spec)!, r = res(p);
        if (r.correct === true) return;
        fb.className = "part-fb bad";
        if (blank(r.raw)) fb.textContent = "No answer.";
        else if ([WRONG, "Not right yet.", ""].includes(fb.textContent)) fb.textContent = "Not right. The official answer is below.";
      });
      const right = auto.filter((p) => res(p).correct === true).length;
      const written = self.length ? `${self.length} written answer${self.length > 1 ? "s" : ""} to compare with the official answer` : "";
      top.textContent = line.textContent = auto.length
        ? `Submitted: ${right} of ${auto.length} part${auto.length > 1 ? "s" : ""} right${written ? ` · ${written}` : ""}.`
        : `Submitted: ${written}.`;
    }
    const item = ITEMS.get(id)!;
    const restore = item.restore;
    item.restore = () => { restore(); paintExam(); };
    return { task, submitted, paint: item.restore };
  });
  // The engine keeps "solution open" to itself; its button closes it.
  function closeSolution(task: HTMLElement) {
    const sol = $(".solution", task);
    if (sol && !sol.hidden) $(".task-actions .sol-btn", task)!.click();
  }
  function applyMode() {
    document.body.classList.toggle("exam-on", examOn);
    switches.forEach((s) => s.setAttribute("aria-checked", String(examOn)));
    exams.forEach((x) => { if (examOn && !x.submitted()) closeSolution(x.task); x.paint(); });
  }
  applyMode();

  /* ---------------------------------------------------------------- one timer per exam, 60 minutes unless data-minutes says */
  const timers = $$<TimerBox>(".exam-timer[data-exam]");
  const keyOf = (exam: string) => `cse332-midterm-timer-${exam}`;
  const read = (exam: string): TimerState => { try { return JSON.parse(String(localStorage.getItem(keyOf(exam)))) || { used: 0, since: null }; } catch { return { used: 0, since: null }; } };
  const write = (exam: string, s: TimerState) => { try { localStorage.setItem(keyOf(exam), JSON.stringify(s)); } catch { /* private mode */ } };
  const used = (s: TimerState) => s.used + (s.since ? Date.now() - s.since : 0);
  const clock = (ms: number) => { const t = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  timers.forEach((box) => {
    const exam = box.dataset.exam!, minutes = Number(box.dataset.minutes) || 60, LIMIT = minutes * 60 * 1000;
    const face = el("span", { class: "tm-face", role: "timer" });
    const go = el("button", { class: "btn primary", type: "button" });
    const reset = el("button", { class: "btn quiet", type: "button", text: "Reset" });
    box.append(el("span", { class: "tm-label", text: `${minutes}-minute timer` }), face, go, reset);
    go.addEventListener("click", () => {
      const s = read(exam);
      write(exam, s.since ? { used: used(s), since: null } : { used: s.used, since: Date.now() });
      tick();
    });
    reset.addEventListener("click", () => { write(exam, { used: 0, since: null }); tick(); });
    box._paint = () => {
      const s = read(exam), left = LIMIT - used(s);
      face.textContent = left > 0 ? `${clock(left)} left` : "Time's up";
      box.classList.toggle("running", Boolean(s.since));
      box.classList.toggle("over", left <= 0);
      go.textContent = s.since ? "Pause" : s.used ? "Resume" : "Start";
      reset.hidden = !s.used && !s.since;
    };
  });
  function tick() { timers.forEach((b) => b._paint!()); }
  if (timers.length) { tick(); setInterval(tick, 1000); }
};
