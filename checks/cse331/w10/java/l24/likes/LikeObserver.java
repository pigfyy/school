public interface LikeObserver {
    /** Called after each change to likes. */
    void changed(Likes likes);
}
