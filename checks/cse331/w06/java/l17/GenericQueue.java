import java.util.*;

/*
 * Lecture 17's queue with a type parameter, and its client. The
 * notes show lines 18 to 36 without the class's indentation, and
 * lines 39 to 93.
 */









public class GenericQueue {
    public static void main(String[] args) {
        // The queue for office hours. Every element is a NetID.
        Queue<String> queue = new ListQueue<String>();
        queue.join("ada");
        queue.join("eve");

        // Later: help each student in turn.
        while (queue.size() > 0) {
            String netid = queue.next();
            System.out.println("now helping " + netid);
        }

        // The same class again, for a queue of ticket numbers.
        Queue<Integer> tickets = new ListQueue<Integer>();
        tickets.join(41);
        tickets.join(42);
        int ticket = tickets.next();
        System.out.println("now serving ticket " + ticket);
    }
}

/**
 * A queue: the elements waiting, in the order they joined. An
 * element is in the queue at most once.
 */
interface Queue<E> {
    /** @return the number of elements waiting */
    int size();

    /**
     * @modifies this
     * @effects adds e at the back of the queue
     * @throws IllegalArgumentException if e is already in the queue,
     *     and leaves the queue unchanged
     */
    void join(E e);

    /**
     * @modifies this
     * @effects removes the element at the front of the queue
     * @return the element removed
     * @throws NoSuchElementException if the queue is empty
     */
    E next();

    /** @return the elements waiting, front first, in a new list */
    List<E> waiting();
}

/** A queue kept as one list of the elements in it. */
class ListQueue<E> implements Queue<E> {
    private List<E> queue = new ArrayList<E>();

    public int size() {
        return queue.size();
    }

    public void join(E e) {
        if (queue.contains(e)) {
            throw new IllegalArgumentException(e + " is in the queue");
        }
        queue.add(e);
    }

    public E next() {
        if (queue.isEmpty()) {
            throw new NoSuchElementException("the queue is empty");
        }
        return queue.remove(0);
    }

    public List<E> waiting() {
        // A copy, so that a client cannot change the queue through it.
        return new ArrayList<E>(queue);
    }
}
