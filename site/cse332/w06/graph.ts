/* CSE 332 weeks 6 and 7 · the graph pictures and steppers, on top of Cse332GraphSim (sim.ts). Week 7's page loads
   this file too. Each week's week.ts calls Cse332GraphView.wire(api) from its widgets function.
     <div class="gx" data-graph="lec-bfs" [data-hl="1>2 2>5"] [data-mark="1"]>
         the graph alone; data-hl draws those edges picked, data-mark lights those nodes
     <div class="gx-step" data-algo="bfs" data-graph="lec-bfs" data-start="1" [data-cols="..."]>
         a stepper: the graph, the table, the queue / stack / PQ / sets, the code with its line lit, one step per press
     <div class="gx-pic" data-algo="bfs" data-graph="lec-bfs" data-start="1" data-at="3" [data-say] [data-only="graph table list"]>
         step 3 of that run, drawn still (for solutions); data-say adds its narration */
import type { StudyApi } from "../../core/app.ts";
import type { EdgeRole, GEdge, Graph, GStep, NodeRole, Run } from "./sim.ts";

const NS = "http://www.w3.org/2000/svg";
const S = 4, R = 15; // px per graph unit; node radius in px
type Pt = { x: number; y: number };

function svgEl(tag: string, attrs: Record<string, string | number> = {}, text?: string) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  if (text != null) e.textContent = text;
  return e;
}
const fmt = (n: number) => n.toFixed(1);

/** Draw g into svg, colored by one step's roles. */
function drawGraph(svg: SVGSVGElement, g: Graph, nodes: Record<string, NodeRole | "mark"> = {}, edges: Record<string, EdgeRole> = {}) {
  const pos = new Map(g.nodes.map((n) => [n.id, { x: n.x * S, y: n.y * S }]));
  const xs = g.nodes.map((n) => n.x * S), ys = g.nodes.map((n) => n.y * S);
  const loops = g.edges.some((e) => e.u === e.v);
  const pad = R + 6, top = pad + (loops ? 24 : 0);
  const minX = Math.min(...xs) - pad, minY = Math.min(...ys) - top, W = Math.max(...xs) + pad - minX, H = Math.max(...ys) + pad - minY;
  svg.replaceChildren();
  svg.setAttribute("viewBox", `${fmt(minX)} ${fmt(minY)} ${fmt(W)} ${fmt(H)}`);
  svg.style.maxWidth = `${Math.round(W * 1.1)}px`;
  const lines = svgEl("g"), labels = svgEl("g"), circles = svgEl("g");
  // draw plain edges first, so colored ones sit on top
  const order = g.edges.slice().sort((a, b) => Number(Boolean(edges[a.key])) - Number(Boolean(edges[b.key])));
  for (const e of order) drawEdge(lines, labels, e, pos.get(e.u)!, pos.get(e.v)!, edges[e.key]);
  for (const n of g.nodes) {
    const p = pos.get(n.id)!, role = nodes[n.id] || "";
    const node = svgEl("g", { class: `gx-node ${role}`.trim(), transform: `translate(${fmt(p.x)},${fmt(p.y)})` });
    node.append(svgEl("circle", { r: R }), svgEl("text", { y: 5, "text-anchor": "middle" }, n.id));
    circles.append(node);
  }
  svg.append(lines, labels, circles);
  const said = g.edges.map((e) => `${e.u}${e.directed ? " to " : " and "}${e.v}${e.w == null ? "" : ` weight ${e.w}`}`);
  svg.setAttribute("aria-label", `A ${g.directed ? "directed" : "undirected"} graph with nodes ${g.nodes.map((n) => n.id).join(", ")}. Edges: ${said.join("; ")}.`);
}

