import java.util.*;

public class Tree {
    public static void main(String[] args) {
        Expr e = new Add(new Mul(new Num(2), new Var("x")), new Num(1));
        System.out.println(e.accept(new Show()));
        System.out.println(e.accept(new Eval(Map.of("x", 5))));
    }
}
