// Ground truth for site/cse332/w08: the lecture's and section's code, run for real, printing name=value lines that
// checks/cse332/w08/verify.ts compares with the page's answers and with sim.ts. Compiled together with Section 8's
// official solution code (materials/cse332/w08/forkjoin-solution/*.java).
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

public class Par {
  static final ForkJoinPool POOL = new ForkJoinPool();
  static void out(String k, Object v) { System.out.println(k + "=" + v); }
  static String join(int[] a) { StringBuilder b = new StringBuilder(); for (int x : a) b.append(b.length() == 0 ? "" : " ").append(x); return b.toString(); }

  /* ---------------- Lecture 18: four threads (the lecture's code, with a range log) */
  static class SumThread extends Thread {
    int lo, hi; int[] arr; int ans = 0;
    SumThread(int[] a, int l, int h) { lo = l; hi = h; arr = a; }
    public void run() { for (int i = lo; i < hi; i++) ans += arr[i]; }
  }
  static String quarters(int[] arr) throws InterruptedException {
    int len = arr.length, ans = 0;
    SumThread[] threads = new SumThread[4];
    StringBuilder log = new StringBuilder();
    for (int i = 0; i < 4; i++) { threads[i] = new SumThread(arr, i * len / 4, (i + 1) * len / 4); threads[i].start(); }
    for (int i = 0; i < 4; i++) { threads[i].join(); ans += threads[i].ans; log.append(threads[i].lo).append(",").append(threads[i].hi).append(",").append(threads[i].ans).append(" "); }
    return log.toString() + "total " + ans;
  }

  /* ---------------- Lecture 18: divide and conquer with Thread; count threads made */
  static int CUT;
  static AtomicInteger made = new AtomicInteger();
  static class DcThread extends Thread {
    int lo, hi; int[] arr; int ans = 0; boolean both;
    DcThread(int[] a, int l, int h, boolean both) { lo = l; hi = h; arr = a; this.both = both; }
    public void run() {
      if (hi - lo < CUT) { for (int i = lo; i < hi; i++) ans += arr[i]; return; }
      DcThread left = new DcThread(arr, lo, (hi + lo) / 2, both), right = new DcThread(arr, (hi + lo) / 2, hi, both);
      try {
        left.start(); made.incrementAndGet();
        if (both) { right.start(); made.incrementAndGet(); } else right.run();
        left.join(); if (both) right.join();
      } catch (InterruptedException e) { throw new RuntimeException(e); }
      ans = left.ans + right.ans;
    }
  }
  static String dc(int n, int cutoff, boolean both) {
    int[] arr = new int[n]; for (int i = 0; i < n; i++) arr[i] = i + 1;
    CUT = cutoff; made.set(0);
    DcThread t = new DcThread(arr, 0, n, both); t.run();
    return (made.get() + 1) + " " + t.ans;
  }

  /* ---------------- Section 8's SumTask (hi - lo <= CUTOFF); counts forks and records who computes what */
  static int CUTOFF;
  static AtomicInteger forks = new AtomicInteger();
  static class SumTask extends RecursiveTask<Integer> {
    int lo, hi; int[] arr; Map<String, Integer> got;
    SumTask(int[] a, int l, int h, Map<String, Integer> got) { arr = a; lo = l; hi = h; this.got = got; }
    protected Integer compute() {
      int r;
      if (hi - lo <= CUTOFF) { r = 0; for (int i = lo; i < hi; i++) r += arr[i]; }
      else {
        int mid = lo + (hi - lo) / 2;
        SumTask left = new SumTask(arr, lo, mid, got), right = new SumTask(arr, mid, hi, got);
        left.fork(); forks.incrementAndGet();
        int rightSum = right.compute();
        int leftSum = left.join();
        r = rightSum + leftSum;
      }
      got.put(lo + "," + hi, r);
      return r;
    }
  }
  static String fj(int[] arr, int cutoff) {
    CUTOFF = cutoff; forks.set(0);
    Map<String, Integer> got = new ConcurrentHashMap<>();
    int total = POOL.invoke(new SumTask(arr, 0, arr.length, got));
    StringBuilder b = new StringBuilder((forks.get() + 1) + " " + total);
    new TreeMap<>(got).forEach((k, v) -> b.append(" ").append(k).append(":").append(v));
    return b.toString();
  }

