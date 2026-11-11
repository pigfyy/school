/* CSE 331 week 3: the methods the pages walk through, for the steppers (window.W3Sim) and for
   checks/cse331/w03/verify.mjs (require).
     SRC        each method's text as the page shows it, lines counted from 1. verify.mjs finds every text word for word
                in checks/cse331/w03/java/W03.java, except slash, which is Calculator.java's lines SLASH_LINES.
     trace      trace.<name>(...) walks one real run: { result, steps: [{ line, lab, mth, note }] }. verify.mjs runs the
                Java under the debugger and matches every step. sumJobs is not a run: each step marks one job's lines.
     HOARE      the reasoning steppers: one claim per step, placed after (or before) a line. rule says how the claim was
                made, so verify.mjs can recheck it by brute force over a range of states.
     claimFn    a claim in the lectures' notation ("0 <= i and s = a[0] + ... + a[i - 1]") as a function of a state.
     exec       runs one or more of the methods' assignment lines on a state. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.W3Sim = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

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
  function tokens(text) {
    const out = [];
    const re = /\s*(\.\.\.|<=|>=|!=|==|\d+|[A-Za-z_]\w*|[-+*/%()[\]=<>.,])/y;
    let m;
    re.lastIndex = 0;
    while (re.lastIndex < text.length && (m = re.exec(text))) out.push(m[1]);
    if (!/^\s*$/.test(text.slice(re.lastIndex))) throw new Error(`can't read claim: ${text}`);
    return out;
  }
  // One operand of a "... +" ending: a name, a number, or a parenthesized group. Returns [tokens, next index].
  function operand(t, i) {
    if (t[i] !== "(") return [[t[i]], i + 1];
    let d = 0, j = i;
    for (; j < t.length; j++) { if (t[j] === "(") d++; if (t[j] === ")" && --d === 0) break; }
    return [t.slice(i, j + 1), j + 1];
  }
  const WORDS = { and: "&&", or: "||", not: "!", true: "true", false: "false" };
  function toJs(t) {
    const out = [];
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
  const setBeyond = (v) => { BEYOND = v; };
  function SUMA(a, hi) {
    if (!Array.isArray(a) || hi < -1 || !Number.isInteger(hi)) return NaN;
    let s = 0;
    for (let k = 0; k <= hi; k++) s += k < a.length ? a[k] : BEYOND;
    return s;
  }
  const SUMN = (k) => (Number.isInteger(k) && k >= 0 ? (k * (k + 1)) / 2 : NaN);
  const PRODN = (k) => { if (!Number.isInteger(k) || k < 0) return NaN; let p = 1; for (let j = 2; j <= k; j++) p *= j; return p; };
  const AT = (a, i) => (!Array.isArray(a) || !Number.isInteger(i) || i < 0 ? NaN : i < a.length ? a[i] : BEYOND);
  const cache = new Map();
  function claimFn(text) {
    if (cache.has(text)) return cache.get(text);
    const js = toJs(tokens(text));
    const fn = new Function("S", "SUMA", "SUMN", "PRODN", "AT", `return (${js});`);
    const f = (S) => fn(S, SUMA, SUMN, PRODN, AT);
    cache.set(text, f);
    return f;
  }
  // "s = s + a[i]; i = i + 1" (Java types and semicolons allowed): the state after, as a new object
  function exec(stmts, S) {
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
  // rule keeping the old value as `ghost`: from with ghost for x, and x = e with ghost for x), loopin (from, the
  // invariant, and the while's cond), loopout (from and not cond, after the loop).
  // inv: the claim is the loop invariant, written "Inv: …". lab replaces the rule's name on the board; mark tags the
  // claim's row in the listing (where a loop check happens).
  const HOARE = {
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
    sumLoop: {
      src: "sum", post: "s = a[0] + ... + a[a.length - 1]",
      steps: [
        { after: 1, order: 1, claim: "true", rule: "pre", note: "sum has no precondition: any array. Start from true." },
        { after: 2, order: 1, claim: "s = 0", rule: "assign", from: 0, stmt: "s = 0", note: "Line 2 sets s to 0." },
        { after: 3, order: 1, claim: "s = 0 and i = 0", rule: "assign", from: 1, stmt: "i = 0", note: "Line 3 sets i to 0. s didn't change, so s = 0 stays." },
        { after: 3, order: 2, claim: "0 <= i and i <= a.length and s = a[0] + ... + a[i - 1]", inv: true, rule: "implies", from: 2, lab: "entry check", mark: "entry check", note: "Write the invariant above the while. Entry check: the claim above it implies it. 0 <= 0; 0 <= a.length, since no array has a negative length; the sum of no terms is 0, which is s." },
        { after: 4, order: 1, claim: "0 <= i and i < a.length and s = a[0] + ... + a[i - 1]", rule: "loopin", from: 3, cond: "i < a.length", lab: "body check starts", note: "A pass starts with I and b: the invariant, and the condition i < a.length, just found true. i < a.length says more than i <= a.length, so it takes its place." },
        { after: 5, order: 1, claim: "0 <= i and i < a.length and s = a[0] + ... + a[i]", rule: "assign", from: 4, stmt: "s = s + a[i]", note: "Forward rule, with s0 for the old s: s0 = a[0] + ... + a[i - 1] and s = s0 + a[i]. Put in what s0 is: s = a[0] + ... + a[i]. The facts about i don't mention s, so they stay." },
        { after: 6, order: 1, claim: "0 <= i0 and i0 < a.length and s = a[0] + ... + a[i0] and i = i0 + 1", rule: "assign0", from: 5, stmt: "i = i + 1", ghost: "i0", note: "Forward rule: i0 names the old i. Every fact above was about the old i, so put i0 for i in each, and add the new i = i0 + 1." },
        { after: 6, order: 2, claim: "1 <= i and i <= a.length and s = a[0] + ... + a[i - 1]", rule: "implies", from: 6, lab: "body check", mark: "body check", note: "i0 is i - 1: put that in. 0 <= i - 1 is 1 <= i. i - 1 < a.length is i <= a.length: here the condition i < a.length is what keeps i in bounds. Body check: this implies I, since 1 <= i gives 0 <= i. The pass ends with the invariant true." },
        { after: 7, order: 1, claim: "0 <= i and i <= a.length and s = a[0] + ... + a[i - 1] and not (i < a.length)", rule: "loopout", from: 3, cond: "i < a.length", note: "The loop ends at a condition check that finds b false, with the invariant true: I and not b. not (i < a.length) is a.length <= i." },
        { after: 7, order: 2, claim: "i = a.length and s = a[0] + ... + a[a.length - 1]", rule: "implies", from: 8, lab: "exit check", mark: "exit check", note: "a.length <= i and i <= a.length give i = a.length. Put that in the sum. Exit check: this implies Q, the postcondition s = a[0] + ... + a[a.length - 1]. Line 8 returns s, the whole sum." },
      ],
    },
    sumToLoop: {
      src: "sumTo", pre: "0 <= n", post: "s = 1 + ... + n",
      steps: [
        { after: 1, order: 1, claim: "0 <= n", rule: "pre", note: "Start from the precondition." },
        { after: 2, order: 1, claim: "0 <= n and s = 0", rule: "assign", from: 0, stmt: "s = 0", note: "Line 2 sets s to 0." },
        { after: 3, order: 1, claim: "0 <= n and s = 0 and i = 0", rule: "assign", from: 1, stmt: "i = 0", note: "Line 3 sets i to 0." },
        { after: 3, order: 2, claim: "0 <= i and i <= n and s = 1 + ... + i", inv: true, rule: "implies", from: 2, lab: "entry check", mark: "entry check", note: "Write the invariant above the while. Entry check: the claim above it implies it. 0 <= 0; 0 <= n gives i <= n; the sum of no numbers is 0, which is s." },
        { after: 4, order: 1, claim: "0 <= i and i < n and s = 1 + ... + i", rule: "loopin", from: 3, cond: "i < n", lab: "body check starts", note: "A pass starts with the invariant and the condition i < n, just found true. i < n says more than i <= n, so it takes its place." },
        { after: 5, order: 1, claim: "0 <= i0 and i0 < n and s = 1 + ... + i0 and i = i0 + 1", rule: "assign0", from: 4, stmt: "i = i + 1", ghost: "i0", note: "Line 5 changes i first. i0 names the old i: put i0 for i in each fact above, and add the new i = i0 + 1." },
        { after: 5, order: 2, claim: "1 <= i and i <= n and s = 1 + ... + (i - 1)", rule: "implies", from: 5, note: "i0 is i - 1: put that in. 0 <= i - 1 is 1 <= i. i - 1 < n is i <= n: here the condition i < n is what keeps i within n." },
        { after: 6, order: 1, claim: "1 <= i and i <= n and s = 1 + ... + i", rule: "assign", from: 6, stmt: "s = s + i", lab: "body check", mark: "body check", note: "Forward rule, with s0 for the old s: s0 = 1 + ... + (i - 1) and s = s0 + i, so s = 1 + ... + i. Body check: this implies the invariant, since 1 <= i gives 0 <= i." },
        { after: 7, order: 1, claim: "0 <= i and i <= n and s = 1 + ... + i and not (i < n)", rule: "loopout", from: 3, cond: "i < n", note: "The loop ends at a condition check that finds i < n false, with the invariant true. not (i < n) is n <= i." },
        { after: 7, order: 2, claim: "i = n and s = 1 + ... + n", rule: "implies", from: 8, lab: "exit check", mark: "exit check", note: "n <= i and i <= n give i = n, so s = 1 + ... + n. Exit check: this implies the postcondition. Line 8 returns s." },
      ],
    },
  };

  /* ------------------------------------------------------------ the methods, run */
  const at = (a, i) => { if (i < 0 || i >= a.length) throw new Error("ArrayIndexOutOfBoundsException"); return a[i]; };
  const M = {
    seconds: (h, m, s) => (h * 60 + m) * 60 + s,
    abs: (n) => (n < 0 ? -n : n),
    min: (a, b) => { let r = a; if (a <= b) r = a; return r; },
    quadrant: (x, y) => { let q = 1; if (x < 0) q = 2; if (y < 0) q = q + 1; return q; },
    compareChanged: (a, b) => (a <= b ? -1 : a === b ? 0 : 1),
    removeValue: (a, n, x) => { let w = 0; for (let r = 0; r < n; r++) if (a[r] !== x) { a[w] = a[r]; w++; } return w; },
    sum: (a) => { let s = 0, i = 0; while (i < a.length) { s += a[i]; i++; } return s; },
    sumWrongExit: (a) => { let s = 0, i = 0; while (i < a.length - 1) { s += a[i]; i++; } return s; },
    sumWrongStart: (a) => { let s = 0, i = 1; while (i < a.length) { s += a[i]; i++; } return s; },
    sumSwapped: (a) => { let s = 0, i = 0; while (i < a.length) { i++; s += at(a, i); } return s; },
    sumTo: (n) => { let s = 0, i = 0; while (i < n) { i++; s += i; } return s; },
    sumToSwapped: (n) => { let s = 0, i = 0; while (i < n) { s += i; i++; } return s; },
    quotient: (x, y) => { let q = 0, r = x; while (y <= r) { q++; r -= y; } return q; },
    factorial: (n) => { let f = 1, i = 0; while (i !== n) { i++; f *= i; } return f; },
    find: (a, x) => { for (let i = 0; i < a.length; i++) if (a[i] === x) return i; return -1; },
  };

  /* ------------------------------------------------------------ traces for the code steppers */
  const list = (a) => `{${a.join(", ")}}`;
  const plus = (a, i) => (i === 0 ? "0" : a.slice(0, i).join(" + "));
  const trace = {
    removeValue(a0, n, x) {
      const a = [...a0];
      const steps = [{ line: "2", lab: "start", mth: "w = 0", note: `a = ${list(a)}, n = ${n}, x = ${x}` }];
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
    sum(a, copy = "sum") {
      const exit = copy === "sumWrongExit" ? a.length - 1 : a.length;
      const steps = [{ line: "2-3", lab: "start", mth: "s = 0; i = 0", note: `a = ${list(a)}` }];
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

  return { SRC, SLASH_LINES, M, HOARE, trace, claimFn, exec, setBeyond };
});
