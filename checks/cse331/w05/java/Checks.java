import java.io.IOException;
import java.util.ArrayList;
import java.util.List;

/*
 * Lecture 14's Checks.java, rebuilt for checking. The lecture prints
 * lines 20 to 37; those lines are here word for word, at the same
 * numbers. The rest (this comment and the imports) is filled in so
 * that the file compiles, as the lecture's does.
 *
 * Source's positions may fail to read its numbers, so it declares
 * IOException. ArraySource's numbers are in memory, so its positions
 * declares none, and it promises an ArrayList.
 *
 * javac compiles the file and prints nothing. The lecture's three
 * changed copies change line 36.
 *
 *
 */
/** A sequence of numbers kept somewhere, such as in a file. */
interface Source {
    /**
     * @return a list of the indexes at which x occurs in this
     *     sequence, in increasing order
     * @throws IOException if the numbers could not be read
     */
    List<Integer> positions(int x) throws IOException;
}

/** A sequence of numbers kept in an array in memory. */
interface ArraySource extends Source {
    /**
     * @return a new ArrayList of the indexes at which x occurs in
     *     this sequence, in increasing order
     */
    ArrayList<Integer> positions(int x);
}
