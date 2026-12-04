public class Num implements Expr {
    public final int value;

    public Num(int value) {
        this.value = value;
    }

    public <R> R accept(ExprVisitor<R> v) {
        return v.visitNum(this);
    }
}
