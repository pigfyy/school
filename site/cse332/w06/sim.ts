/* CSE 332 weeks 6 and 7 · pure models of the graph lectures' pseudocode. No DOM. Week 7's page loads this file too
   (<script src="../w06/sim.ts">), so both weeks draw and step the same way. checks/cse332/w06/verify.ts and
   checks/cse332/w07/verify.ts replay every run against their own implementations and recheck every narrated sum.
   - GRAPHS: every graph the two weeks draw, by name, with a position for each node
   - runs: bfs, dfs, cycle (Lecture 16's hasCycle), dijkstra, prim and kruskal, one step per meaningful unit
   Neighbors are tried in increasing order (numbers by value, letters alphabetically). A priority-queue tie goes to
   the smaller name, and Kruskal's breaks weight ties the same way.
   Narration uses fixed forms that verify.ts rechecks: "12 + 3 = 15", "14 − 13 = 1", "13 < 15", "11 ≥ 11". */

export type GNode = { id: string; x: number; y: number };
/** One edge. key is "u>v" for a directed edge and "u-v" (smaller name first) for an undirected one. bend curves it. */
export type GEdge = { u: string; v: string; w: number | null; key: string; bend: number; directed: boolean };
export type Graph = { name: string; directed: boolean; nodes: GNode[]; edges: GEdge[] };
export type NodeRole = "cur" | "seen" | "done";
export type EdgeRole = "tree" | "look" | "back" | "cross" | "fwd" | "pick" | "reject";
export type ListItem = { t: string; gone?: boolean; hot?: boolean };
/** One state of a run: the lit code lines, the narration, the picture's colors, the table, and the queue/stack/PQ. */
export type GStep = {
  line: number[];
  say: string;
  nodes: Record<string, NodeRole>;
  edges: Record<string, EdgeRole>;
  rows: Record<string, Record<string, string>>;
  changed: string[];
  list: ListItem[];
  out: string[];
};
export type Algo = "bfs" | "dfs" | "cycle" | "dijkstra" | "prim" | "kruskal";
export type Run = {
  algo: Algo;
  graph: Graph;
  start: string;
  code: string[];
  cols: [key: string, head: string][];
  listLabel: string;
  outLabel: string;
  steps: GStep[];
};

/* ---------------------------------------------------------------- graphs */
const isNum = (s: string) => /^-?\d+$/.test(s);
/** Node names in order: numbers by value, everything else alphabetically. */
export const cmp = (a: string, b: string) => (isNum(a) && isNum(b) ? Number(a) - Number(b) : a < b ? -1 : a > b ? 1 : 0);
const pairKey = (a: string, b: string) => (cmp(a, b) <= 0 ? `${a}-${b}` : `${b}-${a}`);

/** graph("name", directed, "A@10,20 B@40,20", "A>B:3 B>A~6") — nodes with positions, then edges:
    a>b directed, a-b undirected, :w a weight, ~k a bend (a duplicate or a pair drawn apart). */
function graph(name: string, directed: boolean, nodes: string, edges: string): Graph {
  const ns = nodes.trim().split(/\s+/).map((t) => {
    const m = /^([^@]+)@(-?[\d.]+),(-?[\d.]+)$/.exec(t);
    if (!m) throw new Error(`bad node ${t} in ${name}`);
    return { id: m[1], x: Number(m[2]), y: Number(m[3]) };
  });
  const es = edges.trim() ? edges.trim().split(/\s+/).map((t) => {
    const m = /^([^>\-:~]+)([>-])([^:~]+)(?::(-?\d+))?(?:~(-?[\d.]+))?$/.exec(t);
    if (!m) throw new Error(`bad edge ${t} in ${name}`);
    const [, u, op, v, w, bend] = m;
    if (directed !== (op === ">")) throw new Error(`edge ${t} in ${name}: use ${directed ? ">" : "-"}`);
    for (const x of [u, v]) if (!ns.some((n) => n.id === x)) throw new Error(`edge ${t} in ${name}: no node ${x}`);
    return { u, v, w: w == null ? null : Number(w), key: directed ? `${u}>${v}` : pairKey(u, v), bend: bend ? Number(bend) : 0, directed };
  }) : [];
  return { name, directed, nodes: ns, edges: es };
}

/** The edges out of u (both ways for an undirected edge), in neighbor order. */
export function neighbors(g: Graph, u: string) {
  const out: { v: string; w: number; key: string }[] = [];
  for (const e of g.edges) {
    if (e.u === u) out.push({ v: e.v, w: e.w ?? 1, key: e.key });
    else if (!e.directed && e.v === u) out.push({ v: e.u, w: e.w ?? 1, key: e.key });
  }
  return out.sort((a, b) => cmp(a.v, b.v) || a.w - b.w);
}
const ids = (g: Graph) => g.nodes.map((n) => n.id).sort(cmp);

