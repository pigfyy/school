// Ground truth for site/js/sum-sim.js. Compiles the lecture's Java and runs it for real, as separate processes.
//   1. Lecture 3's Sum.java (the 99-line listing from the notes) on curated + random command lines, stdin and
//      files: stdout, stderr and exit status must match the simulator exactly.
//   2. The lecture's two changed copies (lines 40-43 blank; lines 73-75 blank).
//   3. FormatMany.java: Double.toString and String.format("%.Nf") on 60,000+ averages vs the simulator's.
//   4. Real bash: the shell lines the site's terminal offers (redirection, $?, pipes) vs the simulator's shell.
//   5. Lecture 1's Sum (for the "same runs, different Sum" comparison).
//   6. The out-of-memory boundary: precision 2147483647 (always fails). FULL=1 also runs the heap-space
//      boundary (needs ~10 GB of memory and a minute).
//   7. Methods.java (Section 1, Lectures 4-5) vs methods-sim.js: the same method text, the same answers on every
//      small input.
//   8. The page: every answer key in keys.js, every Sum run and code stepper the page shows, recomputed.
//   9. Every stepper's narration, step by step, against the real Java run under the debugger (Tracer.java): the lines
//      each step lights up, every value, comparison and result it states. Every repair the page proposes, compiled
//      into Methods.java and run against the spec.
//  10. Names: every letter or number name the pages show (spec D, test A, impl 4, S1) is defined in the same problem,
//      quick check or page, and means one thing all week.
// Stack traces: the site shows the frames the lecture notes print (JDK 25). This machine's JDK prints other
// line numbers inside java.base, so for exceptions the test compares the exception line and the Sum.main frame.
// Usage: bun checks/cse331/w02/verify.ts   (java 17+; uses javac, else `java -m jdk.compiler`)
import { execFileSync, spawn, spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir, cpus } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { W2SumSim as S } from "../../../site/cse331/w02/sum-sim.ts";
import { MethodsSim as M } from "../../../site/cse331/w02/methods-sim.ts";
import { keys } from "../../../site/cse331/w02/keys.ts";
import type { Checks, Entry, Files, SumRun } from "../../../site/cse331/w02/sum-sim.ts";
import type { BoardStep } from "../../../site/core/content.ts";
import type { PlainRow, PlainState, PlainValue } from "../../tracer.ts";

/** A stepper's walk of one call, called by name with the page's arguments (a number, or an array written 1,2,3). */
type Walk = (...args: (number | number[])[]) => { result: unknown; array?: number[]; steps: BoardStep[] };

const here = dirname(fileURLToPath(import.meta.url));

let checks = 0, fails = 0;
const counts: Record<string, number> = {};
const ok = (group: string, cond: unknown, msg: string) => { checks++; counts[group] = (counts[group] || 0) + 1; if (!cond) { fails++; if (fails <= 30) console.log(`MISMATCH [${group}]:`, msg); } };

/* ---------------------------------------------------------------- compile */
const work = mkdtempSync(join(tmpdir(), "cse331-w2-"));
const hasJavac = spawnSync("javac", ["-version"]).status === 0;
function compile(src: string, outDir: string, ...more: string[]) {
  mkdirSync(outDir, { recursive: true });
  const files = ["-g", "-d", outDir, src, ...more];
  const [cmd, args] = hasJavac ? ["javac", files] : ["java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...files]];
  execFileSync(cmd, args, { stdio: ["ignore", "ignore", "inherit"] });
}
const CP = { orig: join(work, "orig"), noneg: join(work, "noneg"), nocount: join(work, "nocount"), l1: join(work, "l1"), fmt: join(work, "fmt") };
compile(join(here, "java", "Sum.java"), CP.orig);
compile(join(here, "java", "variants", "noneg", "Sum.java"), CP.noneg);
compile(join(here, "java", "variants", "nocount", "Sum.java"), CP.nocount);
compile(join(here, "java", "Lecture1Sum.java"), CP.l1);
compile(join(here, "java", "FormatMany.java"), CP.fmt);
const jver = spawnSync("java", ["-version"], { encoding: "utf8" }).stderr.split("\n")[0];
console.log(`compiled 5 programs with ${hasJavac ? "javac" : "java -m jdk.compiler/com.sun.tools.javac.Main (no javac on PATH)"}; ${jver}`);
const JOPTS = ["-Duser.language=en", "-Duser.country=US", "-XX:-OmitStackTraceInFastThrow"];

// the lecture's listing and the variants differ only where they should
const src = readFileSync(join(here, "java", "Sum.java"), "utf8").split("\n");
const v1 = readFileSync(join(here, "java", "variants", "noneg", "Sum.java"), "utf8").split("\n");
const v2 = readFileSync(join(here, "java", "variants", "nocount", "Sum.java"), "utf8").split("\n");
ok("listing", src.filter((l, i) => l !== "" || true).length >= 99 && src[19] === "public class Sum {" && src[94] === "    private static void fail(String message) {", "Sum.java is the 99-line listing (line 20 = class, line 95 = fail)");
ok("listing", v1.every((l, i) => (i >= 39 && i <= 42 ? l === "" : l === src[i])), "noneg copy = Sum.java with lines 40-43 blank");
ok("listing", v2.every((l, i) => (i >= 72 && i <= 74 ? l === "" : l === src[i])), "nocount copy = Sum.java with lines 73-75 blank");

/* ---------------------------------------------------------------- a sandbox working directory per case */
const FILES: Files = {
  "nums.txt": "3 4 5\n", "bad.txt": "3 x\n", "empty.txt": "", "big.txt": "2147483647 1\n", "neg.txt": "-7 -8\n",
  "lines.txt": "1\n2\n\n3\n", "dec.txt": "2.5 3\n", "my file.txt": "10 20\n", "huge.txt": "2147483648\n", "mixed.txt": "1 2 three 4\n",
};
let caseNo = 0;
function sandbox(files: Files) {
  const d = join(work, `cwd${caseNo++}`);
  mkdirSync(d);
  for (const [n, t] of Object.entries(files)) writeFileSync(join(d, n), t);
  return d;
}
/** A real run: what it printed, its exit status, the length of its standard output, and (countOnly) whether all of
    it after the first 200 characters is zeros and newlines. */
type JavaRun = { stdout: string; stderr: string; status: number | null; length: number; zerosAfter: boolean };
// countOnly: keep the first 200 characters of standard output and count the rest (outputs of ~2 GB)
function runJava(cp: string, cls: string, args: string[], stdin: string, cwd: string, { countOnly = false } = {}) {
  return new Promise<JavaRun>((resolve) => {
    const p = spawn("java", [...JOPTS, "-cp", cp, cls, ...args], { cwd });
    let out = "", err = "", outLength = 0, tailOk = true;
    p.stdout.on("data", (d) => {
      if (!countOnly) { out += d; return; }
      const t = d.toString("latin1");
      if (out.length < 200) out += t.slice(0, 200 - out.length);
      outLength += d.length;
      if (tailOk && outLength > 200 && !/^[0\n]*$/.test(t.slice(Math.max(0, 200 - (outLength - d.length))))) tailOk = false;
    });
    p.stderr.on("data", (d) => { err += d; });
    p.on("close", (status) => resolve({ stdout: out, stderr: err, status, length: countOnly ? outLength : out.length, zerosAfter: tailOk }));
    p.stdin.on("error", () => {});
    p.stdin.end(stdin ?? "");
  });
}
async function pool<T, R>(items: T[], n: number, fn: (item: T, i: number) => Promise<R>) {
  const out = new Array<R>(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { for (;;) { const i = next++; if (i >= items.length) return; out[i] = await fn(items[i], i); } }));
  return out;
}
const firstLineAndMain = (e: string) => { const ls = e.split("\n"); return `${ls[0]}\n${ls.find((l) => l.includes("at Sum.main")) || ""}`; };
function compareRun(group: string, label: string, real: JavaRun, sim: SumRun) {
  if (sim.how === "exception") {
    ok(group, real.stdout === sim.stdout && real.status === sim.status && firstLineAndMain(real.stderr) === firstLineAndMain(sim.stderr),
      `${label}\n  java: ${JSON.stringify(real)}\n  sim:  ${JSON.stringify({ stdout: sim.stdout, stderr: sim.stderr, status: sim.status })}`);
  } else {
    ok(group, real.stdout === sim.stdout && real.stderr === sim.stderr && real.status === sim.status,
      `${label}\n  java: ${JSON.stringify(real)}\n  sim:  ${JSON.stringify({ stdout: sim.stdout, stderr: sim.stderr, status: sim.status })}`);
  }
}

/* ---------------------------------------------------------------- 1. curated + random runs of Sum.java */
const curated: [args: string[], stdin: string][] = [
  // the lecture's runs, in order
  [[], "3 4 5\n"], [["-a"], "3 4 5\n"], [["nums.txt"], ""], [[], "1 2 three 4\n"], [[], "2147483647 1\n"],
  [["nums.txt"], ""], [["bad.txt"], ""], [[], "2147483648\n"], [[], ""], [["-a"], ""], [["--help"], ""],
  [["-a", "--precision=-1"], "1 2\n"], [["precision=4"], ""], [["precision=4", "nums.txt"], ""], [["-a", "--precision=2147483648"], ""],
  [["--bogus"], ""], [["-a", "--precision=2"], "1 2\n"], [["-a", "--precision=2", "nums.txt"], ""],
  // edges
  [[], "  \n\t "], [[], "-2147483648 -2147483648"], [[], "9223372036854775807"], [[], "1,000 2"], [[], "1,0000 2"], [[], "+5 -0 007"],
  [[], "0x10"], [[], "1e3"], [[], "2.5 3"], [[], "١ ٢"], [[], "１２ 3"], [[], "5 6"], [[], "5 6"], [[], "--5"], [[], "-"],
  [["-a"], "1 2"], [["-a"], "-1 -2"], [["-a"], "1 2 2"], [["-a"], "2147483647 2147483647"], [["-a"], "-2147483648"], [["-a"], "10000000"], [["-a"], "1 2000"],
  [["-a", "--precision=0"], "1 2"], [["-a", "--precision=0"], "-1 -2"], [["-a", "--precision=0"], "5 6"], [["-a", "--precision=30"], "1 2 3 4 5 6 7"],
  [["-a", "--precision=-0"], "1 2"], [["-a", "--precision=+3"], "1 2"], [["-a", "--precision=٣"], "1 2"], [["-a", "--precision="], "1"], [["-a", "--precision=x"], "1"],
  [["-a", "--precision=2", "--precision=5"], "1 3"], [["-a", "--precision=x", "--precision=-3"], "1 2"], [["--precision=2"], "1"], [["--precision=-1"], "1"],
  [["--average", "--average"], "4"], [["-a", "-a"], "4 5"], [["-A"], ""], [["-"], ""], [["--"], ""], [["-average"], ""], [["--average=yes"], ""],
  [[""], ""], [["."], ""], [[".."], ""], [["/"], ""], [["nums.txt/"], ""], [["nums.txt//"], ""], [[".//nums.txt"], ""], [["nums.txt/."], ""], [["nums.txt/x"], ""],
  [["NUMS.TXT"], ""], [["missing.txt"], ""], [["empty.txt"], ""], [["-a", "empty.txt"], ""], [["big.txt"], ""], [["-a", "big.txt"], ""], [["neg.txt", "-a"], ""],
  [["lines.txt"], ""], [["dec.txt"], ""], [["my file.txt"], ""], [["huge.txt"], ""], [["mixed.txt"], ""], [["nums.txt", "bad.txt"], ""], [["bad.txt", "nums.txt"], ""],
  [["nums.txt", "-x"], ""], [["-x", "nums.txt"], ""], [["nums.txt", "bad.txt", "-x"], ""], [["bad.txt", "--precision=2"], ""], [["-a", "--precision=2", "missing.txt"], ""],
  [["-a", "3", "4", "5"], ""], [["-a", "nums.txt"], ""],
  [["-a", "--precision=3000"], "1 3"], [["-a", "--precision=1999"], "2 3"], [["-a", "--precision=2000"], "1 7"], [["-a", "--precision=17"], "1 3"],
];
const r = ((seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32))(331);
const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
const ARGS = ["-a", "--average", "--precision=2", "--precision=0", "--precision=5", "--precision=-1", "--precision=x", "--precision=", "--precision=+1",
  "-x", "--help", "-", "nums.txt", "bad.txt", "missing.txt", "empty.txt", "big.txt", "neg.txt", "mixed.txt", ".", "nums.txt/", "", "--precision=2147483648"];
