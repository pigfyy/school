import java.util.*;

/*
 * Lecture 17's three steps with arrays.
 * The notes show lines 15 to 26 without the class's indentation.
 */







public class ArrayCarts {
    public static void main(String[] args) {
        // The deals: sale products only.
        SaleProduct[] deals = new SaleProduct[2];
        deals[0] = new SaleProduct("chips", 3.0, 0.5);

        // A second name for the same array, declared a Product[].
        Product[] all = deals;
        all[1] = new Product("skittles", 2.0);

        SaleProduct second = deals[1];
        System.out.println("second deal: " + second);
    }
}
