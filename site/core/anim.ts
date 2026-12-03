/* Animated scenes for lesson pages (window.Anim), shared by the weeks that use them. A week's scenes file (loaded after
   this one) builds its scenes with Anim's helpers, and its week.ts calls Anim.start(api, scenes). Each
   div.anim[data-anim=<id>] on a page gets scenes[id]: browser tabs (code that calls the server) and server functions, joined by two parallel wires per call, the
   request on one and the reply on the other. A label chip rides each wire into the box it's sent to, then stays
   docked on its line. Steps play one at a time (Back, Next, Replay, dots); a step's frames play in order:
     { s: state }                draw this state (a step's first frame is where it starts)
     { s, type: id }             draw it, then type in node id's added and changed lines
     { call: wire, hit }         the request travels, the target shows hit (a node and its new look), the reply returns
     { req: wire } / { res: wire }   one half of a call, for a call that makes another call in between
   A state: n (each visible node's look), wires (calls that stay drawn), ledger (a table's rows), punch (the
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
export type State = { n: Record<string, Look>; wires?: Wire[]; ledger?: Row[]; punch?: string[] | null; say?: string };
export type Frame = { s?: State; type?: string; call?: Wire; hit?: [string, Look] | null; req?: Wire; res?: Wire };
export type Step = { title: string; say?: string; frames: Frame[] };
export type Grid = { cols: string; colGap?: string; rowGap?: string; at: Record<string, number[]> };
export type Scene = { layout: Grid; phone: Grid; steps: Step[]; head?: string[]; cw?: string; pcols?: string };

/* ---------- code: a small TypeScript highlighter, one line at a time ---------- */
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const KW = new Set(["function", "return", "if", "else", "throw", "const", "for", "of", "new", "await", "private"]);
const TY = new Set(["string", "number", "Response", "String", "StringBuilder"]);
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
    else if (/^[A-Za-z_]/.test(t)) c = line[re.lastIndex] === "(" ? "tk-fn" : PAR.has(t) ? "tk-par" : "";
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
/** One scene on its page: the scene, its elements, and where it is. run counts plays (a newer play stops an older
    one); state is what's drawn; first and seen keep a hidden node at the size it has when shown. */
type Live = Scene & {
  id: string; el: HTMLElement; stage: HTMLElement; at: number; run: number; state: State | null; grid: Grid;
  first: Record<string, Look>; seen: Record<string, Look>; shownLedger: Row[];
};
const one = <T extends Element = HTMLElement>(sel: string, root: ParentNode): T => root.querySelector<T>(sel)!;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const narrow = () => matchMedia("(max-width: 640px)").matches;
const ids = (P: Live) => Object.keys(P.layout.at);
const nodeEl = (P: Live, id: string) => one(`.node[data-id="${id}"]`, P.stage);
const boxEl = (P: Live, id: string) => one(`.node[data-id="${id}"] .box`, P.stage);
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function mount(el: HTMLElement, id: string, S: Scene): Live {
  const markers = ["req", "ok", "bad"].map((n) =>
    `<marker id="m-${id}-${n}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" style="fill:var(--${n === "req" ? "accent" : n === "ok" ? "right" : "wrong"})"/></marker>`).join("");
  el.innerHTML = `<div class="anim-head"><span class="n"></span><span class="t"></span></div>
    <div class="say" aria-live="polite"></div>
    <div class="stage"><svg class="wires" aria-hidden="true"><defs>${markers}</defs><g></g></svg>
      ${Object.keys(S.layout.at).map((n) => `<div class="node gone" data-id="${n}"><div class="box"></div><div class="tags"></div></div>`).join("")}</div>
    <div class="ledger"></div>
    <div class="punch"></div>
    <div class="anim-bar"><button class="btn quiet back" type="button">← Back</button><button class="btn primary next" type="button">Next →</button><button class="btn quiet replay" type="button">Replay</button><span class="dots"></span></div>`;
  const P: Live = { ...S, id, el, stage: one(".stage", el), at: 0, run: 0, state: null, grid: S.layout, first: {}, seen: {}, shownLedger: [] };
  for (const st of P.steps) for (const f of st.frames) {
    if (f.s && st.say && f.s.say === undefined) f.s.say = st.say;
    for (const [n, look] of Object.entries(f.s?.n || {})) P.first[n] ??= { ...look, enter: false };
  }
  one(".next", el).onclick = () => { if (P.at < P.steps.length - 1) play(P, P.at + 1); };
  one(".back", el).onclick = () => { if (P.at > 0) play(P, P.at - 1); };
  one(".replay", el).onclick = () => play(P, P.at);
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
  const src = narrow() && look.narrow ? look.narrow : look.code || "";
  return `${hd}<pre class="${look.focus ? "focus" : ""}">${codeHtml(src, { reveal: opt.reveal ?? Infinity })}</pre>`;
}
const boxClass = (look: Look | undefined) => "box" + (look?.files !== undefined ? " disk" : "") + (look?.off ? " off" : "") + (look?.bad ? " bad" : "");
const tagsHtml = (tags: Tag[] | undefined, pop = false) => (tags || []).map(([k, t]) => `<span class="tag ${k}${pop ? " pop" : ""}">${t}</span>`).join("");

