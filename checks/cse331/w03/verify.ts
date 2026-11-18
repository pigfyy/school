// Ground truth for CSE 331 week 3 (site/cse331/w03/). Compiles the lectures' Java and runs it for real.
//   1. Lecture 6's Calculator.java (the 238-line listing from the notes), the notes' copies of main with one check
//      taken out, and every other changed copy a page shows, built here from Calculator.java by the line edits in
//      calc-sim.js. The two copies that do
//      not compile must fail with the notes' error. Curated sessions run as separate processes; random sessions
//      run through CalcHarness (one JVM). stdout and status must match site/cse331/w03/calc-sim.js exactly;
//      stderr must match on the exception line and the Calculator frames (this JDK numbers java.base lines
//      differently from the notes' JDK 25).
//   2. The notes' printed runs, against the simulator.
//   3. W03.java (the methods the pages show, word for word) against site/cse331/w03/sim.js. The excerpt of main's code
//      for / and CalcStack.divide (SRC.slash) is Calculator.java's own lines.
//   4. Every claim the reasoning steppers write, by brute force over a range of states: forward steps valid and
//      strongest, backward steps exactly the weakest precondition, if steps exactly what the if rule gives.
//   5. The page's own implications and triples (li[data-domain], the forward-rule example, the triple table), and every
//      calculator run it shows.
//   6. Every answer key, from real runs or brute force, and every key grades as correct.
//   7. Every code stepper, step by step, against the Java run under the debugger (Tracer.java). The stepper that splits
//      Sum's main into jobs is checked line by line, and the split main is run against the original.
//   8. Names: a letter name (P, Q, I…) only where the same unit defines it, and one meaning all week. A quick check or
//      problem that says "line N", names a method, or says "the invariant" shows that code or states it itself. On
//      Lecture 6's pages, a unit listed in L6_SHOWS shows exactly the lines it lists, once; any other unit that names a
//      calculator method, exception or main's handling of a command shows it.
//   9. Lecture 6's code page (#l6-code) is the notes' Calculator.java, word for word, and compiles and runs the same;
//      every excerpt on a Lecture 6 page is a slice of it, every changed copy names its copy in calc-sim.js and
//      matches it line for line (kept, removed and added), and each copy is run for the answer its unit states.
// Usage: bun checks/cse331/w03/verify.ts   (java 17+; uses javac, else `java -m jdk.compiler`)
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CalcSim as C } from "../../../site/cse331/w03/calc-sim.ts";
import { W3Sim as W } from "../../../site/cse331/w03/sim.ts";
import { Grader as G } from "../../../site/core/grader.ts";
import { keys } from "../../../site/cse331/w03/keys.ts";
import type { Hoare, HoareStep, LoopLine } from "../../../site/cse331/w03/sim.ts";
/** One run of a program: what it printed to each stream and its exit status. */
type Run = { stdout: string; stderr: string; status: number | null };
import type { ClaimState } from "../../../site/cse331/w03/sim.ts";
import type { BoardStep } from "../../../site/core/content.ts";
import type { PlainRow, PlainState, PlainValue } from "../../tracer.ts";
/** A claim: its text (W.claimFn reads it) or a function of a state. */
type Claim = string | ((S: ClaimState) => unknown);
/** The values each variable ranges over. */
type Dom = Record<string, ClaimState[string][]>;

const here = dirname(fileURLToPath(import.meta.url));
const html = (() => { try { return readFileSync(join(here, "../../../site/cse331/w03/index.html"), "utf8"); } catch { return ""; } })();
// Lecture 6's pages: the code page (#l6-code) and the pages whose excerpts must be slices of it
const L6_PAGES = ["home", "l6-goals", "l6-calc", "l6-six", "l6-forget", "l6-choose", "l6-practice"];
const pageOf = (id: string) => new RegExp(`<section class="page" id="${id}"[^>]*>([\\s\\S]*?)(?=<section class="page"|</main>)`).exec(html)?.[1] ?? "";
// What each Lecture 6 unit must show, and nothing else: Calculator.java line ranges, or "<copy>:ranges" for the rows
// of a changed copy (calc-sim.js). Units: a problem or quick check by its id, "<page>:example" for a page's worked
// example, "<page>:<way>" for a row of a table, "<page>" for the rest of the page. Section 9 checks each.
const L6_SHOWS: Record<string, string[]> = {
  home: ["148-150,154,156-157"], // add's sum promise and its arithmetic
  "l6-calc:example": ["69-74,99-107,154-159"], // main's + and main's other words, and add, for 1 + then x
  "cse331-w3-l6-qc-minus-order": ["168,172-174"], // subtract's pops and subtraction
  "l6-six:precondition": ["83,86-87,177,181"],
  "l6-six:special": ["56-57,129-132"],
  "l6-six:flag": ["70-71,151-155"],
  "l6-six:wrapper": ["63-64,67,138-142"],
  "l6-six:exception": ["90-92,95,198,204"], // the throws and the catches
  "l6-six:checked": ["76-78,166-170"],
  "l6-six:example": ["89-98,196-207"], // the 1 0 / stepper: main's / and divide, whole
  "cse331-w3-l6-qc-parseint": ["99-107"],
  "l6-forget:flag": ["flag:69-71,74", "154-155"], // each row: the changed branch, and the callee's failure lines
  "l6-forget:precondition": ["precondition:82-83,86-88", "131-132,181-182"],
  "l6-forget:special-int": ["special-int:55-61", "131-132"],
  "l6-forget:exception": ["exception:89-92,98", "197-199"],
  "l6-forget:wrapper": ["wrapper:62-68", "141-142"],
  "l6-forget:checked": ["checked:75-78,81", "168"],
  "l6-forget": ["168,170,196,198,222,228"], // checked and unchecked: the signatures, throws and extends lines
  "cse331-w3-l6-qc-declared": ["checked-declared:38,75-78,81", "168,222"],
  "l6-choose": ["83,86-87,100-103"], // cheap to check first, and checking costs the work
  "l6-choose:example": ["148-150,154,156-157"],
  "cse331-w3-l6-p-runs": ["55-61,131-132,168,172-174,196,201-207"],
  "cse331-w3-l6-p-ways": ["129-131,138-141,151-154,166-168,177,179-181,222"],
  "cse331-w3-l6-qc-minus-one": ["137-141"],
  "cse331-w3-l6-p-forget": ["flag:69-71,74", "special-integer:55-61", "exception:89-92,98", "checked:75-78,81", "131-132,154-155,168,197-199,222,228"],
  "cse331-w3-l6-p-pop-exception": ["55-61,125-135,198-199,228"],
  "cse331-w3-l6-p-overflow": ["add-exact:154-159", "196,201-205"],
  "cse331-w3-l6-qc-stream": ["71-74"],
};

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
// the changed copies some check ran to get an answer a page states; section 9 requires one for every copy shown
const ranFor = new Map<string, string>();
const ranCopy = (v: string, what: string) => { ranFor.set(v, what); return v; };
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 40) console.log(`MISMATCH [${group}]:`, msg); } };

