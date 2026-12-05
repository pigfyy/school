/* Animated scenes for lesson pages (window.Anim), shared by the weeks that use them. A week's scenes file (loaded after
   this one) builds its scenes with Anim's helpers, and its week.ts calls Anim.start(api, scenes). Each
   div.anim[data-anim=<id>] on a page gets scenes[id]: browser tabs (code that calls the server) and server functions, joined by two parallel wires per call, the
   request on one and the reply on the other. A label chip rides each wire into the box it's sent to, then stays
   docked on its line. Steps play one at a time (Back, Next, dots), each from its own first frame; a slider beside them
   goes back and forth through the step, and the button by it plays, pauses and replays. A step's frames play in order:
     { s: state }                draw this state (a step's first frame is where it starts)
     { s, type: id }             draw it, then type in node id's added and changed lines
     { call: wire, hit }         the request travels, the boxes in hit change (a node and its new look, or a list of
                                 them: the target, and a console it prints to), the reply returns
     { req: wire, hit } / { res: wire, hit }   one half of a call, for a call that makes another call in between
   A state: n (each visible node's look), wires (calls that stay drawn), sent (requests whose reply hasn't come back
   yet, drawn without it, so a chain of calls can span steps), ledger (a table's rows), punch (the
   takeaway), say (one short line under the step's title; a step's say applies to every state that names none).
   Code lines may start with a mark: "+|" added, "-|" removed, "~|" changed, "!|" throws or breaks, "*|" the line a
   request just reached, "?|" missing, "^|" an invisible line that only holds space.
   Layouts are grids, [column, row, column span, row span] per node, one for desktop and one for phones; every box
   keeps its size from step to step (the tallest step's stage, table and takeaway are reserved), so nothing jumps. */

import type { StudyApi } from "./app.ts";

export type Tag = string[];
export type Look = {
  name: string; route?: string; page?: string;
  code?: string; narrow?: string; focus?: boolean;
  call?: string; reply?: string[]; screen?: string[][] | null;
  files?: string; tags?: Tag[]; off?: boolean; bad?: boolean; enter?: boolean;
};
export type Wire = { from: string; to: string; look: string; q: string; r: string; qn?: string; line?: number };
export type Row = { text: string; cur: boolean; cells: (Tag | null)[] };
export type State = { n: Record<string, Look>; wires?: Wire[]; sent?: Wire[]; ledger?: Row[]; punch?: string[] | null; say?: string };
export type Hit = [string, Look];
export type Frame = { s?: State; type?: string; call?: Wire; hit?: Hit | Hit[] | null; req?: Wire; res?: Wire };
export type Step = { title: string; say?: string; frames: Frame[] };
export type Grid = { cols: string; colGap?: string; rowGap?: string; at: Record<string, number[]> };
export type Scene = { layout: Grid; phone: Grid; steps: Step[]; head?: string[]; cw?: string; pcols?: string };

/* ---------- code: a small TypeScript highlighter, one line at a time ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const KW = new Set(["function", "return", "if", "else", "throw", "const", "for", "of", "new", "await", "private", "public", "static",
  "class", "interface", "implements", "void", "instanceof", "this", "null", "true", "false"]);
const TY = new Set(["string", "number", "int", "double", "boolean"]);
const PAR = new Set(["user", "limit", "line", "lines", "path"]);
function hl(line: string, plain = false) {
  if (plain) return esc(line);
  const re = /\/\/.*|\/\*.*?\*\/|"[^"]*"|[A-Za-z_]\w*|\d+|\s+|./g;
  let out = "", m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    const t = m[0];
    let c = "";
    if (t.startsWith("//") || t.startsWith("/*")) c = "tk-com";
    else if (t[0] === '"') c = "tk-str";
    else if (/^\d/.test(t)) c = "tk-num";
    else if (KW.has(t)) c = "tk-kw";
    else if (TY.has(t)) c = "tk-type";
    else if (/^[A-Za-z_]/.test(t)) c = line[re.lastIndex] === "(" && !/^[A-Z]/.test(t) ? "tk-fn" : /^[A-Z]/.test(t) ? "tk-type" : PAR.has(t) ? "tk-par" : "";
    out += c ? `<span class="${c}">${esc(t)}</span>` : esc(t);
  }
  return out;
}
const MARK: Record<string, string> = { "+|": "add", "-|": "del", "~|": "chg", "!|": "throw", "*|": "hit", "?|": "miss", "^|": "hide" };
const parse = (src: string) => src.split("\n").map((l) => (MARK[l.slice(0, 2)] ? { mark: MARK[l.slice(0, 2)], text: l.slice(2) } : { mark: "", text: l }));
/** src with line n's mark replaced by m */
const mark = (src: string, n: number, m: string) => parse(src).map((l, i) => (i === n ? m : l.mark ? Object.keys(MARK).find((k) => MARK[k] === l.mark)! : "") + l.text).join("\n");
const added = (src: string) => src.split("\n").map((l) => "+|" + l).join("\n");
/* reveal: how many characters of the added and changed lines are typed so far; the rest is drawn invisible, so the
   box is its final size from the start and nothing below it moves */