const GRAPH_LIST: Graph[] = [
  /* Lecture 16 (and 15): the BFS example. 9 has edges out but none in. */
  graph("lec-bfs", true, "1@4,27 2@29,7 5@58,9 8@79,20 4@42,30 9@100,32 3@19,48 6@44,56 7@74,52",
    "1>2 1>3 2>5 3>2 3>4 3>6~3 6>3~3 4>6 5>4 5>8 8>7~3 7>8~3 7>5 7>6 9>8 9>7"),
  /* Lecture 16: the DFS and cycle-detection example (7 points back at 2). */
  graph("lec-dfs", true, "1@4,25 2@28,8 5@54,9 8@72,23 4@38,31 9@92,34 3@17,45 6@41,56 7@70,52",
    "1>2 1>3 2>5 5>8 8>7 7>2 3>2 3>4 4>6 3>6~3 6>3~3 6>7 9>8 9>7"),
  /* Lecture 16: Dijkstra's example, undirected and weighted, start 0. */
  graph("lec-dij", false, "0@4,25 1@31,7 4@60,8 7@80,18 8@99,32 3@41,29 2@19,45 5@44,56 6@75,52",
    "0-1:10 0-2:12 1-2:9 1-4:8 2-3:3 2-5:1 3-4:7 3-5:1 4-7:6 4-6:5 7-8:2 6-7:9 5-6:7 6-8:11"),
  /* Lecture 16's twist on it: the 3–4 edge weighs −13. */
  graph("lec-dij-neg", false, "0@4,25 1@31,7 4@60,8 7@80,18 8@99,32 3@41,29 2@19,45 5@44,56 6@75,52",
    "0-1:10 0-2:12 1-2:9 1-4:8 2-3:3 2-5:1 3-4:-13 3-5:1 4-7:6 4-6:5 7-8:2 6-7:9 5-6:7 6-8:11"),
  /* The near miss for negative weights: one edge's sign decides whether Dijkstra's is right. */
  graph("neg-ok", true, "A@6,24 B@50,6 C@50,44", "A>B:2 A>C:5 C>B:4"),
  graph("neg-bad", true, "A@6,24 B@50,6 C@50,44", "A>B:2 A>C:5 C>B:-4"),
  /* BFS ignores weights: fewest edges vs least weight. */
  graph("hero", false, "S@4,10 B@44,40 T@84,10", "S-T:20 S-B:2 B-T:3"),

  /* Section 6: problems 0 and 1 (BFS and DFS from S), and problem 2 (detecting cycles). */
  graph("s6", true, "S@6,8 T@46,8 Y@6,50 Z@46,50 X@86,50", "S>T S>Y T>Y T>Z T>X~-7 X>T~-7 Y>Z Z>X Y>X~-14"),
  graph("s6-cyc", true, "S@6,8 X@44,27 Z@82,8 U@6,48 Y@82,48", "S>X S>U X>U X>Y~4 Y>X~4 Y>Z Z>S Z>X"),

  /* Lecture 14: one tiny graph per word. */
  graph("w-undirected", false, "1@6,8 2@40,8 3@6,40 4@40,40", "1-2 1-3 2-3 3-4"),
  graph("w-directed", true, "1@6,8 2@40,8 3@6,40 4@40,40", "1>2 3>1 2>3 3>4"),
  graph("w-weighted", false, "1@6,8 2@40,8 3@6,40 4@40,40", "1-2:10 1-3:2 2-3:6 3-4:9"),
  graph("w-nonsimple", true, "1@6,24 2@40,8 3@40,40", "1>2~6 1>2~-6 2>3 1>1"),
  graph("w-degree", true, "1@6,8 2@40,8 3@6,40 4@40,40", "1>2 1>3 3>2 4>2"),
  graph("w-path", false, "1@6,8 2@40,8 3@6,40 4@40,40 5@74,24", "1-2 2-4 1-3 3-4 4-5"),
  graph("w-strong", true, "1@6,8 2@40,8 3@40,40 4@6,40", "1>2 2>3 3>4 4>1"),
  graph("w-weak", true, "1@6,8 2@40,8 3@40,40 4@6,40", "1>2 2>3 4>3 4>1"),
  graph("w-tree", false, "1@24,6 2@6,30 3@42,30 4@30,52 5@54,52", "1-2 1-3 3-4 3-5"),
  graph("w-complete", false, "1@6,8 2@40,8 3@6,40 4@40,40", "1-2 1-3 1-4 2-3 2-4 3-4"),
  graph("w-complete-d", true, "1@6,8 2@40,8 3@6,40 4@40,40", "1>2~3 2>1~3 1>3~3 3>1~3 1>4~3 4>1~3 2>3~3 3>2~3 2>4~3 4>2~3 3>4~3 4>3~3"),

  /* Practice graphs (made up). */
  graph("p14-read", true, "A@6,10 B@38,4 C@26,40 D@62,32 E@94,14", "A>B B>C C>A C>D D>E~4 E>D~4"),
  graph("p14-forest", false, "1@6,8 2@38,8 3@22,40 4@64,8 5@64,40", "1-2 2-3 3-1 4-5"),
  graph("p15-rep", true, "A@6,8 B@50,8 C@6,44 D@50,44", "A>B A>C B>C B>D D>A"),
  graph("p16-trav", true, "A@4,30 B@30,8 C@30,52 D@58,8 E@58,52 F@84,30 G@108,52", "A>B A>C B>D C>D C>E D>F E>F F>G G>E"),
  graph("p16-tri-acyclic", true, "A@6,24 B@40,6 C@40,44", "A>B B>C A>C"),
  graph("p16-tri-cycle", true, "A@6,24 B@40,6 C@40,44", "A>B B>C C>A"),
  graph("p16-diamond", true, "A@4,26 B@34,26 C@64,6 D@64,46", "A>B B>C B>D C>D"),
  graph("p16-diamond-cycle", true, "A@4,26 B@34,26 C@64,6 D@64,46", "A>B B>C D>B C>D"),
  graph("p16-neg", true, "A@4,24 B@40,4 C@40,44 D@76,24", "A>B:1 A>C:5 B>C:-2 C>D:1"),
  graph("p-s7", true, "S@4,26 B@36,46 A@36,6 C@68,6 D@100,26", "S>A:4 S>B:1 B>A:2 A>C:1 B>C:5 C>D:3 B>D:8"),
  graph("p16-dij", false, "A@4,26 B@36,6 C@36,48 D@70,6 E@70,48 F@100,26", "A-B:4 A-C:1 B-C:2 B-D:5 C-D:8 C-E:10 D-E:3 D-F:6 E-F:2"),

  /* Section 7: the velociraptors (problem 0) and the negative edge (problem 1). */
  graph("s7-raptor", true, "F@24,6 E@72,6 A@4,42 D@92,42 B@24,78 C@72,78", "A>F:1 A>E:13 A>D:50 A>C:16 A>B:8 F>E:3 F>B:13 E>D:5 C>E:3 D>C:2 D>B:6 C>B:7"),
  graph("s7-neg", true, "B@26,6 C@76,6 A@4,44 D@98,44 F@26,82 E@76,82", "A>B:5 A>C:80 A>D:90 A>E:60 A>F:4 B>C:3 B>F:70 C>D:-5 D>F:6 D>E:10 E>F:7"),
  /* Section 7's MST microteach. */
  graph("s7-mst", false, "A@4,23 B@31,6 E@62,6 D@41,27 C@19,44 F@47,56 G@78,51 H@83,17 I@104,33",
    "A-B:11 A-C:8 B-C:2 B-E:1 C-D:5 C-F:8 D-E:10 D-F:2 E-G:9 E-H:7 F-G:7 G-H:2 H-I:6 G-I:12"),

  /* Lecture 17: Prim's and Kruskal's example. */
  graph("lec-mst", false, "A@8,6 B@52,3 E@80,22 D@47,32 C@4,37 G@76,48 F@29,60",
    "A-B:2 A-C:2 A-D:1 B-D:5 B-E:1 C-D:1 C-F:2 D-E:1 D-F:6 D-G:5 E-G:3 F-G:10"),
  /* Prim's vs Dijkstra's on a triangle. */
  graph("tri-pd", false, "A@6,24 B@44,4 C@44,44", "A-B:2 B-C:2 A-C:3"),
  /* Lecture 17 practice. */
  graph("p17", false, "A@4,26 B@34,6 C@34,46 D@66,6 E@66,46 F@96,26", "A-B:3 A-C:1 B-C:4 B-D:2 C-D:6 C-E:5 D-E:7 D-F:8 E-F:9"),

  /* Practice finals (site/cse332/final/): the exams' own graphs. */
  /* Mock final 1 */
  graph("fmock1-dir", true, "A@6,34 F@34,6 D@34,62 B@60,34 C@76,6 G@76,62 E@102,34",
    "A>F:3 A>B:10 A>D:6 F>C:9 F>B:5 D>B:1 D>G:6 B>C:2 B>G:2 B>E:9 C>E:4 G>E:2"),
  graph("fmock1-und", false, "A@10,12 B@48,4 C@88,12 D@30,40 E@68,40 F@14,68 G@84,68",
    "A-B:4 A-D:1 A-F:3 B-C:3 B-D:2 B-E:3 C-E:1 C-G:5 D-E:4 D-F:1 D-G:6 E-G:2 F-G:3"),
  /* Mock final 2 */
  graph("fmock2-dir", true, "C@20,8 A@4,38 B@52,8 G@32,40 D@46,66 E@70,38 F@104,42",
    "C>A:3 C>B:2 A>B:6 A>G:2 A>D:11 G>B:3 G>D:7 G>E:6~8 B>D:3 B>F:12 D>E:1 D>F:6 E>B:2 E>F:2"),
  graph("fmock2-und", false, "B@14,6 D@14,68 A@30,37 E@52,37 F@74,37 C@102,6 G@102,68",
    "A-B:2 A-D:1 A-E:4 B-D:3 B-E:2 B-C:3 D-E:5 D-G:4 E-F:3 C-F:2 F-G:2 C-G:2"),
  /* 25au final */
  graph("f25au-dij", true, "A@6,8 B@48,4 C@94,14 D@34,36 E@68,36 F@6,62 G@52,70",
    "A>B:4 A>D:9 A>F:2 B>C:7 B>E:4 D>B:1 D>E:2 D>F:4 E>C:2 E>G:8 F>G:1 G>D:2"),
  graph("f25au-mst", false, "A@14,6 B@76,6 C@45,30 X@14,54 Y@76,54 Z@45,78",
    "A-B:3 A-C:6 A-X:5 B-C:7 B-Y:4 C-X:5 C-Y:2 X-Y:4 X-Z:1 Y-Z:5"),
  /* 25wi final */
  graph("f25wi-dir", true, "s@4,36 a@24,6 d@72,6 c@48,36 f@102,36 b@24,66 e@72,66",
    "s>a:4 s>c:10 s>b:8 a>d:12 a>f:3~-7 a>b:3~5 b>e:1 c>d:5 d>e:7 d>f:1 e>c:1 f>b:2~-7 f>e:9"),
  graph("f25wi-und", false, "A@14,6 B@64,4 E@96,22 C@8,42 D@56,34 G@90,52 F@36,68",
    "A-B:2 A-C:3 A-D:6 B-D:1 B-E:2 C-D:2 C-F:1 D-E:1 D-F:1 D-G:2 E-G:2 F-G:4"),
  graph("f24sp-und", false, "A@4,8 B@50,2 C@101,11 F@63,22 E@39,32 H@104,35 D@4,47 G@66,49", "A-B:9 B-C:8 A-E:3 B-F:5 E-F:6 F-H:7 A-D:2 D-E:1 E-G:4 G-H:7"),
  graph("f24sp-dir", true, "A@3,16 B@37,8 C@24,23 D@55,20 E@73,4 F@90,4 G@76,26 H@103,20", "A>B:3 C>A:1 C>B:4 B>D:10 D>E:5 D>F:5~6 E>F:11 E>G:4 G>F:5 G>H:3"),
  graph("f23sp-dag", true, "A@6,8 Y@48,8 Z@92,14 X@6,48 B@50,48 C@92,50", "A>Y:2 A>X:7 Y>Z:1 Y>X:2 Z>B:5 Z>C:4 X>B:6 C>B:3"),
  graph("f23wi-dag", true, "C@4,6 Z@52,6 A@96,14 B@4,46 Y@52,46 X@96,48", "Z>C:10 A>Z:2 Z>B:6 A>Y:5 A>X:9 B>C:1 Y>B:2 Y>X:3"),
  graph("f23wi-mst", false, "C@4,6 Z@52,6 A@96,14 B@4,46 Y@52,46 X@96,48", "C-Z:10 A-Z:2 B-Z:6 A-Y:5 A-X:9 B-C:1 B-Y:2 X-Y:3"),
  graph("f23sp-mst", false, "A@4,4 B@100,4 W@26,16 X@76,16 S@51,30 Y@26,44 Z@76,44 C@4,58 D@100,58",
    "A-B:1 A-W:2 A-C:1 B-X:2 B-D:1 W-X:2 S-W:1 S-X:1 W-Y:2 X-Z:2 S-Y:1 S-Z:1 Y-Z:2 C-Y:2 D-Z:2 C-D:1"),
];
export const GRAPHS: Record<string, Graph> = Object.fromEntries(GRAPH_LIST.map((g) => [g.name, g]));