/* ---------------------------------------------------------------- compile */
const work = mkdtempSync(join(tmpdir(), "cse331-w3-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
function javac(dir: string, files: string[]) {
  const [cmd, args] = hasJavac ? ["javac", ["-d", dir, ...files]] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", "-d", dir, ...files]];
  return spawnSync(cmd, args, { encoding: "utf8", cwd: dir });
}
const calcSrc = readFileSync(join(here, "java", "Calculator.java"), "utf8").split("\n");
ok("listing", calcSrc[36] === "public class Calculator {" && calcSrc[112] === "class CalcStack {" && calcSrc[181] === "        int b = pop(); int a = pop();" && calcSrc[221] === "class StackException extends Exception {", "Calculator.java is the notes' 238-line listing");
const CP: Record<string, string> = {};
for (const [name, V] of Object.entries(C.VARIANTS)) {
  const dir = join(work, name);
  mkdirSync(dir);
  const lines = calcSrc.map((l, i) => (V.blank.includes(i + 1) ? "" : V.replace[i + 1] ?? l));
  writeFileSync(join(dir, "Calculator.java"), lines.join("\n"));
  const r = javac(dir, ["Calculator.java", join(here, "java", "CalcHarness.java")]);
  if (V.compileError) {
    const want = V.compileError.split("\n")[0];
    ok("compile", r.status !== 0 && r.stderr.includes(want), `${name} should fail to compile with "${want}"; got status ${r.status}: ${r.stderr.split("\n")[0]}`);
  } else {
    ok("compile", r.status === 0, `${name} should compile: ${r.stderr}`);
    CP[name] = dir;
  }
}
const jver = spawnSync("java", ["-version"], { encoding: "utf8" }).stderr.split("\n")[0];
console.log(`compiled ${Object.keys(C.VARIANTS).length} copies of Calculator.java with ${hasJavac ? "javac" : "java -m jdk.compiler"}; ${jver}`);

const traceKey = (s: string) => s.split("\n").filter((l: string) => l.startsWith("Exception in thread") || /at (Calculator|CalcStack)\./.test(l)).join("\n");
function sameRun(group: string, label: string, java: Run, sim: Run) {
  ok(group, java.stdout === sim.stdout && java.status === sim.status && traceKey(java.stderr) === traceKey(sim.stderr) && (java.stderr === "") === (sim.stderr === ""),
    `${label}\n  java: ${JSON.stringify(java)}\n  sim:  ${JSON.stringify({ stdout: sim.stdout, stderr: sim.stderr, status: sim.status })}`);
}
function runProcess(cp: string, input: string) {
  return new Promise<Run>((resolve) => {
    const p = spawn("java", ["-cp", cp, "Calculator"]);
    let out = "", err = "";
    p.stdout.on("data", (d) => (out += d));
    p.stderr.on("data", (d) => (err += d));
    p.on("close", (status) => resolve({ stdout: out, stderr: err, status }));
    p.stdin.on("error", () => {});
    p.stdin.end(input);
  });
}

/* ---------------------------------------------------------------- 1. curated sessions, real processes */
const CURATED = [
  "1 2 + .\nq\n", "42\n1 3 10 17\np\n+ p\n- p\n.\nq\n", "1 +\np\nx\n2 + p\nq\n", ".\nt\n+\n-\n*\n/\n1 0 /\np\nq\n",
  "2147483647 1 + p\nq\n", "1 *\n", ".\n", "1 /\n", "t\n", "1 -\n", "5 0 /\n", "", "p", "   \n\n  7   8 *  p  \n",
  "-2147483648 -1 / p\n", "-2147483648 1 - p\n", "65536 65536 * p\n", "7 -2 / p 7 2 - p\n", "+5 -0 007 p\n", "2147483648\n1x\n--1\n+\n-\nq\n",
  "1 2 q 3\np\n", "3 4 5 . t . t . t .\n", "10 3 / 10 -3 / -10 3 / p\n", "1 2 3 p q", "t 5 t\n", "4 2 * * p\n",
];
const runnable = Object.keys(CP);
await Promise.all(runnable.flatMap((v) => CURATED.map(async (input) => {
  const java = await runProcess(CP[v], input);
  sameRun("processes", `${v} on ${JSON.stringify(input)}`, java, C.run(v, input));
})));
console.log(`curated: ${CURATED.length} sessions x ${runnable.length} copies as separate processes`);

/* ---------------------------------------------------------------- 1b. random sessions, one JVM per copy */
let seed = 331;
const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const TOKENS = ["+", "-", "*", "/", ".", "t", "p", "0", "1", "2", "-1", "7", "-7", "13", "100", "2147483647", "-2147483648", "2147483648", "46341", "65536", "x", "+3", "--2", "q", "", " "];
function randomSession() {
  const lines = [];
  for (let l = 0, n = 1 + rnd(6); l < n; l++) {
    const toks = [];
    for (let k = 0, m = rnd(7); k < m; k++) { let tk = TOKENS[rnd(TOKENS.length)]; if (tk === "q" && rnd(4)) tk = "p"; toks.push(tk); }
    lines.push(toks.join(rnd(5) ? " " : "  "));
  }
  return lines.join("\n") + (rnd(3) ? "\n" : "");
}
for (const v of runnable) {
  const sessions = Array.from({ length: 1500 }, randomSession);
  const res = spawnSync("java", ["-cp", CP[v], "CalcHarness"], { input: sessions.join("\u0000"), encoding: "utf8", maxBuffer: 1 << 28 });
  const rows = res.stdout.trim().split("\n");
  ok("harness", rows.length === sessions.length, `${v}: harness returned ${rows.length} rows for ${sessions.length} sessions ${res.stderr}`);
  rows.forEach((row, i) => {
    const [o, e, s] = row.split("\t");
    const java = { stdout: Buffer.from(o, "base64").toString("utf8"), stderr: Buffer.from(e, "base64").toString("utf8"), status: Number(s) };
    sameRun("random", `${v} on ${JSON.stringify(sessions[i])}`, java, C.run(v, sessions[i]));
  });
}
console.log(`random: 1500 sessions x ${runnable.length} copies`);

/* ---------------------------------------------------------------- 2. the notes' printed runs */
const lines = (sim: ReturnType<typeof C.run>) => sim.transcript.map((x) => (x.prompt ? "" : x.typed !== undefined ? `> ${x.typed}` : x.out ?? x.err)).filter((x) => x !== "").join("\n");
const NOTES = [
  ["original", "1 2 + .\nq\n", "> 1 2 + .\n3\n> q"],
  ["original", "42\n1 3 10 17\np\n+ p\n- p\n.\nq\n", "> 42\n> 1 3 10 17\n> p\n[42 1 3 10 17]\n> + p\n[42 1 3 27]\n> - p\n[42 1 -24]\n> .\n-24\n> q"],
  ["original", "1 +\np\nx\n2 + p\nq\n", "> 1 +\nerror: need two numbers to add\n> p\n[1]\n> x\nerror: don't understand 'x'\n> 2 + p\n[3]\n> q"],
  ["original", ".\nt\n+\n-\n*\n/\n1 0 /\np\nq\n", "> .\nerror: stack is empty\n> t\nerror: stack is empty\n> +\nerror: need two numbers to add\n> -\nerror: need two numbers to subtract\n> *\nerror: need two numbers to multiply\n> /\nerror: need two numbers to divide\n> 1 0 /\nerror: cannot divide by zero\n> p\n[1 0]\n> q"],
  ["flag", "1 +\np\nq\n", "> 1 +\n> p\n[1]\n> q"],
  ["original", "2147483647 1 + p\nq\n", "> 2147483647 1 + p\n[-2147483648]\n> q"],
];
for (const [v, input, want] of NOTES) ok("notes", lines(C.run(v, input)) === want, `notes run ${v} ${JSON.stringify(input)}:\n${lines(C.run(v, input))}`);
const crash = (v: string, input: string) => C.run(v, input).stderr.trim();
ok("notes", crash("precondition", "1 *\n") === 'Exception in thread "main" java.lang.NullPointerException: Cannot invoke "java.lang.Integer.intValue()" because the return value of "CalcStack.pop()" is null\n\tat CalcStack.multiply(Calculator.java:182)\n\tat Calculator.main(Calculator.java:87)', "precondition copy's trace");
ok("notes", crash("exception", "1 /\n").endsWith("TooFewOperandsException: need two numbers to divide\n\tat CalcStack.divide(Calculator.java:198)\n\tat Calculator.main(Calculator.java:91)"), "exception copy's trace");
ok("notes", crash("checked-declared", "1 -\n").endsWith("StackException: need two numbers to subtract\n\tat CalcStack.subtract(Calculator.java:170)\n\tat Calculator.main(Calculator.java:77)"), "checked-declared copy's trace");
ok("notes", C.run("special-integer", ".\n").stdout === "> null\n> ", "special value with Integer kept prints null");

/* ---------------------------------------------------------------- 3. W03.java: the page's listings, run for real */
const wdir = join(work, "w03");
mkdirSync(wdir);
{
  const [cmd, args] = hasJavac ? ["javac", ["-g", "-d", wdir]] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", "-g", "-d", wdir]];
  const r = spawnSync(cmd, [...args, join(here, "java", "W03.java"), join(here, "java", "Tracer.java"), join(here, "java", "Calculator.java")], { encoding: "utf8" });
  if (r.status !== 0) { console.log(r.stderr); process.exit(1); }
}
const javaRun = (calls: string[]) => execFileSync("java", ["-cp", wdir, "W03"], { input: calls.join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 26 }).trimEnd().split("\n");
const java1 = (c: string) => javaRun([c])[0];
const javaSrc = readFileSync(join(here, "java", "W03.java"), "utf8");
const startLine = (name: string) => { for (const ind of ["    ", "        "]) { const i = javaSrc.indexOf(W.SRC[name as keyof typeof W.SRC].split("\n").map((l: string) => ind + l).join("\n")); if (i >= 0) return javaSrc.slice(0, i).split("\n").length; } return NaN; };
for (const name of Object.keys(W.SRC)) if (name !== "slash") ok("listings", Number.isFinite(startLine(name)), `SRC.${name} appears word for word in W03.java`);
{
  const ex = W.SRC.slash.split("\n");
  ok("listings", ex.length === W.SLASH_LINES.length && ex.every((l: string, i) => (W.SLASH_LINES[i] === null ? l === "" : l.trim() === calcSrc[W.SLASH_LINES[i] - 1].trim())), "SRC.slash is Calculator.java's lines 89-98 and 196-207");
}

const range = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const arrays = (maxLen: number, vals: number[]) => { const out: number[][] = [[]]; let layer: number[][] = [[]]; for (let n = 1; n <= maxLen; n++) { layer = layer.flatMap((a) => vals.map((v) => [...a, v])); out.push(...layer); } return out; };
const ARR = arrays(3, range(-2, 2));
const enc = (a: number[]) => (a.length ? a.join(",") : "-");
const simCall = (f: () => unknown) => { try { return String(f()); } catch (e) { return `throw ${(e as Error).message}`; } };
{
  const calls: string[] = [], sims: string[] = [];
  const add = (c: string, s: string) => { calls.push(c); sims.push(s); };
  for (const h of range(0, 3)) for (const m of range(0, 3)) for (const s of range(0, 3)) add(`seconds ${h} ${m} ${s}`, simCall(() => W.M.seconds(h, m, s)));
  for (const n of range(-5, 5)) add(`abs ${n}`, simCall(() => W.M.abs(n)));
  for (const a of range(-3, 3)) for (const b of range(-3, 3)) {
    add(`min ${a} ${b}`, simCall(() => W.M.min(a, b)));
    add(`compareChanged ${a} ${b}`, simCall(() => W.M.compareChanged(a, b)));
    if (a && b) add(`quadrant ${a} ${b}`, simCall(() => W.M.quadrant(a, b)));
  }
  for (const a of ARR) for (const name of ["sum", "sumWrongExit", "sumWrongStart", "sumSwapped"]) add(`${name} ${enc(a)}`, simCall(() => (W.M[name as keyof typeof W.M] as (a: number[]) => unknown)(a)));
  for (const a of ARR) for (const n of range(0, a.length)) for (const x of [0, 1, 2]) { const c = [...a]; add(`removeValue ${enc(a)} ${n} ${x}`, simCall(() => `${W.M.removeValue(c, n, x)} {${c.join(", ")}}`)); }
  for (const n of range(0, 8)) { add(`sumTo ${n}`, simCall(() => W.M.sumTo(n))); add(`sumToSwapped ${n}`, simCall(() => W.M.sumToSwapped(n))); }
  for (const n of range(0, 18)) add(`factorial ${n}`, simCall(() => W.M.factorial(n)));
  for (const a of ARR) for (const x of range(-2, 2)) add(`find ${enc(a)} ${x}`, simCall(() => W.M.find(a, x)));
  for (const x of range(0, 12)) for (const y of range(1, 4)) add(`quotient ${x} ${y}`, simCall(() => W.M.quotient(x, y)));
  const got = javaRun(calls);
  calls.forEach((c, i) => ok("methods", got[i] === sims[i], `${c}: Java ${got[i]}, sim.js ${sims[i]}`));
  console.log(`methods: ${calls.length} calls of W03.java match sim.js`);
}

/* ---------------------------------------------------------------- 4. the reasoning steppers, by brute force */
// Every claim a stepper writes is checked on every state of a range: forward steps are valid and strongest, backward
// steps are exactly the weakest precondition, branch and join claims are exactly what the if rule gives.
function* states(dom: Dom): Generator<ClaimState> {
  const names = Object.keys(dom), S: ClaimState = {};
  function* rec(k: number): Generator<ClaimState> { if (k === names.length) { yield { ...S }; return; } for (const v of dom[names[k]]) { S[names[k]] = v; yield* rec(k + 1); } }
  yield* rec(0);
}
const fn = (c: Claim) => (typeof c === "function" ? c : W.claimFn(c));
const findState = (dom: Dom, f: (S: ClaimState) => unknown): ClaimState | null => { for (const S of states(dom)) if (f(S)) return S; return null; };
const show = (S: ClaimState | null) => (S ? JSON.stringify(S) : "");
const implies = (dom: Dom, a: Claim, b: Claim) => findState(dom, (S: ClaimState) => fn(a)(S) && !fn(b)(S));
const equiv = (dom: Dom, a: Claim, b: Claim) => findState(dom, (S: ClaimState) => Boolean(fn(a)(S)) !== Boolean(fn(b)(S)));
const valid = (dom: Dom, pre: Claim, stmt: string, post: Claim) => findState(dom, (S: ClaimState) => fn(pre)(S) && !fn(post)(W.exec(stmt, S)));
const wpDiff = (dom: Dom, claim: Claim, stmt: string, post: Claim) => findState(dom, (S: ClaimState) => Boolean(fn(claim)(S)) !== Boolean(fn(post)(W.exec(stmt, S))));
const keyOf = (S: ClaimState, names: string[]) => names.map((n) => JSON.stringify(S[n])).join("|");
// the claim after is the strongest: within the range, it allows exactly the states the line can reach
function strongestDiff(dom: Dom, pre: Claim, stmt: string, post: Claim) {
  const names = Object.keys(dom), sets = Object.fromEntries(names.map((n) => [n, new Set(dom[n].map((v) => JSON.stringify(v)))]));
  const image = new Set<string>();
  for (const S of states(dom)) if (fn(pre)(S)) { const T = W.exec(stmt, S); if (names.every((n) => sets[n].has(JSON.stringify(T[n])))) image.add(keyOf(T, names)); }
  for (const T of states(dom)) if (Boolean(fn(post)(T)) !== image.has(keyOf(T, names))) return T;
  return null;
}
const HDOM: Record<string, Dom> = {
  secondsForward: { h: range(-1, 2), m: range(-1, 2), s: range(-1, 2), t: range(-3700, 7400) },
  secondsBackward: { h: range(-1, 2), m: range(-1, 2), s: range(-1, 2), t: range(-3700, 7400) },
  absForward: { n0: range(-6, 6), n: range(-6, 6) },
  minForward: { a: range(-4, 4), b: range(-4, 4), r: range(-4, 4) },
  absBackward: { n: range(-6, 6) },
};
let hoareClaims = 0;
// One claim, checked by the rule that made it from the claim(s) before it.
// st is a Hoare stepper's claim or a loop body's line claim; from is the claim (or, for join and ifwp, the two claims) it follows from
function checkStep(at: string, dom: Dom, src: string[], H: Pick<Hoare, "pre" | "post">, st: HoareStep | LoopLine, from: string | string[] | undefined) {
  hoareClaims++;
  ok("hoare", findState(dom, fn(st.claim)), `${at} is true in some state of the range`);
  let bad: ClaimState | null;
  switch (st.rule) {
    case "pre": ok("hoare", st.claim === (H.pre || "true"), `${at} is the precondition`); break;
    case "post": ok("hoare", st.claim === H.post, `${at} is the postcondition`); break;
    case "ghost": ok("hoare", /^(\w+) = \1(0)$/.test(st.claim), `${at} names the start value`); break;
    case "assign":
      ok("hoare", src[st.after - 1].includes(st.stmt!.replace(/^(\w+) = /, "$1 = ")), `${at}: line ${st.after} is ${st.stmt}`);
      bad = valid(dom, from as string, st.stmt!, st.claim); ok("hoare", !bad, `${at} holds after ${st.stmt} wherever the claim before held; fails from ${show(bad)}`);
      bad = strongestDiff(dom, from as string, st.stmt!, st.claim); ok("hoare", !bad, `${at} is the strongest claim after ${st.stmt}; differs at ${show(bad)}`);
      break;
    case "wp":
      ok("hoare", src[st.after].includes(st.stmt!), `${at}: line ${st.after + 1} is ${st.stmt}`);
      bad = wpDiff(dom, st.claim, st.stmt!, from as string); ok("hoare", !bad, `${at} is exactly the weakest precondition of ${st.stmt}; differs at ${show(bad)}`);
      break;
    case "enter":
      ok("hoare", src[st.after - 1].includes(`if (${st.cond})`), `${at}: line ${st.after} is if (${st.cond})`);
      bad = equiv(dom, st.claim, (S: ClaimState) => fn(from as string)(S) && fn(st.cond!)(S)); ok("hoare", !bad, `${at} is the claim before the if and ${st.cond}; differs at ${show(bad)}`);
      break;
    case "join":
      bad = equiv(dom, st.claim, (S: ClaimState) => fn((from as string[])[0])(S) || (fn((from as string[])[1])(S) && !fn(st.cond!)(S))); ok("hoare", !bad, `${at} joins the true branch with the empty false branch; differs at ${show(bad)}`);
      break;
    case "ifwp":
      ok("hoare", src[st.after].includes(`if (${st.cond})`) && src[st.after + 1].includes(st.then!), `${at}: line ${st.after + 1} is if (${st.cond}) and its true branch is ${st.then}`);
      bad = equiv(dom, st.claim, (S: ClaimState) => (fn(st.cond!)(S) && fn((from as string[])[0])(S)) || (!fn(st.cond!)(S) && fn((from as string[])[1])(S))); ok("hoare", !bad, `${at} is (b and A) or (not b and B); differs at ${show(bad)}`);
      bad = findState(dom, (S: ClaimState) => Boolean(fn(st.claim)(S)) !== Boolean(fn((from as string[])[1])(fn(st.cond!)(S) ? W.exec(st.then!, S) : S))); ok("hoare", !bad, `${at} is exactly the weakest precondition of the if for ${(from as string[])[1]}; differs at ${show(bad)}`);
      break;
    case "assign0": {
      const x = st.stmt!.split(" = ")[0];
      ok("hoare", src[st.after - 1].includes(st.stmt!) && st.ghost === `${x}0` && !new RegExp(`\\b${st.ghost}\\b`).test(from as string), `${at}: line ${st.after} is ${st.stmt}, and ${st.ghost} is new`);
      // P[x ↦ x0] and x = e[x ↦ x0]: the state before the line is this one with the ghost's value back in x
      bad = equiv(dom, st.claim, (T) => { const S = { ...T, [x]: T[st.ghost!] }; return fn(from as string)(S) && T[x] === W.exec(st.stmt!, S)[x]; });
      ok("hoare", !bad, `${at} is the forward rule with ${st.ghost} for the old ${x}; differs at ${show(bad)}`);
      break;
    }
    case "implies": bad = implies(dom, from as string, st.claim); ok("hoare", !bad, `${at} follows from the claim above it; not at ${show(bad)}`); break;
    case "above": bad = implies(dom, st.claim, from as string); ok("hoare", !bad, `${at} implies the claim below it; not at ${show(bad)}`); break;
    default: ok("hoare", false, `${at}: unknown rule ${(st as { rule: string }).rule}`);
  }
}
for (const [name, H] of Object.entries(W.HOARE)) {
  const src = W.SRC[H.src as keyof typeof W.SRC].split("\n");
  H.steps.forEach((st, k: number) => checkStep(`${name} step ${k + 1} {{ ${st.claim} }}`, HDOM[name], src, H, st, Array.isArray(st.from) ? st.from.map((i) => H.steps[i].claim) : H.steps[st.from!]?.claim));
}
{
  const H = W.HOARE, last = (n: string) => H[n].steps.at(-1)!.claim;
  ok("hoare", !implies(HDOM.secondsForward, last("secondsForward"), H.secondsForward.post), "seconds forward: the last claim implies the postcondition");
  ok("hoare", last("secondsBackward") === H.secondsBackward.pre, "seconds backward ends at the precondition");
  ok("hoare", !equiv(HDOM.absForward, last("absForward"), H.absForward.post), "abs: the last claim says exactly what the @return clause says");
  const minD = HDOM.minForward;
  ok("hoare", !equiv(minD, (S: ClaimState) => fn(last("minForward"))(S) && !fn(H.minForward.post)(S), (S: ClaimState) => fn(last("minForward"))(S) && S.b < S.a), "min: the check against the postcondition fails exactly where b < a");
  ok("hoare", java1("min 2 1") === "2", "min(2, 1) returns 2");
  const minNote = H.minForward.steps.at(-1)!.note;
  ok("hoare", /min\(2, 1\)/.test(minNote) && /when b < a/.test(minNote), "min's last note names the failing inputs");
  ok("hoare", last("absBackward") === "true" && range(-6, 6).every((n) => Number(java1(`abs ${n}`)) >= 0), "abs backward: the claim at the top is true, and abs never returns a negative number on the range");
}

// The loop rule's worked examples: each step is the check it says it is, on every state of the range, whatever value
// an element past the end of the array is taken to have.
const LDOM: Record<string, { dom: Dom; inputs: ClaimState[] }> = {
  sum: { dom: { a: ARR, i: range(-1, 4), i0: range(-1, 4), s: range(-8, 8) }, inputs: ARR.map((a) => ({ a })) },
  sumTo: { dom: { n: range(-1, 6), i: range(-1, 7), i0: range(-1, 7), s: range(-2, 28) }, inputs: range(0, 6).map((n) => ({ n })) },
};
const anyBeyond = (f: () => unknown) => [NaN, 1, -1].every((g) => { W.setBeyond(g); try { return f(); } finally { W.setBeyond(NaN); } });
for (const [name, L] of Object.entries(W.LOOP)) {
  const { dom, inputs } = LDOM[name], src = W.SRC[L.src as keyof typeof W.SRC].split("\n"), never = (f: (S: ClaimState) => unknown) => anyBeyond(() => !findState(dom, f));
  const w = src.findIndex((l: string) => l.trim() === `while (${L.cond}) {`), end = src.findIndex((l: string, i: number) => i > w && /^\s*}$/.test(l));
  ok("loop", w > 0 && end > w, `${name}: line ${w + 1} is while (${L.cond}) and line ${end + 1} closes it`);
  const init = src.slice(1, w).join(" "), body = src.slice(w + 1, end).join(" ");
  const I = L.inv, top = `(${I}) and ${L.cond}`, out = `(${I}) and not (${L.cond})`;
  for (const c of [L.before, I, top, out, L.post]) { hoareClaims++; ok("loop", findState(dom, fn(c)), `${name}: {{ ${c} }} is true in some state of the range`); }

  const atChecks = (S0: ClaimState) => { let S = W.exec(init, S0); const seen = [S]; while (fn(L.cond)(S)) { S = W.exec(body, S); seen.push(S); } return seen; };
  ok("loop", inputs.every((S0) => atChecks(S0).every((S) => fn(I)(S)) && atChecks(S0).at(-1)!.s === (W.M[L.src as keyof typeof W.M] as (...args: ClaimState[string][]) => unknown)(...Object.values(S0))), `${name}: on every input of the range, I holds at every condition check and the loop ends with the method's result`);
  const run = atChecks(L.run), runText = `i = ${run.map((S) => S.i).join(", ")} with s = ${run.map((S) => S.s).join(", ")}`;
  ok("loop", L.notes.inv.join(" ").replaceAll("`", "").includes(runText), `${name}: the invariant's note gives the run ${runText}`);

  let bad = strongestDiff(dom, L.pre, init, L.before);
  ok("loop", !bad, `${name}: {{ ${L.before} }} is exactly what ${init} gives from {{ ${L.pre} }}; differs at ${show(bad)}`);
  ok("loop", never((S: ClaimState) => fn(L.before)(S) && !fn(I)(S)), `${name} entry check: {{ ${L.before} }} implies I`);

  const bound = L.cond.replace(" < ", " <= "), step = src.findIndex((l: string) => l.trim() === "i = i + 1;") + 1;
  ok("loop", never((S: ClaimState) => fn(top)(S) && !fn(I)(W.exec(body, S))), `${name} body check: {{ I and ${L.cond} }} ${body} {{ I }}`);
  bad = findState(dom, (S: ClaimState) => fn(I)(S) && !fn(L.cond)(S) && !fn(bound)(W.exec(body, S)));
  ok("loop", bad && L.notes.body.join(" ").replaceAll("`", "").includes(`${L.cond} before line ${step} means ${bound} after it`), `${name}: the body note says ${L.cond} keeps ${bound} after line ${step}; without it, a pass from ${show(bad)} breaks ${bound}`);
  L.lines.forEach((st, k: number) => {
    ok("loop", st.after >= w + 1 && st.after <= end && (k === 0 || st.after >= L.lines[k - 1].after), `${name} line claim ${k + 1} sits in the body, in order`);
    checkStep(`${name} line claim ${k + 1} {{ ${st.claim} }}`, dom, src, L, st, st.from === "top" ? top : L.lines[st.from].claim);
  });
  ok("loop", !equiv(dom, L.lines[0].claim, top), `${name}: the first line claim is I and ${L.cond}, written out`);
  ok("loop", never((S: ClaimState) => fn(L.lines.at(-1)!.claim)(S) && !fn(I)(S)), `${name}: the last line claim implies I`);

  ok("loop", never((S: ClaimState) => fn(out)(S) && !fn(L.post)(S)), `${name} exit check: {{ I and not (${L.cond}) }} implies {{ ${L.post} }}`);
  ok("loop", never((S: ClaimState) => fn(I)(S) && !fn(L.post)(S)) === false, `${name}: I alone doesn't give the postcondition; the exit check needs not (${L.cond})`);
}
console.log(`hoare: ${hoareClaims} stepper claims checked by brute force`);

/* ---------------------------------------------------------------- 5. the page: implications, triples, runs */
const ent = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&#10;/g, "\n").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const attr = (tag: string, name: string) => { const m = new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)')`).exec(tag); return m ? ent(m[1] ?? m[2]) : undefined; };
const PDOM: Record<string, (v?: boolean) => Dom> = {
  sum: (v) => ({ a: ARR, i: range(-1, 4), s: range(-8, 8), ...(v ? { v: range(-1, 5) } : {}) }),
  sumTo: (v) => ({ n: range(-1, 6), i: range(-1, 7), s: range(-2, 28), ...(v ? { v: range(-1, 8) } : {}) }),
};
let pageChecks = 0;
for (const m of html.matchAll(/<li data-domain="[^"]*"[^>]*>/g)) {
  const tag = m[0], dom = PDOM[attr(tag, "data-domain")!](/\bv\b/.test(tag));
  pageChecks++;
  if (attr(tag, "data-body")) {
    const bad = valid(dom, attr(tag, "data-pre")!, attr(tag, "data-body")!, attr(tag, "data-post")!);
    ok("page", !bad, `{{ ${attr(tag, "data-pre")} }} ${attr(tag, "data-body")} {{ ${attr(tag, "data-post")} }} is valid; fails from ${show(bad)}`);
  } else if (attr(tag, "data-fails")) {
    const [a, b, w] = ["data-from", "data-to", "data-fails"].map((n) => attr(tag, n)!);
    const bad = equiv(dom, (S: ClaimState) => fn(a)(S) && !fn(b)(S), (S: ClaimState) => fn(a)(S) && fn(w)(S));
    ok("page", !bad && implies(dom, a, b), `${a} implies ${b} fails exactly where ${w}; differs at ${show(bad)}`);
  } else {
    const [a, b] = ["data-from", "data-to"].map((n) => attr(tag, n)!);
    const bad = implies(dom, a, b);
    ok("page", !bad, `${a} implies ${b}; not at ${show(bad)}`);
    ok("page", findState(dom, fn(a)), `${a} is true somewhere`);
  }
}
{ // the forward template filled in on seconds
  const spec = JSON.parse(ent(/data-forward='([^']*)'/.exec(html)![1]));
  const dom = { h: range(-2, 2), m: range(-2, 2), t: range(-150, 150), t0: range(-150, 150) };
  const small = { h: range(-2, 2), m: range(-2, 2), t: range(-150, 150) };
  let bad = findState(small, (S: ClaimState) => fn(spec.pre)(S) && !fn(spec.after)({ ...W.exec(spec.stmt, S), [spec.ghost]: S.t }));
  ok("page", !bad, `forward rule example: {{ ${spec.pre} }} ${spec.stmt} {{ ${spec.after} }} with ${spec.ghost} the old t; fails from ${show(bad)}`);
  bad = implies(dom, spec.after, spec.dropped);
  ok("page", !bad, `forward rule example: ${spec.after} implies ${spec.dropped}`);
  bad = findState(small, (S: ClaimState) => fn(spec.dropped)(S) && !fn(spec.after)({ ...S, t0: S.h }));
  ok("page", !bad, `forward rule example: ${spec.dropped} loses nothing but t0`);
  pageChecks += 3;
}
{ // the one-line triple and the three claims as sets
  const tag = /<div class="triple-run"[^>]*>/.exec(html)![0];
  const xs = range(Number(attr(tag, "data-from")), Number(attr(tag, "data-to")));
  const P = fn(attr(tag, "data-p")!), Q = fn(attr(tag, "data-q")!);
  const counter = xs.filter((x) => P({ x }) && !Q(W.exec(attr(tag, "data-code")!, { x })));
  ok("page", counter.length === 1 && counter[0] === 1 && W.exec(attr(tag, "data-code")!, { x: 1 }).x === 0, `#l7-triples: x = 1 is the counterexample in range, and the line makes it 0 (${counter})`);
  const claims = JSON.parse(attr(/<div class="claim-sets"[^>]*>/.exec(html)![0], "data-claims")!);
  const xd = { x: range(-20, 20) };
  for (let i = 0; i + 1 < claims.length; i++) ok("page", !implies(xd, claims[i], claims[i + 1]) && implies(xd, claims[i + 1], claims[i]), `${claims[i]} is strictly stronger than ${claims[i + 1]}`);
  const opts = { gt0: "0 < x", gt2: "2 < x" };
  ok("page", !implies(xd, opts.gt2, opts.gt0) && implies(xd, opts.gt0, opts.gt2) && keys["cse331-w3-l7-qc-stronger-x"].answer === "gt2", "quick check: 2 < x is the stronger");
  pageChecks += claims.length + 1;
}
{ // calculator runs the pages show
  const outs = (input: string, v = "original") => C.run(v, input).transcript.filter((x) => x.out !== undefined).map((x) => x.out);
  const lastOut = (input: string) => outs(input + "\n").at(-1);
  for (const m of html.matchAll(/<div class="calc" data-start='([^']*)'><\/div>/g)) {
    const r = C.run("original", JSON.parse(m[1]).join("\n") + "\n");
    ok("page", !r.stderr && r.status === 0, `calculator start ${m[1]} runs cleanly`);
  }
  ok("page", outs("1 +\np\nx\n2 + p\n").join("|") === "error: need two numbers to add|[1]|error: don't understand 'x'|[3]", "#l6-calc: the two-mistakes run");
  ok("page", outs("1 0 /\np\n").join("|") === "error: cannot divide by zero|[1 0]", "#l6-six: 1 0 / prints the message and leaves [1 0]");
  ok("page", lastOut("2147483647 1 + p") === "[-2147483648]" && html.includes('data-calc-run="2147483647 1 + p"') && html.includes('<span class="tl out">[-2147483648]</span>'), "#l6-choose and #home: the overflow run");
  ok("page", lastOut("1 2 + p") === "[3]", "#home starts with 1 2 + p");
  for (const m of html.matchAll(/<tr data-variant="([^"]+)"(?: data-input="([^"]*)")?>([\s\S]*?)<\/tr>/g)) {
    const [, v, input, row] = m, said = ent(row.replace(/<[^>]+>/g, ""));
    const r = C.run(ranCopy(v, `the forget table's ${v} row`), ent(input || "") + "\n");
    if (/javac refuses/.test(said)) ok("page", r.compileError && said.includes(r.compileError.split("\n")[0].replace(/^Calculator\.java:\d+: error: /, "")), `forget table ${v}: ${r.compileError}`);
    else if (/Stack trace/.test(said)) {
      const name = /Stack trace: (\w+)/.exec(said)![1], msg = /: (\w+: [^<]+)$/.exec(said.trim());
      ok("page", r.stderr.includes(name) && (!msg || r.stderr.includes(msg[1])), `forget table ${v}: stderr ${JSON.stringify(r.stderr.split("\n")[0])} has ${name}`);
      if (/inside multiply/.test(said)) ok("page", /at CalcStack\.multiply/.test(r.stderr.split("\n")[1]), "precondition copy crashes inside multiply");
      if (/in main/.test(said)) ok("page", /at Calculator\.main/.test(r.stderr.split("\n")[1]), "special value copy crashes in main");
    } else ok("page", !r.stderr && outs(ent(input) + "\n", v).join("|") === "[1]", `forget table ${v}: no message, p prints [1]`);
    pageChecks++;
  }
  // the variant table on #l8-ends against a run of sum
  const steps = W.trace.sum([3, 4, 5]).steps.filter((s) => s.line === "4");
  const is = steps.map((s) => Number(/i = (\d+)/.exec(s.lab)![1]));
  const row = (label: string) => [...new RegExp(`<tr><th>${label}</th>((?:<td>[^<]*</td>)+)</tr>`).exec(html)![1].matchAll(/<td>([^<]*)<\/td>/g)].map((x) => x[1]);
  ok("page", row("<code>i</code>").join() === is.join() && row("<code>a.length - i</code>").join() === is.map((i: number) => 3 - i).join(), "#l8-ends: i and a.length - i at each condition check");
}
{ // the call of abs on #l7-backward: the obligation, the usable fact, and what follows
  const spec = JSON.parse(attr(/<div data-call='[^']*'>/.exec(html)![0], "data-call")!);
  const xs = [-2147483648, -2147483647, ...range(-8, 8)];
  ok("page", xs.every((x) => fn(spec.pre)({ x }) === (-2147483647 <= x)), `call example: ${spec.pre} is abs's precondition with x for n`);
  ok("page", !implies({ x: xs }, spec.before, spec.pre), `call example: ${spec.before} implies ${spec.pre}`);
  const XD = { x: range(-8, 8), d: range(-10, 10) };
  const absOf = Object.fromEntries(range(-8, 8).map((x) => [x, Number(java1(`abs ${x}`))]));
  ok("page", !findState(XD, (S: ClaimState) => Boolean(fn(spec.post)(S)) !== (S.d === absOf[S.x as number])), `call example: ${spec.post} says exactly what abs returns`);
  const bad = implies(XD, (S: ClaimState) => fn(spec.before)(S) && fn(spec.post)(S), spec.then);
  ok("page", !bad && findState(XD, (S: ClaimState) => fn(spec.before)(S) && fn(spec.post)(S)), `call example: the claim before and the postcondition give ${spec.then}; not at ${show(bad)}`);
  pageChecks += 4;
}
{ // every "<code>input</code> prints <code>[…]</code>" on #home and #l6-choose, against the real Calculator.java
  const pages = ["home", "l6-choose"].map((id) => new RegExp(`<section class="page" id="${id}"[\\s\\S]*?</section>`).exec(html)![0]).join("\n");
  const claimsRuns = [...pages.matchAll(/<code>([^<]*)<\/code> prints <code>(\[[^<]*\])<\/code>/g)].map((m) => [ent(m[1]), m[2]]);
  ok("page", claimsRuns.length >= 6 && ["-2147483648 1 - p", "65536 65536 * p", "-2147483648 -1 / p"].every((i) => claimsRuns.filter(([x]) => x === i).length === 2), `the three other overflows are stated on #home and #l6-choose (${claimsRuns.length} runs found)`);
  ok("page", !/does this once/.test(html), "#l6-choose doesn't say the calculator overflows only once");
  for (const [input, want] of claimsRuns) {
    const java = await runProcess(CP.original, input + "\n");
    const got = java.stdout.split("> ").map((x: string) => x.trim()).filter(Boolean).at(-1);
    ok("page", got === want && java.stderr === "", `real Calculator on ${input} prints ${got}, the page says ${want}`);
    pageChecks++;
  }
}
{ // exception declarations shown in Lecture 6's problems are Calculator.java's
  for (const id of ["cse331-w3-l6-p-ways", "cse331-w3-l6-p-forget"]) {
    const task = new RegExp(`<article class="task" data-id="${id}"[\\s\\S]*?</article>`).exec(html)![0];
    const decls = [...task.matchAll(/class (\w+) extends (\w+)/g)];
    ok("page", decls.length > 0 && /superclass decides whether it is checked/.test(task), `${id} shows its exceptions' declarations and says the superclass decides`);
    for (const [, name, sup] of decls) ok("page", calcSrc.includes(`class ${name} extends ${sup} {`), `${id}: Calculator.java declares class ${name} extends ${sup}`);
    for (const name of new Set([...task.matchAll(/\b(\w+Exception)\b/g)].map((m) => m[1]).filter((n) => calcSrc.some((l) => l.startsWith(`class ${n} `))))) ok("page", decls.some((d) => d[1] === name), `${id} mentions ${name} and shows its declaration`);
    pageChecks++;
  }
}
console.log(`page: ${pageChecks} implications, triples and runs`);

/* ---------------------------------------------------------------- 6. answer keys */
const optText = (id: string, opt: string) => {
  const [tid, part] = id.split(".");
  const at = html.indexOf(`data-id="${tid}"`);
  const chunk = html.slice(at, html.indexOf(part ? "</article>" : "</div>\n    <div class=\"row\">", at));
  if (part) { const t = attr(new RegExp(`<div class="answer-spec" data-part="${part}"[^>]*>`).exec(chunk)![0], "data-options")!; return Object.fromEntries(t.split("|").map((o) => [o.slice(0, o.indexOf(":")), o.slice(o.indexOf(":") + 1)]))[opt]; }
  const lab = new RegExp(`<label data-option="${opt}">[\\s\\S]*?<span class="why"`).exec(chunk)![0];
  return ent(/<code>([^<]*)<\/code>/.exec(lab)![1]);
};
const key = (id: string) => { const k = keys[id]; ok("keys", k, `no key ${id}`); return k ? String(k.answer).split("|")[0] : undefined; };
const eqKey = (id: string, truth: unknown) => ok("keys", key(id) === String(truth), `${id}: key ${key(id)}, truth ${truth}`);
const yn = (b: unknown) => (b ? "yes" : "no");
// the one option whose claim passes test(claim), and the key must name it
const pickOpt = (id: string, test: (claim: string) => unknown) => {
  const k = keys[id], [tid, part] = id.split(".");
  const ids = part ? attr(new RegExp(`data-id="${tid}"[\\s\\S]*?<div class="answer-spec" data-part="${part}"[^>]*>`).exec(html)![0].match(/<div class="answer-spec"[^>]*>$/)![0], "data-options")!.split("|").map((o: string) => o.split(":")[0])
    : [...new RegExp(`data-id="${tid}"[\\s\\S]*?<\\/div>\\s*<div class="row">`).exec(html)![0].matchAll(/data-option="([^"]+)"/g)].map((x) => x[1]);
  const pass = ids.filter((o) => test(optText(id, o)));
  ok("keys", pass.length === 1 && pass[0] === k.answer, `${id}: options passing the test ${pass}, key ${k.answer}`);
};
{
  const lastOut = (input: string) => C.run("original", input + "\n").transcript.filter((x) => x.out !== undefined).at(-1)!.out;
  eqKey("cse331-w3-l6-qc-minus-order", lastOut("7 2 - p"));
  eqKey("cse331-w3-l6-p-runs.minus", lastOut("5 1 - p"));
  eqKey("cse331-w3-l6-p-runs.divide", lastOut("8 3 / p"));
  eqKey("cse331-w3-l6-p-runs.zero", lastOut("4 0 / p"));
  eqKey("cse331-w3-l6-p-runs.pop", lastOut("3 4 . . ."));
  eqKey("cse331-w3-l6-qc-parseint", /catch \(NumberFormatException e\)/.test(calcSrc.join("\n")) ? "exception" : "?");
  eqKey("cse331-w3-l6-qc-declared", yn(Boolean(CP[ranCopy("checked-declared", "cse331-w3-l6-qc-declared")])));
  eqKey("cse331-w3-l6-qc-minus-one", yn(lastOut("-1 t") !== "-1"));
  const outcome = (v: string, input: string) => { const r = C.run(ranCopy(v, "cse331-w3-l6-p-forget"), input); if (r.compileError) return "compile"; if (r.stderr) return "trace"; const o = r.transcript.filter((x) => x.out !== undefined); return o.length === 0 ? "silent" : o.at(-1)!.out === "null" ? "null" : "other"; };
  eqKey("cse331-w3-l6-p-forget.flag", outcome("flag", "1 +\n"));
  eqKey("cse331-w3-l6-p-forget.null", outcome("special-integer", ".\n"));
  eqKey("cse331-w3-l6-p-forget.divide", outcome("exception", "1 /\n"));
  eqKey("cse331-w3-l6-p-forget.subtract", outcome("checked", "1 -\n"));
  for (const [ext, part] of [["Exception", "as-is"], ["RuntimeException", "runtime"]]) {
    const dir = join(work, `checked-${part}`); mkdirSync(dir);
    writeFileSync(join(dir, "T.java"), `class FullException extends ${ext} { }\nclass T {\n    static void store(int x) throws FullException { }\n    static void caller() {\n        store(5);\n    }\n}\n`);
    eqKey(`cse331-w3-l6-p-checked.${part}`, yn(javac(dir, [join(dir, "T.java")]).status === 0));
  }
  eqKey("cse331-w3-l6-p-overflow.left", java1("overflowAdd 2147483647 1"));
  {
    const java = await runProcess(CP[ranCopy("add-exact", "cse331-w3-l6-p-overflow")], "2147483647 1 +\np\n");
    const outs = java.stdout.split("> ").map((x: string) => x.trim()).filter(Boolean);
    eqKey("cse331-w3-l6-p-overflow.left", outs.at(-1));
    ok("keys", outs[0] === "error: integer overflow", `the add-exact copy reports the overflow: ${JSON.stringify(java.stdout)}`);
  }
  ok("keys", C.run("original", "2147483647 1 + p\n").stderr === "", "add wraps silently today");

  eqKey("cse331-w3-s2-qc-exhaustive-boolean", [true, false].length);
  eqKey("cse331-w3-s2-qc-first-call", W.trace.removeValue([1, 2, 3], 0, 1).steps.filter((s) => / is true$/.test(s.mth) && s.line === "3").length);
  eqKey("cse331-w3-s2-p-arraysum.multi", W.M.sum([0, 3, 3, -1, 0]));
  const bug = (a: number[], want: number) => (java1(`arraySumBuggy ${enc(a)}`) === String(want) ? "pass" : "fail");
  eqKey("cse331-w3-s2-p-arraysum.empty", bug([], 0));
  eqKey("cse331-w3-s2-p-arraysum.single", bug([5], 5));
  eqKey("cse331-w3-s2-p-arraysum.many", bug([0, 3, 3, -1, 0], 5));
  const seq = java1("removeSeq 1,2,3").split("; ");
  ok("keys", seq.join("; ") === "0 {1, 2, 3}; 0 {1, 2, 3}; 1 {2, 2, 3}", `the section's three calls: ${seq.join("; ")}`);
  for (const [want, a] of [["0", "{1, 2, 3}"], ["0", "{1, 2, 3}"], ["1", "{2, 2, 3}"]].entries()) ok("keys", html.includes(`assertEquals(${a[0]}, removeValue(arr, ${want}, 1));\n    assertArrayEquals(new int[] ${a[1]}, arr);`), `#s2-modifies test, call with n = ${want}`);
  eqKey("cse331-w3-s2-p-coverage.first", seq[0].split(" ")[0]);
  eqKey("cse331-w3-s2-p-coverage.second", seq[1].split(" ")[0]);
  eqKey("cse331-w3-s2-p-coverage.third", seq[2].split(" ")[0]);
  eqKey("cse331-w3-s2-p-coverage.second-branch", String(1 !== 1));
  const kOf = (a: number[], n: number, x: number) => a.slice(0, n).filter((v) => v === x).length;
  eqKey("cse331-w3-s2-p-overspec.k", kOf([1, 2, 3], 1, 1));
  eqKey("cse331-w3-s2-p-overspec.index", range(1 - kOf([1, 2, 3], 1, 1), 0).join());
  ok("keys", 2 - kOf([1, 2, 3], 2, 1) === 1 && html.includes("index 1 is unspecified"), "#s2-modifies: after the third call index 1 is unspecified");
  eqKey("cse331-w3-s2-p-overspec.too-much", "yes");
  eqKey("cse331-w3-s2-p-throws.after", lastOut("/ p"));

  const XY = { x: range(-6, 6), y: range(-6, 6) };
  eqKey("cse331-w3-l7-p-valid.five", yn(!valid(XY, "true", "x = 5", "x = 5")));
  eqKey("cse331-w3-l7-p-valid.less", yn(!valid(XY, "x = 3", "y = x + 1", "0 < y")));
  eqKey("cse331-w3-l7-p-valid.any", yn(!valid(XY, "true", "y = x + 1", "y = 4")));
  eqKey("cse331-w3-l7-p-valid.false", yn(!valid(XY, "false", "x = 0", "x = 1")));
  for (const x of range(-10, 10)) ok("keys", (G.grade(keys["cse331-w3-l7-p-valid.witness"], String(x)).status === "correct") === Boolean(valid({ x: [x], y: [0] }, "true", "y = x + 1", "y = 4")), `witness x = ${x}`);
  const N = { n: range(-10, 110) };
  pickOpt("cse331-w3-l7-p-plus-three.forward", (c: string) => !strongestDiff(N, "1 <= n and n <= 100", "n = n + 3", c));
  eqKey("cse331-w3-l7-p-plus-three.implies", yn(!implies(N, "4 <= n and n <= 103", "10 <= n * n")));
  pickOpt("cse331-w3-l7-p-plus-three.backward", (c: string) => !wpDiff(N, c, "n = n + 3", "10 <= n * n"));
  {
    const H = { h: range(-3, 3) }, secPre = "0 <= h and 0 <= 30 and 0 <= 0";
    eqKey("cse331-w3-l7-p-call.keeps", yn(!implies(H, "h <= 2", secPre)));
    ok("keys", !implies(H, "0 <= h", secPre), "with 0 <= h before it, the call of seconds keeps its precondition");
    const sec = Object.fromEntries(range(0, 3).map((h) => [h, Number(java1(`seconds ${h} 30 0`))]));
    const HT = { h: range(0, 3), t: [...new Set(Object.values(sec).flatMap((t) => [t - 1, t, t + 1])), 0, 1800] };
    pickOpt("cse331-w3-l7-p-call.after", (c: string) => { try { return !findState(HT, (S: ClaimState) => Boolean(fn(c)(S)) !== (S.t === sec[S.h as number])); } catch { return false; } });
  }
  eqKey("cse331-w3-l7-p-plus-three.valid", yn(!valid(N, "1 <= n and n <= 100", "n = n + 3", "10 <= n * n")));
  const HMS = { h: range(0, 2), m: [0, 1, 59, 60, 61, 90], s: [0, 1, 59, 60], t: [0] };
  const body = "t = h; t = t * 60 + m; t = t * 60 + s";
  pickOpt("cse331-w3-l7-p-under-hour.top", (c: string) => !wpDiff(HMS, c, body, "t < 3600"));
  const hs = new Set([...states(HMS)].filter((S) => fn("t < 3600")(W.exec(body, S))).map((S) => S.h));
  eqKey("cse331-w3-l7-p-under-hour.h", [...hs].join());
  eqKey("cse331-w3-l7-p-under-hour.a", yn(Number(java1("seconds 0 59 59")) < 3600));
  eqKey("cse331-w3-l7-p-under-hour.b", yn(Number(java1("seconds 0 90 0")) < 3600));
  const AB = { a: range(-4, 4), b: range(-4, 4), r: range(-4, 4) };
  pickOpt("cse331-w3-l7-p-compare.after-first", (c: string) => !equiv(AB, c, "not (a <= b)"));
  eqKey("cse331-w3-l7-p-compare.reach", yn(findState(AB, fn("not (a <= b) and a = b"))));
  eqKey("cse331-w3-l7-p-compare.call", java1("compareChanged 3 3"));
  const qs = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => Number(java1(`quadrant ${x} ${y}`)));
  qs.forEach((q, i) => eqKey(`cse331-w3-l7-p-quadrant.q${i + 1}`, q));
  eqKey("cse331-w3-l7-p-quadrant.wrong", qs.map((q, i) => (q === i + 1 ? null : i + 1)).filter(Boolean).join());
  for (const x of [-3, -1, 1, 3]) for (const y of [-3, -1, 1, 3]) ok("keys", Number(java1(`quadrant ${x} ${y}`)) === qs[(x > 0 ? (y > 0 ? 0 : 3) : y > 0 ? 1 : 2)], `quadrant(${x}, ${y}) takes its quadrant's path`);
  pickOpt("cse331-w3-l7-p-min-repair.top-else", (c: string) => !equiv(AB, c, "r = a and not (a <= b)"));
  pickOpt("cse331-w3-l7-p-min-repair.end-else", (c: string) => !strongestDiff(AB, "r = a and b < a", "r = b", c));
  {
    const X = { x: range(-10, 12) }, after = (S: ClaimState) => ((S.x as number) < 3 ? W.exec("x = x + 5", S) : S);
    ok("keys", html.includes("if (x &lt; 3) {\n    x = x + 5;\n}\n{{ 5 &lt;= x }}"), "the backward-if problem shows if (x < 3) { x = x + 5; } and 5 <= x");
    pickOpt("cse331-w3-l7-p-if-backward.wp", (c: string) => !findState(X, (S: ClaimState) => Boolean(fn(c)(S)) !== fn("5 <= x")(after(S))));
    const wp = optText("cse331-w3-l7-p-if-backward.wp", keys["cse331-w3-l7-p-if-backward.wp"].answer!);
    eqKey("cse331-w3-l7-p-if-backward.four", yn(fn(wp)({ x: 4 })));
    ok("keys", fn(wp)({ x: 4 }) === fn("5 <= x")(after({ x: 4 })), "from x = 4 the run agrees with the claim");
  }
  eqKey("cse331-w3-l7-p-min-repair.meets", yn(range(-3, 3).every((a) => range(-3, 3).every((b) => Number(java1(`minRepaired ${a} ${b}`)) === Math.min(a, b)))));
  pickOpt("cse331-w3-l7-qc-forward-old-value", (c: string) => !strongestDiff({ x: range(-12, 12), y: range(-7, 7) }, "0 <= y and x = 2 * y", "y = y + 1", c));
  pickOpt("cse331-w3-l7-qc-wp-double", (c: string) => !wpDiff({ x: range(-20, 20) }, c, "x = x * 2", "x < 10"));
  pickOpt("cse331-w3-l7-qc-after-return", (c: string) => !equiv(AB, c, "true and not (a < b)"));
  pickOpt("cse331-w3-l7-qc-min-counterexample", (c: string) => { const [a, b] = /min\((-?\d+), (-?\d+)\)/.exec(c)!.slice(1).map(Number); return Number(java1(`min ${a} ${b}`)) !== Math.min(a, b); });

  const sumInv = "0 <= i and i <= a.length and s = a[0] + ... + a[i - 1]", sumPost = "s = a[0] + ... + a[a.length - 1]";
  // A check passes only if no state breaks it, whatever value an element past the end of the array is taken to have:
  // the notation a[0] + ... + a[i - 1] says nothing about such an element.
  const loop = (dom: Dom, { pre = "true", init, inv, cond, body: b, post }: { pre?: string; init: string; inv: string; cond: string; body: string; post: string }) => {
    const none = (f: (S: ClaimState) => unknown) => [NaN, 1, -1].every((g) => { W.setBeyond(g); const S = findState(dom, f); W.setBeyond(NaN); return !S; });
    return {
      entry: none((S: ClaimState) => fn(pre)(S) && !fn(inv)(W.exec(init, S))),
      body: none((S: ClaimState) => fn(inv)(S) && fn(cond)(S) && !fn(inv)(W.exec(b, S))),
      exit: none((S: ClaimState) => fn(inv)(S) && !fn(cond)(S) && !fn(post)(S)),
    };
  };
  const failing = (r: Record<string, boolean>) => Object.keys(r).filter((k) => !r[k]).join();
  const SUM = { init: "s = 0; i = 0", inv: sumInv, cond: "i < a.length", body: "s = s + a[i]; i = i + 1", post: sumPost };
  ok("keys", failing(loop(PDOM.sum(), SUM)) === "", "sum passes all three checks");
  eqKey("cse331-w3-l8-qc-s-at-check", /s = (-?\d+)/.exec(W.trace.sum([2, 6, 1]).steps.find((s) => s.line === "4" && /i = 2,/.test(s.lab))!.lab)![1]);
  eqKey("cse331-w3-l8-qc-too-weak", failing(loop(PDOM.sum(), { ...SUM, inv: "0 <= i and s = a[0] + ... + a[i - 1]" })));
  eqKey("cse331-w3-l8-qc-empty-misses", yn(java1("sumWrongExit -") !== java1("sum -")));
  ok("keys", failing(loop(PDOM.sum(), { ...SUM, cond: "i < a.length - 1" })) === "exit", "the wrong exit fails only the exit check");
  ok("keys", java1("sumWrongExit 3,4,5") === "7", "the wrong exit returns 7 on {3, 4, 5}");
  const strong = { ...SUM, inv: `${sumInv} and 0 < a.length` };
  ok("keys", failing(loop(PDOM.sum(), strong)) === "entry" && [...states(PDOM.sum())].filter((S) => !fn(strong.inv)(W.exec(strong.init, S))).every((S) => (S.a as number[]).length === 0), "too strong: only the entry check fails, only on the empty array");
  eqKey("cse331-w3-l8-qc-too-strong", "empty");
  const Qd = { x: range(0, 9), y: range(1, 4), q: range(-1, 10), r: range(-1, 10), v: range(-1, 10) };
  const qInv = "q * y + r = x and 0 <= r";
  const isVariant = (e: string) => !findState(Qd, (S: ClaimState) => fn(qInv)(S) && !(fn(`0 <= ${e}`)(S))) && !valid(Qd, `${qInv} and y <= r and v = ${e}`, "q = q + 1; r = r - y", `${e} < v`);
  pickOpt("cse331-w3-l8-qc-variant-r", (c) => isVariant(c));
  ok("keys", failing(loop(Qd, { pre: "0 <= x and 0 < y", init: "q = 0; r = x", inv: qInv, cond: "y <= r", body: "q = q + 1; r = r - y", post: "q * y <= x and x < (q + 1) * y" })) === "", "quotient passes all three checks");
  eqKey("cse331-w3-l8-p-copies.start-check", failing(loop(PDOM.sum(), { ...SUM, init: "s = 0; i = 1" })));
  eqKey("cse331-w3-l8-p-copies.start-run", java1("sumWrongStart 3,4,5"));
  eqKey("cse331-w3-l8-p-copies.swap-check", failing(loop(PDOM.sum(), { ...SUM, body: "i = i + 1; s = s + a[i]" })));
  eqKey("cse331-w3-l8-p-copies.swap-run", java1("sumSwapped 3,4,5") === "throw ArrayIndexOutOfBoundsException" ? "throws" : java1("sumSwapped 3,4,5"));
  const SUMTO = { pre: "0 <= n", init: "s = 0; i = 0", inv: "0 <= i and i <= n and s = 1 + ... + i", cond: "i < n", body: "i = i + 1; s = s + i", post: "s = 1 + ... + n" };
  ok("keys", failing(loop(PDOM.sumTo(), SUMTO)) === "", "sumTo passes all three checks");
  eqKey("cse331-w3-l8-p-sumto-swapped.check", failing(loop(PDOM.sumTo(), { ...SUMTO, body: "s = s + i; i = i + 1" })));
  eqKey("cse331-w3-l8-p-sumto-swapped.run", java1("sumToSwapped 4"));
  eqKey("cse331-w3-l8-p-sumto-swapped.spec", java1("sumTo 4"));
  const Fd = { n: range(0, 5), i: range(-1, 6), f: [-1, 0, 1, 2, 3, 6, 24, 120, 720], v: range(-2, 7) };
  const fInv = "0 <= i and i <= n and f = 1 * 2 * ... * i";
  const FACT = { pre: "0 <= n and n <= 20", init: "f = 1; i = 0", inv: fInv, cond: "i != n", body: "i = i + 1; f = f * i", post: "f = 1 * 2 * ... * n" };
  ok("keys", ent(html).includes(`invariant is <code>${fInv}</code>`), "factorial's invariant is stated on the page");
  ok("keys", failing(loop(Fd, FACT)) === "", "factorial passes all three checks");
  eqKey("cse331-w3-l8-p-factorial.entry", yn(loop(Fd, FACT).entry));
  pickOpt("cse331-w3-l8-p-factorial.after5", (c: string) => !strongestDiff(Fd, `${fInv} and i != n`, "i = i + 1", c));
  const fAfter5 = optText("cse331-w3-l8-p-factorial.after5", keys["cse331-w3-l8-p-factorial.after5"].answer!);
  pickOpt("cse331-w3-l8-p-factorial.after6", (c: string) => !strongestDiff(Fd, fAfter5, "f = f * i", c));
  const fAfter6 = optText("cse331-w3-l8-p-factorial.after6", keys["cse331-w3-l8-p-factorial.after6"].answer!);
  ok("keys", !implies(Fd, fAfter6, fInv), "factorial: the claim after line 6 implies the invariant");
  pickOpt("cse331-w3-l8-p-factorial.variant", (c) => !findState(Fd, (S: ClaimState) => fn(fInv)(S) && !fn(`0 <= ${c}`)(S)) && !valid(Fd, `${fInv} and i != n and v = ${c}`, FACT.body, `${c} < v`));
  ok("keys", java1("factorial 20") === "2432902008176640000" && java1("factorial 21") !== "51090942171709440000" && 2432902008176640000n <= 9223372036854775807n && 51090942171709440000n > 9223372036854775807n, "20! fits in a long, 21! wraps");
  const QUOT = { pre: "0 <= x and 0 < y", init: "q = 0; r = x", inv: qInv, cond: "y <= r", body: "q = q + 1; r = r - y", post: "q * y <= x and x < (q + 1) * y" };
  ok("keys", ent(html).includes(`invariant is <code>${qInv}</code>`) && ent(html).includes(`<code>${QUOT.post}</code>`), "quotient's invariant and postcondition are stated on the page");
  // q = q + 1 and r = r - y can be undone, so the strongest claim after is the claim before with the old value put in
  pickOpt("cse331-w3-l8-p-quotient.after5", (c: string) => !equiv(Qd, c, (S: ClaimState) => fn(`${qInv} and y <= r`)(W.exec("q = q - 1", S))) && !valid(Qd, `${qInv} and y <= r`, "q = q + 1", c));
  const qAfter5 = optText("cse331-w3-l8-p-quotient.after5", keys["cse331-w3-l8-p-quotient.after5"].answer!);
  pickOpt("cse331-w3-l8-p-quotient.after6", (c: string) => !equiv(Qd, c, (S: ClaimState) => fn(qAfter5)(W.exec("r = r + y", S))) && !valid(Qd, qAfter5, "r = r - y", c));
  ok("keys", !equiv(Qd, optText("cse331-w3-l8-p-quotient.after6", keys["cse331-w3-l8-p-quotient.after6"].answer!), qInv), "quotient: the claim after line 6 is the invariant");
  eqKey("cse331-w3-l8-p-quotient.exit", yn(loop(Qd, QUOT).exit));
  {
    // find's invariant, with its "a[k] != x for every k < i", as a function; arrays of up to 3 elements from -2 to 2
    const FD = { a: ARR, x: range(-2, 2), i: range(-1, 4) };
    /** A state of FD. */
    type FindState = { a: number[]; x: number; i: number };
    const fdInv = (S: FindState) => 0 <= S.i && S.i <= S.a.length && S.a.slice(0, S.i).every((v) => v !== S.x);
    const at5 = (S: FindState) => fdInv(S) && S.i < S.a.length && S.a[S.i] === S.x;
    eqKey("cse331-w3-l8-p-find.smallest", yn(!findState(FD, ((S: FindState) => at5(S) && S.i !== S.a.indexOf(S.x)) as (S: ClaimState) => unknown)));
    ok("keys", findState(FD, ((S: FindState) => 0 <= S.i && S.i < S.a.length && S.a[S.i] === S.x && S.i !== S.a.indexOf(S.x)) as (S: ClaimState) => unknown), "without the invariant's fact about indices below i, return i could miss the smallest");
    eqKey("cse331-w3-l8-p-find.none", yn(findState(FD, ((S: FindState) => fdInv(S) && !(S.i < S.a.length) && S.a.includes(S.x)) as (S: ClaimState) => unknown)));
    ok("keys", !findState(FD, ((S: FindState) => at5(S) && W.M.find(S.a, S.x) !== S.i) as (S: ClaimState) => unknown), "find returns that index on every such state");
    for (const a of ARR) for (const x of range(-2, 2)) {
      let i = 0; while (i < a.length && a[i] !== x) { ok("keys", fdInv({ a, x, i }), `find's invariant holds at each check on ${enc(a)}, ${x}`); i++; }
    }
  }
  // every key on the page is a key, and every key is on the page
  const ids = new Set([...html.matchAll(/data-id="([^"]+)"/g)].map((x) => x[1]));
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)"[\s\S]*?<\/article>/g)) for (const p of t[0].matchAll(/data-part="([^"]+)"/g)) ok("keys", keys[`${t[1]}.${p[1]}`], `key for ${t[1]}.${p[1]}`);
  for (const id of ids) if (/-qc-/.test(id)) ok("keys", keys[id], `key for ${id}`);
  for (const k of Object.keys(keys)) ok("keys", ids.has(k.split(".")[0]), `key ${k} is on the page`);
  for (const [k, spec] of Object.entries(keys)) if (spec.type !== "self") ok("keys", G.grade(spec, String(spec.answer).split("|")[0]).status === "correct", `${k}: the key grades as correct`);
  // every listed wrong answer grades as wrong and shows its own feedback, whichever fields the key's type reads
  for (const [k, spec] of Object.entries(keys)) {
    for (const mc of spec.misconceptions || []) for (const w of mc.when.split("|")) {
      const g = G.grade(spec, w);
      ok("feedback", g.status === "incorrect" && g.feedbackKind === mc.kind && g.message === mc.message, `${k}: wrong answer ${w} should show "${mc.message}"; shows ${g.status} ${g.feedbackKind}: "${g.message}"`);
    }
    for (const [w, tag] of Object.entries(spec.miscon || {})) {
      const g = G.grade(spec, w);
      ok("feedback", spec.messages?.[tag] && g.status === "incorrect" && g.feedbackKind === tag && g.message === spec.messages[tag], `${k}: wrong answer ${w} should show the message for ${tag}; shows ${g.status} ${g.feedbackKind}: "${g.message}"`);
    }
  }
}
console.log(`keys: ${counts.keys || 0} checks`);

