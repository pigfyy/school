public class Email implements LikeObserver {
    public void changed(Likes likes) {
        System.out.println("email: like #" + likes.count());
    }
}
