import java.util.*;

/**
 * Section 4's MutableIntSetImpl methods, as the section's solution writes them, on a representation (elems, size).
 *   java IntSetProbe verdicts    for each method and each representation (1: no RI, 2: no duplicates, 3: sorted),
 *                                runs the method on every array of length 0 to 4 over 0..3 (with every size the RI
 *                                allows) and every n in 0..4, and prints the representations it is correct for: it
 *                                meets its spec through the AF (the set of elems[0 .. size]) and keeps the RI
 *   java IntSetProbe runs        the single runs the pages state
 */
public class IntSetProbe {
    int[] elems; int size;
    IntSetProbe(int[] e, int s) { elems = e.clone(); size = s; }

    boolean containsBinary(int n) {
        return Arrays.binarySearch(this.elems, 0, this.size, n) >= 0;
    }
    boolean containsLoop(int n) {
        for (int i = 0; i < this.size; i++) {
            if (this.elems[i] == n)
                return true;
        }
        return false;
    }
    void add(int n) {
        if (!this.containsLoop(n)) {
            if (size >= this.elems.length) {
                int[] temp = new int[size * 2 + 1];
                for (int i = 0; i < this.elems.length; i++) {
                    temp[i] = this.elems[i];
                }
                this.elems = temp;
            }
            this.elems[size] = n;
            size++;
        }
    }
    boolean remove(int n) {
        for (int i = 0; i < size; i++) {
            if (this.elems[i] == n) {
                size--;
                for (int j = i; j < size; j++) {
                    this.elems[j] = this.elems[j + 1];
                }
                return true;
            }
        }
        return false;
    }

    Set<Integer> af() { Set<Integer> s = new TreeSet<>(); for (int i = 0; i < size; i++) s.add(elems[i]); return s; }
    boolean ri(int rep) {
        if (size < 0 || size > elems.length) return false;
        if (rep == 2) { Set<Integer> s = new HashSet<>(); for (int i = 0; i < size; i++) if (!s.add(elems[i])) return false; }
        if (rep == 3) for (int i = 1; i < size; i++) if (elems[i - 1] > elems[i]) return false;
        return true;
    }

    static List<int[]> arrays() {
        List<int[]> out = new ArrayList<>();
        for (int len = 0; len <= 4; len++) {
            int total = (int) Math.pow(4, len);
            for (int k = 0; k < total; k++) { int[] a = new int[len]; int x = k; for (int i = 0; i < len; i++) { a[i] = x % 4; x /= 4; } out.add(a); }
        }
        return out;
    }

    public static void main(String[] args) {
        if (args[0].equals("verdicts")) {
            for (String method : new String[] { "containsBinary", "containsLoop", "add", "remove" }) {
                StringJoiner ok = new StringJoiner(",");
                for (int rep = 1; rep <= 3; rep++) {
                    boolean good = true;
                    for (int[] a : arrays()) for (int size = 0; size <= a.length; size++) for (int n = 0; n <= 4; n++) {
                        IntSetProbe s = new IntSetProbe(a, size);
                        if (!s.ri(rep)) continue;
                        Set<Integer> before = s.af();
                        boolean right;
                        switch (method) {
                            case "containsBinary": right = s.containsBinary(n) == before.contains(n); break;
                            case "containsLoop": right = s.containsLoop(n) == before.contains(n); break;
                            case "add": { s.add(n); Set<Integer> want = new TreeSet<>(before); want.add(n); right = s.af().equals(want) && s.ri(rep); break; }
                            default: { boolean r = s.remove(n); Set<Integer> want = new TreeSet<>(before); want.remove(n); right = r == before.contains(n) && s.af().equals(want) && s.ri(rep); }
                        }
                        if (!right) good = false;
                    }
                    if (good) ok.add(String.valueOf(rep));
                }
                System.out.println(method + " " + ok);
            }
        } else {
            System.out.println("binary [2, 3, 1] contains(1) " + new IntSetProbe(new int[] {2, 3, 1}, 3).containsBinary(1));
            System.out.println("binary [3, 1, 2] contains(3) " + new IntSetProbe(new int[] {3, 1, 2}, 3).containsBinary(3));
            IntSetProbe r = new IntSetProbe(new int[] {4, 4, 6}, 3); r.remove(4);
            System.out.println("remove(4) on [4, 4, 6] leaves 4 " + r.af().contains(4));
            IntSetProbe e = new IntSetProbe(new int[] {1, 2, 3}, 3); int[] a = e.elems; a[0] = 9;
            System.out.println("exposed ri " + e.ri(3) + " contains(9) " + e.containsBinary(9) + " af " + e.af());
            IntSetProbe s = new IntSetProbe(new int[] {2, 3, 0, 0}, 2); s.add(1);
            System.out.println("add(1) to [2, 3] sorted " + s.ri(3) + " " + Arrays.toString(Arrays.copyOf(s.elems, s.size)));
            System.out.println("ri2 [4, 1, 4, 0] size 3 " + new IntSetProbe(new int[] {4, 1, 4, 0}, 3).ri(2) + " size 2 " + new IntSetProbe(new int[] {4, 1, 4, 0}, 2).ri(2));
        }
    }
}