/* ---------------------------------------------------------------- the code each stepper lights */
export const CODE: Record<Algo, string[]> = {
  bfs: [
    "bfs(graph, s) {",
    "  found = new Queue();",
    "  found.enqueue(s);  mark s \"visited\";  layer[s] = 0;",
    "  while (!found.isEmpty()) {",
    "    current = found.dequeue();",
    "    for (v : neighbors(current)) {",
    "      if (!v marked \"visited\") {",
    "        mark v \"visited\";",
    "        layer[v] = layer[current] + 1;  previous[v] = current;",
    "        found.enqueue(v);",
    "      }",
    "    }",
    "  }",
    "}",
  ],
  dfs: [
    "dfs(graph, curr) {",
    "  mark curr \"visited\";",
    "  for (v : neighbors(curr)) {",
    "    if (!v marked \"visited\") {",
    "      dfs(graph, v);",
    "    }",
    "  }",
    "  mark curr \"done\";",
    "}",
  ],
  cycle: [
    "hasCycle(graph, curr) {",
    "  mark curr \"visited\";",
    "  cycleFound = false;",
    "  for (v : neighbors(curr)) {",
    "    if (v marked \"visited\" && !v marked \"done\") {",
    "      cycleFound = true;",
    "    }",
    "    if (!v marked \"visited\" && !cycleFound) {",
    "      cycleFound = hasCycle(graph, v);",
    "    }",
    "  }",
    "  mark curr \"done\";",
    "  return cycleFound;",
    "}",
  ],
  dijkstra: [
    "dijkstra(graph, start) {",
    "  distances = [∞, ∞, …];  seen = [false, …];  done = [false, …];",
    "  PQ = new MinHeap();",
    "  PQ.insert(0, start);  distances[start] = 0;  seen[start] = true;",
    "  while (!PQ.isEmpty()) {",
    "    current = PQ.extract();",
    "    done[current] = true;",
    "    for (neighbor : current.neighbors) {",
    "      new_dist = distances[current] + weight(current, neighbor);",
    "      if (!seen[neighbor]) {",
    "        seen[neighbor] = true;  distances[neighbor] = new_dist;",
    "        previous[neighbor] = current;  PQ.insert(new_dist, neighbor);",
    "      } else if (!done[neighbor] && new_dist < distances[neighbor]) {",
    "        distances[neighbor] = new_dist;  previous[neighbor] = current;",
    "        PQ.decreaseKey(new_dist, neighbor);",
    "      }",
    "    }",
    "  }",
    "}",
  ],
  prim: [
    "prim(graph, start) {",
    "  cost[start] = 0;  PQ.add(start, 0);  mark start \"seen\";",
    "  while (!PQ.isEmpty()) {",
    "    curr = PQ.extract();",
    "    mark curr \"done\";",
    "    add the edge (previous[curr], curr) to the tree;",
    "    for (v : neighbors(curr)) {",
    "      d = weight(curr, v);",
    "      if (v is not \"seen\") {",
    "        mark v \"seen\";  cost[v] = d;  previous[v] = curr;  PQ.add(v, d);",
    "      } else if (v is not \"done\" && d < cost[v]) {",
    "        cost[v] = d;  previous[v] = curr;  PQ.decreaseKey(v, d);",
    "      }",
    "    }",
    "  }",
    "}",
  ],
  kruskal: [
    "kruskal(graph) {",
    "  edgesAccepted = 0;",
    "  s = new DisjointSets(graph.nodes);  // each node in its own set",
    "  while (edgesAccepted < |V| - 1) {",
    "    (u, v) = smallest-weight edge not looked at yet;",
    "    uset = s.find(u);",
    "    vset = s.find(v);",
    "    if (uset != vset) {",
    "      edgesAccepted++;  // add (u, v) to the tree",
    "      s.union(uset, vset);",
    "    }",
    "  }",
    "}",
  ],
};

