public interface ShapeVisitor<R> {
    R visitSquare(Square q);

    R visitCircle(Circle c);
}
