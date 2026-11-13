import java.util.*;

/*
 * Lecture 17's total, with a wildcard, and addMints. The notes show
 * lines 29 to 30, 32 to 35, 38 to 45 and 47 to 53 without the
 * class's indentation; this copy leaves line 28 blank.
 */








public class Carts {
    public static void main(String[] args) {
        // A cart, which may hold any product.
        List<Product> cart = new ArrayList<Product>();
        cart.add(new Product("skittles", 2.0));
        cart.add(new SaleProduct("m&ms", 2.0, 0.5));

        // The deals: sale products only.
        List<SaleProduct> deals = new ArrayList<SaleProduct>();
        deals.add(new SaleProduct("chips", 3.0, 0.5));
        deals.add(new SaleProduct("gum", 1.0, 0.5));


        System.out.println("total(cart): $" + total(cart));
        System.out.println("total(deals): $" + total(deals));

        addMints(deals);
        addMints(cart);
        System.out.println("deals: " + deals);
        System.out.println("cart: " + cart);
    }

    /** @return the sum of the prices of the products in cart */
    public static double total(List<? extends Product> cart) {
        double sum = 0.0;
        for (Product p : cart) {
            sum = sum + p.getPrice();
        }
        return sum;
    }

    /**
     * @modifies list
     * @effects adds a pack of mints, on sale, at the end of list
     */
    public static void addMints(List<? super SaleProduct> list) {
        list.add(new SaleProduct("mints", 1.0, 0.5));
    }
}
