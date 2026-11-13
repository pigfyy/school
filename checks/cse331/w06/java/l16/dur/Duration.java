import java.util.HashSet;
import java.util.Set;

/** An immutable span of time, a whole number of seconds long. */
public class Duration {
    private final int min;
    private final int sec;
    // RI: 0 <= min and 0 <= sec
    // AF(this) = the span of 60 * min + sec seconds

    /**
     * @requires 0 <= min and 0 <= sec
     * @effects makes the span of min minutes and sec seconds
     */
    public Duration(int min, int sec) {
        this.min = min;
        this.sec = sec;
        checkRep();
    }

    private void checkRep() {
        if (min < 0 || sec < 0) {
            throw new IllegalStateException("a part is negative");
        }
    }

    /** @return the length of this span, in seconds */
    public int seconds() {
        return 60 * min + sec;
    }

    /** @return whether o is a Duration of the same length as this */
    @Override
    public boolean equals(Object o) {
        if (o instanceof Duration d) {
            return seconds() == d.seconds();
        }
        return false;
    }

    @Override
    public int hashCode() {
        return seconds();
    }

    public static void main(String[] args) {
        Duration d1 = new Duration(1, 39);
        Duration d2 = new Duration(0, 99);
        Object o = d2;
        Set<Duration> set = new HashSet<Duration>();
        set.add(d1);
        System.out.println("d1 == d2: " + (d1 == d2));
        System.out.println("d1.equals(d2): " + d1.equals(d2));
        System.out.println("d1.equals(o): " + d1.equals(o));
        System.out.println("set.contains(d2): " + set.contains(d2));
    }
}
