/* Board scenes (window.Board): pictures that move, for arrays, trees and timelines. Shares the look of core/anim.ts
   (anim.css: the numbered step title, one line under it, the takeaway, Back / Next / Replay and dots); the picture is
   one SVG instead of boxes and wires.
   A week's scenes file builds each scene as a function of the width, (narrow) => Board, so text stays readable on a
   phone; its week.ts calls Board.start(api, scenes), and each div.scene[data-scene=<id>] on a page plays scenes[id].
   The page links core/anim.css and core/board.css.
     Board   { w, h, steps }             the picture is w × h units (about a pixel each on a desktop)
     step    { title, say?, frames }     one press of Next; its frames play in order, from the last step's end
     frame   { s, fly?, ms?, hold? }     fly: chips travel first (all at once, ms each), from where a shape is drawn now
                                         to where s puts its target; then s is drawn, and stays hold ms
     state   { shapes, say?, punch? }    shapes keyed by id: a shape kept from the last state glides to its new place,
                                         a new one fades in, one left out fades away
   Shapes: cell (a box with a value and a small label), text, line (arrow?), code (lines, some lit). */

import type { StudyApi } from "./app.ts";

export type Tone = "ink" | "soft" | "faint" | "accent" | "s1" | "s2" | "s3" | "amber" | "right" | "wrong";
export type Cell = {
  t: "cell"; x: number; y: number; w: number; h: number; v?: string; sub?: string; tone?: Tone;
  /** fill: tinted with its tone; solid: filled with it (white text); ghost: a dashed empty slot */
  look?: "fill" | "solid" | "ghost"; dim?: boolean; size?: number; bold?: boolean;
};
export type Text = { t: "text"; x: number; y: number; v: string; tone?: Tone; size?: number; anchor?: "start" | "middle" | "end"; bold?: boolean; mono?: boolean };
export type Line = { t: "line"; x1: number; y1: number; x2: number; y2: number; tone?: Tone; dash?: boolean; arrow?: boolean; wide?: boolean };
export type Code = { t: "code"; x: number; y: number; w: number; lines: string[]; hl?: number[]; bad?: number[]; size?: number };
export type Shape = Cell | Text | Line | Code;
export type BState = { shapes: Record<string, Shape>; say?: string; punch?: [string, string?] };
export type Fly = { from: string; to: string; v: string; tone?: Tone };
export type BFrame = { s: BState; fly?: Fly[]; ms?: number; hold?: number };
export type BStep = { title: string; say?: string; frames: BFrame[] };
export type Board = { w: number; h: number; steps: BStep[] };
export type BoardScene = (narrow: boolean) => Board;

const NS = "http://www.w3.org/2000/svg";
const narrowNow = () => matchMedia("(max-width: 640px)").matches;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode): T => root.querySelector<T>(sel)!;
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const e = document.createElementNS(NS, tag);
  for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
  parent?.appendChild(e);
  return e;
}

type Live = { id: string; build: BoardScene; el: HTMLElement; root: SVGSVGElement; lines: SVGGElement; layer: SVGGElement; sky: SVGGElement; board: Board; narrow: boolean; at: number; run: number; drawn: Map<string, { g: SVGGElement; s: Shape }> };

/* ---------- drawing one shape ---------- */
const center = (s: Shape): [number, number] =>
  s.t === "cell" ? [s.x + s.w / 2, s.y + s.h / 2] : s.t === "line" ? [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2] : s.t === "code" ? [s.x + s.w / 2, s.y] : [s.x, s.y];

/* draw s into g, reusing g's elements, so a box's colour and width change by CSS transition instead of being redrawn */
const ONE_SHOT = ["enter", "draw", "pop", "leave"];
const setClass = (g: SVGGElement, cls: string) => g.setAttribute("class", [cls, ...ONE_SHOT.filter((c) => g.classList.contains(c))].join(" "));
const child = <K extends "rect" | "text" | "line" | "polygon">(g: SVGGElement, tag: K, sel: string, attrs: Record<string, string | number> = {}) =>
  (g.querySelector<SVGElementTagNameMap[K]>(sel) ?? svg(tag, attrs, g)) as SVGElementTagNameMap[K];