function renderNode(P: Live, id: string, look: Look | undefined, opt: { anim?: boolean; pop?: string[]; popTags?: boolean; reveal?: number } = {}) {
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
  node.className = "node" + (opt.anim && look.enter ? " enter" : "");
  one(".tags", node).innerHTML = tagsHtml(look.tags, opt.popTags);
}

function render(P: Live, S: State, { anim = false, reveal = {} as Record<string, number> } = {}) {
  const prev = P.state;
  for (const id of ids(P)) {
    const look = S.n[id], was = prev?.n[id];
    const pop: string[] = [];
    if (look?.reply && !same(look.reply, was?.reply)) pop.push("reply");
    if (look?.screen && !same(look.screen, was?.screen)) pop.push("screen");
    renderNode(P, id, look, { anim, pop: anim && prev ? pop : [], popTags: anim && !!prev && !same(look?.tags, was?.tags), reveal: reveal[id] });
  }
  one(".wires g", P.el).innerHTML = "";
  P.el.querySelectorAll(".packet").forEach((p) => p.remove());
  for (const W of S.wires || []) wire(P, W);
  /* a ledger is a table: P.head names its columns, and a row's cells fill in (and pop) as the steps reach them */
  const led = S.ledger || [], was = P.shownLedger, L = one(".ledger", P.el);
  P.shownLedger = led;
  L.style.setProperty("--cols", String(P.head ? P.head.length : 1));
  if (P.cw) L.style.setProperty("--cw", P.cw);
  if (P.pcols) L.style.setProperty("--pcols", P.pcols);
  L.innerHTML = (led.length && P.head ? `<div class="row head"><span></span>${P.head.map((h) => `<span>${h}</span>`).join("")}</div>` : "") + led.map((r, i) => {
    const cells = r.cells.map((c, j) => (c ? `<span class="tag ${c[0]}${anim && !same(c, was[i]?.cells[j]) ? " pop" : ""}">${c[1]}</span>` : `<span class="gap"></span>`)).join("");
    return `<div class="row${r.cur ? " cur" : ""}"><span>${r.text}</span>${cells}</div>`;
  }).join("");
  const pu = S.punch;
  if (!anim || !prev || !same(pu, prev.punch)) one(".punch", P.el).innerHTML = pu ? `<div class="${anim ? "pop" : ""}"><div class="big"><span>${pu[0]}</span></div>${pu[1] ? `<div class="small">${pu[1]}</div>` : ""}</div>` : "";
  /* one short line under the step's title: what this moment shows */
  const say = one(".say", P.el), line = S.say || "";
  if (say.textContent !== line) { say.textContent = line; say.classList.remove("pop"); if (anim && line) { void say.offsetWidth; say.classList.add("pop"); } }
  P.state = S;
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
function path(P: Live, dd: string, cls: string, marker?: string) {
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", dd); p.setAttribute("class", cls); p.setAttribute("pathLength", "1");
  if (marker) p.setAttribute("marker-end", `url(#m-${P.id}-${marker})`);
  one(".wires g", P.el).appendChild(p);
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
function wire(P: Live, W: Wire) {
  const D = paths(P, W);
  dock(P, path(P, D.req, "req", "req"), D.req, "req", narrow() && W.qn ? W.qn : W.q, false, D.reqSide);
  dock(P, path(P, D.res, W.look, W.look), D.res, W.look, W.r, false, D.resSide);
}
/* the label rides all the way into the box it's sent to, then a copy settles on the line */
async function travel(P: Live, my: number, dd: string, cls: string, label: string, side: string | null) {
  const p = path(P, dd, cls + " draw");
  const c = chip(P, dd, cls, label, 0, false, side);
  const opts: KeyframeAnimationOptions = { duration: study.reduceMotion() ? 10 : 950, easing: "ease-in-out", fill: "forwards" };
  p.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], opts);
  await c.animate([{ offsetDistance: "0%", opacity: 1 }, { offsetDistance: "88%", opacity: 1, offset: 0.88 }, { offsetDistance: "100%", opacity: 0 }], opts).finished.catch(() => {});
  c.remove();
  if (my !== P.run) return;
  p.setAttribute("class", cls); p.setAttribute("marker-end", `url(#m-${P.id}-${cls})`);
  dock(P, p, dd, cls, label, true, side);
}

