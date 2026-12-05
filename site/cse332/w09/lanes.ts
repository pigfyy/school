/* CSE 332 weeks 9 and 10 · the pieces every concurrency scene is built from (window.Cse332Lanes): shape makers, and two
   threads beside shared memory. Desktop: thread 1's code on the left, thread 2's on the right, shared fields and locks
   between them (one thread: its code on the left, the rest on the right). Phone: shared fields on top, each thread's
   code below. Each lane has a header (T1, what it calls, its locals at the right), its code, and a status line under
   the code. Week 10's page loads this file too (../w09/lanes.ts). */
import type { BFrame, Cell, Code, Fly, Line, Shape, Text, Tone } from "../../core/board.ts";
import type { Run, State } from "./sim.ts";

export type Sh = Record<string, Shape>;
const cell = (x: number, y: number, w: number, h: number, v?: string, o: Partial<Cell> = {}): Cell => ({ t: "cell", x, y, w, h, v, ...o });
const txt = (x: number, y: number, v: string, o: Partial<Text> = {}): Text => ({ t: "text", x, y, v, ...o });
const ln = (x1: number, y1: number, x2: number, y2: number, o: Partial<Line> = {}): Line => ({ t: "line", x1, y1, x2, y2, ...o });
const code = (x: number, y: number, w: number, lines: string[], o: Partial<Code> = {}): Code => ({ t: "code", x, y, w, lines, ...o });
export type FrameOpts = { say?: string; punch?: [string, string?]; fly?: Fly[]; ms?: number; hold?: number };
const fr = (shapes: Sh, o: FrameOpts = {}): BFrame => ({ s: { shapes, say: o.say, punch: o.punch }, fly: o.fly, ms: o.ms, hold: o.hold });

const TONE: Tone[] = ["s1", "s2", "amber"];
export type Lay = { W: number; H: number; narrow: boolean; cs: number; fs: number; mid: { x: number; y: number; w: number; h: number }; lanes: { x: number; y: number; w: number; codeY: number; tagY: number }[] };
function layout(narrow: boolean, n: number, lines: number, midH: number): Lay {
  const cs = narrow ? 11 : 12.5, fs = narrow ? 12 : 13, codeH = lines * cs * 1.55 + cs, head = 34, laneH = head + codeH + 26;
  if (!narrow) {
    const PW = n === 2 ? 300 : 420, xs = n === 2 ? [0, 860 - PW] : [0], H = Math.max(midH, laneH);
    const mid = n === 2 ? { x: PW + 12, y: 0, w: 860 - 2 * PW - 24, h: H } : { x: PW + 24, y: 0, w: 860 - PW - 24, h: H };
    return { W: 860, H, narrow, cs, fs, mid, lanes: xs.map((x) => ({ x, y: 0, w: PW, codeY: head, tagY: head + codeH + 13 })) };
  }
  const lanes = Array.from({ length: n }, (_, i) => { const y = midH + 14 + i * (laneH + 8); return { x: 0, y, w: 340, codeY: y + head, tagY: y + head + codeH + 13 }; });
  return { W: 340, H: midH + 14 + n * (laneH + 8) - 8, narrow, cs, fs, mid: { x: 0, y: 0, w: 340, h: midH }, lanes };
}
export type LaneView = { title: string; code: string[]; hl?: number | null; bad?: number | null; locals?: [string, string, string][]; tag?: string; tagTone?: Tone };
function lane(G: Lay, i: number, o: LaneView): Sh {
  const L = G.lanes[i], id = `t${i}`, sh: Sh = {};
  sh[`${id}n`] = cell(L.x, L.y + 2, 34, 26, `T${i + 1}`, { look: "solid", tone: TONE[i], size: 12 });
  sh[`${id}t`] = txt(L.x + 42, L.y + 15, o.title, { anchor: "start", size: G.fs, mono: true });
  (o.locals || []).forEach(([key, name, v], j) => { sh[`${id}${key}`] = cell(L.x + L.w - (j + 1) * 92 + 4, L.y + 2, 88, 26, `${name} = ${v}`, { size: 12, tone: TONE[i], look: "fill" }); });
  sh[`${id}c`] = code(L.x, L.codeY, L.w, o.code, { hl: o.hl == null ? [] : [o.hl], bad: o.bad == null ? [] : [o.bad], size: G.cs });
  if (o.tag) sh[`${id}g`] = txt(L.x, L.tagY, o.tag, { anchor: "start", size: G.fs - 1, tone: o.tagTone ?? "soft" });
  return sh;
}
/** where each thread is after k steps of a run: the line it last ran (or tried: blocked) */
function where(r: Run, k: number, n: number) {
  const at: { line: number | null; blocked: boolean }[] = Array.from({ length: n }, () => ({ line: null, blocked: false }));
  r.ran.slice(0, k).forEach((x) => { at[x.t] = { line: x.line, blocked: !!x.blocked }; });
  return at;
}
const lockText = (s: State, name: string) => { const l = s.locks[name]; return l.by === null ? "free" : `T${l.by + 1}`; };
/** frames for states k0+1 … k1 of a run */
function play(r: Run, k0: number, k1: number, paint: (k: number) => Sh, flyOf: (k: number) => Fly[] | undefined, o: { ms?: number; hold?: number; last?: FrameOpts } = {}): BFrame[] {
  const out: BFrame[] = [];
  for (let k = k0 + 1; k <= k1; k++) out.push(fr(paint(k), { fly: flyOf(k), ms: o.ms ?? 650, hold: o.hold ?? 450, ...(k === k1 ? o.last : {}) }));
  return out;
}
const num = (v: unknown) => (v === undefined || v === null ? "?" : String(v).replace("-", "−"));


export const Cse332Lanes = { cell, txt, ln, code, fr, TONE, layout, lane, where, lockText, play, num };
type LanesApi = typeof Cse332Lanes;
declare global { var Cse332Lanes: LanesApi }
globalThis.Cse332Lanes = Cse332Lanes;
