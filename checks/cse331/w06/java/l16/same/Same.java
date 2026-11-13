import java.util.Arrays;

/** Lecture 16's exercise 1: whether two arrays are one array, without == between them. */
public class Same {
    /**
     * @requires a and b each have at least one element
     * @return whether a and b are the same array
     */
    static boolean same(int[] a, int[] b) {
        int saved = a[0];
        a[0] = b[0] + 1;
        boolean same = b[0] == a[0];
        a[0] = saved;
        return same;
    }

    public static void main(String[] args) {
        int[] a = {1, 2, 3};
        int[] b = a;
        int[] c = {1, 2, 3};
        System.out.println("same(a, b): " + same(a, b));
        System.out.println("same(a, c): " + same(a, c));
        System.out.println("a[0]: " + a[0]);
        System.out.println("a.equals(c): " + a.equals(c));
        System.out.println("Arrays.equals(a, c): " + Arrays.equals(a, c));
    }
}
