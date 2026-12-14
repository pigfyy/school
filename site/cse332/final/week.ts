/* CSE 332 practice finals: answer keys the markup can't hold (pick-all-that-apply sets) and wrong-answer feedback.
   The exam machinery is ../exam.ts; graph pictures are ../w06/graph.ts. */
import type { AnswerSpec } from "../../core/grader.ts";
const week = (globalThis.WEEK ||= {});

const EDGES = ["SW", "SX", "SY", "SZ", "WX", "WY", "XZ", "YZ", "AW", "BX", "CY", "DZ", "AB", "BD", "AC", "CD"];
const W25_EDGES = ["AB", "AC", "AD", "BD", "BE", "CD", "CF", "DE", "DF", "DG", "EG", "FG"];
const M1_EDGES = ["AB", "AD", "AF", "BC", "BD", "BE", "CE", "CG", "DE", "DF", "DG", "EG", "FG"];
const M2_EDGES = ["AB", "AD", "AE", "BC", "BD", "BE", "CF", "CG", "DE", "DG", "EF", "FG"];
const SORTS = ["insertion", "selection", "radix"];
const M2_SORTS = ["insertion", "heap", "radix"];
const CLASSES = ["NP-complete", "NP", "P"];
const S4_QUICK = ["in-place", "stable", "comparison"];
const set = (tokens: string[], answer: string): AnswerSpec => ({ type: "set", tokens, answer });
/** C-F, FC, F-C and F–C all name the edge CF. */
const edgeSet = (edges: string[], answer: string, wrongMessage: string): AnswerSpec => {
  const aliases = Object.fromEntries(edges.flatMap((e) => {
    const [a, b] = e.toLowerCase();
    return [`${a}-${b}`, `${a}–${b}`, `${b}${a}`, `${b}-${a}`, `${b}–${a}`].map((k) => [k, a + b]);
  }));
  return { ...set(edges, answer), aliases, wrongMessage };
};
week.keys = {
  "cse332-fin-m1-q4.f": set(M1_EDGES, "BC, BE, FG"),
  "cse332-fin-m2-q4.e": edgeSet(M2_EDGES, "CF, CG, FG", "Remember that Prim's grows a single tree outward from A rather than sorting all edges globally like Kruskal's."),
  "cse332-fin-m2-q4.g": edgeSet(M2_EDGES, "BC, EF", "Kruskal's considers edges globally in increasing weight order, adding weight-1 and weight-2 edges first before needing a weight-3 bridge."),
  "cse332-fin-m2-q8.a1": set(M2_SORTS, "heap"),
  "cse332-fin-m2-q8.a2": set(M2_SORTS, "none"),
  "cse332-fin-m2-q8.a3": set(M2_SORTS, "radix"),
  "cse332-fin-m2-q8.a4": set(M2_SORTS, "insertion"),
  "cse332-fin-25wi-q4.f": set(W25_EDGES, "AB, DG, EG"),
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
  "cse332-fin-24sp-q1.b": { type: "formula", answer: "h+1", points: { h: ["0", "1", "2", "5", "9"] }, wrongMessage: "The fewest nodes is a chain: one node on each of the h + 1 levels." },
  "cse332-fin-24sp-q3.c": set(S4_QUICK, "in-place, comparison"),
  "cse332-fin-24sp-q9.c": set(CLASSES, "NP-complete, NP"),
  "cse332-fin-24sp-q9.d": set(CLASSES, "NP, P"),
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
  "s4-log-of-power": "log₂(2ᴺ) is N, not log N: the log undoes the power.",
  "s4-queue-not-pq": "A plain queue serves patients in arrival order. Triage serves the most severe first.",
  "s4-span-not-work": "That's the span. Work counts every operation on every processor: each element is looked at.",
  "s4-amdahl-parallel-fraction": "That uses the parallel 80%. The limit is 1 over the sequential part: 1 / 0.2.",
  "s4-insert-needs-find": "A dictionary insert must first check whether the key is already there, and a chain can hold every key.",
  "s4-work-not-span": "That's the work. The span is the longest chain of steps that must happen one after another.",
  "s4-chain-front": "This table adds at the end of a chain, so the earlier key stays in front.",
  "s4-pivot-first": "That's the first element. Median-of-3 takes the median of the first, middle and last.",
  "s4-median-of-all": "Median-of-3 looks at only three items: the first, the middle and the last.",
  "s4-kruskal-cycle-edge": "The weight-3 edge A–E would close a cycle with A–D and D–E, so Kruskal's skips it.",
  "s4-edge-backwards": "The edge between A and C points from C to A. Nothing leads into C, so A can't reach it.",
  "s4-not-least": "That path, through E, costs 29. A cheaper one goes straight from D.",
  "s4-tie-order": "E and F both reach 18. Ties go to the lexicographically smallest letter.",
  "s4-counted-odd": "That adds every string's length. Only the even-length strings count.",
  "np-not-polynomial": "It doesn't mean \"not polynomial\". The N stands for a kind of machine.",
  "heap-min-not-max": "That's the maximum number of nodes in a heap of height 6. The minimum has just one node on the bottom level.",
  "bst-max-minus-one": "A single node has height 0, so height 7 has 8 levels: 1 + 2 + 4 + … + 2⁷ nodes.",
  "avl-build-nlogn": "Inserting one by one takes O(N log N), but Floyd's buildHeap builds a heap from N values in linear time.",
  "amdahl-3x-seq": "That's the sequential fraction. The question asks for the parallelizable fraction.",
  "amdahl-3x-naive": "3 out of 6 assumes speedup grows linearly. Solve 1 / (S + (1 − S)/6) = 3 for S, then take 1 − S.",
  "lazy-delete-shifts": "Open addressing uses lazy deletion rather than shifting entries, so 11 stays at the slot where it was inserted.",
  "snow-missed-outer": "The outer loop runs up to n², not n, and the inner loop runs up to i whenever i is a multiple of 5.",
  "dijkstra-tie-bf": "b and f both reach distance 7; ties go to the lexicographically smaller letter first.",
  "dijkstra-not-least-25au": "Going straight from B costs 4 + 7 = 11. Follow the cheaper path through G, D and E.",
  "dijkstra-not-least-25wi": "Going straight from a costs 4 + 12 = 16. A cheaper path goes through b, e and c.",
  "qsort-part-n2": "That's the total work across all partitions. The question asks only how many times we partition.",
  "m1-heap-2nd-log": "You don't need deleteMin: the second smallest element in a min heap is always one of the root's two children.",
  "m1-bst-max-minus-one": "A single node has height 0, so height 5 has 6 levels: 1 + 2 + 4 + … + 2⁵ nodes.",
  "m1-dir-undir-edges": "That's the limit for an undirected graph, V(V − 1)/2. Directed graphs allow edges in both directions.",
  "m1-heap-find-log": "A binary heap only keeps parent ≤ child, not left < right, so searching for an arbitrary key can visit every node.",
  "m1-amdahl-seq": "That's the sequential fraction. The question asks for the parallelizable fraction.",
  "m1-load-counted-failed": "Key 26 could not be inserted, so count only the keys that landed in the table.",
  "m1-tie-cg": "C and G both reach distance 9; ties go to the lexicographically smaller letter first.",
  "m1-pp-counted-pos": "That includes non-negative numbers. Only strictly negative values contribute to the sum.",
  "m1-hail-nlogn": "The inner loop runs i times, not n times: 1 + 2 + 4 + … + n/2 is a geometric series.",
  "m1-radix-not-const": "Six decimal digits and base 10 are both constants, so P and R drop out of Big-O.",
  "m2-rec-nlogn": "There is only one recursive call, so the levels don't each cost N: N + N/2 + N/4 + … is a geometric series.",
  "m2-avl-heap-min": "That's the fewest nodes in a heap of height 4. An AVL tree may be much less full: its subtrees' heights only differ by at most 1.",
  "m2-minheap-max-log": "A min heap only orders parents above children. The maximum is some leaf, and there are about N/2 leaves to check.",
  "m2-strong-vs-weak": "6 edges can make a tree, which connects the vertices ignoring direction. Strongly connected needs every vertex to have an edge out, too.",
  "m2-avl-chain-n2": "Each bucket is an AVL tree, not a linked list, so one insert into a bucket of i keys costs log i, not i.",
  "m2-avl-chain-avg": "That's the expected total with a good hash function. Worst case, every key lands in the same bucket's AVL tree.",
  "m2-amdahl-linear-p": "4 processors would give 4x only if the whole program ran in parallel. The sequential 20% still takes its full time.",
  "m2-forkjoin-order": "Calling left.join() before right.compute() forces the right half to wait for the left half to finish, serializing the entire computation.",
  "m2-amdahl-inf-p": "5 is the maximum possible speedup with infinitely many processors (1 / 0.2), not the number of processors needed for 4x speedup.",
  "m2-load-counted-failed": "Key 53 could not be inserted, so only the 7 keys that landed in the table count.",
  "m2-lazy-direct": "23's home slot is 3, which holds 13. find follows the same probe sequence insert did.",
  "m2-lazy-stopped": "A lazily deleted slot isn't empty: find keeps probing past it.",
  "m2-lazy-off-by-one": "Count every slot find looks at: the deleted slot and the slot holding 23 both count.",
  "m2-edge-backwards": "That follows the edge between A and C backwards: it points from C to A. No edge leads into C, so A can't reach it.",
  "m2-not-final-dist": "That was an earlier distance, not the final one. A vertex known later offers a cheaper path.",
  "m2-not-final-pred": "That was an earlier predecessor. A cheaper path through another vertex replaced it.",
  "m2-tie-de": "D and E both reach distance 8; ties go to the lexicographically smaller letter first.",
  "m2-fewest-edges-f": "That path has the fewest edges, but costs 6 + 12 = 18.",
  "m2-bfs-not-dfs": "That's the BFS order. A DFS goes as deep as it can before backing up.",
  "m2-stack-not-rec-dfs": "That's the lecture's stack-based DFS, which pops the last pushed neighbor first. The recursive version visits the smallest unvisited neighbor first.",
  "m2-pmax-zero-init": "Starting fromLeft at 0 overrides negative values like −3 and −7. Pick an identity that loses to every int.",
  "m2-med3-middle": "That's just the middle element. Median-of-three takes the first, middle and last values and picks the one in between.",
  "m2-glacier-n3": "The innermost loop doubles k, so it runs about log n times, not n.",
  "m2-glacier-n2": "The innermost loop still runs about log n times for every (i, j) pair.",
};

window.Cse332Exam.prepare(week);

week.widgets = function (api) {
  window.Cse332GraphView.wire(api);
  window.Cse332Exam.wire(api, "final");
};
