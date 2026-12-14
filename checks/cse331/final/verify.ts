import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import type { Item } from "./units.ts";
import { MOCK_FINAL } from "./mock.ts";
import { EXTRA_MOCK } from "./extra-mock.ts";
import { EXTRA_MOCK_2 } from "./extra-mock-2.ts";
import { EXTRA_MOCK_3 } from "./extra-mock-3.ts";

let failures = 0;
const fail = (msg: string) => { failures++; console.log(`FAIL ${msg}`); };

const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
const text = (html: string) => unescape(html.replace(/<br\/?>/g, " ").replace(/<[^>]+>/g, "")).trim();
const codeBlocks = (html: string) => [...html.matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)].map((m) => m[1].includes('class="ln"')
  ? [...m[1].matchAll(/<span class="src">([\s\S]*?)<\/span><\/div>/g)].map((r) => unescape(r[1])).join("\n")
  : unescape(m[1].replace(/<\/?code>/g, "")).replace(/\n$/, ""));

const units = new Map(UNITS.map((u) => [u.id, parseUnit(u)]));
const question = (unit: string, n: number) => units.get(unit)![n - 1];
const itemId = (unit: string, q: number, label: string) => `cse331-fn-${unit}-q${q}-${label.toLowerCase()}`;

const page = readFileSync(join(ROOT, "site/cse331/final/index.html"), "utf8");
const onPage = new Map<string, string[]>();
let boxes = 0;
for (const t of page.matchAll(/<article class="task" data-id="([^"]+)"[\s\S]*?<\/article>/g)) {
  if (onPage.has(t[1])) fail(`${t[1]}: on the page twice`);
  const specs = [...t[0].matchAll(/data-part="(p\d+)" data-type="choice" data-answer="([^"]+)" data-options="([^"]+)"/g)];
  for (const [, part, answer, options] of specs) {
    const values = unescape(options).split("|").map((o) => o.slice(0, o.indexOf(":")));
    if (!values.includes(answer)) fail(`${t[1]}.${part}: key ${answer} is not one of its options ${values.join(", ")}`);
    boxes++;
  }
  onPage.set(t[1], specs.map((m) => m[2]));
}
const official = new Map<string, string[]>();
for (const [unit, qs] of units) for (const q of qs) for (const it of q.items) official.set(itemId(unit, q.n, it.label), it.keys.map((k) => k.value));
for (const p of MOCK_FINAL.pages) for (const part of p.parts) for (const it of part.items) official.set(`cse331-fn-${p.id}-${it.label.toLowerCase()}`, it.key);
for (const p of EXTRA_MOCK.pages) for (const part of p.parts) for (const it of part.items) official.set(`cse331-fn-${p.id}-${it.label.toLowerCase()}`, it.key);
for (const p of EXTRA_MOCK_2.pages) for (const part of p.parts) for (const it of part.items) official.set(`cse331-fn-${p.id}-${it.label.toLowerCase()}`, it.key);
for (const p of EXTRA_MOCK_3.pages) for (const part of p.parts) for (const it of part.items) official.set(`cse331-fn-${p.id}-${it.label.toLowerCase()}`, it.key);
for (const [id, keys] of official) {
  const mine = onPage.get(id);
  if (!mine) fail(`${id}: missing from the page`);
  else if (mine.join() !== keys.join()) fail(`${id}: page has ${mine.join("")}, the course has ${keys.join("")}`);
}
for (const id of onPage.keys()) if (!official.has(id)) fail(`${id}: on the page but not in the course's units or mock final`);
const key = (unit: string, q: number, label: string) => official.get(itemId(unit, q, label))!;
const mockKey = (q: number, label: string) => official.get(`cse331-fn-mock-q${q}-${label.toLowerCase()}`)!;
const emockKey = (q: number, label: string) => official.get(`cse331-fn-emock-q${q}-${label.toLowerCase()}`)!;
const emock2Key = (q: number, label: string) => official.get(`cse331-fn-emock2-q${q}-${label.toLowerCase()}`)!;
const emock3Key = (q: number, label: string) => official.get(`cse331-fn-emock3-q${q}-${label.toLowerCase()}`)!;

const practice = page.slice(page.indexOf('<section class="page" id="', page.indexOf('id="home"') + 1));
for (const leftover of ["highlighttable", "linenodiv", 'class="linenos"', 'class="highlight"', 'class="filename"', "row-text", "cse331-mt-", "\u0000"]) {
  if (page.includes(leftover)) fail(`the page still has ${JSON.stringify(leftover)}`);
}
for (const s of practice.matchAll(/<span(?: [^>]*)?>/g)) if (!/^<span class="(?:no|src)">$/.test(s[0])) { fail(`a practice page has ${s[0]}`); break; }
function checkTagsBalanced(html: string) {
  const stack: string[] = [];
  for (const m of html.matchAll(/<(\/?)(div|section|article|aside|pre|code|details|summary|ul|ol|li|table|tr|p|nav|main|h[1-3])(?=[\s>])[^>]*>/g)) {
    if (!m[1]) { stack.push(m[2]); continue; }
    const open = stack.pop();
    if (open !== m[2]) { fail(`markup: </${m[2]}> closes <${open}> near ${JSON.stringify(html.slice(m.index! - 80, m.index! + 20))}`); return; }
  }
  if (stack.length) fail(`markup: ${stack.join(", ")} never closed`);
}
checkTagsBalanced(page);
const sheets = [...page.matchAll(/<aside class="sheet-ref" aria-label="([^"]+)"/g)].map((m) => m[1]);
console.log(`1. page: ${onPage.size} tasks and ${boxes} boxes match the course's ${official.size} items (mock final + ${UNITS.length} units); ${sheets.length} reference columns (${sheets.filter((s) => s === "Patterns").length} of patterns); markup balanced`);

