import java.util.*;

public class WalkQueue implements HelpQueue, Iterable<String> {
    private List<String> queue = new ArrayList<String>();

    public int size() {
        return queue.size();
    }

    public void join(String netid) {
        queue.add(netid);
    }

    public String next() {
        return queue.remove(0);
    }

    public List<String> waiting() {
        return new ArrayList<String>(queue);
    }

    public Iterator<String> iterator() {
        // Read-only, so no client can change the queue through it.
        return Collections.unmodifiableList(queue).iterator();
    }
}
