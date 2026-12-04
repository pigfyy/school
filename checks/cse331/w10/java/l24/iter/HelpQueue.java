import java.util.*;

public interface HelpQueue {
    int size();
    void join(String netid);
    String next();
    List<String> waiting();
}
