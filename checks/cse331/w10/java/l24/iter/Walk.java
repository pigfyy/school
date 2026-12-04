public class Walk {
    public static void main(String[] args) {
        WalkQueue queue = new WalkQueue();
        queue.join("ada");
        queue.join("bob");
        for (String netid : queue) {
            System.out.println("waiting: " + netid);
        }
        System.out.println(queue.size() + " waiting");
    }
}
