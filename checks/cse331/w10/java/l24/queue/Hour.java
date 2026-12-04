public class Hour {
    public static void main(String[] args) {
        ObservedQueue queue = new ObservedQueue(new ListQueue());
        queue.register(new Screen());
        HelpQueue door = queue;
        // The pager is registered after the door got its queue.
        queue.register(new Pager());
        door.join("ada");
        door.join("bob");
        queue.next();
    }
}
