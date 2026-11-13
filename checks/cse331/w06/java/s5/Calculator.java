import java.util.Scanner;

/*
 * Commands:
 *   a number   push it onto the stack
 *   +          pop two numbers, push their sum
 *   -          pop two numbers, push (second - first)
 *   *          pop two numbers, push their product
 *   /          pop two numbers, push (second / first), int div
 *   p          print the whole stack
 *   .          pop the top number and print it
 *   t          print the top number without removing it
 *   s          swaps the top two numbers
 *   q          quit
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
     * @effects carries out the command token stands for, as the class
     * comment lists them, printing what the command prints
     * @throws CalcStack.CalcException if the command cannot be carried
     * out, with a message for the user, and leaves the stack unchanged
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
        } else if (token.equals("s")) {
            int a = stack.pop();
            int b = stack.pop();
            stack.push(a);
            stack.push(b);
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
