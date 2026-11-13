import java.util.*;

/*
 * Lecture 17's exercise 6: copy, as first written. javac refuses
 * line 28. The notes show line 28 and lines 32 to 41 without the
 * class's indentation.
 */








public class Copy {
    public static void main(String[] args) {
        // A cart, which may hold any product.
        List<Product> cart = new ArrayList<Product>();
        cart.add(new Product("skittles", 2.0));
        cart.add(new SaleProduct("m&ms", 2.0, 0.5));

        // The deals: sale products only.
        List<SaleProduct> deals = new ArrayList<SaleProduct>();
        deals.add(new SaleProduct("chips", 3.0, 0.5));
        deals.add(new SaleProduct("gum", 1.0, 0.5));

        copy(deals, cart);
        System.out.println("cart: " + cart);
    }

    /**
     * @requires src and dst are not the same list
     * @modifies dst
     * @effects adds the elements of src, in order, at the end of dst
     */
    static <T> void copy(List<T> src, List<T> dst) {
        for (T t : src) {
            dst.add(t);
        }
    }
}
