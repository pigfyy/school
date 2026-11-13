/*
 * Lecture 14's IndexOf.java, rebuilt for checking. The lecture prints
 * lines 16 to 18, 20 to 28, 31 to 65 and 79 to 88; those lines are
 * here word for word, at the same numbers. The rest (this comment,
 * the class lines, and Scan, which the lecture describes but doesn't
 * print) is filled in so that the file compiles and prints what the
 * lecture's run prints.
 *
 * Two pairs of interfaces for one method, indexOf, and a client,
 * contains, written against Finder.
 *
 *
 *
 */
public class IndexOf {
    public static boolean contains(Finder finder, int[] a, int x) {
        return finder.indexOf(a, x) != -1;
    }

    public static void main(String[] args) {
        int[] a = {5, 3, 8, 3};
        Finder scan = new Scan();
        System.out.println("3 in a: " + contains(scan, a, 3));
        System.out.println("7 in a: " + contains(scan, a, 7));
        Finder assuming = new ScanAssuming();
        System.out.println("3 in a: " + contains(assuming, a, 3));
        System.out.println("7 in a: " + contains(assuming, a, 7));
    }
}

/** Finds a value known to be in an array. */
interface Any {
    /**
     * @requires x occurs in a
     * @return an index i such that a[i] == x
     */
    int indexOf(int[] a, int x);
}

/** Finds the first occurrence of a value known to be in an array. */
interface First extends Any {
    /**
     * @requires x occurs in a
     * @return the smallest index i such that a[i] == x
     */
    int indexOf(int[] a, int x);
}

/** Finds a value in an array, if it is there. */
interface Finder {
    /**
     * @return the smallest index i such that a[i] == x, or -1 if x
     *     does not occur in a
     */
    int indexOf(int[] a, int x);
}

/** Finds a value known to be in an array. */
interface PresentFinder extends Finder {
    /**
     * @requires x occurs in a
     * @return the smallest index i such that a[i] == x
     */
    int indexOf(int[] a, int x);
}

/** A Finder that scans for the value, and stops at the end. */
class Scan implements Finder {
    public int indexOf(int[] a, int x) {
        for (int i = 0; i < a.length; i++) {
            if (a[i] == x) {
                return i;
            }
        }
        return -1;
    }
}

/** A PresentFinder that scans until it finds the value. */
class ScanAssuming implements PresentFinder {
    public int indexOf(int[] a, int x) {
        int i = 0;
        while (a[i] != x) {
            i = i + 1;
        }
        return i;
    }
}
