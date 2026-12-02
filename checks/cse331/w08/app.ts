// Section 7's My Favorite Numbers app, run for real: the course's scaffold with its first k bugs fixed (each fix the
// solution's own change, in bugs.txt's order), the Java server started on a free port, and the page driven in Chrome.
// What a stage records is what the browser's tabs show: each request (method, path, form data, status, response),
// each console error and uncaught exception, and the page's message line. verify.ts compares sim.ts HUNT against it.
import { spawn, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "node:net";
import { chromium, type Browser, type Page } from "playwright-core";

const SCAFFOLD = join(import.meta.dir, "../../../materials/cse331/w08/section07/code/scaffold");
const SOLUTION = join(import.meta.dir, "../../../materials/cse331/w08/section07/code/solutions");
type Fix = { file: string; from: string; to: string };
/** The six fixes, in bugs.txt's order. */
export const FIXES: Fix[][] = [
  [{ file: "static/index.js", from: "fetch('/api/addNumber', {", to: "fetch('/api/add', {" }],
  [{ file: "static/index.js", from: "const num = numberInput.value.trim();\n    if (!num) {", to: "const number = numberInput.value.trim();\n    if (!number) {" },
   { file: "static/index.js", from: "body: new URLSearchParams({num})", to: "body: new URLSearchParams({number})" },
   { file: "static/index.js", from: "showMessage('Added \"' + num + '\".');", to: "showMessage('Added \"' + number + '\".');" }],
  [{ file: "numbers/FavoriteNumbersApp.java", from: "            return;\n        }\n\n        sendJson(exchange, 200, Map.of(\"status\", \"SUCCESS\", \"set\", myFavoriteNumbers.toString()));\n    }\n\n    private void handleContains",
     to: "            return;\n        }\n\n        if (myFavoriteNumbers.remove(num)) {\n            sendJson(exchange, 200, Map.of(\"status\", \"SUCCESS\", \"set\", myFavoriteNumbers.toString()));\n        } else {\n            sendJson(exchange, 400, Map.of(\"status\", \"ERROR\", \"message\", \"Number not in the set!\"));\n        }\n    }\n\n    private void handleContains" }],
  [{ file: "static/index.js", from: "removeBtn.addEventListener('click', doRemove);\n", to: "removeBtn.addEventListener('click', doRemove);\ncontainsBtn.addEventListener('click', doContains);\n" }],
  [{ file: "static/index.js", from: "getElementById('contain-btn')", to: "getElementById('contains-btn')" }],
  [{ file: "static/index.js", from: "const resp = await fetch('/api/contains', {\n            method: 'GET',", to: "const resp = await fetch('/api/contains', {\n            method: 'POST'," }],
];
const FILES = ["static/index.js", "static/index.html", "numbers/FavoriteNumbersApp.java"];
const stripSol = (t: string) => t.replace(/^[ \t]*\/\/ SOL[^\n]*\n/gm, "").replace(/[ \t]*\/\/ SOL[^\n]*/g, "").replace(/[ \t]+$/gm, "");
/** The scaffold with the first k fixes; problems lists each fix that didn't apply exactly once. */
export function stage(k: number) {
  const files = Object.fromEntries(FILES.map((f) => [f, readFileSync(join(SCAFFOLD, f), "utf8")]));
  const problems: string[] = [];
  for (const fix of FIXES.slice(0, k).flat()) {
    const n = files[fix.file].split(fix.from).length - 1;
    if (n !== 1) problems.push(`${fix.file}: "${fix.from.slice(0, 40)}" occurs ${n} times`);
    files[fix.file] = files[fix.file].replace(fix.from, fix.to);
  }
  return { files, problems };
}
/** Whether all six fixes give the course's solution files, apart from its // SOL comments. */
export function matchesSolution() {
  const { files, problems } = stage(FIXES.length);
  return problems.length === 0 && FILES.every((f) => stripSol(files[f]) === stripSol(readFileSync(join(SOLUTION, f), "utf8")));
}

const freePort = () => new Promise<number>((res) => { const s = createServer(); s.listen(0, () => { const p = (s.address() as { port: number }).port; s.close(() => res(p)); }); });
export type Seen = { net: { method: string; path: string; payload: string; status: number; response: string }[]; console: string[]; message: string; list: string };
/** Stage k's server, compiled and started on a free port in a directory of its own. */
export async function serve(k: number) {
  const dir = mkdtempSync(join(tmpdir(), "s7-"));
  cpSync(SCAFFOLD, dir, { recursive: true });
  const { files } = stage(k);
  const port = await freePort();
  for (const [f, t] of Object.entries(files)) writeFileSync(join(dir, f), f.endsWith(".java") ? t.replace("new InetSocketAddress(7070)", `new InetSocketAddress(${port})`) : t);
  const javac = spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", "-nowarn", "-d", ".", "mutableintset/MutableIntSet.java", "mutableintset/MutableIntSetImpl.java", "numbers/FavoriteNumbersApp.java"], { cwd: dir, encoding: "utf8" });
  if (javac.status !== 0) throw new Error(javac.stderr);
  const server = spawn("java", ["numbers.FavoriteNumbersApp"], { cwd: dir, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((res) => server.stdout!.on("data", (d) => { if (String(d).includes("running")) res(); }));
  const stop = async () => { server.kill(); await new Promise((res) => server.on("exit", res)); rmSync(dir, { recursive: true, force: true }); };
  return { port, stop };
}
/** Runs stage k's app and performs acts ("load", "add 7", "remove 7", "contains 7"); returns what each act showed.
    then, if given, runs on the same page before it closes. */
export async function run(browser: Browser, k: number, acts: string[], then?: (page: Page) => Promise<void>): Promise<Seen[]> {
  const { port, stop } = await serve(k);
  const page = await browser.newPage();
  let cur: Seen = { net: [], console: [], message: "", list: "" };
  // Chrome asks every site for /favicon.ico, and this one has none: that 404 is not the app's
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) cur.console.push(m.text()); });
  page.on("pageerror", (e) => cur.console.push(`Uncaught ${e.name}: ${e.message}`));
  page.on("requestfinished", async (req) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return;
    const r = await req.response();
    cur.net.push({ method: req.method(), path: u.pathname, payload: req.postData() ?? "", status: r!.status(), response: (await r!.text()).trim() });
  });
  const seen: Seen[] = [];
  for (const act of acts) {
    cur = { net: [], console: [], message: "", list: "" };
    const [what, value] = act.split(" ");
    if (what === "load") await page.goto(`http://localhost:${port}/`, { waitUntil: "load" });
    else {
      await page.fill("#number-input", value);
      await page.click(`#${what}-btn`);
    }
    await page.waitForTimeout(400);
    cur.message = (await page.textContent("#message")) ?? "";
    cur.list = ((await page.textContent("#number-set")) ?? "").trim();
    seen.push(cur);
  }
  if (then) await then(page);
  await page.close();
  await stop();
  return seen;
}
export async function launch() {
  const exe = [`${process.env.HOME}/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome`, process.env.CHROMIUM_PATH].find((p) => p && existsSync(p));
  return chromium.launch(exe ? { executablePath: exe } : {});
}

if (import.meta.main) {
  const browser = await launch();
  console.log("all six fixes give the solution:", matchesSolution(), stage(6).problems);
  const plans: [number, string[]][] = [[0, ["load", "add 7"]], [1, ["load", "add 7"]], [2, ["load", "add 7"]], [2, ["load", "add 7", "remove 7"]], [3, ["load", "add 7", "remove 7"]], [3, ["load", "add 7", "contains 7"]], [4, ["load", "add 7", "contains 7"]], [5, ["load", "add 7", "contains 7"]], [6, ["load", "add 7", "contains 7"]], [6, ["load", "remove 8"]]];
  for (const [k, acts] of plans) console.log(k, JSON.stringify(acts), JSON.stringify(await run(browser, k, acts), null, 1));
  await browser.close();
}
