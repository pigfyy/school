/** An immutable span of time, a whole number of nanoseconds long. */
public class NanoDuration {
    private final Duration whole;
    private final int nano;
    // RI: 0 <= nano < 1_000_000_000
    // AF(this) = the span of
    //     1_000_000_000 * whole.seconds() + nano nanoseconds

    /**
     * @requires 0 <= min, 0 <= sec, and 0 <= nano < 1_000_000_000
     * @effects makes the span of min minutes, sec seconds, and nano
     *     nanoseconds
     */
    public NanoDuration(int min, int sec, int nano) {
        this.whole = new Duration(min, sec);
        this.nano = nano;
        checkRep();
    }

    private void checkRep() {
        if (nano < 0 || 1_000_000_000 <= nano) {
            throw new IllegalStateException("nano is out of range");
        }
    }

    /** @return the length of this span, in nanoseconds */
    public long nanos() {
        return 1_000_000_000L * whole.seconds() + nano;
    }

    /** @return whether o is a NanoDuration of the same length as this */
    @Override
    public boolean equals(Object o) {
        if (o instanceof NanoDuration n) {
            return nanos() == n.nanos();
        }
        return false;
    }

    @Override
    public int hashCode() {
        return Long.hashCode(nanos());
    }

    public static void main(String[] args) {
        Duration d = new Duration(5, 10);
        NanoDuration nd = new NanoDuration(5, 10, 15);
        System.out.println("d.equals(nd): " + d.equals(nd));
        System.out.println("nd.equals(d): " + nd.equals(d));
    }
}
