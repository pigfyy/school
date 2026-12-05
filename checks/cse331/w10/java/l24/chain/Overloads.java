import java.util.*;

public class Overloads {
    static double area(Square q) {
        return q.side * q.side;
    }

    static double area(Circle c) {
        return 3.14 * c.r * c.r;
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Square(2), new Circle(1));
        for (Shape s : shapes) {
            System.out.println(area(s));
        }
    }
}
