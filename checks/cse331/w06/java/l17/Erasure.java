import java.util.*;

/*
 * Lecture 17's look at two queues while the program runs. Queue and
 * ListQueue are GenericQueue.java's. The notes show lines 20 to 28
 * without the class's indentation.
 */











public class Erasure {
    public static void main(String[] args) {
        Queue<String> names = new ListQueue<String>();
        Queue<Integer> tickets = new ListQueue<Integer>();
        System.out.println("names:   " + names.getClass());
        System.out.println("tickets: " + tickets.getClass());

        Object o = tickets;
        System.out.println("Queue<?>: " + (o instanceof Queue<?>));
    }
}
