import java.util.HashSet;
import java.util.Set;

/*
 * Lecture 16's program about the two queues, once LinkedQueue and
 * FasterQueue write equals and hashCode. The notes number its class
 * from line 23; this site's copy fills the lines above with this
 * comment.
 */













public class EqualQueues {
    public static void main(String[] args) {
        // The same two queues as before: ada, bob, and eve join q1
        // and ada is served; bob and eve join q2.
        HelpQueue q1 = new FasterQueue();
        q1.join("ada");
        q1.join("bob");
        q1.join("eve");
        q1.next();
        HelpQueue q2 = new LinkedQueue();
        q2.join("bob");
        q2.join("eve");

        // Does each say it equals the other?
        System.out.println("q1.equals(q2): " + q1.equals(q2));
        System.out.println("q2.equals(q1): " + q2.equals(q1));

        // Does a set holding q2 find q1?
        Set<HelpQueue> set = new HashSet<HelpQueue>();
        set.add(q2);
        System.out.println("set.contains(q1): " + set.contains(q1));

        // Then dan joins q2. Are the two still equal, and does the
        // set still find q2?
        q2.join("dan");
        System.out.println("q1.equals(q2): " + q1.equals(q2));
        System.out.println("set.contains(q2): " + set.contains(q2));
    }
}
