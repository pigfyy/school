import java.util.*;

public class ObservedLikes implements Likes {
    private int count = 0;
    private List<LikeObserver> observers = new ArrayList<LikeObserver>();

    /**
     * @modifies this
     * @effects o is told of each change from now on
     */
    public void register(LikeObserver o) {
        observers.add(o);
    }

    public void like() {
        count++;
        for (LikeObserver o : observers) {
            o.changed(this);
        }
    }

    public int count() {
        return count;
    }
}
