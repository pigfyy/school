public class Mul implements Expr {
    public final Expr left;
    public final Expr right;

    public Mul(Expr left, Expr right) {
        this.left = left;
        this.right = right;
    }

    public <R> R accept(ExprVisitor<R> v) {
        return v.visitMul(this);
    }
}
