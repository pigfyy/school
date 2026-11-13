import java.util.List;

/**
 * The calculator's stack of integers. Section 5's handout prints push,
 * pop and the exceptions; this site's copy adds the other methods the
 * calculator calls, with their specifications.
 */
public interface CalcStack {
    /** @return how many numbers are on the stack */
    int size();

    /** @return the numbers on the stack, bottom first, in a new list */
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
     * @return the top number
     * @throws StackEmptyException if the stack is empty
     */
    int top();

    /**
     * Each pops the top two numbers (first and second) and pushes
     * second + first, second - first, second * first or second / first.
     * @modifies this
     * @throws TooFewOperandsException if the stack has fewer than two
     *     numbers (divide: DivideByZeroException if first is zero), and
     *     leaves the stack unchanged
     */
    void add();
    void subtract();
    void multiply();
    void divide();

    /**
     * A command the calculator cannot carry out.
     */
    public class CalcException extends RuntimeException {
        public CalcException(String message) {
            super(message);
        }
    }

    /** A pop on an empty stack. */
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
