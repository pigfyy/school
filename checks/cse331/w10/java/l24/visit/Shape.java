public interface Shape {
    /** @return what v's method for this shape's kind returns */
    <R> R accept(ShapeVisitor<R> v);
}
