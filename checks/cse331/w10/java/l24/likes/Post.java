public class Post {
    public static void main(String[] args) {
        ObservedLikes likes = new ObservedLikes();
        likes.register(new Badge());
        Button button = new Button(likes);
        // later: email the author on each like
        likes.register(new Email());
        button.click();
    }
}