function codeHtml(src: string, { plain = false, reveal = Infinity } = {}) {
  let left = reveal, out = "";
  for (const { mark, text } of parse(src)) {
    let body = hl(text, plain);
    if ((mark === "add" || mark === "chg") && left < text.length) {
      const k = Math.max(0, left);
      body = left <= 0 ? `<span class="ghost">${esc(text)}</span>` : `${hl(text.slice(0, k), plain)}<span class="caret"></span><span class="ghost">${esc(text.slice(k))}</span>`;
    }
    if (mark === "add" || mark === "chg") left -= text.length;
    out += `<span class="ln ${mark}">${body || " "}</span>`;
  }
  return out;
}
const typedLength = (src: string) => parse(src).filter((l) => l.mark === "add" || l.mark === "chg").reduce((n, l) => n + l.text.length, 0);


/* ================================================================ the engine */
/* ---------- a step's timeline ----------
   A step is a run of segments. Each holds what is drawn (its state, the halves of calls that have arrived, the boxes a
   request reached) and what moves in it, if anything: one half of a call travelling, or code typing in. The picture at
   any time t is computed from them, so playing is t moving forward and the slider under the picture sets t. */
type Half = { w: Wire; res: boolean };
type Ctx = { si: number; docked: Half[]; hits: Record<string, Look>; typed: boolean };
type Seg = { t0: number; dur: number; ctx: Ctx; fly?: Half; typing?: boolean };
type Track = { segs: Seg[]; T: number };
const OPEN = 300, BEAT = 120, FLY = 950, END = 300;
const srcOf = (look: Look) => (narrow() && look.narrow ? look.narrow : look.code || "");
const typeMs = (look: Look) => { const n = typedLength(srcOf(look)), by = Math.max(2, Math.round(n / 45)); return (Math.ceil(n / by) + 1) * 22; };
function track(step: Step): Track {
  const segs: Seg[] = [];
  let t = 0, ctx: Ctx | null = null;
  const push = (dur: number, more: Partial<Seg> = {}) => { segs.push({ t0: t, dur, ctx: ctx!, ...more }); t += dur; };
  const fly = (h: Half, after: number, hit?: Hit | Hit[] | null) => {
    push(FLY, { fly: h });
    const hits: Hit[] = !hit ? [] : typeof hit[0] === "string" ? [hit as Hit] : (hit as Hit[]);
    ctx = { ...ctx!, docked: [...ctx!.docked, h], hits: { ...ctx!.hits, ...Object.fromEntries(hits) } };
    push(after);
  };
  step.frames.forEach((f, i) => {
    if (f.s) {
      const first = !ctx;
      if (ctx) push(BEAT);
      ctx = { si: i, docked: [], hits: {}, typed: !f.type };
      if (first) push(OPEN);
      if (f.type) { push(typeMs(f.s.n[f.type]), { typing: true }); ctx = { ...ctx, typed: true }; }
    } else if (f.call) { fly({ w: f.call, res: false }, f.hit ? 650 : 250, f.hit); fly({ w: f.call, res: true }, 150); }
    else if (f.req) fly({ w: f.req, res: false }, f.hit ? 500 : 200, f.hit);
    else if (f.res) fly({ w: f.res, res: true }, f.hit ? 500 : 120, f.hit);
  });
  if (segs[segs.length - 1].ctx !== ctx) push(END);
  return { segs, T: t };
}

