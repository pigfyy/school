/* The small methods of Section 1 and Lectures 4 and 5, for the site's steppers and the isPrime widget
   (window.MethodsSim) and for checks/cse331/w02/verify.ts (an import).
   SRC holds each method's text as the page shows it. verify.ts checks that every SRC text appears word for word in
   checks/cse331/w02/java/Methods.java, and that run(call) here prints what the Java prints on the same calls.
   trace.<name>(...) walks one call: { result, steps: [{ line, lab, mth, note }] }, line numbers counted in SRC. */
import type { BoardStep } from "../../core/content.ts";
const SRC = {
  indexOf: `static int indexOf(int[] a, int lo, int hi, int x) {
    for (int i = lo; i < hi; i++) {
        if (a[i] == x) {
            return i;
        }
    }
    return -1;
}`,
  indexOfLate: `static int indexOf(int[] a, int lo, int hi, int x) {
    for (int i = lo; i <= hi; i++) {
        if (a[i] == x) {
            return i;
        }
    }
    return -1;
}`,
  isPrime: `static boolean isPrime(int n) {
    if (n < 100) {
        return SMALL[n];
    }
    for (int k = 2; k * k < n; k++) {
        if (n % k == 0) {
            return false;
        }
    }
    return true;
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
  pow: `static int pow(int b, int n) {
    int r = 1;
    for (int i = 0; i < n; i++) {
        r = b;
    }
    return r;
}`,
  powRec: `static int powRec(int b, int n) {
    if (n == 0) {
        return 1;
    }
    powRec(b, n - 1);
    return b;
}`,
  sumUpTo: `static int sumUpTo(int n) {
    int s = 0;
    for (int i = 1; i <= n; i++) {
        s += i;
    }
    return s;
}`,
  removeValue4: `static int removeValue(int[] a, int n, int x) {
    for (int i = 0; i < n; i++) {
        if (a[i] == x) {
            a[i] = a[n - 1];
            return n - 1;
        }
    }
    return n;
}`,
};

/* ------------------------------------------------------------ the methods */
const THROW = "throw ArrayIndexOutOfBoundsException";
const at = (a: number[], i: number) => { if (i < 0 || i >= a.length) throw new Error(THROW); return a[i]; };
const indexOf1 = (a: number[], lo: number, hi: number, x: number) => { for (let i = lo; i < hi; i++) if (at(a, i) === x) return i; return -1; };
const indexOf4 = (a: number[], lo: number, hi: number, x: number) => { for (let i = hi - 1; i >= lo; i--) if (at(a, i) === x) return i; return -1; };
const indexOfLate = (a: number[], lo: number, hi: number, x: number) => { for (let i = lo; i <= hi; i++) if (at(a, i) === x) return i; return -1; };
type Find = (a: number[], lo: number, hi: number, x: number) => number;
const count = (find: Find) => (a: number[], x: number) => { let c = 0, i = find(a, 0, a.length, x); while (i !== -1) { c++; i = find(a, i + 1, a.length, x); } return c; };
const primeTrue = (n: number) => { if (n < 2) return false; for (let k = 2; k * k <= n; k++) if (n % k === 0) return false; return true; };
const isPrime = (n: number) => { if (n < 100) return primeTrue(n); for (let k = 2; k * k < n; k++) if (n % k === 0) return false; return true; };
const min = (a: number, b: number) => { let r = a; if (a <= b) r = a; return r; };
const quadrant = (x: number, y: number) => { let q = 1; if (x < 0) q = 2; if (y < 0) q = q + 1; return q; };
const pow = (b: number, n: number) => { let r = 1; for (let i = 0; i < n; i++) r = b; return r; };
const powRec = (b: number, n: number) => { if (n === 0) return 1; powRec(b, n - 1); return b; };
const sumUpTo = (n: number) => { let s = 0; for (let i = 1; i <= n; i++) s += i; return s; };
type Remove = (a: number[], n: number, x: number) => number;
const REMOVE: Record<string, Remove> = {
  1: (a: number[], n: number, x: number) => { let w = 0; for (let r = 0; r < n; r++) if (a[r] !== x) { a[w] = a[r]; w++; } return w; },
  2: (a: number[], n: number, x: number) => { for (let i = 0; i < n; i++) if (a[i] === x) { for (let k = i; k < n - 1; k++) a[k] = a[k + 1]; return n - 1; } return n; },
  3: (a: number[], n: number, x: number) => { for (let i = n - 1; i >= 0; i--) if (a[i] === x) { for (let k = i; k < n - 1; k++) a[k] = a[k + 1]; return n - 1; } return n; },
  4: (a: number[], n: number, x: number) => { for (let i = 0; i < n; i++) if (a[i] === x) { a[i] = a[n - 1]; return n - 1; } return n; },
};

// run("pow 2 3") prints what Methods.java prints for the same line
const arr = (s: string) => (s === "-" ? [] : s.split(",").map(Number));
const show = (a: number[]) => `{${a.join(",")}}`;
function run(line: string) {
  const [name, ...w] = line.trim().split(" ");
  const n = w.map(Number);
  try {
    switch (name) {
      case "indexOf1": return String(indexOf1(arr(w[0]), n[1], n[2], n[3]));
      case "indexOf4": return String(indexOf4(arr(w[0]), n[1], n[2], n[3]));
      case "indexOfLate": return String(indexOfLate(arr(w[0]), n[1], n[2], n[3]));
      case "countFront": return String(count(indexOf1)(arr(w[0]), n[1]));
      case "countBack": return String(count(indexOf4)(arr(w[0]), n[1]));
      case "isPrime": return String(isPrime(n[0]));
      case "min": return String(min(n[0], n[1]));
      case "quadrant": return String(quadrant(n[0], n[1]));
      case "pow": return String(pow(n[0], n[1]));
      case "powRec": return String(powRec(n[0], n[1]));
      case "sumUpTo": return String(sumUpTo(n[0]));
      default: {
        const m = /^removeValue([1-4])$/.exec(name);
        if (!m) return `unknown ${name}`;
        const a = arr(w[0]);
        const r = REMOVE[m[1]](a, n[1], n[2]);
        return `${r} ${show(a)}`;
      }
    }
  } catch (e) {
    if ((e as Error).message === THROW) return THROW;
    throw e;
  }
}

/* ------------------------------------------------------------ traces for the steppers */
const tf = (b: boolean) => (b ? "true" : "false");
const list = (a: number[]) => `{${a.join(", ")}}`;
const trace = {
  isPrime(n: number) {
    const steps: BoardStep[] = [];
    if (n < 100) {
      steps.push({ line: "2", lab: "n = " + n, mth: `${n} < 100 is true`, note: "a number below 100: look it up" });
      steps.push({ line: "3", lab: "return", mth: tf(primeTrue(n)), note: "the table, filled in by a method lower in the file, is right for every n below 100" });
      return { result: primeTrue(n), steps };
    }
    steps.push({ line: "2", lab: "n = " + n, mth: `${n} < 100 is false`, note: "skip the table and run the loop" });
    for (let k = 2; ; k++) {
      if (!(k * k < n)) {
        steps.push({ line: "5", lab: `k = ${k}`, mth: `${k} * ${k} = ${k * k} < ${n} is false`, note: k * k === n ? `the loop ends before it tries ${k}, and ${k} divides ${n}` : "the loop ends" });
        steps.push({ line: "10", lab: "return", mth: "true", note: primeTrue(n) ? `${n} is prime: right` : `${n} = ${Math.sqrt(n)} * ${Math.sqrt(n)} is not prime: wrong` });
        return { result: true, steps };
      }
      if (n % k === 0) {
        steps.push({ line: "5-6", lab: `k = ${k}`, mth: `${n} % ${k} = 0`, note: `${k} divides ${n}` });
        steps.push({ line: "7", lab: "return", mth: "false", note: `${n} is not prime: right` });
        return { result: false, steps };
      }
      steps.push({ line: "5-6", lab: `k = ${k}`, mth: `${n} % ${k} = ${n % k}`, note: `${k} * ${k} = ${k * k} < ${n}, and ${k} doesn't divide ${n}` });
    }
  },
  min(a: number, b: number) {
    const r = min(a, b);
    return { result: r, steps: [
      { line: "2", lab: `a = ${a}, b = ${b}`, mth: `r = ${a}`, note: "r starts as a" },
      { line: "3", lab: "if", mth: `${a} <= ${b} is ${tf(a <= b)}`, note: a <= b ? "take the true branch" : "take the false branch: an empty one, so skip line 4" },
      ...(a <= b ? [{ line: "4", lab: "", mth: `r = ${a}`, note: "r was already a" }] : []),
      { line: "6", lab: "return", mth: String(r), note: r === Math.min(a, b) ? "the smaller one: right" : `the larger one: the spec promises ${Math.min(a, b)}` },
    ] };
  },
  quadrant(x: number, y: number) {
    const steps = [{ line: "2", lab: `x = ${x}, y = ${y}`, mth: "q = 1", note: "start in quadrant 1" }];
    let q = 1;
    steps.push({ line: "3", lab: "first if", mth: `${x} < 0 is ${tf(x < 0)}`, note: x < 0 ? "true branch" : "false branch: skip line 4" });
    if (x < 0) { q = 2; steps.push({ line: "4", lab: "", mth: "q = 2", note: "left of the y axis" }); }
    steps.push({ line: "6", lab: "second if", mth: `${y} < 0 is ${tf(y < 0)}`, note: y < 0 ? "true branch" : "false branch: skip line 7" });
    if (y < 0) { steps.push({ line: "7", lab: "", mth: `q = ${q} + 1 = ${q + 1}`, note: "below the x axis" }); q++; }
    const want = x > 0 ? (y > 0 ? 1 : 4) : (y > 0 ? 2 : 3);
    steps.push({ line: "9", lab: "return", mth: String(q), note: q === want ? "right" : `wrong: the spec promises ${want}` });
    return { result: q, steps };
  },
  pow(b: number, n: number) {
    const steps = [{ line: "2", lab: `b = ${b}, n = ${n}`, mth: "r = 1", note: "" }];
    let r = 1;
    for (let i = 0; ; i++) {
      steps.push({ line: "3", lab: `i = ${i}`, mth: `${i} < ${n} is ${tf(i < n)}`, note: i < n ? `run the body (run ${i + 1})` : `the loop ends after ${n} run${n === 1 ? "" : "s"}` });
      if (!(i < n)) break;
      steps.push({ line: "4", lab: "", mth: `r = ${b}`, note: i === 0 ? `right so far: ${b} to the 1 is ${b}` : `should be r * b = ${r} * ${b} = ${r * b}` });
      r = b;
    }
    const want = b ** n;
    steps.push({ line: "6", lab: "return", mth: String(r), note: r === want ? "right" : `wrong: ${b} to the ${n} is ${want}` });
    return { result: r, steps };
  },
  indexOfLate(a: number[], lo: number, hi: number, x: number) {
    const steps: BoardStep[] = [];
    for (let i = lo; ; i++) {
      if (!(i <= hi)) {
        steps.push({ line: "2", lab: `i = ${i}`, mth: `${i} <= ${hi} is false`, note: "the loop ends" });
        steps.push({ line: "7", lab: "return", mth: "-1", note: "" });
        return { result: -1, steps };
      }
      const where = i >= hi ? `index ${i} is hi: outside the range` : `index ${i} is inside the range`;
      if (i >= a.length) {
        steps.push({ line: "2-3", lab: `i = ${i}`, mth: `${i} <= ${hi} is true; a[${i}] is past the end`, note: "ArrayIndexOutOfBoundsException" });
        return { result: "throw", steps };
      }
      if (a[i] === x) {
        steps.push({ line: "2-3", lab: `i = ${i}`, mth: `${i} <= ${hi} is true; a[${i}] = ${a[i]} == ${x} is true`, note: where });
        const m = []; for (let j = lo; j < hi; j++) if (a[j] === x) m.push(j);
        steps.push({ line: "4", lab: "return", mth: String(i), note: m.includes(i) ? "right" : `wrong: ${x} isn't in the range, so the spec promises ${m.length ? "a match" : "-1"}` });
        return { result: i, steps };
      }
      steps.push({ line: "2-3", lab: `i = ${i}`, mth: `${i} <= ${hi} is true; a[${i}] = ${a[i]} == ${x} is false`, note: where });
    }
  },
  removeValue4(a0: number[], n: number, x: number) {
    const a = [...a0];
    const steps = [{ line: "1", lab: "start", mth: `a = ${list(a)}`, note: `n = ${n}, x = ${x}` }];
    for (let i = 0; ; i++) {
      if (!(i < n)) {
        steps.push({ line: "2", lab: `i = ${i}`, mth: `${i} < ${n} is false`, note: `no ${x} in a[0..${n}]` });
        steps.push({ line: "8", lab: "return", mth: String(n), note: "a is unchanged" });
        return { result: n, array: a, steps };
      }
      if (a[i] === x) {
        steps.push({ line: "2-3", lab: `i = ${i}`, mth: `a[${i}] = ${a[i]} == ${x} is true`, note: `the first ${x}` });
        a[i] = a[n - 1];
        steps.push({ line: "4", lab: "", mth: `a[${i}] = a[${n - 1}] = ${a[n - 1]}`, note: `a = ${list(a)}` });
        steps.push({ line: "5", lab: "return", mth: String(n - 1), note: `so a[0..${n - 1}] = ${list(a.slice(0, n - 1))} is the new prefix` });
        return { result: n - 1, array: a, steps };
      }
      steps.push({ line: "2-3", lab: `i = ${i}`, mth: `a[${i}] = ${a[i]} == ${x} is false`, note: "" });
    }
  },
};

export const MethodsSim = { SRC, run, trace, primeTrue, isPrime, indexOf1, indexOf4, indexOfLate, REMOVE, min, quadrant, pow, powRec, sumUpTo, count, THROW };
type MethodsSimApi = typeof MethodsSim;
declare global { var MethodsSim: MethodsSimApi }
globalThis.MethodsSim = MethodsSim;
