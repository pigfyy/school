public class BasicLikes implements Likes {
    private int count = 0;

    public void like() {
        count++;
    }

    public int count() {
        return count;
    }
}
