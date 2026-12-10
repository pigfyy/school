// One check for the whole site. bun check [course/wNN ...]   (default: every posted week in site/courses.ts)
// First it builds dist/ (tools/build.ts), the site as deployed, which it then loads, and typechecks the repo (tsc); a type error fails the check.
// For each week page, at desktop and phone size: loads with no errors and no sideways scrolling; every quick check,
// quiz question and problem accepts its own answer key; a wrong answer is not accepted; typed work and a "Not sure"
// note survive a reload.
// Answer keys themselves are checked against real code by checks/<course>/<week>/verify.ts.
import { chromium } from "playwright-core";
import type { AnswerSpec } from "../site/core/grader.ts";
import fs from "node:fs";
import { COURSES } from "../site/courses.ts";
import { buildSite, DIST } from "../tools/build.ts";
import { serve } from "../tools/serve.ts";

await buildSite();
const tsc = Bun.spawnSync(["bun", "run", "typecheck"], { stdout: "inherit", stderr: "inherit" });
if (!tsc.success) { console.log("type errors (bun run typecheck)"); process.exit(1); }

const cat = COURSES;
const weeks = process.argv.slice(2).length ? process.argv.slice(2) : cat.courses.flatMap((c) => c.weeks.filter((w) => w.posted).map((w) => `${c.id}/${w.id}`));
const exe = [`${process.env.HOME}/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome`, process.env.CHROMIUM_PATH].find((p) => p && fs.existsSync(p));
// No save API here: the check clears localStorage between passes, and a server copy would merge back in.
const server = serve({ port: 8410, root: DIST });
const browser = await chromium.launch(exe ? { executablePath: exe } : {});
let failures = 0;
const fail = (msg: string) => { failures++; console.log("  FAIL", msg); };

// In-page: answer every item with its key (or a wrong answer) and report which ones were judged right.
type Judged = [id: string, right: boolean | string];
const answerAll = (wrong: boolean): Judged[] => {
  const S = window.Study, res: Judged[] = [];
  const fire = (n: Element, ev: string) => n.dispatchEvent(new Event(ev, { bubbles: true }));
  const first = (spec: AnswerSpec) => String(spec.answer).split("|")[0] || "nothing";
  const bad = (spec: AnswerSpec) => (spec.type === "yesno" ? (first(spec) === "yes" ? "no" : "yes") : spec.type === "stream" ? (first(spec) === "stdout" ? "stderr" : "stdout") : spec.type === "bigo" && first(spec) === "1" ? "n" : "999999937");
  const pick = (node: HTMLElement, spec: AnswerSpec) => {
    const labels = [...node.querySelectorAll<HTMLElement>(".opts label")];
    const right = labels.find((l) => l.hasAttribute("data-correct") || (l.dataset.option && String(spec.answer ?? "").split("|").includes(l.dataset.option)));
    const choice = wrong ? labels.find((l) => l !== right) : right;
    if (choice) { const input = choice.querySelector("input")!; input.checked = true; fire(input, "change"); }
    return Boolean(choice);
  };
  const button = (root: HTMLElement, sel: string) => root.querySelector<HTMLButtonElement>(sel)!;
  for (const box of document.querySelectorAll<HTMLElement>(".check[data-id]:not([data-custom])")) {
    const id = box.dataset.id!;
    const spec = S.specFor(id, box), input = box.querySelector<HTMLInputElement>("input[type=text]"), btns = box.querySelector(".choice-btns");
    if (btns) { const v = wrong ? bad(spec) : first(spec); const b = btns.querySelector<HTMLButtonElement>(`[data-value="${v}"]`); if (!b) { res.push([id, `no ${v} button`]); continue; } b.click(); }
    else if (input) { input.value = wrong ? bad(spec) : first(spec); fire(input, "input"); button(box, "button.primary").click(); }
    else if (!pick(box, spec)) { res.push([id, "no option"]); continue; }
    else button(box, "button.primary").click();
    res.push([id, box.querySelector(".feedback")!.classList.contains("ok")]);
  }
  for (const li of document.querySelectorAll<HTMLElement>(".cyu[data-id]")) {
    const id = li.dataset.id!;
    const spec = S.specFor(id, li), input = li.querySelector<HTMLInputElement>(".row input[type=text]");
    if (input) { input.value = wrong ? bad(spec) : first(spec); fire(input, "input"); } else if (!pick(li, spec)) { res.push([id, "no option"]); continue; }
    button(li, ".check-btn").click();
    res.push([id, li.classList.contains("is-right")]);
  }
  for (const task of document.querySelectorAll<HTMLElement>(".task[data-id]")) {
    const id = task.dataset.id!;
    task.removeAttribute("data-hold"); // an exam question waits for its exam's Submit; the exam test below covers that
    const parts = [...task.querySelectorAll<HTMLElement>(".answer-spec")].map((sp) => ({ sp, spec: S.specFor(`${id}.${sp.dataset.part}`, sp) }));
    const auto = parts.filter((p) => p.spec.type !== "self");
    // c/n0 pairs, Java types and counterexamples have many right answers; verify.ts checks those graders.
    if (!auto.length || auto.some((p) => p.spec.type === "bound" || p.spec.type === "java" || p.spec.type === "witness")) continue;
    auto.forEach((p, i) => {
      const btns = [...p.sp.querySelectorAll<HTMLButtonElement>(".choice-btns button")];
      if (btns.length) { const b = wrong && i === 0 ? btns.find((x) => x.dataset.value !== first(p.spec)) : btns.find((x) => x.dataset.value === first(p.spec)); if (b) b.click(); return; }
      const input = p.sp.querySelector<HTMLInputElement | HTMLSelectElement>("input, select")!;
      input.value = wrong && i === 0 ? bad(p.spec) : first(p.spec);
      fire(input, "input");
    });
    button(task, ".check-btn").click();
    res.push([id, task.querySelector(".my-work > .feedback")!.classList.contains("ok")]);
  }
  return res;
};

