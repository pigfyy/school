import java.util.*;

/*
 * Lecture 17's queue of Objects, and an office hours client that
 * joins a number by mistake. The notes show lines 20 to 57, without
 * the class's indentation.
 */











public class ObjectQueue {
    public static void main(String[] args) {
        // The queue for office hours. Every element is a NetID.
        ObjectQueue queue = new ObjectQueue();
        queue.join("ada");
        queue.join(1234567);
        queue.join("eve");

        // Later: help each student in turn.
        while (queue.size() > 0) {
            String netid = (String) queue.next();
            System.out.println("now helping " + netid);
        }
    }

    private List<Object> queue = new ArrayList<Object>();

    public int size() {
        return queue.size();
    }

    public void join(Object o) {
        if (queue.contains(o)) {
            throw new IllegalArgumentException(o + " is in the queue");
        }
        queue.add(o);
    }

    public Object next() {
        if (queue.isEmpty()) {
            throw new NoSuchElementException("the queue is empty");
        }
        return queue.remove(0);
    }

    public List<Object> waiting() {
        // A copy, so that a client cannot change the queue through it.
        return new ArrayList<Object>(queue);
    }
}
