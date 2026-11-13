import java.util.*;

/*
 * Lecture 17's exercise 2: max, bounded by Comparable. The notes
 * show lines 23 to 36 without the class's indentation.
 */


public class Max {
    public static void main(String[] args) {
        List<String> names = new ArrayList<String>();
        names.add("eve");
        names.add("ada");
        names.add("bob");
        List<Integer> tickets = new ArrayList<Integer>();
        tickets.add(41);
        tickets.add(7);
        tickets.add(42);
        System.out.println("max(names): " + max(names));
        System.out.println("max(tickets): " + max(tickets));
    }

    /**
     * @requires list is not empty
     * @return an element of list that compareTo puts no other
     *     element of list above
     */
    public static <T extends Comparable<T>> T max(List<T> list) {
        T best = list.get(0);
        for (T t : list) {
            if (t.compareTo(best) > 0) {
                best = t;
            }
        }
        return best;
    }
}