/* ---------------------------------------------------------------- shared helpers */
export const listAnd = (xs: string[]) => (xs.length < 3 ? xs.join(" and ") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);
const isAre = (xs: string[]) => (xs.length > 1 ? "are" : "is");
/** "12 + 3 = 15", or "14 − 13 = 1" for a negative weight. */
export const num = (n: number) => (n < 0 ? `−${-n}` : String(n));
export const sum = (a: number, w: number) => `${num(a)} ${w < 0 ? "−" : "+"} ${Math.abs(w)} = ${num(a + w)}`;
const edgeName = (g: Graph, key: string) => (g.directed ? key.replace(">", " → ") : key.replace("-", "–"));
const blankRows = (g: Graph, cols: string[]) => Object.fromEntries(ids(g).map((id) => [id, Object.fromEntries(cols.map((c) => [c, ""]))]));
/** Which cells differ from the previous step's table. */
function diff(prev: GStep | undefined, rows: GStep["rows"]) {
  if (!prev) return [];
  const out: string[] = [];
  for (const [id, r] of Object.entries(rows)) for (const [c, v] of Object.entries(r)) if (prev.rows[id]?.[c] !== v) out.push(`${id}.${c}`);
  return out;
}
function mustHave(g: Graph, s: string) { if (!g.nodes.some((n) => n.id === s)) throw new Error(`${g.name} has no node ${s}`); }

