/* CSE 331 week 3: the methods the pages walk through, for the steppers (window.W3Sim) and for
   checks/cse331/w03/verify.mjs (require).
     SRC        each method's text as the page shows it, lines counted from 1. verify.mjs finds every text word for word
                in checks/cse331/w03/java/W03.java, except slash, which is Calculator.java's lines SLASH_LINES.
     trace      trace.<name>(...) walks one real run: { result, steps: [{ line, lab, mth, note }] }. verify.mjs runs the
                Java under the debugger and matches every step. sumJobs is not a run: each step marks one job's lines.
     HOARE      the reasoning steppers: one claim per step, placed after (or before) a line. rule says how the claim was
                made, so verify.mjs can recheck it by brute force over a range of states.
     LOOP       the loop rule's worked examples: an invariant and its entry, body and exit checks.
     claimFn    a claim in the lectures' notation ("0 <= i and s = a[0] + ... + a[i - 1]") as a function of a state.
     exec       runs one or more of the methods' assignment lines on a state. */
import type { BoardStep } from "../../core/content.ts";
const SRC = {
  seconds: `static long seconds(int h, int m, int s) {
    long t = h;
    t = t * 60 + m;
    t = t * 60 + s;
    return t;
}`,
  abs: `static int abs(int n) {
    if (n < 0) {
        n = -n;
    }
    return n;
}`,
  min: `static int min(int a, int b) {
    int r = a;
    if (a <= b) {
        r = a;
    }
    return r;
}`,
  quadrant: `static int quadrant(int x, int y) {
    int q = 1;
    if (x < 0) {
        q = 2;
    }
    if (y < 0) {
        q = q + 1;
    }
    return q;
}`,
  compareChanged: `static int compare(int a, int b) {
    if (a <= b) {
        return -1;
    }
    if (a == b) {
        return 0;
    }
    return 1;
}`,
  removeValue: `static int removeValue(int[] a, int n, int x) {
    int w = 0;
    for (int r = 0; r < n; r++) {
        if (a[r] != x) {
            a[w] = a[r];
            w++;
        }
    }
    return w;
}`,
  sum: `static long sum(int[] a) {
    long s = 0;
    int i = 0;
    while (i < a.length) {
        s = s + a[i];
        i = i + 1;
    }
    return s;
}`,
  sumWrongExit: `static long sum(int[] a) {
    long s = 0;
    int i = 0;
    while (i < a.length - 1) {
        s = s + a[i];
        i = i + 1;
    }
    return s;
}`,
  sumWrongStart: `static long sum(int[] a) {
    long s = 0;
    int i = 1;
    while (i < a.length) {
        s = s + a[i];
        i = i + 1;
    }
    return s;
}`,
  sumSwapped: `static long sum(int[] a) {
    long s = 0;
    int i = 0;
    while (i < a.length) {
        i = i + 1;
        s = s + a[i];
    }
    return s;
}`,
  sumTo: `static long sumTo(int n) {
    long s = 0;
    int i = 0;
    while (i < n) {
        i = i + 1;
        s = s + i;
    }
    return s;
}`,
  sumToSwapped: `static long sumTo(int n) {
    long s = 0;
    int i = 0;
    while (i < n) {
        s = s + i;
        i = i + 1;
    }
    return s;
}`,
  quotient: `static int quotient(int x, int y) {
    int q = 0;
    int r = x;
    while (y <= r) {
        q = q + 1;
        r = r - y;
    }
    return q;
}`,
  factorial: `static long factorial(int n) {
    long f = 1;
    int i = 0;
    while (i != n) {
        i = i + 1;
        f = f * i;
    }
    return f;
}`,
  find: `static int find(int[] a, int x) {
    int i = 0;
    while (i < a.length) {
        if (a[i] == x) {
            return i;
        }
        i = i + 1;
    }
    return -1;
}`,
  sumMain: `public static void main(String[] args) {
    boolean average = false;
    if (args.length > 0 && args[0].equals("-a")) {
        average = true;
    }
    Scanner scan = new Scanner(System.in);
    int sum = 0;
    int count = 0;
    while (scan.hasNextInt()) {
        sum += scan.nextInt();
        count++;
    }
    if (average) {
        System.out.println((double) sum / count);
    } else {
        System.out.println(sum);
    }
}`,
  // Calculator.java lines 89-98 (main's code for /) and 196-207 (CalcStack.divide), dedented, a blank line between
  slash: `} else if (token.equals("/")) {
    try {
        stack.divide();
    } catch (TooFewOperandsException e) {
        System.out.println(
            "error: " + e.getMessage());
    } catch (DivideByZeroException e) {
        System.out.println(
            "error: " + e.getMessage());
    }

public void divide() {
    if (items.size() < 2) {
        throw new TooFewOperandsException(
            "need two numbers to divide");
    }
    int b = pop(); int a = pop();
    if (b == 0) {
        push(a); push(b);
        throw new DivideByZeroException("cannot divide by zero");
    }
    push(a / b);
}`,
};
// Where each line of SRC.slash comes from in Calculator.java (null: the skip between the two pieces). The stepper
// shows these numbers, so they match the Lecture 6 code page.
const SLASH_LINES = [89, 90, 91, 92, 93, 94, 95, 96, 97, 98, null, 196, 197, 198, 199, 200, 201, 202, 203, 204, 205, 206, 207];

