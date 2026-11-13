import java.util.*;

/*
 * Lecture 16's first program: one FasterQueue and one LinkedQueue,
 * then four lines about the pair. The notes number its class from
 * line 21; this site's copy fills the lines above with this comment.
 */













public class Queues {
    public static void main(String[] args) {
        // A FasterQueue: ada, bob, and eve join, and ada is served.
        HelpQueue q1 = new FasterQueue();
        q1.join("ada");
        q1.join("bob");
        q1.join("eve");
        q1.next();

        // A LinkedQueue: bob and eve join.
        HelpQueue q2 = new LinkedQueue();
        q2.join("bob");
        q2.join("eve");

        // Who is waiting in each?
        System.out.println("q1.waiting(): " + q1.waiting());
        System.out.println("q2.waiting(): " + q2.waiting());

        // Are the two queues the same?
        System.out.println("q1 == q2: " + (q1 == q2));
        System.out.println("q1.equals(q2): " + q1.equals(q2));
    }
}
