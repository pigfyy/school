/*
 * Lecture 14's ImmutableShapes.java, rebuilt for checking. The lecture
 * prints lines 49 to 55; those lines are here word for word, at the
 * same numbers. The rest is filled in so that the file compiles and
 * prints what the lecture's run prints.
 */
public class ImmutableShapes {
    public static void main(String[] args) {
        Rectangle rect = new Rectangle(2, 3);
        System.out.println("rectangle: " + rect + ", withWidth(5) returned "
            + rect.withWidth(5));
        Rectangle square = new Square(2);
        System.out.println("square: " + square + ", withWidth(5) returned "
            + square.withWidth(5));
    }
}

/**
 * A rectangle with a width and a height. A rectangle cannot be
 * changed once it is made.
 */
class Rectangle {
    private final int width;
    private final int height;

    public Rectangle(int width, int height) {
        this.width = width;
        this.height = height;
    }

    /** @return the width of this rectangle */
    public int getWidth() {
        return width;
    }

    /** @return the height of this rectangle */
    public int getHeight() {
        return height;
    }

    /** @return this rectangle as "width by height" */
    @Override
    public String toString() {
        return width + " by " + height;
    }

    // In place of setWidth and setHeight: a new rectangle.

    /**
     * @return a new rectangle whose width is w and whose height is
     *     this rectangle's height
     */
    public Rectangle withWidth(int w) {
        return new Rectangle(w, height);
    }

    /**
     * @return a new rectangle whose height is h and whose width is
     *     this rectangle's width
     */
    public Rectangle withHeight(int h) {
        return new Rectangle(width, h);
    }
}

/** A rectangle whose width and height are equal. */
class Square extends Rectangle {
    public Square(int side) {
        super(side, side);
    }
}
