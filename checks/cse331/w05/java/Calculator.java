import java.util.Scanner;

/**
 * An interactive stack-based integer calculator.
 *
 * Numbers and operations are separated by spaces. Numbers get pushed
 * onto the stack. An operation like + pops the top two numbers,
 * combines them, and pushes the answer back onto the stack.
 *
 *   > 1 2 +
 *   > .
 *   3
 *
 * This computes 1 + 2 = 3 using the stack. It pushes 1 and 2, then
 * pops them, adds them, and pushes the result.
 *
 *   > 1 2 -
 *   > .
 *   -1
 *
 * For operations where the order of the arguments matters, the
 * number that was second-from-the-top is on the left of the
 * operator, which is why the above program computes 1 - 2 = -1
 * rather than 2 - 1 = 1.
 *
 * Commands:
 *   a number   push it onto the stack
 *   +          pop two numbers, push their sum
 *   -          pop two numbers, push (second - first)
 *   *          pop two numbers, push their product
 *   /          pop two numbers, push (second / first), int div
 *   p          print the whole stack
 *   .          pop the top number and print it
 *   t          print the top number without removing it
 *   q          quit
 *
 * A command the calculator cannot carry out prints an error message,
 * leaves the stack as it was, and the calculator goes on to the next
 * command.
 */
public class Calculator {
    public static void main(String[] args) {
        Scanner in = new Scanner(System.in);
        CalcStack stack = new ListStack();
        while (true) {
            System.out.print("> ");
            if (!in.hasNextLine()) {
                break;
            }
            String line = in.nextLine();
            for (String token : line.split("\\s+")) {
                if (token.equals("")) {
                    continue;
                } else if (token.equals("q")) {
                    return;
                }
                try {
                    step(stack, token);
                } catch (CalcStack.CalcException e) {
                    System.out.println("error: " + e.getMessage());
                }
            }
        }
    }

    /**
     * Carries out one command.
     * @modifies stack, System.out
     * @effects carries out the command token stands for, as the
     *     class comment lists them, printing what the command prints
     * @throws CalcStack.CalcException if the command cannot be carried
     *     out, with a message for the user, and leaves the stack
     *     unchanged
     */
    static void step(CalcStack stack, String token) {
        if (token.equals("p")) {
            System.out.println(stack.numbers());
        } else if (token.equals(".")) {
            System.out.println(stack.pop());
        } else if (token.equals("t")) {
            System.out.println(stack.top());
        } else if (token.equals("+")) {
            stack.add();
        } else if (token.equals("-")) {
            stack.subtract();
        } else if (token.equals("*")) {
            stack.multiply();
        } else if (token.equals("/")) {
            stack.divide();
        } else {
            stack.push(parse(token));
        }
    }

    /**
     * @return the integer that token spells
     * @throws CalcStack.CalcException if token does not spell an
     *     integer
     */
    static int parse(String token) {
        try {
            return Integer.parseInt(token);
        } catch (NumberFormatException e) {
            throw new CalcStack.CalcException(
                "don't understand '" + token + "'");
        }
    }
}
