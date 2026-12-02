// Section 7's My Favorite Numbers app, run for real. The server is the course's Java (the scaffold with its first k
// bugs fixed, each fix the solution's own change, in bugs.txt's order), compiled and started on a free port. The page
// is the course's own, or one of the site's small pages served in its place, driven in Chrome. What a visit records is
// what the browser's tabs show: each request the page sends (method, path, form data, status, response), each red
// Console line in DevTools' own words, and the page's message line. verify.ts compares the pages against it.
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
export type NetRow = { method: string; path: string; payload: string; status: number; response: string };
export type Seen = { net: NetRow[]; console: string[]; message: string };
/** Stage k's server, its Java changed by java if given, and html served at / in place of the course's page. */
export async function serve(k = FIXES.length, opts: { java?: (src: string) => string; html?: string } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "s7-"));
  cpSync(SCAFFOLD, dir, { recursive: true });
  const { files } = stage(k);
  const port = await freePort();
  const java = (opts.java ?? ((t: string) => t))(files["numbers/FavoriteNumbersApp.java"]);
  files["numbers/FavoriteNumbersApp.java"] = java.replace("new InetSocketAddress(7070)", `new InetSocketAddress(${port})`);
  if (opts.html !== undefined) files["static/index.html"] = opts.html;
  for (const [f, t] of Object.entries(files)) writeFileSync(join(dir, f), t);
  const javac = spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", "-nowarn", "-d", ".", "mutableintset/MutableIntSet.java", "mutableintset/MutableIntSetImpl.java", "numbers/FavoriteNumbersApp.java"], { cwd: dir, encoding: "utf8" });
  if (javac.status !== 0) throw new Error(javac.stderr);
  const server = spawn("java", ["numbers.FavoriteNumbersApp"], { cwd: dir, stdio: ["ignore", "pipe", "inherit"] });
  await new Promise<void>((res) => server.stdout!.on("data", (d) => { if (String(d).includes("running")) res(); }));
  let stopped = false;
  const stop = async () => { if (stopped) return; stopped = true; server.kill(); await new Promise((res) => server.on("exit", res)); rmSync(dir, { recursive: true, force: true }); };
  return { port, stop };
}
/** A request of the check's own (not the page's), sent straight to the server: its status and body. */
export async function send(port: number, method: string, path: string, body?: string) {
  const r = await fetch(`http://localhost:${port}${path}`, { method, ...(body !== undefined ? { body, headers: { "Content-Type": "application/x-www-form-urlencoded" } } : {}) });
  return { status: r.status, response: (await r.text()).trim() };
}
/** Opens the server's page and performs acts, in order: "load", "click <id>", "fill <id> <value>", "post <path> <body>"
    (sent by the check, e.g. to put 7 in the set first), "stop" (the server goes down). Returns what the page sent, the
    Console's red lines and the message line, over all the acts. then, if given, runs on the page before it closes. */
export async function visit(browser: Browser, server: { port: number; stop: () => Promise<void> }, acts: string[], then?: (page: Page) => Promise<void>): Promise<Seen> {
  const page = await browser.newPage();
  const seen: Seen = { net: [], console: [], message: "" };
  const pending: Promise<void>[] = [];
  // Chrome asks every site for /favicon.ico, and this one has none: that 404 is not the app's
  page.on("console", (m) => { if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) seen.console.push(m.text()); });
  // an uncaught exception, as DevTools prints it: "Uncaught" or "Uncaught (in promise)", then the error's first line
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Runtime.enable");
  cdp.on("Runtime.exceptionThrown", ({ exceptionDetails: d }) => seen.console.push(`${d.text} ${(d.exception?.description ?? "").split("\n")[0]}`));
  const record = async (req: import("playwright-core").Request, failed: boolean) => {
    const u = new URL(req.url());
    if (!u.pathname.startsWith("/api/")) return;
    const r = failed ? null : await req.response();
    seen.net.push({ method: req.method(), path: u.pathname + u.search, payload: req.postData() ?? "", status: r ? r.status() : 0, response: r ? (await r.text()).trim() : `(failed) ${req.failure()?.errorText}` });
  };
  page.on("requestfinished", (req) => { pending.push(record(req, false)); });
  page.on("requestfailed", (req) => { pending.push(record(req, true)); });
  for (const act of acts) {
    const [what, a, ...rest] = act.split(" ");
    if (what === "load") await page.goto(`http://localhost:${server.port}/`, { waitUntil: "load" });
    else if (what === "click") await page.click(`#${a}`);
    else if (what === "fill") await page.fill(`#${a}`, rest.join(" "));
    else if (what === "post") await send(server.port, "POST", a, rest.join(" "));
    else if (what === "stop") await server.stop();
    else throw new Error(`unknown act ${act}`);
    await page.waitForTimeout(what === "load" || what === "click" ? 400 : 0);
  }
  await Promise.all(pending);
  seen.message = (await page.textContent("#message").catch(() => null)) ?? "";
  if (then) await then(page);
  await page.close();
  return seen;
}
/** Stage k's server (changed as opts says), one visit, then the server stops. */
export async function run(browser: Browser, k: number, acts: string[], opts: { java?: (src: string) => string; html?: string; then?: (page: Page) => Promise<void> } = {}) {
  const server = await serve(k, opts);
  try { return await visit(browser, server, acts, opts.then); } finally { await server.stop(); }
}
export async function launch() {
  const exe = [`${process.env.HOME}/.cache/ms-playwright/chromium-1208/chrome-linux64/chrome`, process.env.CHROMIUM_PATH].find((p) => p && existsSync(p));
  return chromium.launch(exe ? { executablePath: exe } : {});
}

// bun checks/cse331/w08/app.ts <page.html> [k] <act>...   one visit, printed: to see what a small page does
if (import.meta.main) {
  const [file, ...rest] = process.argv.slice(2);
  const k = /^\d$/.test(rest[0] ?? "") ? Number(rest.shift()) : FIXES.length;
  const browser = await launch();
  console.log(JSON.stringify(await run(browser, k, rest.length ? rest : ["load"], { html: file ? readFileSync(file, "utf8") : undefined }), null, 1));
  await browser.close();
}
