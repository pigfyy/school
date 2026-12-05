import java.util.*;

public class Inbox implements Iterable<String>, Iterator<String> {
    private List<String> unread = new ArrayList<String>();

    public void add(String message) {
        unread.add(message);
    }

    public int size() {
        return unread.size();
    }

    /** Reads the oldest message, which takes it out. */
    public String next() {
        return unread.remove(0);
    }

    public boolean hasNext() {
        return !unread.isEmpty();
    }

    public Iterator<String> iterator() {
        return this;
    }
}