/* ---------------------------------------------------------------- BFS (Lecture 16's three passes in one) */
export function bfs(g: Graph, s: string): Run {
  mustHave(g, s);
  const steps: GStep[] = [];
  const visited = new Set([s]), done = new Set<string>(), layer: Record<string, number> = { [s]: 0 }, prev: Record<string, string> = {};
  const queue: string[] = [s];
  let head = 0;
  const tree: Record<string, EdgeRole> = {};
  const snap = (line: number[], say: string, cur: string | null, look: Record<string, EdgeRole>, fresh: string[]) => {
    const rows = blankRows(g, ["visited", "layer", "previous"]);
    for (const id of visited) rows[id] = { visited: "yes", layer: String(layer[id]), previous: id === s ? "–" : prev[id] };
    const nodes: Record<string, NodeRole> = {};
    for (const id of visited) nodes[id] = done.has(id) ? "done" : "seen";
    if (cur) nodes[cur] = "cur";
    steps.push({ line, say, nodes, edges: { ...tree, ...look }, rows, changed: diff(steps.at(-1), rows),
      list: queue.map((t, i) => ({ t, gone: i < head, hot: fresh.includes(t) })), out: queue.slice(0, head) });
  };
  snap([1, 2], `Enqueue ${s} and mark it visited, layer 0.`, null, {}, [s]);
  while (head < queue.length) {
    const c = queue[head++];
    done.add(c);
    const nbrs = neighbors(g, c), old: string[] = [], fresh: string[] = [], look: Record<string, EdgeRole> = {};
    for (const { v, key } of nbrs) {
      if (visited.has(v)) { old.push(v); look[key] = tree[key] ?? "look"; continue; }
      visited.add(v); layer[v] = layer[c] + 1; prev[v] = c; queue.push(v); fresh.push(v);
      tree[key] = "tree"; look[key] = "tree";
    }
    let say = `Dequeue ${c} (layer ${layer[c]}).`;
    if (!nbrs.length) say += ` ${c} has no ${g.directed ? "outgoing edges" : "neighbors"}.`;
    if (old.length) say += ` ${listAnd(old)} ${isAre(old)} already visited, so skip ${old.length > 1 ? "them" : "it"}.`;
    if (fresh.length) say += ` New: ${listAnd(fresh)}. Mark ${fresh.length > 1 ? "them" : "it"} visited, layer ${layer[c]} + 1 = ${layer[c] + 1}, previous ${c}, and enqueue.`;
    if (head === queue.length) {
      const never = ids(g).filter((id) => !visited.has(id));
      say += ` The queue is empty: done.${never.length ? ` ${listAnd(never)} ${never.length > 1 ? "were" : "was"} never visited: no path from ${s} reaches ${never.length > 1 ? "them" : "it"}.` : ""}`;
    }
    snap(fresh.length ? [4, 7, 8, 9] : [4, 6], say, c, look, fresh);
  }
  return { algo: "bfs", graph: g, start: s, code: CODE.bfs, cols: [["visited", "Visited?"], ["layer", "Layer"], ["previous", "Previous"]], listLabel: "Queue", outLabel: "Dequeued", steps };
}

