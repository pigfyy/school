public class Area implements ShapeVisitor<Double> {
    public Double visitSquare(Square q) {
        return q.side * q.side;
    }

    public Double visitCircle(Circle c) {
        return 3.14 * c.r * c.r;
    }
}
