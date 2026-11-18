/* The landing page (index.html), built from courses.ts with the week overview's own pieces: rail groups, h2 per
   course, .week cards. */
import type { Week } from "./courses.ts";

const { term, courses } = window.COURSES;
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const esc = (s: string | undefined) => String(s ?? "").replace(/[&<>"]/g, (c) => ESCAPES[c]!);
const num = (w: Week) => w.id.replace(/^w0?/, "");
const isWeek = (w: Week) => /^w\d+$/.test(w.id); // other ids (cse332's "midterm") are extra pages, listed by title
document.getElementById("term")!.textContent = term;
document.getElementById("today")!.textContent = new Date().toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
const rail = document.getElementById("rail-body")!, main = document.getElementById("courses")!;
for (const c of courses) {
  const weeks = c.weeks.filter(isWeek), extras = c.weeks.filter((w) => w.posted && !isWeek(w));
  const posted = weeks.filter((w) => w.posted);
  const latest = posted[posted.length - 1];
  const from = Math.max(0, (latest ? weeks.indexOf(latest) : -1) - 2);
  rail.insertAdjacentHTML("beforeend", `<div><h2>${esc(c.name)}</h2><ul class="plain">${[...extras, ...posted.slice().reverse()]
    .map((w) => `<li><a href="${c.id}/${w.id}/">${isWeek(w) ? `Week ${num(w)}: ` : ""}${esc(w.title)}</a></li>`).join("")}</ul></div>`);
  main.insertAdjacentHTML("beforeend", `<h2>${esc(c.name)} <span class="muted">· ${esc(c.title)}</span></h2>
      <div class="week">${weeks.slice(from, from + 4).map((w) => w.posted
      ? `<a href="${c.id}/${w.id}/" class="day ${w === latest ? "today" : ""}"><span class="when">${w === latest ? "Latest" : "Week " + num(w)} · ${esc(w.dates)}</span><strong>${w === latest ? "Week " + num(w) + ": " : ""}${esc(w.title)}</strong><span>Lectures, quizzes and problems</span></a>`
      : `<a class="day later" aria-disabled="true"><span class="when">Week ${num(w)} · ${esc(w.dates)}</span><strong>Not posted yet</strong><span>Materials come in as the week goes.</span></a>`).join("")}${extras.map((w) =>
        `<a href="${c.id}/${w.id}/" class="day"><span class="when">${esc(w.dates)}</span><strong>${esc(w.title)}</strong><span>Past exams with official answers</span></a>`).join("")}</div>`);
}
rail.insertAdjacentHTML("beforeend", `<div><h2>Course websites</h2><ul class="plain">${courses.map((c) => `<li><a href="${c.home}" target="_blank" rel="noopener">${esc(c.name)}</a></li>`).join("")}</ul></div>`);
window.CourseStore.account({ rail: document.querySelector(".rail"), root: "./" });
