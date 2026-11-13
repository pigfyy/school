import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

public abstract class CalcStackTest {
    // A subclass says which implementation to test.
    abstract CalcStack emptyStack();

    @Test
    void addReplacesTwoNumbersWithTheirSum() {
        CalcStack stack = emptyStack();
        stack.push(2);
        stack.push(3);
        stack.add();
        assertEquals(List.of(5), stack.numbers());
    }

    @Test
    void subtractTakesTheTopFromTheNumberBelowIt() {
        CalcStack stack = emptyStack();
        stack.push(1);
        stack.push(2);
        stack.subtract();
        assertEquals(List.of(-1), stack.numbers());
    }

    @Test
    void popOnAnEmptyStackThrows() {
        CalcStack stack = emptyStack();
        assertThrows(CalcStack.StackEmptyException.class,
            () -> stack.pop());
    }

    @Test
    void divideOnOneNumberThrowsAndLeavesTheStack() {
        CalcStack stack = emptyStack();
        stack.push(1);
        assertThrows(CalcStack.TooFewOperandsException.class,
            () -> stack.divide());
        assertEquals(List.of(1), stack.numbers());
    }

    @Test
    void divideByZeroThrowsAndLeavesTheStack() {
        CalcStack stack = emptyStack();
        stack.push(6);
        stack.push(0);
        assertThrows(CalcStack.DivideByZeroException.class,
            () -> stack.divide());
        assertEquals(List.of(6, 0), stack.numbers());
    }
}
