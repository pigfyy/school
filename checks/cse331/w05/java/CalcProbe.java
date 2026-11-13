import java.util.List;
import java.util.function.Supplier;

/**
 * The five tests of the lecture's CalcStackTest.java, statement for statement, without JUnit: main runs them on the
 * class named by its argument (ListStack or DraftStack) and prints the names of the tests that fail, one per line,
 * or "none".
 */
public class CalcProbe {
    static Supplier<CalcStack> emptyStack;

    static void assertEquals(Object want, Object got) { if (!want.equals(got)) throw new AssertionError("expected: <" + want + "> but was: <" + got + ">"); }
    static void assertThrows(Class<? extends Throwable> c, Runnable r) {
        try { r.run(); } catch (Throwable t) { if (c.isInstance(t)) return; throw new AssertionError("threw " + t); }
        throw new AssertionError("nothing thrown");
    }

    static void addReplacesTwoNumbersWithTheirSum() {
        CalcStack stack = emptyStack.get();
        stack.push(2);
        stack.push(3);
        stack.add();
        assertEquals(List.of(5), stack.numbers());
    }
    static void subtractTakesTheTopFromTheNumberBelowIt() {
        CalcStack stack = emptyStack.get();
        stack.push(1);
        stack.push(2);
        stack.subtract();
        assertEquals(List.of(-1), stack.numbers());
    }
    static void popOnAnEmptyStackThrows() {
        CalcStack stack = emptyStack.get();
        assertThrows(CalcStack.StackEmptyException.class,
            () -> stack.pop());
    }
    static void divideOnOneNumberThrowsAndLeavesTheStack() {
        CalcStack stack = emptyStack.get();
        stack.push(1);
        assertThrows(CalcStack.TooFewOperandsException.class,
            () -> stack.divide());
        assertEquals(List.of(1), stack.numbers());
    }
    static void divideByZeroThrowsAndLeavesTheStack() {
        CalcStack stack = emptyStack.get();
        stack.push(6);
        stack.push(0);
        assertThrows(CalcStack.DivideByZeroException.class,
            () -> stack.divide());
        assertEquals(List.of(6, 0), stack.numbers());
    }

    public static void main(String[] args) {
        emptyStack = args[0].equals("DraftStack") ? DraftStack::new : ListStack::new;
        String[] names = { "addReplacesTwoNumbersWithTheirSum", "subtractTakesTheTopFromTheNumberBelowIt", "popOnAnEmptyStackThrows", "divideOnOneNumberThrowsAndLeavesTheStack", "divideByZeroThrowsAndLeavesTheStack" };
        Runnable[] tests = { CalcProbe::addReplacesTwoNumbersWithTheirSum, CalcProbe::subtractTakesTheTopFromTheNumberBelowIt, CalcProbe::popOnAnEmptyStackThrows, CalcProbe::divideOnOneNumberThrowsAndLeavesTheStack, CalcProbe::divideByZeroThrowsAndLeavesTheStack };
        int failed = 0;
        for (int i = 0; i < tests.length; i++) {
            try { tests[i].run(); } catch (AssertionError e) { System.out.println(names[i] + " " + e.getMessage()); failed++; }
        }
        if (failed == 0) System.out.println("none");
    }
}
