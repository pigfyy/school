import java.util.*;

public class Eval implements ExprVisitor<Integer> {
    private Map<String, Integer> values;

    public Eval(Map<String, Integer> values) {
        this.values = values;
    }

    public Integer visitNum(Num n) {
        return n.value;
    }

    public Integer visitVar(Var v) {
        return values.get(v.name);
    }

    public Integer visitAdd(Add a) {
        return a.left.accept(this) + a.right.accept(this);
    }

    public Integer visitMul(Mul m) {
        return m.left.accept(this) * m.right.accept(this);
    }
}
