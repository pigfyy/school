import java.util.*;

public class ScreenQueue implements HelpQueue {
    private HelpQueue inner;

    public ScreenQueue(HelpQueue inner) {
        this.inner = inner;
    }

    public int size() {
        return inner.size();
    }

    public void join(String netid) {
        inner.join(netid);
        System.out.println("screen: " + inner.waiting());
    }

    public String next() {
        String netid = inner.next();
        System.out.println("screen: " + inner.waiting());
        return netid;
    }

    public List<String> waiting() {
        return inner.waiting();
    }
}