/* ------------------------------------------------------------ claims */
// Tokens of the notation: numbers, names, a[0] + ... + a[k], 1 + ... + k, 1 * 2 * ... * k, and, or, not, = != < <= > >=.
function tokens(text: string) {
  const out: string[] = [];
  const re = /\s*(\.\.\.|<=|>=|!=|==|\d+|[A-Za-z_]\w*|[-+*/%()[\]=<>.,])/y;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < text.length && (m = re.exec(text))) out.push(m[1]);
  if (!/^\s*$/.test(text.slice(re.lastIndex))) throw new Error(`can't read claim: ${text}`);
  return out;
}
// One operand of a "... +" ending: a name, a number, or a parenthesized group. Returns [tokens, next index].
function operand(t: string[], i: number): [string[], number] {
  if (t[i] !== "(") return [[t[i]], i + 1];
  let d = 0, j = i;
  for (; j < t.length; j++) { if (t[j] === "(") d++; if (t[j] === ")" && --d === 0) break; }
  return [t.slice(i, j + 1), j + 1];
}
const WORDS: Record<string, string> = { and: "&&", or: "||", not: "!", true: "true", false: "false" };
function toJs(t: string[]): string {
  const out: string[] = [];
  for (let i = 0; i < t.length; i++) {
    // a[0] + ... + a[k]
    if (/^[a-z]\w*$/.test(t[i]) && t[i + 1] === "[" && t[i + 2] === "0" && t[i + 3] === "]" && t[i + 4] === "+" && t[i + 5] === "..." && t[i + 6] === "+" && t[i + 7] === t[i] && t[i + 8] === "[") {
      let d = 0, j = i + 8;
      for (; j < t.length; j++) { if (t[j] === "[") d++; if (t[j] === "]" && --d === 0) break; }
      out.push(`SUMA(S[${JSON.stringify(t[i])}], ${toJs(t.slice(i + 9, j))})`);
      i = j;
      continue;
    }
    // 1 + ... + k   and   1 * 2 * ... * k
    if (t[i] === "1" && t[i + 1] === "+" && t[i + 2] === "...") {
      const [arg, next] = operand(t, i + 4);
      out.push(`SUMN(${toJs(arg)})`); i = next - 1; continue;
    }
    if (t[i] === "1" && t[i + 1] === "*" && t[i + 2] === "2" && t[i + 3] === "*" && t[i + 4] === "...") {
      const [arg, next] = operand(t, i + 6);
      out.push(`PRODN(${toJs(arg)})`); i = next - 1; continue;
    }
    const w = t[i];
    if (w in WORDS) out.push(WORDS[w]);
    else if (w === "=" || w === "==") out.push("===");
    else if (w === "!=") out.push("!==");
    else if (w === "." && t[i + 1] === "length") { out.push(".length"); i++; }
    else if (/^[A-Za-z_]\w*$/.test(w) && t[i + 1] === "[") {
      // a[i]: a read past the end is NaN, which makes every comparison false
      let d = 0, j = i + 1;
      for (; j < t.length; j++) { if (t[j] === "[") d++; if (t[j] === "]" && --d === 0) break; }
      out.push(`AT(S[${JSON.stringify(w)}], ${toJs(t.slice(i + 2, j))})`);
      i = j;
    } else if (/^[A-Za-z_]\w*$/.test(w)) out.push(`S[${JSON.stringify(w)}]`);
    else out.push(w);
  }
  return out.join(" ");
}
// An element past the end has no value (NaN, so every comparison with it is false). verify.mjs also tries a number
// there, since a claim says nothing about such an element.
let BEYOND = NaN;
/** A claim's names: ints and int arrays (a claim itself evaluates to a boolean). */
export type ClaimValue = number | boolean | number[];
export type ClaimState = Record<string, ClaimValue>;
const setBeyond = (v: number) => { BEYOND = v; };
function SUMA(a: ClaimValue, hi: number) {
  if (!Array.isArray(a) || hi < -1 || !Number.isInteger(hi)) return NaN;
  let s = 0;
  for (let k = 0; k <= hi; k++) s += k < a.length ? a[k] : BEYOND;
  return s;
}
const SUMN = (k: number) => (Number.isInteger(k) && k >= 0 ? (k * (k + 1)) / 2 : NaN);
const PRODN = (k: number) => { if (!Number.isInteger(k) || k < 0) return NaN; let p = 1; for (let j = 2; j <= k; j++) p *= j; return p; };
const AT = (a: ClaimValue, i: number) => (!Array.isArray(a) || !Number.isInteger(i) || i < 0 ? NaN : i < a.length ? a[i] : BEYOND);
type ClaimFn = (S: ClaimState) => ClaimValue;
const cache = new Map<string, ClaimFn>();
function claimFn(text: string): ClaimFn {
  if (cache.has(text)) return cache.get(text)!;
  const js = toJs(tokens(text));
  const fn = new Function("S", "SUMA", "SUMN", "PRODN", "AT", `return (${js});`);
  const f: ClaimFn = (S) => fn(S, SUMA, SUMN, PRODN, AT);
  cache.set(text, f);
  return f;
}
// "s = s + a[i]; i = i + 1" (Java types and semicolons allowed): the state after, as a new object
function exec(stmts: string, S: ClaimState): ClaimState {
  const T = { ...S };
  for (const st of stmts.split(";").map((x) => x.trim()).filter(Boolean)) {
    const m = /^(?:(?:int|long)\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(st);
    if (!m) throw new Error(`can't run ${st}`);
    T[m[1]] = claimFn(m[2])(T);
  }
  return T;
}

/* ------------------------------------------------------------ the reasoning steppers */
// Each step puts one claim on the listing, after code line `after` (0: above line 1). Steps at the same point sit in
// `order`. rule: pre (the method's precondition), ghost (names the start value), post (the postcondition),
// assign (forward rule from `from`), wp (backward rule from `from`), enter (from and cond), join (an if with no
// else: from[0] or (from[1] and not cond)), ifwp (an if backward, `then` its true branch: (cond and from[0]) or
// (not cond and from[1])), implies (from implies this claim), above (this claim implies `from`), assign0 (forward
// rule keeping the old value as `ghost`: from with ghost for x, and x = e with ghost for x).
export type HoareRule = "pre" | "ghost" | "post" | "assign" | "wp" | "enter" | "join" | "implies" | "above" | "ifwp";
/** One claim of a reasoning stepper, written after line `after` (order: its place among claims after the same line). */
export type HoareStep = { after: number; order: number; claim: string; rule: HoareRule; from?: number | number[]; stmt?: string; cond?: string; then?: string; note: string };
export type Hoare = { src: string; pre?: string; post: string; steps: HoareStep[] };
const HOARE: Record<string, Hoare> = {
  secondsForward: {
    src: "seconds", pre: "0 <= h and 0 <= m and 0 <= s", post: "t = 3600 * h + 60 * m + s",
    steps: [
      { after: 1, order: 1, claim: "0 <= h and 0 <= m and 0 <= s", rule: "pre", note: "Start from the precondition. Every call we reason about begins with it true." },
      { after: 2, order: 1, claim: "0 <= h and 0 <= m and 0 <= s and t = h", rule: "assign", from: 0, stmt: "t = h", note: "Line 2 sets t. Nothing else changed, so the old facts stay, and t = h joins them." },
      { after: 3, order: 1, claim: "0 <= h and 0 <= m and 0 <= s and t = 60 * h + m", rule: "assign", from: 1, stmt: "t = t * 60 + m", note: "The old t was h. The new t is the old t times 60, plus m. t = h is no longer true, so it goes." },
      { after: 4, order: 1, claim: "0 <= h and 0 <= m and 0 <= s and t = 3600 * h + 60 * m + s", rule: "assign", from: 2, stmt: "t = t * 60 + s", note: "The old t was 60 * h + m. Times 60, plus s: 3600 * h + 60 * m + s." },
      { after: 4, order: 2, claim: "t = 3600 * h + 60 * m + s", rule: "implies", from: 3, note: "Line 5 returns t. Drop the three facts about h, m and s: what's left is exactly the @return clause. So seconds meets its spec on every allowed input." },
    ],
  },
  secondsBackward: {
    src: "seconds", pre: "0 <= h and 0 <= m and 0 <= s", post: "t = 3600 * h + 60 * m + s",
    steps: [
      { after: 4, order: 1, claim: "t = 3600 * h + 60 * m + s", rule: "post", note: "Start from the postcondition, just before the return. Line 5 returns t." },
      { after: 3, order: 1, claim: "t * 60 + s = 3600 * h + 60 * m + s", rule: "wp", from: 0, stmt: "t = t * 60 + s", note: "Line 4 sets t to t * 60 + s. So put t * 60 + s for t in the claim below it." },
      { after: 2, order: 1, claim: "(t * 60 + m) * 60 + s = 3600 * h + 60 * m + s", rule: "wp", from: 1, stmt: "t = t * 60 + m", note: "Line 3 sets t to t * 60 + m. Put that for t." },
      { after: 1, order: 2, claim: "(h * 60 + m) * 60 + s = 3600 * h + 60 * m + s", rule: "wp", from: 2, stmt: "t = h", note: "Line 2 sets t to h. Put h for t. Multiplied out, both sides are the same number, so this claim is true in every state." },
      { after: 1, order: 1, claim: "0 <= h and 0 <= m and 0 <= s", rule: "above", from: 3, note: "The precondition implies the claim below it, since that claim is always true. So seconds meets its spec: same answer as forward, with three substitutions." },
    ],
  },
  absForward: {
    src: "abs", post: "(0 <= n0 and n = n0) or (n0 < 0 and n = -n0)",
    steps: [
      { after: 1, order: 1, claim: "n = n0", rule: "ghost", note: "Line 3 may change n, so n0 names the number the caller passed. No line changes n0." },
      { after: 2, order: 1, claim: "n = n0 and n < 0", rule: "enter", from: 0, cond: "n < 0", note: "Every run that gets here found n < 0 true. Add the condition." },
      { after: 3, order: 1, claim: "n0 < 0 and n = -n0", rule: "assign", from: 1, stmt: "n = -n", note: "The old n was n0, so the new n is -n0." },
      { after: 4, order: 1, claim: "(n0 < 0 and n = -n0) or (0 <= n0 and n = n0)", rule: "join", from: [2, 0], cond: "n < 0", note: "A run took one branch or the other: or the two ends. The false branch is empty, so its end is the claim before the if with not (n < 0) added." },
      { after: 4, order: 2, claim: "0 <= n and (n = n0 or n = -n0)", rule: "implies", from: 3, note: "Both cases give a non-negative n that is n0 or -n0: the @return clause. abs meets its spec." },
    ],
  },
  absBackward: {
    src: "abs", post: "0 <= n",
    steps: [
      { after: 4, order: 1, claim: "0 <= n", rule: "post", note: "Start from the claim we want at the return: 0 <= n, the answer is never negative." },
      { after: 2, order: 1, claim: "0 <= -n", rule: "wp", from: 0, stmt: "n = -n", note: "The true branch ends where the if ends, so it must end with 0 <= n. Line 3 sets n to -n: put -n for n. This is A, the claim the true branch needs at its start." },
      { after: 1, order: 2, claim: "(n < 0 and 0 <= -n) or (not (n < 0) and 0 <= n)", rule: "ifwp", from: [1, 0], cond: "n < 0", then: "n = -n", note: "The if rule, backward: (b and A) or (not b and B). The false branch is empty, so B is the claim after the if, 0 <= n." },
      { after: 1, order: 1, claim: "true", rule: "above", from: 2, note: "A negative n has 0 <= -n, and any other n has 0 <= n. So the claim holds in every state: it is just true. Whatever n the caller passes, abs returns a number at least 0." },
    ],
  },
  minForward: {
    src: "min", post: "(a <= b and r = a) or (b < a and r = b)",
    steps: [
      { after: 1, order: 1, claim: "true", rule: "pre", note: "No precondition, so start from true." },
      { after: 2, order: 1, claim: "r = a", rule: "assign", from: 0, stmt: "r = a", note: "Line 2 sets r to a." },
      { after: 3, order: 1, claim: "r = a and a <= b", rule: "enter", from: 1, cond: "a <= b", note: "Inside the true branch, a <= b holds." },
      { after: 4, order: 1, claim: "r = a and a <= b", rule: "assign", from: 2, stmt: "r = a", note: "r was a already, so nothing new." },
      { after: 5, order: 1, claim: "(r = a and a <= b) or (r = a and b < a)", rule: "join", from: [3, 1], cond: "a <= b", note: "Or the two branch ends. The empty false branch adds not (a <= b), which is b < a." },
      { after: 5, order: 2, claim: "r = a", rule: "implies", from: 4, note: "Both cases say r = a. On every run, min returns a. The spec promises b when b < a, so the check against the postcondition fails exactly when b < a, for example min(2, 1)." },
    ],
  },
};

// The loop rule on one loop, in four steps: the invariant, then the entry, body and exit checks. The listing shows
// the two claims each check compares: before (just before the loop) and the invariant; I and cond at the top of the
// body and I at its end; I and not cond after the loop and post. lines: the body's forward reasoning, line by line
// (shown on request), in HOARE's step form; `from: "top"` is I and cond. notes: paragraphs per step, `code` in
// backticks. run: the input whose condition checks the invariant's note lists.
/** A line of the body's reasoning: rule and from as in HoareStep, ghost the name assign0 gives the old value. */
export type LoopLine = { after: number; claim: string; rule: "implies" | "assign" | "assign0"; from: number | "top"; stmt?: string; ghost?: string; note: string };
export type Loop = {
  src: string; pre: string; cond: string; post: string; inv: string; before: string; run: Record<string, number | number[]>;
  notes: Record<"inv" | "entry" | "body" | "exit", string[]>; lines: LoopLine[];
};
const LOOP: Record<string, Loop> = {
  sum: {
    src: "sum", pre: "true", cond: "i < a.length", post: "s = a[0] + ... + a[a.length - 1]",
    inv: "0 <= i and i <= a.length and s = a[0] + ... + a[i - 1]",
    before: "s = 0 and i = 0",
    run: { a: [3, 4, 5] },
    notes: {
      inv: ["In words: `s` is the sum of the first `i` elements, and `i` hasn't passed the end.", "It must hold every time line 4 checks the condition. On `{3, 4, 5}` the checks see `i` = 0, 1, 2, 3 with `s` = 0, 3, 7, 12: each time, `s` is the first `i` elements added up."],
      entry: ["Does the claim just before the loop imply I?", "Put `i = 0` and `s = 0` into I. `0 <= 0` is true. `0 <= a.length` is true: no array has a negative length. The sum of the first 0 elements is 0, which is `s`. Yes."],
      body: ["Start a pass with I and the condition `i < a.length`. Line 5 adds `a[i]`, so `s` is the sum of the first `i + 1` elements. Line 6 adds 1 to `i`, so `s` is again the sum of the first `i`.", "The condition is used here: `i < a.length` before line 6 means `i <= a.length` after it. So the pass ends with I."],
      exit: ["The loop stops at a check that finds `i < a.length` false, with I still true.", "`not (i < a.length)` is `a.length <= i`. With `i <= a.length` from I, that gives `i = a.length`. Put it into the sum: `s = a[0] + ... + a[a.length - 1]`, the postcondition."],
    },
    lines: [
      { after: 4, claim: "0 <= i and i < a.length and s = a[0] + ... + a[i - 1]", rule: "implies", from: "top", note: "Written out: `i < a.length` says more than `i <= a.length`, so it takes its place." },
      { after: 5, claim: "0 <= i and i < a.length and s = a[0] + ... + a[i]", rule: "assign", from: 0, stmt: "s = s + a[i]", note: "`s` gets `a[i]` added: now the sum through `a[i]`. The facts about `i` stay." },
      { after: 6, claim: "0 <= i0 and i0 < a.length and s = a[0] + ... + a[i0] and i = i0 + 1", rule: "assign0", from: 1, stmt: "i = i + 1", ghost: "i0", note: "`i0` names the old `i`. Every fact above was about it, and the new `i = i0 + 1`." },
      { after: 6, claim: "1 <= i and i <= a.length and s = a[0] + ... + a[i - 1]", rule: "implies", from: 2, note: "Put `i - 1` for `i0`. `0 <= i - 1` is `1 <= i`; `i - 1 < a.length` is `i <= a.length`. This implies I." },
    ],
  },
  sumTo: {
    src: "sumTo", pre: "0 <= n", cond: "i < n", post: "s = 1 + ... + n",
    inv: "0 <= i and i <= n and s = 1 + ... + i",
    before: "0 <= n and s = 0 and i = 0",
    run: { n: 3 },
    notes: {
      inv: ["The invariant read off the postcondition above, written over the while. In words: `s` is 1 through `i` added up, and `i` is between 0 and `n`.", "On `n = 3` the checks see `i` = 0, 1, 2, 3 with `s` = 0, 1, 3, 6."],
      entry: ["Does the claim just before the loop imply I? The precondition gives `0 <= n`; lines 2 and 3 give `s = 0` and `i = 0`.", "Put `i = 0` into I. `0 <= 0` is true. `0 <= n` is the precondition. Adding no numbers gives 0, which is `s`. Yes."],
      body: ["Start a pass with I and the condition `i < n`. Line 5 adds 1 to `i`. Now `s = 1 + ... + (i - 1)`, one number short. Line 6 adds the new `i`, so `s = 1 + ... + i` again.", "The condition is used here: `i < n` before line 5 means `i <= n` after it. So the pass ends with I."],
      exit: ["The loop stops at a check that finds `i < n` false, with I still true.", "`not (i < n)` is `n <= i`. With `i <= n` from I, that gives `i = n`, so `s = 1 + ... + n`, the postcondition."],
    },
    lines: [
      { after: 4, claim: "0 <= i and i < n and s = 1 + ... + i", rule: "implies", from: "top", note: "Written out: `i < n` says more than `i <= n`, so it takes its place." },
      { after: 5, claim: "0 <= i0 and i0 < n and s = 1 + ... + i0 and i = i0 + 1", rule: "assign0", from: 0, stmt: "i = i + 1", ghost: "i0", note: "`i0` names the old `i`. Every fact above was about it, and the new `i = i0 + 1`." },
      { after: 5, claim: "1 <= i and i <= n and s = 1 + ... + (i - 1)", rule: "implies", from: 1, note: "Put `i - 1` for `i0`. `0 <= i - 1` is `1 <= i`; `i - 1 < n` is `i <= n`." },
      { after: 6, claim: "1 <= i and i <= n and s = 1 + ... + i", rule: "assign", from: 2, stmt: "s = s + i", note: "`s` gets the new `i` added: `1 + ... + i`. This implies I." },
    ],
  },
};

/* ------------------------------------------------------------ the methods, run */
const at = (a: number[], i: number) => { if (i < 0 || i >= a.length) throw new Error("ArrayIndexOutOfBoundsException"); return a[i]; };
const M = {
  seconds: (h: number, m: number, s: number) => (h * 60 + m) * 60 + s,
  abs: (n: number) => (n < 0 ? -n : n),
  min: (a: number, b: number) => { let r = a; if (a <= b) r = a; return r; },
  quadrant: (x: number, y: number) => { let q = 1; if (x < 0) q = 2; if (y < 0) q = q + 1; return q; },
  compareChanged: (a: number, b: number) => (a <= b ? -1 : a === b ? 0 : 1),
  removeValue: (a: number[], n: number, x: number) => { let w = 0; for (let r = 0; r < n; r++) if (a[r] !== x) { a[w] = a[r]; w++; } return w; },
  sum: (a: number[]) => { let s = 0, i = 0; while (i < a.length) { s += a[i]; i++; } return s; },
  sumWrongExit: (a: number[]) => { let s = 0, i = 0; while (i < a.length - 1) { s += a[i]; i++; } return s; },
  sumWrongStart: (a: number[]) => { let s = 0, i = 1; while (i < a.length) { s += a[i]; i++; } return s; },
  sumSwapped: (a: number[]) => { let s = 0, i = 0; while (i < a.length) { i++; s += at(a, i); } return s; },
  sumTo: (n: number) => { let s = 0, i = 0; while (i < n) { i++; s += i; } return s; },
  sumToSwapped: (n: number) => { let s = 0, i = 0; while (i < n) { s += i; i++; } return s; },
  quotient: (x: number, y: number) => { let q = 0, r = x; while (y <= r) { q++; r -= y; } return q; },
  factorial: (n: number) => { let f = 1, i = 0; while (i !== n) { i++; f *= i; } return f; },
  find: (a: number[], x: number) => { for (let i = 0; i < a.length; i++) if (a[i] === x) return i; return -1; },
};

/* ------------------------------------------------------------ traces for the code steppers */
const list = (a: number[]) => `{${a.join(", ")}}`;
const plus = (a: number[], i: number) => (i === 0 ? "0" : a.slice(0, i).join(" + "));
const trace = {
  removeValue(a0: number[], n: number, x: number) {
    const a = [...a0];
    const steps: BoardStep[] = [{ line: "2", lab: "start", mth: "w = 0", note: `a = ${list(a)}, n = ${n}, x = ${x}` }];
    let w = 0;
    for (let r = 0; ; r++) {
      if (!(r < n)) {
        steps.push({ line: "3", lab: `r = ${r}`, mth: `${r} < ${n} is false`, note: `the loop ends after ${n} pass${n === 1 ? "" : "es"}` });
        break;
      }
      steps.push({ line: "3", lab: `r = ${r}`, mth: `${r} < ${n} is true`, note: `pass ${r + 1}` });
      if (a[r] !== x) {
        steps.push({ line: "4", lab: "if", mth: `a[${r}] = ${a[r]} != ${x} is true`, note: "keep it: copy it down to index w" });
        a[w] = a[r];
        steps.push({ line: "5", lab: "", mth: `a[${w}] = ${a[w]}`, note: `a = ${list(a)}` });
        steps.push({ line: "6", lab: "", mth: `w = ${w} + 1 = ${w + 1}`, note: "" });
        w++;
      } else {
        steps.push({ line: "4", lab: "if", mth: `a[${r}] = ${a[r]} != ${x} is false`, note: "it is x: skip lines 5 and 6, so it isn't copied" });
      }
    }
    steps.push({ line: "9", lab: "return", mth: String(w), note: `a = ${list(a)}` });
    return { result: w, array: a, steps };
  },
  // sum, or one of its changed copies, on an array: one step per condition check and per line of the body.
  sum(a: number[], copy = "sum") {
    const exit = copy === "sumWrongExit" ? a.length - 1 : a.length;
    const steps: BoardStep[] = [{ line: "2-3", lab: "start", mth: "s = 0; i = 0", note: `a = ${list(a)}` }];
    let s = 0, i = 0;
    for (;;) {
      const inv = `invariant: ${s} = ${plus(a, i)} holds`;
      if (!(i < exit)) {
        steps.push({ line: "4", lab: `i = ${i}, s = ${s}`, mth: `${i} < ${exit} is false`, note: copy === "sum" ? `${inv}, and i = ${a.length}: s is the whole sum` : `${inv}, but i = ${i} is not ${a.length}: a[${i}] = ${a[i]} was never added` });
        break;
      }
      steps.push({ line: "4", lab: `i = ${i}, s = ${s}`, mth: `${i} < ${exit} is true`, note: inv });
      steps.push({ line: "5", lab: "", mth: `s = ${s} + ${a[i]} = ${s + a[i]}`, note: `add a[${i}]` });
      s += a[i];
      steps.push({ line: "6", lab: "", mth: `i = ${i} + 1 = ${i + 1}`, note: "" });
      i++;
    }
    steps.push({ line: "8", lab: "return", mth: String(s), note: s === M.sum(a) ? "right" : `wrong: the sum is ${M.sum(a)}` });
    return { result: s, steps };
  },
  // The user types 1 0 / : main's try calls divide, divide throws, and main's second catch runs (SRC.slash).
  slash() {
    return { steps: [
      { line: "1", lab: "main", mth: "", note: "The user typed 1 0 /, so the stack is [1 0]. The token is /, so main takes this branch." },
      { line: "2-3", lab: "try", mth: "", note: "Inside the try, main calls stack.divide()." },
      { line: "13", lab: "divide", mth: "", note: "The stack holds two numbers, so lines 198 and 199 don't run." },
      { line: "17", lab: "pop twice", mth: "b = 0; a = 1", note: "The top number is the divisor." },
      { line: "18", lab: "if", mth: "b == 0 is true", note: "The divisor is 0." },
      { line: "19", lab: "push back", mth: "", note: "Both numbers go back: the stack is [1 0] again." },
      { line: "20", lab: "throw", mth: "", note: "divide ends here. Line 206 never runs, and the call on line 91 never returns." },
      { line: "7-10", lab: "catch", mth: "", note: "Java skips the catch for TooFewOperandsException and runs the first catch whose kind matches. It prints error: cannot divide by zero, and the loop goes on." },
    ] };
  },
  // Section 2's Task 3: main's jobs, one at a time (SRC.sumMain). Not a run: line holds the lines that do the job.
  sumJobs() {
    return { steps: [
      { line: "2-5", lab: "job 1", mth: "boolean average = parseArguments(args);", note: "Read the arguments: sum or average?" },
      { line: "6,9-10", lab: "job 2", mth: "int[] numbers = readNumbers(new Scanner(System.in));", note: "Read the numbers from the keyboard." },
      { line: "7-8,10-11,14", lab: "job 3", mth: "computeSum(numbers)", note: "Compute: the sum, the count, and the division (computeAverage)." },
      { line: "13-17", lab: "job 4", mth: "System.out.println(…);", note: "Print the answer. This job stays in main." },
    ] };
  },
};

export const W3Sim = { SRC, SLASH_LINES, M, HOARE, LOOP, trace, claimFn, exec, setBeyond };
type W3SimApi = typeof W3Sim;
declare global { var W3Sim: W3SimApi }
globalThis.W3Sim = W3Sim;
