import java.util.List;

/**
 * The calculator's stack: the numbers pushed and not yet popped,
 * bottom to top.
 */
public interface CalcStack {
    /** @return the number of numbers on the stack */
    int size();

    /** @return the numbers on the stack, bottom to top, in a new list */
    List<Integer> numbers();

    /**
     * @modifies this
     * @effects pushes value onto the top of the stack
     */
    void push(int value);

    /**
     * @modifies this
     * @effects removes the top number from the stack
     * @return the number removed
     * @throws StackEmptyException if the stack is empty, and leaves
     *     the stack unchanged
     */
    int pop();

    /**
     * @return the top number of the stack
     * @throws StackEmptyException if the stack is empty
     */
    int top();

    /**
     * @modifies this
     * @effects pops the top two numbers and pushes their sum
     * @throws TooFewOperandsException if the stack has fewer than two
     *     numbers, and leaves the stack unchanged
     */
    void add();

    /**
     * @modifies this
     * @effects pops the top two numbers (first and second) and pushes
     *     second - first
     * @throws TooFewOperandsException if the stack has fewer than two
     *     numbers, and leaves the stack unchanged
     */
    void subtract();

    /**
     * @modifies this
     * @effects pops the top two numbers and pushes their product
     * @throws TooFewOperandsException if the stack has fewer than two
     *     numbers, and leaves the stack unchanged
     */
    void multiply();

    /**
     * @modifies this
     * @effects pops the top two numbers (first and second) and pushes
     *     second / first, rounded toward zero
     * @throws TooFewOperandsException if the stack has fewer than two
     *     numbers, and leaves the stack unchanged
     * @throws DivideByZeroException if the top number is zero, and
     *     leaves the stack unchanged
     */
    void divide();

    /**
     * A command the calculator cannot carry out. The message says
     * why, in words for the user.
     */
    public class CalcException extends RuntimeException {
        public CalcException(String message) {
            super(message);
        }
    }

    /** A pop or top on an empty stack. */
    public class StackEmptyException extends CalcException {
        public StackEmptyException(String message) {
            super(message);
        }
    }

    /** An operation on a stack with fewer than two numbers. */
    public class TooFewOperandsException extends CalcException {
        public TooFewOperandsException(String message) {
            super(message);
        }
    }

    /** A divide whose divisor, the top number, is zero. */
    public class DivideByZeroException extends CalcException {
        public DivideByZeroException(String message) {
            super(message);
        }
    }
}
