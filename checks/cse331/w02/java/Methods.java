import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.util.Arrays;

/**
 * The small methods of Section 1 and Lectures 4 and 5, as the site shows them. verify.mjs checks that each method
 * text in site/cse331/w02/methods-sim.js appears here word for word, then runs both on the same calls.
 * Reads one call per line on standard input ("pow 2 3", "indexOf 3,0,7 0 3 7") and prints one result per line.
 */
public class Methods {

    static class Impl1 {
        static int indexOf(int[] a, int lo, int hi, int x) {
            for (int i = lo; i < hi; i++) {
                if (a[i] == x) {
                    return i;
                }
            }
            return -1;
        }
    }

    static class Impl4 {
        static int indexOf(int[] a, int lo, int hi, int x) {
            for (int i = hi - 1; i >= lo; i--) {
                if (a[i] == x) {
                    return i;
                }
            }
            return -1;
        }
    }

    static class Late {
        static int indexOf(int[] a, int lo, int hi, int x) {
            for (int i = lo; i <= hi; i++) {
                if (a[i] == x) {
                    return i;
                }
            }
            return -1;
        }
    }

    static int countFront(int[] a, int x) {
        int c = 0;
        int i = Impl1.indexOf(a, 0, a.length, x);
        while (i != -1) {
            c++;
            i = Impl1.indexOf(a, i + 1, a.length, x);
        }
        return c;
    }

    static int countBack(int[] a, int x) {
        int c = 0;
        int i = Impl4.indexOf(a, 0, a.length, x);
        while (i != -1) {
            c++;
            i = Impl4.indexOf(a, i + 1, a.length, x);
        }
        return c;
    }

    static final boolean[] SMALL = smallPrimes();

    static boolean[] smallPrimes() {
        boolean[] t = new boolean[100];
        for (int n = 2; n < 100; n++) {
            t[n] = true;
            for (int k = 2; k * k <= n; k++) {
                if (n % k == 0) {
                    t[n] = false;
                }
            }
        }
        return t;
    }

    static boolean isPrime(int n) {
        if (n < 100) {
            return SMALL[n];
        }
        for (int k = 2; k * k < n; k++) {
            if (n % k == 0) {
                return false;
            }
        }
        return true;
    }

    static int min(int a, int b) {
        int r = a;
        if (a <= b) {
            r = a;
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

    static int pow(int b, int n) {
        int r = 1;
        for (int i = 0; i < n; i++) {
            r = b;
        }
        return r;
    }

    static int powRec(int b, int n) {
        if (n == 0) {
            return 1;
        }
        powRec(b, n - 1);
        return b;
    }

    static int sumUpTo(int n) {
        int s = 0;
        for (int i = 1; i <= n; i++) {
            s += i;
        }
        return s;
    }

    static class Remove1 {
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
    }

    static class Remove2 {
        static int removeValue(int[] a, int n, int x) {
            for (int i = 0; i < n; i++) {
                if (a[i] == x) {
                    for (int k = i; k < n - 1; k++) {
                        a[k] = a[k + 1];
                    }
                    return n - 1;
                }
            }
            return n;
        }
    }

    static class Remove3 {
        static int removeValue(int[] a, int n, int x) {
            for (int i = n - 1; i >= 0; i--) {
                if (a[i] == x) {
                    for (int k = i; k < n - 1; k++) {
                        a[k] = a[k + 1];
                    }
                    return n - 1;
                }
            }
            return n;
        }
    }

    static class Remove4 {
        static int removeValue(int[] a, int n, int x) {
            for (int i = 0; i < n; i++) {
                if (a[i] == x) {
                    a[i] = a[n - 1];
                    return n - 1;
                }
            }
            return n;
        }
    }

    static int[] arr(String s) {
        if (s.equals("-")) return new int[0];
        return Arrays.stream(s.split(",")).mapToInt(Integer::parseInt).toArray();
    }

    static String show(int[] a) {
        StringBuilder sb = new StringBuilder("{");
        for (int i = 0; i < a.length; i++) sb.append(i == 0 ? "" : ",").append(a[i]);
        return sb.append("}").toString();
    }

    static String call(String[] w) {
        int[] a;
        int r;
        switch (w[0]) {
            case "indexOf1": return "" + Impl1.indexOf(arr(w[1]), Integer.parseInt(w[2]), Integer.parseInt(w[3]), Integer.parseInt(w[4]));
            case "indexOf4": return "" + Impl4.indexOf(arr(w[1]), Integer.parseInt(w[2]), Integer.parseInt(w[3]), Integer.parseInt(w[4]));
            case "indexOfLate": return "" + Late.indexOf(arr(w[1]), Integer.parseInt(w[2]), Integer.parseInt(w[3]), Integer.parseInt(w[4]));
            case "countFront": return "" + countFront(arr(w[1]), Integer.parseInt(w[2]));
            case "countBack": return "" + countBack(arr(w[1]), Integer.parseInt(w[2]));
            case "isPrime": return "" + isPrime(Integer.parseInt(w[1]));
            case "min": return "" + min(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "quadrant": return "" + quadrant(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "pow": return "" + pow(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "powRec": return "" + powRec(Integer.parseInt(w[1]), Integer.parseInt(w[2]));
            case "sumUpTo": return "" + sumUpTo(Integer.parseInt(w[1]));
            case "removeValue1": a = arr(w[1]); r = Remove1.removeValue(a, Integer.parseInt(w[2]), Integer.parseInt(w[3])); return r + " " + show(a);
            case "removeValue2": a = arr(w[1]); r = Remove2.removeValue(a, Integer.parseInt(w[2]), Integer.parseInt(w[3])); return r + " " + show(a);
            case "removeValue3": a = arr(w[1]); r = Remove3.removeValue(a, Integer.parseInt(w[2]), Integer.parseInt(w[3])); return r + " " + show(a);
            case "removeValue4": a = arr(w[1]); r = Remove4.removeValue(a, Integer.parseInt(w[2]), Integer.parseInt(w[3])); return r + " " + show(a);
            default: return "unknown " + w[0];
        }
    }

    public static void main(String[] args) throws Exception {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        StringBuilder out = new StringBuilder();
        for (String line; (line = in.readLine()) != null; ) {
            if (line.isBlank()) continue;
            try {
                out.append(call(line.trim().split(" "))).append('\n');
            } catch (RuntimeException e) {
                out.append("throw ").append(e.getClass().getSimpleName()).append('\n');
            }
        }
        System.out.print(out);
    }
}
