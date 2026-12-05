// The animated scenes' replay, shared by weeks 9 and 10 (the same block as checks/cse332/w08/verify.ts): every scene is
// on a page once; at both widths every shape is inside the picture, every value fits its box (JetBrains Mono advances
// 0.6em; Public Sans averages under 0.55em), every code line fits, both ends of every flight exist, and each step's
// words pass the narrated-arithmetic check.
import type { BoardScene, Shape } from "../../site/core/board.ts";
import { ok, sp } from "./graphs.ts";

export const v = (sh: Record<string, Shape>, id: string) => { const s = sh[id]; return s && (s.t === "cell" || s.t === "text") ? s.v ?? "" : ""; };

function fits(s: Shape, w: number, h: number, where: string) {
  const inside = (x0: number, y0: number, x1: number, y1: number) => x0 >= -1 && y0 >= -1 && x1 <= w + 1 && y1 <= h + 1;
  if (s.t === "cell") {
    const size = s.size ?? Math.min(16, s.h * 0.42);
    ok(inside(s.x, s.y, s.x + s.w, s.y + s.h), `${where}: inside the picture`);
    if (s.v) ok(s.v.length * size * 0.6 <= s.w - 2, `${where}: "${s.v}" fits its box`);
    if (s.sub) ok(s.sub.length * Math.max(9, size * 0.66) * 0.6 <= s.w - 2, `${where}: "${s.sub}" fits its box`);
  } else if (s.t === "code") {
    const size = s.size ?? 13;
    ok(inside(s.x, s.y, s.x + s.w, s.y + size * 1.55 * s.lines.length + size), `${where}: inside the picture`);
    ok(Math.max(...s.lines.map((l) => l.length)) * size * 0.6 + 12 <= s.w, `${where}: every code line fits`);
  } else if (s.t === "line") ok(inside(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.max(s.x1, s.x2), Math.max(s.y1, s.y2)), `${where}: inside the picture`);
  else {
    const size = s.size ?? 14, tw = s.v.length * size * (s.mono ? 0.6 : 0.55), x0 = s.anchor === "start" ? s.x : s.anchor === "end" ? s.x - tw : s.x - tw / 2;
    ok(inside(x0, s.y - size / 2, x0 + tw, s.y + size / 2), `${where}: "${s.v}" inside the picture`);
  }
}

export function checkScenes(Scenes: Record<string, BoardScene>, html: string, checkSay: (say: string, where: string) => void) {
  const onPage = [...html.matchAll(/<div class="scene" data-scene="([^"]+)"/g)].map((m) => m[1]).sort();
  ok(sp(onPage) === sp(Object.keys(Scenes).sort()), `every scene is on a page, once: ${sp(onPage)}`);
  for (const [name, build] of Object.entries(Scenes)) for (const narrow of [false, true]) {
    const b = build(narrow), where = `scene ${name}${narrow ? " (phone)" : ""}`;
    let before: Record<string, Shape> = {};
    b.steps.forEach((st, k) => st.frames.forEach((f, i) => {
      const at = `${where} step ${k + 1}.${i + 1}`;
      checkSay(f.s.say ?? st.say ?? "", at);
      for (const [id, s] of Object.entries(f.s.shapes)) fits(s, b.w, b.h, `${at} ${id}`);
      for (const fl of f.fly || []) ok((fl.from in before || fl.from in f.s.shapes) && (fl.to in f.s.shapes || fl.to in before), `${at}: a flight ${fl.from} → ${fl.to} has both ends`);
      before = f.s.shapes;
    }));
  }
}