/** One scene on its page: the scene, its elements, which step and where in it (t), and what is drawn now (keys of
    each node, the wires, the words) so a tick redraws only what changed; first and seen keep a hidden node at the
    size it has when shown. gen counts layouts: a resize redraws the wires. */
type Live = Scene & {
  id: string; el: HTMLElement; stage: HTMLElement; grid: Grid; at: number; track: Track; t: number; playing: boolean; raf: number; gen: number;
  first: Record<string, Look>; seen: Record<string, Look>; drawn: Record<string, { key: string; look?: Look }>;
  shown: { wires: string; halves: Set<string>; ledger: Row[]; ledgerKey: string; punch: string; say: string; fly: string };
  fly: { path: SVGPathElement; chip: HTMLElement } | null;
};
const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode): T => root.querySelector<T>(sel)!;
const narrow = () => matchMedia("(max-width: 640px)").matches;
const ids = (P: Live) => Object.keys(P.layout.at);
const nodeEl = (P: Live, id: string) => one(`.node[data-id="${id}"]`, P.stage);
const boxEl = (P: Live, id: string) => one(`.node[data-id="${id}"] .box`, P.stage);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const blank = (): Live["shown"] => ({ wires: "", halves: new Set(), ledger: [], ledgerKey: "", punch: "", say: "", fly: "" });

function mount(el: HTMLElement, id: string, S: Scene): Live {
  const markers = ["req", "ok", "bad"].map((n) =>
    `<marker id="m-${id}-${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--${n === "req" ? "accent" : n === "ok" ? "right" : "wrong"})"/></marker>`).join("");
  el.innerHTML = `<div class="anim-head"><span class="n"></span><span class="t"></span></div>
    <div class="say" aria-live="polite"></div>
    <div class="stage"><svg class="wires" aria-hidden="true"><defs>${markers}</defs><g class="still"></g><g class="moving"></g></svg>
      ${Object.keys(S.layout.at).map((n) => `<div class="node gone" data-id="${n}"><div class="box"></div><div class="tags"></div></div>`).join("")}</div>
    <div class="ledger"></div>
    <div class="punch"></div>
    <div class="anim-bar">
      <button class="btn quiet back" type="button">← Back</button><button class="btn primary next" type="button">Next →</button><span class="dots"></span>
      <div class="b-scrub"><button class="btn quiet play" type="button">▶</button><input class="scrub" type="range" min="0" step="10" aria-label="Position in this step"></div>
    </div>`;
  const P: Live = {
    ...S, id, el, stage: one(".stage", el), grid: S.layout, at: 0, track: { segs: [], T: 0 }, t: 0, playing: false, raf: 0, gen: 0,
    first: {}, seen: {}, drawn: {}, shown: blank(), fly: null,
  };
  for (const st of P.steps) for (const f of st.frames) {
    if (f.s && st.say && f.s.say === undefined) f.s.say = st.say;
    for (const [n, look] of Object.entries(f.s?.n || {})) P.first[n] ??= { ...look, enter: false };
  }
  one(".next", el).onclick = () => { if (P.at < P.steps.length - 1) go(P, P.at + 1); };
  one(".back", el).onclick = () => { if (P.at > 0) go(P, P.at - 1); };
  one(".play", el).onclick = () => (P.playing ? pause(P) : play(P));
  const scrub = one<HTMLInputElement>(".scrub", el);
  scrub.addEventListener("input", () => { pause(P); P.t = Number(scrub.value); drawAt(P); button(P); });
  return P;
}

