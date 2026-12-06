/* CSE 331 midterm tab: the two mock exams are taken like an exam.
   build.ts marks their pages (section[data-exam], data-exam-name) and holds every question (core's data-hold): a pick
   is saved to the account but not graded, and Solution stays hidden. Submit grades the whole exam at once. Each
   question is checked, gets an exam-submit event { exam, sitting, correct } (correct is null when left blank), and
   examSubmitted = the sitting's time. A submitted exam's questions are released, so they show right or wrong and
   Solution opens. Retake clears the answers, keeping the "Not sure" notes and the history, and holds them again.
   Each exam page's .exam-bar shows progress and Submit, then the score by question and every earlier sitting. */
import type { StudyApi } from "../../core/app.ts";
import type { ItemRecord } from "../../core/store.ts";

type Sitting = { at: string; right: Map<string, boolean | null> }; // task id -> right, wrong (false), blank (null)

window.WEEK = {
  widgets(api: StudyApi) {
    const exams = new Set(api.$$(".page[data-exam]").map((p) => p.dataset.exam!));
    exams.forEach((exam) => wireExam(api, exam));
  },
};

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const answered = (r: ItemRecord | null) => Object.values(r?.parts ?? {}).some((p) => p.raw.trim() !== "");

function wireExam({ $$, el, store, ITEMS, refreshCounts, toast }: StudyApi, exam: string) {
  const pages = $$(`.page[data-exam="${exam}"]`);
  const name = pages[0].dataset.examName!;
  const byPage = pages.map((page) => ({ page, ids: $$(".task[data-id]", page).map((t) => t.dataset.id!) }));
  const ids = byPage.flatMap((p) => p.ids);
  const taskOf = (id: string) => document.querySelector<HTMLElement>(`.task[data-id="${CSS.escape(id)}"]`)!;

  // Every submit of this exam, newest first, read from the questions' exam-submit events.
  function sittings(): Sitting[] {
    const all = new Map<string, Sitting>();
    for (const id of ids) for (const e of store.get(id)?.events ?? []) {
      if (e.type !== "exam-submit" || e.exam !== exam || typeof e.sitting !== "string") continue;
      if (!all.has(e.sitting)) all.set(e.sitting, { at: e.sitting, right: new Map() });
      all.get(e.sitting)!.right.set(id, typeof e.correct === "boolean" ? e.correct : null);
    }
    return [...all.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
  }
  // The sitting this exam is in now: the latest examSubmitted, or null while it is being taken.
  const current = () => ids.map((id) => store.get(id)?.examSubmitted ?? "").sort().pop() || null;
  const score = (s: Sitting, which = ids) => which.filter((id) => s.right.get(id) === true).length;

  function submit() {
    const done = ids.filter((id) => answered(store.get(id))).length;
    const blank = ids.length - done;
    if (!confirm(`Submit the ${name}? You answered ${done} of ${ids.length}.${blank ? ` The ${blank} left blank count as wrong.` : ""}`)) return;
    const sitting = new Date().toISOString();
    for (const id of ids) {
      taskOf(id).removeAttribute("data-hold");
      const tried = answered(store.get(id));
      if (tried) ITEMS.get(id)!.check!();
      const r = store.get(id);
      store.event(id, "problem", "exam-submit", { exam, sitting, correct: tried ? r?.result === "right" : null });
      store.put(id, "problem", { ...store.get(id), examSubmitted: sitting });
      ITEMS.get(id)!.restore();
    }
    paint();
    const s = sittings()[0];
    toast(`Submitted: ${score(s)} of ${ids.length} right.`, "info");
  }

  function retake() {
    if (!confirm(`Clear your answers to the ${name} and take it again? Your "Not sure" notes and every past score stay.`)) return;
    for (const id of ids) store.clear(id);
    paint();
  }

  // Hold or release every question to match the saved state, then draw each page's bar.
  function paint() {
    const at = current();
    for (const id of ids) {
      const task = taskOf(id);
      if (task.hasAttribute("data-hold") === (at === null)) continue;
      task.toggleAttribute("data-hold", at === null);
      ITEMS.get(id)!.restore();
    }
    const all = sittings();
    const now = at ? all.find((s) => s.at === at) ?? null : null;
    $$(`.exam-bar[data-exam="${exam}"]`).forEach((bar) => bar.replaceChildren(...(now ? results(now, all) : taking())));
    refreshCounts();
  }

  function taking() {
    const done = ids.filter((id) => answered(store.get(id))).length;
    const btn = el("button", { class: "btn primary", type: "button", text: "Submit the exam" });
    btn.addEventListener("click", submit);
    return [
      el("p", {}, el("strong", { text: "Exam mode. " }), `Nothing is checked until you submit. ${done} of ${ids.length} questions answered across the ${pages.length} pages.`),
      el("div", { class: "row" }, btn),
    ];
  }

  function results(now: Sitting, all: Sitting[]) {
    const right = score(now);
    const unsure = ids.filter((id) => store.get(id)?.unsure != null);
    const list = el("ul", { class: "exam-scores" }, ...byPage.map(({ page, ids: mine }) => {
      const n = score(now, mine);
      return el("li", { class: n === mine.length ? "ok" : "bad" }, el("a", { href: `#${page.id}`, text: `Q${pages.indexOf(page) + 1}` }), ` ${n}/${mine.length}`);
    }));
    const again = el("button", { class: "btn", type: "button", text: "Retake" });
    again.addEventListener("click", retake);
    const earlier = all.filter((s) => s !== now);
    return [
      el("p", {}, el("strong", { text: `Submitted ${when(now.at)}: ${right} of ${ids.length} right (${Math.round((100 * right) / ids.length)}%).` }), " Red answers are wrong; Solution explains each one."),
      list,
      unsure.length ? el("p", { text: `You marked ${unsure.length} not sure, and got ${unsure.filter((id) => now.right.get(id) === true).length} of those right.` }) : null,
      earlier.length ? el("p", { class: "exam-earlier", text: `Earlier sittings: ${earlier.map((s) => `${when(s.at)}, ${score(s)}/${ids.length}`).join(" · ")}` }) : null,
      el("div", { class: "row" }, again),
    ].filter((n) => n !== null);
  }

  // Answers typed on another device arrive after boot; core restores every item then, so this exam repaints with them.
  ITEMS.set(`exam:${exam}`, { restore: paint });
  for (const page of pages) page.addEventListener("click", (e) => { if ((e.target as Element).closest(".choice-btns, .unsure-btn")) queueMicrotask(paint); });
  paint();
}