/* ---------------------------------------------------------------- DFS (recursive) and hasCycle */
type DfsMode = "dfs" | "cycle";
function depthFirst(g: Graph, s: string, mode: DfsMode): Run {
  mustHave(g, s);
  if (!g.directed) throw new Error(`${g.name}: the depth-first runs here classify edges of directed graphs only`);
  const steps: GStep[] = [];
  const visited = new Set<string>(), done = new Set<string>(), stack: string[] = [], tin: Record<string, number> = {};
  const edges: Record<string, EdgeRole> = {};
  const visitOrder: string[] = [];
  const fn = mode === "cycle" ? "hasCycle" : "dfs";
  let time = 0, pending: string[] = [];
  const snap = (line: number[], say: string, cur: string | null) => {
    const rows = blankRows(g, ["visited", "done"]);
    for (const id of visited) rows[id] = { visited: "yes", done: done.has(id) ? "yes" : "" };
    const nodes: Record<string, NodeRole> = {};
    for (const id of visited) nodes[id] = done.has(id) ? "done" : "seen";
    if (cur) nodes[cur] = "cur";
    steps.push({ line, say: [...pending, say].join(" "), nodes, edges: { ...edges }, rows, changed: diff(steps.at(-1), rows),
      list: stack.map((t, i) => ({ t: `${fn}(${t})`, hot: i === stack.length - 1 })), out: visitOrder.slice() });
    pending = [];
  };
  const visit = (u: string): boolean => {
    visited.add(u); stack.push(u); visitOrder.push(u); tin[u] = time++;
    snap(mode === "cycle" ? [1, 2] : [1], `Call ${fn}(${u}): mark ${u} visited.`, u);
    let cycleFound = false;
    for (const { v, key } of neighbors(g, u)) {
      if (visited.has(v)) {
        const role: EdgeRole = !done.has(v) ? "back" : tin[v] > tin[u] ? "fwd" : "cross";
        edges[key] = role;
        if (role === "back" && mode === "cycle") {
          cycleFound = true;
          snap([4, 5], `At ${u}: ${u} → ${v} leads to ${v}, which is visited but not done: ${v} is still waiting on the call stack. A back edge, so cycleFound = true.`, u);
        } else if (role === "back") pending.push(`At ${u}: ${v} is visited but not done, skip.`);
        else pending.push(mode === "cycle" ? `At ${u}: ${v} is visited and done, so ${u} → ${v} closes no cycle.` : `At ${u}: ${v} is already done, skip.`);
        continue;
      }
      if (mode === "cycle" && cycleFound) { pending.push(`At ${u}: cycleFound is already true, so skip ${v}.`); continue; }
      edges[key] = "tree";
      const r = visit(v);
      if (mode === "cycle") cycleFound = r;
    }
    done.add(u); stack.pop();
    const back = stack.length ? `, return to ${stack.at(-1)}` : "";
    snap(mode === "cycle" ? [11, 12] : [7], mode === "cycle" ? `Mark ${u} done and return ${cycleFound}${back}.` : `Mark ${u} done${back}.`, stack.at(-1) ?? null);
    return cycleFound;
  };
  visit(s);
  const never = ids(g).filter((id) => !visited.has(id));
  if (never.length) steps.at(-1)!.say += ` ${listAnd(never)} ${never.length > 1 ? "were" : "was"} never visited: no path from ${s} reaches ${never.length > 1 ? "them" : "it"}.`;
  return { algo: mode, graph: g, start: s, code: CODE[mode], cols: [["visited", "Visited?"], ["done", "Done?"]], listLabel: "Call stack", outLabel: "Visited", steps };
}
export const dfs = (g: Graph, s: string) => depthFirst(g, s, "dfs");
export const cycle = (g: Graph, s: string) => depthFirst(g, s, "cycle");

