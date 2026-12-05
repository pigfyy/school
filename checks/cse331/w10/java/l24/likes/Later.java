public class Later {
    public static void main(String[] args) {
        Likes likes = new BasicLikes();
        Button button = new Button(likes);
        // later: email the author on each like
        likes = new EmailLikes(likes);
        button.click();
        System.out.println("likes: " + likes.count());
    }
}