/* the grid for this width: [column, row, column span, row span] per node */
function applyLayout(P: Live) {
  const L = narrow() ? P.phone : P.layout;
  P.grid = L;
  Object.assign(P.stage.style, { gridTemplateColumns: L.cols, columnGap: narrow() ? "14px" : L.colGap || "150px", rowGap: narrow() ? "2.8rem" : L.rowGap || "1.1rem", minHeight: "" });
  for (const id of ids(P)) {
    const [c, r, cs = 1, rs = 1] = L.at[id];
    Object.assign(nodeEl(P, id).style, { gridColumn: `${c} / span ${cs}`, gridRow: `${r} / span ${rs}` });
  }
}

function boxHtml(look: Look, opt: { pop?: string[]; reveal?: number } = {}) {
  const hd = `<div class="hd"><b>${look.name}</b>${look.page || look.route ? `<span class="route">${look.page || look.route}</span>` : ""}</div>`;
  if (look.call !== undefined) {
    const screen = look.screen !== undefined
      ? `<div class="screen${opt.pop?.includes("screen") ? " pop" : ""}">${(look.screen || [["", ""], ["", ""]]).map(([who, t]) => `<div class="msg"><b>${who}</b><span>${esc(t)}</span></div>`).join("")}</div>`
      : "";
    const reply = look.screen !== undefined ? "" : look.reply
      ? `<div class="reply ${look.reply[0]}${opt.pop?.includes("reply") ? " pop" : ""}">${esc(look.reply[1])}</div>`
      : `<div class="reply empty">&nbsp;</div>`;
    return `${hd}<pre>${codeHtml(look.call)}</pre>${screen}${reply}`;
  }
  if (look.files !== undefined) return `${hd}<pre>${codeHtml(look.files, { plain: true })}</pre>`;
  return `${hd}<pre class="${look.focus ? "focus" : ""}">${codeHtml(srcOf(look), { reveal: opt.reveal ?? Infinity })}</pre>`;
}
const boxClass = (look: Look | undefined) => "box" + (look?.files !== undefined ? " disk" : "") + (look?.off ? " off" : "") + (look?.bad ? " bad" : "");
const tagsHtml = (tags: Tag[] | undefined, pop = false) => (tags || []).map(([k, t]) => `<span class="tag ${k}${pop ? " pop" : ""}">${t}</span>`).join("");

function renderNode(P: Live, id: string, look: Look | undefined, opt: { enter?: boolean; pop?: string[]; popTags?: boolean; reveal?: number } = {}) {
  const node = nodeEl(P, id), box = boxEl(P, id);
  if (!look) { // hidden, at the size it has when shown, so the grid doesn't change
    const f = P.seen[id] || P.first[id];
    node.className = "node gone"; box.innerHTML = f ? boxHtml(f) : ""; box.className = "box" + (f?.files !== undefined ? " disk" : "");
    one(".tags", node).innerHTML = tagsHtml(f?.tags);
    return;
  }
  P.seen[id] = look;
  box.innerHTML = boxHtml(look, opt);
  box.className = boxClass(look);
  node.className = "node" + (opt.enter && look.enter ? " enter" : "");
  one(".tags", node).innerHTML = tagsHtml(look.tags, opt.popTags);
}

/* draw state S as ctx has it (hits on top of S's looks, the halves that have arrived); a part pops in only while
   playing, so a picture the slider stops on holds still */