/* ---------------------------------------------------------------- Dijkstra's and Prim's: one loop, two priorities */
function pqRun(g: Graph, s: string, algo: "dijkstra" | "prim"): Run {
  mustHave(g, s);
  const D = algo === "dijkstra";
  const steps: GStep[] = [];
  const dist: Record<string, number> = { [s]: 0 }, seen = new Set([s]), done = new Set<string>(), prev: Record<string, string> = {};
  const pq = new Map<string, number>([[s, 0]]);
  const doneOrder: string[] = [];
  const col = D ? "distance" : "cost";
  const snap = (line: number[], say: string, cur: string | null, hot: Set<string>, look: string | null) => {
    const rows = blankRows(g, ["seen", "done", col, "previous"]);
    for (const id of ids(g)) rows[id] = { seen: seen.has(id) ? "yes" : "", done: done.has(id) ? "yes" : "", [col]: id in dist ? num(dist[id]) : "∞", previous: id === s ? "–" : prev[id] ?? "" };
    const nodes: Record<string, NodeRole> = {};
    for (const id of seen) nodes[id] = done.has(id) ? "done" : "seen";
    if (cur) nodes[cur] = "cur";
    const edges: Record<string, EdgeRole> = {};
    for (const [v, u] of Object.entries(prev)) {
      const key = g.directed ? `${u}>${v}` : pairKey(u, v);
      edges[key] = done.has(v) ? (D ? "tree" : "pick") : "look";
    }
    void look;
    const list = [...pq.entries()].sort((a, b) => a[1] - b[1] || cmp(a[0], b[0])).map(([v, p]) => ({ t: `${v}: ${num(p)}`, hot: hot.has(v) }));
    steps.push({ line, say, nodes, edges, rows, changed: diff(steps.at(-1), rows), list,
      out: D ? doneOrder.slice() : doneOrder.slice(1).map((v) => `${prev[v]}–${v}`) });
  };
  snap(D ? [1, 2, 3] : [1], `${D ? "distances" : "cost"}[${s}] = 0. Insert ${s} with priority 0 and mark it seen.`, null, new Set([s]), null);
  while (pq.size) {
    const [c] = [...pq.entries()].sort((a, b) => a[1] - b[1] || cmp(a[0], b[0]))[0];
    pq.delete(c); done.add(c); doneOrder.push(c);
    const frags: string[] = [], hot = new Set<string>(), lines = new Set([D ? 5 : 3, D ? 6 : 4]);
    if (!D && c !== s) lines.add(5);
    for (const { v, w } of neighbors(g, c)) {
      const nd = D ? dist[c] + w : w, calc = D ? sum(dist[c], w) : `weight ${w}`;
      if (!seen.has(v)) {
        seen.add(v); dist[v] = nd; prev[v] = c; pq.set(v, nd); hot.add(v);
        frags.push(`${v}: ${calc}, not seen yet: ${col} ${num(nd)}, previous ${c}, insert.`);
        (D ? [10, 11] : [9]).forEach((l) => lines.add(l));
      } else if (done.has(v)) {
        frags.push(D && dist[c] + w < dist[v] ? `${v}: ${calc} < ${num(dist[v])}, but ${v} is done, so skip.` : `${v} is done, skip.`);
      } else if (nd < dist[v]) {
        frags.push(`${v}: ${calc} < ${num(dist[v])}: decrease to ${num(nd)}, previous ${c}.`);
        dist[v] = nd; prev[v] = c; pq.set(v, nd); hot.add(v);
        (D ? [13, 14] : [11]).forEach((l) => lines.add(l));
      } else frags.push(`${v}: ${calc} ≥ ${num(dist[v])}, no change.`);
    }
    const head = D ? `Extract ${c} (${num(dist[c])}) and mark it done.` : c === s ? `Extract ${c} (0) and mark it done. It is the start: no edge to add.` : `Extract ${c} (${dist[c]}) and mark it done. Add the edge ${prev[c]}–${c} (${dist[c]}) to the tree.`;
    const tail = pq.size ? "" : ` The PQ is empty: done.${D ? "" : ` The tree weighs ${doneOrder.slice(1).map((v) => dist[v]).join(" + ")} = ${doneOrder.slice(1).reduce((a, v) => a + dist[v], 0)}.`}`;
    snap([...lines].sort((a, b) => a - b), [head, ...(frags.length ? frags : [`${c} has no ${g.directed ? "outgoing edges" : "neighbors"}.`])].join(" ") + tail, c, hot, null);
  }
  return { algo, graph: g, start: s, code: CODE[algo], cols: [["seen", "Seen?"], ["done", "Done?"], [col, D ? "Distance" : "Cost"], ["previous", "Previous"]], listLabel: "Priority queue", outLabel: D ? "Done" : "Tree edges", steps };
}
export const dijkstra = (g: Graph, s: string) => pqRun(g, s, "dijkstra");
export const prim = (g: Graph, s: string) => pqRun(g, s, "prim");