function drawEdge(lines: SVGElement, labels: SVGElement, e: GEdge, p: Pt, q: Pt, role?: EdgeRole) {
  const cls = `gx-edge ${role || ""}`.trim();
  if (e.u === e.v) { // a self-edge: a loop over the node
    lines.append(svgEl("path", { class: cls, d: `M ${fmt(p.x - 8)} ${fmt(p.y - R + 2)} C ${fmt(p.x - 22)} ${fmt(p.y - R - 26)}, ${fmt(p.x + 22)} ${fmt(p.y - R - 26)}, ${fmt(p.x + 8)} ${fmt(p.y - R + 2)}` }));
    if (e.directed) lines.append(arrow({ x: p.x + 8, y: p.y - R + 2 }, { x: 0.45, y: 0.9 }, cls));
    return;
  }
  const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len; // unit normal
  const c = { x: (p.x + q.x) / 2 + nx * e.bend * S, y: (p.y + q.y) / 2 + ny * e.bend * S };
  const unit = (a: Pt, b: Pt) => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l }; };
  const t0 = unit(p, c), t1 = unit(c, q);
  const head = e.directed ? 9 : 0;
  const a = { x: p.x + t0.x * R, y: p.y + t0.y * R };
  const b = { x: q.x - t1.x * (R + head), y: q.y - t1.y * (R + head) };
  const d = e.bend ? `M ${fmt(a.x)} ${fmt(a.y)} Q ${fmt(c.x)} ${fmt(c.y)} ${fmt(b.x)} ${fmt(b.y)}` : `M ${fmt(a.x)} ${fmt(a.y)} L ${fmt(b.x)} ${fmt(b.y)}`;
  lines.append(svgEl("path", { class: cls, d }));
  if (e.directed) lines.append(arrow({ x: q.x - t1.x * R, y: q.y - t1.y * R }, t1, cls));
  if (e.w != null) {
    const m = { x: 0.25 * p.x + 0.5 * c.x + 0.25 * q.x, y: 0.25 * p.y + 0.5 * c.y + 0.25 * q.y };
    const side = e.bend < 0 ? -1 : 1;
    labels.append(svgEl("text", { class: `gx-w ${role || ""}`.trim(), x: fmt(m.x + nx * 10 * side), y: fmt(m.y + ny * 10 * side + 4), "text-anchor": "middle" }, e.w < 0 ? `−${-e.w}` : String(e.w)));
  }
}
function arrow(tip: Pt, t: Pt, cls: string) {
  const L = 10, Wd = 5.5, bx = tip.x - t.x * L, by = tip.y - t.y * L;
  return svgEl("polygon", { class: `${cls} head`, points: `${fmt(tip.x)},${fmt(tip.y)} ${fmt(bx - t.y * Wd)},${fmt(by + t.x * Wd)} ${fmt(bx + t.y * Wd)},${fmt(by - t.x * Wd)}` });
}