/* ---------------------------------------------------------------- 7. code steppers, step by step, under the debugger */
// Port of week 2's narration check: run the method under the debugger (Tracer.java) and match each step's lines and
// every value, comparison and result it states.
{
  const traceJava = (cls: string, method: string, stdin: string, main = "W03") => {
    const out = execFileSync("java", ["-cp", wdir, "Tracer", cls, method, "-cp", wdir, main], { input: stdin, encoding: "utf8", maxBuffer: 1 << 26 });
    const rows = out.trim().split("\n").map((l): PlainRow => JSON.parse(l));
    return { lines: new Set(rows[0].lines), events: rows.filter((r): r is PlainState => "line" in r), ret: rows.find((r) => "return" in r)?.return };
  };
  const lineList = (spec: string) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  /** The locals at a step of the run, and $ret once the method has returned. */
  type Vars = Record<string, PlainValue | undefined>;
  /** A claim a step makes, as a test of the run's state, and its text. */
  type Checked = { c: (S: Vars) => boolean; text: string };
  const expr = (src: string, vars: Set<string>) => {
    const s = src.trim();
    if (!s || s.includes("..") || !/^[\w\s[\]{}(),+\-*%<>=!]*$/.test(s) || /(^|[^<>=!])=($|[^=])/.test(s)) return null;
    const ids = s.match(/[A-Za-z_]\w*/g) || [];
    if (ids.some((id: string) => !vars.has(id) && id !== "true" && id !== "false")) return null;
    const js = s.replace(/\{/g, "[").replace(/\}/g, "]").replace(/[A-Za-z_]\w*/g, (id) => (vars.has(id) ? `S[${JSON.stringify(id)}]` : id));
    try { return new Function("S", `return (${js});`) as (S: Vars) => unknown; } catch { return null; }
  };
  const CMP = /\s(<=|>=|==|!=|<|>)\s/;
  const claim = (text: string, vars: Set<string>) => {
    let t = text.trim(), want: boolean | undefined;
    const is = /^(.*) is (true|false)$/.exec(t);
    if (is) { t = is[1]; want = is[2] === "true"; }
    const segs = t.split(" = "), lastSeg = segs.at(-1)!, cmp = CMP.exec(lastSeg);
    if (segs.length < 2 && !cmp) return null;
    const fs = segs.map((g) => expr(g, vars)), left = cmp && expr(lastSeg.slice(0, cmp.index), vars);
    if (fs.some((f) => !f) || (cmp && !left)) return null;
    return (S: Vars) => { try {
      for (let i = 0; i + 1 < segs.length; i++) if (!same(fs[i]!(S), i + 2 === segs.length && cmp ? left!(S) : fs[i + 1]!(S))) return false;
      return cmp ? fs.at(-1)!(S) === (want ?? true) : want === undefined || fs.at(-1)!(S) === want;
    } catch { return false; } };
  };
  const clauses = (text: string) => { const out: string[] = []; let depth = 0, cur = ""; for (let i = 0; i < text.length; i++) { const c = text[i]; depth += c === "{" ? 1 : c === "}" ? -1 : 0; if (!depth && /^(; |, |: )/.test(text.slice(i, i + 2))) { out.push(cur); cur = ""; i++; } else cur += c; } return [...out, cur].filter((c) => c.trim()); };
  const proseClaim = (text: string, vars: Set<string>) => { const w = text.trim().split(/\s+/); for (let n = w.length; n > 0; n--) for (let s = 0; s + n <= w.length; s++) { const c = claim(w.slice(s, s + n).join(" "), vars); if (c) return { c, text: w.slice(s, s + n).join(" ") }; } return null; };
  /** A step of a stepper: the lines it covers, those of them the run reaches, and the claims it makes. */
  type Step = { lines: Set<number>; exec: Set<number>; claims: Checked[]; st: BoardStep };
  function fit(tr: ReturnType<typeof traceJava>, steps: Step[]) {
    const E = tr.events, N = E.length;
    const at = (j: number): Vars => (j < N ? E[j].vars : { ...E[N - 1].vars, $ret: tr.ret });
    const memo = new Map<string, boolean>();
    let reached = 0;
    const f = (k: number, e: number): boolean => {
      const mk = `${k},${e}`;
      if (memo.has(mk)) return memo.get(mk)!;
      reached = Math.max(reached, k);
      let res = false;
      const s = steps[k];
      if (k === steps.length) res = e === N;
      else for (let end = e, seen = new Set<number>(); end < N && s.lines.has(E[end].line); end++) {
        seen.add(E[end].line);
        if ([...s.exec].every((l) => seen.has(l)) && s.claims.every(({ c }) => { for (let j = e; j <= end + 1; j++) if (c(at(j))) return true; return false; }) && f(k + 1, end + 1)) { res = true; break; }
      }
      memo.set(mk, res);
      return res;
    };
    return { ok: f(0, 0), reached };
  }
  const stepClaims = (st: BoardStep, vars: Set<string>) => {
    const out: Checked[] = [];
    for (const c of clauses(st.lab)) { const k = claim(c, vars); if (k) out.push({ c: k, text: c }); }
    for (const c of clauses(st.mth)) {
      const k = claim(c, vars);
      if (k) out.push({ c: k, text: c });
      else if (st.lab === "return") out.push({ c: (S: Vars) => "$ret" in S && String(S.$ret) === c.trim(), text: `returns ${c}` });
      else ok("narration", false, `unchecked narration "${c}" (${st.lab})`);
    }
    for (const c of clauses(st.note)) { const k = proseClaim(c, vars); if (k) out.push(k); }
    return out;
  };
  const JDI: Record<string, [cls: string, method: string]> = { removeValue: ["W03", "removeValue"], sum: ["W03", "sum"], sumWrongExit: ["W03$WrongExit", "sum"] };
  let facts = 0, n = 0;
  for (const m of html.matchAll(/data-trace="([^"]+)"/g)) {
    const [name, ...args] = m[1].split(" ");
    if (name === "sumJobs") continue;
    if (name === "slash") {
      // Calculator's main under the debugger on 1 0 /, its steps mapped onto the excerpt's lines; the stepper starts
      // at the check for / just before the call of divide
      const t = W.trace.slash(), input = "1 0 /\n";
      const tr = traceJava("Calculator", "main", input, "Calculator");
      const toEx = (l: number) => W.SLASH_LINES.indexOf(l) + 1;
      const evs = tr.events.map((e) => ({ ...e, line: toEx(e.line) })).filter((e) => e.line > 0);
      const call = evs.findIndex((e) => e.line === 3);
      const from = evs.slice(0, call).map((e) => e.line).lastIndexOf(1);
      ok("narration", call > 0 && from >= 0, "the debugger run reaches main's call of divide on 1 0 /");
      tr.events = evs.slice(from);
      tr.lines = new Set([...tr.events.map((e) => e.line), ...[...tr.lines].map(toEx).filter((l) => l > 0)]);
      const vars = new Set(tr.events.flatMap((e) => Object.keys(e.vars)));
      const steps = t.steps.map((st) => { const lines = new Set(lineList(st.line)); return { lines, exec: new Set([...lines].filter((l) => tr.lines.has(l))), claims: stepClaims(st, vars), st }; });
      const r = fit(tr, steps);
      ok("narration", r.ok, `stepper slash doesn't match the Java run from step ${r.reached + 1}: ${JSON.stringify(t.steps[Math.min(r.reached, t.steps.length - 1)])}`);
      ok("narration", !tr.events.some((e) => e.line === 22 || e.line === 4 || e.line === 5), "slash: line 22 (push(a / b)) and the catch for TooFewOperandsException never run");
      const real = spawnSync("java", ["-cp", wdir, "Calculator"], { input, encoding: "utf8" }).stdout;
      ok("narration", real.includes("error: cannot divide by zero") && t.steps.at(-1)!.note.includes("error: cannot divide by zero"), "slash: the run prints error: cannot divide by zero, as the last step says");
      const cnt = steps.reduce((s, x) => s + x.claims.length, 0);
      ok("narration", cnt >= 3, `stepper slash: ${cnt} values checked`);
      facts += cnt; n++;
      continue;
    }
    const nums = (s: string) => s.split(",").filter(Boolean).map(Number);
    const src = name === "sum" ? args[1] || "sum" : name;
    const t = name === "sum" ? W.trace.sum(nums(args[0]), args[1]) : W.trace.removeValue(nums(args[0]), Number(args[1]), Number(args[2]));
    const call = name === "sum" ? `${src} ${args[0]}` : `removeValue ${args.join(" ")}`;
    const tr = traceJava(JDI[src][0], JDI[src][1], `${call}\n`);
    const base = startLine(src) - 1;
    tr.events = tr.events.map((e) => ({ ...e, line: e.line - base }));
    tr.lines = new Set([...tr.lines].map((l) => l - base));
    const vars = new Set(tr.events.flatMap((e) => Object.keys(e.vars)));
    const steps = t.steps.map((st) => { const lines = new Set(lineList(st.line)); return { lines, exec: new Set([...lines].filter((l) => tr.lines.has(l))), claims: stepClaims(st, vars), st }; });
    ok("narration", (name === "sum" ? String(tr.ret) : `${tr.ret} {${(t as ReturnType<typeof W.trace.removeValue>).array.join(", ")}}`) === java1(call), `debugger run of ${m[1]} returns what W03.java prints`);
    const lastNote = t.steps.at(-1)!.note;
    if (name === "sum") ok("narration", /^right$/.test(lastNote) === (String(tr.ret) === java1(`sum ${args[0]}`)), `stepper ${m[1]} says ${lastNote}`);
    for (const inv of t.steps.map((s) => /invariant: (-?\d+) = ([^,]*) holds/.exec(s.note)).filter(Boolean)) {
      const terms = inv![2] === "0" ? [] : inv![2].split(" + ").map(Number);
      ok("narration", same(terms, nums(args[0]).slice(0, terms.length)) && terms.reduce((a, b) => a + b, 0) === Number(inv![1]), `stepper ${m[1]}: invariant ${inv![0]} is the sum of a prefix`);
    }
    const r = fit(tr, steps);
    const cnt = steps.reduce((s, x) => s + x.claims.length, 0);
    ok("narration", r.ok, `stepper ${m[1]} doesn't match the Java run from step ${r.reached + 1}: ${JSON.stringify(t.steps[Math.min(r.reached, t.steps.length - 1)])}`);
    ok("narration", cnt >= t.steps.length, `stepper ${m[1]}: ${cnt} facts checked over ${t.steps.length} steps`);
    facts += cnt; n++;
  }
  console.log(`narration: ${n} code steppers, ${facts} stated facts matched to the debugger's runs`);
}
{ // the jobs stepper on #s2-testable: each job's lines do that job, every line belongs to a job, and the split main
  // (the page's, with simple helpers) prints what the original prints
  const src = W.SRC.sumMain.split("\n"), t = W.trace.sumJobs();
  const lineList = (spec: string) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });
  const JOBS = [["args.length", "average = true"], ["new Scanner", "scan.nextInt()"], ["int sum = 0", "int count = 0", "sum +=", "count++", "sum / count"], ["if (average)", "println(sum)"]];
  ok("jobs", t.steps.length === JOBS.length, `sumJobs has ${t.steps.length} steps`);
  t.steps.forEach((st, k: number) => { const text = lineList(st.line).map((l) => src[l - 1]).join("\n"); for (const w of JOBS[k] || []) ok("jobs", text.includes(w), `sumJobs step ${k + 1} (${st.note}) marks the line with ${w}`); });
  const covered = new Set(t.steps.flatMap((st) => lineList(st.line)));
  src.forEach((l: string, i: number) => { if (i > 0 && i < src.length - 1 && !/^\s*}\s*(else \{)?$/.test(l)) ok("jobs", covered.has(i + 1), `sumJobs: line ${i + 1} (${l.trim()}) belongs to a job`); });
  const split = ent(/<pre class="code" data-split-main>([\s\S]*?)<\/pre>/.exec(html)![1]);
  for (const st of t.steps) for (const h of st.mth.match(/\b(parseArguments|readNumbers|computeSum)\b/g) || []) ok("jobs", split.includes(`${h}(`), `the split main calls ${h}`);
  const dir = join(work, "sum"); mkdirSync(dir);
  writeFileSync(join(dir, "Sums.java"), `import java.util.*;\nclass SumOrig {\n${W.SRC.sumMain}\n}\nclass SumSplit {\n${split}\n` +
    "static boolean parseArguments(String[] args) { return args.length > 0 && args[0].equals(\"-a\"); }\n" +
    "static int[] readNumbers(Scanner scan) { List<Integer> l = new ArrayList<>(); while (scan.hasNextInt()) l.add(scan.nextInt()); return l.stream().mapToInt(Integer::intValue).toArray(); }\n" +
    "static int computeSum(int[] numbers) { int sum = 0; for (int v : numbers) sum += v; return sum; }\n" +
    "static double computeAverage(int[] numbers) { return (double) computeSum(numbers) / numbers.length; }\n}\n");
  const r = javac(dir, [join(dir, "Sums.java")]);
  ok("jobs", r.status === 0, `the split main compiles: ${r.stderr}`);
  if (r.status === 0) for (const input of ["1 2 3", "", "5", "4 9 x 3", "-2 7"]) for (const args of [[], ["-a"]]) {
    const run = (cls: string) => spawnSync("java", ["-cp", dir, cls, ...args], { input, encoding: "utf8" }).stdout;
    ok("jobs", run("SumOrig") === run("SumSplit"), `split main matches the original on ${JSON.stringify(input)} ${args.join(" ")}: ${run("SumOrig")} vs ${run("SumSplit")}`);
  }
  console.log(`jobs: ${counts.jobs} checks of the split of Sum's main`);
}

