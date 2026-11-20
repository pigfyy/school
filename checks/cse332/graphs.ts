// Ground truth for the CSE 332 graph weeks (w06, w07), shared by their verify.ts files.
// 1. Independent implementations, written here and not shared with site/cse332/w06/sim.ts: BFS, recursive DFS with
//    edge classes, a three-color cycle finder, Dijkstra's as the lecture's code runs it (an array scan for the
//    smallest, done nodes never updated), Bellman-Ford for the true least costs, Prim's, Kruskal's, and a brute-force
//    minimum spanning tree over every set of |V| − 1 edges.
// 2. replay(): every run the pages step through is compared with those, state by state where it matters, and every
//    narrated sum and comparison is recomputed.
// 3. pageKeys(): every auto-graded key on a page has an expected value and grades correct; every misconception value
//    grades wrong and has a message; every multiple-choice item has one right option; every graph and step it names
//    exists.
import { Grader as G } from "../../site/core/grader.ts";
import { Cse332GraphSim as Sim } from "../../site/cse332/w06/sim.ts";
import type { AnswerSpec, AnswerType, MisconTable } from "../../site/core/grader.ts";
import type { Algo, Graph, Run } from "../../site/cse332/w06/sim.ts";

export let pass = 0, fail = 0;
export const ok = (cond: unknown, msg: string) => { if (cond) pass++; else { fail++; console.log("FAIL", msg); } };
export const sp = (a: (string | number)[]) => a.join(" ");
const byName = (a: string, b: string) => (/^\d+$/.test(a) && /^\d+$/.test(b) ? Number(a) - Number(b) : a.localeCompare(b));

/** u -> [v, w] in name order, built straight from the edge list. */
export function adj(g: Graph) {
  const out = new Map<string, [string, number][]>(g.nodes.map((n) => [n.id, []]));
  for (const e of g.edges) {
    out.get(e.u)!.push([e.v, e.w ?? 1]);
    if (!e.directed && e.u !== e.v) out.get(e.v)!.push([e.u, e.w ?? 1]);
  }
  for (const l of out.values()) l.sort((a, b) => byName(a[0], b[0]) || a[1] - b[1]);
  return out;
}
const names = (g: Graph) => g.nodes.map((n) => n.id).sort(byName);

export function bfsRef(g: Graph, s: string) {
  const A = adj(g), layer = new Map([[s, 0]]), prev = new Map<string, string>(), order: string[] = [], q = [s];
  while (q.length) {
    const u = q.shift()!; order.push(u);
    for (const [v] of A.get(u)!) if (!layer.has(v)) { layer.set(v, layer.get(u)! + 1); prev.set(v, u); q.push(v); }
  }
  return { order, layer, prev };
}

export function dfsRef(g: Graph, s: string) {
  const A = adj(g), color = new Map<string, number>(), visit: string[] = [], done: string[] = [], tin = new Map<string, number>();
  const kind = new Map<string, string>();
  let t = 0;
  const go = (u: string) => {
    color.set(u, 1); visit.push(u); tin.set(u, t++);
    for (const [v] of A.get(u)!) {
      const key = g.directed ? `${u}>${v}` : [u, v].sort(byName).join("-");
      const c = color.get(v) ?? 0;
      if (c === 0) { kind.set(key, "tree"); go(v); } else kind.set(key, c === 1 ? "back" : tin.get(v)! > tin.get(u)! ? "fwd" : "cross");
    }
    color.set(u, 2); done.push(u);
  };
  go(s);
  return { visit, done, kind, back: [...kind].filter(([, k]) => k === "back").map(([e]) => e) };
}

/** Does a directed graph have a cycle reachable from s? Three colors, independent of the lecture's code. */
export function cycleRef(g: Graph, s: string) {
  const A = adj(g), color = new Map<string, number>();
  const go = (u: string): boolean => { color.set(u, 1); for (const [v] of A.get(u)!) { const c = color.get(v) ?? 0; if (c === 1 || (c === 0 && go(v))) return true; } color.set(u, 2); return false; };
  return go(s);
}