function wire(api: StudyApi) {
  const { $$, el, REDRAW } = api;
  const Sim = window.Cse332GraphSim;
  const runOf = (box: HTMLElement): Run => Sim.run(box.dataset.algo as Run["algo"], box.dataset.graph!, box.dataset.start || "");
  const graphOf = (name: string) => { const g = Sim.GRAPHS[name]; if (!g) throw new Error(`no graph ${name}`); return g; };

  // the table, one column per node (the lecture's table turned on its side, so it fits under the picture)
  function drawTable(box: HTMLElement, run: Run, st: GStep) {
    if (!run.cols.length) { box.hidden = true; return; }
    const ids = Object.keys(st.rows);
    const changed = new Set(st.changed);
    const head = el("tr", {}, el("th", { text: "node" }), ...ids.map((id) => el("th", { text: id, class: st.nodes[id] === "cur" ? "cur" : null })));
    const body = run.cols.map(([key, label]) => el("tr", {}, el("th", { text: label }),
      ...ids.map((id) => el("td", { text: st.rows[id][key] === "yes" ? "✓" : st.rows[id][key], class: changed.has(`${id}.${key}`) ? "chg" : null }))));
    box.replaceChildren(el("table", { class: "gx-tab" }, el("thead", {}, head), el("tbody", {}, ...body)));
  }
  function drawList(box: HTMLElement, label: string, items: { t: string; gone?: boolean; hot?: boolean }[], empty: string) {
    box.replaceChildren(el("span", { class: "gx-lab", text: label }),
      ...(items.length ? items.map((it) => el("span", { class: `gx-chip${it.gone ? " gone" : ""}${it.hot ? " hot" : ""}`, text: it.t })) : [el("span", { class: "gx-none", text: empty })]));
  }
  const EMPTY: Record<string, string> = { Queue: "empty", "Call stack": "empty: every call has returned", "Priority queue": "empty", Sets: "", Dequeued: "none yet", Visited: "none yet", Done: "none yet", "Tree edges": "none yet" };
  const listLabel = (run: Run) => (run.algo === "bfs" ? "Queue (front first)" : run.algo === "kruskal" ? "Sets" : run.algo === "dfs" || run.algo === "cycle" ? "Call stack (bottom first)" : "Priority queue (smallest first)");

  type View = { node: HTMLElement; draw(st: GStep): void };
  function makeView(run: Run, only: string[]): View {
    const svg = svgEl("svg", { class: "gx-svg", role: "img" }) as SVGSVGElement;
    const tab = el("div", { class: "gx-table" }), list = el("p", { class: "gx-list" }), out = el("p", { class: "gx-list out" });
    const parts: HTMLElement[] = [];
    if (only.includes("graph")) parts.push(el("div", { class: "gx-svgbox" }, svg));
    if (only.includes("table")) parts.push(tab);
    if (only.includes("list")) parts.push(list);
    if (only.includes("out")) parts.push(out);
    return {
      node: el("div", { class: "gx-view" }, ...parts),
      draw(st) {
        drawGraph(svg, run.graph, st.nodes, st.edges);
        drawTable(tab, run, st);
        drawList(list, listLabel(run), st.list, EMPTY[run.listLabel] ?? "empty");
        drawList(out, run.outLabel, st.out.map((t) => ({ t })), EMPTY[run.outLabel] ?? "none yet");
      },
    };
  }

  // On phones the code panel is a short window; scroll the lit lines into view.
  function fitHighlight(pre: HTMLElement) {
    const hl = pre.querySelector<HTMLElement>(".hl");
    if (!hl || getComputedStyle(pre).maxHeight === "none") { pre.scrollTop = 0; return; }
    pre.scrollTop = Math.max(0, hl.offsetTop - pre.offsetTop - 2 * hl.offsetHeight);
  }

  $$(".gx-step[data-algo]").forEach((box) => {
    const run = runOf(box), steps = run.steps;
    const view = makeView(run, ["graph", "table", "list", "out"]);
    const code = el("pre", { class: "code gx-code" });
    const say = el("p", { class: "step-say", role: "status" });
    const back = el("button", { class: "btn", type: "button", text: "← Back" });
    const next = el("button", { class: "btn primary", type: "button", text: "Next step →" });
    const count = el("span", { class: "note" });
    box.append(el("div", { class: "gx-stepper" },
      el("div", { class: "gx-main" }, view.node, el("div", { class: "controls" }, back, next, count), say),
      el("div", { class: "gx-side" }, code)));
    let k = 0;
    function paint() {
      const st = steps[k], hl = new Set(st.line);
      code.replaceChildren(...run.code.map((ln, i) => el("div", { class: `ln${hl.has(i) ? " hl" : ""}` }, el("span", { class: "no", text: String(i + 1) }), el("span", { class: "src", text: ln }))));
      fitHighlight(code);
      view.draw(st);
      say.textContent = st.say;
      back.disabled = k === 0;
      next.disabled = k === steps.length - 1;
      count.textContent = k === 0 ? "Press Next step." : k === steps.length - 1 ? "Done." : `Step ${k} of ${steps.length - 1}.`;
    }
    back.addEventListener("click", () => { if (k > 0) { k--; paint(); } });
    next.addEventListener("click", () => { if (k < steps.length - 1) { k++; paint(); } });
    REDRAW.add((pid) => { if (box.closest(".page")?.id === pid) fitHighlight(code); });
    paint();
  });

  $$(".gx-pic[data-algo]").forEach((box) => {
    const run = runOf(box), at = box.dataset.at ? Number(box.dataset.at) : run.steps.length - 1, st = run.steps[at];
    if (!st) throw new Error(`${box.dataset.algo} on ${box.dataset.graph} has no step ${at}`);
    const view = makeView(run, (box.dataset.only || "graph table list").split(/\s+/));
    box.replaceChildren(view.node);
    view.draw(st);
    if (box.hasAttribute("data-say")) box.append(el("p", { class: "gx-say", text: st.say }));
  });

  $$(".gx[data-graph]").forEach((box) => {
    const g = graphOf(box.dataset.graph!);
    const svg = svgEl("svg", { class: "gx-svg", role: "img" }) as SVGSVGElement;
    const nodes: Record<string, "mark"> = {}, edges: Record<string, EdgeRole> = {};
    for (const id of (box.dataset.mark || "").split(/\s+/).filter(Boolean)) nodes[id] = "mark";
    for (const key of (box.dataset.hl || "").split(/\s+/).filter(Boolean)) {
      if (!g.edges.some((e) => e.key === key)) throw new Error(`${g.name} has no edge ${key}`);
      edges[key] = "pick";
    }
    box.replaceChildren(svg);
    drawGraph(svg, g, nodes, edges);
  });
}

export const Cse332GraphView = { wire, drawGraph };
type Cse332GraphViewApi = typeof Cse332GraphView;
declare global { var Cse332GraphView: Cse332GraphViewApi }
globalThis.Cse332GraphView = Cse332GraphView;