  /* ---------------- Lecture 19: MaxTask, with MIN_VALUE and (wrongly) 0 as the start */
  static int MAXSTART;
  static class MaxTask extends RecursiveTask<Integer> {
    int lo, hi; int[] arr;
    MaxTask(int[] a, int l, int h) { arr = a; lo = l; hi = h; }
    protected Integer compute() {
      if (hi - lo < 2) { int ans = MAXSTART; for (int i = lo; i < hi; i++) ans = Math.max(ans, arr[i]); return ans; }
      MaxTask left = new MaxTask(arr, lo, (hi + lo) / 2), right = new MaxTask(arr, (hi + lo) / 2, hi);
      left.fork(); int r = right.compute(); int l = left.join(); return Math.max(r, l);
    }
  }

  /* ---------------- Lecture 19: the prefix sum (BuildTreeTask, CompleteTree) and pack, cutoff 1 */
  static class Node { int lo, hi, sum, sumLeft; Node left, right; Node(int lo, int hi, int sum) { this.lo = lo; this.hi = hi; this.sum = sum; } }
  static class BuildTreeTask extends RecursiveTask<Node> {
    int lo, hi; int[] arr;
    BuildTreeTask(int lo, int hi, int[] arr) { this.lo = lo; this.hi = hi; this.arr = arr; }
    protected Node compute() {
      if (hi - lo < 2) { int ans = 0; for (int i = lo; i < hi; i++) ans += arr[i]; return new Node(lo, hi, ans); }
      BuildTreeTask left = new BuildTreeTask(lo, (hi + lo) / 2, arr), right = new BuildTreeTask((hi + lo) / 2, hi, arr);
      left.fork(); Node rc = right.compute(); Node lc = left.join();
      Node p = new Node(lo, hi, rc.sum + lc.sum); p.left = lc; p.right = rc; return p;
    }
  }
  static class CompleteTree extends RecursiveAction {
    Node curr, parent, sibling; boolean isLeftChild; int[] output, input;
    CompleteTree(Node curr, Node parent, Node sibling, boolean isLeftChild, int[] output, int[] input) { this.curr = curr; this.parent = parent; this.sibling = sibling; this.isLeftChild = isLeftChild; this.output = output; this.input = input; }
    protected void compute() {
      if (parent == null) curr.sumLeft = 0;
      else if (isLeftChild) curr.sumLeft = parent.sumLeft;
      else curr.sumLeft = parent.sumLeft + sibling.sum;
      if (curr.left != null && curr.right != null) {
        CompleteTree left = new CompleteTree(curr.left, curr, curr.right, true, output, input);
        left.fork();
        new CompleteTree(curr.right, curr, curr.left, false, output, input).compute();
        left.join();
      } else {
        output[curr.lo] = curr.sumLeft + input[curr.lo];
        for (int i = curr.lo + 1; i < curr.hi; i++) output[i] = output[i - 1] + input[i];
      }
    }
  }
  static Node lastRoot;
  static int[] prefix(int[] arr) {
    int[] out = new int[arr.length];
    lastRoot = POOL.invoke(new BuildTreeTask(0, arr.length, arr));
    POOL.invoke(new CompleteTree(lastRoot, null, null, false, out, arr));
    return out;
  }
  static String nodes(Node n) { return n == null ? "" : "[" + n.lo + "," + n.hi + "):" + n.sum + "/" + n.sumLeft + " " + nodes(n.left) + nodes(n.right); }
  static int[] pack(int[] arr, java.util.function.IntPredicate keep) {
    int[] map = new int[arr.length];
    for (int i = 0; i < arr.length; i++) map[i] = keep.test(arr[i]) ? 1 : 0;
    int[] pre = prefix(map);
    int[] out = new int[pre[pre.length - 1]];
    for (int i = 0; i < arr.length; i++) if (map[i] == 1) out[pre[i] - 1] = arr[i];
    return out;
  }