/** Dijkstra's as the lecture's code behaves: smallest not-done node next (ties to the smaller name), done nodes frozen.
    w = "sum" for Dijkstra's, "edge" for Prim's. */
export function pqRef(g: Graph, s: string, w: "sum" | "edge") {
  const A = adj(g), dist = new Map([[s, 0]]), prev = new Map<string, string>(), done = new Set<string>(), order: string[] = [];
  const decreased = new Map<string, number>();
  for (;;) {
    const open = [...dist.keys()].filter((v) => !done.has(v)).sort((a, b) => dist.get(a)! - dist.get(b)! || byName(a, b));
    if (!open.length) break;
    const u = open[0]; done.add(u); order.push(u);
    for (const [v, x] of A.get(u)!) {
      if (done.has(v)) continue;
      const nd = w === "sum" ? dist.get(u)! + x : x;
      if (!dist.has(v)) { dist.set(v, nd); prev.set(v, u); }
      else if (nd < dist.get(v)!) { dist.set(v, nd); prev.set(v, u); decreased.set(v, (decreased.get(v) ?? 0) + 1); }
    }
  }
  return { order, dist, prev, decreased };
}

/** True least costs (Bellman-Ford). Infinity for unreachable; throws on a negative cycle reachable from s. */
export function bellmanFord(g: Graph, s: string) {
  const d = new Map(names(g).map((v) => [v, Infinity])); d.set(s, 0);
  const arcs: [string, string, number][] = g.edges.flatMap((e) => (e.directed ? [[e.u, e.v, e.w ?? 1]] : [[e.u, e.v, e.w ?? 1], [e.v, e.u, e.w ?? 1]]) as [string, string, number][]);
  for (let i = 0; i < g.nodes.length; i++) for (const [u, v, w] of arcs) if (d.get(u)! + w < d.get(v)!) { if (i === g.nodes.length - 1) throw new Error(`${g.name}: negative cycle`); d.set(v, d.get(u)! + w); }
  return d;
}

export function kruskalRef(g: Graph) {
  const parent = new Map(names(g).map((v) => [v, v]));
  const find = (x: string): string => (parent.get(x) === x ? x : find(parent.get(x)!));
  const edges = g.edges.map((e) => { const [a, b] = [e.u, e.v].sort(byName); return { a, b, w: e.w ?? 1 }; }).sort((x, y) => x.w - y.w || byName(x.a, y.a) || byName(x.b, y.b));
  const taken: string[] = [], skipped: string[] = [];
  for (const e of edges) {
    if (taken.length === g.nodes.length - 1) break;
    const ra = find(e.a), rb = find(e.b);
    if (ra === rb) skipped.push(`${e.a}-${e.b}`); else { parent.set(ra, rb); taken.push(`${e.a}-${e.b}`); }
  }
  const weight = taken.reduce((t, k) => t + (g.edges.find((e) => [e.u, e.v].sort(byName).join("-") === k)!.w ?? 1), 0);
  return { taken, skipped, weight };
}

/** The least weight of any spanning tree, by trying every set of |V| − 1 edges. Small graphs only. */
export function mstBrute(g: Graph) {
  const n = g.nodes.length, E = g.edges, ids = names(g);
  let best = Infinity, count = 0;
  const pick = (from: number, chosen: number[]) => {
    if (chosen.length === n - 1) {
      const p = new Map(ids.map((v) => [v, v]));
      const f = (x: string): string => (p.get(x) === x ? x : f(p.get(x)!));
      for (const i of chosen) { const a = f(E[i].u), b = f(E[i].v); if (a === b) return; p.set(a, b); }
      const w = chosen.reduce((t, i) => t + (E[i].w ?? 1), 0);
      if (w < best) { best = w; count = 1; } else if (w === best) count++;
      return;
    }
    for (let i = from; i < E.length; i++) pick(i + 1, [...chosen, i]);
  };
  pick(0, []);
  return { best, count };
}