const TOK = () => pick([
  () => String(Math.floor(r() * 200) - 100), () => String(2147483647 - Math.floor(r() * 3)), () => String(-2147483648 + Math.floor(r() * 3)),
  () => String(Math.floor(r() * 2 ** 31)), () => "2147483648", () => pick(["three", "x", "2.5", "1e2", "+7", "-0", "007", "1,234", "12,34", "--1", "4,294,967,296", "١٢"]),
])();
const random = Array.from({ length: 260 }, (): [args: string[], stdin: string] => {
  const args = r() < 0.25 ? [] : Array.from({ length: 1 + Math.floor(r() * 3) }, () => pick(ARGS));
  const stdin = Array.from({ length: Math.floor(r() * 7) }, TOK).join(pick([" ", "  ", "\n", "\t", " \n "])) + (r() < 0.5 ? "\n" : "");
  return [args, stdin];
});
const cases = [...curated, ...random];
const results = await pool(cases, Math.max(2, Math.min(8, cpus().length)), async ([args, stdin]) => runJava(CP.orig, "Sum", args, stdin, sandbox(FILES)));
cases.forEach(([args, stdin], k) => {
  const sim = S.run(args, { stdin, files: { ...FILES } });
  const real = results[k];
  if (sim.abbreviated) {
    // the simulator shows the start of a very long number; compare that start and the length
    const shown = sim.stdout.replace(/…\n$/, "");
    ok("sum", real.status === 0 && real.stderr === "" && real.stdout.startsWith(shown) && real.stdout.length === sim.abbreviated.length && /^0*\n$/.test(real.stdout.slice(shown.length)),
      `long output for ${JSON.stringify(args)}: java ${real.stdout.length} chars, sim says ${sim.abbreviated.length}`);
  } else compareRun("sum", `Sum ${JSON.stringify(args)} stdin=${JSON.stringify(stdin)}`, real, sim);
});

/* ---------------------------------------------------------------- 2. the two changed copies */
const variantCases: [copy: "noneg" | "nocount", checks: Partial<Checks>, args: string[], stdin: string][] = [
  ["noneg", { neg: false }, ["-a", "--precision=-1"], "1 2\n"], ["noneg", { neg: false }, ["-a", "--precision=-12"], "1 2\n"],
  ["noneg", { neg: false }, ["-a", "--precision=-2147483648"], "5\n"], ["noneg", { neg: false }, ["-a", "--precision=-1"], ""],
  ["noneg", { neg: false }, ["--precision=-1"], "1\n"], ["noneg", { neg: false }, ["-a", "--precision=2"], "1 2\n"], ["noneg", { neg: false }, [], "3 4 5\n"],
  ["noneg", { neg: false }, ["-a", "--precision=-1", "bad.txt"], ""],
  ["nocount", { count: false }, ["-a"], ""], ["nocount", { count: false }, ["-a", "--precision=2"], ""], ["nocount", { count: false }, ["-a", "--precision=0"], ""],
  ["nocount", { count: false }, [], ""], ["nocount", { count: false }, ["-a", "empty.txt"], ""], ["nocount", { count: false }, ["-a"], "3 4 5\n"],
  ["nocount", { count: false }, ["-a", "--precision=2147483647"], ""],
];
const vres = await pool(variantCases, 6, async ([v, , args, stdin]) => runJava(CP[v], "Sum", args, stdin, sandbox(FILES)));
variantCases.forEach(([v, chk, args, stdin], k) => compareRun("variants", `${v} ${JSON.stringify(args)} stdin=${JSON.stringify(stdin)}`, vres[k], S.run(args, { stdin, files: { ...FILES }, checks: chk })));

/* ---------------------------------------------------------------- 3. double formatting */
{
  const lines = [];
  const g = ((seed) => () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32))(7);
  for (let i = 0; i < 60000; i++) {
    const kind = g();
    const count = kind < 0.5 ? 1 + Math.floor(g() * 12) : kind < 0.8 ? 1 + Math.floor(g() * 1000) : 1 + Math.floor(g() * 5000000);
    const sum = kind < 0.3 ? Math.floor(g() * 200) - 100 : Math.floor((g() * 2 - 1) * 2147483648) * (g() < 0.3 ? Math.floor(g() * count) + 1 : 1);
    lines.push(`${sum} ${count} ${[0, 1, 2, 3, 5, 10, 15, 16, 17, 18, 20, 25, 40][Math.floor(g() * 13)]}`);
  }
  for (const t of ["1 8 2", "-2 5 0", "-1 2 0", "5 2 0", "1 3 30", "1 2000 3", "1 1999 5", "2147483647 1 2", "-2147483648 1 0", "0 5 2", "1 10 1", "3 2 0",
    "-3 2 0", "-5 2 0", "1 1000 3", "1 999 3", "10000000 1 1", "9999999 1 1", "1 3 16", "2 3 16", "2 3 17", "1 7 20", "9223372036854775807 1 3", "-9223372036854775808 3 2",
    "4294967294 2 0", "-4294967296 3 5", "7 2 1", "15 4 1", "25 4 1", "35 4 1", "45 8 2", "1 1 0", "0 1 0", "-1 3 0"]) lines.push(t);
  const out = execFileSync("java", [...JOPTS, "-cp", CP.fmt, "FormatMany"], { input: lines.join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 28 }).trim().split("\n");
  ok("format", out.length === lines.length, `FormatMany printed ${out.length} lines for ${lines.length}`);
  for (const line of out) {
    const [lhs, ts, fx] = line.split(" | ");
    const [s, c, p] = lhs.split(" ");
    const avg = Number(BigInt(s)) / Number(BigInt(c));
    ok("format", S.javaToString(avg) === ts && S.javaFixed(avg, Number(p)) === fx, `${lhs}: java ${ts} | ${fx}, sim ${S.javaToString(avg)} | ${S.javaFixed(avg, Number(p))}`);
  }
}

/* ---------------------------------------------------------------- 4. real bash vs the simulator's shell */
const REDIRECT_SESSION = ["java Sum -a > avg.txt", "echo $?", "java Sum -a nums.txt > avg.txt", "echo $?", "cat avg.txt"];
{
  const binDir = join(work, "bin");
  mkdirSync(binDir);
  // `java` on the shell's PATH runs the real JVM with Sum on the classpath; javac is a no-op that succeeds
  writeFileSync(join(binDir, "javac"), "#!/bin/sh\nexit 0\n", { mode: 0o755 });
  const realJava = execFileSync("sh", ["-c", "command -v java"], { encoding: "utf8" }).trim();
  writeFileSync(join(binDir, "java"), `#!/bin/sh\nexec "${realJava}" ${JOPTS.join(" ")} -cp "${CP.orig}" "$@"\n`, { mode: 0o755 });
  const SESSIONS = [
    ["java Sum nums.txt > total.txt", "echo $?", "cat total.txt", "java Sum bad.txt > total.txt", "echo $?", "cat total.txt"],
    REDIRECT_SESSION,
    ["java Sum nums.txt > total.txt", "echo $?", "cat total.txt"],
    ["java Sum bad.txt > total.txt", "echo $?", "cat total.txt"],
    ["java Sum nums.txt > total.txt; echo $?", "java Sum bad.txt > total.txt; echo $?", "cat total.txt"],
    ["java Sum -a", "echo $?", "echo $?"],
    ["java Sum --help", "echo $?"],
    ["java Sum bad.txt 2> errors.txt", "echo $?", "cat errors.txt"],
    ["java Sum bad.txt > out.txt 2>&1", "cat out.txt", "echo $?"],
    ["java Sum bad.txt 2>&1 > out.txt", "cat out.txt"],
    ["java Sum nums.txt >> log.txt", "java Sum nums.txt >> log.txt", "cat log.txt"],
    ["java Sum < nums.txt", "java Sum -a < nums.txt", "java Sum < bad.txt", "echo $?"],
    ["java Sum nums.txt && echo ok", "java Sum bad.txt && echo ok", "java Sum bad.txt || echo failed"],
    ["cat nums.txt | java Sum", "cat bad.txt | java Sum -a", "echo $?"],
    ["java Sum nums.txt | java Sum -a", "java Sum bad.txt | java Sum", "echo $?"],
    ["echo 1 2 3 | java Sum -a --precision=2", "echo $?"],
    ["java Sum missing.txt", "echo $?", "ls"],
    ["java Sum nums.txt > nums.txt", "cat nums.txt", "java Sum nums.txt", "echo $?"],
    ["java Sum . ", "java Sum nums.txt/x", "java Sum nums.txt/", "echo $?"],
    ["java Sum 'my file.txt'", "java Sum my file.txt", "echo $?"],
    ["java Sum -a --precision=-1 < nums.txt", "echo $?", "java Sum -a --precision=2 < nums.txt"],
    ["rm total.txt", "echo $?", "java Sum nums.txt > total.txt", "rm total.txt", "ls", "cat total.txt", "echo $?"],
    ["frobnicate", "echo $?", "echo $?"],
    ["java Sum -a 2> /dev/null", "echo $?"],
    ["echo \"a $? b\"", "echo 'a $? b'", "echo $HOME$?"],
    ["java Sum *.txt", "echo $?"],
    ["echo -n 5 6 | java Sum", "echo 7 > n.txt", "java Sum n.txt"],
    ["javac Sum.java", "echo $?", "java Sum nums.txt; java Sum bad.txt; echo $?"],
  ];
  // /dev/null is a real device; the simulator has no devices, so that session is compared only on what it prints to the terminal before it
  const files = { "nums.txt": "3 4 5\n", "bad.txt": "3 x\n", "my file.txt": "10 20\n" };
  let compared = 0;
  for (const session of SESSIONS) {
    if (session.some((l) => l.includes("/dev/null"))) continue;
    const cwd = sandbox(files);
    const sh = S.createShell({ files: { ...files } });
    let last: number | null = 0; // each bash -c starts fresh, so seed $? with the previous line's status
    for (const line of session) {
      const sim = sh.exec(line, "");
      const real: SpawnSyncReturns<string> = spawnSync("bash", ["--noprofile", "--norc", "-c", `cd "${cwd}"; (exit ${last}); ${line}`], { encoding: "utf8", env: { PATH: `${binDir}:/usr/bin:/bin`, LANG: "C.UTF-8" }, input: "" });
      const simOut = sim.entries.filter((e) => e.kind === "out").map((e) => `${e.text}\n`).join("");
      const simErr = sim.entries.filter((e) => e.kind === "err").map((e) => `${e.text}\n`).join("");
      const realErr = real.stderr.replace(/^bash: line \d+: /gm, "bash: ");
      ok("shell", real.stdout === simOut && realErr === simErr && real.status === sim.status,
        `bash: ${line}\n  bash: ${JSON.stringify({ out: real.stdout, err: realErr, status: real.status })}\n  sim:  ${JSON.stringify({ out: simOut, err: simErr, status: sim.status })}`);
      last = real.status;
      compared++;
    }
    // the working directory ends up the same
    const realFiles = Object.fromEntries(readdirSync(cwd).map((f) => [f, readFileSync(join(cwd, f), "utf8")]));
    ok("shell", JSON.stringify(Object.keys(realFiles).sort()) === JSON.stringify(Object.keys(sh.files).sort()) && Object.keys(realFiles).every((f) => realFiles[f] === sh.files[f]),
      `files after ${JSON.stringify(session)}: bash ${JSON.stringify(realFiles)} vs sim ${JSON.stringify(sh.files)}`);
  }
  console.log(`shell: ${compared} lines compared with real bash`);
}

