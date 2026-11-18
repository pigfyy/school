/* Shared answer grader for every course site. Pure functions, no DOM: window.Grader in the browser, require() in Node.

   grade(spec, raw) -> { status: "correct" | "incorrect" | "unreadable", normalized, feedbackKind, message }
   spec = { type, answer, misconceptions?: [{ when, kind, message }], miscon?: { value: tag }, messages?: { tag: text }, ... }

   Types
     exact     number or arithmetic, compared exactly with BigInt rationals ("4*7+4", "2^64", "25/3", "1,000")
     range     a number meeting any one condition of answer ("1|<1", "11|8|9|>11"); spec.integer: whole numbers only.
               Put a plain value first: it is the official answer. Anything that isn't a number is just wrong
     decimal   genuinely non-integer decimals: |got - answer| <= spec.tol
     formula   a formula in the variables of spec.points, equal at every point ({ n: ["0","1","7"] })
     bigo      an asymptotic class: "n log n", "O(n^2)", "2^n" (exact class; unsimplified answers get a nudge)
     int       a whole number (exit statuses, line numbers); no arithmetic, no tolerance
     output    exact program output (case and spacing matter); "nothing" means no output
     text      a word or phrase, case-folded; answer may list alternatives "a|b"
     yesno     yes / no (true / false)
     stream    stdout / stderr
     strength  stronger / weaker / incomparable / same
     letters   a set of letters ("AC", "none"), spec.allowed limits them
     set       a set drawn from spec.tokens ("S1, S3", "none")
     choice    an option id (multiple choice, dropdowns, the sorter)
     witness   a counterexample call, graded by running the lecture's code (needs self.SpecSim)
   Two multi-part graders work across the parts of one problem: checkBound (c and n0 pairs) and checkJavaParts.
   Misconception feedback names the likely wrong idea and never gives the answer. */
/* ------------------------------------------------------------ the answer model */
// "mc" marks a multiple-choice quick check, graded by its options in core/app.ts rather than by grade().
const ANSWER_TYPES = [
  "exact", "range", "decimal", "formula", "bigo", "int", "output", "text", "yesno", "stream", "strength",
  "letters", "set", "choice", "witness", "java", "bound", "self", "mc",
] as const;
export type AnswerType = (typeof ANSWER_TYPES)[number];
const isAnswerType = (t: string | undefined): t is AnswerType => ANSWER_TYPES.some((x) => x === t);
export type Misconception = { when: string; kind: string; message: string };
/** Misconception keys by answer value (for exact and bigo, matched by value or growth class) -> tag. */
export type MisconTable = Record<string, string>;
/** A "find c and n0" part: polynomials f and g, lowest degree first, and whether c·g bounds f from above or below. */
export type BoundSpec = { f: (string | number)[]; g: (string | number)[]; rel: "O" | "Omega" };
/** Which counterexample a witness answer is: an int x for sign, an array and x for count, a whole call for indexOf. */
export type WitnessKind = "sign" | "count" | "indexOf";
/* An answer key. A week's keys (keys.ts or WEEK.keys) give some fields and the markup's data- attributes the rest
   (core/app.ts specFor), so every field is optional here; each type reads the ones it needs. */
export interface AnswerSpec {
  type?: AnswerType;
  answer?: string;
  miscon?: MisconTable;
  misconceptions?: Misconception[];
  messages?: Record<string, string>;
  wrongMessage?: string;
  points?: Record<string, (string | number)[]>;
  tol?: string | number;
  integer?: boolean;
  allowed?: string;
  choices?: string[];
  tokens?: string[];
  aliases?: Record<string, string>;
  witness?: WitnessKind;
  spec?: string;
  impl?: number;
  accept?: string[];
  bound?: BoundSpec;
}
export type GradeStatus = "correct" | "incorrect" | "unreadable";
export type GradeResult = { status: GradeStatus; normalized: string | null; feedbackKind: string; message: string };
/** A checker's verdict. ok null means the answer couldn't be read; tag names a misconception, never the answer. */
export type CheckResult = { ok: boolean | null; normalized: string | null; tag?: string | null; note?: string };

/* ------------------------------------------------------------ exact rationals */
/** An exact rational in lowest terms, denominator positive. */
export type Q = { readonly n: bigint; readonly d: bigint };
type Vars = Record<string, Q>;
type Evaluated = { ok: true; value: Q } | { ok: false; error: string };
const errorText = (e: unknown) => (e instanceof Error ? e.message : String(e));
const babs = (a: bigint) => (a < 0n ? -a : a);
function gcd(a: bigint, b: bigint) { a = babs(a); b = babs(b); while (b) [a, b] = [b, a % b]; return a; }
function Q(nIn: bigint | number | string, dIn: bigint | number | string = 1n): Q {
  let n = BigInt(nIn), d = BigInt(dIn);
  if (d === 0n) throw new Error("division by zero");
  if (d < 0n) { n = -n; d = -d; }
  const g = gcd(n, d) || 1n;
  return { n: n / g, d: d / g };
}
const add = (a: Q, b: Q) => Q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Q, b: Q) => Q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Q, b: Q) => Q(a.n * b.n, a.d * b.d);
const div = (a: Q, b: Q) => Q(a.n * b.d, a.d * b.n);
const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
const cmp = (a: Q, b: Q) => { const x = a.n * b.d - b.n * a.d; return x < 0n ? -1 : x > 0n ? 1 : 0; };
function pow(a: Q, e: Q) {
  if (e.d !== 1n || e.n < 0n || e.n > 4096n) throw new Error("exponent must be a whole number from 0 to 4096");
  let r = Q(1n);
  for (let i = 0n; i < e.n; i++) r = mul(r, a);
  return r;
}
function qToString(q: Q) {
  if (q.d === 1n) return q.n.toLocaleString("en-US");
  return `${q.n}/${q.d}`;
}
function qToNumber(q: Q) { return Number(q.n) / Number(q.d); }
// machine-readable form stored as "normalized": plain digits, no separators ("1000000", "25/3")
function qToPlain(q: Q) { return q.d === 1n ? q.n.toString() : `${q.n}/${q.d}`; }
// misconception keys are compared by exact value, so "2000000", "2,000,000" and "2*10^6" all match
function misconByValue(value: Q, miscon: MisconTable | undefined) {
  for (const [k, tag] of Object.entries(miscon || {})) {
    const m = tryEval(k, {});
    if (m.ok && eq(m.value, value)) return tag;
  }
  return null;
}

/* Parse one literal: 1,234 · 12_000 · 8.33 · -4 · 25/3 is handled by the expression parser. */
function decimalToQ(s: string) {
  const m = /^(\d*)(?:\.(\d*))?$/.exec(s);
  if (!m || (m[1] === "" && (m[2] === undefined || m[2] === ""))) return null;
  const whole = m[1] || "0", frac = m[2] || "";
  return Q(BigInt(whole + frac), 10n ** BigInt(frac.length));
}

/* ------------------------------------------------------------ expression parser (exact) */
// Grammar: expr = term (('+'|'-') term)* ; term = unary (('*'|'/'|implicit) unary)* ;
// unary = '-' unary | power ; power = atom ('^' unary)? ; atom = number | var | '(' expr ')'
function normalizeExpr(raw: unknown) {
  return String(raw)
    .trim()
    .replace(/(\d),(?=\d{3}\b)/g, "$1")      // thousands separators: 1,234,567
    .replace(/_/g, "")
    .replace(/[×·⋅∙]/g, "*")
    .replace(/[−–—]/g, "-")
    .replace(/÷/g, "/")
    .replace(/²/g, "^2").replace(/³/g, "^3")
    .replace(/\*\*/g, "^")
    .replace(/\s+/g, " ");
}

