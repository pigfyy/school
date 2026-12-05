public class Button {
    private Likes likes;

    public Button(Likes likes) {
        this.likes = likes;
    }

    public void click() {
        likes.like();
    }
}
