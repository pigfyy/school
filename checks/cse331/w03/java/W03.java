import java.util.*;

/**
 * The methods of Section 2 and Lectures 7 and 8 as the site shows them (site/cse331/w03/sim.js SRC, word for word),
 * the changed copies, and two of Lecture 6's exercises. main reads one call per line ("sum 3,4,5"; "-" is the empty
 * array) and prints one line: the result, or the exception's class name. Compile with -g so Tracer can read locals.
 */
public class W03 {
    static long seconds(int h, int m, int s) {
        long t = h;
        t = t * 60 + m;
        t = t * 60 + s;
        return t;
    }

    static int abs(int n) {
        if (n < 0) {
            n = -n;
        }
        return n;
    }

    static int min(int a, int b) {
        int r = a;
        if (a <= b) {
            r = a;
        }
        return r;
    }

    static int minRepaired(int a, int b) {
        int r = a;
        if (a <= b) {
            r = a;
        } else {
            r = b;
        }
        return r;
    }

    static int quadrant(int x, int y) {
        int q = 1;
        if (x < 0) {
            q = 2;
        }
        if (y < 0) {
            q = q + 1;
        }
        return q;
    }

    static class Changed {
        static int compare(int a, int b) {
            if (a <= b) {
                return -1;
            }
            if (a == b) {
                return 0;
            }
            return 1;
        }
    }

    static int removeValue(int[] a, int n, int x) {
        int w = 0;
        for (int r = 0; r < n; r++) {
            if (a[r] != x) {
                a[w] = a[r];
                w++;
            }
        }
        return w;
    }

    static long sum(int[] a) {
        long s = 0;
        int i = 0;
        while (i < a.length) {
            s = s + a[i];
            i = i + 1;
        }
        return s;
    }

    static class WrongExit {
        static long sum(int[] a) {
            long s = 0;
            int i = 0;
            while (i < a.length - 1) {
                s = s + a[i];
                i = i + 1;
            }
            return s;
        }
    }

    static class WrongStart {
        static long sum(int[] a) {
            long s = 0;
            int i = 1;
            while (i < a.length) {
                s = s + a[i];
                i = i + 1;
            }
            return s;
        }
    }

    static class Swapped {
        static long sum(int[] a) {
            long s = 0;
            int i = 0;
            while (i < a.length) {
                i = i + 1;
                s = s + a[i];
            }
            return s;
        }
    }

    static long sumTo(int n) {
        long s = 0;
        int i = 0;
        while (i < n) {
            i = i + 1;
            s = s + i;
        }
        return s;
    }

    static class SumToSwapped {
        static long sumTo(int n) {
            long s = 0;
            int i = 0;
            while (i < n) {
                s = s + i;
                i = i + 1;
            }
            return s;
        }
    }

    static int quotient(int x, int y) {
        int q = 0;
        int r = x;
        while (y <= r) {
            q = q + 1;
            r = r - y;
        }
        return q;
    }


    static long factorial(int n) {
        long f = 1;
        int i = 0;
        while (i != n) {
            i = i + 1;
            f = f * i;
        }
        return f;
    }

    static int find(int[] a, int x) {
        int i = 0;
        while (i < a.length) {
            if (a[i] == x) {
                return i;
            }
            i = i + 1;
        }
        return -1;
    }

    // Section 2, Task 3: Sum's main before it is split into helpers
    static class SumMain {
        public static void main(String[] args) {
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
        }
    }

    // Section 2, Task 1: the buggy arraySum of the practice page
    public static int arraySumBuggy(int[] arr) {
        int sum = arr[0];
        for (int i = 0; i < arr.length; i++) {
            sum += arr[i];
        }
        return sum;
    }

    // Lecture 6, exercise 2: add with Math.addExact, as the exercise first writes it, on a stack of two numbers
    static String overflowAdd(int first, int second) {
        List<Integer> items = new ArrayList<>(List.of(first, second));
        try {
            int b = items.remove(items.size() - 1); int a = items.remove(items.size() - 1);
            items.add(Math.addExact(a, b));
        } catch (ArithmeticException e) {
            // main prints a message and goes on
        }
        StringJoiner j = new StringJoiner(" ", "[", "]");
        for (int v : items) j.add(String.valueOf(v));
        return j.toString();
    }

    static int[] arr(String s) {
        if (s.equals("-")) return new int[0];
        return Arrays.stream(s.split(",")).mapToInt(Integer::parseInt).toArray();
    }
    static String show(int[] a) {
        StringJoiner j = new StringJoiner(", ", "{", "}");
        for (int v : a) j.add(String.valueOf(v));
        return j.toString();
    }

    static String call(String[] w) {
        int[] a;
        switch (w[0]) {
            case "seconds": return "" + seconds(Integer.parseInt(w[1]), Integer.parseInt(w[2]), Integer.parseInt(w[3]));
            case "abs": return "" + abs(Integer.parseInt(w[1]));
            case "min": return "" + min(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "minRepaired": return "" + minRepaired(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "quadrant": return "" + quadrant(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "compareChanged": return "" + Changed.compare(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "removeValue": a = arr(w[1]); int r = removeValue(a, Integer.parseInt(w[2]), Integer.parseInt(w[3])); return r + " " + show(a);
            // the section's test: three calls on one array, n = 0, 1, 2, x = 1
            case "removeSeq": {
                a = arr(w[1]);
                StringBuilder b = new StringBuilder();
                for (int n = 0; n <= 2; n++) b.append(removeValue(a, n, 1)).append(" ").append(show(a)).append(n < 2 ? "; " : "");
                return b.toString();
            }
            case "sum": return "" + sum(arr(w[1]));
            case "sumWrongExit": return "" + WrongExit.sum(arr(w[1]));
            case "sumWrongStart": return "" + WrongStart.sum(arr(w[1]));
            case "sumSwapped": return "" + Swapped.sum(arr(w[1]));
            case "sumTo": return "" + sumTo(Integer.parseInt(w[1]));
            case "sumToSwapped": return "" + SumToSwapped.sumTo(Integer.parseInt(w[1]));
            case "quotient": return "" + quotient(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "factorial": return "" + factorial(Integer.parseInt(w[1]));
            case "find": return "" + find(arr(w[1]), Integer.parseInt(w[2]));
            case "arraySumBuggy": return "" + arraySumBuggy(arr(w[1]));
            case "overflowAdd": return overflowAdd(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            default: return "unknown " + w[0];
        }
    }

    public static void main(String[] args) throws Exception {
        Scanner in = new Scanner(System.in);
        while (in.hasNextLine()) {
            String line = in.nextLine().trim();
            if (line.isEmpty()) continue;
            String out;
            try { out = call(line.split(" ")); } catch (RuntimeException e) { out = "throw " + e.getClass().getSimpleName(); }
            System.out.println(out);
        }
    }
}
