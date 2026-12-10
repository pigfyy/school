import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, UNITS, parseUnit } from "./units.ts";
import type { Item } from "./units.ts";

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
for (const [id, keys] of official) {
  const mine = onPage.get(id);
  if (!mine) fail(`${id}: missing from the page`);
  else if (mine.join() !== keys.join()) fail(`${id}: page has ${mine.join("")}, the course has ${keys.join("")}`);
}
for (const id of onPage.keys()) if (!official.has(id)) fail(`${id}: on the page but not in the course's units`);
const key = (unit: string, q: number, label: string) => official.get(itemId(unit, q, label))!;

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
console.log(`1. page: ${onPage.size} tasks and ${boxes} boxes match the course's ${official.size} items in ${UNITS.length} units; ${sheets.length} reference columns (${sheets.filter((s) => s === "Patterns").length} of patterns); markup balanced`);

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

console.log(failures ? `${failures} failure(s)` : "all good");
process.exit(failures ? 1 : 0);
