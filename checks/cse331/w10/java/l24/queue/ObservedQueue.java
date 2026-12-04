import java.util.*;

public class ObservedQueue implements HelpQueue {
    private HelpQueue inner;
    private List<QueueObserver> observers =
        new ArrayList<QueueObserver>();

    public ObservedQueue(HelpQueue inner) {
        this.inner = inner;
    }

    public void register(QueueObserver o) {
        observers.add(o);
    }

    private void tell() {
        for (QueueObserver o : observers) {
            o.changed(this);
        }
    }

    public int size() {
        return inner.size();
    }

    public void join(String netid) {
        inner.join(netid);
        tell();
    }

    public String next() {
        String netid = inner.next();
        tell();
        return netid;
    }

    public List<String> waiting() {
        return inner.waiting();
    }
}
