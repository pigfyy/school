/* Board scenes (window.Board): pictures that move, for arrays, trees and timelines. Shares the look of core/anim.ts
   (anim.css: the numbered step title, one line under it, the takeaway, the bar, dots and slider); the picture is one SVG.
   A week's scenes file builds each scene as a function of the width, (narrow) => Board, so text stays readable on a
   phone; its week.ts calls Board.start(api, scenes), and each div.scene[data-scene=<id>] on a page plays scenes[id].
   The page links core/anim.css and core/board.css.
     Board   { w, h, steps }             the picture is w × h units (about a pixel each on a desktop)
     step    { title, say?, frames }     one press of Next; its frames play in order, from the last step's picture
     frame   { s, fly?, ms?, hold? }     fly: chips travel first (all at once, ms each), from where a shape is drawn
                                         to where s puts its target; then the picture moves to s, which stays hold ms
     state   { shapes, say?, punch? }    shapes keyed by id: a shape kept from the last state glides to its new place
                                         (and grows or shrinks), a new one fades in, one left out fades away
   Shapes: cell (a box with a value and a small label), text, line (arrow?), code (lines, some lit).
   A step is a timeline: the picture at any time t is computed (where each box is, how far each chip has flown, how
   faded each shape is), so playing is t moving forward and the slider under the picture sets t. */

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
const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode): T => root.querySelector<T>(sel)!;
function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number> = {}, parent?: Element) {
  const e = document.createElementNS(NS, tag);
  for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v));
  parent?.appendChild(e);
  return e;
}
const set = (e: Element, attrs: Record<string, string | number>) => { for (const [a, v] of Object.entries(attrs)) e.setAttribute(a, String(v)); };
const lerp = (a: number, b: number, q: number) => a + (b - a) * q;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);

/* ---------- a step's timeline ----------
   A step opens on the last step's picture under its own words (the last step's takeaway is gone) and starts moving at
   once. A step that keeps none of that picture opens on its own first picture instead, less the boxes its first chips
   land in. Then each frame: its chips fly (if any), the picture moves to it, it holds, and a short beat before the next. */
const BEAT = 120, MOVE = 550, FLY = 850, HOLD = 650;
type Seg = { kind: "hold" | "fly" | "move"; i: number; t0: number; dur: number };
type Track = { segs: Seg[]; T: number; state: (i: number) => BState };
const withSay = (s: BState, step: BStep): BState => (s.say === undefined && step.say ? { ...s, say: step.say } : s);
const lastState = (st: BStep) => st.frames[st.frames.length - 1].s;
function opening(board: Board, k: number): { s: BState; fresh: boolean } {
  const step = board.steps[k], f0 = step.frames[0], say = f0.s.say ?? step.say;
  const prev = k > 0 ? lastState(board.steps[k - 1]).shapes : {};
  if (Object.keys(f0.s.shapes).some((id) => id in prev)) return { s: { shapes: prev, say }, fresh: false };
  const landing = new Set(f0.fly?.map((f) => f.to));
  return { s: { shapes: Object.fromEntries(Object.entries(f0.s.shapes).filter(([id]) => !landing.has(id))), say }, fresh: true };
}
function track(board: Board, k: number): Track {
  const step = board.steps[k], open = opening(board, k);
  const segs: Seg[] = [];
  let t = 0;
  const push = (kind: Seg["kind"], i: number, dur: number) => { if (dur > 0) { segs.push({ kind, i, t0: t, dur }); t += dur; } };
  step.frames.forEach((f, i) => {
    if (i > 0) push("hold", i - 1, BEAT);
    if (f.fly?.length) push("fly", i, f.ms ?? FLY);
    push("move", i, i === 0 && open.fresh && !f.fly?.length ? 0 : MOVE);
    push("hold", i, f.hold ?? HOLD);
  });
  return { segs, T: t, state: (i) => (i < 0 ? open.s : withSay(step.frames[i].s, step)) };
}

