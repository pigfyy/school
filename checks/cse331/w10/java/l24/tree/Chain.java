import java.util.*;

public class Chain {
    static String show(Expr e) {
        if (e instanceof Num n) {
            return String.valueOf(n.value);
        } else if (e instanceof Var v) {
            return v.name;
        } else if (e instanceof Add a) {
            return "(" + show(a.left) + " + " + show(a.right) + ")";
        } else if (e instanceof Mul m) {
            return "(" + show(m.left) + " * " + show(m.right) + ")";
        }
        throw new IllegalArgumentException("not a kind we know");
    }

    static int eval(Expr e, Map<String, Integer> values) {
        if (e instanceof Num n) {
            return n.value;
        } else if (e instanceof Var v) {
            return values.get(v.name);
        } else if (e instanceof Add a) {
            return eval(a.left, values) + eval(a.right, values);
        } else if (e instanceof Mul m) {
            return eval(m.left, values) * eval(m.right, values);
        }
        throw new IllegalArgumentException("not a kind we know");
    }
}
