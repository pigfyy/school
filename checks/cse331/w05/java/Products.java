import java.util.ArrayList;
import java.util.List;

/*
 * Lecture 14's Products.java, rebuilt for checking. The lecture prints
 * lines 15 to 32 and 35 to 79; those lines are here word for word, at
 * the same numbers. The lines it doesn't print (this comment, the
 * imports, the class line) are filled in so that the file compiles
 * and prints what the lecture's run prints.
 *
 * Every product in the cart is a Product, and total adds up their
 * prices.
 */
public class Products {
    public static void main(String[] args) {
        List<Product> cart = new ArrayList<>();
        cart.add(new Product("skittles", 2.0));
        cart.add(new SaleProduct("m&ms", 2.0, 0.5));
        for (Product p : cart) {
            System.out.println(p);
        }
        System.out.println("total: $" + total(cart));
    }

    /** @return the sum of the prices of the products in cart */
    public static double total(List<Product> cart) {
        double sum = 0.0;
        for (Product p : cart) {
            sum = sum + p.getPrice();
        }
        return sum;
    }
}

/** A product for sale, with a name and a price in dollars. */
class Product {
    private String name;
    private double price;

    public Product(String name, double price) {
        this.name = name;
        this.price = price;
    }

    /** @return the name of this product */
    public String getName() {
        return name;
    }

    /** @return the price of this product, in dollars */
    public double getPrice() {
        return price;
    }

    /** @return this product's name and price, as "name: $price" */
    @Override
    public String toString() {
        return name + ": $" + price;
    }
}

/** A product on sale: a fraction of its price is taken off. */
class SaleProduct extends Product {
    private double discount;  // the fraction taken off, 0 to 1

    public SaleProduct(String name, double price, double discount) {
        super(name, price);
        this.discount = discount;
    }

    /**
     * @return the price of this product with its discount taken
     *     off
     */
    @Override
    public double getPrice() {
        return super.getPrice() * (1 - discount);
    }
}
