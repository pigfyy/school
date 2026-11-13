/** An immutable span of time. The class counts the objects it has made. */
public class CountedDuration extends Duration {
    // How many CountedDurations have been made: a fact about the
    // class, not part of any object's abstract value.
    private static int created = 0;

    /**
     * @requires 0 <= min and 0 <= sec
     * @effects makes the span of min minutes and sec seconds
     */
    public CountedDuration(int min, int sec) {
        super(min, sec);
        created++;
    }

    /** @return how many CountedDurations have been made */
    public static int created() {
        return created;
    }

    public static void main(String[] args) {
        Duration d = new Duration(5, 10);
        CountedDuration cd = new CountedDuration(5, 10);
        System.out.println("d.equals(cd): " + d.equals(cd));
        System.out.println("cd.equals(d): " + cd.equals(d));
        System.out.println("CountedDuration.created(): " + created());
    }
}