/* ---------------------------------------------------------------- 5. Lecture 1's Sum */
for (const stdin of ["3 4 5", "1 2 three 4", "2147483647 1", "", "2147483648", "-2147483648 -1", "1,000 2", "5 6\n7"]) {
  const real = await runJava(CP.l1, "Lecture1Sum", [], stdin, sandbox({}));
  const sim = S.runLecture1(stdin);
  ok("lecture1", real.stdout === sim.stdout && real.status === 0, `Lecture 1 Sum on ${JSON.stringify(stdin)}: ${JSON.stringify(real.stdout)} vs ${JSON.stringify(sim.stdout)}`);
}

/* ---------------------------------------------------------------- 6. out of memory */
{
  const args = ["-a", "--precision=2147483647"];
  const real = await runJava(CP.orig, "Sum", args, "1\n", sandbox(FILES));
  // The detail after "OutOfMemoryError:" depends on the machine's heap size; the class and the frames don't.
  const oomSim = S.run(args, { stdin: "1\n" });
  const cls = (e: string) => e.split("\n")[0].replace(/(OutOfMemoryError):.*/, "$1");
  ok("oom", real.stdout === "" && real.status === oomSim.status && cls(real.stderr) === cls(oomSim.stderr) && firstLineAndMain(real.stderr).split("\n")[1] === firstLineAndMain(oomSim.stderr).split("\n")[1],
    `Sum -a --precision=2147483647 on 1 (the notes' footnote): java ${cls(real.stderr)}, sim ${cls(oomSim.stderr)}`);
  ok("oom", real.stderr.split("\n").slice(1).join("\n").trim() === S.run(args, { stdin: "1\n" }).stderr.split("\n").slice(1).join("\n").trim(), "OOM trace frames match this JDK exactly");
  if (process.env.FULL) {
    for (const [p, stdin] of [[2147483637, "1"], [2147483638, "1"], [2147483635, "-12"], [2147483632, "123456"], [2147483633, "123456"]] as [number, string][]) {
      const a = ["-a", `--precision=${p}`];
      const rr = await runJava(CP.orig, "Sum", a, stdin, sandbox(FILES), { countOnly: true });
      const sim = S.run(a, { stdin });
      if (sim.abbreviated) ok("oom", rr.status === 0 && rr.length === sim.abbreviated.length && rr.zerosAfter && rr.stdout.startsWith(sim.stdout.replace(/…\n$/, "").slice(0, 60)), `p=${p} prints ${rr.length} chars (sim ${sim.abbreviated.length})`);
      else compareRun("oom", `p=${p} on ${stdin}`, rr, sim);
    }
  }
}


/* ---------------------------------------------------------------- 7. the small methods: Methods.java vs methods-sim.js */
compile(join(here, "java", "Methods.java"), join(work, "methods"));
const javaRun = (calls: string[]) => execFileSync("java", [...JOPTS, "-cp", join(work, "methods"), "Methods"], { input: calls.join("\n") + "\n", encoding: "utf8", maxBuffer: 1 << 26 }).trimEnd().split("\n");
{
  const javaSrc = readFileSync(join(here, "java", "Methods.java"), "utf8");
  for (const [name, text] of Object.entries(M.SRC)) {
    const at = (ind: string) => javaSrc.includes(text.split("\n").map((l: string) => ind + l).join("\n"));
    ok("methods", at("    ") || at("        "), `methods-sim.js SRC.${name} appears word for word in Methods.java`);
  }
  const A = (s: number[]) => (s.length ? s.join(",") : "-");
  const arrays = (len: number, vals: number[]) => { const out: number[][] = []; const rec = (p: number[]) => { if (p.length === len) { out.push(p); return; } for (const v of vals) rec([...p, v]); }; rec([]); return out; };
  const small: number[][] = []; for (let len = 0; len <= 4; len++) small.push(...arrays(len, [0, 1, 2]));
  const calls: string[] = [];
  for (const a of small) {
    for (let lo = 0; lo <= a.length; lo++) for (let hi = lo; hi <= a.length; hi++) for (let x = 0; x <= 3; x++) for (const f of ["indexOf1", "indexOf4", "indexOfLate"]) calls.push(`${f} ${A(a)} ${lo} ${hi} ${x}`);
    for (let x = 0; x <= 3; x++) calls.push(`countFront ${A(a)} ${x}`, `countBack ${A(a)} ${x}`);
    for (let n = 0; n <= a.length; n++) for (let x = 0; x <= 3; x++) for (const i of [1, 2, 3, 4]) calls.push(`removeValue${i} ${A(a)} ${n} ${x}`);
  }
  for (let n = 1; n <= 2000; n++) calls.push(`isPrime ${n}`);
  for (const n of [10007, 10201, 22801, 994009, 1000003]) calls.push(`isPrime ${n}`);
  for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) calls.push(`min ${a} ${b}`, ...(a && b ? [`quadrant ${a} ${b}`] : []));
  for (let b = -3; b <= 3; b++) for (let n = 0; n <= 5; n++) calls.push(`pow ${b} ${n}`, `powRec ${b} ${n}`);
  for (let n = 0; n <= 12; n++) calls.push(`sumUpTo ${n}`);
  const real = javaRun(calls);
  ok("methods", real.length === calls.length, `Methods.java answered ${real.length} of ${calls.length} calls`);
  calls.forEach((c, i) => ok("methods", M.run(c) === real[i], `${c}: java ${real[i]}, sim ${M.run(c)}`));
  console.log(`methods: ${calls.length} calls compared with Methods.java`);
}

