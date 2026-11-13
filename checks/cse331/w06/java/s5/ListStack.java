import java.util.ArrayList;
import java.util.List;

/** A CalcStack kept as a list, bottom first. Every method checks before it changes anything. */
public class ListStack implements CalcStack {
    private List<Integer> items = new ArrayList<Integer>();

    public int size() { return items.size(); }
    public List<Integer> numbers() { return new ArrayList<Integer>(items); }
    public void push(int value) { items.add(value); }
    public int pop() {
        if (items.isEmpty()) { throw new StackEmptyException("stack is empty"); }
        return items.remove(items.size() - 1);
    }
    public int top() {
        if (items.isEmpty()) { throw new StackEmptyException("stack is empty"); }
        return items.get(items.size() - 1);
    }
    private void needTwo(String what) {
        if (items.size() < 2) { throw new TooFewOperandsException("need two numbers to " + what); }
    }
    public void add() { needTwo("add"); int b = pop(); int a = pop(); push(a + b); }
    public void subtract() { needTwo("subtract"); int b = pop(); int a = pop(); push(a - b); }
    public void multiply() { needTwo("multiply"); int b = pop(); int a = pop(); push(a * b); }
    public void divide() {
        needTwo("divide");
        if (top() == 0) { throw new DivideByZeroException("cannot divide by zero"); }
        int b = pop(); int a = pop(); push(a / b);
    }
}
