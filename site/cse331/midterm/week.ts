/* CSE 331 midterm tab: the exams are taken like exams.
   build.ts marks each exam page (section[data-exam], data-exam-name, data-submit) and holds every question on it
   (core's data-hold): a pick is saved to the account but not graded, and Solution stays hidden. data-submit says what
   one Submit covers: "page" (the mocks, one question page at a time) or "exam" (the real exam, all of it at once).
   Submit checks each question in its group, gives it an exam-submit event { exam: the group's key, sitting, correct }
   (correct is null when left blank), and sets examSubmitted to the sitting's time. A submitted group's questions are
   released, so they show right or wrong and Solution opens. Retake clears them, keeping "Not sure" notes and history,
   and holds them again. Each page's .exam-bar shows the group's progress and Submit, then its score and every
   earlier sitting; on a mock it also shows the whole mock's running score. */
import type { StudyApi } from "../../core/app.ts";
import type { ItemRecord } from "../../core/store.ts";

/** Questions submitted together: one page of a mock, or a whole exam. key tags their exam-submit events. */
type Group = { key: string; exam: string; label: string; pages: HTMLElement[]; ids: string[] };
type Sitting = { at: string; right: Map<string, boolean | null> }; // task id -> right, wrong (false), blank (null)

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const answered = (r: ItemRecord | null) => Object.values(r?.parts ?? {}).some((p) => p.raw.trim() !== "");