// vars: names known as variables. A multi-letter id that isn't itself a known name but whose letters all are
// ("nm", "cn") is split into single-letter ids here, so term() treats it as an implicit product and "^" binds
// to the last letter only: nm^2 = n*m^2, like "n m^2" or "n*m^2".
type Op = "+" | "-" | "*" | "/" | "^" | "(" | ")";
const isOpChar = (c: string): c is Op => "+-*/^()".includes(c);
type Token = { t: "num"; v: Q } | { t: "id"; v: string } | { t: Op };
function tokenize(s: string, vars: Vars = {}) {
  const has = (k: string) => Object.prototype.hasOwnProperty.call(vars, k);
  const out: Token[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === " ") { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const q = decimalToQ(s.slice(i, j));
      if (!q) throw new Error(`bad number "${s.slice(i, j)}"`);
      out.push({ t: "num", v: q }); i = j; continue;
    }
    if (/[a-zA-Z]/.test(c)) {
      let j = i; while (j < s.length && /[a-zA-Z0-9]/.test(s[j])) j++;
      const word = s.slice(i, j);
      if (word.length > 1 && !has(word) && [...word].every(has)) for (const ch of word) out.push({ t: "id", v: ch });
      else out.push({ t: "id", v: word });
      i = j; continue;
    }
    if (isOpChar(c)) { out.push({ t: c }); i++; continue; }
    throw new Error(`unexpected "${c}"`);
  }
  return out;
}

function evalExact(raw: unknown, vars: Vars = {}): Q {
  const toks = tokenize(normalizeExpr(raw), vars);
  if (!toks.length) throw new Error("empty");
  let p = 0;
  const peek = () => toks[p];
  const take = (t: Op) => { if (!toks[p] || toks[p].t !== t) throw new Error(`expected ${t}`); return toks[p++]; };
  function expr(): Q {
    let v = term();
    while (peek() && (peek().t === "+" || peek().t === "-")) {
      const op = toks[p++].t; const r = term();
      v = op === "+" ? add(v, r) : sub(v, r);
    }
    return v;
  }
  function startsAtom(t: Token) { return t && (t.t === "num" || t.t === "id" || t.t === "("); }
  function term(): Q {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t && (t.t === "*" || t.t === "/")) { p++; const r = unary(); v = t.t === "*" ? mul(v, r) : div(v, r); }
      else if (startsAtom(t)) { v = mul(v, power()); }   // implicit: 4n, n(n+1), 2(3)
      else break;
    }
    return v;
  }
  function unary(): Q {
    if (peek() && peek().t === "-") { p++; return mul(Q(-1n), unary()); }
    if (peek() && peek().t === "+") { p++; return unary(); }
    return power();
  }
  function power(): Q {
    const base = atom();
    if (peek() && peek().t === "^") { p++; return pow(base, unary()); }
    return base;
  }
  function atom(): Q {
    const t = peek();
    if (!t) throw new Error("unexpected end");
    if (t.t === "num") { p++; return t.v; }
    if (t.t === "(") { p++; const v = expr(); take(")"); return v; }
    if (t.t === "id") {
      p++;
      if (Object.prototype.hasOwnProperty.call(vars, t.v)) return vars[t.v];
      throw new Error(`unknown name "${t.v}"`);
    }
    throw new Error(`unexpected "${t.t}"`);
  }
  const v = expr();
  if (p !== toks.length) throw new Error("trailing input");
  return v;
}

function tryEval(raw: unknown, vars?: Vars): Evaluated {
  try { return { ok: true, value: evalExact(raw, vars) }; } catch (e) { return { ok: false, error: errorText(e) }; }
}

/* ------------------------------------------------------------ answer checkers
   Every checker returns { ok: true|false|null, normalized, tag?, note? }.
   ok === null means "couldn't read it" (not graded). tag names a misconception, never the answer. */

// Exact integer / rational. Accepts arithmetic (e.g. "4*7+4"), commas, and huge values.
function checkExact(raw: string, want: unknown, miscon: MisconTable = {}): CheckResult {
  const got = tryEval(raw, {});
  if (!got.ok) return { ok: null, normalized: null };
  const w = evalExact(want, {});
  const normalized = qToPlain(got.value);
  if (eq(got.value, w)) return { ok: true, normalized };
  return { ok: false, normalized, tag: misconByValue(got.value, miscon) };
}

// A number meeting any condition in want ("1|<1"); text like "N/A" is graded wrong, not unreadable.
function checkRange(raw: string, want: unknown, integer: boolean | undefined, miscon: MisconTable = {}): CheckResult {
  const got = tryEval(raw, {});
  if (!got.ok) return { ok: false, normalized: String(raw).trim() };
  const v = got.value, normalized = qToPlain(v);
  const meets = (cond: string) => {
    const [, op = "=", rhs] = /^\s*(<=|>=|<|>)?\s*(.+)$/.exec(cond)!;
    const c = cmp(v, evalExact(rhs, {}));
    const holds: Record<string, boolean> = { "=": c === 0, "<": c < 0, "<=": c <= 0, ">": c > 0, ">=": c >= 0 };
    return holds[op];
  };
  if ((!integer || v.d === 1n) && String(want).split("|").some(meets)) return { ok: true, normalized };
  return { ok: false, normalized, tag: misconByValue(v, miscon) };
}

// Genuinely non-integer decimals only (e.g. $8.33/day). |got - want| <= tol, compared exactly.
function checkDecimal(raw: string, want: unknown, tol: unknown, miscon: MisconTable = {}): CheckResult {
  const got = tryEval(raw, {});
  if (!got.ok) return { ok: null, normalized: null };
  const w = evalExact(want, {});
  const t = evalExact(String(tol), {});
  const diff = sub(got.value, w);
  const normalized = qToPlain(got.value);
  const ok = cmp(diff.n < 0n ? Q(-diff.n, diff.d) : diff, t) <= 0;
  return ok ? { ok: true, normalized } : { ok: false, normalized, tag: misconByValue(got.value, miscon) };
}

// Formula: equal as functions if equal (exactly) at every listed point.
// points: { n: ["0","1","2","7","10"] , c: [...] } -> cartesian product.
type Points = Record<string, (string | number)[]>;
function combos(points: Points): Vars[] {
  return Object.entries(points).reduce<Vars[]>(
    (acc, [k, vals]) => acc.flatMap((c) => vals.map((v) => ({ ...c, [k]: evalExact(String(v)) }))),
    [{}],
  );
}
function checkFormula(raw: string, want: unknown, points: Points, miscon: MisconTable = {}): CheckResult {
  const names = Object.keys(points);
  const zero = Object.fromEntries(names.map((k) => [k, Q(3n)]));
  if (!tryEval(raw, zero).ok) return { ok: null, normalized: null };
  const normalized = normalizeExpr(raw).replace(/\s+/g, "");
  for (const pt of combos(points)) {
    const w = evalExact(want, pt);
    const g = tryEval(raw, pt);
    if (!g.ok || !eq(g.value, w)) {
      // misconception keys are formulas too: match them by value at the same points
      for (const [key, tagName] of Object.entries(miscon)) {
        if (combos(points).every((q) => { const m = tryEval(key, q); const h = tryEval(raw, q); return m.ok && h.ok && eq(m.value, h.value); })) {
          return { ok: false, normalized, tag: tagName };
        }
      }
      const at = Object.entries(pt).map(([k, v]) => `${k} = ${qToString(v)}`).join(", ");
      return { ok: false, normalized, tag: null, note: `Doesn't match at ${at}: yours gives ${g.ok ? qToString(g.value) : "no value"}.` };
    }
  }
  return { ok: true, normalized };
}