/* ---------- drawing ---------- */
type Node = { g: SVGGElement; key: string; t: Shape["t"] };
type Live = {
  id: string; build: BoardScene; el: HTMLElement; root: SVGSVGElement; lines: SVGGElement; layer: SVGGElement; sky: SVGGElement;
  board: Board; narrow: boolean; at: number; track: Track; t: number; playing: boolean; raf: number;
  nodes: Map<string, Node>; chips: Map<string, SVGGElement>; shown: { say: string; punch: string };
};
const center = (s: Shape): [number, number] =>
  s.t === "cell" ? [s.x + s.w / 2, s.y + s.h / 2] : s.t === "line" ? [(s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2] : s.t === "code" ? [s.x + s.w / 2, s.y] : [s.x, s.y];
const keys = new WeakMap<Shape, string>();
const lookKey = (s: Shape) => { let k = keys.get(s); if (k === undefined) { k = JSON.stringify({ ...s, x: 0, y: 0, w: 0, h: 0 }); keys.set(s, k); } return k; };
const valueOf = (s: Shape | undefined) => (s && (s.t === "cell" || s.t === "text") ? s.v ?? "" : "");

/* the parts of a shape that don't move: its colour, text and marks (a cell's size and place are set every tick) */
function fill(g: SVGGElement, s: Shape) {
  g.replaceChildren();
  if (s.t === "cell") {
    g.setAttribute("class", `b-cell t-${s.tone || "ink"}${s.look ? ` ${s.look}` : ""}`);
    svg("rect", {}, g);
    svg("text", { class: `v${s.bold === false ? "" : " bold"}` }, g).textContent = s.v ?? "";
    if (s.sub) svg("text", { class: "sub" }, g).textContent = s.sub;
  } else if (s.t === "text") {
    g.setAttribute("class", `b-text t-${s.tone || "ink"}${s.bold ? " bold" : ""}${s.mono ? " mono" : ""}`);
    svg("text", { "text-anchor": s.anchor || "middle", "font-size": s.size ?? 14 }, g).textContent = s.v;
  } else if (s.t === "line") {
    g.setAttribute("class", `b-line t-${s.tone || "faint"}${s.dash ? " dash" : ""}${s.wide ? " wide" : ""}`);
    const dx = s.x2 - s.x1, dy = s.y2 - s.y1, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, a = 8, b = 4.5, cut = s.arrow ? a * 0.6 : 0;
    svg("line", { x1: s.x1, y1: s.y1, x2: s.x2 - ux * cut, y2: s.y2 - uy * cut, pathLength: 1 }, g);
    if (s.arrow) svg("polygon", { points: `${s.x2},${s.y2} ${s.x2 - ux * a - uy * b},${s.y2 - uy * a + ux * b} ${s.x2 - ux * a + uy * b},${s.y2 - uy * a - ux * b}` }, g);
  } else {
    const size = s.size ?? 13, lh = size * 1.55, hl = new Set(s.hl || []), bad = new Set(s.bad || []);
    g.setAttribute("class", "b-code");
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
/* a cell's box and text at size w × h */
function size(g: SVGGElement, s: Cell, w: number, h: number) {
  const fs = s.size ?? Math.min(16, s.h * 0.42), [r, v, sub] = [g.children[0], g.children[1], g.children[2]];
  set(r, { width: Math.max(0, w), height: h, rx: Math.min(6, h / 4, w / 2) });
  set(v, { x: w / 2, y: s.sub ? h * 0.4 : h / 2, "font-size": fs });
  if (sub) set(sub, { x: w / 2, y: h * 0.76, "font-size": Math.max(9, fs * 0.66) });
}

/* the picture between states A and B, q of the way (0: A, 1: B) */
function draw(L: Live, A: BState, B: BState, q: number) {
  const ids = new Set([...Object.keys(A.shapes), ...Object.keys(B.shapes)]);
  for (const [id, n] of L.nodes) if (!ids.has(id)) { n.g.remove(); L.nodes.delete(id); }
  for (const id of ids) {
    const a = A.shapes[id], b = B.shapes[id], s = a && b ? (q < 0.5 ? a : b) : (b ?? a)!;
    let n = L.nodes.get(id);
    if (n && n.t !== s.t) { n.g.remove(); n = undefined; }
    if (!n) { n = { g: svg("g", {}, s.t === "line" ? L.lines : L.layer), key: "", t: s.t }; L.nodes.set(id, n); } // lines sit under every box
    if (n.key !== lookKey(s)) { fill(n.g, s); n.key = lookKey(s); }
    const both = a && b && a.t === b.t, k = both ? q : 1;
    const from = (both ? a : s) as typeof s;
    if (s.t === "cell") {
      const f = from as Cell;
      n.g.style.transform = `translate(${lerp(f.x, s.x, k)}px, ${lerp(f.y, s.y, k)}px)`;
      size(n.g, s, lerp(f.w, s.w, k), lerp(f.h, s.h, k));
    } else if (s.t === "text" || s.t === "code") n.g.style.transform = `translate(${lerp((from as Text).x, s.x, k)}px, ${lerp((from as Text).y, s.y, k)}px)`;
    // fading in and out; a new solid line draws itself from its start
    const fade = !a ? q : !b ? 1 - q : 1;
    n.g.style.opacity = String(fade * (s.t === "cell" && s.dim ? 0.35 : 1));
    if (s.t === "line" && !s.dash) {
      const ln = n.g.firstElementChild as SVGLineElement;
      ln.style.strokeDasharray = !a ? "1" : ""; ln.style.strokeDashoffset = !a ? String(1 - q) : "";
    }
    // a value that changes pops as it lands
    const pop = both && valueOf(a) !== valueOf(b) && valueOf(b) && q >= 0.5 ? 1 + 0.25 * (1 - (q - 0.5) * 2) : 1;
    const v = s.t === "cell" ? n.g.children[1] as SVGTextElement : s.t === "text" ? n.g.firstElementChild as SVGTextElement : null;
    if (v) v.style.transform = pop === 1 ? "" : `scale(${pop})`;
  }
}

/* chips: one per value, from where its shape is in A to where its target is in B, p of the way */
function chips(L: Live, key: string, fly: Fly[] | null, A: BState, B: BState, p: number) {
  const want = new Set(fly ? fly.map((_, j) => `${key}:${j}`) : []);
  for (const [k, g] of L.chips) if (!want.has(k)) { g.remove(); L.chips.delete(k); }
  if (!fly) return;
  const fs = L.narrow ? 11 : 13, u = ease(p), alpha = Math.min(1, p / 0.1, (1 - p) / 0.08);
  fly.forEach((f, j) => {
    const a = A.shapes[f.from] ?? B.shapes[f.from], b = B.shapes[f.to] ?? A.shapes[f.to];
    if (!a || !b) throw new Error(`scene ${L.id}: a flight from ${f.from} to ${f.to}, and one of them is in neither this frame nor the last`);
    let g = L.chips.get(`${key}:${j}`);
    if (!g) {
      g = svg("g", { class: `b-chip t-${f.tone || "accent"}` }, L.sky);
      const w = Math.max(26, f.v.length * fs * 0.62 + 14), h = fs + 10;
      svg("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: h / 2 }, g);
      svg("text", { "font-size": fs }, g).textContent = f.v;
      L.chips.set(`${key}:${j}`, g);
    }
    const [x1, y1] = center(a), [x2, y2] = center(b), lift = Math.min(28, Math.abs(x2 - x1) * 0.15);
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 - 2 * lift;
    const x = (1 - u) ** 2 * x1 + 2 * (1 - u) * u * mx + u * u * x2, y = (1 - u) ** 2 * y1 + 2 * (1 - u) * u * my + u * u * y2;
    g.style.transform = `translate(${x}px, ${y}px)`;
    g.style.opacity = String(clamp01(alpha));
  });
}

/* the step at time t */
function drawAt(L: Live) {
  const { segs, T, state } = L.track, t = Math.min(L.t, T);
  const seg = segs.findLast((s) => s.t0 <= t) ?? segs[0], p = clamp01((t - seg.t0) / seg.dur);
  let shown: BState;
  if (seg.kind === "hold") { shown = state(seg.i); draw(L, shown, shown, 1); chips(L, "", null, shown, shown, 0); }
  else if (seg.kind === "fly") { shown = state(seg.i - 1); draw(L, shown, shown, 1); chips(L, `${seg.i}`, L.board.steps[L.at].frames[seg.i].fly!, shown, state(seg.i), p); }
  else { const q = ease(p); shown = q < 0.5 ? state(seg.i - 1) : state(seg.i); draw(L, state(seg.i - 1), state(seg.i), q); chips(L, "", null, shown, shown, 0); }
  words(L, shown);
  const bar = one<HTMLInputElement>(".scrub", L.el);
  bar.max = String(T); bar.value = String(t);
  bar.style.setProperty("--at", `${T ? (t / T) * 100 : 100}%`);
}
function words(L: Live, S: BState) {
  const say = one(".say", L.el), line = S.say || "";
  if (L.shown.say !== line) {
    L.shown.say = line; say.textContent = line; say.classList.remove("pop");
    if (L.playing && line) { void say.offsetWidth; say.classList.add("pop"); }
    L.root.setAttribute("aria-label", line);
  }
  const pu = S.punch, key = JSON.stringify(pu || null);
  if (L.shown.punch !== key) {
    L.shown.punch = key;
    one(".punch", L.el).innerHTML = pu ? `<div class="${L.playing ? "pop" : ""}"><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
  }
}

/* ---------- playing ---------- */
let study: StudyApi;
function go(L: Live, k: number) {
  pause(L);
  L.at = k; L.track = track(L.board, k); L.t = 0;
  one(".anim-head .n", L.el).textContent = String(k + 1).padStart(2, "0");
  one(".anim-head .t", L.el).textContent = L.board.steps[k].title;
  bar(L);
  drawAt(L);
  play(L);
}
function play(L: Live) {
  if (L.t >= L.track.T) L.t = 0;
  if (study.reduceMotion()) { L.t = L.track.T; drawAt(L); button(L); return; }
  L.playing = true; button(L);
  let last = performance.now();
  const tick = (now: number) => {
    if (!L.playing) return;
    L.t = Math.min(L.track.T, L.t + (now - last)); last = now;
    drawAt(L);
    if (L.t >= L.track.T) { L.playing = false; button(L); } else L.raf = requestAnimationFrame(tick);
  };
  L.raf = requestAnimationFrame(tick);
}
function pause(L: Live) { L.playing = false; cancelAnimationFrame(L.raf); button(L); }
function button(L: Live) {
  const b = one<HTMLButtonElement>(".play", L.el), end = L.t >= L.track.T;
  b.textContent = L.playing ? "❚❚" : end ? "↺" : "▶";
  b.setAttribute("aria-label", L.playing ? "Pause" : end ? "Play this step again" : "Play");
}
function bar(L: Live) {
  one<HTMLButtonElement>(".back", L.el).disabled = L.at === 0;
  one<HTMLButtonElement>(".next", L.el).disabled = L.at === L.board.steps.length - 1;
  const dots = one(".dots", L.el);
  dots.innerHTML = L.board.steps.map((_, k) => `<button class="dot${k < L.at ? " done" : ""}" type="button" aria-current="${k === L.at}" data-k="${k}" aria-label="step ${k + 1}"></button>`).join("");
  dots.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => go(L, Number(b.dataset.k))));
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
  say.textContent = ""; P.innerHTML = ""; L.shown = { say: "", punch: "" };
  say.style.minHeight = `${sy}px`; P.style.minHeight = `${py}px`;
}
function build(L: Live) {
  L.narrow = narrowNow();
  L.board = L.build(L.narrow);
  L.root.setAttribute("viewBox", `0 0 ${L.board.w} ${L.board.h}`);
  L.lines.replaceChildren(); L.layer.replaceChildren(); L.sky.replaceChildren(); L.nodes.clear(); L.chips.clear();
  L.at = Math.min(L.at, L.board.steps.length - 1);
  L.track = track(L.board, L.at);
}

function mount(el: HTMLElement, id: string, scene: BoardScene): Live {
  el.classList.add("anim");
  el.innerHTML = `<div class="anim-head"><span class="n"></span><span class="t"></span></div>
    <div class="say" aria-live="polite"></div>
    <div class="b-stage"><svg role="img" preserveAspectRatio="xMidYMin meet"><g class="layer lines"></g><g class="layer shapes"></g><g class="sky"></g></svg></div>
    <div class="punch"></div>
    <div class="anim-bar">
      <button class="btn quiet back" type="button">← Back</button><button class="btn primary next" type="button">Next →</button><span class="dots"></span>
      <div class="b-scrub"><button class="btn quiet play" type="button">▶</button><input class="scrub" type="range" min="0" step="10" aria-label="Position in this step"></div>
    </div>`;
  const root = one<SVGSVGElement>("svg", el);
  const L: Live = {
    id, build: scene, el, root, lines: one<SVGGElement>(".lines", root), layer: one<SVGGElement>(".shapes", root), sky: one<SVGGElement>(".sky", root),
    board: { w: 1, h: 1, steps: [] }, narrow: false, at: 0, track: { segs: [], T: 0, state: () => ({ shapes: {} }) }, t: 0, playing: false, raf: 0,
    nodes: new Map(), chips: new Map(), shown: { say: "", punch: "" },
  };
  one(".next", el).onclick = () => { if (L.at < L.board.steps.length - 1) go(L, L.at + 1); };
  one(".back", el).onclick = () => { if (L.at > 0) go(L, L.at - 1); };
  one(".play", el).onclick = () => (L.playing ? pause(L) : play(L));
  const scrub = one<HTMLInputElement>(".scrub", el);
  scrub.addEventListener("input", () => { pause(L); L.t = Number(scrub.value); drawAt(L); button(L); });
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
    if (open) pause(open);
    open = hit;
    if (!hit) return;
    fontsIn.then(() => { if (open !== hit) return; hit.at = 0; build(hit); reserve(hit); go(hit, 0); });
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
      if (narrowNow() !== L.narrow) build(L);
      reserve(L);
      drawAt(L);
    }, 150);
  });
}

export const Board = { start };
type BoardApi = typeof Board;
declare global { var Board: BoardApi }
globalThis.Board = Board;
