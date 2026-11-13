import java.util.*;

/*
 * Lecture 17's three steps with lists. javac refuses line 26.
 * The notes show lines 20 to 31 without the class's indentation.
 */












public class ListCarts {
    public static void main(String[] args) {
        // The deals: sale products only.
        List<SaleProduct> deals = new ArrayList<SaleProduct>();
        deals.add(new SaleProduct("chips", 3.0, 0.5));

        // A second name for the same list, declared a List<Product>.
        List<Product> all = deals;
        all.add(new Product("skittles", 2.0));

        SaleProduct second = deals.get(1);
        System.out.println("second deal: " + second);
    }
}