/* ---------------------------------------------------------------- 8. the page: every key, stepper and claimed run */
{
  const html = readFileSync(join(here, "../../../site/cse331/w02/index.html"), "utf8");
  const key = (id: string) => { const k = keys[id]; ok("keys", k !== undefined, `key ${id} exists`); return k ? String(k.answer) : undefined; };
  // a key may list other accepted spellings after "|"; its first answer must be the computed one
  const keyIs = (id: string, want: unknown, why: string) => ok("keys", String(key(id)).split("|")[0] === String(want), `${id}: key ${key(id)} vs ${why || "computed"} ${want}`);
  const java1 = (call: string) => javaRun([call])[0];

  // every item on the page has a key, and every key belongs to an item on the page
  const items = [...html.matchAll(/class="check" data-id="([^"]+)"/g)].map((m) => m[1]);
  for (const t of html.matchAll(/<article class="task" data-id="([^"]+)">([\s\S]*?)<\/article>/g)) for (const p of t[2].matchAll(/data-part="([^"]+)"/g)) items.push(`${t[1]}.${p[1]}`);
  for (const id of items) ok("keys", id in keys, `${id} has a key in keys.js`);
  for (const id of Object.keys(keys)) ok("keys", items.includes(id), `keys.js entry ${id} is on the page`);

  /* ---- Lecture 3: Sum runs (Sum.java is matched to the simulator in groups 1 and 2) */
  const FS = { "nums.txt": "3 4 5\n", "bad.txt": "3 x\n" };
  const run = (args: string[], stdin = "", checks?: Partial<Checks>) => S.run(args, { stdin, files: { ...FS }, checks });
  { // the stepper on #l3-batch: java Sum bad.txt
    const r = run(["bad.txt"]);
    ok("page", r.stdout === "" && r.stderr === "Sum: not an integer: x\n" && r.status === 1, `java Sum bad.txt prints the stepper's message, status 1: ${JSON.stringify({ out: r.stdout, err: r.stderr, status: r.status })}`);
    const sumSrc = readFileSync(join(here, "java", "Sum.java"), "utf8").split("\n");
    const box = /<div class="code-step">\s*<pre class="code" data-src="sum"[\s\S]*?<\/ol>/.exec(html)![0];
    for (const li of box.matchAll(/<li data-line="([^"]+)">([\s\S]*?)<\/li>/g)) {
      const lines = String(li[1]).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });
      const quoted = [...li[2].matchAll(/<span class="mth"><code>([^<]*)<\/code>/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&"));
      for (const q of quoted) ok("page", lines.some((n) => sumSrc[n - 1].includes(q)), `Sum stepper step ${li[1]} quotes code on its lines: ${q}`);
    }
  }
  keyIs("cse331-w2-l3-qc-args-file", "file", "Sum takes 3 for a file");
  ok("page", run(["-a", "3", "4", "5"]).stderr === "Sum: too many file arguments: 4\n", "java Sum -a 3 4 5 says too many file arguments: 4");
  ok("page", run(["nums.txt"]).stdout === "12\n" && run(["-a"]).stderr === "Sum: cannot average zero values\n" && run([], "2147483648\n").stderr === "Sum: not an integer: 2147483648\n", "the manual page's three runs");
  { const manual = readFileSync(join(here, "java", "Sum.java"), "utf8").split("\n").slice(4, 19).join("\n");
    ok("page", !/error|exit|status|not an integer/i.test(manual), "the manual (lines 5-19) says nothing about errors or exit status");
    keyIs("cse331-w2-l3-qc-manual-word", "no", "manual silent"); }
  { const nan = run(["-a"], "", { count: false });
    ok("page", nan.stdout === "NaN\n" && nan.status === 0, "without lines 73-75, java Sum -a prints NaN with status 0");
    keyIs("cse331-w2-l3-qc-nan-script", nan.status === 0 ? "no" : "yes", "status-0 run"); }
  keyIs("cse331-w2-l3-p-runs.word", run([], "1 2 three 4\n").stderr.trimEnd(), "Sum");
  keyIs("cse331-w2-l3-p-runs.word-stream", run([], "1 2 three 4\n").stdout === "" ? "stderr" : "stdout", "Sum");
  keyIs("cse331-w2-l3-p-runs.big", run([], "2147483647 1\n").stdout.trimEnd(), "Sum");
  keyIs("cse331-w2-l3-p-runs.precision", run(["-a", "--precision=2", "nums.txt"]).stdout.trimEnd(), "Sum");
  keyIs("cse331-w2-l3-p-runs.two-files", run(["nums.txt", "bad.txt"]).stderr.trimEnd(), "Sum");
  { // problem 2: the redirect session (also run in real bash in group 4)
    const sh = S.createShell({ files: { ...FS } });
    const outs = REDIRECT_SESSION.map((line) => sh.exec(line, "").entries);
    const text = (es: Entry[], kind: string) => es.filter((e) => e.kind === kind).map((e) => e.text).join("\n");
    const sh2 = S.createShell({ files: { ...FS } });
    sh2.exec(REDIRECT_SESSION[0], "");
    keyIs("cse331-w2-l3-p-redirect.a-terminal", text(outs[0], "err"), "shell");
    keyIs("cse331-w2-l3-p-redirect.a-file", (sh2.files["avg.txt"] || "").trimEnd(), "shell");
    keyIs("cse331-w2-l3-p-redirect.a-status", text(outs[1], "out"), "shell");
    keyIs("cse331-w2-l3-p-redirect.b-file", sh.files["avg.txt"].trimEnd(), "shell");
    keyIs("cse331-w2-l3-p-redirect.b-status", text(outs[3], "out"), "shell");
    ok("page", text(outs[2], "out") === "" && text(outs[2], "err") === "", "line 3 shows nothing on the terminal");
  }
  { const bad = run(["bad.txt"]);
    keyIs("cse331-w2-l3-repair-manual.error-status", bad.status, "fail's status");
    keyIs("cse331-w2-l3-repair-manual.message-stream", bad.stdout === "" && bad.stderr ? "stderr" : "stdout", "fail's stream");
    ok("page", S.scannerInt("-2147483648") !== null && S.scannerInt("-2147483649") === null, "Scanner accepts -2147483648 and not one less");
    keyIs("cse331-w2-l3-repair-manual.smallest-int", "-2147483648", "int range");
    keyIs("cse331-w2-l3-repair-manual.empty-sum", run([], "").stdout.trimEnd(), "Sum on no input"); }
  { const neg = run(["-a", "--precision=-1"], "1 2\n", { neg: false });
    ok("page", neg.how === "exception" && neg.endLine === 78 && neg.stdout === "" && /UnknownFormatConversionException/.test(neg.stderr), "without lines 40-43: a stack trace at line 78");
    keyIs("cse331-w2-l3-p-no-negative.format", `%.${-1}f%n`, "line 78's format");
    keyIs("cse331-w2-l3-p-no-negative.trace", neg.how === "exception" ? "yes" : "no", "the run");
    keyIs("cse331-w2-l3-p-no-negative.status", neg.status, "the run");
    keyIs("cse331-w2-l3-quiz-stack-trace-status", neg.status, "a stack-trace run");
    keyIs("cse331-w2-l3-p-no-negative.with-check", run(["-a", "--precision=-1"], "1 2\n").stderr.trimEnd(), "Sum"); }

  /* ---- Section 1: specs compared by enumerating every outcome on small inputs */
  const arrays = (len: number, vals: number[]) => { const out: number[][] = []; const rec = (p: number[]) => { if (p.length === len) { out.push(p); return; } for (const v of vals) rec([...p, v]); }; rec([]); return out; };
  const small: number[][] = []; for (let len = 0; len <= 4; len++) small.push(...arrays(len, [0, 1, 2]));
  const matches = (a: number[], lo: number, hi: number, x: number) => { const r: number[] = []; for (let i = lo; i < hi; i++) if (a[i] === x) r.push(i); return r; };
  // indexOf specs A-E (and E2: E with its @throws turned into a @requires); outcomes are an index, -1 or "throw"
  /** What a call returns: an index, -1, or "throw" for an exception. A spec sees the indices that match (m). */
  type Outcome = number | "throw";
  type IxSpec = { pre: (m: number[]) => boolean; ok: (m: number[], o: Outcome) => boolean };
  const IX: Record<string, IxSpec> = {
    A: { pre: (m) => m.length > 0, ok: (m, o) => (m as Outcome[]).includes(o) },
    B: { pre: () => true, ok: (m, o) => (m.length ? o === m[0] : o === -1) },
    C: { pre: () => true, ok: (m, o) => (m.length ? o === m[m.length - 1] : o === -1) },
    D: { pre: () => true, ok: (m, o) => (m.length ? (m as Outcome[]).includes(o) : o === -1) },
    E: { pre: () => true, ok: (m, o) => (m.length ? o === m[0] : o === "throw") },
    E2: { pre: (m) => m.length > 0, ok: (m, o) => (m.length ? o === m[0] : false) },
  };
  const ixInputs: number[][] = []; for (const a of small) for (let lo = 0; lo <= a.length; lo++) for (let hi = lo; hi <= a.length; hi++) for (let x = 0; x <= 2; x++) ixInputs.push(matches(a, lo, hi, x).concat([]));
  const ixOutcomes: (m: number[]) => Outcome[] = () => [-1, "throw", 0, 1, 2, 3];
  const ixStronger = (s1: string, s2: string) => ixInputs.every((m) => !IX[s2].pre(m) || (IX[s1].pre(m) && ixOutcomes(m).every((o) => !IX[s1].ok(m, o) || IX[s2].ok(m, o))));
  const relOf = (st: (x: string, y: string) => boolean) => (x: string, y: string) => (st(x, y) && st(y, x) ? "same" : st(x, y) ? "stronger" : st(y, x) ? "weaker" : "incomparable");
  const ixRel = relOf(ixStronger);
  for (const [part, x, y] of [["a-d", "A", "D"], ["b-d", "B", "D"], ["b-c", "B", "C"], ["c-d", "C", "D"], ["b-e", "B", "E"], ["d-e", "D", "E"]])
    keyIs(`cse331-w2-s1-indexof-table.${part}`, ixRel(x, y), `enumerated ${x} vs ${y}`);
  keyIs("cse331-w2-l3-qc-add-requires-d", ixRel("A", "D"), "enumerated (D plus x-occurs) vs D");
  keyIs("cse331-w2-s1-qc-throws-to-requires", ixRel("E2", "E"), "enumerated E2 vs E");
  ok("page", M.indexOf1([5, 1, 5, 2, 5], 0, 5, 5) === 0 && M.indexOf4([5, 1, 5, 2, 5], 0, 5, 5) === 4, "#l3-strength and #l4-spec-based: implementation 1 returns 0, implementation 4 returns 4");

  // removeValue: four implementations, four specs
  const sorted = (v: number[]) => [...v].sort().join();
  const RA = (old: number[], n: number, x: number, nw: number[], ret: number) => { const i = old.slice(0, n).indexOf(x); if (i < 0) return ret === n && nw.join() === old.join(); const e = [...old.slice(0, i), ...old.slice(i + 1, n)]; return ret === n - 1 && nw.slice(0, n - 1).join() === e.join() && nw.slice(n).join() === old.slice(n).join(); };
  /** A removeValue spec: whether a call (a, n, x) is allowed, and whether it allows a return value and the array after. */
  type RvSpec = { pre: (old: number[], n: number, x?: number) => boolean; ok: (old: number[], n: number, x: number, nw: number[], ret: number) => boolean };
  const RS: Record<string, RvSpec> = {
    A: { pre: () => true, ok: RA },
    B: { pre: () => true, ok: (old, n: number, x, nw, ret: number) => { const i = old.slice(0, n).indexOf(x); if (i < 0) return ret === n && nw.join() === old.join(); const rest = [...old.slice(0, i), ...old.slice(i + 1, n)]; return ret === n - 1 && sorted(nw.slice(0, n - 1)) === sorted(rest) && nw.slice(n).join() === old.slice(n).join(); } },
    C: { pre: () => true, ok: (old, n, x, nw, ret) => { const rest = old.slice(0, n).filter((v) => v !== x); return ret === rest.length && nw.slice(0, rest.length).join() === rest.join() && nw.slice(n).join() === old.slice(n).join(); } },
    D: { pre: (old, n: number) => new Set(old.slice(0, n)).size === n, ok: RA },
  };
  const meets = (impl: number, spec: string) => { for (const a of small) for (let n = 0; n <= a.length; n++) for (let x = 0; x <= 3; x++) { if (!RS[spec].pre(a, n, x)) continue; const nw = [...a]; const ret = M.REMOVE[impl](nw, n, x); if (!RS[spec].ok(a, n, x, nw, ret)) return false; } return true; };
  const setOf = (impl: number) => "ABCD".split("").filter((s) => meets(impl, s)).join("");
  for (const i of [1, 2, 3, 4]) keyIs(`cse331-w2-s1-which-specs.impl${i}`, setOf(i), `enumerated impl ${i}`);
  keyIs("cse331-w2-s1-qc-impl3-spec-a", meets(3, "A") ? "yes" : "no", "enumerated impl 3 vs A");
  { const t = (i: number) => java1(`removeValue${i} 4,8,4,6 4 4`);
    keyIs("cse331-w2-s1-run-impls.impl1-return", t(1).split(" ")[0], "Java");
    keyIs("cse331-w2-s1-run-impls.impl1-first", t(1).split(" ")[1].slice(1).split(",")[0], "Java");
    keyIs("cse331-w2-s1-run-impls.impl3-first", t(3).split(" ")[1].slice(1).split(",")[0], "Java");
    keyIs("cse331-w2-s1-run-impls.impl4-first", t(4).split(" ")[1].slice(1).split(",")[0], "Java");
    ok("page", t(3) === "3 {4,8,6,6}", `#s1-remove quick check: impl 3 leaves a[0..3] = {4, 8, 6} (${t(3)})`);
    const old = [4, 8, 4, 6], nw = [6, 8, 4, 6];
    ok("page", t(4) === "3 {6,8,4,6}" && !RS.A.ok(old, 4, 4, nw, 3) && RS.B.ok(old, 4, 4, nw, 3), "#s1-remove worked example: impl 4 gives {6, 8, 4, 6}, fails A, meets B"); }
  { // the four implementations #s1-practice prints are Methods.java's, word for word
    const javaSrc = readFileSync(join(here, "java", "Methods.java"), "utf8");
    const grid = /<div class="code-grid">([\s\S]*?)<\/div>/.exec(html)![1];
    const blocks = [...grid.matchAll(/<pre class="code">([\s\S]*?)<\/pre>/g)].map((b) => b[1].replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").split("\n").slice(1));
    ok("page", blocks.length === 4, "#s1-practice shows four implementations");
    blocks.forEach((b, i) => ok("page", javaSrc.includes(b.map((l) => (l ? "            " + l : l)).join("\n")), `#s1-practice Impl ${i + 1} is Remove${i + 1}.removeValue's body`));
  }
  const outs = (len: number) => arrays(len, [0, 1, 2, 3]);
  type RvInput = { a: number[]; n: number; x: number };
  const allowedOf = (spec: string, inp: RvInput) => { const r: string[] = []; for (let ret = 0; ret <= inp.n; ret++) for (const nw of outs(inp.a.length)) if (RS[spec].ok(inp.a, inp.n, inp.x, nw, ret)) r.push(nw.join() + "|" + ret); return new Set(r); };
  const rvInputs: RvInput[] = []; for (const a of arrays(3, [0, 1, 2]).concat(arrays(2, [0, 1, 2]), arrays(4, [0, 1]))) for (let n = 0; n <= a.length; n++) for (let x = 0; x <= 2; x++) rvInputs.push({ a, n, x });
  const rvStronger = (s1: string, s2: string) => rvInputs.every((i) => !RS[s2].pre(i.a, i.n) || (RS[s1].pre(i.a, i.n) && [...allowedOf(s1, i)].every((o) => allowedOf(s2, i).has(o))));
  const rvRel = relOf(rvStronger);
  for (const [part, x, y] of [["a-b", "A", "B"], ["a-c", "A", "C"], ["c-d", "C", "D"], ["b-d", "B", "D"]])
    keyIs(`cse331-w2-s1-removevalue-strength.${part}`, rvRel(x, y), `enumerated ${x} vs ${y}`);
  { // square roots: S1-S3 by enumerating every outcome on small x
    const OUT: Outcome[] = [...Array.from({ length: 11 }, (_, i) => i - 5), "throw"];
    const SQ: Record<string, { pre: (x: number) => boolean; ok: (x: number, y: Outcome) => boolean }> = {
      S1: { pre: (x: number) => x >= 0, ok: (x: number, y) => y !== "throw" && y * y === x },
      S2: { pre: (x: number) => x >= 0, ok: (x: number, y) => y !== "throw" && y * y === x && y >= 0 },
      S3: { pre: () => true, ok: (x: number, y) => (x < 0 ? y === "throw" : y !== "throw" && y * y === x && y >= 0) },
    };
    const xs = Array.from({ length: 30 }, (_, i) => i - 5);
    const sqRel = relOf((a, b) => xs.every((x) => !SQ[b].pre(x) || (SQ[a].pre(x) && OUT.every((y) => !SQ[a].ok(x, y) || SQ[b].ok(x, y)))));
    const met = ["S1", "S2", "S3"].filter((s) => SQ[s].ok(4, -2));
    keyIs("cse331-w2-s1-sqrt-specs.s2-s1", sqRel("S2", "S1"), "enumerated");
    ok("page", sqRel("S3", "S2") === "stronger", "#s1-tags worked example: throws-on-negative is stronger than non-negative-root");
    keyIs("cse331-w2-s1-sqrt-specs.s3-s1", sqRel("S3", "S1"), "enumerated");
    keyIs("cse331-w2-s1-sqrt-specs.minus-two", met.join() === "S1" ? "s1" : met.join(), "enumerated"); }

  /* ---- Lecture 4 */
  ok("page", java1("indexOf1 3,0,7 0 3 7") === "2", "findsTheOnlyMatch: implementation 1 returns 2");
  for (const row of html.matchAll(/<tr data-call="([^"]+)" data-expect="([^"]+)">/g)) {
    const [a, lo, hi, x] = row[1].split(" ");
    const m = matches(a.split(",").map(Number), +lo, +hi, +x);
    ok("page", (m.length ? m.join("|") : "-1") === row[2], `#l4-inputs table row ${row[1]}: D allows ${m.length ? m.join("|") : "-1"}, table says ${row[2]}`);
  }
  { const a = [4, 9, 4], one = (lo: number, hi: number, x: number) => { const m = matches(a, lo, hi, x); return m.length ? m : [-1]; };
    keyIs("cse331-w2-l4-expected.x9", one(0, 3, 9).join(), "D");
    keyIs("cse331-w2-l4-expected.x4-count", one(0, 3, 4).length, "D");
    keyIs("cse331-w2-l4-expected.empty", one(1, 1, 4).join(), "D");
    keyIs("cse331-w2-l4-expected.lo", one(1, 3, 4).join(), "D");
    keyIs("cse331-w2-l4-expected.hi", one(0, 2, 4).join(), "D"); }
  { const rows: Record<number, [a: number[], lo: number, hi: number, x: number]> = { 1: [[3, 0, 7], 0, 3, 7], 2: [[3, 0, 7], 0, 3, 42], 3: [[5, 1, 5, 2, 5], 0, 5, 5], 4: [[3, 0, 7], 1, 1, 0], 5: [[], 0, 0, 3], 6: [[7, 0, 3], 0, 3, 7], 7: [[7, 0, 3], 1, 3, 7], 8: [[3, 0, 7], 0, 2, 7] };
    const art = /data-id="cse331-w2-l4-boundary-hunt">([\s\S]*?)<\/article>/.exec(html)![1];
    const shown = [...art.matchAll(/<tr><th>(\d)<\/th><td><code>\{([^}]*)\}<\/code><\/td><td>(\d+), (\d+)<\/td><td>(\d+)<\/td><\/tr>/g)].map((r) => `${r[1]} ${r[2].replace(/ /g, "")} ${r[3]} ${r[4]} ${r[5]}`);
    ok("page", shown.join(";") === Object.entries(rows).map(([k, [a, lo, hi, x]]) => `${k} ${a.join(",")} ${lo} ${hi} ${x}`).join(";"), `#l4-practice problem 2 shows the eight tests verify.ts runs: ${shown.join("; ")}`);
    const failing = Object.entries(rows).filter(([, [a, lo, hi, x]]) => { const m = matches(a, lo, hi, x); const o = java1(`indexOfLate ${a.length ? a.join(",") : "-"} ${lo} ${hi} ${x}`); return m.length ? !m.map(String).includes(o) : o !== "-1"; }).map(([k]) => k).join(",");
    keyIs("cse331-w2-l4-boundary-hunt.catching-tests", failing, "Java");
    ok("page", java1("indexOfLate 3,0,7 0 2 7") === "2", "#l4-inputs stepper: the late loop returns 2 on {3, 0, 7}, 0, 2, 7"); }
  { const specOk: Record<string, (m: number[], r: number) => boolean> = { B: (m, r: number) => (m.length ? r === m[0] : r === -1), C: (m, r: number) => (m.length ? r === m[m.length - 1] : r === -1), D: (m: number[], r: number) => (m.length ? m.includes(r) : r === -1) };
    const tests: Record<string, [a: number[], lo: number, hi: number, x: number, t: (r: number, a: number[]) => boolean]> = { "t-expects-2": [[3, 0, 7], 0, 3, 7, (r: number) => r === 2], "t-expects-minus-1": [[3, 0, 7], 0, 3, 42, (r: number) => r === -1], "t-expects-0": [[5, 1, 5, 2, 5], 0, 5, 5, (r: number) => r === 0], "t-in-range": [[5, 1, 5, 2, 5], 0, 5, 5, (r: number, a: number[]) => r >= 0 && r < 5 && a[r] === 5] };
    const OPTION: Record<string, string> = { BCD: "all", B: "smallest", BD: "smallest-some", "": "none" };
    for (const [part, [a, lo, hi, x, t]] of Object.entries(tests)) {
      const m = matches(a, lo, hi, x);
      const under = "BCD".split("").filter((sp) => [-1, ...Array.from({ length: hi - lo }, (_, i) => lo + i)].filter((r) => specOk[sp](m, r)).every((r) => t(r, a))).join("");
      ok("keys", under in OPTION, `${part}: specification-based under ${under}, which is one of the options`);
      keyIs(`cse331-w2-l4-spec-based-which.${part}`, OPTION[under], `enumerated under smallest-index, largest-index, some-match`);
    }
    keyIs("cse331-w2-l4-spec-based-which.c-expects", matches([5, 1, 5, 2, 5], 0, 5, 5).pop(), "C's largest index"); }
  keyIs("cse331-w2-l4-break-precondition.impl1", java1("indexOf1 3,0,7 0 4 7"), "Java");
  keyIs("cse331-w2-l4-break-precondition.impl4", java1("indexOf4 3,0,7 0 4 7") === M.THROW ? "yes" : "no", "Java");
  keyIs("cse331-w2-l4-break-precondition.promises", 4 <= 3 ? "yes" : "no", "hi 4 <= a.length 3");

  /* ---- Lecture 5 */
  ok("page", Array.from({ length: 11 }, (_, i) => java1(`isPrime ${i + 2}`) === String(M.primeTrue(i + 2))).every(Boolean) && java1("isPrime 121") === "true", "home and #l5-spec-only: the eleven tests pass, and isPrime(121) is true");
  ok("page", java1("min 1 2") === "1" && java1("pow 2 0") === "1" && java1("pow 2 1") === "2" && java1("quadrant 1 1") === "1" && java1("quadrant -1 -1") === "3", "the passing tests on #l5-branches, #l5-loops and #l5-enough pass");
  keyIs("cse331-w2-l5-find-the-mistake.min", java1("min 2 1"), "Java");
  keyIs("cse331-w2-l5-find-the-mistake.quadrant", java1("quadrant 1 -1"), "Java");
  keyIs("cse331-w2-l5-find-the-mistake.pow", java1("pow 3 2"), "Java");
  keyIs("cse331-w2-l5-find-the-mistake.powrec", java1("powRec 2 3"), "Java");
  const loopRuns = (n: number) => M.trace.isPrime(n).steps.filter((s) => /^k = /.test(s.lab) && s.line !== "5").length;
  { const wrong = [100, 121, 143, 169, 289].filter((n) => java1(`isPrime ${n}`) !== String(M.primeTrue(n))).join(",");
    keyIs("cse331-w2-l5-isprime.wrong-inputs", wrong, "Java");
    keyIs("cse331-w2-l5-isprime.runs-10007", loopRuns(10007), "counted");
    keyIs("cse331-w2-l5-isprime.runs-100", loopRuns(100), "counted");
    let first = 1; while (M.isPrime(first) === M.primeTrue(first)) first++;
    keyIs("cse331-w2-q2-first-bad-prime", first, "first wrong input");
    keyIs("cse331-w2-l5-qc-isprime-branch", Array.from({ length: 11 }, (_, i) => i + 2).every((n) => n < 100) ? 1 : 0, "tests 2-12 all take the true branch"); }
  { const body = (a: number[], lo: number, hi: number, x: number) => { let runs = 0; for (let i = lo; i < hi; i++) { runs++; if (a[i] === x) break; } return runs; };
    const counts = [body([3, 0, 7], 0, 3, 7), body([3, 0, 7], 0, 3, 42), body([5, 1, 5, 2, 5], 0, 5, 5), body([5, 1, 5, 2, 5], 0, 5, 5)];
    ok("page", counts.join() === "3,3,1,1", `#l5-loops quick check: the four tests run the body ${counts}`);
    keyIs("cse331-w2-l5-qc-indexof-zero", [0, 1].find((c) => !counts.includes(c)) ?? "none", "missing count"); }
  keyIs("cse331-w2-l5-count-impls.front", java1("countFront 5,1,5,2,5 5"), "Java");
  keyIs("cse331-w2-l5-count-impls.front-body", java1("countFront 5,1,5,2,5 5"), "Java (one body run per match)");
  keyIs("cse331-w2-l5-count-impls.back", java1("countBack 5,1,5,2,5 5"), "Java");
  { const bodyRuns = (n: number) => Math.max(0, n);
    const counts = new Set([0, 1, 2, 3].map(bodyRuns));
    ok("page", java1("sumUpTo 0") === "0" && java1("sumUpTo 1") === "1" && java1("sumUpTo 3") === "6" && counts.size === 4, "sumUpTo: 0, 1, 6 for n = 0, 1, 3");
    keyIs("cse331-w2-l5-plan-tests.fewest", 3, "three counts, one per test"); }

  /* ---- every traced stepper ends where Java does */
  const CALL: Record<string, string> = { isPrime: "isPrime", min: "min", quadrant: "quadrant", pow: "pow", indexOfLate: "indexOfLate", removeValue4: "removeValue4" };
  for (const m of html.matchAll(/data-trace="([^"]+)"/g)) {
    const [name, ...args] = m[1].split(" ");
    const parsed = args.map((a) => (a.includes(",") ? a.split(",").map(Number) : Number(a)));
    const t = (M.trace[name as keyof typeof M.trace] as Walk)(...parsed);
    const sim = name === "removeValue4" ? `${t.result} {${t.array!.join(",")}}` : t.result === "throw" ? M.THROW : String(t.result);
    ok("steppers", java1(`${CALL[name]} ${args.join(" ")}`) === sim, `stepper ${m[1]} ends with ${sim}, as Java does`);
    const src = M.SRC[name as keyof typeof M.SRC].split("\n");
    for (const s of t.steps) for (const r of String(s.line).split(",")) { const [a, b = a] = r.split("-").map(Number); ok("steppers", a >= 1 && b <= src.length && src[a - 1].trim() && src[b - 1].trim(), `stepper ${m[1]} highlights real lines (${s.line})`); }
    ok("steppers", t.steps.at(-1)!.mth === sim.split(" ")[0], `stepper ${m[1]}'s last step shows the result`);
  }

  /* ---- claims the review found wrong, now stated on the page */
  ok("page", /data-session='\[\["java Sum -a --precision=2147483647","1\\n"\]\]'/.test(html), "#l3-manual shows the out-of-memory run that group 6 compares with Java");
  { const oom = S.run(["-a", "--precision=2147483647"], { stdin: "1\n" });
    ok("page", oom.how === "exception" && oom.stdout === "" && oom.status === 1 && /OutOfMemoryError/.test(oom.stderr), "#l3-manual: nothing on standard output, a stack trace, status 1"); }
  { const empty = run([], "");
    ok("page", empty.stdout === "0\n" && empty.status === 0, "#l3-practice problem 6: with no -a, empty input sums to 0 with status 0, so count > 0 holds only if average is true"); }
  { const late = [...html.matchAll(/<span data-late="([^"]+)">([^<]+)<\/span>/g)];
    ok("page", late.length === 3, "#l4-inputs names three catching rows");
    for (const [, call, text] of late) {
      const got = java1(`indexOfLate ${call}`);
      const said = /throws/.test(text) ? M.THROW : /returns (-?\d+)/.exec(text)?.[1];
      ok("page", got === said, `#l4-inputs: indexOfLate ${call} ${text} (Java: ${got})`);
    }
    const catching = [...html.matchAll(/<tr data-call="([^"]+)" data-expect="([^"]+)">/g)].filter(([, c, want]) => !want.split("|").includes(java1(`indexOfLate ${c}`))).map((r) => r[1]);
    ok("page", catching.sort().join() === late.map((l) => l[1]).sort().join(), `#l4-inputs: the table rows the late loop gets wrong (${catching.join("; ")}) are the ones the rule names`); }

  /* ---- 9. narration, step by step, against the Java run under the debugger */
  const traceDir = join(work, "trace");
  compile(join(here, "java", "Tracer.java"), traceDir, join(here, "java", "Methods.java"), join(here, "java", "Sum.java"));
  const traceJava = (cls: string, method: string, javaArgs: string[], stdin: string, cwd: string) => {
    const out = execFileSync("java", ["-cp", traceDir, "Tracer", cls, method, ...JOPTS, "-cp", traceDir, ...javaArgs], { input: stdin, cwd, encoding: "utf8", maxBuffer: 1 << 26 });
    const rows = out.trim().split("\n").map((l): PlainRow => JSON.parse(l));
    return { lines: new Set(rows[0].lines), events: rows.filter((r): r is PlainState => "line" in r), ret: rows.find((r) => "return" in r)?.return };
  };
  const decode = (s: string) => s.replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const lineList = (spec: string) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });
  const same = (x: unknown, y: unknown) => JSON.stringify(x) === JSON.stringify(y);
  /** The locals at a step of the run, and $ret once the method has returned. */
  type Vars = Record<string, PlainValue | undefined>;
  /** A fact a step states, as a test of the run's state, and its text. */
  type Checked = { c: (S: Vars) => boolean; text: string };
  // A narration expression: numbers, the method's variables, a[i], {list}, + - * %, comparisons. Anything else is prose.
  const expr = (src: string, vars: Set<string>) => {
    const s = src.trim();
    if (!s || s.includes("..") || !/^[\w\s[\]{}(),+\-*%<>=!]*$/.test(s) || /(^|[^<>=!])=($|[^=])/.test(s)) return null;
    const ids = s.match(/[A-Za-z_]\w*/g) || [];
    if (ids.some((id: string) => !vars.has(id) && id !== "true" && id !== "false")) return null;
    const js = s.replace(/\{/g, "[").replace(/\}/g, "]").replace(/[A-Za-z_]\w*/g, (id) => (vars.has(id) ? `S[${JSON.stringify(id)}]` : id));
    try { return new Function("S", `return (${js});`) as (S: Vars) => unknown; } catch { return null; }
  };
  const CMP = /\s(<=|>=|==|!=|<|>)\s/;
  // "x = 1 + 1 = 2", "11 * 11 = 121 < 121 is false", "a[3] is past the end": a check on one state, or null for prose
  const claim = (text: string, vars: Set<string>) => {
    const past = /^(\w+)\[(.+)\] is past the end$/.exec(text.trim());
    if (past) { const i = expr(past[2], vars); return vars.has(past[1]) && i && ((S: Vars) => (i(S) as number) >= (S[past[1]] as PlainValue[]).length); }
    let t = text.trim(), want: boolean | undefined;
    const is = /^(.*) is (true|false)$/.exec(t);
    if (is) { t = is[1]; want = is[2] === "true"; }
    const segs = t.split(" = "), last = segs.at(-1)!, cmp = CMP.exec(last);
    if (segs.length < 2 && !cmp) return null;
    const fs = segs.map((g) => expr(g, vars)), left = cmp && expr(last.slice(0, cmp.index), vars);
    if (fs.some((f) => !f) || (cmp && !left)) return null;
    return (S: Vars) => { try {
      for (let i = 0; i + 1 < segs.length; i++) if (!same(fs[i]!(S), i + 2 === segs.length && cmp ? left!(S) : fs[i + 1]!(S))) return false;
      return cmp ? fs.at(-1)!(S) === (want ?? true) : want === undefined || fs.at(-1)!(S) === want;
    } catch { return false; } };
  };
  const clauses = (text: string) => { const out: string[] = []; let depth = 0, cur = ""; for (let i = 0; i < text.length; i++) { const c = text[i]; depth += c === "{" ? 1 : c === "}" ? -1 : 0; if (!depth && /^(; |, |: )/.test(text.slice(i, i + 2))) { out.push(cur); cur = ""; i++; } else cur += c; } return [...out, cur].filter((c) => c.trim()); };
  // the longest run of words in a clause of prose that states a checkable fact
  const proseClaim = (text: string, vars: Set<string>) => { const w = text.trim().split(/\s+/); for (let n = w.length; n > 0; n--) for (let s = 0; s + n <= w.length; s++) { const c = claim(w.slice(s, s + n).join(" "), vars); if (c) return { c, text: w.slice(s, s + n).join(" ") }; } return null; };

  // Split the run's steps among the narration's steps, in order: each narration step takes the next run of steps whose
  // lines it lights up, must light up no line with code that the run doesn't reach there, and each fact it states must
  // hold at one of its steps or just after. gaps: the narration may skip lines (the Sum stepper does).
  /** A narration step: the lines it lights up, those of them with code the run reaches, and the facts it states. */
  type Step = { lines: Set<number>; exec: Set<number>; claims: Checked[]; st: BoardStep };
  function fit(tr: ReturnType<typeof traceJava>, steps: Step[], gaps: boolean) {
    const E = tr.events, N = E.length;
    const at = (j: number): Vars => (j < N ? E[j].vars : { ...E[N - 1].vars, $ret: tr.ret });
    const memo = new Map<string, boolean>();
    let reached = 0;
    const f = (k: number, e: number): boolean => {
      const key = `${k},${e}`;
      if (memo.has(key)) return memo.get(key)!;
      reached = Math.max(reached, k);
      let res = false;
      const s = steps[k];
      if (k === steps.length) res = gaps || e === N;
      else if (!s.exec.size) res = s.claims.every(({ c }) => c(at(e))) && f(k + 1, e);
      else for (let start = e; start < N && !res && (gaps || start === e); start++) {
        const seen = new Set<number>();
        for (let end = start; end < N && s.lines.has(E[end].line); end++) {
          seen.add(E[end].line);
          if ([...s.exec].every((l) => seen.has(l)) && s.claims.every(({ c }) => { for (let j = start; j <= end + 1; j++) if (c(at(j))) return true; return false; }) && f(k + 1, end + 1)) { res = true; break; }
        }
      }
      memo.set(key, res);
      return res;
    };
    return { ok: f(0, 0), reached };
  }
  const stepClaims = (st: BoardStep, vars: Set<string>, { strict, ret }: { strict: boolean; ret: boolean }) => {
    const out: Checked[] = [];
    for (const c of clauses(st.lab)) { const k = claim(c, vars); if (k) out.push({ c: k, text: c }); }
    for (const c of clauses(st.mth)) {
      const k = claim(c, vars);
      if (k) out.push({ c: k, text: c });
      else if (ret && st.lab === "return") out.push({ c: (S: Vars) => "$ret" in S && String(S.$ret) === c.trim(), text: `returns ${c}` });
      else if (strict) ok("narration", false, `unchecked narration "${c}" (${st.lab})`);
    }
    for (const c of clauses(st.note)) { const k = proseClaim(c, vars); if (k) out.push(k); }
    return out;
  };

  let facts = 0;
  { // the traced steppers: Methods.java's own method, run under the debugger
    const JDI: Record<string, [cls: string, method: string]> = { isPrime: ["Methods", "isPrime"], min: ["Methods", "min"], quadrant: ["Methods", "quadrant"], pow: ["Methods", "pow"], indexOfLate: ["Methods$Late", "indexOf"], removeValue4: ["Methods$Remove4", "removeValue"] };
    /** A method's spec, called with the stepper's arguments and then the result: whether the result is right, and
        the result it promises. Written as methods, so each spec takes its own method's parameter types. */
    type MethodSpec = { ok?(...args: (PlainValue | undefined)[]): boolean; want?(...args: (number | number[])[]): unknown };
    const SPEC: Record<string, MethodSpec> = {
      isPrime: { ok: (n: number, r: boolean) => r === M.primeTrue(n) },
      min: { ok: (a: number, b: number, r: number) => r === Math.min(a, b), want: (a: number, b: number) => Math.min(a, b) },
      quadrant: { ok: (x: number, y: number, r: number) => r === (x > 0 ? (y > 0 ? 1 : 4) : y > 0 ? 2 : 3), want: (x: number, y: number) => (x > 0 ? (y > 0 ? 1 : 4) : y > 0 ? 2 : 3) },
      pow: { ok: (b: number, n: number, r: number) => r === b ** n, want: (b: number, n: number) => b ** n },
      indexOfLate: { ok: (a: number[], lo: number, hi: number, x: number, r: number) => { const m = matches(a, lo, hi, x); return m.length ? m.includes(r) : r === -1; }, want: (a: number[], lo: number, hi: number, x: number) => { const m = matches(a, lo, hi, x); return m.length === 0 ? -1 : m.length === 1 ? m[0] : undefined; } },
      removeValue4: {},
    };
    const javaSrc = readFileSync(join(here, "java", "Methods.java"), "utf8");
    const startLine = (name: string) => { for (const ind of ["    ", "        "]) { const i = javaSrc.indexOf(M.SRC[name as keyof typeof M.SRC].split("\n").map((l: string) => ind + l).join("\n")); if (i >= 0) return javaSrc.slice(0, i).split("\n").length; } return NaN; };
    for (const m of html.matchAll(/data-trace="([^"]+)"/g)) {
      const [name, ...args] = m[1].split(" ");
      const parsed = args.map((a) => (a.includes(",") ? a.split(",").map(Number) : Number(a)));
      const t = (M.trace[name as keyof typeof M.trace] as Walk)(...parsed);
      const tr = traceJava(JDI[name][0], JDI[name][1], ["Methods"], `${name} ${args.join(" ")}\n`, work);
      const base = startLine(name) - 1;
      tr.events = tr.events.map((e) => ({ ...e, line: e.line - base }));
      tr.lines = new Set([...tr.lines].map((l) => l - base));
      const vars = new Set(tr.events.flatMap((e) => Object.keys(e.vars)));
      const steps = t.steps.map((st) => {
        const lines = new Set(lineList(st.line));
        return { lines, exec: new Set([...lines].filter((l) => tr.lines.has(l))), claims: stepClaims(st, vars, { strict: true, ret: true }), st };
      });
      const ret = tr.ret, spec = SPEC[name];
      const last = t.steps.at(-1)!;
      ok("narration", name === "removeValue4" ? `${ret} {${t.array!.join(",")}}` === java1(`removeValue4 ${args.join(" ")}`) : String(ret) === java1(`${name} ${args.join(" ")}`), `debugger run of ${m[1]} returns what Methods.java prints`);
      if (spec.ok) {
        const right = spec.ok(...parsed, ret);
        if (/\bright\b/.test(last.note)) ok("narration", right, `stepper ${m[1]} says "right": the spec ${right ? "agrees" : "disagrees"}`);
        if (/\bwrong\b/.test(last.note)) ok("narration", !right, `stepper ${m[1]} says "wrong": the spec ${right ? "disagrees" : "agrees"}`);
        const promised = /promises (-?\d+)/.exec(last.note);
        if (promised) ok("narration", String(spec.want!(...parsed)) === promised[1], `stepper ${m[1]}: the spec promises ${spec.want!(...parsed)}, the note says ${promised[1]}`);
      }
      const r = fit(tr, steps, false);
      const n = steps.reduce((s, x) => s + x.claims.length, 0);
      ok("narration", r.ok, `stepper ${m[1]} doesn't match the Java run from step ${r.reached + 1}: ${JSON.stringify(t.steps[Math.min(r.reached, t.steps.length - 1)])}`);
      ok("narration", n >= t.steps.length, `stepper ${m[1]}: ${n} facts checked over ${t.steps.length} steps`);
      facts += n;
    }
  }
  { // #l3-batch: java Sum bad.txt under the debugger
    const box = /<div class="code-step">\s*<pre class="code" data-src="sum"[\s\S]*?<\/ol>/.exec(html)![0];
    const cwd = sandbox(FS);
    const tr = traceJava("Sum", "main", ["Sum", "bad.txt"], "", cwd);
    const real = spawnSync("java", [...JOPTS, "-cp", CP.orig, "Sum", "bad.txt"], { cwd, encoding: "utf8" });
    const seen = new Set(tr.events.map((e) => e.line));
    const vars = new Set(tr.events.flatMap((e) => Object.keys(e.vars)));
    const steps = [...box.matchAll(/<li data-line="([^"]+)"><span class="lab">([\s\S]*?)<\/span><span class="mth">([\s\S]*?)<\/span><span class="note">([\s\S]*?)<\/span><\/li>/g)].map(([, line, lab, mth, note]) => {
      const lines = new Set(lineList(line));
      const st = { line, lab: decode(lab), mth: decode(mth), note: decode(note) };
      const claims = stepClaims({ ...st, mth: "" }, vars, { strict: false, ret: false });
      for (const [, q] of st.note.matchAll(/"([^"]+)"/g)) claims.push({ c: (S: Vars) => Object.values(S).some((v) => v === q || (Array.isArray(v) && v.includes(q))), text: `"${q}"` });
      const said = /prints (.+) on standard error/.exec(st.note);
      if (said) ok("narration", real.stderr === `${said[1]}\n`, `Sum stepper: java Sum bad.txt prints ${JSON.stringify(real.stderr)} on standard error, the step says ${said[1]}`);
      const status = /exit status (\d+)/.exec(st.note);
      if (status) ok("narration", String(real.status) === status[1], `Sum stepper: exit status ${real.status}, the step says ${status[1]}`);
      for (const [, l] of st.note.matchAll(/Line (\d+)[^.]*never runs/g)) ok("narration", !seen.has(Number(l)), `Sum stepper: line ${l} never runs`);
      for (const [, l, fn] of st.note.matchAll(/line (\d+) calls (\w+)/g)) ok("narration", tr.events.some((e, i) => e.line === Number(l) && tr.events[i + 1]?.method === fn), `Sum stepper: line ${l} calls ${fn}`);
      return { lines, exec: new Set([...lines].filter((l) => tr.lines.has(l) || seen.has(l))), claims, st };
    });
    ok("narration", steps.length === 8, `the Sum stepper has 8 steps (${steps.length})`);
    const r = fit(tr, steps, true);
    ok("narration", r.ok, `Sum stepper doesn't match java Sum bad.txt from step ${r.reached + 1}: ${JSON.stringify(steps[Math.min(r.reached, steps.length - 1)].st)}`);
    ok("narration", steps.some((s) => s.claims.some((c) => /sum = 3/.test(c.text))), "Sum stepper: sum = 3, count = 1 is checked");
    facts += steps.reduce((s, x) => s + x.claims.length, 0);
  }
  { // #l4-test: the JUnit stepper's four steps
    const box = /<div class="code-step">\s*<pre class="code"><div class="ln"[\s\S]*?<\/ol>/.exec(html)![0];
    const src = [...box.matchAll(/<span class="src">([^<]*)<\/span>/g)].map((s) => decode(s[1]));
    const call = /assertEquals\((-?\d+), IndexOf\.indexOf\(a, (\d+), (\d+), (\d+)\)\)/.exec(src[3])!;
    const a = /\{([^}]*)\}/.exec(src[2])![1].split(",").map(Number);
    const [, , lo, hi, x] = call.map(Number);
    const want = matches(a, lo, hi, x), got = Number(java1(`indexOf1 ${a.join(",")} ${lo} ${hi} ${x}`));
    const items = [...box.matchAll(/<li data-line="([^"]+)">([\s\S]*?)<\/li>/g)].map((li) => decode(li[2].replace(/<span class="lab">[\s\S]*?<\/span>/, "")));
    ok("narration", want.length === 1 && Number(call[1]) === want[0], `#l4-test: the test expects ${call[1]}; D allows ${want}`);
    ok("narration", new RegExp(`\\{${a.join(", ")}\\}.*lo ${lo}, hi ${hi}, x ${x}`).test(items[0]), "#l4-test step 1 states the test's input");
    const step2 = [...(items[1].split("written first")[0].match(/-?\d+/g) || []), ...[...items[1].matchAll(/(?:is|exactly) (-?\d+)/g)].map((d) => d[1])];
    ok("narration", step2.length >= 3 && step2.every((d) => Number(d) === want[0]), `#l4-test step 2: every expected answer stated is ${want[0]}: ${items[1]}`);
    ok("narration", Number(/returns (-?\d+)/.exec(items[2])![1]) === got, `#l4-test step 3: implementation 1 returns ${got}`);
    const cmp = /assertEquals\((-?\d+), (-?\d+)\): (pass|fail)/.exec(items[3]);
    ok("narration", cmp && Number(cmp[1]) === want[0] && Number(cmp[2]) === got && (cmp[3] === "pass") === (want[0] === got), `#l4-test step 4: ${items[3]}`);
  }
  { // every repair the page proposes, compiled into Methods.java and run on a grid against the spec
    const javaSrc = readFileSync(join(here, "java", "Methods.java"), "utf8");
    const GRID: Record<string, () => number[][]> = {
      min: () => { const c: number[][] = []; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) c.push([a, b]); return c; },
      pow: () => { const c: number[][] = []; for (let b = -3; b <= 3; b++) for (let n = 0; n <= 6; n++) c.push([b, n]); return c; },
      isPrime: () => [...Array.from({ length: 2000 }, (_, i) => [i + 1]), [10007], [10201], [22801], [994009], [1000003]],
    };
    const SPECV: Record<string, (...args: number[]) => unknown> = { min: (a: number, b: number) => Math.min(a, b), pow: (b: number, n: number) => b ** n, isPrime: (n: number) => M.primeTrue(n) };
    const repairs = [...html.matchAll(/<code data-repair="(\w+) (\d+)">([^<]+)<\/code>/g)];
    ok("repairs", repairs.length === 3, `the page proposes ${repairs.length} repairs to the lecture's methods`);
    for (const [, name, lineNo, text] of repairs) {
      const lines = M.SRC[name as keyof typeof M.SRC].split("\n");
      const old = lines[Number(lineNo) - 1];
      const fixed = [...lines];
      fixed[Number(lineNo) - 1] = old.match(/^\s*/)![0] + decode(text);
      let patched: string | null = null;
      for (const ind of ["    ", "        "]) {
        const from = lines.map((l: string) => ind + l).join("\n");
        if (javaSrc.split(from).length === 2) patched = javaSrc.replace(from, fixed.map((l) => ind + l).join("\n"));
      }
      ok("repairs", patched, `${name}: the method appears once in Methods.java`);
      if (!patched) continue;
      const dir = join(work, `repair-${name}`);
      mkdirSync(join(dir, "src"), { recursive: true });
      writeFileSync(join(dir, "src", "Methods.java"), patched);
      compile(join(dir, "src", "Methods.java"), join(dir, "cls"));
      const grid = GRID[name]();
      const out = execFileSync("java", [...JOPTS, "-cp", join(dir, "cls"), "Methods"], { input: grid.map((g) => `${name} ${g.join(" ")}`).join("\n") + "\n", encoding: "utf8" }).trimEnd().split("\n");
      const bad = grid.filter((g, i) => out[i] !== String(SPECV[name](...g)));
      ok("repairs", bad.length === 0, `${name} with line ${lineNo} as "${decode(text)}" meets its spec on ${grid.length} inputs (wrong on ${bad.slice(0, 3).map((g) => g.join(",")).join("; ")})`);
      ok("repairs", grid.some((g) => M.run(`${name} ${g.join(" ")}`) !== String(SPECV[name](...g))), `${name}: the unrepaired method fails its spec somewhere on the grid`);
    }
  }
  console.log(`page: ${counts.keys || 0} key checks, ${counts.page || 0} claims, ${counts.steppers || 0} stepper checks, ${counts.narration || 0} narration checks (${facts} stated facts matched to the debugger's runs), ${counts.repairs || 0} repair checks`);
}