const work = mkdtempSync(join(tmpdir(), "cse331-final-"));
try {
  const hasJavac = spawnSync("javac", ["-version"]).status === 0;
  let dirs = 0;
  const compile = (files: Record<string, string>) => {
    const dir = join(work, `b${dirs++}`);
    mkdirSync(dir);
    for (const [name, src] of Object.entries(files)) {
      mkdirSync(join(dir, name, ".."), { recursive: true });
      writeFileSync(join(dir, name), src);
    }
    const f = ["-nowarn", "-d", dir, ...Object.keys(files)];
    const r = hasJavac ? spawnSync("javac", f, { cwd: dir, encoding: "utf8" }) : spawnSync("java", ["-m", "jdk.compiler/com.sun.tools.javac.Main", ...f], { cwd: dir, encoding: "utf8" });
    return { ok: r.status === 0, err: r.stderr + r.stdout, dir };
  };
  const run = (dir: string, cls: string, args: string[] = []) => {
    const r = spawnSync("java", ["-cp", dir, cls, ...args], { encoding: "utf8", timeout: 60000 });
    if (r.status !== 0) throw new Error(`java ${cls} failed: ${r.stderr}`);
    return r.stdout.trim().split("\n");
  };
  const agree = (unit: string, q: number, label: string, box: number, got: string, why = "") => {
    const want = key(unit, q, label)[box];
    if (got !== want) fail(`${itemId(unit, q, label)} box ${box + 1}: ground truth says ${got}${why ? ` (${why})` : ""}, the course says ${want}`);
  };

  const accepts = (src: string) => compile({ "Main.java": src }).ok;
  const counts2 = { g1: 0, g2: 0, g3: 0, p4: 0 };
  {
    const q = question("generics", 1);
    const [classes, vars] = codeBlocks(q.parts[0].intro);
    for (const it of q.items) {
      const src = `import java.util.List;\n${classes.replace(/\{ \.\.\. \}/g, "{ }")}\nclass Main {\n${vars}\nvoid t() { ${text(it.heading)} }\n}\n`;
      agree("generics", 1, it.label, 0, accepts(src) ? "Y" : "N");
      counts2.g1++;
    }
  }
  {
    const q = question("generics", 2);
    const [classes, tune] = codeBlocks(q.parts[0].intro);
    if (!tune.includes("// each row's statement goes here")) throw new Error("generics Q2: tune has no slot for the statement");
    for (const it of q.items) {
      const src = `import java.util.List;\n${classes}\nclass Main {\n${tune.replace("// each row's statement goes here", text(it.heading))}\n}\n`;
      agree("generics", 2, it.label, 0, accepts(src) ? "T" : "F");
      counts2.g2++;
    }
  }
  {
    const q = question("generics", 3);
    const [types, method, client] = codeBlocks(q.parts[0].intro);
    const header = client.split("\n").filter((l) => !/\/\/ call \d/.test(l) && l.trim() !== "}").join("\n");
    for (const it of q.items) {
      const sig = text(it.heading).replace(/\s+/g, " ").replace(/\( /g, "(");
      const body = `import java.util.List;\n${types}\nclass Main {\n${method.replace("SIGNATURE", sig)}\n}\n`;
      agree("generics", 3, it.label, 0, accepts(body) ? "Y" : "N", sig);
      for (let call = 1; call <= 3; call++) {
        const line = client.split("\n").find((l) => l.includes(`// call ${call}`))!;
        const src = `import java.util.List;\n${types}\nclass Main {\n${sig} { throw new UnsupportedOperationException(); }\n${header}\n${line}\n}\n}\n`;
        agree("generics", 3, it.label, call, accepts(src) ? "Y" : "N", `${sig}, call ${call}`);
      }
      counts2.g3 += 4;
    }
  }
  {
    const q = question("patterns", 4);
    const builderCall = codeBlocks(q.items.find((it) => it.label === "e")!.prompt)[0];
    const CLAIMS: Record<string, string> = {
      a: `interface Expr { <R> R accept(ExprVisitor<R> v); }
class Add implements Expr { public <R> R accept(ExprVisitor<R> v) { return v.visitAdd(this); } }
class Sub implements Expr { public <R> R accept(ExprVisitor<R> v) { return v.visitSub(this); } }
interface ExprVisitor<R> { R visitAdd(Add a); R visitSub(Sub s); }
class Show implements ExprVisitor<String> { public String visitAdd(Add a) { return "add"; } }
class Main { }`,
      b: `import java.util.*;
interface HelpQueue { void join(String netid); }
interface QueueObserver { /** Called after each change to the queue. */ void changed(); }
class ObservedQueue implements HelpQueue {
  private final HelpQueue inner;
  private final List<QueueObserver> observers = new ArrayList<>();
  ObservedQueue(HelpQueue inner) { this.inner = inner; }
  void register(QueueObserver o) { observers.add(o); }
  private void tell() { for (QueueObserver o : observers) o.changed(); }
  public void join(String netid) { tell(); inner.join(netid); }
}
class Main { }`,
      c: `import java.util.*;
class SelfQueue implements Iterable<String>, Iterator<String> {
  private final ArrayDeque<String> queue = new ArrayDeque<>();
  public Iterator<String> iterator() { return this; }
  public boolean hasNext() { return !queue.isEmpty(); }
  public String next() { return queue.removeFirst(); }
}
class Main { }`,
      d: `import java.io.*;
import java.util.*;
interface Book { List<String> messages(); }
class SavedBook { List<String> read() throws IOException { return List.of(); } }
class LazyBook implements Book {
  private final SavedBook saved = new SavedBook();
  public List<String> messages() throws IOException { return saved.read(); }
}
class Main { }`,
      e: `class Message {
  private final String author, owner, text;
  private Message(String author, String owner, String text) { this.author = author; this.owner = owner; this.text = text; }
  static class Builder {
    private String author, owner, text;
    Builder author(String a) { author = a; return this; }
    Builder owner(String o) { owner = o; return this; }
    Builder text(String t) { text = t; return this; }
    Message build() {
      if (author == null || owner == null || text == null) throw new IllegalStateException("a part is missing");
      return new Message(author, owner, text);
    }
  }
}
class Main { Message m() { return ${builderCall}; } }`,
    };
    for (const it of q.items) {
      agree("patterns", 4, it.label, 0, accepts(CLAIMS[it.label]) ? "F" : "T");
      counts2.p4++;
    }
  }
  console.log(`2. javac: generics Q1 ${counts2.g1} lines, Q2 ${counts2.g2} statements, Q3 ${counts2.g3} checks (${counts2.g3 / 4} signatures × body and 3 calls); design patterns Q4 ${counts2.p4} claims`);

  const counts3 = { q1: 0, q2: 0, q3: 0, pairs1: 0 };
  {
    type Part = { name: string; weight: number; quantity: number };
    const javaStringHash = (s: string) => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) | 0, 0);
    const EQUALS: Record<string, (p: Part, o: Part) => boolean> = {
      E1: (p, o) => p.name === o.name && p.weight === o.weight,
      E2: () => true,
      E3: (p, o) => p.name === o.name,
      E4: (p, o) => p.weight === o.weight && p.quantity === o.quantity,
    };
    const HASHES: Record<string, [printed: string, hash: (p: Part) => number]> = {
      A: ["return this.name.hashCode() + 31*this.quantity;", (p) => (javaStringHash(p.name) + 31 * p.quantity) | 0],
      B: ["return 331;", () => 331],
      C: ["return this.name.hashCode() + 31*(int)this.weight;", (p) => (javaStringHash(p.name) + 31 * Math.trunc(p.weight)) | 0],
      D: ["return this.name.hashCode();", (p) => javaStringHash(p.name)],
    };
    const q = question("equalities", 1);
    const printed = Object.fromEntries(q.items.map((it) => [it.label, text(it.heading)]));
    for (const [l, [body]] of Object.entries(HASHES)) if (!printed[l]?.endsWith(body)) fail(`equalities Q1 ${l}: the course's hash is ${printed[l]}, the check models ${body}`);
    const parts: Part[] = [];
    for (const name of ["nail", "bolt", "a", "b"]) for (const weight of [0.5, 1.0, 1.5, 2.0, 2.5]) for (const quantity of [1, 2, 3]) parts.push({ name, weight, quantity });
    for (const it of q.items) {
      const hash = HASHES[it.label][1];
      it.keys.forEach((k, i) => {
        const eq = EQUALS[k.head];
        let ok = true;
        for (const p of parts) for (const o of parts) {
          counts3.pairs1++;
          if (eq(p, o) && hash(p) !== hash(o)) ok = false;
        }
        agree("equalities", 1, it.label, i, ok ? "Y" : "N", `${it.label} with ${k.head}`);
        counts3.q1++;
      });
    }
  }
  {
    const q = question("equalities", 2);
    const files: Record<string, string> = {};
    const pkgs = q.items.map((it) => `p${it.label}`);
    q.items.forEach((it, i) => {
      files[`${pkgs[i]}/IntSet.java`] = `package ${pkgs[i]};
import java.util.*;
public final class IntSet {
  private final int[] values;
  public IntSet(int... v) { values = v.clone(); }
${codeBlocks(it.prompt)[0]}
  private static boolean same(IntSet x, IntSet y) {
    Set<Integer> a = new HashSet<>(), b = new HashSet<>();
    for (int v : x.values) a.add(v);
    for (int v : y.values) b.add(v);
    return a.equals(b);
  }
  private static boolean eq(IntSet x, Object y) {
    int[] before = x.values.clone(), other = y instanceof IntSet s ? s.values.clone() : null;
    boolean r = x.equals(y);
    if (!Arrays.equals(before, x.values) || (other != null && !Arrays.equals(other, ((IntSet) y).values))) throw new IllegalStateException("changes an array");
    return r;
  }
  public static String report() {
    List<IntSet> sets = new ArrayList<>();
    int[] digits = {-1, 0, 1, 2};
    for (int len = 0; len <= 3; len++) grow(new int[0], len, digits, sets);
    int n = sets.size();
    for (int i = 0; i < n; i++) sets.add(new IntSet(sets.get(i).values));
    try {
      for (IntSet x : sets) {
        if (!eq(x, x)) return "not reflexive on " + Arrays.toString(x.values);
        if (eq(x, null)) return "true for null";
        if (eq(x, "IntSet")) return "true for a String";
        for (IntSet y : sets) {
          boolean r = eq(x, y);
          if (r != same(x, y)) return "says " + r + " for " + Arrays.toString(x.values) + " and " + Arrays.toString(y.values);
          if (r != eq(y, x)) return "not symmetric";
        }
      }
      for (IntSet x : sets) for (IntSet y : sets) if (eq(x, y)) for (IntSet z : sets) if (eq(y, z) && !eq(x, z)) return "not transitive";
    } catch (Throwable t) {
      return t.getClass().getSimpleName() + (t.getMessage() == null ? "" : ": " + t.getMessage());
    }
    return "good";
  }
  private static void grow(int[] pre, int len, int[] digits, List<IntSet> out) {
    if (pre.length == len) { out.add(new IntSet(pre)); return; }
    for (int d : digits) {
      boolean used = false;
      for (int p : pre) used |= p == d;
      if (used) continue;
      int[] next = Arrays.copyOf(pre, pre.length + 1);
      next[pre.length] = d;
      grow(next, len, digits, out);
    }
  }
}
`;
    });
    files["Main.java"] = `public class Main { public static void main(String[] a) {\n${pkgs.map((p) => `  System.out.println(${p}.IntSet.report());`).join("\n")}\n} }\n`;
    const b = compile(files);
    if (!b.ok) fail(`equalities Q2: the proposals do not compile: ${b.err}`);
    else run(b.dir, "Main").forEach((verdict, i) => {
      agree("equalities", 2, q.items[i].label, 0, verdict === "good" ? "T" : "F", verdict);
      counts3.q2++;
    });
  }
  {
    const q = question("equalities", 3);
    const [courseCode] = codeBlocks(q.parts[0].intro);
    const goodEquals = codeBlocks(q.parts[0].intro)[1].split("\n");
    if (goodEquals.length !== 6) throw new Error(`equalities Q3: the good equals has ${goodEquals.length} lines, not 6`);
    const change = (it: Item) => {
      const lines = [...goodEquals];
      const codes = [...it.heading.matchAll(/<code>([\s\S]*?)<\/code>/g)].map((m) => unescape(m[1]));
      if (/^Line 5 has <code>/.test(it.heading) && / in place of <code>/.test(it.heading)) {
        if (lines[4].split(codes[1]).length !== 2) throw new Error(`equalities Q3 ${it.label}: ${codes[1]} is not once on line 5`);
        lines[4] = lines[4].replace(codes[1], codes[0]);
      } else if (/^Line 5 is:/.test(it.heading)) lines[4] = codes.join("\n");
      else if (/^A method is added after line 6:/.test(it.heading)) lines.splice(6, 0, codes[0]);
      else throw new Error(`equalities Q3 ${it.label}: no change read from ${it.heading}`);
      return lines.join("\n");
    };
    const harness = (pkg: string, members: string, check: string) => `package ${pkg};
public final class Course {
${courseCode}
${members}
  public static String report() {
    String[] depts = {"cse", "CSE", "Cse", "cSE", "chem", "CHEM", "ab", "AB", "b", "B"};
    int[] nums = {331, 332};
    String[] titles = {"Software Design", "Data"};
    java.util.List<Course> all = new java.util.ArrayList<>();
    for (String d : depts) for (int n : nums) for (String t : titles) { all.add(new Course(d, n, t)); all.add(new Course(d, n, t)); }
    try {
      for (Course x : all) {
${check}
      }
    } catch (Throwable t) {
      return t.getClass().getSimpleName();
    }
    return "good";
  }
}
`;
    const EQUALS_CHECK = `        if (x.equals((Object) null) || x.equals((Course) null) || x.equals((Object) "CSE")) return "true for a non-Course";
        for (Course y : all) {
          boolean same = x.dept.toUpperCase().equals(y.dept.toUpperCase()) && x.num == y.num;
          Object o = y;
          Course c = y;
          if (x.equals(o) != same) return "wrong with an Object argument";
          if (x.equals(c) != same) return "wrong with a Course argument";
        }`;
    const HASH_CHECK = `        for (Course y : all) if (x.equals(y) && x.hashCode() != y.hashCode()) return "equal objects, different hash codes";`;
    const files: Record<string, string> = {};
    const runs: { label: string; pkg: string }[] = [];
    for (const it of q.items) {
      const pkg = `p${it.label}`;
      const isHash = it.keys[0].head === "Equal hash codes?";
      const members = isHash ? `${goodEquals.join("\n")}\n@Override public int hashCode() { ${text(it.heading)} }` : change(it);
      files[`${pkg}/Course.java`] = harness(pkg, members, isHash ? HASH_CHECK : EQUALS_CHECK);
      runs.push({ label: it.label, pkg });
    }
    files["Main.java"] = `public class Main { public static void main(String[] a) {\n${runs.map((r) => `  System.out.println(${r.pkg}.Course.report());`).join("\n")}\n} }\n`;
    const b = compile(files);
    if (!b.ok) fail(`equalities Q3: the rows do not compile: ${b.err}`);
    else run(b.dir, "Main").forEach((verdict, i) => {
      const it = q.items.find((x) => x.label === runs[i].label)!;
      const isHash = it.keys[0].head === "Equal hash codes?";
      agree("equalities", 3, it.label, 0, verdict === "good" ? (isHash ? "Y" : "T") : (isHash ? "N" : "F"), verdict);
      counts3.q3++;
    });
  }
  console.log(`3. equalities: Q1 ${counts3.q1} hash × equals checks by brute force (${counts3.pairs1} Part pairs); Q2 ${counts3.q2} IntSet equals proposals run on every pair of small sets; Q3 ${counts3.q3} Course rows (6 equals, 4 hashCode) run on every pair of 80 Course objects`);

  {
    const q = question("web", 4);
    const listing = /<p class="code-label">ListServer\.java<\/p>(<pre[\s\S]*?<\/pre>)/.exec(q.parts[0].intro);
    if (!listing) throw new Error("web Q4: no ListServer.java listing");
    const server = codeBlocks(listing[1])[0];
    const asks = q.parts[1].items.map((it) => {
      const m = /^<code>(GET|POST) (\S+)<\/code>(, with an empty body)?$/.exec(it.heading);
      if (!m) throw new Error(`web Q4 ${it.label}: no request read from ${it.heading}`);
      return { label: it.label, method: m[1], path: m[2] };
    });
    const src = `import com.sun.net.httpserver.*;
import java.io.*;
import java.net.*;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
public class ListServer {
  private final Map<String, Integer> counts = new HashMap<>();
${server}
  static Map<String, String> parseForm(String s) {
    Map<String, String> m = new HashMap<>();
    if (s == null || s.isEmpty()) return m;
    for (String kv : s.split("&")) {
      int i = kv.indexOf('=');
      String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
      m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
    }
    return m;
  }
  static void sendJson(HttpExchange exchange, int status, String body) throws IOException { sendText(exchange, status, "application/json", body); }
  static void sendText(HttpExchange exchange, int status, String type, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    exchange.getResponseHeaders().set("Content-Type", type);
    exchange.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = exchange.getResponseBody()) { out.write(bytes); }
  }
  public static void main(String[] args) throws Exception {
    ListServer app = new ListServer();
    HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    http.createContext("/", app::handle);
    http.start();
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).proxy(HttpClient.Builder.NO_PROXY).build();
    try {
      for (int i = 0; i < args.length; i += 2) {
        URI uri = URI.create("http://127.0.0.1:" + http.getAddress().getPort() + args[i + 1]);
        HttpRequest.Builder req = HttpRequest.newBuilder(uri);
        req = args[i].equals("POST") ? req.POST(HttpRequest.BodyPublishers.ofString("")) : req.GET();
        System.out.println(client.send(req.build(), HttpResponse.BodyHandlers.ofString()).statusCode());
      }
    } finally {
      http.stop(0);
    }
  }
}
`;
    const b = compile({ "ListServer.java": src });
    if (!b.ok) fail(`web Q4: ListServer.java as printed does not compile: ${b.err}`);
    else {
      const statuses = run(b.dir, "ListServer", asks.flatMap((a) => [a.method, a.path]));
      asks.forEach((a, i) => agree("web", 4, a.label, 0, statuses[i], `${a.method} ${a.path}`));
      console.log(`4. web Q4 part 2: ListServer.java as printed answered ${asks.length} requests on 127.0.0.1 with ${statuses.join(", ")}`);
    }
  }

  /* ---------------------------------------------------------------- 6. official mock final: javac, java, HttpServer */
  const mockAgree = (q: number, label: string, got: string | string[], why = "") => {
    const want = mockKey(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`mock Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, mock.ts has ${want}`);
  };
  let mockChecks = 0;

  // Q5 Part 1: NoteStore / LocalStore overrides compiled with javac.
  const q5Base = `import java.io.*; import java.util.*;
class StorageException extends Exception {}
class CorruptException extends StorageException {}
class NoteStore {
  public List<String> words(int i) throws StorageException { return List.of(); }
  public int add(String note) { return 0; }
  public int size() { return 0; }
}\n`;
  const q5Rows: [string, string][] = [
    ["a", "public ArrayList<String> words(int i) { return new ArrayList<>(); }"],
    ["b", "public Collection<String> words(int i) throws StorageException { return List.of(); }"],
    ["c", "public List<String> words(int i) throws IOException { return List.of(); }"],
    ["d", "public List<String> words(int i) throws CorruptException { return List.of(); }"],
    ["e", "@Override public int add(Object note) { return 0; }"],
  ];
  for (const [lab, method] of q5Rows) {
    mockAgree(5, lab, accepts(`${q5Base}class LocalStore extends NoteStore { ${method} }\n`) ? "Y" : "N");
    mockChecks++;
  }

  // Q6 Part 2: WaitlistServer.java on 127.0.0.1.
  {
    const src = `import com.sun.net.httpserver.*;
import java.io.*; import java.net.*; import java.net.http.*; import java.nio.charset.StandardCharsets; import java.util.*;
public class WaitlistServer {
  final List<String> names = new ArrayList<>(List.of("bo", "cy", "di"));
  static String readBody(HttpExchange e) throws IOException { return new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); }
  static Map<String, String> parseForm(String s) {
    Map<String, String> m = new HashMap<>();
    if (s == null || s.isEmpty()) return m;
    for (String kv : s.split("&")) {
      int i = kv.indexOf('=');
      String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
      m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
    }
    return m;
  }
  static void sendJson(HttpExchange e, int status, String body) throws IOException { sendText(e, status, "application/json", body); }
  static void sendText(HttpExchange e, int status, String type, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    e.getResponseHeaders().set("Content-Type", type);
    e.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = e.getResponseBody()) { out.write(bytes); }
  }
  private void handle(HttpExchange exchange) throws IOException {
    String method = exchange.getRequestMethod();
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/waitlist")) {
      sendText(exchange, 404, "text/plain", "Not Found");
    } else if (method.equals("POST")) {
      handleJoin(exchange);
    } else {
      sendJson(exchange, 200, "{\\"waiting\\": " + names.size() + "}");
    }
  }
  private void handleJoin(HttpExchange exchange) throws IOException {
    String name = parseForm(readBody(exchange)).get("name");
    if (name == null || names.contains(name)) {
      sendJson(exchange, 400, "{\\"message\\": \\"name is missing or taken\\"}");
      return;
    }
    int place = names.size() + 1;
    names.add(name);
    sendJson(exchange, 200, "{\\"place\\": " + place + "}");
  }
  public static void main(String[] args) throws Exception {
    String[][] cases = { {"POST", "/api/waitlist", "name=bo"}, {"GET", "/api/waitlist?name=ada", ""}, {"POST", "/api/waitlist", "name="} };
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).proxy(HttpClient.Builder.NO_PROXY).build();
    for (String[] c : cases) {
      WaitlistServer app = new WaitlistServer();
      HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      http.createContext("/", app::handle);
      http.start();
      try {
        URI uri = URI.create("http://127.0.0.1:" + http.getAddress().getPort() + c[1]);
        HttpRequest.Builder req = HttpRequest.newBuilder(uri);
        req = c[0].equals("POST") ? req.POST(HttpRequest.BodyPublishers.ofString(c[2])) : req.GET();
        System.out.println(client.send(req.build(), HttpResponse.BodyHandlers.ofString()).statusCode());
      } finally { http.stop(0); }
    }
  }
}\n`;
    const b = compile({ "WaitlistServer.java": src });
    if (!b.ok) fail(`mock Q6: WaitlistServer.java failed to compile: ${b.err}`);
    else {
      const statuses = run(b.dir, "WaitlistServer");
      ["f", "g", "h"].forEach((lab, i) => { mockAgree(6, lab, statuses[i]); mockChecks++; });
    }
  }

  // Q8: Generics (Refused A, Throws B, Runs C) with real javac + java.
  const q8Rows: [string, string][] = [
    ["a", 'Integer[] arr = {1, 2}; Object[] objs = arr; objs[0] = "x";'],
    ["b", 'List<Object> objs = ints; objs.add("x");'],
    ["c", "copy(ints, nums);"],
    ["d", "pour(ints, nums);"],
    ["e", "things.add(1); String s = (String) things.get(0);"],
    ["f", "pour(ints, things); Integer first = (Integer) things.get(0);"],
  ];
  for (const [lab, body] of q8Rows) {
    const src = `import java.util.*;
public class Main {
  static <T> void copy(List<T> from, List<T> to) { to.addAll(from); }
  static <T> void pour(List<? extends T> from, List<T> to) { to.addAll(from); }
  public static void main(String[] args) {
    List<Integer> ints = new ArrayList<>(List.of(1, 2));
    List<Number> nums = new ArrayList<>();
    List<Object> things = new ArrayList<>();
    ${body}
  }
}\n`;
    const b = compile({ "Main.java": src });
    let got: string;
    if (!b.ok) got = "A";
    else {
      const r = spawnSync("java", ["-cp", b.dir, "Main"], { encoding: "utf8", timeout: 15000 });
      got = r.status === 0 ? "C" : "B";
    }
    mockAgree(8, lab, got);
    mockChecks++;
  }

  // Q9: Theater wrappers Satisfies? check with real javac + java.
  {
    const src = `import java.util.*;
interface Theater { void reserve(String seat); }
interface SeatMap { boolean take(String seat); }
interface User { boolean isStaff(); }
class HallTheater implements Theater {
  final Set<String> taken = new HashSet<>();
  public void reserve(String seat) { if (!taken.add(seat)) throw new IllegalStateException(); }
}
class MapImpl implements SeatMap {
  final Set<String> taken = new HashSet<>();
  public boolean take(String seat) { return taken.add(seat); }
}
public class Main {
  static boolean satisfies(java.util.function.Function<Boolean, Theater> make) {
    for (boolean staff : new boolean[]{true, false}) {
      Theater t = make.apply(staff);
      try { t.reserve("A1"); } catch (Exception e) { return false; }
      boolean threw = false;
      try { t.reserve("A1"); } catch (IllegalStateException e) { threw = true; }
      if (!threw) return false;
      try { t.reserve("A2"); } catch (Exception e) { return false; }
    }
    return true;
  }
  public static void main(String[] args) {
    System.out.println(satisfies(s -> { SeatMap map = new MapImpl(); return seat -> { if (!map.take(seat)) throw new IllegalStateException(); }; }) ? "Y" : "N");
    System.out.println(satisfies(s -> { Theater inner = new HallTheater(); return seat -> { try { inner.reserve(seat); } catch (IllegalStateException e) {} }; }) ? "Y" : "N");
    System.out.println(satisfies(s -> { Theater inner = new HallTheater(); User caller = () -> s; return seat -> { if (caller.isStaff()) {} inner.reserve(seat); }; }) ? "Y" : "N");
    System.out.println(satisfies(s -> new Theater() { Theater inner = null; public void reserve(String seat) { inner = new HallTheater(); inner.reserve(seat); } }) ? "Y" : "N");
    System.out.println(satisfies(s -> { SeatMap map = new MapImpl(); return seat -> { if (map.take(seat)) {} }; }) ? "Y" : "N");
    System.out.println(satisfies(s -> { Theater inner = new HallTheater(); User caller = () -> s; return seat -> { if (caller.isStaff()) { inner.reserve(seat); } }; }) ? "Y" : "N");
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`mock Q9: Theater check failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      ["a", "b", "c", "d", "e", "f"].forEach((lab, i) => {
        const want = mockKey(9, lab)[1];
        if (outs[i] !== want) fail(`mock Q9 ${lab} Satisfies?: java says ${outs[i]}, mock.ts has ${want}`);
        mockChecks++;
      });
    }
  }

  // Q10: Dogs in lists (Part 1 a-e + Part 2 loudest options A-D) with real javac.
  const q10Types = `import java.util.*;
class Animal {}
class Dog extends Animal { int volume() { return 0; } }
class Puppy extends Dog {}
class Cat extends Animal {}\n`;
  const q10Lines: [string, string][] = [
    ["a", "dogs.add(p);"],
    ["b", "from.add(d);"],
    ["c", "d = to.get(0);"],
    ["d", "a = from.get(0);"],
    ["e", "to.add(p);"],
  ];
  for (const [lab, line] of q10Lines) {
    const src = `${q10Types}class Main {
  static void check(Animal a, Dog d, Puppy p, List<Dog> dogs, List<? extends Dog> from, List<? super Dog> to) { ${line} }
}\n`;
    mockAgree(10, lab, accepts(src) ? "Y" : "N");
    mockChecks++;
  }
  {
    const sigs: [string, string][] = [
      ["A", "static Dog loudest(List<Dog> list)"],
      ["B", "static Dog loudest(List<? extends Dog> list)"],
      ["C", "static <T extends Dog> T loudest(List<T> list)"],
      ["D", "static <T> T loudest(List<T> list)"],
    ];
    const winners = sigs.filter(([, sig]) => accepts(`${q10Types}class Main {
  ${sig} {
    int best = 0;
    for (int i = 1; i < list.size(); i++) { if (list.get(best).volume() < list.get(i).volume()) { best = i; } }
    return list.get(best);
  }
  void client(List<Puppy> puppies) { Puppy p = loudest(puppies); }
}\n`)).map(([letter]) => letter);
    mockAgree(10, "f", winners.length === 1 ? winners[0] : `(${winners.join(",")})`);
    mockChecks++;
  }
  console.log(`6a. mock final (javac/java/HttpServer): ${mockChecks} checks across Q5, Q6, Q8, Q9, Q10`);

  /* ---------------------------------------------------------------- 7a. extra mock final 1: javac, java, HttpServer */
  const emockAgree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emockKey(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock.ts has ${want}`);
  };
  let emockChecks = 0;

  // Q5 Part 1: Catalog / DigitalCatalog overrides compiled with javac.
  const eq5Base = `import java.util.*;
class CatalogException extends Exception {}
class MissingBookException extends CatalogException {}
class Catalog {
  public List<String> titles(String author) throws CatalogException { return List.of(); }
  public void addBook(String title, int year) {}
  public int count() { return 0; }
}\n`;
  const eq5Rows: [string, string][] = [
    ["a", "public Set<String> titles(String author) { return Set.of(); }"],
    ["b", "public List<String> titles(String author) throws MissingBookException, IllegalStateException { return List.of(); }"],
    ["c", "public LinkedList<String> titles(String author) { return new LinkedList<>(); }"],
    ["d", "public List<String> titles(String author) throws Exception { return List.of(); }"],
    ["e", "@Override public void addBook(CharSequence title, int year) {}"],
  ];
  for (const [lab, method] of eq5Rows) {
    emockAgree(5, lab, accepts(`${eq5Base}class DigitalCatalog extends Catalog { ${method} }\n`) ? "Y" : "N");
    emockChecks++;
  }

  // Q6 Part 2: PollServer.java on 127.0.0.1.
  {
    const src = `import com.sun.net.httpserver.*;
import java.io.*; import java.net.*; import java.net.http.*; import java.nio.charset.StandardCharsets; import java.util.*;
public class PollServer {
  final Map<String, Integer> counts = new HashMap<>(Map.of("java", 2, "js", 1));
  static String readBody(HttpExchange e) throws IOException { return new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); }
  static Map<String, String> parseForm(String s) {
    Map<String, String> m = new HashMap<>();
    if (s == null || s.isEmpty()) return m;
    for (String kv : s.split("&")) {
      int i = kv.indexOf('=');
      String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
      m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
    }
    return m;
  }
  static void sendJson(HttpExchange e, int status, String body) throws IOException { sendText(e, status, "application/json", body); }
  static void sendText(HttpExchange e, int status, String type, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    e.getResponseHeaders().set("Content-Type", type);
    e.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = e.getResponseBody()) { out.write(bytes); }
  }
  private void handle(HttpExchange exchange) throws IOException {
    String method = exchange.getRequestMethod();
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/votes")) {
      sendText(exchange, 404, "text/plain", "Not Found");
    } else if (method.equals("POST")) {
      handleVote(exchange);
    } else {
      int total = counts.values().stream().mapToInt(Integer::intValue).sum();
      sendJson(exchange, 200, "{\\"total\\": " + total + "}");
    }
  }
  private void handleVote(HttpExchange exchange) throws IOException {
    String topic = parseForm(readBody(exchange)).get("topic");
    if (topic == null || !counts.containsKey(topic)) {
      sendJson(exchange, 400, "{\\"error\\": \\"unknown topic\\"}");
      return;
    }
    int next = counts.get(topic) + 1;
    counts.put(topic, next);
    sendJson(exchange, 200, "{\\"votes\\": " + next + "}");
  }
  public static void main(String[] args) throws Exception {
    String[][] cases = { {"POST", "/api/votes?topic=js", ""}, {"POST", "/api/votes/js", "topic=js"}, {"GET", "/api/votes?topic=unknown", ""} };
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).proxy(HttpClient.Builder.NO_PROXY).build();
    for (String[] c : cases) {
      PollServer app = new PollServer();
      HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      http.createContext("/", app::handle);
      http.start();
      try {
        URI uri = URI.create("http://127.0.0.1:" + http.getAddress().getPort() + c[1]);
        HttpRequest.Builder req = HttpRequest.newBuilder(uri);
        req = c[0].equals("POST") ? req.POST(HttpRequest.BodyPublishers.ofString(c[2])) : req.GET();
        System.out.println(client.send(req.build(), HttpResponse.BodyHandlers.ofString()).statusCode());
      } finally { http.stop(0); }
    }
  }
}\n`;
    const b = compile({ "PollServer.java": src });
    if (!b.ok) fail(`emock Q6: PollServer.java failed to compile: ${b.err}`);
    else {
      const statuses = run(b.dir, "PollServer");
      ["f", "g", "h"].forEach((lab, i) => { emockAgree(6, lab, statuses[i]); emockChecks++; });
    }
  }

  // Q8: Generics (Refused A, Throws B, Runs C) with real javac + java.
  const eq8Rows: [string, string][] = [
    ["a", 'String[] arr = {"hi"}; CharSequence[] cs = arr; cs[0] = new StringBuilder("x");'],
    ["b", "moveAll(words, seqs);"],
    ["c", "drain(words, seqs);"],
    ["d", 'List<CharSequence> cs = words; cs.add(new StringBuilder("x"));'],
    ["e", "drain(words, bag); CharSequence c = (CharSequence) bag.get(0);"],
    ["f", 'seqs.add(new StringBuilder("x")); String s = (String) seqs.get(0);'],
  ];
  for (const [lab, body] of eq8Rows) {
    const src = `import java.util.*;
