/* CSE 332 w07: misconception feedback. The graph pictures and steppers are week 6's (../w06/sim.ts, ../w06/graph.ts). */
const week = (globalThis.WEEK ||= {});
week.messages = {
  "no-decrease": "That's the first cost it got. A node visited later offers a cheaper one: look for a decrease.",
  "forgot-negative": "C → D weighs −5: subtract 5, don't add it.",
  "first-pred": "That was its first predecessor. A later node offered a cheaper way and replaced it.",
  "fewest-not-cheapest": "That route has the fewest edges, but it costs more. Follow the predecessors back from the target.",
  "longer-route": "That route costs 1 + 13 = 14. Look at B's predecessor in the finished table.",
  "edges-v": "One too many: a tree on n nodes has n − 1 edges.",
  "all-edges": "That's every edge in the graph. A spanning tree keeps only enough to connect the nodes without a cycle.",
  "first-edge-only": "That's the first edge's weight. Add up all |V| − 1 edges of the tree.",
  "prim-cost": "That's Prim's cost: the weight of one edge. Dijkstra's adds up the whole path from the start.",
  "dijkstra-dist": "That's the whole path's weight from A, Dijkstra's distance. Prim's cost is just the weight of the edge that joins the node.",
  "kept-not-looked": "That counts the edges kept. Count the skipped ones it looked at too, until the 6th is kept.",
  "union-not-done": "Do both unions: each one merges two sets into one.",
  "counted-singletons-out": "Count every set, including nodes still alone: each one is a set of its own.",
};

week.widgets = function (api) {
  window.Cse332GraphView.wire(api);
};

export {};
