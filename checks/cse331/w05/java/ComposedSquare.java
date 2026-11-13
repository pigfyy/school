/*
 * Lecture 14's ComposedSquare.java, rebuilt for checking. The lecture
 * prints lines 77 to 89 and 96 to 103; those lines are here word for
 * word, at the same numbers. Rectangle and widen are Shapes.java's,
 * unchanged. The rest is filled in so that the file compiles.
 *
 * Square holds a Rectangle in a field instead of extending it, and
 * forwards each call to it.
 *
 *
 *
 */
public class ComposedSquare {

    /**
     * @modifies r
     * @effects sets r's width to w; r's height is unchanged
     * @return the area of r afterward
     */
    public static int widen(Rectangle r, int w) {
        int h = r.getHeight();
        r.setWidth(w);
        return w * h;
    }
    public static void main(String[] args) {
        Square square = new Square(2);
        square.setSide(5);
        System.out.println("square: " + square.getWidth() + " by "
            + square.getHeight());
    }




}


/** A rectangle whose width and height can each be changed. */
class Rectangle {
    private int width;
    private int height;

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

    /**
     * @modifies this
     * @effects sets this rectangle's width to w; its height is
     *     unchanged
     */
    public void setWidth(int w) {
        width = w;
    }

    /**
     * @modifies this
     * @effects sets this rectangle's height to h; its width is
     *     unchanged
     */
    public void setHeight(int h) {
        height = h;
    }
}

/** A square: a width and a height that are always equal. */
class Square {
    // RI: rect's width equals rect's height
    private Rectangle rect;

    public Square(int side) {
        rect = new Rectangle(side, side);
    }

    /** @return the width of this square */
    public int getWidth() {
        return rect.getWidth();
    }

    /** @return the height of this square */
    public int getHeight() {
        return rect.getHeight();
    }

    /**
     * @modifies this
     * @effects sets this square's width and height to s
     */
    public void setSide(int s) {
        rect.setWidth(s);
        rect.setHeight(s);
    }
}