window.WEEK = {
  widgets({ $$, el, store, ITEMS, refreshCounts, toast }: StudyApi) {
    const idsOf = (page: HTMLElement) => $$(".task[data-id]", page).map((t) => t.dataset.id!);
    const qOf = (page: HTMLElement) => `Q${page.dataset.title!.match(/ Q(\d+):/)![1]}`;
    const groups: Group[] = [];
    for (const exam of new Set($$(".page[data-exam]").map((p) => p.dataset.exam!))) {
      const pages = $$(`.page[data-exam="${exam}"]`);
      if (pages[0].dataset.submit === "page") pages.forEach((page) => groups.push({ key: page.id, exam, label: qOf(page), pages: [page], ids: idsOf(page) }));
      else groups.push({ key: exam, exam, label: "the exam", pages, ids: pages.flatMap(idsOf) });
    }
    const taskOf = (id: string) => document.querySelector<HTMLElement>(`.task[data-id="${CSS.escape(id)}"]`)!;

    // Every submit of a group, newest first, read from its questions' exam-submit events.
    function sittings(g: Group): Sitting[] {
      const all = new Map<string, Sitting>();
      for (const id of g.ids) for (const e of store.get(id)?.events ?? []) {
        if (e.type !== "exam-submit" || e.exam !== g.key || typeof e.sitting !== "string") continue;
        if (!all.has(e.sitting)) all.set(e.sitting, { at: e.sitting, right: new Map() });
        all.get(e.sitting)!.right.set(id, typeof e.correct === "boolean" ? e.correct : null);
      }
      return [...all.values()].sort((a, b) => (a.at < b.at ? 1 : -1));
    }
    // The sitting a group is in now: its latest examSubmitted, or null while it is being taken.
    const current = (g: Group) => {
      const at = g.ids.map((id) => store.get(id)?.examSubmitted ?? "").sort().pop() || null;
      return at ? sittings(g).find((s) => s.at === at) ?? null : null;
    };
    const right = (s: Sitting, ids: string[]) => ids.filter((id) => s.right.get(id) === true).length;
    const done = (g: Group) => g.ids.filter((id) => answered(store.get(id))).length;

    function submit(g: Group) {
      const blank = g.ids.length - done(g);
      const what = g.label === "the exam" ? `the ${g.pages[0].dataset.examName}` : g.label;
      if (!confirm(`Submit ${what}? You answered ${done(g)} of ${g.ids.length}.${blank ? ` The ${blank} left blank count as wrong.` : ""}`)) return;
      const sitting = new Date().toISOString();
      for (const id of g.ids) {
        taskOf(id).removeAttribute("data-hold");
        const tried = answered(store.get(id));
        if (tried) ITEMS.get(id)!.check!();
        store.event(id, "problem", "exam-submit", { exam: g.key, sitting, correct: tried ? store.get(id)?.result === "right" : null });
        store.put(id, "problem", { ...store.get(id), examSubmitted: sitting });
        ITEMS.get(id)!.restore();
      }
      paint();
      toast(`Submitted ${g.label === "the exam" ? "the exam" : g.label}: ${right(current(g)!, g.ids)} of ${g.ids.length} right.`, "info");
    }

    function retake(g: Group) {
      if (!confirm(`Clear your answers to ${g.label} and take it again? Your "Not sure" notes and every past score stay.`)) return;
      for (const id of g.ids) store.clear(id);
      paint();
    }

    // On a mock, the score of every page submitted so far.
    function mockSoFar(exam: string) {
      const mine = groups.filter((g) => g.exam === exam);
      let got = 0, of = 0, submitted = 0;
      const items = mine.map((g) => {
        const s = current(g);
        if (s) { got += right(s, g.ids); of += g.ids.length; submitted++; }
        return el("li", { class: s ? (right(s, g.ids) === g.ids.length ? "ok" : "bad") : "open" }, el("a", { href: `#${g.key}`, text: g.label }), ` ${s ? `${right(s, g.ids)}/${g.ids.length}` : "–"}`);
      });
      return [el("p", { class: "exam-earlier", text: of ? `This mock so far: ${got} of ${of} right, ${submitted} of ${mine.length} questions submitted.` : "This mock so far: no question submitted yet." }), el("ul", { class: "exam-scores" }, ...items)];
    }

    function bar(g: Group, page: HTMLElement) {
      const now = current(g), all = sittings(g);
      const whole = g.label === "the exam";
      const out: (HTMLElement | null)[] = [];
      if (!now) {
        const btn = el("button", { class: "btn primary", type: "button", text: whole ? "Submit the exam" : `Submit ${g.label}` });
        btn.addEventListener("click", () => submit(g));
        out.push(
          el("p", {}, el("strong", { text: "Exam mode. " }), whole
            ? `Nothing is checked until you submit the whole exam. ${done(g)} of ${g.ids.length} questions answered across the ${g.pages.length} pages.`
            : `Nothing is checked until you submit this question. ${done(g)} of ${g.ids.length} answered.`),
          el("div", { class: "row" }, btn),
        );
      } else {
        const got = right(now, g.ids);
        const unsure = g.ids.filter((id) => store.get(id)?.unsure != null);
        const again = el("button", { class: "btn", type: "button", text: whole ? "Retake the exam" : `Retake ${g.label}` });
        again.addEventListener("click", () => retake(g));
        const earlier = all.filter((s) => s.at !== now.at);
        out.push(
          el("p", {}, el("strong", { text: `Submitted ${when(now.at)}: ${got} of ${g.ids.length} right (${Math.round((100 * got) / g.ids.length)}%).` }), " Red answers are wrong; Solution explains each one."),
          whole ? el("ul", { class: "exam-scores" }, ...g.pages.map((p) => {
            const n = right(now, idsOf(p)), of = idsOf(p).length;
            return el("li", { class: n === of ? "ok" : "bad" }, el("a", { href: `#${p.id}`, text: qOf(p) }), ` ${n}/${of}`);
          })) : null,
          unsure.length ? el("p", { text: `You marked ${unsure.length} not sure, and got ${unsure.filter((id) => now.right.get(id) === true).length} of those right.` }) : null,
          earlier.length ? el("p", { class: "exam-earlier", text: `Earlier sittings: ${earlier.map((s) => `${when(s.at)}, ${right(s, g.ids)}/${g.ids.length}`).join(" · ")}` }) : null,
          el("div", { class: "row" }, again),
        );
      }
      if (!whole) out.push(...mockSoFar(g.exam));
      page.querySelector(".exam-bar")!.replaceChildren(...out.filter((n) => n !== null));
    }

    // Hold or release every question to match the saved state, then draw each page's bar.
    function paint() {
      for (const g of groups) {
        const hold = current(g) === null;
        for (const id of g.ids) {
          const task = taskOf(id);
          if (task.hasAttribute("data-hold") === hold) continue;
          task.toggleAttribute("data-hold", hold);
          ITEMS.get(id)!.restore();
        }
        g.pages.forEach((page) => bar(g, page));
      }
      refreshCounts();
    }

    // Answers typed on another device arrive after boot; core restores every item then, so the exams repaint with them.
    ITEMS.set("exam-bars", { restore: paint });
    for (const page of $$(".page[data-exam]")) page.addEventListener("click", (e) => { if ((e.target as Element).closest(".choice-btns, .unsure-btn")) queueMicrotask(paint); });
    paint();
  },
};
