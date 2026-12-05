public class Square implements Shape {
    public final double side;

    public Square(double side) {
        this.side = side;
    }

    public <R> R accept(ShapeVisitor<R> v) {
        return v.visitSquare(this);
    }
}