for (const wk of weeks) {
  console.log(wk);
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("dialog", (d) => d.accept());
    await page.goto(`http://localhost:8410/${wk}/`);
    await page.waitForSelector("html[data-ready]", { timeout: 10000 }).catch(() => errors.push("page never finished loading"));
    const ids = await page.$$eval(".page", (ps) => ps.map((p) => p.id));
    for (const id of ids) {
      await page.evaluate((x) => { location.hash = x; }, id);
      await page.waitForTimeout(60);
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)) fail(`${wk}#${id} scrolls sideways at ${w}px`);
    }
    if (w === 1280) {
      const labels = await page.evaluate(() => [
        ...[...document.querySelectorAll(".choice-btns .chip, .ans-row > label")].map((n) => n.textContent).filter((t) => /<\/?code>|&(#\d+|[a-z]+);/.test(t)).map((t) => `shows markup as text: ${t}`),
        ...[...document.querySelectorAll<HTMLElement>(".answer-spec[data-options]")].flatMap((sp) => sp.dataset.options!.split(/\|(?=[\w-]+:)/).filter((o) => !o.includes("\\(")).map((o) => {
          const at = o.includes(":") ? o.indexOf(":") : o.length, v = o.slice(0, at), want = (o.slice(at + 1) || v).replace(/<\/?code>/g, "");
          const got = sp.querySelector(`.chip[data-value="${v}"]`)?.textContent;
          return got === want ? null : `${sp.closest<HTMLElement>("[data-id]")!.dataset.id}.${sp.dataset.part} button ${v} shows "${got}", not "${want}"`;
        })).filter(Boolean),
      ]);
      labels.forEach((m) => fail(`${wk}: ${m}`));
      const right = await page.evaluate(answerAll, false);
      right.filter(([, ok]) => ok !== true).forEach(([id, ok]) => fail(`${id}: its own answer key was not accepted (${ok})`));
      await page.evaluate(() => localStorage.clear());
      await page.reload(); await page.waitForSelector("html[data-ready]");
      const wrong = await page.evaluate(answerAll, true);
      wrong.filter(([, ok]) => ok === true).forEach(([id]) => fail(`${id}: a wrong answer was accepted`));
      // typed work survives a reload
      const id = await page.$eval(".task[data-id]:has(.my-work textarea.md-area)", (t) => t.dataset.id).catch(() => null);
      if (id) {
        await page.evaluate((tid) => { const t = document.querySelector<HTMLTextAreaElement>(`[data-id="${tid}"] .my-work textarea.md-area`)!; t.value = "kept after reload"; t.dispatchEvent(new Event("input")); }, id);
        await page.reload(); await page.waitForSelector("html[data-ready]");
        const kept = await page.$eval(`[data-id="${id}"] .my-work textarea.md-area`, (t: HTMLTextAreaElement) => t.value);
        if (kept !== "kept after reload") fail(`${wk}: work box not restored after reload`);
        const shown = await page.$eval(`[data-id="${id}"] .md-layer`, (l) => l.textContent);
        if (shown !== "kept after reload") fail(`${wk}: the work box's styled layer shows "${shown}", not the restored text`);
      }
      // "Not sure" and its note survive a reload and the task's Clear
      const tid = await page.$eval(".page:not([data-minutes]) .task[data-id]:has(.unsure-btn)", (t) => t.dataset.id).catch(() => null);
      if (tid) {
        await page.evaluate((x) => { location.hash = document.querySelector(`[data-id="${x}"]`)!.closest(".page")!.id; }, tid);
        await page.click(`[data-id="${tid}"] .unsure-btn`);
        await page.fill(`[data-id="${tid}"] .unsure-why`, "mixed up the two rules");
        await page.reload(); await page.waitForSelector("html[data-ready]");
        const after = await page.$eval(`[data-id="${tid}"]`, (t) => [t.querySelector(".unsure-btn")!.getAttribute("aria-pressed"), t.querySelector<HTMLTextAreaElement>(".unsure-why")!.value, t.querySelector<HTMLElement>(".unsure-box")!.hidden]);
        if (after.join() !== "true,mixed up the two rules,false") fail(`${wk}: "Not sure" not restored after reload (${after.join()})`);
      }
      // An exam's questions: a pick is not graded until Submit; Submit grades it and survives a reload; Retake holds it again
      // (for every timed whole-exam group, plus one page-submit mock). Each timed exam stays covered until Start, the
      // clock runs, Submit is at the end of its last page, and the score shows the time.
      const examChecks: { mode: "exam" | "page"; examPage: string }[] = [
        ...(await page.$$eval(`.page[data-submit="exam"]`, (ps) => {
          const seen = new Set<string>();
          return ps.filter((p) => { const k = (p as HTMLElement).dataset.exam!; if (seen.has(k)) return false; seen.add(k); return true; }).map((p) => ({ mode: "exam" as const, examPage: p.id }));
        })),
        ...(await page.$eval(`.page[data-submit="page"]`, (p) => [{ mode: "page" as const, examPage: p.id }]).catch(() => [])),
      ];
      for (const { mode, examPage } of examChecks) {
        await page.evaluate(() => localStorage.clear());
        await page.reload(); await page.waitForSelector("html[data-ready]");
        await page.evaluate((x) => { location.hash = x; }, examPage);
        const q = `#${examPage} .task[data-id]`;
        const state = () => page.$eval(q, (t) => ({ hold: t.hasAttribute("data-hold"), graded: Boolean(t.querySelector(".chip.ok, .chip.bad")), sol: getComputedStyle(t.querySelector(".sol-btn")!).display !== "none", bar: t.closest(".page")!.querySelector(".exam-bar")!.textContent }));
        const timed = mode === "exam";
        if (timed) {
          if (await page.isVisible(q)) fail(`${wk}#${examPage}: the timed exam's questions show before Start`);
          await page.click(`#${examPage} .exam-start`);
          await page.waitForTimeout(2300);
          const clock = await page.$eval(`#${examPage} .exam-clock`, (c) => c.textContent);
          if (!/^0:0[1-9] of \d+:00$/.test(clock ?? "")) fail(`${wk}#${examPage}: the exam clock did not run after Start (${clock})`);
        }
        await page.click(`${q} .choice-btns .chip`);
        const before = await state();
        if (!before.hold || before.graded || before.sol) fail(`${wk}#${examPage}: a pick on an exam question was graded or showed Solution before Submit`);
        const examKey = await page.$eval(`#${examPage}`, (p) => (p as HTMLElement).dataset.exam!);
        const submitPage = timed ? await page.$$eval(`.page[data-exam="${examKey}"]`, (ps) => ps[ps.length - 1].id) : examPage;
        if (timed && await page.$(`#${examPage} .exam-submit`)) fail(`${wk}#${examPage}: the timed exam shows Submit before its last page`);
        await page.evaluate((x) => { location.hash = x; }, submitPage);
        await page.click(`#${submitPage} .exam-submit`);
        await page.reload(); await page.waitForSelector("html[data-ready]");
        await page.evaluate((x) => { location.hash = x; }, examPage);
        const after = await state();
        if (after.hold || !after.graded || !after.sol || !(timed ? /Submitted .*right .* in 0:0\d of \d+:00/ : /Submitted .*right/).test(after.bar ?? "")) fail(`${wk}#${examPage}: after Submit and a reload the exam is not graded (${JSON.stringify(after)})`);
        await page.click(`#${examPage} .exam-retake`);
        const again = await state();
        if (!again.hold || again.graded || !(timed ? /Start the exam/ : /Exam mode/).test(again.bar ?? "")) fail(`${wk}#${examPage}: Retake did not hold the exam again (${JSON.stringify(again)})`);
      }
      console.log(`  ${right.length} items answered right and wrong; ${ids.length} pages`);
    }
    errors.forEach((e) => fail(`${wk} at ${w}px: ${e}`));
    await page.close();
  }
}
await browser.close();
server.stop();
console.log(failures ? `${failures} failure(s)` : "all good");
process.exit(failures ? 1 : 0);