  public static void main(String[] args) throws Exception {
    out("quarters.8", quarters(new int[]{5, 8, 2, 9, 4, 1, 6, 3}));
    out("quarters.10", quarters(new int[]{3, 1, 4, 1, 5, 9, 2, 6, 5, 3}));
    for (int[] c : new int[][]{{8, 2}, {8, 3}, {16, 3}, {16, 2}}) for (boolean both : new boolean[]{true, false})
      out("dc." + c[0] + "." + c[1] + "." + (both ? "both" : "one"), dc(c[0], c[1], both));
    out("fj.s8", fj(new int[]{4, 2, 10, 0, 1, 5, 7, 8}, 2));
    out("fj.s8c1", fj(new int[]{4, 2, 10, 0, 1, 5, 7, 8}, 1));
    out("fj.p4", fj(new int[]{6, 1, 3, 8, 2, 7, 5, 4}, 2));
    out("fj.six1", fj(new int[]{21, 7, 6, 8, 17, 1}, 1));
    // Section 8's official solutions
    out("lt7.2", LessThan7.parallelLessThan7(new int[]{21, 7, 6, 8, 17, 1}, 2));
    out("lt7.1", LessThan7.parallelLessThan7(new int[]{21, 7, 6, 8, 17, 1}, 1));
    String[] strs = {"h", "ee", "llll", "llll", "oo", "llll"};
    out("cs.right", CountStrs.sequentialCountStrs(strs, 3, 6, "llll"));
    out("cs.total", CountStrs.parallelCountStrs(strs, 2, "llll"));
    int[] par = {2, 1, 4, 3};
    out("parity.left", Parity.sequentialParityTask(par, 0, 2));
    out("parity.right", Parity.sequentialParityTask(par, 2, 4));
    out("parity.whole", Parity.parallelParityTask(par, 2));
    out("parity.ex", Parity.parallelParityTask(new int[]{1, 7, 4, 3, 6}, 1));
    SecondSmallest.TwoSmallest a = SecondSmallest.sequentialSecondSmallest(new int[]{4, 9, 6}, 0, 3), b = SecondSmallest.sequentialSecondSmallest(new int[]{8, 5, 7}, 0, 3);
    out("ss.halves", a.smallest + "," + a.secondSmallest + " " + b.smallest + "," + b.secondSmallest);
    out("ss.whole", SecondSmallest.parallelSecondSmallest(new int[]{4, 9, 6, 8, 5, 7}, 3));
    out("ss.ex", SecondSmallest.parallelSecondSmallest(new int[]{5, 1, 7, 3, 2, 9}, 3));
    SecondSmallest.TwoSmallest c = SecondSmallest.sequentialSecondSmallest(new int[]{1, 3, 6, 4}, 0, 4);
    out("ss.qc", c.secondSmallest);
    int[] pm = {1, 7, 4, 3, 6}; PowMod.parallelPowMod(pm, 1, 2, 5); out("powmod", join(pm));
    // Lecture 19
    MAXSTART = Integer.MIN_VALUE; out("max.neg", POOL.invoke(new MaxTask(new int[]{-5, -2, -9}, 0, 3)));
    MAXSTART = 0; out("max.neg0", POOL.invoke(new MaxTask(new int[]{-5, -2, -9}, 0, 3)));
    for (int[] arr : new int[][]{{10, 16, 4, 18, 8, 2, 14, 9}, {3, 1, 4, 1, 5, 9, 2, 6}, {8, 9, 6, 3, 2, 5, 7, 4}, {10, 16, 5, 18, 8, 2, 14, 9}}) {
      out("prefix." + join(arr).replace(' ', '_'), join(prefix(arr)));
      out("tree." + join(arr).replace(' ', '_'), nodes(lastRoot).trim());
    }
    out("pack.lec", join(pack(new int[]{10, 16, 4, 18, 8, 2, 14, 9}, x -> x > 9)));
    out("pack.p19", join(pack(new int[]{7, 12, 3, 15, 9, 20, 1, 11}, x -> x > 10)));
    out("pack.s8", join(pack(new int[]{12, 5, -8, 34, 6, 10, 2, 7}, x -> x < 10)));
    out("mid", 3 + (6 - 3) / 2 + "," + (3 + 6) / 2);
    out("k3", 8 / 3);
    POOL.shutdown();
  }
}