public class Main {
  static <T> void moveAll(List<T> from, List<T> to) { to.addAll(from); }
  static <T> void drain(List<T> from, List<? super T> to) { to.addAll(from); }
  public static void main(String[] args) {
    List<String> words = new ArrayList<>(List.of("hi", "bye"));
    List<CharSequence> seqs = new ArrayList<>();
    List<Object> bag = new ArrayList<>();
    ${body}
  }
}\n`;
    const b = compile({ "Main.java": src });
    let got: string;
    if (!b.ok) got = "A";
    else {
      const r = spawnSync("java", ["-cp", b.dir, "Main"], { encoding: "utf8", timeout: 15000 });
      got = r.status === 0 ? "C" : "B";
    }
    emockAgree(8, lab, got);
    emockChecks++;
  }

  // Q9: Vault wrappers Satisfies? check with real javac + java.
  {
    const src = `import java.util.*;
interface Vault { void store(String key, String value); }
interface KeyMap { boolean putIfNew(String key, String value); }
interface User { boolean isAdmin(); }
class MemVault implements Vault {
  final Map<String, String> m = new HashMap<>();
  public void store(String key, String value) { if (m.containsKey(key)) throw new IllegalStateException(); m.put(key, value); }
}
class MapImpl implements KeyMap {
  final Map<String, String> m = new HashMap<>();
  public boolean putIfNew(String key, String value) { if (m.containsKey(key)) return false; m.put(key, value); return true; }
}
public class Main {
  static boolean satisfies(java.util.function.Function<Boolean, Vault> make) {
    for (boolean admin : new boolean[]{true, false}) {
      Vault v = make.apply(admin);
      try { v.store("k1", "v1"); } catch (Exception e) { return false; }
      boolean threw = false;
      try { v.store("k1", "v2"); } catch (IllegalStateException e) { threw = true; }
      if (!threw) return false;
      try { v.store("k2", "v2"); } catch (Exception e) { return false; }
    }
    return true;
  }
  public static void main(String[] args) {
    System.out.println(satisfies(a -> new Vault() { Vault inner = null; public void store(String k, String val) { if (inner == null) inner = new MemVault(); inner.store(k, val); } }) ? "Y" : "N");
    System.out.println(satisfies(a -> { KeyMap map = new MapImpl(); return (k, val) -> { if (!map.putIfNew(k, val)) throw new IllegalStateException(); }; }) ? "Y" : "N");
    System.out.println(satisfies(a -> { Vault inner = new MemVault(); User caller = () -> a; return (k, val) -> { if (!caller.isAdmin()) throw new IllegalStateException(); inner.store(k, val); }; }) ? "Y" : "N");
    System.out.println(satisfies(a -> { Vault inner = new MemVault(); User caller = () -> a; return (k, val) -> { inner.store(k, val); if (caller.isAdmin()) {} }; }) ? "Y" : "N");
    System.out.println(satisfies(a -> { Vault inner = new MemVault(); return (k, val) -> { try { inner.store(k, val); } catch (IllegalStateException e) {} }; }) ? "Y" : "N");
    System.out.println(satisfies(a -> { KeyMap map = new MapImpl(); return (k, val) -> { map.putIfNew(k, val); }; }) ? "Y" : "N");
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`emock Q9: Vault check failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      ["a", "b", "c", "d", "e", "f"].forEach((lab, i) => {
        const want = emockKey(9, lab)[1];
        if (outs[i] !== want) fail(`emock Q9 ${lab} Satisfies?: java says ${outs[i]}, extra-mock.ts has ${want}`);
        emockChecks++;
      });
    }
  }

  // Q10: Vehicles in lists (Part 1 a-e + Part 2 copyFast options A-D) with real javac.
  const eq10Types = `import java.util.*;
class Vehicle {}
class Car extends Vehicle { int maxSpeed() { return 0; } }
class RaceCar extends Car {}
class Bike extends Vehicle {}\n`;
  const eq10Lines: [string, string][] = [
    ["a", "src.add(r);"],
    ["b", "dst.add(c);"],
    ["c", "Vehicle x = src.get(0);"],
    ["d", "Car x = dst.get(0);"],
    ["e", "dst.add(v);"],
  ];
  for (const [lab, line] of eq10Lines) {
    const src = `${eq10Types}class Main {
  static void inspect(Vehicle v, Car c, RaceCar r, List<? extends Car> src, List<? super Car> dst) { ${line} }
}\n`;
    emockAgree(10, lab, accepts(src) ? "Y" : "N");
    emockChecks++;
  }
  {
    const sigs: [string, string][] = [
      ["A", "static <T extends Car> void copyFast(List<T> from, List<T> to, int limit)"],
      ["B", "static void copyFast(List<? extends Car> from, List<? super Car> to, int limit)"],
      ["C", "static void copyFast(List<? extends Vehicle> from, List<? super Vehicle> to, int limit)"],
      ["D", "static void copyFast(List<? extends Car> from, List<? super RaceCar> to, int limit)"],
    ];
    const winners = sigs.filter(([, sig]) => accepts(`${eq10Types}class Main {
  ${sig} {
    for (int i = 0; i < from.size(); i++) {
      if (from.get(i).maxSpeed() > limit) { to.add(from.get(i)); }
    }
  }
  void client(List<RaceCar> racers, List<Vehicle> fleet, List<Car> cars) {
    copyFast(racers, fleet, 200);
    copyFast(racers, cars, 200);
  }
}\n`)).map(([letter]) => letter);
    emockAgree(10, "f", winners.length === 1 ? winners[0] : `(${winners.join(",")})`);
    emockChecks++;
  }
  console.log(`7a. extra mock final 1 (javac/java/HttpServer): ${emockChecks} checks across Q5, Q6, Q8, Q9, Q10`);

  /* ---------------------------------------------------------------- 8a. extra mock final 2: javac, java, HttpServer */
  const emock2Agree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emock2Key(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock2 Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock-2.ts has ${want}`);
  };
  let emock2Checks = 0;

  // Q5 Part 1: Playlist / StudyList overrides compiled with javac.
  const e2q5Base = `import java.util.*;
class PlaybackException extends Exception {}
class FileMissingException extends PlaybackException {}
class Playlist {
  public Collection<String> titles(int from, int to) throws PlaybackException { return List.of(); }
  public void bump(int i) {}
  public int size() { return 0; }
}\n`;
  const e2q5Rows: [string, string][] = [
    ["a", "public List<Object> titles(int from, int to) throws PlaybackException { return List.of(); }"],
    ["b", "public ArrayList<String> titles(int from, int to) { return new ArrayList<>(); }"],
    ["c", "@Override public void bump(long i) {}"],
    ["d", "public Collection<String> titles(int from, int to) throws FileMissingException, IllegalStateException { return List.of(); }"],
    ["e", "public Iterable<String> titles(int from, int to) throws PlaybackException { return List.of(); }"],
  ];
  for (const [lab, method] of e2q5Rows) {
    emock2Agree(5, lab, accepts(`${e2q5Base}class StudyList extends Playlist { ${method} }\n`) ? "Y" : "N");
    emock2Checks++;
  }

  // Q6 Part 2: TaskServer.java on 127.0.0.1.
  {
    const src = `import com.sun.net.httpserver.*;
import java.io.*; import java.net.*; import java.net.http.*; import java.nio.charset.StandardCharsets; import java.util.*;
public class TaskServer {
  final List<String> tasks = new ArrayList<>(List.of("hw5", "lab3"));
  static String readBody(HttpExchange e) throws IOException { return new String(e.getRequestBody().readAllBytes(), StandardCharsets.UTF_8); }
  static Map<String, String> parseForm(String s) {
    Map<String, String> m = new HashMap<>();
    if (s == null || s.isEmpty()) return m;
    for (String kv : s.split("&")) {
      int i = kv.indexOf('=');
      String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
      m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
    }
    return m;
  }
  static void sendJson(HttpExchange e, int status, String body) throws IOException { sendText(e, status, "application/json", body); }
  static void sendText(HttpExchange e, int status, String type, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    e.getResponseHeaders().set("Content-Type", type);
    e.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = e.getResponseBody()) { out.write(bytes); }
  }
  private void handle(HttpExchange exchange) throws IOException {
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/tasks")) {
      sendText(exchange, 404, "text/plain", "Not Found");
      return;
    }
    if (exchange.getRequestMethod().equals("GET")) {
      sendJson(exchange, 200, "{\\"open\\": " + tasks.size() + "}");
      return;
    }
    String title = parseForm(readBody(exchange)).get("title");
    if (title == null || title.isEmpty()) {
      sendJson(exchange, 400, "{\\"error\\": \\"title is missing\\"}");
      return;
    }
    tasks.add(title);
    sendJson(exchange, 200, "{\\"open\\": " + tasks.size() + "}");
  }
  public static void main(String[] args) throws Exception {
    String[][] cases = { {"POST", "/api/tasks/", "title=quiz"}, {"DELETE", "/api/tasks", "title=hw5"}, {"POST", "/api/tasks", "title="} };
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).proxy(HttpClient.Builder.NO_PROXY).build();
    for (String[] c : cases) {
      TaskServer app = new TaskServer();
      HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
      http.createContext("/", app::handle);
      http.start();
      try {
        URI uri = URI.create("http://127.0.0.1:" + http.getAddress().getPort() + c[1]);
        HttpRequest.Builder req = HttpRequest.newBuilder(uri).method(c[0], HttpRequest.BodyPublishers.ofString(c[2]));
        System.out.println(client.send(req.build(), HttpResponse.BodyHandlers.ofString()).statusCode());
      } finally { http.stop(0); }
    }
  }
}\n`;
    const b = compile({ "TaskServer.java": src });
    if (!b.ok) fail(`emock2 Q6: TaskServer.java failed to compile: ${b.err}`);
    else {
      const statuses = run(b.dir, "TaskServer");
      ["f", "g", "h"].forEach((lab, i) => { emock2Agree(6, lab, statuses[i]); emock2Checks++; });
    }
  }

  // Q8: Shapes generics (Refused A, Throws B, Runs C) with real javac + java.
  const e2q8Rows: [string, string][] = [
    ["a", "transfer(tris, polys);"],
    ["b", "Shape[] arr = new Triangle[2]; arr[0] = new Polygon();"],
    ["c", "spill(tris, polys); Triangle t = (Triangle) polys.get(0);"],
    ["d", "Polygon p = (Polygon) shapes.get(0);"],
    ["e", "List<? extends Polygon> ps = tris; ps.add(new Triangle());"],
    ["f", "spill(tris, shapes); Circle c = (Circle) shapes.get(0);"],
  ];
  for (const [lab, body] of e2q8Rows) {
    const src = `import java.util.*;
class Shape {} class Polygon extends Shape {} class Triangle extends Polygon {} class Circle extends Shape {}
public class Main {
  static <T> void transfer(List<T> from, List<T> to) { to.addAll(from); }
  static <T> void spill(List<? extends T> from, List<? super T> to) { to.addAll(from); }
  public static void main(String[] args) {
    List<Triangle> tris = new ArrayList<>(List.of(new Triangle()));
    List<Polygon> polys = new ArrayList<>();
    List<Shape> shapes = new ArrayList<>(List.of(new Circle()));
    ${body}
  }
}\n`;
    const b = compile({ "Main.java": src });
    let got: string;
    if (!b.ok) got = "A";
    else {
      const r = spawnSync("java", ["-cp", b.dir, "Main"], { encoding: "utf8", timeout: 15000 });
      got = r.status === 0 ? "C" : "B";
    }
    emock2Agree(8, lab, got);
    emock2Checks++;
  }

  // Q9: CouponRegistry wrappers Satisfies? check with real javac + java.
  {
    const src = `import java.util.*;
interface CouponRegistry { void redeem(String code); }
interface CodeSet { boolean addIfAbsent(String code); }
interface User { boolean isStaff(); }
class MemRegistry implements CouponRegistry {
  final Set<String> s = new HashSet<>();
  public void redeem(String code) { if (!s.add(code)) throw new IllegalStateException(); }
}
class SetImpl implements CodeSet {
  final Set<String> s = new HashSet<>();
  public boolean addIfAbsent(String code) { return s.add(code); }
}
public class Main {
  static boolean satisfies(java.util.function.Function<Boolean, CouponRegistry> make) {
    for (boolean staff : new boolean[]{true, false}) {
      CouponRegistry r = make.apply(staff);
      try { r.redeem("VIP10"); } catch (Exception e) { return false; }
      boolean threw = false;
      try { r.redeem("VIP10"); } catch (IllegalStateException e) { threw = true; } catch (Exception e) { return false; }
      if (!threw) return false;
      try { r.redeem("vip10"); } catch (Exception e) { return false; }
      try { r.redeem("PUB1"); } catch (Exception e) { return false; }
    }
    return true;
  }
  public static void main(String[] args) {
    java.io.PrintStream realOut = System.out;
    System.setOut(new java.io.PrintStream(java.io.OutputStream.nullOutputStream()));
    boolean[] res = new boolean[] {
      satisfies(st -> { CouponRegistry inner = new MemRegistry(); User caller = () -> st; return code -> { if (!caller.isStaff() && !code.startsWith("PUB")) return; inner.redeem(code); }; }),
      satisfies(st -> { CodeSet set = new SetImpl(); return code -> { if (!set.addIfAbsent(code)) throw new IllegalStateException(); System.out.println(code); }; }),
      satisfies(st -> { CouponRegistry inner = new MemRegistry(); return code -> inner.redeem(code.toUpperCase()); }),
      satisfies(st -> new CouponRegistry() { CouponRegistry inner = null; public void redeem(String code) { if (inner == null) inner = new MemRegistry(); inner.redeem(code); } }),
      satisfies(st -> { CouponRegistry inner = new MemRegistry(); return code -> { inner.redeem(code); System.out.println("redeemed " + code); }; }),
      satisfies(st -> { CodeSet set = new SetImpl(); return code -> { if (!set.addIfAbsent(code)) throw new IllegalArgumentException(); }; }),
    };
    System.setOut(realOut);
    for (boolean ok : res) System.out.println(ok ? "Y" : "N");
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`emock2 Q9: CouponRegistry check failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      ["a", "b", "c", "d", "e", "f"].forEach((lab, i) => {
        const want = emock2Key(9, lab)[1];
        if (outs[i] !== want) fail(`emock2 Q9 ${lab} Satisfies?: java says ${outs[i]}, extra-mock-2.ts has ${want}`);
        emock2Checks++;
      });
    }
  }

  // Q10: Books in lists (Part 1 a-e + Part 2 thicker options A-D) with real javac.
  const e2q10Types = `import java.util.*;
class Item {}
class Book extends Item { int pages() { return 0; } }
class Textbook extends Book {}
class Magazine extends Item {}\n`;
  const e2q10Lines: [string, string][] = [
    ["a", "int n = from.get(0).pages();"],
    ["b", "List<? super Textbook> ys = to;"],
    ["c", "books.addAll(to);"],
    ["d", "to.add(i);"],
    ["e", "List<? extends Item> xs = from;"],
  ];
  for (const [lab, line] of e2q10Lines) {
    const src = `${e2q10Types}class Main {
  static void shelve(Item i, List<Book> books, List<? extends Book> from, List<? super Book> to) { ${line} }
}\n`;
    emock2Agree(10, lab, accepts(src) ? "Y" : "N");
    emock2Checks++;
  }
  {
    const sigs: [string, string][] = [
      ["A", "static <T extends Book> T thicker(List<? extends T> first, List<? extends T> second)"],
      ["B", "static Book thicker(List<? extends Book> first, List<? extends Book> second)"],
      ["C", "static <T extends Book> T thicker(List<T> first, List<T> second)"],
      ["D", "static <T> T thicker(List<? extends T> first, List<? extends T> second)"],
    ];
    const winners = sigs.filter(([, sig]) => accepts(`${e2q10Types}class Main {
  ${sig} {
    if (first.get(0).pages() >= second.get(0).pages()) { return first.get(0); }
    return second.get(0);
  }
  void client(List<Textbook> texts, List<Book> books) {
    Book b = thicker(texts, books);
    Textbook t = thicker(texts, texts);
  }
}\n`)).map(([letter]) => letter);
    emock2Agree(10, "f", winners.length === 1 ? winners[0] : `(${winners.join(",")})`);
    emock2Checks++;
  }
  console.log(`8a. extra mock final 2 (javac/java/HttpServer): ${emock2Checks} checks across Q5, Q6, Q8, Q9, Q10`);

  /* ---------------------------------------------------------------- 9a. extra mock final 3: javac, java, HttpServer */
  const emock3Agree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emock3Key(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock3 Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock-3.ts has ${want}`);
  };
  let emock3Checks = 0;

  // Q1f: instanceof List<String> refused by javac.
  emock3Agree(1, "f", accepts(`import java.util.*; class Main { boolean f(Object x) { return x instanceof List<String>; } }`) ? "F" : "T");
  emock3Checks++;

  // Q5 Part 2: TagBag rep exposure checks via real Java runs.
  {
    const src = `import java.util.*;
public class Main {
  static class BagE {
    private final Map<String, Integer> counts = new HashMap<>();
    private final List<String> tags = new ArrayList<>();
    private int total = 0;
    public List<String> distinctTags() { return tags; }
    boolean riHolds() { return counts.size() == tags.size(); }
  }
  static class BagF {
    private final Map<String, Integer> counts = new HashMap<>();
    private final List<String> tags = new ArrayList<>();
    private int total = 0;
    public List<String> distinctTags() { return Collections.unmodifiableList(tags); }
    boolean riHolds() { return counts.size() == tags.size(); }
  }
  static class BagG {
    private final Map<String, Integer> counts;
    private final List<String> tags;
    private int total;
    public BagG(List<String> initial) {
      tags = initial;
      counts = new HashMap<>();
      for (String s : initial) counts.put(s, 1);
      total = initial.size();
    }
    boolean riHolds() { return counts.size() == tags.size(); }
  }
  public static void main(String[] args) {
    BagE e = new BagE();
    e.distinctTags().add("ghost");
    System.out.println(!e.riHolds() ? "Y" : "N");

    BagF f = new BagF();
    boolean brokeF = false;
    try { f.distinctTags().add("ghost"); brokeF = !f.riHolds(); } catch (UnsupportedOperationException ex) { brokeF = false; }
    System.out.println(brokeF ? "Y" : "N");

    List<String> xs = new ArrayList<>(List.of("a"));
    BagG g = new BagG(xs);
    xs.clear();
    System.out.println(!g.riHolds() ? "Y" : "N");
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`emock3 Q5: TagBag rep exposure check failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      ["e", "f", "g"].forEach((lab, i) => { emock3Agree(5, lab, outs[i]); emock3Checks++; });
    }
  }

  // Q6 Part 1: TicketBooth / SubBooth overrides compiled with javac.
  const e3q6Base = `import java.io.*; import java.util.*;
class SoldOutException extends Exception {}
class VenueClosedException extends SoldOutException {}
class InvalidCodeException extends RuntimeException {}
class TicketBooth {
  public List<String> claim(int count) throws SoldOutException { return List.of(); }
  public void checkIn(String code) {}
  public int remaining() { return 0; }
}\n`;
  const e3q6Rows: [string, string][] = [
    ["a", "public List<Object> claim(int count) throws SoldOutException { return List.of(); }"],
    ["b", "public ArrayList<String> claim(int count) throws VenueClosedException, InvalidCodeException { return new ArrayList<>(); }"],
    ["c", "public List<String> claim(int count) throws IOException { return List.of(); }"],
    ["d", "@Override public void checkIn(Object code) {}"],
  ];
  for (const [lab, method] of e3q6Rows) {
    emock3Agree(6, lab, accepts(`${e3q6Base}class SubBooth extends TicketBooth { ${method} }\n`) ? "Y" : "N");
    emock3Checks++;
  }

  // Q8 Part 1 (Badge equals) & Part 2 (E1/E2/E3 x H1..H4 grid) with real javac + java.
  {
    const mkBadge = (pkg: string, eqBody: string) => `package ${pkg};
import java.util.*;
public final class Badge {
  private final String handle;
  private final int year;
  private final String role;
  public Badge(String handle, int year, String role) { this.handle = handle; this.year = year; this.role = role; }
  private String norm() { return handle.toLowerCase(Locale.ROOT); }
${eqBody}
  public static String report() {
    String[] hs = {"Ada", "ada", "ADA", "Bob", "bob"};
    int[] ys = {2025, 2026};
    String[] rs = {"speaker", "guest"};
    List<Badge> all = new ArrayList<>();
    for (String h : hs) for (int y : ys) for (String r : rs) { all.add(new Badge(h, y, r)); all.add(new Badge(h, y, r)); }
    try {
      for (Badge x : all) {
        if (x.equals((Object) null) || x.equals((Badge) null) || x.equals((Object) "Ada")) return "true for non-Badge/null";
        for (Badge y : all) {
          boolean same = x.handle.toLowerCase().equals(y.handle.toLowerCase()) && x.year == y.year;
          Object o = y;
          Badge b = y;
          if (x.equals(o) != same) return "wrong on Object arg";
          if (x.equals(b) != same) return "wrong on Badge arg";
        }
      }
    } catch (Throwable t) { return t.getClass().getSimpleName(); }
    return "good";
  }
}\n`;
    const eqVariants: [string, string][] = [
      ["a", `@Override public boolean equals(Object o) { if (!(o instanceof Badge)) return false; Badge b = (Badge) o; return norm() == b.norm() && year == b.year; }`],
      ["b", `@Override public boolean equals(Object o) { Badge b = (Badge) o; return norm().equals(b.norm()) && year == b.year; }`],
      ["c", `public boolean equals(Badge b) { if (b == null) return false; return norm().equals(b.norm()) && year == b.year; }`],
      ["d", `@Override public boolean equals(Object o) { if (!(o instanceof Badge)) return false; Badge b = (Badge) o; return handle.equalsIgnoreCase(b.handle) && year == b.year; }`],
    ];
    const files: Record<string, string> = {};
    for (const [lab, body] of eqVariants) files[`p${lab}/Badge.java`] = mkBadge(`p${lab}`, body);
    files["Main.java"] = `public class Main { public static void main(String[] a) {\n${eqVariants.map(([l]) => `  System.out.println(p${l}.Badge.report());`).join("\n")}\n} }\n`;
    const b = compile(files);
    if (!b.ok) fail(`emock3 Q8 Part 1 failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      eqVariants.forEach(([lab], i) => { emock3Agree(8, lab, outs[i] === "good" ? "T" : "F", outs[i]); emock3Checks++; });
    }
  }
  {
    const src = `import java.util.*;
public class Main {
  static final class Badge {
    final String handle, role; final int year;
    Badge(String h, int y, String r) { handle = h; year = y; role = r; }
    String norm() { return handle.toLowerCase(Locale.ROOT); }
  }
  interface Eq { boolean eq(Badge a, Badge b); }
  interface Hash { int h(Badge a); }
  public static void main(String[] args) {
    String[] hs = {"Ada", "ada", "Bob", "bo", "AB"};
    int[] ys = {2025, 2026};
    String[] rs = {"a", "ab", "speaker"};
    List<Badge> all = new ArrayList<>();
    for (String h : hs) for (int y : ys) for (String r : rs) all.add(new Badge(h, y, r));
    Eq[] eqs = {
      (a, b) -> a.norm().equals(b.norm()),
      (a, b) -> a.norm().equals(b.norm()) && a.year == b.year,
      (a, b) -> a.handle.equals(b.handle) && a.role.equals(b.role),
    };
    Hash[] hashes = {
      a -> a.handle.hashCode(),
      a -> a.handle.length(),
      a -> a.norm().hashCode() + 31 * a.year,
      a -> a.year * 7 + a.role.length(),
    };
    for (Hash h : hashes) {
      StringBuilder sb = new StringBuilder();
      for (int e = 0; e < eqs.length; e++) {
        boolean ok = true;
        for (Badge x : all) for (Badge y : all) if (eqs[e].eq(x, y) && h.h(x) != h.h(y)) ok = false;
        if (e > 0) sb.append(",");
        sb.append(ok ? "Y" : "N");
      }
      System.out.println(sb);
    }
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`emock3 Q8 Part 2 failed to compile: ${b.err}`);
    else {
      const outs = run(b.dir, "Main");
      ["e", "f", "g", "h"].forEach((lab, i) => { emock3Agree(8, lab, outs[i].split(",")); emock3Checks += 3; });
    }
  }

  // Q9 Part 1 (wildcards/erasure) & Part 2 (longer signature matrix) with real javac.
  const e3q9P1Types = `import java.util.*;
class Media {}
class Audio extends Media { int seconds() { return 0; } }
class Podcast extends Audio {}
class Video extends Media {}\n`;
  const e3q9P1Rows: [string, string][] = [
    ["a", "forPods = forAudio;"],
    ["b", "forAudio = forPods;"],
    ["c", "anyMedia = forAudio;"],
    ["d", "anyAudio.add(null);"],
    ["e", "boolean ok = anyMedia instanceof List<Audio>;"],
  ];
  for (const [lab, stmt] of e3q9P1Rows) {
    const src = `${e3q9P1Types}class Main {
  static void check(List<Media> media, List<? extends Media> anyMedia, List<? extends Audio> anyAudio, List<? super Podcast> forPods, List<? super Audio> forAudio) {
    ${stmt}
  }
}\n`;
    emock3Agree(9, lab, accepts(src) ? "Y" : "N");
    emock3Checks++;
  }
  {
    const types = `import java.util.*;
interface Track { int seconds(); }
interface Episode extends Track {}\n`;
    const body = `{ if (x.get(0).seconds() < y.get(0).seconds()) return y.get(0); return x.get(0); }`;
    const calls = [
      "String s = longer(titles, titles);",
      "Track t = longer(eps, tracks);",
      "Episode e = longer(eps, eps);",
    ];
    const sigs: [string, string][] = [
      ["f", "<T extends Track> T longer(List<T> x, List<T> y)"],
      ["g", "<T> T longer(List<T> x, List<T> y)"],
      ["h", "Track longer(List<? extends Track> x, List<? extends Track> y)"],
      ["i", "<T extends Track> T longer(List<? extends T> x, List<? extends T> y)"],
    ];
    for (const [lab, sig] of sigs) {
      const bodyOk = accepts(`${types}class Main { ${sig} ${body} }\n`) ? "Y" : "N";
      const callOks = calls.map((c) => accepts(`${types}class Main {
  ${sig} { throw new UnsupportedOperationException(); }
  void client(List<String> titles, List<Track> tracks, List<Episode> eps) { ${c} }
}\n`) ? "Y" : "N");
      emock3Agree(9, lab, [bodyOk, ...callOks]);
      emock3Checks += 4;
    }
  }

  // Q11 Part 1 (what javac checks) & Part 2 (overloading/overriding/visitor double dispatch).
  const e3q11Claims: [string, string][] = [
    ["a", `interface Stmt {} class Assign implements Stmt {} class If implements Stmt {}
interface StmtVisitor<R> { R visitAssign(Assign a); R visitIf(If s); }
class PrettyPrint implements StmtVisitor<String> { public String visitAssign(Assign a) { return ""; } }`],
    ["b", `import java.util.*;
interface Cache { void put(String k, String v); }
interface Obs { void changed(); }
class ObservedCache implements Cache {
  private final Cache inner; private final List<Obs> obs = new ArrayList<>();
  ObservedCache(Cache inner) { this.inner = inner; }
  private void notifyObservers() { for (Obs o : obs) o.changed(); }
  public void put(String k, String v) { notifyObservers(); inner.put(k, v); }
}`],
    ["c", `import java.io.*;
interface Cache { String get(String key); }
class FileCacheProxy implements Cache {
  public String get(String key) throws IOException { return ""; }
}`],
    ["d", `class Query {
  private final String table; private final int limit;
  private Query(String t, int l) { table = t; limit = l; }
  static class Builder {
    private String table; private int limit;
    Builder table(String t) { table = t; return this; }
    Builder limit(int l) { limit = l; return this; }
    Query build() { if (table == null) throw new IllegalStateException(); return new Query(table, limit); }
  }
}
class Main { Query q() { return new Query.Builder().limit(10).build(); } }`],
  ];
  for (const [lab, src] of e3q11Claims) {
    emock3Agree(11, lab, accepts(src) ? "F" : "T");
    emock3Checks++;
  }
  {
    const src = `interface Node { String kind(); String accept(Printer p); }
class Lit implements Node { public String kind() { return "Lit"; } public String accept(Printer p) { return p.visit(this); } }
class Add implements Node { public String kind() { return "Add"; } public String accept(Printer p) { return p.visit(this); } }
class Printer {
  String label(Node n) { return "Node"; }
  String label(Lit n) { return "Lit"; }
  String label(Add n) { return "Add"; }
  String visit(Lit n) { return "V-Lit"; }
  String visit(Add n) { return "V-Add"; }
}
public class Main {
  public static void main(String[] args) {
    Node x = new Lit();
    Printer p = new Printer();
    System.out.println(p.label(x) + "/" + x.kind());
    System.out.println(x.accept(p));
  }
}\n`;
    const b = compile({ "Main.java": src });
    if (!b.ok) fail(`emock3 Q11 Part 2 failed to compile: ${b.err}`);
    else {
      const [outE, outF] = run(b.dir, "Main");
      emock3Agree(11, "e", outE === "Node/Lit" ? "B" : outE);
      emock3Agree(11, "f", outF === "V-Lit" ? "A" : outF);
      emock3Checks += 2;
    }
  }

  // Q12 Part 1: verify NotesServer.java live on 127.0.0.1 (broken behavior matches Network Tab; fixed behavior passes).
  {
    const src = `import com.sun.net.httpserver.*;
import java.io.*; import java.net.*; import java.net.http.*; import java.nio.charset.StandardCharsets; import java.util.*;
public class NotesServer {
  final Map<String, String> notes = new HashMap<>(Map.of("dune", "great"));
  final boolean fixRoute, fixBody, fixStatus;
  NotesServer(boolean r, boolean b, boolean s) { fixRoute = r; fixBody = b; fixStatus = s; }
  static Map<String, String> parseForm(String s) {
    Map<String, String> m = new HashMap<>();
    if (s == null || s.isEmpty()) return m;
    for (String kv : s.split("&")) {
      int i = kv.indexOf('=');
      String k = i < 0 ? kv : kv.substring(0, i), v = i < 0 ? "" : kv.substring(i + 1);
      m.put(URLDecoder.decode(k, StandardCharsets.UTF_8), URLDecoder.decode(v, StandardCharsets.UTF_8));
    }
    return m;
  }
  static void sendJson(HttpExchange e, int status, String body) throws IOException { sendText(e, status, "application/json", body); }
  static void sendText(HttpExchange e, int status, String type, String body) throws IOException {
    byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
    e.getResponseHeaders().set("Content-Type", type);
    e.sendResponseHeaders(status, bytes.length);
    try (OutputStream out = e.getResponseBody()) { out.write(bytes); }
  }
  private void handle(HttpExchange exchange) throws IOException {
    String method = new String(exchange.getRequestMethod()); // distinct String instance
    String path = exchange.getRequestURI().getPath();
    if (method.equals("GET") && path.equals("/api/note")) {
      handleGet(exchange);
    } else if ((fixRoute ? method.equals("POST") : method == "POST") && path.equals("/api/note")) {
      handlePost(exchange);
    } else {
      sendText(exchange, 404, "text/plain", "Not Found");
    }
  }
  private void handleGet(HttpExchange exchange) throws IOException {
    String query = exchange.getRequestURI().getRawQuery();
    String book = parseForm(query).get("book");
    if (book == null) { sendJson(exchange, 400, "{\\"error\\": \\"book required\\"}"); return; }
    sendJson(exchange, 200, "{\\"text\\": \\"" + notes.getOrDefault(book, "") + "\\"}");
  }
  private void handlePost(HttpExchange exchange) throws IOException {
    String body = fixBody
      ? new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)
      : exchange.getRequestURI().getRawQuery();
    Map<String, String> fields = parseForm(body);
    String book = fields.get("book");
    String text = fields.get("text");
    if (book == null || text == null) {
      sendJson(exchange, fixStatus ? 400 : 200, "{\\"error\\": \\"missing field\\"}");
      return;
    }
    notes.put(book, text);
    sendJson(exchange, 200, "{\\"text\\": \\"" + text + "\\"}");
  }
  static String req(NotesServer app, String method, String path, String body) throws Exception {
    HttpServer http = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
    http.createContext("/", app::handle);
    http.start();
    HttpClient client = HttpClient.newBuilder().version(HttpClient.Version.HTTP_1_1).proxy(HttpClient.Builder.NO_PROXY).build();
    try {
      URI uri = URI.create("http://127.0.0.1:" + http.getAddress().getPort() + path);
      HttpRequest.Builder b = HttpRequest.newBuilder(uri);
      b = method.equals("POST") ? b.POST(HttpRequest.BodyPublishers.ofString(body)) : b.GET();
      HttpResponse<String> r = client.send(b.build(), HttpResponse.BodyHandlers.ofString());
      return r.statusCode() + "|" + r.body();
    } finally { http.stop(0); }
  }
  public static void main(String[] args) throws Exception {
    System.out.println(req(new NotesServer(false, false, false), "GET", "/api/note?book=dune", ""));
    System.out.println(req(new NotesServer(false, false, false), "POST", "/api/note", "book=&text=great"));
    System.out.println(req(new NotesServer(true, false, false), "POST", "/api/note", "book=dune&text=great"));
    System.out.println(req(new NotesServer(true, true, true), "POST", "/api/note", "book=dune&text=amazing"));
    System.out.println(req(new NotesServer(true, true, true), "POST", "/api/note", "book=dune"));
  }
}\n`;
    const b = compile({ "NotesServer.java": src });
    if (!b.ok) fail(`emock3 Q12: NotesServer failed to compile: ${b.err}`);
    else {
      const [r1, r2, r3, r4, r5] = run(b.dir, "NotesServer");
      if (r1 !== '200|{"text": "great"}') fail(`emock3 Q12 GET broken: got ${r1}`);
      if (r2 !== "404|Not Found") fail(`emock3 Q12 broken POST route: got ${r2}`);
      if (r3 !== '200|{"error": "missing field"}') fail(`emock3 Q12 broken handlePost: got ${r3}`);
      if (r4 !== '200|{"text": "amazing"}') fail(`emock3 Q12 fixed POST: got ${r4}`);
      if (r5 !== '400|{"error": "missing field"}') fail(`emock3 Q12 fixed POST 400: got ${r5}`);
      emock3Checks += 5;
    }
  }
  console.log(`9a. extra mock final 3 (javac/java/HttpServer): ${emock3Checks} checks across Q1, Q5, Q6, Q8, Q9, Q11, Q12`);
} finally {
  rmSync(work, { recursive: true, force: true });
}

type State = { x: number; y: number; z: number; lo: number; hi: number; done: boolean; visited: boolean };
const R = [-3, -2, -1, 0, 1, 2, 3];
function* states(): Generator<State> {
  for (const x of R) for (const y of R) for (const z of R) for (const lo of R) for (const hi of R)
    for (const done of [false, true]) for (const visited of [false, true]) yield { x, y, z, lo, hi, done, visited };
}
const LOOP_CAP = 1000;
type Triple = [code: string, pre: (s: State) => boolean, run: (s: State) => void | "loops", post: (s: State) => boolean];
const TRIPLES: Record<string, Triple> = {
  "1-a": ["{{ x = 2 or x = -2 }} y = x * x; {{ y = 4 }}", (s) => s.x === 2 || s.x === -2, (s) => { s.y = s.x * s.x; }, (s) => s.y === 4],
  "1-b": ["{{ 0 <= x }} x = x - 1; {{ 0 <= x }}", (s) => 0 <= s.x, (s) => { s.x = s.x - 1; }, (s) => 0 <= s.x],
  "1-c": ["{{ x = y }} x = x + 1; {{ x = y + 2 }}", (s) => s.x === s.y, (s) => { s.x = s.x + 1; }, (s) => s.x === s.y + 2],
  "1-d": ["{{ x < y }} x = x + 1; {{ x <= y }}", (s) => s.x < s.y, (s) => { s.x = s.x + 1; }, (s) => s.x <= s.y],
  "1-e": ["{{ true }} if (x < 0) { x = -x; } {{ 0 < x }}", () => true, (s) => { if (s.x < 0) s.x = -s.x; }, (s) => 0 < s.x],
  "1-f": ["{{ y = 2 * x }} y = y + 2; x = x + 1; {{ y = 2 * x }}", (s) => s.y === 2 * s.x, (s) => { s.y = s.y + 2; s.x = s.x + 1; }, (s) => s.y === 2 * s.x],
  "1-g": ["{{ 0 < x and 0 < y }} x = x - y; {{ 0 < x }}", (s) => 0 < s.x && 0 < s.y, (s) => { s.x = s.x - s.y; }, (s) => 0 < s.x],
  "1-h": ["{{ x < y and y < x }} x = y; {{ x = y + 1 }}", (s) => s.x < s.y && s.y < s.x, (s) => { s.x = s.y; }, (s) => s.x === s.y + 1],
  "2-a": ["{{ 0 < y }} x = x + y; y = x - y; {{ y < x }}", (s) => 0 < s.y, (s) => { s.x = s.x + s.y; s.y = s.x - s.y; }, (s) => s.y < s.x],
  "2-b": ["{{ true }} if (x == 0) { y = 0; z = 1; } else { y = 1; z = 0; } {{ y = 0 and z = 0 }}", () => true, (s) => { if (s.x === 0) { s.y = 0; s.z = 1; } else { s.y = 1; s.z = 0; } }, (s) => s.y === 0 && s.z === 0],
  "2-c": ["{{ done = true or done = false }} while (!done) { done = true; visited = true; } {{ done = true and visited = true }}", (s) => s.done === true || s.done === false, (s) => { let k = 0; while (!s.done) { s.done = true; s.visited = true; if (++k > LOOP_CAP) return "loops"; } }, (s) => s.done && s.visited],
  "2-d": ["{{ 0 <= x }} x = x + 1; {{ 1 < x }}", (s) => 0 <= s.x, (s) => { s.x = s.x + 1; }, (s) => 1 < s.x],
  "2-e": ["{{ lo <= hi }} if (x < lo) { x = lo; } if (hi < x) { x = hi; } {{ lo <= x and x <= hi }}", (s) => s.lo <= s.hi, (s) => { if (s.x < s.lo) s.x = s.lo; if (s.hi < s.x) s.x = s.hi; }, (s) => s.lo <= s.x && s.x <= s.hi],
  "2-f": ["{{ x = y and y = z and x != z }} x = y; {{ x != y }}", (s) => s.x === s.y && s.y === s.z && s.x !== s.z, (s) => { s.x = s.y; }, (s) => s.x !== s.y],
  "2-g": ["{{ x = 0 or y = 0 }} if (x != 0) { if (y == 0) { x = 1; y = 1; } } {{ x = 0 or y = 0 }}", (s) => s.x === 0 || s.y === 0, (s) => { if (s.x !== 0) { if (s.y === 0) { s.x = 1; s.y = 1; } } }, (s) => s.x === 0 || s.y === 0],
  "2-h": ["{{ 0 <= x }} while (0 < x) { x = x; } {{ x = 0 }}", (s) => 0 <= s.x, (s) => { let k = 0; while (0 < s.x) { s.x = s.x; if (++k > LOOP_CAP) return "loops"; } }, (s) => s.x === 0],
};
let triples = 0;
for (const q of units.get("hoare")!) for (const it of q.items) {
  const t = TRIPLES[`${q.n}-${it.label}`];
  if (!t) { fail(`hoare Q${q.n} ${it.label}: no model of this triple`); continue; }
  const printed = text(codeBlocks(it.prompt)[0]).replace(/\s+/g, " ");
  if (printed !== t[0]) fail(`hoare Q${q.n} ${it.label}: the course prints ${printed}, the check models ${t[0]}`);
  let valid = true;
  for (const s0 of states()) {
    if (!t[1](s0)) continue;
    const s = { ...s0 };
    if (t[2](s) !== "loops" && !t[3](s)) { valid = false; break; }
  }
  const want = key("hoare", q.n, it.label)[0];
  if ((valid ? "T" : "F") !== want) fail(`${itemId("hoare", q.n, it.label)}: brute force says ${valid ? "T" : "F"}, the course says ${want}`);
  triples++;
}

type LoopSetup<V> = { statesAll: V[]; P: (v: V) => boolean; cond: (v: V) => boolean; body: (v: V) => V; Q: (v: V) => boolean };
type Candidates<V> = Record<string, [printed: string, I: (v: V) => boolean]>;
function checks<V>({ statesAll, P, cond, body, Q }: LoopSetup<V>, I: (v: V) => boolean) {
  let c1 = true, c2 = true, c3 = true;
  for (const s of statesAll) {
    if (P(s) && !I(s)) c1 = false;
    if (I(s) && cond(s) && !I(body(s))) c2 = false;
    if (I(s) && !cond(s) && !Q(s)) c3 = false;
  }
  return [c1, c2, c3].map((b) => (b ? "Y" : "N")).join("");
}
type V1 = { n: number; i: number; s: number };
const q1States: V1[] = [];
for (let n = -1; n <= 4; n++) for (let i = -2; i <= 5; i++) for (let s = -4; s <= 12; s++) q1States.push({ n, i, s });
const L1: LoopSetup<V1> = { statesAll: q1States, P: (v) => 0 <= v.n && v.i === 0 && v.s === 0, cond: (v) => v.i < v.n, body: (v) => ({ ...v, i: v.i + 1, s: v.s + 2 }), Q: (v) => v.s === 2 * v.n };
const L1_CANDIDATES: Candidates<V1> = {
  A: ["s = 2 * i", (v) => v.s === 2 * v.i],
  B: ["0 <= i and i <= n and s = 2 * i", (v) => 0 <= v.i && v.i <= v.n && v.s === 2 * v.i],
  C: ["i <= n and s = 2 * i", (v) => v.i <= v.n && v.s === 2 * v.i],
  D: ["0 <= i and i <= n", (v) => 0 <= v.i && v.i <= v.n],
  E: ["s = 2 * i + 2", (v) => v.s === 2 * v.i + 2],
  F: ["i < n and s = 2 * i", (v) => v.i < v.n && v.s === 2 * v.i],
};
const arrays: number[][] = [[]];
for (let len = 1; len <= 3; len++) {
  const grow = (pre: number[]): number[][] => (pre.length === len ? [pre] : [-1, 0, 1].flatMap((x) => grow([...pre, x])));
  arrays.push(...grow([]));
}
type V2 = { a: number[]; n: number; i: number };
const q2States: V2[] = [];
for (const a of arrays) for (let i = -1; i <= 4; i++) q2States.push({ a, n: a.length, i });
const noNeg = (a: number[], i: number) => a.slice(0, i).every((x) => x >= 0);
const allPos = (a: number[], i: number) => a.slice(0, i).every((x) => x > 0);
const inRange = (v: V2) => 0 <= v.i && v.i <= v.n;
const L2: LoopSetup<V2> = { statesAll: q2States, P: (v) => v.i === 0, cond: (v) => v.i < v.n && 0 <= v.a[v.i], body: (v) => ({ ...v, i: v.i + 1 }), Q: (v) => inRange(v) && noNeg(v.a, v.i) && (v.i === v.n || v.a[v.i] < 0) };
const L2_CANDIDATES: Candidates<V2> = {
  A: ["0 <= i <= n and a[0..i] contains no negative values", (v) => inRange(v) && noNeg(v.a, v.i)],
  B: ["0 <= i <= n", inRange],
  C: ["0 <= i <= n and a[0..i] contains only positive values", (v) => inRange(v) && allPos(v.a, v.i)],
  D: ["0 <= i <= n and (i = 0 or 0 <= a[0])", (v) => inRange(v) && (v.i === 0 || 0 <= v.a[0])],
  E: ["0 <= i < n and a[0..i] contains no negative values", (v) => 0 <= v.i && v.i < v.n && noNeg(v.a, v.i)],
  F: ["i = 0", (v) => v.i === 0],
};
let loopChecks = 0;
function loopQuestion<V>(n: number, setup: LoopSetup<V>, cands: Candidates<V>) {
  for (const it of units.get("loops")![n - 1].items) {
    const c = cands[it.label];
    if (!c) { fail(`loops Q${n} ${it.label}: no model of this candidate`); continue; }
    if (text(it.heading) !== `{{ ${c[0]} }}`) fail(`loops Q${n} ${it.label}: the course prints ${text(it.heading)}, the check models {{ ${c[0]} }}`);
    const got = checks(setup, c[1]), want = key("loops", n, it.label).join("");
    if (got !== want) fail(`${itemId("loops", n, it.label)}: brute force says ${got}, the course says ${want}`);
    loopChecks += 3;
  }
}
loopQuestion(1, L1, L1_CANDIDATES);
loopQuestion(2, L2, L2_CANDIDATES);
console.log(`5. brute force: ${triples} Hoare triples over ${R.length ** 5 * 4} states; ${loopChecks / 3} loop candidates × 3 checks = ${loopChecks}`);

/* ---------------------------------------------------------------- 6b. official mock final: brute force + official key PDF cross-check */
{
  const mockAgree = (q: number, label: string, got: string | string[], why = "") => {
    const want = mockKey(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`mock Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, mock.ts has ${want}`);
  };
  let bf = 0;

  // Q1: Hoare triples with loops over n in [-5..15], b in {false, true}.
  type M1 = { i: number; n: number; b: boolean };
  const m1Triples: [string, (s: M1) => void | "loops", (s: M1) => boolean][] = [
    ["a", (s) => { s.i = 0; let k = 0; while (true) { s.i++; if (++k > 200) return "loops"; } }, () => false],
    ["b", (s) => { let k = 0; while (s.b) { if (++k > 200) return "loops"; } }, () => false],
    ["c", (s) => { s.i = 0; let k = 0; while (s.i < s.n) { s.i++; if (++k > 200) return "loops"; } }, (s) => s.i === s.n],
    ["d", (s) => { s.i = 1; let k = 0; while (s.i !== 10) { s.i += 2; if (++k > 200) return "loops"; } }, () => false],
    ["e", (s) => { s.i = 0; let k = 0; while (s.i !== s.n) { s.i++; if (++k > 200) return "loops"; } }, (s) => s.i === s.n],
    ["f", (s) => { s.i = 0; let k = 0; while (s.i !== 10) { s.i += 5; if (++k > 200) return "loops"; } }, () => false],
    ["g", (s) => { let k = 0; while (s.b) { if (++k > 200) return "loops"; } }, (s) => !s.b],
  ];
  for (const [lab, runFn, post] of m1Triples) {
    let valid = true;
    for (let n = -5; n <= 15 && valid; n++) for (const b of [false, true]) {
      const s: M1 = { i: 0, n, b };
      if (runFn(s) !== "loops" && !post(s)) { valid = false; break; }
    }
    mockAgree(1, lab, valid ? "T" : "F");
    bf++;
  }

  // Q3: firstOpen binary search loop checks (Part 1) + termination variants (Part 2).
  type LState = { n: number; k: number; lo: number; hi: number };
  const lStates: LState[] = [];
  for (let n = 0; n <= 5; n++) for (let k = 0; k <= n; k++) for (let lo = -1; lo <= n + 1; lo++) for (let hi = -1; hi <= n + 1; hi++) lStates.push({ n, k, lo, hi });
  const inR = (s: LState) => 0 <= s.lo && s.lo <= s.hi && s.hi <= s.n;
  const lSetup: LoopSetup<LState> = {
    statesAll: lStates,
    P: (s) => s.lo === 0 && s.hi === s.n,
    cond: (s) => s.lo < s.hi,
    body: (s) => {
      const mid = s.lo + Math.floor((s.hi - s.lo) / 2);
      return s.k <= mid ? { ...s, hi: mid } : { ...s, lo: mid + 1 };
    },
    Q: (s) => s.lo === s.k,
  };
  const q3P1: [string, (s: LState) => boolean][] = [
    ["a", (s) => inR(s) && s.lo <= s.k],
    ["b", (s) => inR(s) && s.lo <= s.k && s.k <= s.hi && s.hi === s.n],
    ["c", (s) => inR(s) && s.lo === s.k],
    ["d", (s) => inR(s) && s.lo <= s.k && s.k <= s.hi],
  ];
  for (const [lab, I] of q3P1) { mockAgree(3, lab, [...checks(lSetup, I)]); bf += 3; }
  const q3P2: [string, (lo: number, hi: number) => number][] = [
    ["e", (lo, hi) => hi - lo],
    ["f", (_lo, hi) => hi],
    ["g", (lo, hi) => hi - 2 * lo],
    ["h", (lo, hi) => 2 * hi - lo],
    ["i", (lo, hi) => hi - lo - 1],
  ];
  for (const [lab, v] of q3P2) {
    let ok = true;
    for (let n = 0; n <= 8 && ok; n++) for (let k = 0; k <= n && ok; k++) {
      let lo = 0, hi = n;
      while (true) {
        if (v(lo, hi) < 0) { ok = false; break; }
        if (!(lo < hi)) break;
        const prev = v(lo, hi);
        const mid = lo + Math.floor((hi - lo) / 2);
        if (k <= mid) hi = mid; else lo = mid + 1;
        if (!(v(lo, hi) < prev)) { ok = false; break; }
      }
    }
    mockAgree(3, lab, ok ? "Y" : "N");
    bf++;
  }

  // Q4: Time RI and AF over all 86,400 reachable seconds (from constructor and tick()).
  const secs = Array.from({ length: 86400 }, (_, i) => i);
  const q4RI: [string, (s: number) => boolean][] = [
    ["a", (s) => 0 <= s],
    ["b", (s) => (s % 3600) < 60],
    ["c", (s) => Math.floor(s / 3600) < 24],
    ["d", (s) => (s % 60) === 0],
    ["e", (s) => Math.floor(s / 60) < 60],
  ];
  for (const [lab, pred] of q4RI) { mockAgree(4, lab, secs.every(pred) ? "T" : "F"); bf++; }
  const q4AF: [string, (s: number) => [number, number, number]][] = [
    ["A", (s) => [Math.floor(s / 3600), Math.floor(s / 60), s % 60]],
    ["B", (s) => [Math.floor(s / 3600), s % 60, Math.floor(s / 60) % 60]],
    ["C", (s) => [Math.floor(s / 3600), s % 3600, s % 60]],
    ["D", (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]],
  ];
  const afWinner = q4AF.filter(([, f]) => {
    for (let h = 0; h < 24; h++) for (let m = 0; m < 60; m++) for (let s = 0; s < 60; s++) {
      const [gh, gm, gs] = f(3600 * h + 60 * m + s);
      if (gh !== h || gm !== m || gs !== s) return false;
    }
    return true;
  }).map(([l]) => l);
  mockAgree(4, "f", afWinner.length === 1 ? afWinner[0] : `(${afWinner.join(",")})`);
  bf++;

  // Q7: inOrder(int[] a) coverage and bug detection.
  const runInOrder = (a: number[]) => {
    let ifRan = false, retFalse = false, retTrue = false, loopTrue = false, loopFalse = false, ifTrue = false, ifFalse = false, iters = 0;
    let out = true;
    for (let i = 1; ; i++) {
      if (i < a.length - 1) {
        loopTrue = true; iters++; ifRan = true;
        if (a[i] < a[i - 1]) { ifTrue = true; retFalse = true; out = false; break; }
        else { ifFalse = true; }
      } else { loopFalse = true; break; }
    }
    if (out) retTrue = true;
    const spec = a.every((v, i) => i === 0 || v >= a[i - 1]);
    return { ifRan, retFalse, retTrue, loopTrue, loopFalse, ifTrue, ifFalse, iters, failed: out !== spec };
  };
  const q7Rows: [string, number[][]][] = [
    ["a", [[2, 1]]],
    ["b", [[], [1, 2], [2, 1, 3]]],
    ["c", [[5], [3, 2, 1], [1, 3, 2, 4]]],
    ["d", [[1, 3, 2], [3, 1, 2]]],
  ];
  for (const [lab, suite] of q7Rows) {
    const rs = suite.map(runInOrder);
    const stmt = rs.some((r) => r.ifRan) && rs.some((r) => r.retFalse) && rs.some((r) => r.retTrue);
    const branch = rs.some((r) => r.loopTrue) && rs.some((r) => r.loopFalse) && rs.some((r) => r.ifTrue) && rs.some((r) => r.ifFalse);
    const loop = rs.some((r) => r.iters === 0) && rs.some((r) => r.iters === 1) && rs.some((r) => r.iters > 1);
    const failed = rs.some((r) => r.failed);
    mockAgree(7, lab, [stmt, branch, loop, failed].map((x) => (x ? "Y" : "N")));
    bf += 4;
  }

  // Q11: Range equals and hashCode over lo, hi in [-3..5].
  type Rng = { lo: number; hi: number };
  const ranges: Rng[] = [];
  for (let lo = -3; lo <= 5; lo++) for (let hi = -3; hi <= 5; hi++) ranges.push({ lo, hi });
  const sameSet = (x: Rng, y: Rng) => {
    const xe = x.hi <= x.lo, ye = y.hi <= y.lo;
    if (xe && ye) return true;
    if (xe !== ye) return false;
    return x.lo === y.lo && x.hi === y.hi;
  };
  const q11Eq: [string, (x: Rng, y: Rng) => boolean][] = [
    ["a", (x, y) => (x.hi <= x.lo || y.hi <= y.lo) ? true : x.lo === y.lo && x.hi === y.hi],
    ["b", (x, y) => Math.max(0, x.hi - x.lo) === Math.max(0, y.hi - y.lo)],
    ["c", (x, y) => Math.max(0, x.hi - x.lo) === Math.max(0, y.hi - y.lo) && (x.hi <= x.lo || x.lo === y.lo)],
  ];
  for (const [lab, eq] of q11Eq) {
    const ok = ranges.every((x) => ranges.every((y) => eq(x, y) === sameSet(x, y)));
    mockAgree(11, lab, ok ? "T" : "F");
    bf++;
  }
  const q11Hash: [string, (x: Rng) => number][] = [
    ["d", (x) => Math.max(0, x.hi - x.lo)],
    ["e", (x) => (x.hi < x.lo ? 0 : 31 * x.lo + x.hi)],
    ["f", (x) => (x.hi <= x.lo ? 0 : 31 * x.lo + x.hi)],
  ];
  for (const [lab, h] of q11Hash) {
    const ok = ranges.every((x) => ranges.every((y) => !sameSet(x, y) || h(x) === h(y)));
    mockAgree(11, lab, ok ? "Y" : "N");
    bf++;
  }

  // Cross-check every single mock final item's key against the extracted official key PDF text.
  const keyTxt = readFileSync(join(ROOT, "materials/cse331/final/mock/mock-final-key.txt"), "utf8");
  const qSections = keyTxt.split(/Question (\d+): /).slice(1);
  const byQ = new Map<number, string>();
  for (let i = 0; i < qSections.length; i += 2) {
    const qn = Number(qSections[i]);
    byQ.set(qn, (byQ.get(qn) ?? "") + qSections[i + 1]);
  }
  let pdfMatched = 0;
  for (const p of MOCK_FINAL.pages) {
    const sec = byQ.get(p.q) ?? "";
    for (const part of p.parts) for (const it of part.items) {
      const m = new RegExp(`\\n${it.label}\\.\\s*\\n\\s*[^\\n]+\\n\\s*([A-Z0-9 ]+?)\\n`).exec(sec);
      if (!m) { fail(`mock Q${p.q} ${it.label}: could not find worked-key box in mock-final-key.txt`); continue; }
      const fromPdf = m[1].trim().split(/\s+/);
      if (fromPdf.join(",") !== it.key.join(",")) fail(`mock Q${p.q} ${it.label}: PDF key says ${fromPdf.join(",")}, mock.ts has ${it.key.join(",")}`);
      else pdfMatched++;
    }
  }
  console.log(`6b. mock final (brute force + PDF key): ${bf} ground-truth checks across Q1, Q3, Q4, Q7, Q11; ${pdfMatched}/${MOCK_FINAL.pages.reduce((n, p) => n + p.parts.reduce((m, pt) => m + pt.items.length, 0), 0)} item keys match mock-final-key.txt`);
}

/* ---------------------------------------------------------------- 7b. extra mock final 1: brute force */
{
  const emockAgree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emockKey(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock.ts has ${want}`);
  };
  let bf = 0;

  // Q1: Hoare triples with loops and branches.
  type E1 = { i: number; n: number; b: boolean };
  const e1Triples: [string, (s: E1) => boolean, (s: E1) => void | "loops", (s: E1) => boolean][] = [
    ["a", () => true, (s) => { s.i = 0; let k = 0; while (s.i < s.n) { s.i += 2; if (++k > 200) return "loops"; } }, (s) => s.i === s.n],
    ["b", (s) => 0 <= s.n, (s) => { s.i = 0; let k = 0; while (s.i !== 2 * s.n + 1) { s.i += 2; if (++k > 200) return "loops"; } }, () => false],
    ["c", () => true, (s) => { s.i = s.n; let k = 0; while (s.i > 0) { s.i -= 1; if (++k > 200) return "loops"; } }, (s) => s.i === 0],
    ["d", () => true, (s) => { s.i = 0; let k = 0; while (s.i !== s.n) { s.i -= 1; if (++k > 200) return "loops"; } }, (s) => s.i === s.n],
    ["e", () => true, (s) => { if (s.b) return "loops"; s.i = 5; }, (s) => s.i === 5],
    ["f", (s) => 0 <= s.n, (s) => { s.i = 0; let k = 0; while (s.i !== 3 * s.n) { s.i += 3; if (++k > 200) return "loops"; } }, () => false],
    ["g", () => true, (s) => { let k = 0; while (s.b) { s.b = false; if (++k > 200) return "loops"; } }, (s) => !s.b],
  ];
  for (const [lab, pre, runFn, post] of e1Triples) {
    let valid = true;
    for (let n = -5; n <= 12 && valid; n++) for (const b of [false, true]) for (const i0 of [-2, 0, 5]) {
      const s: E1 = { i: i0, n, b };
      if (!pre(s)) continue;
      if (runFn(s) !== "loops" && !post(s)) { valid = false; break; }
    }
    emockAgree(1, lab, valid ? "T" : "F");
    bf++;
  }

  // Q3: isqrt binary search loop checks + termination variants.
  type SqState = { n: number; k: number; lo: number; hi: number };
  const sqStates: SqState[] = [];
  for (let n = 0; n <= 12; n++) {
    const k = Math.floor(Math.sqrt(n));
    for (let lo = -1; lo <= n + 2; lo++) for (let hi = -1; hi <= n + 2; hi++) sqStates.push({ n, k, lo, hi });
  }
  const inSqR = (s: SqState) => 0 <= s.lo && s.lo < s.hi && s.hi <= s.n + 1;
  const sqSetup: LoopSetup<SqState> = {
    statesAll: sqStates,
    P: (s) => s.lo === 0 && s.hi === s.n + 1,
    cond: (s) => s.lo + 1 < s.hi,
    body: (s) => {
      const mid = s.lo + Math.floor((s.hi - s.lo) / 2);
      return mid * mid <= s.n ? { ...s, lo: mid } : { ...s, hi: mid };
    },
    Q: (s) => s.lo === s.k,
  };
  const eq3P1: [string, (s: SqState) => boolean][] = [
    ["a", (s) => inSqR(s) && s.lo <= s.k && s.k <= s.hi],
    ["b", (s) => inSqR(s) && s.lo <= s.k && s.k < s.hi && s.hi === s.n + 1],
    ["c", (s) => inSqR(s) && s.lo === s.k],
    ["d", (s) => inSqR(s) && s.lo <= s.k && s.k < s.hi],
  ];
  for (const [lab, I] of eq3P1) { emockAgree(3, lab, [...checks(sqSetup, I)]); bf += 3; }
  const eq3P2: [string, (lo: number, hi: number) => number][] = [
    ["e", (lo, hi) => hi - lo - 1],
    ["f", (lo, hi) => hi - lo - 2],
    ["g", (_lo, hi) => hi],
    ["h", (lo, hi) => 2 * hi - lo],
    ["i", (lo, hi) => hi - 2 * lo],
  ];
  for (const [lab, v] of eq3P2) {
    let ok = true;
    for (let n = 0; n <= 30 && ok; n++) {
      let lo = 0, hi = n + 1;
      while (true) {
        if (v(lo, hi) < 0) { ok = false; break; }
        if (!(lo + 1 < hi)) break;
        const prev = v(lo, hi);
        const mid = lo + Math.floor((hi - lo) / 2);
        if (mid * mid <= n) lo = mid; else hi = mid;
        if (!(v(lo, hi) < prev)) { ok = false; break; }
      }
    }
    emockAgree(3, lab, ok ? "Y" : "N");
    bf++;
  }

  // Q4: PunchCard RI and AF via BFS of reachable states up to 20 stamps.
  type PC = { stamps: number; redeemed: number; total: number };
  const reachable: PC[] = [];
  for (let total = 0; total <= 25; total++) {
    for (let redeemed = 0; redeemed <= Math.floor(total / 5); redeemed++) {
      reachable.push({ stamps: total - 5 * redeemed, redeemed, total });
    }
  }
  const eq4RI: [string, (c: PC) => boolean][] = [
    ["a", (c) => 0 <= c.stamps],
    ["b", (c) => c.stamps < 5],
    ["c", (c) => c.total === c.stamps + 5 * c.redeemed],
    ["d", (c) => c.redeemed <= Math.floor(c.total / 5)],
    ["e", (c) => c.redeemed <= c.stamps],
  ];
  for (const [lab, pred] of eq4RI) { emockAgree(4, lab, reachable.every(pred) ? "T" : "F"); bf++; }
  const eq4AF: [string, (c: PC) => [number, number, number]][] = [
    ["A", (c) => [c.total, Math.floor(c.total / 5), c.stamps % 5]],
    ["B", (c) => [c.total, Math.floor(c.stamps / 5), c.stamps]],
    ["C", (c) => [c.stamps, Math.floor(c.stamps / 5), c.stamps % 5]],
    ["D", (c) => [c.total, Math.floor(c.stamps / 5), c.stamps % 5]],
  ];
  const pcAfWinner = eq4AF.filter(([, f]) => reachable.every((c) => {
    const [t, avail, extra] = f(c);
    return t === c.total && avail === Math.floor((c.total - 5 * c.redeemed) / 5) && extra === (c.total - 5 * c.redeemed) % 5;
  })).map(([l]) => l);
  emockAgree(4, "f", pcAfWinner.length === 1 ? pcAfWinner[0] : `(${pcAfWinner.join(",")})`);
  bf++;

  // Q7: lastIndexOf(a, 5) coverage and bug detection.
  const runLastIdx = (a: number[]) => {
    let ifRan = false, retI = false, retNeg = false, loopTrue = false, loopFalse = false, ifTrue = false, ifFalse = false, iters = 0;
    let out = -1;
    for (let i = a.length - 1; ; i--) {
      if (i > 0) {
        loopTrue = true; iters++; ifRan = true;
        if (a[i] === 5) { ifTrue = true; retI = true; out = i; break; }
        else { ifFalse = true; }
      } else { loopFalse = true; break; }
    }
    if (out === -1) retNeg = true;
    const spec = a.lastIndexOf(5);
    return { ifRan, retI, retNeg, loopTrue, loopFalse, ifTrue, ifFalse, iters, failed: out !== spec };
  };
  const eq7Rows: [string, number[][]][] = [
    ["a", [[5]]],
    ["b", [[], [1, 5]]],
    ["c", [[2], [1, 5], [5, 5, 2]]],
    ["d", [[5, 2], [2, 5]]],
  ];
  for (const [lab, suite] of eq7Rows) {
    const rs = suite.map(runLastIdx);
    const stmt = rs.some((r) => r.ifRan) && rs.some((r) => r.retI) && rs.some((r) => r.retNeg);
    const branch = rs.some((r) => r.loopTrue) && rs.some((r) => r.loopFalse) && rs.some((r) => r.ifTrue) && rs.some((r) => r.ifFalse);
    const loop = rs.some((r) => r.iters === 0) && rs.some((r) => r.iters === 1) && rs.some((r) => r.iters > 1);
    const failed = rs.some((r) => r.failed);
    emockAgree(7, lab, [stmt, branch, loop, failed].map((x) => (x ? "Y" : "N")));
    bf += 4;
  }

  // Q11: Fraction equals and hashCode over num in [-6..6], den in [1..6].
  type Frac = { num: number; den: number };
  const fracs: Frac[] = [];
  for (let num = -6; num <= 6; num++) for (let den = 1; den <= 6; den++) fracs.push({ num, den });
  const sameFrac = (x: Frac, y: Frac) => x.num * y.den === y.num * x.den;
  const jdiv = (a: number, b: number) => Math.trunc(a / b);
  const jrem = (a: number, b: number) => a - Math.trunc(a / b) * b;
  const eq11Eq: [string, (x: Frac, y: Frac) => boolean][] = [
    ["a", (x, y) => x.num * y.den === y.num * x.den],
    ["b", (x, y) => jdiv(x.num, x.den) === jdiv(y.num, y.den)],
    ["c", (x, y) => x.num * y.den === y.num * x.den && jrem(x.num, x.den) === jrem(y.num, y.den)],
  ];
  for (const [lab, eq] of eq11Eq) {
    emockAgree(11, lab, fracs.every((x) => fracs.every((y) => eq(x, y) === sameFrac(x, y))) ? "T" : "F");
    bf++;
  }
  const eq11Hash: [string, (x: Frac) => number][] = [
    ["d", (x) => jdiv(x.num, x.den)],
    ["e", (x) => (x.num === 0 ? 0 : jrem(x.num, x.den))],
    ["f", (x) => jdiv(Math.abs(x.num), x.den)],
  ];
  for (const [lab, h] of eq11Hash) {
    emockAgree(11, lab, fracs.every((x) => fracs.every((y) => !sameFrac(x, y) || h(x) === h(y))) ? "Y" : "N");
    bf++;
  }
  console.log(`7b. extra mock final 1 (brute force): ${bf} ground-truth checks across Q1, Q3, Q4, Q7, Q11`);
}