function fill(g: SVGGElement, s: Shape) {
  if (s.t === "cell") {
    setClass(g, `b-cell t-${s.tone || "ink"}${s.look ? ` ${s.look}` : ""}${s.dim ? " dim" : ""}`);
    const r = child(g, "rect", "rect", { width: s.w, height: s.h });
    r.setAttribute("rx", String(Math.min(6, s.h / 4)));
    r.style.width = `${s.w}px`; r.style.height = `${s.h}px`;
    const size = s.size ?? Math.min(16, s.h * 0.42), hasSub = !!s.sub;
    const v = child(g, "text", "text.v", { class: "v" }), sub = child(g, "text", "text.sub", { class: "sub" });
    Object.entries({ class: `v${s.bold === false ? "" : " bold"}`, x: s.w / 2, y: hasSub ? s.h * 0.4 : s.h / 2, "font-size": size }).forEach(([a, x]) => v.setAttribute(a, String(x)));
    v.textContent = s.v ?? "";
    Object.entries({ x: s.w / 2, y: s.h * 0.76, "font-size": Math.max(9, size * 0.66) }).forEach(([a, x]) => sub.setAttribute(a, String(x)));
    sub.textContent = s.sub ?? "";
  } else if (s.t === "text") {
    setClass(g, `b-text t-${s.tone || "ink"}${s.bold ? " bold" : ""}${s.mono ? " mono" : ""}`);
    const t = child(g, "text", "text");
    t.setAttribute("text-anchor", s.anchor || "middle"); t.setAttribute("font-size", String(s.size ?? 14));
    t.textContent = s.v;
  } else if (s.t === "line") {
    setClass(g, `b-line t-${s.tone || "faint"}${s.dash ? " dash" : ""}${s.wide ? " wide" : ""}`);
    const p = child(g, "line", "line", { pathLength: 1 });
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a = 8, b = 4.5, cut = s.arrow ? a * 0.6 : 0;
    Object.entries({ x1: s.x1, y1: s.y1, x2: s.x2 - ux * cut, y2: s.y2 - uy * cut }).forEach(([k, x]) => p.setAttribute(k, String(x)));
    g.querySelector("polygon")?.remove();
    if (s.arrow) svg("polygon", { points: `${s.x2},${s.y2} ${s.x2 - ux * a - uy * b},${s.y2 - uy * a + ux * b} ${s.x2 - ux * a + uy * b},${s.y2 - uy * a - ux * b}` }, g);
  } else {
    g.replaceChildren();
    const size = s.size ?? 13, lh = size * 1.55, hl = new Set(s.hl || []), bad = new Set(s.bad || []);
    setClass(g, "b-code");
    svg("rect", { class: "bg", width: s.w, height: lh * s.lines.length + size, rx: 6 }, g);
    s.lines.forEach((ln, i) => {
      const y = size / 2 + i * lh;
      if (hl.has(i) || bad.has(i)) svg("rect", { class: bad.has(i) ? "bad" : "hl", x: 0, y, width: s.w, height: lh }, g);
      const t = svg("text", { x: 10, y: y + lh / 2, "font-size": size }, g);
      t.textContent = ln;
      if (hl.has(i) || bad.has(i)) t.setAttribute("class", "lit");
    });
  }
}
const place = (g: SVGGElement, s: Shape) => {
  const [x, y] = s.t === "cell" || s.t === "code" || s.t === "text" ? [s.x, s.y] : [0, 0];
  g.style.transform = `translate(${x}px, ${y}px)`;
};
const sameLook = (a: Shape, b: Shape) => JSON.stringify({ ...a, x: 0, y: 0 }) === JSON.stringify({ ...b, x: 0, y: 0 });
const valueOf = (s: Shape) => (s.t === "cell" || s.t === "text" ? s.v : undefined);