/* ------------------------------------------------------------ asymptotic classes (exact)
   Every function the lecture writes is, for large n, a positive constant times
       b^n · n^d · (log n)^l · (log log n)^m          (b, d, l, m rational)
   so its Θ-class is the tuple [b, d, l, m], and f ∈ O(g) ⟺ class(f) ≤ class(g) lexicographically
   (exponential base first, then polynomial degree, then log power, then log-log power).
   parseAsym() builds that tuple from an expression, exactly, with BigInt rationals. It refuses (returns null)
   anything it can't classify for sure: cancellation (n^2 - n^2), negative leading terms, log of a decaying
   function, irrational exponential bases like 2^(n/2), factorials. */
/** A growth class b^n · n^d · (log n)^l · (log log n)^m. */
export type AsymClass = { b: Q; d: Q; l: Q; m: Q };
const ONE = Q(1n), ZERO = Q(0n);
const CONST_CLS = (): AsymClass => ({ b: ONE, d: ZERO, l: ZERO, m: ZERO });
function clsCmp(a: AsymClass, b: AsymClass) {
  for (const k of ["b", "d", "l", "m"] as const) { const c = cmp(a[k], b[k]); if (c) return c; }
  return 0;
}
const isConstCls = (c: AsymClass) => clsCmp(c, CONST_CLS()) === 0;
type AsymToken = { t: "num"; v: Q } | { t: "fn"; v: "log"; base: string | null } | { t: "fn"; v: "sqrt" } | { t: "n" } | { t: Op };
function asymTokens(s: string) {
  const out: AsymToken[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i], rest = s.slice(i);
    if (c === " ") { i++; continue; }
    if (/[0-9.]/.test(c)) {
      let j = i; while (j < s.length && /[0-9.]/.test(s[j])) j++;
      const q = decimalToQ(s.slice(i, j));
      if (!q) throw new Error("bad number");
      out.push({ t: "num", v: q }); i = j; continue;
    }
    let m;
    if ((m = /^log_?\{?(\d+(?:\.\d+)?)\}?/.exec(rest))) { out.push({ t: "fn", v: "log", base: m[1] }); i += m[0].length; continue; }
    if ((m = /^(log|lg|ln)/.exec(rest))) { out.push({ t: "fn", v: "log", base: m[1] === "ln" ? "e" : null }); i += m[0].length; continue; }
    if ((m = /^(sqrt|√)/.exec(rest))) { out.push({ t: "fn", v: "sqrt" }); i += m[0].length; continue; }
    if (c === "n") { out.push({ t: "n" }); i++; continue; }
    if (isOpChar(c)) { out.push({ t: c }); i++; continue; }
    throw new Error(`can't read "${c}"`);
  }
  return out;
}
/* An expression's growth: its class, its eventual sign, its exact value when constant, {k, m} when exactly k·n + m,
   the leading coefficient when known, how many terms it has (1, or 2 for "more than one"), and whether a log base
   other than 2 appears. */
