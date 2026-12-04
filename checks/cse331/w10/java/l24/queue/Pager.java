import java.util.*;

public class Pager implements QueueObserver {
    private String front = null;

    public void changed(HelpQueue queue) {
        List<String> waiting = queue.waiting();
        if (!waiting.isEmpty() && !waiting.get(0).equals(front)) {
            front = waiting.get(0);
            System.out.println("pager: " + front + ", you're next");
        }
    }
}