/** Every "a + b = c", "a − b = c", "x < y" and "x ≥ y" in a narration holds. */
export function arithmetic(say: string, where: string) {
  const N = (t: string) => Number(t.replace("−", "-"));
  for (const m of say.matchAll(/(−?\d+(?: [+−] \d+)+) = (−?\d+)/g)) {
    const terms = m[1].split(" "), total = terms.slice(1).reduce((t, x, i, all) => (i % 2 ? t + (all[i - 1] === "+" ? 1 : -1) * Number(x) : t), N(terms[0]));
    ok(total === N(m[2]), `${where}: ${m[0]}`);
  }
  for (const m of say.matchAll(/= (−?\d+) (<|≥) (−?\d+)/g)) ok(m[2] === "<" ? N(m[1]) < N(m[3]) : N(m[1]) >= N(m[3]), `${where}: ${m[1]} ${m[2]} ${m[3]}`);
  for (const m of say.matchAll(/weight (−?\d+) (<|≥) (−?\d+)/g)) ok(m[2] === "<" ? N(m[1]) < N(m[3]) : N(m[1]) >= N(m[3]), `${where}: weight ${m[1]} ${m[2]} ${m[3]}`);
}

/** Replay one run against the independent versions. Returns the run for further checks. */
export function replay(algo: Algo, name: string, start = ""): Run {
  const r = Sim.run(algo, name, start), g = r.graph, last = r.steps.at(-1)!, where = `${algo} ${name} ${start}`;
  r.steps.forEach((st, i) => {
    arithmetic(st.say, `${where} step ${i}`);
    ok(st.line.every((l) => l >= 0 && l < r.code.length), `${where} step ${i}: lit lines exist`);
    for (const k of Object.keys(st.edges)) ok(g.edges.some((e) => e.key === k), `${where} step ${i}: edge ${k} exists`);
    if (i) for (const [id, row] of Object.entries(r.steps[i - 1].rows)) if (row.done === "yes") ok(st.rows[id].done === "yes", `${where} step ${i}: ${id} stays done`);
  });
  if (algo === "bfs") {
    const ref = bfsRef(g, start);
    ok(sp(last.out) === sp(ref.order), `${where}: dequeue order ${sp(last.out)} = ${sp(ref.order)}`);
    for (const id of names(g)) {
      ok(last.rows[id].layer === (ref.layer.has(id) ? String(ref.layer.get(id)) : ""), `${where}: layer of ${id}`);
      ok(last.rows[id].previous === (id === start ? "–" : ref.prev.get(id) ?? ""), `${where}: previous of ${id}`);
    }
    ok(r.steps.length === ref.order.length + 1, `${where}: one step per dequeue`);
  }
  if (algo === "dfs" || algo === "cycle") {
    const ref = dfsRef(g, start);
    if (algo === "dfs") {
      ok(sp(last.out) === sp(ref.visit), `${where}: visit order ${sp(last.out)} = ${sp(ref.visit)}`);
      const doneOrder = r.steps.filter((st) => /^(.* )?Mark \S+ done/.test(st.say)).map((st) => /Mark (\S+) done/.exec(st.say)![1]);
      ok(sp(doneOrder) === sp(ref.done), `${where}: done order ${sp(doneOrder)} = ${sp(ref.done)}`);
      for (const [k, kind] of ref.kind) ok(last.edges[k] === kind, `${where}: ${k} is a ${kind} edge (page: ${last.edges[k]})`);
      ok(r.steps.length === 2 * ref.visit.length, `${where}: one step per call and per return`);
    } else {
      const said = /return (true|false)\.(?: |$)/.exec(last.say)?.[1];
      ok(said === String(cycleRef(g, start)), `${where}: hasCycle returns ${said}, a cycle is ${cycleRef(g, start) ? "" : "not "}reachable`);
    }
  }
  if (algo === "dijkstra" || algo === "prim") {
    const ref = pqRef(g, start, algo === "dijkstra" ? "sum" : "edge");
    const order = r.steps.slice(1).map((st) => /^Extract (\S+) /.exec(st.say)![1]);
    ok(sp(order) === sp(ref.order), `${where}: done order ${sp(order)} = ${sp(ref.order)}`);
    const col = algo === "dijkstra" ? "distance" : "cost";
    for (const id of names(g)) {
      const want = ref.dist.has(id) ? String(ref.dist.get(id)).replace("-", "−") : "∞";
      ok(last.rows[id][col] === want, `${where}: ${col} of ${id} ${last.rows[id][col]} = ${want}`);
      ok(last.rows[id].previous === (id === start ? "–" : ref.prev.get(id) ?? ""), `${where}: previous of ${id}`);
    }
    if (algo === "prim") {
      const k = kruskalRef(g), b = mstBrute(g), total = [...ref.dist].reduce((t, [, d]) => t + d, 0);
      ok(total === b.best && k.weight === b.best, `${where}: Prim's ${total} = Kruskal's ${k.weight} = the brute-force minimum ${b.best}`);
      ok(last.say.includes(`= ${b.best}.`), `${where}: the last step names the tree's weight ${b.best}`);
    }
  }
  if (algo === "kruskal") {
    const k = kruskalRef(g), b = mstBrute(g);
    ok(sp(last.out.map((e) => e.replace("–", "-"))) === sp(k.taken), `${where}: accepted ${sp(last.out)} = ${sp(k.taken)}`);
    ok(k.weight === b.best && last.say.includes(`= ${b.best}.`), `${where}: weight ${k.weight} is the minimum ${b.best}`);
    const rejected = r.steps.filter((st) => /Same set/.test(st.say)).map((st) => /^\((\S+), (\S+)\)/.exec(st.say)!.slice(1, 3).join("-"));
    ok(sp(rejected) === sp(k.skipped), `${where}: rejected ${sp(rejected)} = ${sp(k.skipped)}`);
  }
  return r;
}

