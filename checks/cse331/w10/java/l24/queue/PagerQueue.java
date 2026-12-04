import java.util.*;

public class PagerQueue implements HelpQueue {
    private HelpQueue inner;
    private String front = null;

    public PagerQueue(HelpQueue inner) {
        this.inner = inner;
    }

    private void page() {
        List<String> waiting = inner.waiting();
        if (!waiting.isEmpty() && !waiting.get(0).equals(front)) {
            front = waiting.get(0);
            System.out.println("pager: " + front + ", you're next");
        }
    }

    public int size() {
        return inner.size();
    }

    public void join(String netid) {
        inner.join(netid);
        page();
    }

    public String next() {
        String netid = inner.next();
        page();
        return netid;
    }

    public List<String> waiting() {
        return inner.waiting();
    }
}
