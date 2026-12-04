public class Screen implements QueueObserver {
    public void changed(HelpQueue queue) {
        System.out.println("screen: " + queue.waiting());
    }
}
