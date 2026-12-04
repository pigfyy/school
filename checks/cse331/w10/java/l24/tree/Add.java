public class Add implements Expr {
    public final Expr left;
    public final Expr right;

    public Add(Expr left, Expr right) {
        this.left = left;
        this.right = right;
    }
}
