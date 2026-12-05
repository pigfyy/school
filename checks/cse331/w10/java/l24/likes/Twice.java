public class Twice {
    public static void main(String[] args) {
        ObservedLikes likes = new ObservedLikes();
        likes.register(new Badge());
        likes.like();
        likes.like();
    }
}
