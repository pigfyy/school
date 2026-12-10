/* CSE 331 midterm tab: the exams are taken like exams.
   build.ts marks each exam page (section[data-exam], data-exam-name, data-submit) and holds every question on it
   (core's data-hold): a pick is saved to the account but not graded, and Solution stays hidden. data-submit says what
   one Submit covers: "page" (the mocks, one question page at a time) or "exam" (the real exam, all of it at once).
   Submit checks each question in its group, gives it an exam-submit event { exam: the group's key, sitting, correct }
   (correct is null when left blank), and sets examSubmitted to the sitting's time. A submitted group's questions are
   released, so they show right or wrong and Solution opens. Retake clears them, keeping "Not sure" notes and history,
   and holds them again. Each page's .exam-bar shows the group's progress and Submit, then its score and every
   earlier sitting; on a mock it also shows the whole mock's running score.
   A whole exam is also timed (data-minutes). Its pages stay covered (data-cover) until Start. Start saves a clock
   { startedAt, spent: page id -> ms } on the exam's own record (<key>-clock); time counts while one of its pages is
   open in a visible tab, and is saved every 10 seconds and when the tab is hidden. Submit sits at the end of the last
   page and files the clock as an exam-time event { exam, sitting, startedAt, spent }, so each sitting's score shows
   its total time and the time on each question. */
import type { StudyApi } from "../../core/app.ts";
import type { ExamClock, ItemRecord } from "../../core/store.ts";

/** Questions submitted together: one page of a mock, or a whole exam. key tags their exam-submit events. A whole
 *  exam has minutes, its clock's record id, and the .exam-end at the bottom of its last page that holds Submit. */
type Group = { key: string; exam: string; label: string; pages: HTMLElement[]; ids: string[]; timed: { minutes: number; clockId: string; end: HTMLElement } | null };
type Sitting = { at: string; right: Map<string, boolean | null> }; // task id -> right, wrong (false), blank (null)