function paint(P: Live, S: State, ctx: Ctx, reveal?: { id: string; n: number }) {
  const anim = P.playing;
  for (const id of ids(P)) {
    const look = ctx.hits[id] ?? S.n[id], rv = reveal?.id === id ? reveal.n : undefined;
    const key = JSON.stringify([look ?? null, rv ?? -1]), was = P.drawn[id];
    if (was?.key === key) continue;
    const prev = was?.look, pop: string[] = [];
    if (anim && prev && look?.reply && !same(look.reply, prev.reply)) pop.push("reply");
    if (anim && prev && look?.screen && !same(look.screen, prev.screen)) pop.push("screen");
    renderNode(P, id, look, { enter: anim && !prev, pop, popTags: anim && !!prev && !same(look?.tags, prev.tags), reveal: rv });
    P.drawn[id] = { key, look };
  }
  /* calls that stay drawn, and the halves that have arrived this state */
  const halves = ctx.docked.map((h) => JSON.stringify(h)), wkey = JSON.stringify([S.wires || [], S.sent || [], halves, P.gen]);
  if (P.shown.wires !== wkey) {
    one(".wires .still", P.el).innerHTML = "";
    P.stage.querySelectorAll(".packet:not(.moving)").forEach((c) => c.remove());
    for (const W of S.wires || []) wire(P, W);
    for (const W of S.sent || []) half(P, { w: W, res: false }, false);
    ctx.docked.forEach((h, i) => half(P, h, anim && !P.shown.halves.has(halves[i])));
    P.shown.wires = wkey; P.shown.halves = new Set(halves);
  }
  /* a ledger is a table: P.head names its columns, and a row's cells fill in (and pop) as the steps reach them */
  const led = S.ledger || [], lkey = JSON.stringify(led);
  if (P.shown.ledgerKey !== lkey) {
    const was = P.shown.ledger, L = one(".ledger", P.el);
    L.style.setProperty("--cols", String(P.head ? P.head.length : 1));
    if (P.cw) L.style.setProperty("--cw", P.cw);
    if (P.pcols) L.style.setProperty("--pcols", P.pcols);
    L.innerHTML = (led.length && P.head ? `<div class="row head"><span></span>${P.head.map((h) => `<span>${h}</span>`).join("")}</div>` : "") + led.map((r, i) => {
      const cells = r.cells.map((c, j) => (c ? `<span class="tag ${c[0]}${anim && !same(c, was[i]?.cells[j]) ? " pop" : ""}">${c[1]}</span>` : `<span class="gap"></span>`)).join("");
      return `<div class="row${r.cur ? " cur" : ""}"><span>${r.text}</span>${cells}</div>`;
    }).join("");
    P.shown.ledger = led; P.shown.ledgerKey = lkey;
  }
  const pu = S.punch, pkey = JSON.stringify(pu || null);
  if (P.shown.punch !== pkey) {
    one(".punch", P.el).innerHTML = pu ? `<div class="${anim ? "pop" : ""}"><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
    P.shown.punch = pkey;
  }
  /* one short line under the step's title: what this moment shows */
  const say = one(".say", P.el), line = S.say || "";
  if (P.shown.say !== line) { say.textContent = line; say.classList.remove("pop"); if (anim && line) { void say.offsetWidth; say.classList.add("pop"); } P.shown.say = line; }
}

/* ---------- wires: a call is two parallel lines, the request on one side and the reply on the other ----------
   The centre line runs from box to box: straight across when the boxes sit side by side, straight down when one is
   above the other, with right-angle bends otherwise. Each line is that centre line moved GAP to its left. */
const GAP = 11;
type Pt = number[];
function rel(P: Live, el: Element) {
  const s = P.stage.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { l: r.left - s.left, r: r.right - s.left, t: r.top - s.top, b: r.bottom - s.top, w: r.width, h: r.height };
}
function lineY(P: Live, id: string, n: number) {
  const lines = boxEl(P, id).querySelectorAll("pre .ln"), el = lines[Math.min(n, lines.length - 1)] || boxEl(P, id);
  const r = rel(P, el);
  return r.t + Math.min(r.h, 22) / 2;
}
function centre(P: Live, W: Wire): { pts: Pt[]; side?: boolean } {
  const A = rel(P, boxEl(P, W.from)), B = rel(P, boxEl(P, W.to));
  const right = B.l - A.r >= 40, left = A.l - B.r >= 40; // side by side, the target to the right or to the left
  if (!narrow() && (right || left)) {
    const x1 = right ? A.r + 2 : A.l - 2, x2 = right ? B.l - 2 : B.r + 2;
    let ya = lineY(P, W.from, 0);
    const yb = lineY(P, W.to, W.line ?? 0);
    if (Math.abs(ya - yb) > 1 && yb - GAP > A.t + 4 && yb + GAP < A.b - 4) ya = yb;
    if (Math.abs(ya - yb) <= 1) return { pts: [[x1, yb], [x2, yb]] };
    const mx = Math.round((x1 + x2) / 2);
    return { pts: [[x1, ya], [mx, ya], [mx, yb], [x2, yb]] };
  }
  const down = B.t >= A.b - 1;
  const under = (id: string, R: { b: number }) => (one(".tags", nodeEl(P, id)).children.length ? rel(P, nodeEl(P, id)).b : R.b);
  const y1 = down ? under(W.from, A) + 2 : A.t - 2, y2 = down ? B.t - 2 : under(W.to, B) + 2;
  const lo = Math.max(A.l, B.l), hi = Math.min(A.r, B.r);
  if (hi - lo > 40) {
    const S = rel(P, P.stage), f = (lo + hi) / 2 > S.w * 0.55 ? 0.4 : 0.62;
    const x = Math.round(lo + (hi - lo) * f);
    return { pts: [[x, y1], [x, y2]], side: true };
  }
  const xa = Math.round(A.l + A.w * 0.62), xb = Math.round(B.l + Math.min(B.w * 0.3, 90)), my = Math.round((y1 + y2) / 2);
  return { pts: [[xa, y1], [xa, my], [xb, my], [xb, y2]] };
}
function offset(pts: Pt[], g: number): Pt[] {
  const seg = pts.slice(1).map((p, i) => { const dx = Math.sign(p[0] - pts[i][0]), dy = Math.sign(p[1] - pts[i][1]); return [dy * g, -dx * g]; });
  const out = [[pts[0][0] + seg[0][0], pts[0][1] + seg[0][1]]];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = seg[i - 1], b = seg[i];
    out.push([pts[i][0] + (a[0] || b[0]), pts[i][1] + (a[1] || b[1])]);
  }
  const L = seg[seg.length - 1], E = pts[pts.length - 1];
  out.push([E[0] + L[0], E[1] + L[1]]);
  return out;
}
const d = (pts: Pt[]) => "M" + pts.map((p) => p.map((v) => Math.round(v * 10) / 10).join(",")).join(" L");
function paths(P: Live, W: Wire) {
  const { pts, side } = centre(P, W);
  const a = offset(pts, GAP), b = offset(pts, -GAP);
  /* on a straight vertical pair, each label sits beside its own line, outward, so the two never overlap */
  const out = (q: Pt[]) => (side ? (q[0][0] > pts[0][0] ? "r" : "l") : null);
  return { req: d(a), res: d(b.reverse()), reqSide: out(a), resSide: out(b) };
}
/* one half of a call: its line, its colour, its label and the side the label sits on */
function halfOf(P: Live, h: Half) {
  const D = paths(P, h.w);
  return h.res ? { dd: D.res, cls: h.w.look, label: h.w.r, side: D.resSide } : { dd: D.req, cls: "req", label: narrow() && h.w.qn ? h.w.qn : h.w.q, side: D.reqSide };
}
function path(P: Live, dd: string, cls: string, marker?: string, layer = ".still") {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", dd); p.setAttribute("class", cls); p.setAttribute("pathLength", "1");
  if (marker) p.setAttribute("marker-end", `url(#m-${P.id}-${marker})`);
  one(`.wires ${layer}`, P.el).appendChild(p);
  return p;
}
function chip(P: Live, dd: string, cls: string, label: string, at: number, pop: boolean, side: string | null) {
  const c = document.createElement("div");
  c.className = "packet " + cls + (pop ? " pop" : ""); c.textContent = label;
  c.style.offsetPath = `path("${dd}")`; c.style.offsetDistance = at * 100 + "%";
  if (side) c.style.offsetAnchor = side === "r" ? "-6px 50%" : "calc(100% + 6px) 50%";
  P.stage.appendChild(c);
  return c;
}
/* a label that stays: near the end its line arrives at, half its width plus the arrowhead back from it */
function dock(P: Live, line: SVGPathElement, dd: string, cls: string, label: string, pop: boolean, side: string | null) {
  const c = chip(P, dd, cls, label, 0, pop, side);
  const L = line.getTotalLength(), half = c.offsetWidth / 2;
  c.style.offsetDistance = (side ? L / 2 : Math.max(half + 4, L - half - 16)) + "px";
}
function half(P: Live, h: Half, pop: boolean) {
  const H = halfOf(P, h);
  dock(P, path(P, H.dd, H.cls, H.cls), H.dd, H.cls, H.label, pop, H.side);
}
const wire = (P: Live, W: Wire) => { half(P, { w: W, res: false }, false); half(P, { w: W, res: true }, false); };
/* the half on its way, p of the way: its line draws itself behind a chip that rides into the box it's sent to */
function flyAt(P: Live, key: string, h: Half | undefined, p: number) {
  if (P.shown.fly !== key || !h) { P.fly?.path.remove(); P.fly?.chip.remove(); P.fly = null; P.shown.fly = ""; }
  if (!h) return;
  if (!P.fly) {
    const H = halfOf(P, h);
    P.fly = { path: path(P, H.dd, H.cls + " draw", undefined, ".moving"), chip: chip(P, H.dd, H.cls + " moving", H.label, 0, false, H.side) };
    P.shown.fly = key;
  }
  const u = ease(p);
  P.fly.path.style.strokeDashoffset = String(1 - u);
  P.fly.chip.style.offsetDistance = u * 100 + "%";
  P.fly.chip.style.opacity = String(u < 0.88 ? 1 : clamp01((1 - u) / 0.12));
}

/* ---------- the step at time t ---------- */
function drawAt(P: Live) {
  const { segs, T } = P.track, t = Math.min(P.t, T);
  const i = segs.findLastIndex((s) => s.t0 <= t), seg = segs[Math.max(0, i)];
  const p = seg.dur ? clamp01((t - seg.t0) / seg.dur) : 1;
  const f = P.steps[P.at].frames[seg.ctx.si], S = f.s!;
  const typing = !seg.ctx.typed && f.type ? { id: f.type, n: seg.typing ? Math.round(p * typedLength(srcOf(S.n[f.type]))) : 0 } : undefined;
  paint(P, S, seg.ctx, typing);
  flyAt(P, `${P.at}:${i}:${P.gen}`, seg.fly, p);
  const bar = one<HTMLInputElement>(".scrub", P.el);
  bar.max = String(T); bar.value = String(t);
  bar.style.setProperty("--at", `${T ? (t / T) * 100 : 100}%`);
}
/* forget what is drawn, so the next drawAt draws everything */
function wipe(P: Live) {
  P.drawn = {}; P.shown = blank();
  one(".wires .still", P.el).innerHTML = "";
  P.fly?.path.remove(); P.fly?.chip.remove(); P.fly = null;
  P.stage.querySelectorAll(".packet").forEach((c) => c.remove());
}

/* ---------- playing ---------- */
function go(P: Live, k: number) {
  pause(P);
  P.at = k; P.track = track(P.steps[k]); P.t = 0;
  one(".anim-head .n", P.el).textContent = String(k + 1).padStart(2, "0");
  one(".anim-head .t", P.el).textContent = P.steps[k].title;
  bar(P);
  drawAt(P);
  play(P);
}
function play(P: Live) {
  if (P.t >= P.track.T) P.t = 0;
  if (study.reduceMotion()) { P.t = P.track.T; drawAt(P); button(P); return; }
  P.playing = true; button(P);
  let last = performance.now();
  const tick = (now: number) => {
    if (!P.playing) return;
    P.t = Math.min(P.track.T, P.t + (now - last)); last = now;
    drawAt(P);
    if (P.t >= P.track.T) { P.playing = false; button(P); } else P.raf = requestAnimationFrame(tick);
  };
  P.raf = requestAnimationFrame(tick);
}
function pause(P: Live) { P.playing = false; cancelAnimationFrame(P.raf); button(P); }
function button(P: Live) {
  const b = one<HTMLButtonElement>(".play", P.el), end = P.t >= P.track.T;
  b.textContent = P.playing ? "❚❚" : end ? "↺" : "▶";
  b.setAttribute("aria-label", P.playing ? "Pause" : end ? "Play this step again" : "Play");
}
function bar(P: Live) {
  one<HTMLButtonElement>(".back", P.el).disabled = P.at === 0;
  one<HTMLButtonElement>(".next", P.el).disabled = P.at === P.steps.length - 1;
  const dots = one(".dots", P.el);
  dots.innerHTML = P.steps.map((_, k) => `<button class="dot${k < P.at ? " done" : ""}" type="button" aria-current="${k === P.at}" data-k="${k}" aria-label="step ${k + 1}"></button>`).join("");
  dots.querySelectorAll<HTMLButtonElement>("button").forEach((b) => (b.onclick = () => go(P, Number(b.dataset.k))));
}
/* the scene's height never changes within a page: reserve the tallest step's say line, stage, table and takeaway */
function reserve(P: Live) {
  const say = one(".say", P.el), parts = [P.stage, one(".ledger", P.el), one(".punch", P.el)];
  for (const el of [say, ...parts]) el.style.minHeight = "";
  let sy = 0;
  for (const step of P.steps) for (const f of step.frames) if (f.s) { say.textContent = f.s.say || ""; sy = Math.max(sy, say.offsetHeight); }
  const tall = parts.map(() => 0);
  for (const step of P.steps) {
    const { segs } = track(step), ctx = segs[segs.length - 1].ctx;
    wipe(P); paint(P, step.frames[ctx.si].s!, ctx);
    parts.forEach((el, i) => { tall[i] = Math.max(tall[i], el.offsetHeight); });
  }
  wipe(P);
  say.style.minHeight = sy + "px";
  parts.forEach((el, i) => { el.style.minHeight = tall[i] + "px"; });
}

/* ---------- the pages: a scene starts when its page opens and stops when it closes ---------- */
/* measure only with the real fonts in: the takeaway's italic wraps differently in the fallback */
const fontsIn = Promise.all(["italic 600 1em Fraunces", "700 1em Fraunces", "400 1em 'JetBrains Mono'", "600 1em 'JetBrains Mono'", "400 1em 'Public Sans'", "700 1em 'Public Sans'"]
  .map((f) => document.fonts.load(f))).then(() => document.fonts.ready).catch(() => {});

let study: StudyApi;
function start(api: StudyApi, SCENES: Record<string, Scene>) {
  study = api;
  const live = [...document.querySelectorAll<HTMLElement>(".anim[data-anim]")].map((el) => {
    const id = el.dataset.anim!;
    if (!SCENES[id]) throw new Error(`no scene ${id}`);
    return { P: mount(el, id, SCENES[id]), page: el.closest(".page")!.id };
  });
  let open: Live | null = null, width = innerWidth, timer = 0;
  const open1 = (pid: string) => {
    const hit = live.find((x) => x.page === pid)?.P ?? null;
    if (hit === open) return; // the same page again (a resize): the resize handler below has it
    if (open) pause(open);
    open = hit;
    if (!hit) return;
    fontsIn.then(() => { if (open !== hit) return; applyLayout(hit); reserve(hit); go(hit, 0); });
  };
  api.REDRAW.add(open1);
  open1(api.currentId());
  /* a new width: the boxes move at once, the wires come back once it settles (a phone's code may wrap anew, so the
     step's typing takes a different time; t keeps its place) */
  addEventListener("resize", () => {
    if (innerWidth === width || !open) return; // a phone's address bar showing or hiding changes only the height
    width = innerWidth;
    const P = open;
    P.stage.classList.add("resizing"); applyLayout(P);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (open !== P) return;
      const q = P.track.T ? P.t / P.track.T : 1;
      applyLayout(P); reserve(P);
      P.track = track(P.steps[P.at]); P.t = q * P.track.T; P.gen++;
      P.stage.classList.remove("resizing");
      drawAt(P);
    }, 150);
  });
}

/** A call from one box to another: the request's label q (qn on a phone), the reply's r, look ok or bad. */
const w = (from: string, to: string, look: string, q: string, r: string, opt: Partial<Wire> = {}): Wire => ({ from, to, look, q, r, ...opt });
export const Anim = { w, mark, added, start };
type AnimApi = typeof Anim;
declare global { var Anim: AnimApi }
globalThis.Anim = Anim;