function render(L: Live, S: BState, anim: boolean) {
  const keep = new Set(Object.keys(S.shapes));
  for (const [id, d] of L.drawn) if (!keep.has(id)) {
    L.drawn.delete(id);
    if (anim) { d.g.classList.add("leave"); setTimeout(() => d.g.remove(), 400); } else d.g.remove();
  }
  for (const [id, s] of Object.entries(S.shapes)) {
    const d = L.drawn.get(id);
    if (!d || d.s.t !== s.t) {
      d?.g.remove();
      const g = svg("g", {}, s.t === "line" ? L.lines : L.layer); // lines sit under every box
      g.style.transition = "none"; fill(g, s); place(g, s);
      if (anim) { g.classList.add("enter"); if (s.t === "line") g.classList.add("draw"); }
      L.drawn.set(id, { g, s });
      void g.getBoundingClientRect(); g.style.transition = "";
      continue;
    }
    if (!sameLook(d.s, s)) {
      const changed = valueOf(d.s) !== valueOf(s);
      fill(d.g, s);
      if (anim && changed && valueOf(s)) { d.g.classList.remove("pop"); void d.g.getBoundingClientRect(); d.g.classList.add("pop"); }
    }
    place(d.g, s);
    d.s = s;
  }
  const say = one(".say", L.el), line = S.say || "";
  if (say.textContent !== line) { say.textContent = line; say.classList.remove("pop"); if (anim && line) { void say.offsetWidth; say.classList.add("pop"); } }
  const pu = S.punch, P = one(".punch", L.el), key = JSON.stringify(pu || null);
  if (P.dataset.k !== key) {
    P.dataset.k = key;
    P.innerHTML = pu ? `<div class="${anim ? "pop" : ""}"><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
  }
  one("svg", L.el).setAttribute("aria-label", line);
}

/* ---------- flights: a chip per value, all at once, from one shape's centre to another's ----------
   A chip leaves from where its shape is drawn now and lands where the frame about to be drawn puts its target. */
async function flights(L: Live, my: number, next: BState, fly: Fly[], study: StudyApi, dur = 850) {
  const ms = study.reduceMotion() ? 10 : dur;
  const size = L.narrow ? 11 : 13;
  await Promise.all(fly.map(async (f) => {
    const a = L.drawn.get(f.from)?.s ?? next.shapes[f.from], b = next.shapes[f.to] ?? L.drawn.get(f.to)?.s;
    if (!a || !b) throw new Error(`scene ${L.id}: a flight from ${f.from} to ${f.to}, and one of them is in neither this frame nor the last`);
    const [x1, y1] = center(a), [x2, y2] = center(b);
    const g = svg("g", { class: `b-chip t-${f.tone || "accent"}` }, L.sky);
    const w = Math.max(26, f.v.length * size * 0.62 + 14), h = size + 10;
    svg("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2 }, g);
    svg("text", { "font-size": size }, g).textContent = f.v;
    const lift = Math.min(28, Math.abs(x2 - x1) * 0.15);
    const at = (x: number, y: number) => ({ transform: `translate(${x}px, ${y}px)` });
    await g.animate([{ ...at(x1, y1), opacity: 0 }, { ...at(x1, y1), opacity: 1, offset: 0.12 }, { ...at((x1 + x2) / 2, (y1 + y2) / 2 - lift), offset: 0.55 }, { ...at(x2, y2), opacity: 1, offset: 0.92 }, { ...at(x2, y2), opacity: 0 }],
      { duration: ms, easing: "ease-in-out", fill: "forwards" }).finished.catch(() => {});
    g.remove();
  }));
  return my === L.run;
}

/* ---------- playing ---------- */
let study: StudyApi;
async function play(L: Live, k: number) {
  const my = ++L.run;
  L.at = k; bar(L);
  L.sky.replaceChildren();
  const step = L.board.steps[k];
  one(".anim-head .n", L.el).textContent = String(k + 1).padStart(2, "0");
  one(".anim-head .t", L.el).textContent = step.title;
  const fast = study.reduceMotion();
  // the step starts from the previous step's end, so what moves is what this step changes
  if (k > 0) render(L, withSay(lastState(L.board.steps[k - 1]), step), false);
  else render(L, withSay(step.frames[0].s, step), false);
  for (const [i, f] of step.frames.entries()) {
    if (my !== L.run) return;
    if (i > 0 || k > 0) await sleep(fast ? 0 : i === 0 ? 350 : 120);
    if (my !== L.run) return;
    if (f.fly?.length && !(await flights(L, my, f.s, f.fly, study, f.ms))) return;
    render(L, withSay(f.s, step), true);
    await sleep(fast ? 0 : f.hold ?? 650);
  }
}
const withSay = (s: BState, step: BStep): BState => (s.say === undefined && step.say ? { ...s, say: step.say } : s);
const lastState = (st: BStep) => st.frames[st.frames.length - 1].s;
function bar(L: Live) {
  one<HTMLButtonElement>(".back", L.el).disabled = L.at === 0;
  one<HTMLButtonElement>(".next", L.el).disabled = L.at === L.board.steps.length - 1;
  const dots = one(".dots", L.el);
  dots.innerHTML = L.board.steps.map((_, k) => `<button class="dot${k < L.at ? " done" : ""}" type="button" aria-current="${k === L.at}" data-k="${k}" aria-label="step ${k + 1}"></button>`).join("");
  dots.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => play(L, Number(b.dataset.k))));
}
/* the say line and takeaway keep the height of their tallest step, so nothing below them jumps */
function reserve(L: Live) {
  const say = one(".say", L.el), P = one(".punch", L.el);
  say.style.minHeight = P.style.minHeight = "";
  let sy = 0, py = 0;
  for (const st of L.board.steps) for (const f of st.frames) {
    say.textContent = withSay(f.s, st).say || ""; sy = Math.max(sy, say.offsetHeight);
    const pu = f.s.punch;
    P.innerHTML = pu ? `<div><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
    py = Math.max(py, P.offsetHeight);
  }
  say.textContent = ""; P.innerHTML = ""; P.dataset.k = "";
  say.style.minHeight = `${sy}px`; P.style.minHeight = `${py}px`;
}
function build(L: Live) {
  L.narrow = narrowNow();
  L.board = L.build(L.narrow);
  L.root.setAttribute("viewBox", `0 0 ${L.board.w} ${L.board.h}`);
  L.lines.replaceChildren(); L.layer.replaceChildren(); L.sky.replaceChildren(); L.drawn.clear();
  L.at = Math.min(L.at, L.board.steps.length - 1);
}