export type AsymNode = { cls: AsymClass; sign: number; val: Q | null; lin: { k: Q; m: Q } | null; lead: Q | null; terms: number; base: boolean };
const mkConst = (v: Q): AsymNode => ({ cls: CONST_CLS(), sign: v.n > 0n ? 1 : v.n < 0n ? -1 : 0, val: v, lin: { k: ZERO, m: v }, lead: v, terms: 1, base: false });
function negNode(a: AsymNode): AsymNode {
  return { ...a, sign: -a.sign, val: a.val ? mul(Q(-1n), a.val) : null, lin: a.lin ? { k: mul(Q(-1n), a.lin.k), m: mul(Q(-1n), a.lin.m) } : null, lead: a.lead ? mul(Q(-1n), a.lead) : null };
}
function sumNode(a: AsymNode, b: AsymNode): AsymNode {
  const lin = a.lin && b.lin ? { k: add(a.lin.k, b.lin.k), m: add(a.lin.m, b.lin.m) } : null;
  if (a.val && b.val) { const v = add(a.val, b.val); return { ...mkConst(v), terms: a.terms + b.terms }; }
  const c = clsCmp(a.cls, b.cls);
  const terms = a.terms + b.terms, base = a.base || b.base;
  if (c > 0) return { ...a, lin, terms, base };
  if (c < 0) return { ...b, lin, terms, base };
  if (a.lead && b.lead) {
    const lead = add(a.lead, b.lead);
    if (lead.n === 0n) throw new Error("the leading terms cancel; simplify first");
    return { cls: a.cls, sign: lead.n > 0n ? 1 : -1, val: null, lin, lead, terms, base };
  }
  if (a.sign === b.sign) return { cls: a.cls, sign: a.sign, val: null, lin, lead: null, terms, base };
  throw new Error("can't tell whether the leading terms cancel");
}
function mulNode(a: AsymNode, b: AsymNode, divide = false): AsymNode {
  const op = divide ? div : mul;
  if (divide && b.val && b.val.n === 0n) throw new Error("division by zero");
  const cls = divide
    ? { b: div(a.cls.b, b.cls.b), d: sub(a.cls.d, b.cls.d), l: sub(a.cls.l, b.cls.l), m: sub(a.cls.m, b.cls.m) }
    : { b: mul(a.cls.b, b.cls.b), d: add(a.cls.d, b.cls.d), l: add(a.cls.l, b.cls.l), m: add(a.cls.m, b.cls.m) };
  let lin = null;
  if (a.lin && b.val) lin = { k: op(a.lin.k, b.val), m: op(a.lin.m, b.val) };
  else if (!divide && b.lin && a.val) lin = { k: mul(b.lin.k, a.val), m: mul(b.lin.m, a.val) };
  return {
    cls, sign: a.sign * b.sign, val: a.val && b.val ? op(a.val, b.val) : null, lin,
    lead: a.lead && b.lead ? op(a.lead, b.lead) : null, terms: Math.max(a.terms, b.terms) > 1 ? 2 : 1, base: a.base || b.base,
  };
}
function powNode(a: AsymNode, e: AsymNode): AsymNode {
  if (e.val) { // constant exponent
    const ev = e.val;
    if (a.val) {
      if (ev.d === 1n && ev.n >= 0n && ev.n <= 4096n) return mkConst(pow(a.val, ev));
      if (a.sign <= 0) throw new Error("negative base");
      return { ...mkConst(ONE), val: null, lin: null, lead: null };
    }
    if (a.sign <= 0) throw new Error("negative base");
    const intE = ev.d === 1n;
    if (!intE && cmp(a.cls.b, ONE) !== 0) throw new Error("irrational exponential base");
    const bPow = intE ? (ev.n >= 0n ? pow(a.cls.b, ev) : div(ONE, pow(a.cls.b, Q(-ev.n)))) : ONE;
    return {
      cls: { b: bPow, d: mul(a.cls.d, ev), l: mul(a.cls.l, ev), m: mul(a.cls.m, ev) }, sign: 1, val: null, lin: null,
      lead: a.lead && intE && ev.n >= 0n ? pow(a.lead, ev) : null, terms: 1, base: a.base,
    };
  }
  // exponent grows: base must be a positive constant and the exponent exactly k·n + m
  if (!a.val || a.sign <= 0) throw new Error("only constant^n exponentials are supported");
  if (!e.lin) throw new Error("exponent must be linear in n");
  const k = e.lin.k;
  if (k.d !== 1n || k.n < 0n || k.n > 64n) throw new Error("exponent must be a whole multiple of n");
  return { cls: { b: pow(a.val, k), d: ZERO, l: ZERO, m: ZERO }, sign: 1, val: null, lin: null, lead: null, terms: 1, base: false };
}
function logNode(x: AsymNode, base: string | null): AsymNode {
  if (x.sign <= 0) throw new Error("log of a non-positive function");
  const flagged = base !== null && base !== "2";
  if (x.val) {
    if (cmp(x.val, ONE) <= 0) throw new Error("log of a constant ≤ 1");
    return { ...mkConst(ONE), val: null, lin: null, lead: null, base: flagged };
  }
  const c = x.cls;
  const out = (cls: AsymClass, lead: Q | null): AsymNode => ({ cls, sign: 1, val: null, lin: null, lead, terms: 1, base: flagged || x.base });
  if (cmp(c.b, ONE) > 0) return out({ b: ONE, d: ONE, l: ZERO, m: ZERO }, null);
  if (cmp(c.b, ONE) < 0) throw new Error("log of a decaying function");
  if (cmp(c.d, ZERO) > 0) return out({ b: ONE, d: ZERO, l: ONE, m: ZERO }, base === null || base === "2" ? c.d : null);
  if (cmp(c.d, ZERO) < 0) throw new Error("log of a decaying function");
  if (cmp(c.l, ZERO) > 0) return out({ b: ONE, d: ZERO, l: ZERO, m: ONE }, null);
  throw new Error("too many nested logs");
}
function parseAsymExpr(raw: unknown): AsymNode {
  const toks = asymTokens(normalizeExpr(raw).replace(/π/g, ""));
  if (!toks.length) throw new Error("empty");
  let p = 0;
  const peek = () => toks[p];
  function expr(): AsymNode {
    let v = term();
    while (peek() && (peek().t === "+" || peek().t === "-")) {
      const op = toks[p++].t; const r = term();
      v = sumNode(v, op === "-" ? negNode(r) : r);
    }
    return v;
  }
  const startsAtom = (t: AsymToken) => t && (t.t === "num" || t.t === "n" || t.t === "(" || t.t === "fn");
  function term(): AsymNode {
    let v = unary();
    for (;;) {
      const t = peek();
      if (t && (t.t === "*" || t.t === "/")) { p++; v = mulNode(v, unary(), t.t === "/"); }
      else if (startsAtom(t)) v = mulNode(v, power());
      else break;
    }
    return v;
  }
  function unary(): AsymNode {
    if (peek() && peek().t === "-") { p++; return negNode(unary()); }
    if (peek() && peek().t === "+") { p++; return unary(); }
    return power();
  }
  function power(): AsymNode {
    const b = atom();
    if (peek() && peek().t === "^") { p++; return powNode(b, unary()); }
    return b;
  }
  function atom(): AsymNode {
    const t = peek();
    if (!t) throw new Error("unexpected end");
    if (t.t === "num") { p++; return mkConst(t.v); }
    if (t.t === "n") { p++; return { cls: { b: ONE, d: ONE, l: ZERO, m: ZERO }, sign: 1, val: null, lin: { k: ONE, m: ZERO }, lead: ONE, terms: 1, base: false }; }
    if (t.t === "(") { p++; const v = expr(); if (!peek() || peek().t !== ")") throw new Error("missing )"); p++; return { ...v, terms: 1 }; }
    if (t.t === "fn") {
      p++;
      // log^2 n = (log n)^2
      let outer: Q | null = null;
      const after = toks[p + 1];
      if (peek() && peek().t === "^" && after && after.t === "num") { outer = after.v; p += 2; }
      const arg = peek() && peek().t === "(" ? atom() : power();
      let v = t.v === "sqrt" ? powNode(arg, mkConst(Q(1n, 2n))) : logNode(arg, t.base);
      if (outer) v = powNode(v, mkConst(outer));
      return v;
    }
    throw new Error(`unexpected "${t.t}"`);
  }
  const v = expr();
  if (p !== toks.length) throw new Error("trailing input");
  if (v.sign <= 0) throw new Error("not eventually positive");
  return v;
}
export type AsymParse = { ok: true; cls: AsymClass; terms: number; lead: Q | null; base: boolean; node: AsymNode } | { ok: false; error: string; cls?: undefined };
function parseAsym(raw: unknown): AsymParse {
  try { const v = parseAsymExpr(raw); return { ok: true, cls: v.cls, terms: v.terms, lead: v.lead, base: v.base, node: v }; }
  catch (e) { return { ok: false, error: errorText(e) }; }
}
function qTex(q: Q) { return q.d === 1n ? q.n.toString() : `${q.n}/${q.d}`; }
function qDec(q: Q) { // 11/10 -> "1.1" when it terminates
  if (q.d === 1n) return q.n.toString();
  let d = q.d, twos = 0, fives = 0;
  while (d % 2n === 0n) { d /= 2n; twos++; }
  while (d % 5n === 0n) { d /= 5n; fives++; }
  if (d !== 1n) return `(${q.n}/${q.d})`;
  const k = Math.max(twos, fives), scaled = (q.n * 10n ** BigInt(k)) / q.d;
  const s = scaled.toString().padStart(k + 1, "0");
  return `${s.slice(0, -k)}.${s.slice(-k)}`;
}
function asymName(c: AsymClass) {
  const parts = [];
  if (cmp(c.b, ONE) !== 0) parts.push(`${qDec(c.b)}^n`);
  if (c.d.n !== 0n) parts.push(eq(c.d, ONE) ? "n" : c.d.d === 1n ? `n^${c.d.n}` : `n^(${qTex(c.d)})`);
  if (c.l.n !== 0n) parts.push(eq(c.l, ONE) ? "log n" : c.l.d === 1n ? `log^${c.l.n} n` : `(log n)^(${qTex(c.l)})`);
  if (c.m.n !== 0n) parts.push(eq(c.m, ONE) ? "log log n" : `(log log n)^${qTex(c.m)}`);
  return parts.join(" ") || "1";
}
// relation between two expressions: { o, omega, theta, cmp } or { error }
function relate(fRaw: string, gRaw: string) {
  const f = parseAsym(fRaw), g = parseAsym(gRaw);
  if (!f.ok) return { error: `f: ${f.error}` };
  if (!g.ok) return { error: `g: ${g.error}` };
  const c = clsCmp(f.cls, g.cls);
  return { cmp: c, o: c <= 0, omega: c >= 0, theta: c === 0, f: asymName(f.cls), g: asymName(g.cls), fCls: f.cls, gCls: g.cls };
}

