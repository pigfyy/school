import java.util.*;

public class ChainTree {
    public static void main(String[] args) {
        Expr e = new Add(new Mul(new Num(2), new Var("x")), new Num(1));
        System.out.println(Chain.show(e));
        System.out.println(Chain.eval(e, Map.of("x", 5)));
    }
}