/* ---------------------------------------------------------------- 8. names: no letter or number name travels */
// The rendered text of every problem, quick check and page (labels, options, keys.js feedback and stepper narration
// included) may use a single capital letter or a letter-digit name only where the same unit defines it, in a
// template. Each name means one thing all week.
{
  const rendered = (h: string) => {
    const attrs = [...h.matchAll(/\b(?:data-label|data-template|data-placeholder|aria-label|title)="([^"]*)"/g)].map((m) => ent(m[1]));
    const opts = [...h.matchAll(/data-options="([^"]*)"/g)].flatMap((m) => ent(m[1]).split("|").map((o) => o.slice(o.indexOf(":") + 1)));
    // inline code is read as text (a claim such as A or B uses the names); listings are not
    const inline = (t: string) => t.replace(/<code>([^<]*)<\/code>/g, " $1 ");
    const body = inline(h.replace(/<pre[\s\S]*?<\/pre>|<kbd[\s\S]*?<\/kbd>/g, " ")).replace(/<[^>]+>/g, " ");
    return [ent(body), ...attrs, ...opts].map((t) => inline(t).replace(/<[^>]+>/g, " ")).join("\n");
  };
  const narration = (h: string) => [
    ...[...h.matchAll(/data-hoare="([^"]+)"/g)].flatMap((m) => W.HOARE[m[1]].steps.map((s) => s.note)),
    ...[...h.matchAll(/data-loop="([^"]+)"/g)].flatMap((m) => [...Object.values(W.LOOP[m[1]].notes).flat(), ...W.LOOP[m[1]].lines.map((l) => l.note)].map((t) => t.replaceAll("`", ""))),
    ...[...h.matchAll(/data-trace="([^"]+)"/g)].flatMap((m) => { const [name, ...a] = m[1].split(" "); const nums = (s: string) => s.split(",").map(Number); return (name === "sum" ? W.trace.sum(nums(a[0]), a[1]) : name === "removeValue" ? W.trace.removeValue(nums(a[0]), Number(a[1]), Number(a[2])) : W.trace[name as "slash" | "sumJobs"]()).steps.map((s) => `${s.lab}\n${s.note}`); }),
  ].join("\n");
  const feedback = (id: string) => Object.entries(keys).filter(([k]) => k === id || k.startsWith(id + ".")).flatMap(([, k]) => [...(k.misconceptions || []).map((mc) => mc.message), ...Object.values(k.messages || {})]).join("\n");
  const units: { id: string; page: string; html: string; text?: string }[] = [];
  // a page runs to the next page (the cheat sheet nests <section>s, so </section> doesn't end it)
  for (const page of html.matchAll(/<section class="page" id="([^"]+)"[^>]*>([\s\S]*?)(?=<section class="page"|<\/main>)/g)) {
    let rest = page[2];
    const cut = (re: RegExp) => { for (const u of rest.matchAll(re)) units.push({ id: u[1], page: page[1], html: u[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g);
    units.push({ id: page[1], page: page[1], html: rest });
  }
  for (const u of units) u.text = `${rendered(u.html)}\n${narration(u.html)}\n${feedback(u.id)}`;
  const REF_NEXT = /^(?:\s*(?:$|[.,;:)!?])|\s+(?:and|or|vs\.?|compared|is|are|meets|to|than|wants|asks|has|promises|allows|only|implies|said|true|between|with)\b)/;
  const namesIn = (text: string) => {
    const out = new Map<string, string>();
    const add = (nm: string, i: number) => { if (!out.has(nm)) out.set(nm, text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")); };
    for (const m of text.matchAll(/(?<![\w'’.\-\/[=⌃])([A-Z])(?![\w'’\-\]])/g)) if (!"AI".includes(m[1]) || REF_NEXT.test(text.slice(m.index + 1))) add(m[1], m.index);
    for (const m of text.matchAll(/(?<![\w-])([A-Z]\d)(?![\w-])/g)) add(m[1], m.index);
    for (const m of text.matchAll(/\b(impl(?:ementation)?s?)\.?\s+(\d)\b/gi)) add(`impl ${m[2]}`, m.index);
    return out;
  };
  // what each name means, and the template markup that defines it in a unit
  const MEANS: Record<string, string> = { C: "the C language", P: "the claim before", Q: "the claim after", R: "the claim between two pieces of code", A: "the true branch's claim (at its end going forward, at its start going backward)", B: "the false branch's claim (at its end going forward, at its start going backward)", I: "the loop invariant", P1: "the weaker claim the code assumes", Q1: "the stronger claim the code promises" };
  const DEFINED: Record<string, RegExp> = { C: /Unix and C\b/, P: /\{\{ P \}\}/, Q: /\{\{ Q \}\}/, R: /\{\{ R \}\}/, A: /\{\{ A \}\}|\bA is the (?:weakest )?claim/, B: /\{\{ B \}\}|\bB (?:the claim|at the start)/, I: /\{\{ Inv: I \}\}|[Ii]nvariant I\b|invariant, <code>0 &lt;= i|I = <code>/, P1: /\{\{ P1 \}\}/, Q1: /\{\{ Q1 \}\}/ };
  let found = 0;
  for (const u of units) for (const [nm, where] of namesIn(u.text!)) {
    found++;
    ok("names", nm in MEANS, `${u.id} (#${u.page}) uses "${nm}", which names nothing this week: …${where}…`);
    if (nm in MEANS) ok("names", DEFINED[nm].test(u.html), `${u.id} (#${u.page}) uses "${nm}" (${MEANS[nm]}) without defining it there: …${where}…`);
  }
  console.log(`names: ${units.length} units searched, ${found} letter names found, each defined where it's used`);

  // A quick check or problem that refers to code shows it or states it in the same unit: "line N" needs a listing of
  // at least N lines, a method of the week needs its code or a sentence saying what it does, and "invariant" needs the
  // invariant written out.
  // A listing of .ln rows (Lecture 6's excerpts) is as long as its highest line number; its text is its rows' text.
  const listingLines = (h: string) => [...h.matchAll(/<pre class="code[^"]*"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => { const src = /data-src="(\w+)"/.exec(m[1]); const nos = [...m[2].matchAll(/<span class="no">(\d+)<\/span>/g)].map((x) => Number(x[1])); return src ? W.SRC[src[1] as keyof typeof W.SRC].split("\n").length : nos.length ? Math.max(...nos) : m[2].split("\n").length; });
  const listingText = (h: string) => [...[...h.matchAll(/<pre class="code[^"]*"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => { const src = /data-src="(\w+)"/.exec(m[1]); return src ? W.SRC[src[1] as keyof typeof W.SRC] : ent(m[2].replace(/<\/div>/g, "\n").replace(/<[^>]+>/g, "")); }),
    ...[...h.matchAll(/data-trace="slash"/g)].map(() => W.SRC.slash)].join("\n");
  const METHODS = ["seconds", "abs", "min", "quadrant", "compare", "removeValue", "sum", "sumTo", "quotient", "factorial", "find", "count", "arraySum", "computeSum", "parseArguments", "readNumbers", "pop", "add", "top", "multiply", "subtract", "divide", "store", "parseInt"];
  const SAYS = /^\s*(?:, which\s+)?(?:returns|should return|requires|promises|throws|already returns|removes|converts|turns|counts|fails|says no|starts|takes|loops|reads|adds|changes|pops|pushes)\b/;
  let refs = 0;
  for (const u of units.filter((x) => /-(?:qc|p)-/.test(x.id))) {
    const text = `${ent(u.html.replace(/<[^>]+>/g, " "))}\n${feedback(u.id)}`;
    const longest = Math.max(0, ...listingLines(u.html));
    for (const m of text.matchAll(/\b[Ll]ines? (\d+)\b/g)) { refs++; ok("refs", Number(m[1]) <= longest, `${u.id} (#${u.page}) says "${m[0]}" but shows no listing that long`); }
    const code = listingText(u.html);
    for (const name of new Set([...u.html.matchAll(/<code>(?:[\w.]+\.)?(\w+)(?:\([^<]*\))?<\/code>/g)].map((m) => m[1]).filter((x) => METHODS.includes(x)))) {
      refs++;
      const stated = [...u.html.matchAll(new RegExp(`<code>(?:[\\w.]+\\.)?${name}(?:\\([^<]*\\))?</code>([^<]*)`, "g"))].some((m) => SAYS.test(m[1]));
      ok("refs", new RegExp(`\\b${name}\\(`).test(code) || stated, `${u.id} (#${u.page}) names ${name} without its code or a sentence saying what it does`);
    }
    if (/invariant/.test(text)) { refs++; ok("refs", /\{\{ Inv:/.test(u.html) || /invariant[^<.?]{0,40}<code>[^<]*(?:=|&lt;)/.test(u.html), `${u.id} (#${u.page}) mentions the invariant without writing it out`); }
  }
  console.log(`refs: ${refs} references to lines, methods and invariants, each backed in its own unit`);

  // Lecture 6 is stricter: a unit (a page, worked example, quick check or problem) that names a calculator method, one
  // of its exception classes, or main's handling of a command (a sentence with main and a lone command such as + in
  // code) shows code containing it: the method called or defined, the class, or main's token.equals("+") branch.
  // A sentence saying what the method does is not enough. A unit that names one only in passing is listed in
  // L6_PASSING with the reason.
  const L6_METHODS = ["size", "push", "pop", "top", "add", "subtract", "multiply", "divide", "parseInt", "getAsInt", "isEmpty", "getMessage"];
  const L6_EXCEPTIONS = ["StackException", "TooFewOperandsException", "DivideByZeroException"];
  const L6_COMMANDS = ["+", "-", "*", "/", ".", "t", "p", "q"];
  const L6_PASSING: Record<string, string> = {
  };
  const TAG = /<\/?[a-zA-Z][\w-]*(?:\s+[\w-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*\s*\/?>/g;
  const BLOCK = /^<\/?(?:p|li|td|th|tr|div|label|h\d|summary|ol|ul|table|span class="rn-label")\b/i;
  // the unit's words outside listings, with each piece of inline code as ⟦…⟧, cut into sentences
  const sentencesOf = (h: string) => {
    const noPre = h.replace(/<pre[\s\S]*?<\/pre>/g, "\n");
    const attrs = [...noPre.matchAll(/\b(?:data-label|data-options)="([^"]*)"/g)].map((m) => ent(m[1]));
    const body = noPre.replace(TAG, (t: string) => (/^<\/?code>$/.test(t) ? t : BLOCK.test(t) ? "\n" : " "));
    return [body, ...attrs].join("\n").replace(/<code>([^<]*)<\/code>/g, (m, x) => `⟦${ent(x)}⟧`).split(/\n+|(?<=[.?!])\s+/).filter((x) => x.trim());
  };
  let l6refs = 0;
  for (const u of units.filter((x) => L6_PAGES.includes(x.page) && !L6_SHOWS[x.id])) {
    const code = listingText(u.html);
    const said = sentencesOf(u.html);
    const need = new Map<string, RegExp>(); // what -> the code that must appear
    for (const sentence of said) {
      for (const m of sentence.matchAll(/⟦([^⟧]*)⟧/g)) {
        const name = /^(?:[\w.]+\.)?(\w+)(?:\(.*\))?;?$/.exec(m[1].trim())?.[1];
        if ((L6_METHODS as (string | undefined)[]).includes(name)) need.set(name!, new RegExp(`\\b${name}\\(`));
        if (/\bmain\b/.test(sentence) && L6_COMMANDS.includes(m[1].trim())) need.set(`main's ${m[1].trim()}`, new RegExp(`token\\.equals\\("${m[1].trim().replace(/[.*+/\\-]/g, "\\$&")}"\\)`));
      }
      for (const m of sentence.matchAll(new RegExp(`\\b(${L6_EXCEPTIONS.join("|")})\\b`, "g"))) need.set(m[1], new RegExp(`\\b${m[1]}\\b`));
    }
    for (const [what, re] of need) {
      l6refs++;
      const passing = L6_PASSING[`${u.id} ${what}`];
      ok("l6-refs", re.test(code) || passing, `${u.id} (#${u.page}) names ${what} but shows no code with it`);
    }
  }
  console.log(`l6-refs: ${l6refs} calculator methods, exceptions and commands named in Lecture 6, each with its code in the same unit`);
}

/* ---------------------------------------------------------------- 9. Lecture 6's code page and its excerpts */
// #l6-code shows Calculator.java in pre.code.listing rows (<div class="ln"><span class="no">N</span><span
// class="src">text</span></div>). It is the notes' listing: Calculator.java is checked against the notes word for word,
// the page against Calculator.java line by line (LISTING_DIFFS would list any difference, with its reason: there are
// none), and the page's own text is compiled and run. Every other pre.code on a Lecture 6 page is an excerpt: each
// numbered row is that line of the listing, in order, with a "..." row wherever lines are skipped, and the rows between
// two "..." rows dedented by the same amount. data-changed="<copy>" marks a changed copy (labelled on the page): it
// names a copy in calc-sim.js, its kept and .ln.added rows are that copy's lines, its .ln.removed rows the original's,
// and only lines the copy changes are marked. data-not-calculator marks a template or another program.
{
  const ENT = (t: string) => ent(t.replace(/<[^>]+>/g, ""));
  const blocks = (h: string) => [...h.matchAll(/<pre class="code([^"]*)"([^>]*)>([\s\S]*?)<\/pre>/g)].map((m) => ({
    cls: m[1].trim().split(/\s+/).filter(Boolean), attrs: m[2], body: m[3],
    rows: [...m[3].matchAll(/<div class="ln([^"]*)"(?: id="[\w-]+")?><span class="no">(\d*)<\/span><span class="src">([\s\S]*?)<\/span><\/div>/g)].map((r) => {
      const src = ENT(r[3]);
      return { kind: r[1].trim(), n: r[2] ? Number(r[2]) : null, src: src.trim() ? src : "" };
    }),
  }));
  const label = (b: ReturnType<typeof blocks>[number]) => (b.rows.find((r) => r.n) ? `the excerpt from line ${b.rows.find((r) => r.n)!.n}` : JSON.stringify(ENT(b.body).slice(0, 50)));

  // the notes' two code blocks: main (lines 1-111) and CalcStack with the exceptions (113-238). In the notes' text the
  // line-number column runs straight into the block's first line, e.g. "111import java.util.*;".
  const notes = readFileSync(join(here, "../../../materials/cse331/w03/text/lecture06-notes.txt"), "utf8").split("\n");
  const notesBlock = (first: number, last: number, start: string) => {
    const i = notes.findIndex((l) => l === `${last}${start}`);
    ok("l6-code", i > 0 && notes[i - (last - first)].trim() === String(first), `the notes number a block ${first} to ${last} starting "${start}"`);
    return i > 0 ? [start, ...notes.slice(i + 1, i + 1 + last - first)] : [];
  };
  const nMain = notesBlock(1, 111, "import java.util.*;"), nStack = notesBlock(113, 238, "class CalcStack {");
  const firstDiff = (a: string[], off: number) => a.findIndex((l: string, k: number) => l !== calcSrc[off + k]);
  ok("l6-code", nMain.length === 111 && firstDiff(nMain, 0) < 0, `Calculator.java lines 1-111 are the notes' main; first difference at line ${firstDiff(nMain, 0) + 1}`);
  ok("l6-code", nStack.length === 126 && firstDiff(nStack, 112) < 0, `Calculator.java lines 113-238 are the notes' CalcStack; first difference at line ${firstDiff(nStack, 112) + 113}`);
  ok("l6-code", calcSrc[111] === "" && calcSrc.length <= 239 && !calcSrc.slice(238).some((l) => l.trim()), "Calculator.java is the notes' 238 lines, with line 112 blank");

  // the code page against Calculator.java
  const LISTING_DIFFS: Record<number, [text: string, why: string]> = {}; // line number -> [the page's text, why it differs from Calculator.java]. None.
  const code = blocks(pageOf("l6-code"));
  const listing = new Map<number, string>();
  let prev = 0;
  ok("l6-code", code.length === 3 && code.every((b) => b.cls.includes("listing")), `#l6-code has its three listings (main, CalcStack, the exceptions): ${code.length}`);
  for (const b of code) for (const r of b.rows) {
    ok("l6-code", r.n! > prev && !r.kind, `#l6-code: row ${r.n} after ${prev} (${r.kind || "plain"})`);
    prev = r.n ?? prev;
    listing.set(r.n!, r.src);
  }
  for (let n = 1; n <= 238; n++) {
    const want = calcSrc[n - 1], got = listing.get(n);
    if (got === undefined) ok("l6-code", want === "", `#l6-code leaves out line ${n}: ${JSON.stringify(want)}`);
    else ok("l6-code", got === want || (LISTING_DIFFS[n] && LISTING_DIFFS[n][0] === got), `#l6-code line ${n} is ${JSON.stringify(got)}; Calculator.java has ${JSON.stringify(want)}`);
  }
  ok("l6-code", Math.max(...listing.keys()) === 238, "#l6-code ends at line 238");
  // the page's own text, compiled and run beside Calculator.java on the curated sessions
  const pageDir = join(work, "codepage");
  mkdirSync(pageDir);
  writeFileSync(join(pageDir, "Calculator.java"), Array.from({ length: 238 }, (_, i) => listing.get(i + 1) ?? "").join("\n") + "\n");
  const built = javac(pageDir, ["Calculator.java", join(here, "java", "CalcHarness.java")]);
  ok("l6-code", built.status === 0, `#l6-code's listing compiles: ${built.stderr}`);
  if (built.status === 0 && CP.original) {
    const harness = (cp: string) => spawnSync("java", ["-cp", cp, "CalcHarness"], { input: CURATED.join("\u0000"), encoding: "utf8", maxBuffer: 1 << 26 }).stdout;
    const a = harness(pageDir), b = harness(CP.original);
    ok("l6-code", a.trim().split("\n").length === CURATED.length && a === b, "#l6-code's listing, run on the curated sessions, prints exactly what Calculator.java prints");
  }

  // every excerpt on a Lecture 6 page is a slice of the listing
  const variantLines = (v: string) => calcSrc.map((l, i) => (C.VARIANTS[v].blank.includes(i + 1) ? "" : C.VARIANTS[v].replace[i + 1] ?? l));
  let excerpts = 0, changed = 0, other = 0;
  for (const id of L6_PAGES) for (const b of blocks(pageOf(id))) {
    if (/\sdata-not-calculator\b/.test(b.attrs)) { other++; continue; }
    const ch = /\sdata-changed(?:="([^"]*)")?/.exec(b.attrs), v = ch?.[1];
    ok("l6-excerpts", b.cls.includes("excerpt") && b.rows.length > 0, `#${id}: a listing that isn't an excerpt with numbered rows (mark it data-not-calculator if it isn't the calculator): ${label(b)}`);
    ok("l6-excerpts", !ch || (v && C.VARIANTS[v]), `#${id} ${label(b)}: data-changed="${v ?? ""}" names no copy in calc-sim.js`);
    if (v) ok("l6-excerpts", ranFor.has(v), `#${id} ${label(b)}: no check runs the ${v} copy for the answer its unit states`);
    if (ch) changed++; else excerpts++;
    const copy = v && C.VARIANTS[v] ? variantLines(v) : calcSrc;
    let dedent: number | null = null, last: ReturnType<typeof blocks>[number]["rows"][number] | null = null, skipped = false;
    for (const r of b.rows) {
      if (r.n === null) {
        ok("l6-excerpts", r.src.trim() === "..." && last !== null && !skipped, `#${id} ${label(b)}: a row with no number must be "..." between two numbered rows`);
        skipped = true;
        dedent = null;
        continue;
      }
      ok("l6-excerpts", !r.kind || ch, `#${id} ${label(b)}: line ${r.n} is marked ${r.kind}, but the excerpt isn't a changed copy`);
      if (last !== null) {
        const step = r.n - last.n!;
        const same = step === 0 && last.kind === "removed" && r.kind === "added";
        ok("l6-excerpts", skipped ? step > 1 : step === 1 || same, `#${id} ${label(b)}: line ${r.n} follows line ${last.n}${skipped ? " across a ... that skips nothing" : " with no ... for the lines skipped"}`);
      }
      last = r; skipped = false;
      const base = r.kind === "removed" ? calcSrc : copy;
      const want = base[r.n - 1] ?? "";
      if (r.kind === "removed" && v) ok("l6-excerpts", C.VARIANTS[v].blank.includes(r.n) || r.n in C.VARIANTS[v].replace, `#${id} ${label(b)}: line ${r.n} is marked removed, but the ${v} copy keeps it`);
      if (r.kind === "added" && v) ok("l6-excerpts", r.n in C.VARIANTS[v].replace, `#${id} ${label(b)}: line ${r.n} is marked added, but the ${v} copy doesn't change it`);
      if (!r.kind && v) ok("l6-excerpts", !C.VARIANTS[v].blank.includes(r.n) && !(r.n in C.VARIANTS[v].replace), `#${id} ${label(b)}: line ${r.n} is shown unmarked, but the ${v} copy changes it`);
      if (!r.src || !want.trim()) { ok("l6-excerpts", !r.src && !want.trim(), `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; the listing has ${JSON.stringify(want)}`); continue; }
      dedent ??= want.length - r.src.length;
      ok("l6-excerpts", dedent >= 0 && want === " ".repeat(dedent) + r.src, `#${id} ${label(b)}: line ${r.n} is ${JSON.stringify(r.src)}; the ${base === calcSrc ? "listing" : `${v} copy`} has ${JSON.stringify(want)}`);
    }
    ok("l6-excerpts", !skipped, `#${id} ${label(b)} ends with "..."`);
  }
  console.log(`l6-code: #l6-code is the notes' Calculator.java (${listing.size} rows; it compiles and runs the same); ${excerpts} excerpts and ${changed} changed copies on Lecture 6's pages checked against it, ${other} listings that aren't the calculator`);

  // Each Lecture 6 unit shows exactly the lines L6_SHOWS lists for it, each once. Units here are finer than section 8's:
  // a problem, a quick check, a worked example, a row of the six-ways or forget table, and the rest of the page.
  const examplesOf = (h: string) => {
    const out: string[] = [];
    for (let i = h.indexOf('<div class="example">'); i >= 0; i = h.indexOf('<div class="example">', i + 1)) {
      const tag = /<div\b|<\/div>/g;
      tag.lastIndex = i + 4;
      for (let depth = 1, m; depth && (m = tag.exec(h));) depth += m[0] === "</div>" ? -1 : 1;
      out.push(h.slice(i, tag.lastIndex));
    }
    return out;
  };
  const fine: { id: string; page: string; html: string }[] = [];
  for (const page of L6_PAGES) {
    let rest = pageOf(page);
    const cut = (re: RegExp, id: (m: RegExpMatchArray) => string) => { for (const m of rest.matchAll(re)) fine.push({ id: id(m), page, html: m[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)"[^>]*>[\s\S]*?<\/article>/g, (m) => m[1]);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g, (m) => m[1]);
    cut(/<tr data-(?:way|variant)="([^"]+)"[^>]*>[\s\S]*?<\/tr>/g, (m) => `${page}:${m[1]}`);
    examplesOf(rest).forEach((h, k) => { fine.push({ id: `${page}:example${k ? k + 1 : ""}`, page, html: h }); rest = rest.replace(h, " "); });
    fine.push({ id: page, page, html: rest });
  }
  const shownIn = (h: string) => {
    const seen = new Map<string, number>(); // "copy:line" -> how many listings in the unit show it
    const count = (key: string) => seen.set(key, (seen.get(key) || 0) + 1);
    for (const b of blocks(h)) {
      if (/\sdata-not-calculator\b/.test(b.attrs)) continue;
      const copy = /\sdata-changed="([^"]*)"/.exec(b.attrs)?.[1] ?? "original";
      for (const n of new Set(b.rows.filter((r) => r.n).map((r) => r.n))) count(`${copy}:${n}`);
    }
    for (const _ of h.matchAll(/data-trace="slash"/g)) W.SLASH_LINES.filter(Boolean).forEach((n) => count(`original:${n}`));
    return seen;
  };
  const listed = (specs: string[]) => new Set(specs.flatMap((sp) => {
    const [copy, ranges] = sp.includes(":") ? sp.split(":") : ["original", sp];
    return ranges.split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, k) => `${copy}:${a + k}`); });
  }));
  const brief = (keys: Iterable<string>) => [...keys].join(" ") || "none";
  let shows = 0;
  for (const u of fine) {
    const seen = shownIn(u.html), want = L6_SHOWS[u.id];
    if (!want) { ok("l6-shows", seen.size === 0, `${u.id} (#${u.page}) shows calculator code but L6_SHOWS doesn't list what it must show: ${brief(seen.keys())}`); continue; }
    shows++;
    const need = listed(want);
    const missing = [...need].filter((k) => !seen.has(k)), extra = [...seen.keys()].filter((k) => !need.has(k)), twice = [...seen].filter(([, c]) => c > 1).map(([k]) => k);
    ok("l6-shows", !missing.length, `${u.id} (#${u.page}) must show ${brief(missing)}`);
    ok("l6-shows", !extra.length, `${u.id} (#${u.page}) shows ${brief(extra)}, which its question doesn't use (or add it to L6_SHOWS)`);
    ok("l6-shows", !twice.length, `${u.id} (#${u.page}) shows ${brief(twice)} twice`);
  }
  for (const id of Object.keys(L6_SHOWS)) ok("l6-shows", fine.some((u) => u.id === id), `L6_SHOWS lists ${id}, which no Lecture 6 page has`);
  console.log(`l6-shows: ${shows} Lecture 6 units each show exactly the lines L6_SHOWS lists, once; ${fine.length - shows} show no calculator code`);
}


rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real Java and brute force`);
process.exit(fails ? 1 : 0);
