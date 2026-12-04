public class Look {
    public static void main(String[] args) {
        SelfQueue queue = new SelfQueue();
        queue.join("ada");
        queue.join("bob");
        for (String netid : queue) {
            System.out.println("waiting: " + netid);
        }
        System.out.println(queue.size() + " waiting");
    }
}
