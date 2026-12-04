public class Var implements Expr {
    public final String name;

    public Var(String name) {
        this.name = name;
    }

    public <R> R accept(ExprVisitor<R> v) {
        return v.visitVar(this);
    }
}
