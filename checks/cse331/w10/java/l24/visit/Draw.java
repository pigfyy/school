public class Draw {
    public static void main(String[] args) {
        Shape s = new Circle(1);
        System.out.println(s.accept(new Area()));
        System.out.println(s.accept(new Perimeter()));
    }
}
