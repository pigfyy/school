import java.util.*;

public class App {
    static double area(Shape s) {
        if (s instanceof Square q) {
            return q.side * q.side;
        } else if (s instanceof Circle c) {
            return 3.14 * c.r * c.r;
        }
        throw new IllegalArgumentException("unknown shape");
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(new Square(2), new Circle(1));
        for (Shape s : shapes) {
            System.out.println(area(s));
        }
    }
}