/* ---------- playing a step: its frames in order ---------- */
async function play(P: Live, k: number) {
  const my = ++P.run;
  P.at = k; bar(P);
  const step = P.steps[k];
  one(".anim-head .n", P.el).textContent = String(k + 1).padStart(2, "0");
  one(".anim-head .t", P.el).textContent = step.title;
  P.state = null;
  let first = true;
  for (const f of step.frames) {
    if (my !== P.run) return;
    if (f.s) {
      if (!first) { await sleep(120); if (my !== P.run) return; }
      render(P, f.s, { anim: true, reveal: f.type ? { [f.type]: 0 } : {} });
      if (first) { await sleep(500); if (my !== P.run) return; }
      first = false;
      if (f.type) await typeIn(P, my, f.type, f.s.n[f.type]);
    }
    else if (f.call) await call(P, my, f.call, f.hit);
    else if (f.req) { const D = paths(P, f.req); await travel(P, my, D.req, "req", f.req.q, D.reqSide); await sleep(200); }
    else if (f.res) { const D = paths(P, f.res); await travel(P, my, D.res, f.res.look, f.res.r, D.resSide); await sleep(120); }
  }
}
async function call(P: Live, my: number, W: Wire, hit?: [string, Look] | null) {
  const D = paths(P, W);
  await travel(P, my, D.req, "req", narrow() && W.qn ? W.qn : W.q, D.reqSide);
  if (my !== P.run) return;
  if (hit) { const [id, look] = hit; boxEl(P, id).innerHTML = boxHtml(look); boxEl(P, id).className = "box" + (look.files !== undefined ? " disk" : ""); }
  await sleep(hit ? 650 : 250);
  if (my !== P.run) return;
  await travel(P, my, D.res, W.look, W.r, D.resSide);
  await sleep(150);
}
async function typeIn(P: Live, my: number, id: string, look: Look) {
  const src = narrow() && look.narrow ? look.narrow : look.code || "";
  const total = typedLength(src), by = Math.max(2, Math.round(total / 45));
  for (let n = 0; n <= total; n += by) {
    if (my !== P.run) return;
    boxEl(P, id).innerHTML = boxHtml(look, { reveal: n });
    await sleep(22);
  }
  if (my === P.run) boxEl(P, id).innerHTML = boxHtml(look);
}
function bar(P: Live) {
  one<HTMLButtonElement>(".back", P.el).disabled = P.at === 0;
  one<HTMLButtonElement>(".next", P.el).disabled = P.at === P.steps.length - 1;
  const dots = one(".dots", P.el);
  dots.innerHTML = P.steps.map((_, k) => `<button class="dot${k < P.at ? " done" : ""}" type="button" aria-current="${k === P.at}" data-k="${k}" aria-label="step ${k + 1}"></button>`).join("");
  dots.querySelectorAll<HTMLButtonElement>("button").forEach((b) => b.onclick = () => play(P, Number(b.dataset.k)));
}
const lastState = (P: Live, k: number) => [...P.steps[k].frames].reverse().find((f) => f.s)!.s!;
/* the scene's height never changes within a page: reserve the tallest step's say line, stage, table and takeaway */
function reserve(P: Live) {
  const say = one(".say", P.el), parts = [P.stage, one(".ledger", P.el), one(".punch", P.el)];
  for (const el of [say, ...parts]) el.style.minHeight = "";
  let sy = 0;
  for (const step of P.steps) for (const f of step.frames) if (f.s) { say.textContent = f.s.say || ""; sy = Math.max(sy, say.offsetHeight); }
  const tall = parts.map(() => 0);
  for (let k = 0; k < P.steps.length; k++) {
    P.state = null; render(P, lastState(P, k));
    parts.forEach((el, i) => { tall[i] = Math.max(tall[i], el.offsetHeight); });
  }
  say.style.minHeight = sy + "px";
  parts.forEach((el, i) => { el.style.minHeight = tall[i] + "px"; });
}
/* stop whatever plays and draw the current step's end */
function settle(P: Live) {
  P.run++;
  P.state = null; render(P, lastState(P, P.at));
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
    if (open) open.run++;
    open = hit;
    if (!hit) return;
    fontsIn.then(() => { if (open !== hit) return; applyLayout(hit); reserve(hit); play(hit, 0); });
  };
  api.REDRAW.add(open1);
  open1(api.currentId());
  addEventListener("resize", () => {
    if (innerWidth === width || !open) return;
    width = innerWidth;
    const P = open;
    P.stage.classList.add("resizing"); applyLayout(P);
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (open !== P) return;
      settle(P); applyLayout(P); reserve(P);
      P.stage.classList.remove("resizing");
      play(P, P.at);
    }, 150);
  });
}

/** A call from one box to another: the request's label q (qn on a phone), the reply's r, look ok or bad. */
const w = (from: string, to: string, look: string, q: string, r: string, opt: Partial<Wire> = {}): Wire => ({ from, to, look, q, r, ...opt });
export const Anim = { w, mark, added, start };
type AnimApi = typeof Anim;
declare global { var Anim: AnimApi }
globalThis.Anim = Anim;