/* ---------------------------------------------------------------- 8b. extra mock final 2: brute force */
{
  const emock2Agree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emock2Key(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock2 Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock-2.ts has ${want}`);
  };
  let bf = 0;

  // Q1: Hoare triples with loops and state.
  type E2Q1 = { i: number; n: number; s: number; c: number };
  const e2q1Triples: [string, (st: E2Q1) => boolean, (st: E2Q1) => void | "loops", (st: E2Q1) => boolean][] = [
    ["a", (st) => 0 < st.n && st.n < 1, (st) => { st.i = 0; let k = 0; while (st.i < st.n) { st.i++; if (++k > 200) return "loops"; } }, (st) => st.i === 7],
    ["b", () => true, (st) => { st.s = 0; st.i = 0; let k = 0; while (st.i < st.n) { st.s += 2; st.i++; if (++k > 200) return "loops"; } }, (st) => st.s === 2 * st.n],
    ["c", () => true, (st) => { st.i = 2 * st.n + 1; let k = 0; while (st.i !== 0) { st.i -= 2; if (++k > 200) return "loops"; } }, () => false],
    ["d", () => true, (st) => { st.c = 0; st.i = 0; let k = 0; while (st.i < st.n) { if (st.i % 2 === 0) st.c++; st.i++; if (++k > 200) return "loops"; } }, (st) => st.n <= 2 * st.c],
    ["e", () => true, (st) => { st.i = 0; let k = 0; while (st.i !== st.n) { if (st.n < 0) st.n = -st.n; st.i++; if (++k > 200) return "loops"; } }, (st) => 0 < st.i],
    ["f", (st) => 0 <= st.n, (st) => { st.i = 0; let k = 0; while (st.i < st.n) { st.i += 3; if (++k > 200) return "loops"; } }, (st) => st.i < st.n + 3],
    ["g", () => true, (st) => { st.i = 0; let k = 0; while (st.i * st.i !== st.n) { st.i++; if (++k > 200) return "loops"; } }, () => false],
  ];
  for (const [lab, pre, runFn, post] of e2q1Triples) {
    let valid = true;
    for (let n = -5; n <= 12 && valid; n++) for (const i0 of [-2, 0, 5]) {
      const st: E2Q1 = { i: i0, n, s: 0, c: 0 };
      if (!pre(st)) continue;
      if (runFn(st) !== "loops" && !post(st)) { valid = false; break; }
    }
    emock2Agree(1, lab, valid ? "T" : "F");
    bf++;
  }

  // Q2: Specification strength for replace(list, from, to) over lists of length 0..3 from {"x", "y"}.
  const lists: string[][] = [[]];
  for (let len = 1; len <= 3; len++) {
    const grow = (pre: string[]): string[][] => (pre.length === len ? [pre] : ["x", "y"].flatMap((v) => grow([...pre, v])));
    lists.push(...grow([]));
  }
  type RSpec = { pre: (l: string[], from: string) => boolean; post: (l: string[], from: string, to: string) => string[] };
  const cnt = (l: string[], from: string) => l.filter((x) => x === from).length;
  const repAll = (l: string[], from: string, to: string) => l.map((x) => (x === from ? to : x));
  const repFirst = (l: string[], from: string, to: string) => {
    const i = l.indexOf(from);
    return i < 0 ? [...l] : l.map((x, j) => (j === i ? to : x));
  };
  const rSpecs: Record<string, RSpec> = {
    A: { pre: () => true, post: repAll },
    B: { pre: (l, f) => cnt(l, f) === 1, post: repAll },
    C: { pre: (l, f) => cnt(l, f) >= 1, post: repAll },
    D: { pre: () => true, post: repFirst },
  };
  const strongerOrEq = (s1: RSpec, s2: RSpec) => lists.every((l) => ["x", "y"].every((from) => ["x", "y"].every((to) => {
    if (!s2.pre(l, from)) return true;
    if (!s1.pre(l, from)) return false;
    return s1.post(l, from, to).join(",") === s2.post(l, from, to).join(",");
  })));
  const e2q2Pairs: [string, string, string][] = [["a", "A", "B"], ["b", "A", "C"], ["c", "A", "D"], ["d", "B", "C"], ["e", "B", "D"], ["f", "C", "D"]];
  for (const [lab, x, y] of e2q2Pairs) {
    const xy = strongerOrEq(rSpecs[x], rSpecs[y]), yx = strongerOrEq(rSpecs[y], rSpecs[x]);
    emock2Agree(2, lab, xy && !yx ? "S" : yx && !xy ? "W" : "I");
    bf++;
  }

  // Q3: lastAtMost right-biased binary search loop checks + termination variants.
  type LaState = { n: number; k: number; lo: number; hi: number };
  const laStates: LaState[] = [];
  for (let n = 1; n <= 5; n++) for (let k = 0; k < n; k++) for (let lo = -1; lo <= n; lo++) for (let hi = -1; hi <= n; hi++) laStates.push({ n, k, lo, hi });
  const inLaR = (s: LaState) => 0 <= s.lo && s.lo <= s.hi && s.hi <= s.n - 1;
  const laSetup: LoopSetup<LaState> = {
    statesAll: laStates,
    P: (s) => s.lo === 0 && s.hi === s.n - 1,
    cond: (s) => s.lo < s.hi,
    body: (s) => {
      const mid = s.lo + Math.floor((s.hi - s.lo + 1) / 2);
      return mid <= s.k ? { ...s, lo: mid } : { ...s, hi: mid - 1 };
    },
    Q: (s) => s.lo === s.k,
  };
  const e2q3P1: [string, (s: LaState) => boolean][] = [
    ["a", (s) => inLaR(s) && s.lo === 0 && s.k <= s.hi],
    ["b", (s) => inLaR(s) && s.hi === s.k],
    ["c", (s) => inLaR(s) && s.lo <= s.k && s.k <= s.hi],
    ["d", (s) => inLaR(s) && s.k <= s.hi],
  ];
  for (const [lab, I] of e2q3P1) { emock2Agree(3, lab, [...checks(laSetup, I)]); bf += 3; }
  const e2q3P2: [string, (lo: number, hi: number) => number][] = [
    ["e", (lo, hi) => hi - lo],
    ["f", (_lo, hi) => hi],
    ["g", (lo, hi) => 3 * hi - 2 * lo],
    ["h", (lo, hi) => hi - 2 * lo],
    ["i", (lo, hi) => hi - lo - 1],
  ];
  for (const [lab, v] of e2q3P2) {
    let ok = true;
    for (let n = 1; n <= 8 && ok; n++) for (let k = 0; k < n && ok; k++) {
      let lo = 0, hi = n - 1;
      while (true) {
        if (v(lo, hi) < 0) { ok = false; break; }
        if (!(lo < hi)) break;
        const prev = v(lo, hi);
        const mid = lo + Math.floor((hi - lo + 1) / 2);
        if (mid <= k) lo = mid; else hi = mid - 1;
        if (!(v(lo, hi) < prev)) { ok = false; break; }
      }
    }
    emock2Agree(3, lab, ok ? "Y" : "N");
    bf++;
  }

  // Q4: FixedQueue RI and AF via BFS over reachable states for capacities 1..4.
  type FQ = { data: number[]; head: number; size: number; seq: number[] };
  const fqStates: FQ[] = [];
  for (let cap = 1; cap <= 4; cap++) {
    const seen = new Set<string>();
    const queue: FQ[] = [{ data: Array(cap).fill(0), head: 0, size: 0, seq: [] }];
    let nextVal = 1;
    while (queue.length && fqStates.length < 2000) {
      const cur = queue.shift()!;
      const sig = `${cap}:${cur.head}:${cur.size}:${cur.seq.length}`;
      if (seen.has(sig)) continue;
      seen.add(sig);
      fqStates.push(cur);
      if (cur.size < cap) {
        const d = [...cur.data];
        const v = nextVal++;
        d[(cur.head + cur.size) % cap] = v;
        queue.push({ data: d, head: cur.head, size: cur.size + 1, seq: [...cur.seq, v] });
      }
      if (cur.size > 0) {
        queue.push({ data: [...cur.data], head: (cur.head + 1) % cap, size: cur.size - 1, seq: cur.seq.slice(1) });
      }
    }
  }
  const e2q4RI: [string, (q: FQ) => boolean][] = [
    ["a", (q) => q.head + q.size <= q.data.length],
    ["b", (q) => 0 <= q.size && q.size <= q.data.length],
    ["c", (q) => q.size !== 0 || q.head === 0],
    ["d", (q) => 0 <= q.head && q.head < q.data.length],
    ["e", (q) => 0 < q.data.length],
  ];
  for (const [lab, pred] of e2q4RI) { emock2Agree(4, lab, fqStates.every(pred) ? "T" : "F"); bf++; }
  const e2q4AF: [string, (q: FQ) => number[] | null][] = [
    ["A", (q) => Array.from({ length: q.size }, (_, i) => q.data[i])],
    ["B", (q) => (q.head + q.size > q.data.length ? null : Array.from({ length: q.size }, (_, i) => q.data[q.head + i]))],
    ["C", (q) => Array.from({ length: q.size }, (_, i) => q.data[(q.head + i) % q.data.length])],
    ["D", (q) => Array.from({ length: q.size }, (_, i) => q.data[(q.head + q.size - 1 - i) % q.data.length])],
  ];
  const fqAfWinner = e2q4AF.filter(([, f]) => fqStates.every((q) => {
    const got = f(q);
    return got !== null && got.length === q.seq.length && got.every((v, i) => v === q.seq[i]);
  })).map(([l]) => l);
  emock2Agree(4, "f", fqAfWinner.length === 1 ? fqAfWinner[0] : `(${fqAfWinner.join(",")})`);
  bf++;

  // Q7: allEven(int[] a) coverage and bug detection.
  const runAllEven = (a: number[]) => {
    let ifRan = false, retFalse = false, retTrue = false, loopTrue = false, loopFalse = false, ifTrue = false, ifFalse = false, iters = 0;
    let out = true;
    for (let i = 1; ; i++) {
      if (i < a.length) {
        loopTrue = true; iters++; ifRan = true;
        if (a[i] % 2 !== 0) { ifTrue = true; retFalse = true; out = false; break; }
        else { ifFalse = true; }
      } else { loopFalse = true; break; }
    }
    if (out) retTrue = true;
    const spec = a.every((v) => v % 2 === 0);
    return { ifRan, retFalse, retTrue, loopTrue, loopFalse, ifTrue, ifFalse, iters, failed: out !== spec };
  };
  const e2q7Rows: [string, number[][]][] = [
    ["a", [[1, 3]]],
    ["b", [[7], [2, 9]]],
    ["c", [[2, 4], [6, 1]]],
    ["d", [[], [8, 3], [2, 4, 6]]],
  ];
  for (const [lab, suite] of e2q7Rows) {
    const rs = suite.map(runAllEven);
    const stmt = rs.some((r) => r.ifRan) && rs.some((r) => r.retFalse) && rs.some((r) => r.retTrue);
    const branch = rs.some((r) => r.loopTrue) && rs.some((r) => r.loopFalse) && rs.some((r) => r.ifTrue) && rs.some((r) => r.ifFalse);
    const loop = rs.some((r) => r.iters === 0) && rs.some((r) => r.iters === 1) && rs.some((r) => r.iters > 1);
    const failed = rs.some((r) => r.failed);
    emock2Agree(7, lab, [stmt, branch, loop, failed].map((x) => (x ? "Y" : "N")));
    bf += 4;
  }

  // Q11: Angle equals and hashCode over deg in [-750..750] step 15.
  const degs: number[] = [];
  for (let d = -750; d <= 750; d += 15) degs.push(d);
  const sameDir = (x: number, y: number) => (x - y) % 360 === 0;
  const e2q11Eq: [string, (x: number, y: number) => boolean][] = [
    ["a", (x, y) => (x % 360) === (y % 360)],
    ["b", (x, y) => ((x - y) % 360) === 0],
    ["c", (x, y) => (Math.abs(x) % 360) === (Math.abs(y) % 360)],
  ];
  for (const [lab, eq] of e2q11Eq) {
    emock2Agree(11, lab, degs.every((x) => degs.every((y) => eq(x, y) === sameDir(x, y))) ? "T" : "F");
    bf++;
  }
  const e2q11Hash: [string, (x: number) => number][] = [
    ["d", (x) => x % 360],
    ["e", (x) => ((x % 360) + 360) % 360],
    ["f", (x) => ((x % 180) + 180) % 180],
  ];
  for (const [lab, h] of e2q11Hash) {
    emock2Agree(11, lab, degs.every((x) => degs.every((y) => !sameDir(x, y) || h(x) === h(y))) ? "Y" : "N");
    bf++;
  }
  console.log(`8b. extra mock final 2 (brute force): ${bf} ground-truth checks across Q1, Q2, Q3, Q4, Q7, Q11`);
}

/* ---------------------------------------------------------------- 9b. extra mock final 3: brute force */
{
  const emock3Agree = (q: number, label: string, got: string | string[], why = "") => {
    const want = emock3Key(q, label).join(",");
    const have = Array.isArray(got) ? got.join(",") : got;
    if (have !== want) fail(`emock3 Q${q} ${label}: ground truth says ${have}${why ? ` (${why})` : ""}, extra-mock-3.ts has ${want}`);
  };
  let bf = 0;

  // Q2: Specification strength for findRoom(rooms, need).
  // Outcomes are (ret: string | "THROWS", mutated: boolean).
  type RoomMap = Record<string, number>;
  const roomMaps: RoomMap[] = [{}, { A: 2 }, { A: 5 }, { A: 5, B: 5 }, { A: 2, B: 5 }, { A: 5, B: 2 }];
  const needs = [3, 5, 8];
  type Outcome = string; // `${ret}|${mutated}`
  type FSpec = { pre: (m: RoomMap, need: number) => boolean; allowed: (m: RoomMap, need: number) => Set<Outcome> };
  const fitting = (m: RoomMap, need: number) => Object.keys(m).filter((k) => m[k] >= need).sort();
  const fSpecs: Record<string, FSpec> = {
    A: {
      pre: (m, need) => fitting(m, need).length > 0,
      allowed: (m, need) => new Set([`${fitting(m, need)[0]}|false`]),
    },
    B: {
      pre: () => true,
      allowed: (m, need) => {
        const fs = fitting(m, need);
        return new Set([`${fs.length ? fs[0] : ""}|false`]);
      },
    },
    C: {
      pre: () => true,
      allowed: (m, need) => {
        const fs = fitting(m, need);
        return new Set(fs.length ? fs.map((k) => `${k}|false`) : ["THROWS|false"]);
      },
    },
    D: {
      pre: (m, need) => fitting(m, need).length > 0,
      allowed: (m, need) => new Set([`${fitting(m, need)[0]}|false`, `${fitting(m, need)[0]}|true`]),
    },
  };
  const fStrongerOrEq = (s1: FSpec, s2: FSpec) => roomMaps.every((m) => needs.every((need) => {
    if (!s2.pre(m, need)) return true;
    if (!s1.pre(m, need)) return false;
    const a1 = s1.allowed(m, need), a2 = s2.allowed(m, need);
    return [...a1].every((o) => a2.has(o));
  }));
  const e3q2Pairs: [string, string, string][] = [["a", "A", "B"], ["b", "A", "C"], ["c", "A", "D"], ["d", "B", "C"], ["e", "B", "D"], ["f", "C", "D"]];
  for (const [lab, x, y] of e3q2Pairs) {
    const xy = fStrongerOrEq(fSpecs[x], fSpecs[y]), yx = fStrongerOrEq(fSpecs[y], fSpecs[x]);
    emock3Agree(2, lab, xy && !yx ? "S" : yx && !xy ? "W" : "I");
    bf++;
  }

  // Q3: Hoare triples (branches, sequences, division, loops).
  type E3Q3 = { x: number; y: number; n: number; i: number };
  const e3q3Triples: [string, (s: E3Q3) => boolean, (s: E3Q3) => void | "loops", (s: E3Q3) => boolean][] = [
    ["a", (s) => s.x < s.y, (s) => { s.x = s.x + s.y; s.y = s.x - s.y; s.x = s.x - s.y; }, (s) => s.y < s.x],
    ["b", () => true, (s) => { if (s.x <= 0) s.x = -s.x; if (s.x >= 0) s.x = s.x - 1; }, (s) => 0 <= s.x],
    ["c", (s) => s.x < s.y, (s) => { let k = 0; while (s.x !== s.y) { s.x++; s.y--; if (++k > 200) return "loops"; } }, () => false],
    ["d", () => true, (s) => { if (s.x < 0) { let k = 0; while (s.x < 0) { s.x--; if (++k > 200) return "loops"; } } else { s.y = 2 * s.x; } }, (s) => 0 <= s.y],
    ["e", () => true, (s) => { s.y = Math.trunc((s.x + 1) / 2); }, (s) => 2 * s.y <= s.x + 1],
    ["f", (s) => s.x * s.x === 2, (s) => { s.y = s.x + 1; }, (s) => s.y === 99],
    ["g", (s) => 0 <= s.n, (s) => { s.i = 1; let k = 0; while (s.i !== s.n) { s.i *= 2; if (++k > 60) return "loops"; } }, (s) => s.i === s.n],
  ];
  for (const [lab, pre, runFn, post] of e3q3Triples) {
    let valid = true;
    for (let x = -4; x <= 4 && valid; x++) for (let y = -4; y <= 4 && valid; y++) for (let n = -2; n <= 9 && valid; n++) {
      const s: E3Q3 = { x, y, n, i: 0 };
      if (!pre(s)) continue;
      if (runFn(s) !== "loops" && !post(s)) { valid = false; break; }
    }
    emock3Agree(3, lab, valid ? "T" : "F");
    bf++;
  }

  // Q4 Part 1: Linear scan with boolean flag (hasNeg).
  type NegState = { a: number[]; i: number; found: boolean };
  const negStates: NegState[] = [];
  for (const a of arrays) {
    for (let i = -1; i <= a.length + 1; i++) for (const found of [false, true]) negStates.push({ a, i, found });
  }
  const hasNegSlice = (a: number[], end: number) => a.slice(0, Math.max(0, end)).some((v) => v < 0);
  const inNegR = (s: NegState) => 0 <= s.i && s.i <= s.a.length;
  const negSetup: LoopSetup<NegState> = {
    statesAll: negStates,
    P: (s) => s.i === 0 && !s.found,
    cond: (s) => s.i < s.a.length,
    body: (s) => ({ ...s, found: s.found || s.a[s.i] < 0, i: s.i + 1 }),
    Q: (s) => s.found === hasNegSlice(s.a, s.a.length),
  };
  const e3q4P1: [string, (s: NegState) => boolean][] = [
    ["a", (s) => inNegR(s) && (!s.found || hasNegSlice(s.a, s.i))],
    ["b", (s) => inNegR(s) && (!hasNegSlice(s.a, s.i) || s.found)],
    ["c", (s) => inNegR(s) && s.found && hasNegSlice(s.a, s.i)],
    ["d", (s) => inNegR(s) && (s.found === hasNegSlice(s.a, s.i))],
  ];
  for (const [lab, I] of e3q4P1) { emock3Agree(4, lab, [...checks(negSetup, I)]); bf += 3; }

  // Q4 Part 2: countPairs two-pointer termination.
  const pairArrays: number[][] = [];
  for (let len = 1; len <= 4; len++) {
    const grow = (pre: number[]): number[][] => (pre.length === len ? [pre] : [0, 1, 2, 3].flatMap((v) => grow([...pre, v])));
    pairArrays.push(...grow([]));
  }
  const e3q4P2: [string, (l: number, r: number) => number][] = [
    ["e", (l, r) => r - l],
    ["f", (l, r) => r - l + 1],
    ["g", (_l, r) => r],
    ["h", (l, r) => 2 * r - l + 2],
    ["i", (l, r) => r - 2 * l + 1],
  ];
  for (const [lab, v] of e3q4P2) {
    let ok = true;
    for (const a of pairArrays) {
      if (!ok) break;
      for (const target of [0, 2, 3, 5, 10]) {
        let left = 0, right = a.length - 1;
        while (true) {
          if (v(left, right) < 0) { ok = false; break; }
          if (!(left < right)) break;
          const prev = v(left, right);
          const s = a[left] + a[right];
          if (s === target) { left++; right--; }
          else if (s < target) left++;
          else right--;
          if (!(v(left, right) < prev)) { ok = false; break; }
        }
        if (!ok) break;
      }
    }
    emock3Agree(4, lab, ok ? "Y" : "N");
    bf++;
  }

  // Q5 Part 1 (TagBag RI) & Part 3 (AF) via BFS of reachable states.
  type TB = { counts: Record<string, number>; tags: string[]; total: number };
  const tbStates: TB[] = [];
  const tbSeen = new Set<string>();
  const tbQ: TB[] = [{ counts: {}, tags: [], total: 0 }];
  while (tbQ.length) {
    const cur = tbQ.shift()!;
    const sig = `${cur.tags.join(",")}|${cur.tags.map((t) => cur.counts[t]).join(",")}`;
    if (tbSeen.has(sig)) continue;
    tbSeen.add(sig);
    tbStates.push(cur);
    if (cur.total < 4) {
      for (const t of ["a", "b"]) {
        const counts = { ...cur.counts };
        const tags = [...cur.tags];
        if (counts[t]) counts[t]++;
        else { counts[t] = 1; tags.push(t); }
        tbQ.push({ counts, tags, total: cur.total + 1 });
      }
    }
    for (const t of ["a", "b"]) {
      if (!cur.counts[t]) continue;
      const counts = { ...cur.counts };
      const tags = [...cur.tags];
      if (counts[t] === 1) { delete counts[t]; tags.splice(tags.indexOf(t), 1); }
      else counts[t]--;
      tbQ.push({ counts, tags, total: cur.total - 1 });
    }
  }
  const e3q5RI: [string, (b: TB) => boolean][] = [
    ["a", (b) => Object.values(b.counts).every((v) => 1 <= v)],
    ["b", (b) => b.tags.some((t) => (b.counts[t] ?? 0) >= 1)],
    ["c", (b) => Object.keys(b.counts).length === b.tags.length],
    ["d", (b) => b.total === b.tags.length],
  ];
  for (const [lab, pred] of e3q5RI) { emock3Agree(5, lab, tbStates.every(pred) ? "T" : "F"); bf++; }
  const sameMultiset = (a: Record<string, number>, b: Record<string, number>) => {
    const ka = Object.keys(a).filter((k) => a[k] > 0).sort();
    const kb = Object.keys(b).filter((k) => b[k] > 0).sort();
    return ka.join(",") === kb.join(",") && ka.every((k) => a[k] === b[k]);
  };
  const e3q5AF: [string, (b: TB) => Record<string, number>][] = [
    ["A", (b) => Object.fromEntries(b.tags.map((t) => [t, 1]))],
    ["B", (b) => ({ ...b.counts })],
    ["C", (b) => Object.fromEntries(b.tags.map((t) => [t, b.total]))],
    ["D", (b) => Object.fromEntries(Object.keys(b.counts).map((k) => [k, b.total - b.counts[k]]))],
  ];
  const tbAfWinner = e3q5AF.filter(([, f]) => tbStates.every((b) => sameMultiset(f(b), b.counts))).map(([l]) => l);
  emock3Agree(5, "h", tbAfWinner.length === 1 ? tbAfWinner[0] : `(${tbAfWinner.join(",")})`);
  bf++;

  // Q7: evenDigits(n) coverage and bug detection.
  const runEvenDigits = (n0: number) => {
    let n = n0, count = 0, incRan = false, if1T = false, if1F = false, if2T = false, if2F = false, iters = 0;
    while (true) {
      iters++;
      if ((n % 10) % 2 === 0) { if1T = true; incRan = true; count++; }
      else { if1F = true; }
      n = Math.trunc(n / 10);
      if (n < 10) { if2T = true; break; }
      else { if2F = true; }
    }
    const spec = [...String(n0)].filter((ch) => Number(ch) % 2 === 0).length;
    return { incRan, if1T, if1F, if2T, if2F, iters, failed: count !== spec };
  };
  const e3q7Rows: [string, number[]][] = [
    ["a", [0, 5]],
    ["b", [21]],
    ["c", [5, 132]],
    ["d", [24, 124]],
  ];
  for (const [lab, suite] of e3q7Rows) {
    const rs = suite.map(runEvenDigits);
    const stmt = rs.some((r) => r.incRan); // all other statements run on every allowed input
    const branch = rs.some((r) => r.if1T) && rs.some((r) => r.if1F) && rs.some((r) => r.if2T) && rs.some((r) => r.if2F);
    const loop = rs.some((r) => r.iters === 1) && rs.some((r) => r.iters > 1); // 0 passes unreachable
    const failed = rs.some((r) => r.failed);
    emock3Agree(7, lab, [stmt, branch, loop, failed].map((x) => (x ? "Y" : "N")));
    bf += 4;
  }
  console.log(`9b. extra mock final 3 (brute force): ${bf} ground-truth checks across Q2, Q3, Q4, Q5, Q7`);
}

console.log(failures ? `${failures} failure(s)` : "all good");
process.exit(failures ? 1 : 0);
