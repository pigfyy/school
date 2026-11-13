import java.util.*;

/*
 * Lecture 17's generic method with a bound, and two calls of it.
 * The notes show lines 17 to 32 and 34 to 46 without the class's
 * indentation.
 */








public class Cheapest {
    public static void main(String[] args) {
        // A cart, which may hold any product.
        List<Product> cart = new ArrayList<Product>();
        cart.add(new Product("skittles", 2.0));
        cart.add(new SaleProduct("m&ms", 2.0, 0.5));

        // The deals: sale products only.
        List<SaleProduct> deals = new ArrayList<SaleProduct>();
        deals.add(new SaleProduct("chips", 3.0, 0.5));
        deals.add(new SaleProduct("gum", 1.0, 0.5));

        Product p = cheapest(cart);
        System.out.println("cheapest(cart): " + p);
        SaleProduct s = cheapest(deals);
        System.out.println("cheapest(deals): " + s);
    }

    /**
     * @requires list is not empty
     * @return a product in list whose price is the lowest in list
     */
    public static <P extends Product> P cheapest(List<P> list) {
        P best = list.get(0);
        for (P p : list) {
            if (p.getPrice() < best.getPrice()) {
                best = p;
            }
        }
        return best;
    }
}
