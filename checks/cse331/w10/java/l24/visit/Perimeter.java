public class Perimeter implements ShapeVisitor<Double> {
    public Double visitSquare(Square q) {
        return 4 * q.side;
    }

    public Double visitCircle(Circle c) {
        return 2 * 3.14 * c.r;
    }
}