/* ---------------------------------------------------------------- Kruskal's, with the disjoint sets shown */
export function sortedEdges(g: Graph) {
  return g.edges.slice().sort((a, b) => (a.w ?? 1) - (b.w ?? 1) || cmp(a.u < a.v ? a.u : a.v, b.u < b.v ? b.u : b.v) || cmp(a.key, b.key));
}
export function kruskal(g: Graph): Run {
  if (g.directed) throw new Error(`${g.name}: Kruskal's needs an undirected graph`);
  const steps: GStep[] = [];
  const sets: string[][] = ids(g).map((id) => [id]);
  const find = (x: string) => sets.findIndex((st) => st.includes(x));
  const edges: Record<string, EdgeRole> = {};
  const accepted: string[] = [];
  const order = sortedEdges(g);
  const name = (e: GEdge) => { const [a, b] = e.key.split("-"); return `(${a}, ${b})`; };
  const show = (st: string[]) => `{${st.join(", ")}}`;
  const snap = (line: number[], say: string, cur: GEdge | null, hot: number[]) => {
    const nodes: Record<string, NodeRole> = {};
    for (const st of sets) if (st.length > 1) for (const id of st) nodes[id] = "done";
    if (cur) { const [a, b] = cur.key.split("-"); nodes[a] = "cur"; nodes[b] = "cur"; }
    steps.push({ line, say, nodes, edges: { ...edges }, rows: {}, changed: [], list: sets.map((st, i) => ({ t: show(st), hot: hot.includes(i) })), out: accepted.slice() });
  };
  snap([1, 2], `Each node starts in a set of its own. The edges, smallest weight first: ${order.map((e) => `${name(e)} ${e.w}`).join(", ")}.`, null, []);
  const V = g.nodes.length;
  for (const e of order) {
    if (accepted.length >= V - 1) break;
    const [a, b] = e.key.split("-"), ia = find(a), ib = find(b);
    if (ia !== ib) {
      const merged = [...sets[ia], ...sets[ib]].sort(cmp);
      const say = `${name(e)}, weight ${e.w}: ${a} is in ${show(sets[ia])} and ${b} is in ${show(sets[ib])}. Different sets: add the edge and union them into ${show(merged)}.`;
      sets.splice(Math.max(ia, ib), 1); sets.splice(Math.min(ia, ib), 1, merged);
      edges[e.key] = "pick"; accepted.push(`${a}–${b}`);
      const done = accepted.length === V - 1;
      snap([4, 5, 6, 7, 8, 9], say + (done ? ` That is ${V - 1} edges, |V| − 1: done. The tree weighs ${accepted.map((k) => g.edges.find((x) => x.key === k.replace("–", "-"))!.w).join(" + ")} = ${accepted.reduce((s, k) => s + (g.edges.find((x) => x.key === k.replace("–", "-"))!.w ?? 1), 0)}.` : ""), e, [Math.min(ia, ib)]);
    } else {
      edges[e.key] = "reject";
      snap([4, 5, 6, 7], `${name(e)}, weight ${e.w}: ${a} and ${b} are both in ${show(sets[ia])}. Same set: skip it. It would close a cycle.`, e, [ia]);
    }
  }
  return { algo: "kruskal", graph: g, start: "", code: CODE.kruskal, cols: [], listLabel: "Sets", outLabel: "Tree edges", steps };
}

/** One run by name, as the pages ask for them: data-algo, data-graph, data-start. */
export function run(algo: Algo, name: string, start = ""): Run {
  const g = GRAPHS[name];
  if (!g) throw new Error(`no graph ${name}`);
  switch (algo) {
    case "bfs": return bfs(g, start);
    case "dfs": return dfs(g, start);
    case "cycle": return cycle(g, start);
    case "dijkstra": return dijkstra(g, start);
    case "prim": return prim(g, start);
    case "kruskal": return kruskal(g);
  }
}

export const Cse332GraphSim = { GRAPHS, CODE, cmp, neighbors, sortedEdges, listAnd, num, sum, edgeName, bfs, dfs, cycle, dijkstra, prim, kruskal, run };
type Cse332GraphSimApi = typeof Cse332GraphSim;
declare global { var Cse332GraphSim: Cse332GraphSimApi }
globalThis.Cse332GraphSim = Cse332GraphSim;