function mount(el: HTMLElement, id: string, scene: BoardScene): Live {
  el.classList.add("anim");
  el.innerHTML = `<div class="anim-head"><span class="n"></span><span class="t"></span></div>
    <div class="say" aria-live="polite"></div>
    <div class="b-stage"><svg role="img" preserveAspectRatio="xMidYMin meet"><g class="layer lines"></g><g class="layer shapes"></g><g class="sky"></g></svg></div>
    <div class="punch"></div>
    <div class="anim-bar"><button class="btn quiet back" type="button">← Back</button><button class="btn primary next" type="button">Next →</button><button class="btn quiet replay" type="button">Replay</button><span class="dots"></span></div>`;
  const root = one<SVGSVGElement>("svg", el);
  const L: Live = { id, build: scene, el, root, lines: one<SVGGElement>(".lines", root), layer: one<SVGGElement>(".shapes", root), sky: one<SVGGElement>(".sky", root), board: { w: 1, h: 1, steps: [] }, narrow: false, at: 0, run: 0, drawn: new Map() };
  // a fade-in, line draw or pop plays once: its class goes when it ends
  root.addEventListener("animationend", (e) => {
    const cls = ({ "b-in": "enter", "b-draw": "draw", "b-pop": "pop" } as Record<string, string>)[e.animationName];
    if (cls) (e.target as Element).closest(".layer > g")?.classList.remove(cls);
  });
  one(".next", el).onclick = () => { if (L.at < L.board.steps.length - 1) play(L, L.at + 1); };
  one(".back", el).onclick = () => { if (L.at > 0) play(L, L.at - 1); };
  one(".replay", el).onclick = () => play(L, L.at);
  return L;
}

const fontsIn = Promise.all(["italic 600 1em Fraunces", "400 1em 'JetBrains Mono'", "600 1em 'JetBrains Mono'", "400 1em 'Public Sans'", "700 1em 'Public Sans'"]
  .map((f) => document.fonts.load(f))).then(() => document.fonts.ready).catch(() => {});

function start(api: StudyApi, SCENES: Record<string, BoardScene>) {
  study = api;
  const live = [...document.querySelectorAll<HTMLElement>(".scene[data-scene]")].map((el) => {
    const id = el.dataset.scene!;
    if (!SCENES[id]) throw new Error(`no board scene ${id}`);
    return { L: mount(el, id, SCENES[id]), page: el.closest(".page")!.id };
  });
  let open: Live | null = null;
  const open1 = (pid: string) => {
    const hit = live.find((x) => x.page === pid)?.L ?? null;
    if (hit === open) return;
    if (open) open.run++;
    open = hit;
    if (!hit) return;
    fontsIn.then(() => { if (open !== hit) return; hit.at = 0; build(hit); reserve(hit); play(hit, 0); });
  };
  api.REDRAW.add(open1);
  open1(api.currentId());
  let timer = 0, width = innerWidth;
  addEventListener("resize", () => {
    if (innerWidth === width) return; // a phone's address bar showing or hiding changes only the height
    width = innerWidth;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      const L = open;
      if (!L) return;
      if (narrowNow() !== L.narrow) { L.run++; build(L); }
      reserve(L);
      play(L, L.at);
    }, 150);
  });
}

export const Board = { start };
type BoardApi = typeof Board;
declare global { var Board: BoardApi }
globalThis.Board = Board;