/* ---------------------------------------------------------------- 10. names: no letter or number name travels */
// The rendered text of every problem, quick check and page (labels, placeholders, options, keys.js feedback and
// stepper narration included) may use a single capital letter, a letter-digit name (S1, M2) or "impl"/"implementation"
// plus a number only where the same unit says what it stands for. NAMES lists those units; each name means one thing.
{
  const html = readFileSync(join(here, "../../../site/cse331/w02/index.html"), "utf8");
  const weekJs = readFileSync(join(here, "../../../site/cse331/w02/week.ts"), "utf8");
  const ent = (t: string) => t.replace(/&nbsp;/g, " ").replace(/&#10;/g, "\n").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  const rendered = (h: string) => {
    const attrs = [...h.matchAll(/\b(?:data-label|data-template|data-placeholder|aria-label|title)="([^"]*)"/g)].map((m) => ent(m[1]));
    const opts = [...h.matchAll(/data-options="([^"]*)"/g)].flatMap((m) => ent(m[1]).split("|").map((o) => o.slice(o.indexOf(":") + 1)));
    const body = h.replace(/<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>|<kbd[\s\S]*?<\/kbd>/g, " ").replace(/<[^>]+>/g, " ");
    return [ent(body), ...attrs, ...opts].map((t) => t.replace(/<code[\s\S]*?<\/code>/g, " ").replace(/<[^>]+>/g, " ")).join("\n");
  };
  const narration = (h: string) => [...h.matchAll(/data-trace="([^"]+)"/g)].flatMap((m) => {
    const [name, ...args] = m[1].split(" ");
    return (M.trace[name as keyof typeof M.trace] as Walk)(...args.map((a: string) => (a.includes(",") ? a.split(",").map(Number) : Number(a)))).steps.map((st) => `${st.lab}\n${st.note}`);
  }).join("\n");
  const feedback = (id: string) => Object.entries(keys).filter(([k]) => k === id || k.startsWith(id + ".")).flatMap(([, k]) => (k.misconceptions || []).map((mc) => mc.message)).join("\n");
  const units: { id: string; page: string; html: string; text?: string }[] = [];
  for (const page of html.matchAll(/<section class="page" id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)) {
    let rest = page[2];
    const cut = (re: RegExp) => { for (const u of rest.matchAll(re)) units.push({ id: u[1], page: page[1], html: u[0] }); rest = rest.replace(re, " "); };
    cut(/<article class="task" data-id="([^"]+)">[\s\S]*?<\/article>/g);
    cut(/<div class="check" data-id="([^"]+)">[\s\S]*?<p class="feedback" role="status"><\/p>\s*<\/div>/g);
    units.push({ id: page[1], page: page[1], html: rest });
  }
  for (const u of units) u.text = `${rendered(u.html)}\n${narration(u.html)}\n${feedback(u.id)}`;
  // week.js: the text its widgets show (text: "…" and the strings passed to out.replaceChildren and el())
  units.push({ id: "week.js", page: "home", html: "", text: [...weekJs.matchAll(/text: (["`])((?:(?!\1)[^\\]|\\.)*)\1|, (`)([^`]*)`/g)].map((m) => m[2] ?? m[4]).join("\n") });

  // "A" and "I" also start sentences; they count as names only before punctuation or a word that follows a name
  const REF_NEXT = /^(?:\s*(?:$|[.,;:)!?])|\s+(?:and|or|vs\.?|compared|is|are|meets|to|than|wants|asks|has|promises|allows|only)\b)/;
  const namesIn = (text: string) => {
    const out = new Map<string, string>();
    const add = (n: string, i: number) => { if (!out.has(n)) out.set(n, text.slice(Math.max(0, i - 40), i + 40).replace(/\s+/g, " ")); };
    for (const m of text.matchAll(/(?<![\w'’.\-\/[=⌃])([A-Z])(?![\w'’\-\]])/g)) if (!"AI".includes(m[1]) || REF_NEXT.test(text.slice(m.index + 1))) add(m[1], m.index);
    for (const m of text.matchAll(/(?<![\w-])([A-Z]\d)(?![\w-])/g)) add(m[1], m.index);
    for (const m of text.matchAll(/\b(impl(?:ementation)?s?)\.?\s+(\d)\b/gi)) add(`impl ${m[2]}`, m.index);
    return out;
  };
  // unit id -> names it may use, what they mean, and the markup in that unit that states it
  const at = (re: RegExp) => (h: string) => re.test(h);
  const listed = (names: string[], mark: (n: string) => (h: string) => boolean) => Object.fromEntries(names.map((n) => [n, mark(n)]));
  const th = (n: string) => at(new RegExp(`<th>${n}</th><td>`)), bold = (n: string) => at(new RegExp(`<b>${n}\\.</b>`));
  const implCode = (n: string) => at(new RegExp(`// Impl ${n.slice(5)}: `)), implBold = (n: string) => at(new RegExp(`<b>Impl ${n.slice(5)}\\.</b>`));
  const generic = at(/\bS1\b[^.]{0,60}\bS2\b/);
  const IMPLS = ["impl 1", "impl 2", "impl 3", "impl 4"];
  const NAMES: Record<string, { means: string; names: Record<string, (h: string) => boolean> }> = {
    "cse331-w2-s1-indexof-table": { means: "indexOf spec (Section 1, Task 1)", names: listed(["A", "B", "C", "D", "E"], th) },
    "cse331-w2-s1-removevalue-strength": { means: "removeValue spec (Section 1, Task 2)", names: listed(["A", "B", "C", "D"], bold) },
    "cse331-w2-s1-which-specs": { means: "removeValue spec (Section 1, Task 2)", names: { ...listed(["A", "B", "C", "D"], bold), ...listed(IMPLS, implBold) } },
    "cse331-w2-s1-run-impls": { means: "removeValue spec (Section 1, Task 2)", names: listed(IMPLS, implCode) },
    "cse331-w2-l3-compare-manuals": { means: "Sum manual", names: listed(["M1", "M2"], bold) },
    "l3-strength": { means: "two specs being compared", names: { S1: generic, S2: generic } },
    "s1-practice": { means: "two specs being compared", names: { S1: generic, S2: generic } },
    "cse331-w2-q2-strength-rule": { means: "two specs being compared", names: { S1: generic, S2: generic } },
    "cheatsheet": { means: "two specs being compared", names: { S1: generic, S2: generic } },
  };
  // The section's own letters: Task 1's A-E are indexOf specs and Task 2's A-D are removeValue specs. Each problem
  // lists its specs in full; nowhere else in the week does a letter name anything.
  const COURSE_CLASH = new Set(["A", "B", "C", "D"]);
  const meaning: Record<string, Set<string>> = {};
  let found = 0;
  for (const u of units) {
    const allow: { means?: string; names: Record<string, (h: string) => boolean> } = NAMES[u.id] || { names: {} };
    for (const [n, where] of namesIn(u.text!)) {
      found++;
      ok("names", n in allow.names, `${u.id} (#${u.page}) uses "${n}" without saying what it is: …${where}…`);
      if (!(n in allow.names)) continue;
      ok("names", allow.names[n](u.html), `${u.id} (#${u.page}) uses "${n}" but doesn't define it in its own markup`);
      const kind = n.startsWith("impl") ? `${allow.means}: implementation` : allow.means!;
      (meaning[n] ||= new Set()).add(kind.replace(" spec (Section 1, Task 2): implementation", " implementation"));
    }
  }
  for (const [n, kinds] of Object.entries(meaning)) ok("names", kinds.size === 1 || (COURSE_CLASH.has(n) && kinds.size === 2), `"${n}" means ${kinds.size} things in the week: ${[...kinds].join("; ")}`);
  for (const id of Object.keys(NAMES)) ok("names", units.some((u) => u.id === id), `NAMES lists ${id}, which is on the page`);
  console.log(`names: ${units.length} units searched, ${found} letter or number names found, each defined where it's used`);
}

rmSync(work, { recursive: true, force: true });
console.log(`groups: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`${checks - fails}/${checks} checks match real Java and bash`);
process.exit(fails ? 1 : 0);
