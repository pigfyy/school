/* CSE 332 practice finals: answer keys the markup can't hold (pick-all-that-apply sets) and wrong-answer feedback.
   The exam machinery is ../exam.ts; graph pictures are ../w06/graph.ts. */
import type { AnswerSpec } from "../../core/grader.ts";
const week = (globalThis.WEEK ||= {});

const EDGES = ["SW", "SX", "SY", "SZ", "WX", "WY", "XZ", "YZ", "AW", "BX", "CY", "DZ", "AB", "BD", "AC", "CD"];
const SORTS = ["insertion", "selection", "radix"];
const CLASSES = ["NP-complete", "NP", "P"];
const set = (tokens: string[], answer: string): AnswerSpec => ({ type: "set", tokens, answer });
week.keys = {
  "cse332-fin-23sp-q1.b": { type: "formula", answer: "2^(h+1)-1", points: { h: ["0", "1", "2", "3", "5"] }, wrongMessage: "A heap of height h has h + 1 levels: 1 + 2 + 4 + … + 2ʰ nodes. Add them up." },
  "cse332-fin-23sp-q4.f": set(EDGES, "AW, BX, CY, DZ"),
  "cse332-fin-23sp-q4.g": set(EDGES, "AB, BD, AC, CD"),
  "cse332-fin-23sp-q8.a": set(SORTS, "selection"),
  "cse332-fin-23sp-q8.b": set(SORTS, "none"),
  "cse332-fin-23sp-q8.c": set(SORTS, "radix"),
  "cse332-fin-23sp-q8.d": set(SORTS, "insertion"),
  "cse332-fin-23sp-q9.c": set(CLASSES, "NP, P"),
  "cse332-fin-23sp-q9.d": set(CLASSES, "NP-complete, NP"),
  "cse332-fin-23sp-q9.e": set(CLASSES, "NP, P"),
  "cse332-fin-23wi-q9.c": set(CLASSES, "NP, P"),
  "cse332-fin-23wi-q9.d": set(CLASSES, "NP-complete, NP"),
  "cse332-fin-23wi-q9.e": set(CLASSES, "NP, P"),
};

week.messages = {
  "avl-min-chain": "That's a chain. An AVL tree's subtree heights can differ by at most 1, so the shorter side can't be empty that deep.",
  "avl-max-not-min": "That's a full tree, the most nodes. The question asks for the fewest.",
  "average-not-worst": "That's the expected chain length. Worst case, every key lands in the same bucket.",
  "in-place-sort": "That sort works inside the array, so it is in place. Look for one that copies into a second array.",
  "amdahl-infinite": "That's the limit with infinitely many processors, 1/S. With 5, the parallel part still takes 3/4 ÷ 5.",
  "amdahl-linear": "That would need all of the program to run in parallel. A quarter of it stays sequential.",
  "linear-not-double": "That's linear probing. Double hashing steps by g(k) = 2 + (k % 3) each time.",
  "stopped-at-taken": "That slot is taken when 32 arrives. Keep stepping by g(32) until a slot is free.",
  "not-least": "That path costs 10. Another one is cheaper: follow the predecessors back from B.",
  "no-decrease": "That's the first distance it got. A node known later offers a cheaper one.",
  "first-pred": "That was its first predecessor. A cheaper path through another node replaced it.",
  "fewest-not-cheapest": "That path has the fewest edges, but it costs 7 + 6 = 13.",
  "mst-missed-bridge": "Seven weight-1 edges leave two pieces. One more edge has to join them.",
  "mst-extra": "That keeps all four sides of the outer square, which closes a cycle.",
  "recursive-dfs": "That's the recursive DFS. The lecture's non-recursive one pushes all of a node's neighbors, and the last pushed comes off first.",
  "prefix-var": "That's the prefix-sum rule. Here var is the sum of everything to the right, so the left child gets its sibling's sum.",
  "own-sum": "That's the node's own sum. var is the sum of what lies to its right.",
  "avl-largest-at-root": "In a balanced tree the largest value sits at the end of the rightmost path, about log N steps down, not at the root.",
  "merge-not-adaptive": "Merge sort isn't adaptive: it splits and merges every level even on sorted input.",
  "amdahl-sequential-part": "That's the sequential part. The question asks how much must be parallelizable.",
  "amdahl-linear-guess": "4 out of 6 assumes speedup grows linearly. Solve 1 / (S + (1 − S)/6) = 4 for S.",
  "linear-not-quadratic": "That's linear probing. Quadratic probing tries h + 1², h + 2², h + 3², …",
  "tie-order": "C and X both reach 8. Ties go to the lexicographically smallest letter.",
  "fewest-edges-wi": "That path has the fewest edges, but costs 2 + 10 = 12.",
  "fromleft-copied": "That copies the parent's fromLeft, the rule for a left child. A right child also adds its left sibling's count.",
  "exclusive-prefix": "That counts only the cells strictly to the left. This one includes the cell itself.",
  "radix-one-digit": "Radix sort would work, but the months are one small range: one pass of bins is the whole job.",
  "pack-uses-prefix": "Prefix sum is a step inside it. Name the pattern that places the kept elements in a new array.",
  "pack-not-map": "A map changes each element in place. Partitioning has to move the elements together, into a new array.",
  "partition-sequential": "That's the sequential partition. With a parallel pack, the span drops.",
  "np-not-polynomial": "It doesn't mean \"not polynomial\". The N stands for a kind of machine.",
};

window.Cse332Exam.prepare(week);

week.widgets = function (api) {
  window.Cse332GraphView.wire(api);
  window.Cse332Exam.wire(api, "final");
};