const when = (iso: string) => new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
const answered = (r: ItemRecord | null) => Object.values(r?.parts ?? {}).some((p) => p.raw.trim() !== "");
const mmss = (ms: number) => { const s = Math.floor(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const sum = (spent: Record<string, number>) => Object.values(spent).reduce((a, b) => a + b, 0);
const SAVE_EVERY = 10000;

window.WEEK = {
  widgets({ $$, el, store, ITEMS, refreshCounts, toast }: StudyApi) {
    const idsOf = (page: HTMLElement) => $$(".task[data-id]", page).map((t) => t.dataset.id!);
    const qOf = (page: HTMLElement) => `Q${page.dataset.title!.match(/ Q(\d+):/)![1]}`;
    const groups: Group[] = [];
    for (const exam of new Set($$(".page[data-exam]").map((p) => p.dataset.exam!))) {
      const pages = $$(`.page[data-exam="${exam}"]`);
      if (pages[0].dataset.submit === "page") pages.forEach((page) => groups.push({ key: page.id, exam, label: qOf(page), pages: [page], ids: idsOf(page), timed: null }));
      else {
        const end = el("div", { class: "exam-end" });
        pages[pages.length - 1].querySelector(".pager")!.before(end);
        groups.push({ key: exam, exam, label: "the exam", pages, ids: pages.flatMap(idsOf), timed: { minutes: Number(pages[0].dataset.minutes), clockId: `cse331-mt-${exam}-clock`, end } });
      }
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

    /* ---------------------------------------------------------- the clock of a timed exam */
    // Time not saved yet, by page id; added to the saved clock when shown and when saved.
    const unsaved = new Map<string, number>();
    const warned = new Set<string>(); // sittings already told their time is up
    const clockOf = (g: Group): ExamClock | null => (g.timed ? store.get(g.timed.clockId)?.clock ?? null : null);
    const running = (g: Group) => current(g) === null && clockOf(g) !== null;
    const covered = (g: Group) => g.timed !== null && current(g) === null && clockOf(g) === null;
    function spentNow(g: Group) {
      const spent = { ...clockOf(g)?.spent };
      for (const p of g.pages) if (unsaved.has(p.id)) spent[p.id] = (spent[p.id] ?? 0) + unsaved.get(p.id)!;
      return spent;
    }
    // The time each sitting took, from its exam-time event.
    const timeOf = (g: Group, sitting: string) => {
      const e = g.timed && store.get(g.timed.clockId)?.events.find((x) => x.type === "exam-time" && x.sitting === sitting);
      return e ? (e.spent as Record<string, number>) : null;
    };
    function save() {
      for (const g of groups) {
        if (!g.timed || !running(g) || !g.pages.some((p) => unsaved.has(p.id))) continue;
        store.put(g.timed.clockId, "problem", { clock: { startedAt: clockOf(g)!.startedAt, spent: spentNow(g) } });
        g.pages.forEach((p) => unsaved.delete(p.id));
      }
    }
    const used = (g: Group) => `${mmss(sum(spentNow(g)))} of ${g.timed!.minutes}:00`;
    // A small clock in the corner, so the time stays in view while scrolling a long question.
    const pill = el("div", { class: "exam-pill exam-clock", "aria-hidden": "true" });
    pill.hidden = true;
    document.body.append(pill);
    function showClock(g: Group) {
      const spent = spentNow(g), over = sum(spent) >= g.timed!.minutes * 60000;
      pill.textContent = used(g);
      pill.classList.toggle("over", over);
      for (const page of g.pages) {
        for (const c of $$(".exam-clock", page)) { c.textContent = used(g); c.classList.toggle("over", over); }
        for (const h of $$(".exam-here", page)) h.textContent = `${mmss(spent[page.id] ?? 0)} on ${qOf(page)}`;
      }
      for (const c of $$(".exam-clock", g.timed!.end)) { c.textContent = used(g); c.classList.toggle("over", over); }
      const sitting = clockOf(g)!.startedAt;
      if (over && !warned.has(sitting)) {
        warned.add(sitting);
        toast(`Time's up: ${g.timed!.minutes} minutes. Finish, then submit at the end of ${qOf(g.pages[g.pages.length - 1])}.`, "info");
      }
    }
    let last = performance.now(), sinceSave = 0;
    setInterval(() => {
      const now = performance.now(), d = Math.min(now - last, 5000); // a tab asleep for a while is not exam time
      last = now;
      const page = document.querySelector<HTMLElement>(".page.is-active[data-minutes]");
      const g = page && groups.find((x) => x.pages.includes(page));
      pill.hidden = !g || !running(g);
      if (!page || !g || document.visibilityState !== "visible" || !running(g)) return;
      unsaved.set(page.id, (unsaved.get(page.id) ?? 0) + d);
      if ((sinceSave += d) >= SAVE_EVERY) { sinceSave = 0; save(); }
      showClock(g);
    }, 1000);
    const saveNow = () => { save(); store.flush(); };
    addEventListener("pagehide", saveNow);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveNow(); });

    function start(g: Group) {
      store.put(g.timed!.clockId, "problem", { clock: { startedAt: new Date().toISOString(), spent: {} } });
      paint();
      location.hash = g.pages[0].id;
    }

    /* ---------------------------------------------------------- submit and retake */
    function submit(g: Group) {
      const blank = g.ids.length - done(g);
      const examName = g.pages[0].dataset.examName!;
      const what = g.label === "the exam" ? (/^\d/.test(examName) ? `the ${examName}` : examName) : g.label;
      const time = g.timed ? `, in ${used(g)}` : "";
      if (!confirm(`Submit ${what}? You answered ${done(g)} of ${g.ids.length}${time}.${blank ? ` The ${blank} left blank count as wrong.` : ""}`)) return;
      const sitting = new Date().toISOString();
      if (g.timed) {
        save();
        store.event(g.timed.clockId, "problem", "exam-time", { exam: g.key, sitting, startedAt: clockOf(g)?.startedAt ?? null, spent: spentNow(g) });
        store.put(g.timed.clockId, "problem", { clock: null });
      }
      for (const id of g.ids) {
        taskOf(id).removeAttribute("data-hold");
        const tried = answered(store.get(id));
        if (tried) ITEMS.get(id)!.check!();
        store.event(id, "problem", "exam-submit", { exam: g.key, sitting, correct: tried ? store.get(id)?.result === "right" : null });
        store.put(id, "problem", { ...store.get(id), examSubmitted: sitting });
        ITEMS.get(id)!.restore();
      }
      paint();
      const spent = timeOf(g, sitting);
      toast(`Submitted ${g.label === "the exam" ? "the exam" : g.label}: ${right(current(g)!, g.ids)} of ${g.ids.length} right${spent ? ` in ${mmss(sum(spent))}` : ""}.`, "info");
    }

    function retake(g: Group) {
      if (!confirm(`Clear your answers to ${g.label} and take it again? Your "Not sure" notes and every past score stay.`)) return;
      for (const id of g.ids) store.clear(id);
      if (g.timed) { store.clear(g.timed.clockId); g.pages.forEach((p) => unsaved.delete(p.id)); }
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

    const submitButton = (g: Group) => {
      const btn = el("button", { class: "btn primary exam-submit", type: "button", text: g.label === "the exam" ? "Submit the exam" : `Submit ${g.label}` });
      btn.addEventListener("click", () => submit(g));
      return el("div", { class: "row" }, btn);
    };

    function bar(g: Group, page: HTMLElement) {
      const now = current(g), all = sittings(g);
      const whole = g.label === "the exam", lastQ = qOf(g.pages[g.pages.length - 1]);
      const out: (HTMLElement | null)[] = [];
      if (covered(g)) {
        const go = el("button", { class: "btn primary exam-start", type: "button", text: "Start the exam" });
        go.addEventListener("click", () => start(g));
        const examName = page.dataset.examName!;
        const heading = /^\d/.test(examName) ? `The ${examName}` : examName;
        out.push(
          el("p", {}, el("strong", { text: `${heading}, timed. ` }), `${g.pages.length} questions, ${g.timed!.minutes} minutes. Start shows the questions and starts the clock. It runs while a question page is open, and keeps your time on each question. Nothing is checked until you submit at the end of ${lastQ}.`),
          el("div", { class: "row" }, go),
        );
      } else if (!now) {
        if (g.timed) {
          out.push(el("p", {}, el("strong", { text: "Exam mode. " }), el("span", { class: "exam-clock", text: used(g) }), " · ", el("span", { class: "exam-here" }),
            ` · ${done(g)} of ${g.ids.length} answered. `, page === g.pages[g.pages.length - 1] ? "Submit is at the end of this page." : el("a", { href: `#${g.pages[g.pages.length - 1].id}`, text: `Submit is at the end of ${lastQ}.` })));
        } else {
          out.push(el("p", {}, el("strong", { text: "Exam mode. " }), `Nothing is checked until you submit this question. ${done(g)} of ${g.ids.length} answered.`), submitButton(g));
        }
      } else {
        const got = right(now, g.ids), spent = timeOf(g, now.at);
        const unsure = g.ids.filter((id) => store.get(id)?.unsure != null);
        const again = el("button", { class: "btn exam-retake", type: "button", text: whole ? "Retake the exam" : `Retake ${g.label}` });
        again.addEventListener("click", () => retake(g));
        const earlier = all.filter((s) => s.at !== now.at);
        const took = (s: Sitting) => { const t = timeOf(g, s.at); return t ? ` in ${mmss(sum(t))}` : ""; };
        out.push(
          el("p", {}, el("strong", { text: `Submitted ${when(now.at)}: ${got} of ${g.ids.length} right (${Math.round((100 * got) / g.ids.length)}%)${spent ? ` in ${mmss(sum(spent))} of ${g.timed!.minutes}:00` : ""}.` }), " Red answers are wrong; Solution explains each one."),
          whole ? el("ul", { class: "exam-scores" }, ...g.pages.map((p) => {
            const n = right(now, idsOf(p)), of = idsOf(p).length;
            return el("li", { class: n === of ? "ok" : "bad" }, el("a", { href: `#${p.id}`, text: qOf(p) }), ` ${n}/${of}${spent ? ` · ${mmss(spent[p.id] ?? 0)}` : ""}`);
          })) : null,
          unsure.length ? el("p", { text: `You marked ${unsure.length} not sure, and got ${unsure.filter((id) => now.right.get(id) === true).length} of those right.` }) : null,
          earlier.length ? el("p", { class: "exam-earlier", text: `Earlier sittings: ${earlier.map((s) => `${when(s.at)}, ${right(s, g.ids)}/${g.ids.length}${took(s)}`).join(" · ")}` }) : null,
          el("div", { class: "row" }, again),
        );
      }
      if (!whole) out.push(...mockSoFar(g.exam));
      page.querySelector(".exam-bar")!.replaceChildren(...out.filter((n) => n !== null));
    }

    // The bottom of a timed exam's last page: Submit, while the exam is running.
    function end(g: Group) {
      g.timed!.end.replaceChildren(...(running(g) ? [
        el("p", {}, el("strong", { text: "End of the exam. " }), `${done(g)} of ${g.ids.length} answered, `, el("span", { class: "exam-clock", text: used(g) }), " used."),
        submitButton(g),
      ] : []));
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
        g.pages.forEach((page) => { page.toggleAttribute("data-cover", covered(g)); bar(g, page); });
        if (g.timed) { end(g); if (running(g)) showClock(g); else pill.hidden = true; }
      }
      refreshCounts();
    }

    // Answers typed on another device arrive after boot; core restores every item then, so the exams repaint with them.
    ITEMS.set("exam-bars", { restore: paint });
    for (const page of $$(".page[data-exam]")) page.addEventListener("click", (e) => { if ((e.target as Element).closest(".choice-btns, .unsure-btn")) queueMicrotask(paint); });
    paint();
  },
};
