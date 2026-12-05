public class EmailLikes implements Likes {
    private Likes inner;

    public EmailLikes(Likes inner) {
        this.inner = inner;
    }

    public void like() {
        inner.like();
        System.out.println("email: like #" + inner.count());
    }

    public int count() {
        return inner.count();
    }
}
