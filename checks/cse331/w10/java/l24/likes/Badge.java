public class Badge implements LikeObserver {
    public void changed(Likes likes) {
        System.out.println("badge: " + likes.count());
    }
}