/* ---------------------------------------------------------------- the page's keys */
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}='([^']*)'|\\s${name}="([^"]*)"`).exec(tag); return m ? (m[1] ?? m[2]).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&") : null; };

/** keys: answer specs a page sets in its week.ts (WEEK.keys), for items whose markup has no data-grader. */
export function pageKeys(html: string, weekTs: string, EXPECT: Record<string, string>, weekKeys: Record<string, AnswerSpec> = {}) {
  const items: { id: string; tag: string; type: string | null; answer: string | null; miscon: string | null; body: string }[] = [];
  let curTask: string | null = null;
  for (const m of html.matchAll(/<(article class="task[ "]|div class="check|div class="answer-spec)[^>]*>/g)) {
    const tag = m[0];
    if (tag.startsWith("<article")) { curTask = attr(tag, "data-id"); continue; }
    const isPart = tag.includes("answer-spec");
    const idv = isPart ? `${curTask}.${attr(tag, "data-part")}` : attr(tag, "data-id")!;
    const end = isPart ? m.index + tag.length : html.indexOf('<p class="feedback"', m.index);
    items.push({ id: idv, tag, type: attr(tag, "data-grader"), answer: attr(tag, "data-answer"), miscon: attr(tag, "data-miscon"), body: html.slice(m.index, end) });
  }
  const messages = new Set([...weekTs.matchAll(/^ {2}"([a-z0-9-]+)":/gm)].map((m) => m[1]));
  let keys = 0, mcs = 0;
  const seen = new Set<string>(), tagsUsed = new Set<string>();
  for (const it of items) {
    ok(!seen.has(it.id), `duplicate id ${it.id}`); seen.add(it.id);
    const fromWeek = weekKeys[it.id];
    if (!it.type && fromWeek) { it.type = fromWeek.type ?? null; it.answer = fromWeek.answer ?? null; }
    if (it.type === "self") { ok(html.includes(`<div class="part-ans" data-part="${it.id.split(".").pop()}"`), `${it.id}: a written answer with an official answer to compare`); continue; }
    if (!it.type) {
      if (/class="opts"/.test(it.body)) { mcs++; ok((it.body.match(/data-correct/g) || []).length === 1, `${it.id}: exactly one correct option`); }
      else ok(false, `${it.id}: no type and no options`);
      continue;
    }
    keys++;
    const spec = { ...fromWeek, type: it.type as AnswerType, answer: it.answer!, miscon: it.miscon ? (JSON.parse(it.miscon) as MisconTable) : undefined, messages: {} };
    const want = EXPECT[it.id];
    ok(want !== undefined, `${it.id}: no expected value in verify.ts`);
    if (want === undefined) continue;
    ok(G.grade(spec, want).status === "correct", `${it.id}: expected ${want} is graded correct against key ${it.answer}`);
    if (it.type === "text" && want.includes(" ") && it.answer!.includes(",")) ok(G.grade(spec, want.split(" ").join(", ")).status === "correct", `${it.id}: the comma-separated form is accepted too`);
    if (it.type === "choice") ok(new RegExp(`(^|\\|)${want}:`).test(attr(it.tag, "data-options")!), `${it.id}: ${want} is one of the options`);
    for (const [wrong, tag] of Object.entries(spec.miscon || {})) { ok(G.grade(spec, wrong).status !== "correct", `${it.id}: misconception ${wrong} is graded wrong`); ok(messages.has(tag), `${it.id}: tag ${tag} has a message`); tagsUsed.add(tag); }
  }
  for (const k of Object.keys(EXPECT)) ok(seen.has(k), `EXPECT has ${k}, which is not on the page`);
  for (const t of messages) ok(tagsUsed.has(t), `message ${t} is used by some answer`);

  // every graph, run and step the page names exists
  for (const m of html.matchAll(/data-graph="([^"]+)"/g)) ok(Sim.GRAPHS[m[1]], `graph ${m[1]} exists`);
  for (const m of html.matchAll(/<div class="gx-(?:pic|step)" data-algo="([^"]+)" data-graph="([^"]+)"(?: data-start="([^"]*)")?([^>]*)>/g)) {
    const r = Sim.run(m[1] as Algo, m[2], m[3] || ""), at = /data-at="(\d+)"/.exec(m[4]);
    if (at) ok(Number(at[1]) < r.steps.length, `${m[1]} ${m[2]}: step ${at[1]} exists (of ${r.steps.length})`);
  }
  for (const m of html.matchAll(/<div class="gx" data-graph="([^"]+)"([^>]*)>/g)) {
    const g = Sim.GRAPHS[m[1]], hl = /data-hl="([^"]*)"/.exec(m[2]), mark = /data-mark="([^"]*)"/.exec(m[2]);
    if (hl) for (const k of hl[1].split(/\s+/)) ok(g.edges.some((e) => e.key === k), `${m[1]}: highlighted edge ${k} exists`);
    if (mark) for (const k of mark[1].split(/\s+/)) ok(g.nodes.some((n) => n.id === k), `${m[1]}: marked node ${k} exists`);
  }

  // page rules: every session has goals and one practice page, all in the rail; nothing points at slides
  const pages = [...html.matchAll(/<section class="page" id="([^"]+)"/g)].map((m) => m[1]);
  const sessions = [...new Set(pages.filter((p) => /^(l|s)\d+-/.test(p)).map((p) => p.split("-")[0]))];
  for (const s of sessions) ok(pages.includes(`${s}-goals`) && pages.includes(`${s}-practice`), `${s}: a goals page and a practice page`);
  ok(pages.filter((p) => /^(l|s)\d+-/.test(p)).every((p) => html.includes(`<li><a href="#${p}">`)), "every session page is in the rail");
  ok(!/cyu-list|Check your understanding|details class="notes"|[Ss]lides? \d|the slide/.test(html), "no quiz pages, teaching notes or slide references");
  ok(!/brute force/i.test(html), "no brute-force buttons");
  for (const p of pages.filter((x) => x.endsWith("-goals"))) {
    const sec = html.slice(html.indexOf(`id="${p}"`), html.indexOf("</section>", html.indexOf(`id="${p}"`)));
    ok(/<p class="lede">/.test(sec) && /<ul class="takeaways">/.test(sec) && /<ol class="goals">/.test(sec), `${p}: a question, takeaways and a list of pages`);
  }
  for (const p of pages.filter((x) => x.endsWith("-practice"))) {
    const sec = html.slice(html.indexOf(`id="${p}"`), html.indexOf("</section>", html.indexOf(`id="${p}"`)));
    ok(/data-compact/.test(sec), `${p}: ends with a trap set`);
  }
  return { keys, mcs };
}