function stripWrapper(s: string) {
  let t = s.trim().toLowerCase().replace(/\s+/g, "");
  t = t.replace(/^(big-?o|bigoh|big-?theta|theta|big-?omega|omega)/, (m) => (m.includes("o") && !m.includes("omega") && !m.includes("theta") ? "o" : m.includes("theta") ? "θ" : "ω"));
  const m = /^([oθωΘΩ]|theta|omega)\((.*)\)$/i.exec(t);
  return m ? m[2] : t;
}
// Big-O bucket answers. want is any expression ("n^2", "n log n", "2^n", "log n"). Exact class match;
// a correct but unsimplified bucket is accepted with a nudge (extra terms, a constant factor, a log base).
// miscon keys are Big-O answers too, matched by growth class: { "n": "log-power" } also catches "2n" and "O(n)".
function checkBigO(raw: string, want: unknown, miscon: MisconTable = {}): CheckResult {
  const s = stripWrapper(normalizeExpr(raw));
  if (!s) return { ok: null, normalized: null };
  const got = parseAsym(s);
  if (!got.ok) return { ok: null, normalized: null, note: got.error };
  const w = parseAsym(want);
  if (!w.ok) throw new Error(`the key's answer isn't a growth class: ${w.error}`);
  const normalized = `O(${asymName(got.cls)})`;
  const c = clsCmp(got.cls, w.cls);
  if (c === 0) {
    if (got.terms > 1) return { ok: true, normalized, tag: "simplify-terms" };
    if (got.lead && !eq(got.lead, ONE)) return { ok: true, normalized, tag: "simplify-constant" };
    if (got.base) return { ok: true, normalized, tag: "simplify-base" };
    return { ok: true, normalized };
  }
  for (const [key, tag] of Object.entries(miscon)) {
    const m = parseAsym(stripWrapper(normalizeExpr(key)));
    if (m.ok && clsCmp(m.cls, got.cls) === 0) return { ok: false, normalized, tag };
  }
  return { ok: false, normalized, tag: c > 0 ? "not-tight" : "too-small" };
}
function parseBigO(raw: string) { const g = parseAsym(stripWrapper(normalizeExpr(raw))); return g.ok ? { cls: g.cls } : null; }
const className = asymName;

/* ------------------------------------------------------------ yes/no and letter choices */
function checkYesNo(raw: string, want: string): CheckResult {
  const w = String(raw).trim().toLowerCase();
  if (!/^(y|yes|n|no|true|false)$/.test(w)) return { ok: null, normalized: null };
  const v = /^(y|true)/.test(w) ? "yes" : "no";
  return { ok: v === want, normalized: v };
}
function checkChoice(raw: string, want: string, allowed: string[], miscon: MisconTable = {}): CheckResult {
  const v = String(raw).trim().toLowerCase().replace(/^(algorithm|alg\.?)\s*/, "");
  if (!allowed.includes(v)) return { ok: null, normalized: null };
  return { ok: v === want, normalized: v, tag: v === want ? null : miscon[v] || null };
}

/* ------------------------------------------------------------ Java type answers */
function javaTokens(s: string) {
  return String(s).replace(/\s+/g, " ").trim().match(/[A-Za-z_$][\w$]*|\[\]|\?|[<>,&]|\S/g) || [];
}
// Names declared in a type-parameter list, in order: "A, B extends A" -> ["A","B"].
function declaredParams(header: string) {
  let t = String(header).trim();
  if (t.startsWith("<") && t.endsWith(">")) t = t.slice(1, -1);
  const toks = javaTokens(t);
  const names: string[] = [];
  let depth = 0, expectName = true;
  for (const tok of toks) {
    if (tok === "<") depth++;
    else if (tok === ">") depth--;
    else if (tok === "," && depth === 0) expectName = true;
    else if (expectName && /^[A-Za-z_$]/.test(tok)) { names.push(tok); expectName = false; }
  }
  return names;
}
function stripAngles(s: string) {
  const t = String(s).trim();
  return t.startsWith("<") && t.endsWith(">") ? t.slice(1, -1) : t;
}
// rename: student's type-parameter names -> canonical names, by position.
function canonJava(s: string, rename: Record<string, string> | null) {
  return javaTokens(s).map((tok) => (rename && rename[tok]) || tok).join(" ")
    .replace(/ \[\]/g, "[]").replace(/Integer\b/g, "Integer");
}
/* parts: [{ id, raw, accept: [canonical strings], header: bool, miscon: {canonical: tag} }]
   canonicalParams: names used in the accepted answers (e.g. ["A","B"]). */
export type JavaPart = { id: string; raw: string; accept: string[]; header?: boolean; miscon?: MisconTable; notes?: MisconTable };
export type JavaPartResult = { id: string; ok: boolean | null; normalized: string | null; tag?: string | null };
function checkJavaParts(parts: JavaPart[], canonicalParams: string[]): JavaPartResult[] {
  const headerPart = parts.find((p) => p.header);
  let rename: Record<string, string> | null = null;
  if (headerPart && headerPart.raw.trim()) {
    const names = declaredParams(headerPart.raw);
    if (names.length === canonicalParams.length && new Set(names).size === names.length) {
      rename = Object.fromEntries(names.map((n, i) => [n, canonicalParams[i]]));
    }
  }
  const canonKeys = (m: MisconTable | undefined): MisconTable => Object.fromEntries(Object.entries(m || {}).map(([k, v]) => [canonJava(k, null), v]));
  return parts.map((p) => {
    const raw = p.header ? stripAngles(p.raw) : p.raw;
    if (!raw.trim()) return { id: p.id, ok: null, normalized: null };
    const norm = canonJava(raw, rename);
    const accepted = p.accept.map((a) => canonJava(a, null));
    if (accepted.includes(norm)) return { id: p.id, ok: true, normalized: norm, tag: canonKeys(p.notes)[norm] || null };
    return { id: p.id, ok: false, normalized: norm, tag: canonKeys(p.miscon)[norm] || null };
  });
}

/* ------------------------------------------------------------ "find c and n0" checker
   Decides EXACTLY whether f(n) <= c*g(n) (rel "O") or f(n) >= c*g(n) (rel "Omega") holds for EVERY integer n >= n0,
   for polynomials f, g of degree <= 3 with rational coefficients (lowest degree first, as strings like "1/100").
   Let p(n) = c*g(n) - f(n) (or f - c*g); we need p(n) >= 0 for all integers n >= n0.
   1. Every real root of p has |x| < R = 1 + max|a_i/a_d| (Cauchy's bound), so for n >= R, sign p(n) = sign of the
      leading coefficient. If that is negative, p(max(n0, ceil R)) < 0 is a counterexample and no n0 can work with this c.
   2. Otherwise only integers in [n0, E], E = max(n0, ceil R), matter. p is monotonic between its critical points, so
      its minimum over those integers is at n0, at E, or at an integer next to a critical point (a root of p'). Those
      few candidates are evaluated exactly. No sampling, no scan limit. */
function polyEval(coeffs: Q[], n: bigint) {
  let r = Q(0n), x = Q(1n);
  for (const a of coeffs) { r = add(r, mul(a, x)); x = mul(x, Q(n)); }
  return r;
}
function parsePoly(arr: (string | number)[]) { return arr.map((s) => evalExact(String(s))); }
function ceilQ(q: Q) { return q.n >= 0n ? (q.n + q.d - 1n) / q.d : -((-q.n) / q.d); }
function criticalPoints(p: Q[]): number[] { // real roots of p' (numeric; only used to choose integer candidates)
  const d = p.slice(1).map((a, i) => qToNumber(a) * (i + 1));
  while (d.length && d[d.length - 1] === 0) d.pop();
  if (d.length <= 1) return [];
  if (d.length === 2) return [-d[0] / d[1]];
  if (d.length === 3) {
    const [c0, b, a] = d, disc = b * b - 4 * a * c0;
    if (disc < 0) return [];
    const s = Math.sqrt(disc);
    return [(-b - s) / (2 * a), (-b + s) / (2 * a)];
  }
  throw new Error("degree > 3 not supported");
}

