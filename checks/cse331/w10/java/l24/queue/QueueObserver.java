public interface QueueObserver {
    /** Called after each change to queue. */
    void changed(HelpQueue queue);
}
