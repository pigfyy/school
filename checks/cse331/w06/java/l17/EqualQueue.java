import java.util.*;

/*
 * Lecture 17's exercise 5: ListQueue<E> with Lecture 16's equals and
 * hashCode. The notes show lines 17 to 29 and 96 to 107.
 */









public class EqualQueue {
    public static void main(String[] args) {
        Queue<String> names = new ListQueue<String>();
        Queue<Integer> tickets = new ListQueue<Integer>();
        System.out.println("both empty: " + names.equals(tickets));

        names.join("ada");
        tickets.join(41);
        System.out.println("ada and 41: " + names.equals(tickets));

        Queue<String> more = new ListQueue<String>();
        more.join("ada");
        System.out.println("ada and ada: " + names.equals(more));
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

    /**
     * @return whether o is a Queue with the same elements waiting,
     *     in the same order
     */
    boolean equals(Object o);

    /** @return the hash code of the list waiting returns */
    int hashCode();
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

    @Override
    public boolean equals(Object o) {
        if (o instanceof Queue<?> q) {
            return waiting().equals(q.waiting());
        }
        return false;
    }

    @Override
    public int hashCode() {
        return waiting().hashCode();
    }
}
