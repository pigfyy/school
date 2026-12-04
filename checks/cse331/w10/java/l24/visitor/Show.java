public class Show implements ExprVisitor<String> {
    public String visitNum(Num n) {
        return String.valueOf(n.value);
    }

    public String visitVar(Var v) {
        return v.name;
    }

    public String visitAdd(Add a) {
        return "(" + a.left.accept(this) + " + "
            + a.right.accept(this) + ")";
    }

    public String visitMul(Mul m) {
        return "(" + m.left.accept(this) + " * "
            + m.right.accept(this) + ")";
    }
}
