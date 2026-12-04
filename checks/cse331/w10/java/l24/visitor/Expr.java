public interface Expr {
    /** @return what v's method for this node's kind returns */
    <R> R accept(ExprVisitor<R> v);
}
