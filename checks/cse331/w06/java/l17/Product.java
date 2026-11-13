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
        return name + ": $" + getPrice();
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
