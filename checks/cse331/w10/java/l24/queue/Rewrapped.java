public class Rewrapped {
    public static void main(String[] args) {
        HelpQueue queue = new ScreenQueue(new ListQueue());
        HelpQueue door = queue;
        // The pager is turned on after the door got its queue.
        queue = new PagerQueue(queue);
        door.join("ada");
        door.join("bob");
        queue.next();
    }
}