export type BoundTag = "c-not-positive" | "n0-not-positive" | "c-too-small-forever" | "c-too-big-forever" | "n0-too-small";
export type BoundCounterexample = { n: string; f: string; cg: string };
export type BoundResult = {
  holds: boolean; unreadable?: boolean; tag?: BoundTag; counterexample?: BoundCounterexample;
  parts: { c: boolean | null; n0: boolean | null }; normalized: { c: string | null; n0: string | null };
};
function checkBound(spec: BoundSpec, cRaw: string, n0Raw: string): BoundResult {
  const f = parsePoly(spec.f), g = parsePoly(spec.g);
  const cE = tryEval(cRaw, {}), nE = tryEval(n0Raw, {});
  const res: BoundResult = { holds: false, parts: { c: null, n0: null }, normalized: { c: null, n0: null } };
  if (!cE.ok || !nE.ok) { res.unreadable = true; return res; }
  const c = cE.value, n0q = nE.value;
  res.normalized = { c: qToPlain(c), n0: qToPlain(n0q) };
  if (cmp(c, Q(0n)) <= 0) { res.parts.c = false; res.tag = "c-not-positive"; return res; }
  if (cmp(n0q, Q(0n)) <= 0) { res.parts.n0 = false; res.parts.c = null; res.tag = "n0-not-positive"; return res; }
  const n0 = ceilQ(n0q);
  const len = Math.max(f.length, g.length);
  const p = [];
  for (let i = 0; i < len; i++) {
    const fi = f[i] || Q(0n), gi = mul(c, g[i] || Q(0n));
    p.push(spec.rel === "O" ? sub(gi, fi) : sub(fi, gi));
  }
  while (p.length && p[p.length - 1].n === 0n) p.pop();
  const fAt = (n: bigint) => polyEval(f, n), cgAt = (n: bigint) => mul(c, polyEval(g, n));
  if (!p.length) { res.holds = true; res.parts = { c: true, n0: true }; return res; }
  const lead = p[p.length - 1];
  let R = Q(1n);
  for (let i = 0; i < p.length - 1; i++) {
    const r = add(Q(1n), div(Q(babs(p[i].n), p[i].d), Q(babs(lead.n), lead.d)));
    if (cmp(r, R) > 0) R = r;
  }
  const Rb = ceilQ(R);
  const end = Rb > n0 ? Rb : n0;
  const fail = (n: bigint) => { res.counterexample = { n: n.toString(), f: qToString(fAt(n)), cg: qToString(cgAt(n)) }; };
  if (lead.n < 0n) {
    fail(end);
    res.parts.c = false;
    res.tag = spec.rel === "O" ? "c-too-small-forever" : "c-too-big-forever";
    return res;
  }
  const cands = new Set([n0, end]);
  for (const x of criticalPoints(p)) {
    if (!Number.isFinite(x)) continue;
    const k = BigInt(Math.floor(x));
    for (let j = k - 2n; j <= k + 3n; j++) if (j >= n0 && j <= end) cands.add(j);
  }
  let worst = n0, worstVal: Q | null = null;
  for (const n of [...cands].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))) {
    const v = polyEval(p, n);
    if (worstVal === null || cmp(v, worstVal) < 0) { worst = n; worstVal = v; }
  }
  if (worstVal && cmp(worstVal, Q(0n)) < 0) {
    fail(worst);
    res.parts.c = true; res.parts.n0 = false; res.tag = "n0-too-small";
    return res;
  }
  res.holds = true; res.parts = { c: true, n0: true };
  return res;
}

/* smallest integer n0 >= 1 for which checkBound holds with this c, or null if no n0 works.
   "holds" is monotone in n0 (holding for all n >= n0 implies holding for all n >= n0+1), so binary search is exact. */
export type SmallestN0 =
  | { unreadable: true; n0?: undefined } | { n0: bigint; lastFail?: bigint }
  | { n0: null; tag: BoundTag | "too-far"; counterexample?: BoundCounterexample };
function smallestN0(spec: BoundSpec, cRaw: string): SmallestN0 {
  const first = checkBound(spec, cRaw, "1");
  if (first.unreadable) return { unreadable: true };
  if (first.holds) return { n0: 1n };
  if (first.tag === "c-not-positive" || first.tag === "c-too-small-forever" || first.tag === "c-too-big-forever") return { n0: null, tag: first.tag, counterexample: first.counterexample };
  let lo = 1n, hi = 2n;
  while (!checkBound(spec, cRaw, hi.toString()).holds) { lo = hi; hi *= 2n; if (hi > 1n << 400n) return { n0: null, tag: "too-far" }; }
  while (hi - lo > 1n) { const mid = (lo + hi) / 2n; if (checkBound(spec, cRaw, mid.toString()).holds) hi = mid; else lo = mid; }
  return { n0: hi, lastFail: lo };
}

/* ------------------------------------------------------------ word answers (int, output, text, …) */
function normalizeInt(raw: unknown) {
  let s = String(raw ?? "").trim().replace(/[−–—]/g, "-").replace(/^\+/, "");
  if (/^-?\d{1,3}(,\d{3})+$/.test(s)) s = s.replace(/,/g, "");
  if (/^-?\d+(_\d+)+$/.test(s)) s = s.replace(/_/g, "");
  s = s.replace(/^(-?)\s+/, "$1");
  if (!/^-?\d+$/.test(s)) return null;
  return BigInt(s).toString(); // strips leading zeros and turns -0 into 0
}
const sameInt = (a: unknown, b: unknown) => {
  const x = normalizeInt(a), y = normalizeInt(b);
  return x !== null && y !== null && BigInt(x) === BigInt(y);
};

