/*
 * Lecture 14's Shapes.java, rebuilt for checking. The lecture prints
 * lines 14 to 23, 57 to 64 and 76 to 90; those lines are here word
 * for word, at the same numbers. The rest (this comment, main, and
 * the parts of Rectangle and Square the lecture describes but doesn't
 * print) is filled in so that the file compiles and prints what the
 * lecture's run prints.
 *
 * widen is written against Rectangle. main widens a 2 by 3 rectangle
 * and a 2 by 2 square to a width of 5.
 */
public class Shapes {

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
        Rectangle rect = new Rectangle(2, 3);
        int got = widen(rect, 5);
        System.out.println("rectangle: widen returned " + got
            + ", area is " + rect.getWidth() * rect.getHeight());
        Rectangle square = new Square(2);
        got = widen(square, 5);
        System.out.println("square: widen returned " + got
            + ", area is " + square.getWidth() * square.getHeight());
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

/** A rectangle whose width and height are always equal. */
class Square extends Rectangle {
    public Square(int side) {
        super(side, side);
    }

    /**
     * @modifies this
     * @effects sets this square's width and height to w
     */
    @Override
    public void setWidth(int w) {
        super.setWidth(w);
        super.setHeight(w);
    }

    /**
     * @modifies this
     * @effects sets this square's width and height to h
     */
    @Override
    public void setHeight(int h) {
        super.setWidth(h);
        super.setHeight(h);
    }
}
