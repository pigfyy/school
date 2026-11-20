/* CSE 332 w06: misconception feedback and this week's widgets.
   - the graph pictures and steppers come from graph.ts (Cse332GraphView), shared with week 7
   - .rep: Lecture 15's one graph stored two ways, with buttons that ask both representations the same question */
const week = (globalThis.WEEK ||= {});
week.messages = {
  "directed-count": "That counts each pair both ways, as a directed graph would. An undirected edge between a pair is one edge.",
  "undirected-count": "That counts each pair once. In a directed graph, (u, v) and (v, u) are different edges.",
  "self-count": "That also counts self-edges, n of them. A simple graph has none.",
  "min-not-max": "That's the fewest edges a connected graph can have. The question asks for the most.",
  "max-not-min": "That's the most edges. The question asks for the fewest that still connect everything.",
  "min-is-v": "One too many: a tree connects n nodes with n − 1 edges.",
  "not-connected": "With no edges nothing is connected. The graph has to be connected.",
  "degree-not-in": "That counts every edge touching the node. Indegree counts only the edges pointing in.",
  "degree-not-out": "That counts every edge touching the node. Outdegree counts only the edges leaving it.",
  "cells-not-ones": "That's every cell. Count only the cells holding 1: one per edge.",
  "undirected-double": "That counts each edge twice, as an undirected matrix would. A directed edge sets one cell.",
  "later-previous": "That node finds it too, but later. Previous is set once, by the first dequeued node that finds it.",
  "no-decrease": "That's the first distance it got. A later node finds a cheaper way: look for a decreaseKey.",
  "tie-replaces": "That path costs the same, not less. The update needs new_dist < distances[neighbor], strictly less, so previous stays.",
  "forgot-negative": "The negative edge subtracts: add its weight with the minus sign.",
  "tree-edges-v": "A tree on k nodes has k − 1 edges: every node but the start has one previous.",
  "all-edges": "That's every edge in the graph. The tree keeps only one edge into each node: the one from its previous.",
  "wrong-start": "That's 8's layer from node 1. Start the queue at 3.",
  "layer-off": "Count the edges on the shortest path from 3 to 8.",
  "path-backwards": "That's the path read backwards, as you collect it. Write it from the start node.",
  "bfs-path": "That path has the fewest edges, but costs 12 + 1 + 7 + 11 = 31. Follow previous back from 8.",
};

week.widgets = function (api) {
  const { $$, el } = api;
  const Sim = window.Cse332GraphSim, View = window.Cse332GraphView;
  View.wire(api);

  /* .rep[data-graph]: the graph, its adjacency list and its matrix, and three questions asked of both */
  $$(".rep[data-graph]").forEach((box) => {
    const g = Sim.GRAPHS[box.dataset.graph!];
    const ids = g.nodes.map((n) => n.id).sort(Sim.cmp), n = ids.length;
    const lists = Object.fromEntries(ids.map((u) => [u, Sim.neighbors(g, u).map((x) => x.v)]));
    const m = Object.values(lists).reduce((a, l) => a + l.length, 0);
    const has = (u: string, v: string) => lists[u].includes(v);
    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
    svg.setAttribute("class", "gx-svg"); svg.setAttribute("role", "img");
    View.drawGraph(svg, g);
    const listBox = el("ul", { class: "adj" }), matBox = el("table", { class: "matrix" });
    const say = el("p", { class: "step-say", role: "status", text: "Pick a question." });
    type Hit = { list: Set<string>; cells: Set<string> };
    function paint(hit: Hit) {
      listBox.replaceChildren(...ids.map((u) => el("li", {}, el("b", { text: u }), ...(lists[u].length
        ? lists[u].map((v, i) => el("span", { class: hit.list.has(`${u}.${i}`) ? "hit" : null, text: v }))
        : [el("em", { text: "(none)" })]))));
      matBox.replaceChildren(el("tr", {}, el("th", { text: "" }), ...ids.map((v) => el("th", { text: v }))),
        ...ids.map((u) => el("tr", {}, el("th", { text: u }), ...ids.map((v) => el("td", { class: `${has(u, v) ? "on" : ""}${hit.cells.has(`${u}.${v}`) ? " hit" : ""}`.trim() || null, text: has(u, v) ? "1" : "0" })))));
    }
    const asks: [label: string, run: () => [Hit, string]][] = [
      ["Is there an edge B → D?", () => {
        const at = lists.B.indexOf("D"), looks = at < 0 ? lists.B.length : at + 1;
        return [{ list: new Set(Array.from({ length: looks }, (_, i) => `B.${i}`)), cells: new Set(["B.D"]) },
          `List: walk B's list, ${lists.B.slice(0, looks).join(", then ")}: ${at < 0 ? "not there" : "found"} after ${looks} look${looks > 1 ? "s" : ""}, Θ(deg B). Matrix: read one cell, M[B][D] = ${has("B", "D") ? 1 : 0}: Θ(1).`];
      }],
      ["Who are B's neighbors?", () => [{ list: new Set(lists.B.map((_, i) => `B.${i}`)), cells: new Set(ids.map((v) => `B.${v}`)) },
        `List: read B's list, ${lists.B.join(" and ")}: ${lists.B.length} entries, Θ(deg B). Matrix: read all of row B, ${n} cells, to find the ${lists.B.length} that hold 1: Θ(n).`]],
      ["Who points at C?", () => {
        const from = ids.filter((u) => has(u, "C"));
        return [{ list: new Set(ids.flatMap((u) => lists[u].map((_, i) => `${u}.${i}`))), cells: new Set(ids.map((u) => `${u}.C`)) },
          `List: C's own list only holds edges out of C, so read every list: ${n} lists, ${m} entries, Θ(n + m). C is in ${from.join(" and ")}'s. Matrix: read column C, ${n} cells: Θ(n).`];
      }],
    ];
    const btns = el("div", { class: "controls" }, ...asks.map(([label, run]) => {
      const b = el("button", { class: "btn", type: "button", text: label });
      b.addEventListener("click", () => { const [hit, text] = run(); paint(hit); say.textContent = text; });
      return b;
    }));
    paint({ list: new Set(), cells: new Set() });
    box.replaceChildren(el("div", { class: "rep-row" },
      el("figure", {}, el("figcaption", { text: "The graph" }), el("div", { class: "gx" }, svg)),
      el("figure", {}, el("figcaption", { text: "Adjacency list" }), listBox),
      el("figure", {}, el("figcaption", { text: "Adjacency matrix: row u, column v is 1 for an edge u → v" }), matBox)), btns, say);
  });
};

export {};
