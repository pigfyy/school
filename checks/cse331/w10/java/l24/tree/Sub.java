public class Sub implements Expr {
    public final Expr left;
    public final Expr right;

    public Sub(Expr left, Expr right) {
        this.left = left;
        this.right = right;
    }
}
