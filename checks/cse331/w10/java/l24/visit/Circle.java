public class Circle implements Shape {
    public final double r;

    public Circle(double r) {
        this.r = r;
    }

    public <R> R accept(ShapeVisitor<R> v) {
        return v.visitCircle(this);
    }
}
