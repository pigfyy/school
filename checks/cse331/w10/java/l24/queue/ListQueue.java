import java.util.*;

public class ListQueue implements HelpQueue {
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
}
