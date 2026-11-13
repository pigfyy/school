// ListStack.java with divide as it is often first written: it pops
// both numbers, then checks the divisor. Only the name changes too.
import java.util.ArrayList;
import java.util.List;

/** A calculator stack kept as one list of its numbers. */
public class DraftStack implements CalcStack {
    // The numbers on the stack, bottom first.
    private List<Integer> items = new ArrayList<Integer>();
    // RI: items holds no null.
    // AF(this) = the stack of the numbers in items, the first at the
    //     bottom and the last at the top.

    public int size() {
        return items.size();
    }

    public List<Integer> numbers() {
        // A copy, so that a client cannot change the stack through it.
        return new ArrayList<Integer>(items);
    }

    public void push(int value) {
        items.add(value);
    }

    public int pop() {
        if (items.isEmpty()) {
            throw new StackEmptyException("stack is empty");
        }
        return items.remove(items.size() - 1);
    }

    public int top() {
        if (items.isEmpty()) {
            throw new StackEmptyException("stack is empty");
        }
        return items.get(items.size() - 1);
    }

    public void add() {
        if (items.size() < 2) {
            throw new TooFewOperandsException("need two numbers to add");
        }
        int b = pop(); int a = pop();
        push(a + b);
    }

    public void subtract() {
        if (items.size() < 2) {
            throw new TooFewOperandsException(
                "need two numbers to subtract");
        }
        int b = pop(); int a = pop();
        push(a - b);
    }

    public void multiply() {
        if (items.size() < 2) {
            throw new TooFewOperandsException(
                "need two numbers to multiply");
        }
        int b = pop(); int a = pop();
        push(a * b);
    }

    public void divide() {
        if (items.size() < 2) {
            throw new TooFewOperandsException(
                "need two numbers to divide");
        }
        int b = pop(); int a = pop();
        if (b == 0) {
            throw new DivideByZeroException("cannot divide by zero");
        }
        push(a / b);
    }
}