const EMPTY_WORDS = /^\(?\s*(nothing|empty|none|no output|nothing at all|blank|\(empty\)|it is empty|it's empty)\s*\)?\.?$/i;
// Exact output: trim the ends, unify line endings, drop one pair of wrapping quotes/backticks.
function normalizeOutput(raw: unknown) {
  let s = String(raw ?? "").replace(/\r\n?/g, "\n").trim();
  if (!s) return null;
  const m = /^(["'`“”‘’])([\s\S]*)(["'`“”‘’])$/.exec(s);
  if (m && s.length >= 2) s = m[2];
  if (EMPTY_WORDS.test(s.trim())) return "";
  return s.replace(/^\$\s+/, ""); // a leading "$ " prompt isn't output
}

function normalizeText(raw: unknown) {
  const s = String(raw ?? "").trim();
  if (!s) return null;
  return s
    .replace(/[−–—]/g, "-")
    .replace(/[“”"'`]/g, "")
    .replace(/\s+/g, " ")
    .replace(/\[\s*/g, "[").replace(/\s*\]/g, "]").replace(/\s*,\s*/g, ", ")
    .replace(/[.;!]$/, "")
    .replace(/^[[{]\s*([^[\]{}]*?)\s*[\]}]$/, "$1") // a list typed as [2, 4] or {2, 4} is the list 2, 4
    .toLowerCase();
}

function normalizeYesNo(raw: unknown) {
  const w = String(raw ?? "").trim().toLowerCase().replace(/[.!]$/, "");
  if (/^(y|yes|yeah|yep|true|correct|holds|it holds)$/.test(w)) return "yes";
  if (/^(n|no|nope|false|not correct|incorrect|does not|doesn't|it does not hold)$/.test(w)) return "no";
  return null;
}

function normalizeStream(raw: unknown) {
  const w = String(raw ?? "").trim().toLowerCase().replace(/[.!]$/, "").replace(/[\s_-]+/g, " ");
  if (/^(stdout|std out|standard output|standard out|output|out|system\.out|system out|fd 1|1|the standard output)$/.test(w)) return "stdout";
  if (/^(stderr|std err|standard error|standard err|error|err|system\.err|system err|fd 2|2|the standard error)$/.test(w)) return "stderr";
  return null;
}

function normalizeStrength(raw: unknown) {
  const w = String(raw ?? "").trim().toLowerCase().replace(/[.!]$/, "");
  if (!w) return null;
  if (/^(-{2,3}|—|incomparable|neither|not comparable|neither stronger nor weaker)$/.test(w) || /\bincomparable\b/.test(w)) return "incomparable";
  if (/^(s|stronger|is stronger|strictly stronger|m1|m1 is stronger)$/.test(w) || (/\bstronger\b/.test(w) && !/\bweaker\b/.test(w))) return "stronger";
  if (/^(w|weaker|is weaker|strictly weaker)$/.test(w) || (/\bweaker\b/.test(w) && !/\bstronger\b/.test(w))) return "weaker";
  if (/^(same|equal|equivalent|the same)$/.test(w)) return "same";
  return null;
}

function normalizeLetters(raw: unknown, allowed = "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  const s = String(raw ?? "").toUpperCase().trim();
  if (!s) return null;
  if (/^(NONE|NEITHER|NOTHING|-)$/.test(s)) return "";
  const cleaned = s.replace(/\b(AND|OR|ONLY|SPEC|SPECS|IMPLEMENTATION|IMPL)\b/g, " ");
  if (/[^A-Z0-9,;\s/&+]/.test(cleaned)) return null;
  const letters = cleaned.replace(/[^A-Z]/g, "");
  if (!letters || [...letters].some((c) => !allowed.includes(c))) return null;
  return [...new Set(letters)].sort().join("");
}

function normalizeSet(raw: unknown, tokens: string[], aliases: Record<string, string> = {}) {
  const s = String(raw ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(none|neither|nothing|no ?one|-|—|0 of them|{}|\[\])$/.test(s)) return "";
  const parts = s.split(/[\s,;/&+]+|\band\b|\bimplementations?\b|\bimpl\b|\bspecs?\b/).map((t) => t.replace(/^#/, "")).filter(Boolean)
    .map((t) => aliases[t] || t); // whole-token aliases only, so "occurs" never becomes "occurss"
  const lower = tokens.map((t) => t.toLowerCase());
  const out = new Set<string>();
  for (const p of parts) {
    const i = lower.indexOf(p);
    if (i === -1) return null;
    out.add(tokens[i]);
  }
  return tokens.filter((t) => out.has(t)).join(",");
}

/* witness: a counterexample call, judged by running the lecture's code (CSE 331 week 1, self.SpecSim) */
/** What a run of Java code ended with: a value, or an exception with its message. */
export type Outcome = { value: number; exception?: never } | { exception: string; message: string | null };
type ParsedCall = { a: number[]; lo: number; hi: number; x: number; normalized: string };
type ParsedArrayX = { a: number[]; x: number; normalized: string };
/** The part of CSE 331 week 1's SpecSim (site/cse331/w01/spec-sim.ts) that grades witness answers. */
export interface WitnessSim {
  parseCall(raw: string): ParsedCall | { error: string } | null;
  parseArrayX(raw: string): ParsedArrayX | { error: string } | null;
  indexOf(impl: number, a: number[], lo: number, hi: number, x: number): Outcome;
  judgeCall(spec: string, a: number[], lo: number, hi: number, x: number, o: Outcome): { verdict: "vacuous" | "kept" | "broken"; want: string };
  count(impl: number, a: number[], x: number): { result: Outcome };
  trueCount(a: number[], x: number): number;
  sign(impl: number, x: number): Outcome;
  SIGN_SPECS: Record<string, { pre(x: number): boolean; ok(x: number, o: Outcome): boolean }>;
  showOutcome(o: Outcome): string;
}
declare global { var SpecSim: WitnessSim | undefined }
const sim = (): WitnessSim => {
  const S = (typeof self !== "undefined" && self.SpecSim) || (typeof globalThis !== "undefined" && globalThis.SpecSim) || null;
  if (!S) throw new Error("witness answers need site/cse331/w01/spec-sim.js on the page");
  return S;
};
// The witness parsers return null or { error } for input that isn't a call; a key's own text always parses.
function parsed<T extends object>(r: T | { error: string } | null, raw: string): T {
  if (!r || "error" in r) throw new Error(`not a witness: ${raw}`);
  return r;
}
function normalizeWitness(spec: AnswerSpec, raw: unknown) {
  if (spec.witness === "sign") {
    const n = normalizeInt(raw);
    if (n === null || BigInt(n) < -2147483648n || BigInt(n) > 2147483647n) return null;
    return n;
  }
  const S = sim();
  const call = spec.witness === "count" ? S.parseArrayX(String(raw)) : S.parseCall(String(raw));
  return call && !("error" in call) ? call.normalized : null;
}
type WitnessVerdict = { ok: boolean; kind: string; message: string };
function judgeWitness(spec: AnswerSpec, normalized: string): WitnessVerdict {
  const S = sim();
  const impl = spec.impl!, specName = spec.spec!;
  if (spec.witness === "sign") {
    const x = Number(normalized);
    const SP = S.SIGN_SPECS[specName];
    const o = S.sign(impl, x);
    if (!SP.pre(x)) return { ok: false, kind: "breaks-precondition", message: `That call breaks ${spec.spec}'s precondition, so ${spec.spec} promises nothing about it. Pick an x it allows.` };
    if (SP.ok(x, o)) return { ok: false, kind: "promise-kept", message: `Implementation ${spec.impl} returns ${S.showOutcome(o)} for that x, which ${spec.spec} allows. Look for an x where Java's int arithmetic surprises you.` };
    return { ok: true, kind: "correct", message: `Yes: implementation ${spec.impl} ${"value" in o ? `returns ${o.value}` : S.showOutcome(o)} there, which ${spec.spec} doesn't allow.` };
  }
  if (spec.witness === "count") {
    const c = parsed(S.parseArrayX(normalized.replace(/^\[([^\]]*)\],/, "{$1} ")), normalized);
    const r = S.count(impl, c.a, c.x);
    const truth = S.trueCount(c.a, c.x);
    if ("exception" in r.result) return { ok: false, kind: "impl-throws", message: `count stopped with ${S.showOutcome(r.result)}. Implementation ${spec.impl} shouldn't throw here; check your array.` };
    if (r.result.value === truth) return { ok: false, kind: "promise-kept", message: `With implementation ${spec.impl}, count returns ${truth}, which is right for that array. Where does each later search start?` };
    return { ok: true, kind: "correct", message: `Yes: count returns ${r.result.value}, but x occurs ${truth} times. Implementation ${spec.impl} meets D, so count is wrong against D.` };
  }
  const c = parsed(S.parseCall(normalized.replace(/^\[([^\]]*)\],/, "{$1} ")), normalized);
  const o = S.indexOf(impl, c.a, c.lo, c.hi, c.x);
  const j = S.judgeCall(specName, c.a, c.lo, c.hi, c.x, o);
  if (j.verdict === "vacuous") return { ok: false, kind: "breaks-precondition", message: `That call breaks ${spec.spec}'s precondition (0 <= lo <= hi <= a.length${spec.spec === "A" ? ", and x in the range" : ""}), so ${spec.spec} promises nothing about it. A counterexample has to be a call the specification covers.` };
  if (j.verdict === "kept") return { ok: false, kind: "promise-kept", message: `Implementation ${spec.impl} ${"value" in o ? `returns ${o.value}` : S.showOutcome(o)} on that call, which keeps ${spec.spec}'s promise. Try a different array or x.` };
  const did = "value" in o ? `returns ${o.value}` : S.showOutcome(o);
  return { ok: true, kind: "correct", message: `Counterexample: implementation ${spec.impl} ${did}, but ${spec.spec} promises ${j.want}.` };
}

function normalizeFor(spec: AnswerSpec, raw: unknown): string | null {
  switch (spec.type) {
    case "int": return normalizeInt(raw);
    case "output": return normalizeOutput(raw);
    case "text": return normalizeText(raw);
    case "yesno": return normalizeYesNo(raw);
    case "stream": return normalizeStream(raw);
    case "strength": return normalizeStrength(raw);
    case "letters": return normalizeLetters(raw, spec.allowed);
    case "set": return normalizeSet(raw, spec.tokens!, spec.aliases);
    case "witness": return normalizeWitness(spec, raw);
    case "choice": {
      const v = String(raw ?? "").trim().toLowerCase().replace(/^(algorithm|alg\.?|option)\s+/, "");
      if (!v || (spec.choices && !spec.choices.includes(v))) return null;
      return v;
    }
    default: throw new Error(`unknown answer type ${spec.type}`);
  }
}
function equalWord(spec: AnswerSpec, norm: string, ans: string) {
  if (spec.type === "int") return sameInt(norm, ans);
  if (spec.type === "output") return norm === ans;
  if (ans === "" && (spec.type === "set" || spec.type === "letters")) return norm === "";
  return norm === normalizeFor(spec, ans);
}

/* ------------------------------------------------------------ grade() */
const UNREADABLE: Partial<Record<AnswerType, string>> = {
  exact: "Use a whole number or arithmetic like 4*7+4.",
  decimal: "Use a number like 12.34.",
  formula: "Use numbers, the variable n and + − * / ^ with parentheses.",
  bigo: "Try O(n), n^2, log n, n log n or 2^n.",
  int: "Type a whole number, like 12 or -5. (Commas like 1,000 are fine.)",
  output: "Type the output exactly as the program prints it, or nothing if it prints nothing.",
  text: "Type an answer first.",
  yesno: "Answer yes or no. Put your reasons in the work box.",
  stream: "Answer standard output or standard error.",
  strength: "Answer stronger, weaker, incomparable or the same.",
  letters: "Type the letters only, like AC, or none.",
  set: "List the ones that apply, separated by commas, or type none.",
  witness: "Type a call like {5, 1, 5}, 0, 3, 5 (the array, then lo, hi and x).",
  choice: "Pick an option first.",
  java: "Type a Java type, e.g. A or LikePair<B>.",
  bound: "Use a positive number, e.g. 3 or 1/2.",
};
const DEFAULT_WRONG = "Not quite. Try again, or ask for a hint.";
const unreadable = (spec: AnswerSpec, note?: string | null): GradeResult => ({ status: "unreadable", normalized: null, feedbackKind: "unreadable", message: note || (spec.type && UNREADABLE[spec.type]) || "Couldn't read that." });
// A misconception tag's text: the spec's own messages table, else the tag itself is the message.
const tagText = (spec: AnswerSpec, tag: string) => (spec.messages && spec.messages[tag]) || tag;

// Turn a { ok, normalized, tag, note } result from the exact checkers into grade()'s shape.
function fromCheck(spec: AnswerSpec, r: CheckResult): GradeResult {
  if (r.ok === null) return unreadable(spec, r.note);
  if (r.ok) return { status: "correct", normalized: r.normalized, feedbackKind: r.tag || "correct", message: r.tag ? tagText(spec, r.tag) : "Correct." };
  return { status: "incorrect", normalized: r.normalized, feedbackKind: r.tag || "incorrect", message: r.tag ? tagText(spec, r.tag) : r.note || spec.wrongMessage || DEFAULT_WRONG };
}

function grade(spec: AnswerSpec, raw: string): GradeResult {
  if (String(raw ?? "").trim() === "") return unreadable(spec, "Type an answer first.");
  switch (spec.type) {
    case "exact": return fromCheck(spec, checkExact(raw, spec.answer, spec.miscon));
    case "range": return fromCheck(spec, checkRange(raw, spec.answer, spec.integer, spec.miscon));
    case "decimal": return fromCheck(spec, checkDecimal(raw, spec.answer, spec.tol, spec.miscon));
    case "formula": return fromCheck(spec, checkFormula(raw, spec.answer, spec.points!, spec.miscon));
    case "bigo": return fromCheck(spec, checkBigO(raw, spec.answer, spec.miscon));
  }
  const normalized = normalizeFor(spec, raw);
  if (normalized === null) {
    const note = spec.witness === "sign" ? "Type one int value of x, like -7." : spec.witness === "count" ? "Type an array and then x, like {5, 1, 5}, 5." : null;
    return unreadable(spec, note);
  }
  if (spec.type === "witness") {
    const j = judgeWitness(spec, normalized);
    return { status: j.ok ? "correct" : "incorrect", normalized, feedbackKind: j.kind, message: j.message };
  }
  const answers = String(spec.answer).split("|");
  if (answers.some((a) => equalWord(spec, normalized, a))) return { status: "correct", normalized, feedbackKind: "correct", message: "Correct." };
  for (const m of spec.misconceptions || []) {
    if (String(m.when).split("|").some((w) => equalWord(spec, normalized, w))) return { status: "incorrect", normalized, feedbackKind: m.kind, message: m.message };
  }
  const tag = spec.miscon && spec.miscon[normalized];
  if (tag) return { status: "incorrect", normalized, feedbackKind: tag, message: tagText(spec, tag) };
  if (spec.type === "output" && answers.some((a) => a.toLowerCase().replace(/\s+/g, " ") === normalized.toLowerCase().replace(/\s+/g, " "))) {
    return { status: "incorrect", normalized, feedbackKind: "output-near-miss", message: "Close, but program output must match exactly: check capital letters and spacing." };
  }
  return { status: "incorrect", normalized, feedbackKind: "incorrect", message: spec.wrongMessage || DEFAULT_WRONG };
}

export const Grader = {
  grade, UNREADABLE, isAnswerType,
  // exact arithmetic and the asymptotic engine, used by widgets
  Q, add, sub, mul, div, eq, cmp, qToString, qToNumber, qToPlain, evalExact, tryEval, normalizeExpr,
  parseAsym, relate, asymName, clsCmp, stripWrapper, parseBigO, className,
  checkExact, checkRange, checkDecimal, checkFormula, checkBigO, checkYesNo, checkChoice,
  checkJavaParts, declaredParams, canonJava, checkBound, smallestN0, polyEval, parsePoly,
  normalizeInt, sameInt, normalizeOutput, normalizeText, normalizeYesNo, normalizeStream, normalizeStrength, normalizeLetters, normalizeSet, normalizeFor,
};
type GraderApi = typeof Grader;
declare global { var Grader: GraderApi }
globalThis.Grader = Grader;
