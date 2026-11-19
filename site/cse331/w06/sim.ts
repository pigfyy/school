/* CSE 331 week 6: the runs the pages step through, for week.ts (window.W6Sim) and for
   checks/cse331/w06/verify.ts (an import).
     VARIANTS   changed copies of the lectures' files, as line edits: blank (lines left empty) and replace (line -> new
                text; a "\n" in it puts in more lines under the same number). A pre.code.excerpt[data-changed] names one;
                verify.ts builds each copy from the real file, compiles it, and runs it for the answer its page states.
     TRACES     real runs, shown in core's debugger view (api.trace). Each step lists the lines it runs and states what
                holds after it: stack (the call stack, top first, as "step at 66"), state [[name, value]], cmp (a
                comparison), out (a line the program prints), threw. week.ts shows the lines `show` of `file`, rows
                copied from that session's code page. verify.ts runs the Java under the debugger
                (checks/cse331/w06/java/Tracer.java) and matches every step's lines and every stated value.
     PROGRAMS   Lecture 17's programs stepped through: the page's own pre[data-run] code, numbered by week.ts, run under
                Tracer (or, with javac, read up to the line javac refuses) and matched the same way.
     VERSIONS   the home page's four versions of Duration: which copy, and the four lines its main prints. */
import type { Variant } from "../../core/content.ts";
/* ------------------------------------------------------------ changed copies */
const OVERLOAD = { 32: "    /** @return whether d is the same length as this */", 34: "    public boolean equals(Duration d) {", 35: "        return seconds() == d.seconds();", 36: "    }" };
const VARIANTS: Record<string, Variant> = {
  durNone: { file: "Duration", label: "Duration with no equals and no hashCode", blank: [32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44], replace: {} },
  durOverload: { file: "Duration", label: "Duration whose equals takes a Duration", blank: [33, 37, 38, 39, 40, 41, 42, 43, 44], replace: OVERLOAD },
  durOverloadTagged: { file: "Duration", label: "the equals that takes a Duration, with @Override", blank: [37, 38, 39, 40, 41, 42, 43, 44], replace: OVERLOAD },
  durNoHash: { file: "Duration", label: "Duration with equals(Object) and no hashCode", blank: [40, 41, 42, 43, 44], replace: {} },
  linkedNoEq: { file: "LinkedQueue", label: "LinkedQueue without equals and hashCode", blank: [69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81], replace: {} },
  eqTwo: { file: "EqualQueues", label: "EqualQueues that stops after two questions", blank: [39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49], replace: {} },
  swapFixed: { file: "Calculator", label: "the swap that checks first", blank: [], replace: {
    65: "            if (stack.size() < 2) {\n                throw new CalcStack.TooFewOperandsException(\n                    \"need two numbers to swap\");\n            }\n            int a = stack.pop();" } },
  parseNoCatch: { file: "Calculator", label: "parse without its catch", blank: [81, 82, 83, 84, 85], replace: { 80: "        return Integer.parseInt(token);" } },
  catchAll: { file: "Calculator", label: "main catching Exception", blank: [], replace: { 34: "                } catch (Exception e) {" } },
};
// The copy's lines, from the file's lines (an array of strings, line 1 first).
function applyVariant(lines: string[], v: string) {
  const V = VARIANTS[v];
  return lines.map((l, i) => (V.blank.includes(i + 1) ? "" : V.replace[i + 1] ?? l));
}

/* ------------------------------------------------------------ code steppers: one real run each */
/** One step: the lines it runs, the call stack and values after it, and a note. */
export type StepperStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; cmp?: string; out?: string; threw?: string; note: string };
/** One run of `file`, shown as the lines `show`. run, fn, input, methods and paths tell verify.ts how to rerun it. */
export type Stepper = {
  file: string; show: string; lang: "js" | "java"; fn?: string; run?: string; input?: string; methods?: string[];
  paths?: Record<string, string>; start: string; cmd?: string; steps: StepperStep[];
};
const TRACES: Record<string, Stepper> = {
  swap: {
    file: "Calculator", show: "17-39,49-72", lang: "java", input: "6 s p", methods: ["main", "step"], cmd: "$ java Calculator",
    start: "The stack starts empty. You type 6 s p and press Enter.",
    paths: { stack: "stack.items" },
    steps: [
      { line: "18-19,21-22,25", stack: ["main at 25"], state: [["line", '"6 s p"']], note: "main reads the line you typed." },
      { line: "26-27,29,33", stack: ["main at 33"], state: [["token", '"6"']], note: "Not empty and not q, so main calls step inside its try." },
      { line: "50,52,54,56,58,60,62,64,70", stack: ["step at 70", "main at 33"], state: [["stack", "[6]"]], note: "6 is no command, so the last branch pushes the number." },
      { line: "26-27,29,33", stack: ["main at 33"], state: [["token", '"s"']], note: "step returned. The next token goes to step." },
      { line: "50,52,54,56,58,60,62,64", stack: ["step at 64", "main at 33"], note: "s matches line 64: the swap." },
      { line: "65", stack: ["step at 65", "main at 33"], state: [["a", "6"], ["stack", "[]"]], note: "The first pop takes the 6. The stack is now empty." },
      { line: "66", stack: ["step at 66", "main at 33"], threw: "StackEmptyException: stack is empty", note: "The second pop finds the stack empty and throws. step has no catch, so step ends here: lines 67 and 68 never run, and the 6 is never pushed back." },
      { line: "34-35", stack: ["main at 35"], state: [["stack", "[]"]], out: "error: stack is empty", note: "main's catch is for CalcException, and a StackEmptyException is one. main prints the message and goes on. The 6 is gone." },
      { line: "26-27,29,33", stack: ["main at 33"], state: [["token", '"p"']], note: "The last token goes to step." },
      { line: "50-51", stack: ["step at 51", "main at 33"], out: "[]", note: "p prints the stack: empty." },
      { line: "26,21-23", stack: ["main at 23"], note: "No tokens and no lines left, so main ends." },
    ],
  },
};
const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

/* ------------------------------------------------------------ Lecture 17's programs, step by step */
/** A step of a program: a StepperStep, plus err, lines for the console in red (an uncaught exception, javac's error). */
export type ProgramStep = StepperStep & { err?: string[] };
/** One Lecture 17 program (a pre[data-run] and the pre[data-java] its data-with names), stepped through. A run, or with
    javac, the lines javac reads up to the one it refuses, its values then being what javac knows. */
export type ProgramTrace = { javac?: boolean; start: string; steps: ProgramStep[] };
const QUEUE_LINES = "Queue's lines are 1 to 11, then the program.";
const PROGRAMS: Record<string, ProgramTrace> = {
  netids: {
    start: "Step through the run. Watch queue fill, then the cast check each element.",
    steps: [
      { line: "1", state: [["queue", "[]"]], note: "An empty list of Objects." },
      { line: "2", state: [["queue", "[ada]"]], note: "\"ada\" is a String, and a String is an Object." },
      { line: "3", state: [["queue", "[ada, 1234567]"]], note: "The mistake. Java wraps 1234567 in an Integer, which is an Object, so the line compiles and runs." },
      { line: "4", state: [["queue", "[ada, 1234567, eve]"]], note: "Three elements, one of them not a NetID." },
      { line: "6", state: [["o", "\"ada\""]], note: "The loop takes the first element. As far as the compiler knows, o is just an Object." },
      { line: "7", state: [["netid", "\"ada\""]], note: "The cast checks, while the program runs, that o is a String. It is." },
      { line: "8", out: "now helping ada", note: "The first NetID is helped." },
      { line: "6", state: [["o", "1234567"]], note: "The second element: the Integer." },
      { line: "7", threw: "ClassCastException", err: ["ClassCastException at: String netid = (String) o;"], note: "An Integer is not a String, so the cast throws and the program stops. The mistake was four lines up." },
    ],
  },
  strings: {
    javac: true,
    start: "Step through what javac reads. It stops at the line it refuses, and the program never runs.",
    steps: [
      { line: "1", state: [["queue", "List<String>"], ["queue.add takes", "a String"]], note: "javac reads the declaration. From here on it knows queue is a list of Strings, so its add takes a String." },
      { line: "2", state: [["the argument", "\"ada\", a String"]], note: "\"ada\" is a String. javac accepts the line." },
      { line: "3", state: [["the argument", "1234567, an int"]], err: ["error at: queue.add(1234567);", "incompatible types: int cannot be converted to String"], note: "An int is not a String, and nothing converts it to one. javac refuses this line, the one with the mistake." },
    ],
  },
  names: {
    start: `Step through the run. ${QUEUE_LINES}`,
    steps: [
      { line: "13,1-2", stack: ["main at 13"], state: [["names.items", "[]"]], note: "new Queue<String>() runs Queue's field line: items starts as an empty list. For names, E is String." },
      { line: "14,5", stack: ["join at 5", "main at 14"], state: [["names.items", "[ada]"]], note: "join(\"ada\"): e is \"ada\", and line 5 adds it to items." },
      { line: "15,5", stack: ["join at 5", "main at 15"], state: [["names.items", "[ada, eve]"]], note: "join(\"eve\") adds eve at the end." },
      { line: "16,9", stack: ["next at 9", "main at 16"], state: [["names.items", "[eve]"]], note: "next removes the first element, ada, and returns it." },
      { line: "16", stack: ["main at 16"], state: [["first", "\"ada\""]], note: "Back in main, line 16 stores it in first, a String, with no cast." },
      { line: "17", stack: ["main at 17"], out: "ada", note: "It prints ada." },
    ],
  },
  bigger1: {
    javac: true,
    start: "Step through what javac reads. bigger's lines are 1 to 6.",
    steps: [
      { line: "1", state: [["T may be", "any type"], ["a, b", "T"]], note: "<T> puts no limit on T. Inside bigger, all javac knows of a T is that it is an Object." },
      { line: "2", state: [["a has", "Object's methods only"]], err: ["error at: if (a.doubleValue() > b.doubleValue()) {", "cannot find symbol"], note: "Object has no doubleValue, so javac refuses the line. It never gets to the call on line 8." },
    ],
  },
  bigger2: {
    start: "Step through the run. bigger's lines are 1 to 6.",
    steps: [
      { line: "8,2", stack: ["bigger at 2", "main at 8"], state: [["a", "3"], ["b", "7"]], note: "bigger(3, 7): T is Integer. A T is a Number, so doubleValue is allowed. 3.0 > 7.0 is false." },
      { line: "5,8", stack: ["main at 8"], out: "7", note: "It returns b, 7, and main prints it." },
      { line: "9,2", stack: ["bigger at 2", "main at 9"], state: [["a", "2.5"], ["b", "1.5"]], note: "bigger(2.5, 1.5): T is Double. 2.5 > 1.5 is true." },
      { line: "3,9", stack: ["main at 9"], out: "2.5", note: "It returns a, 2.5." },
    ],
  },
  twoNames: {
    javac: true,
    start: "Step through what javac reads. It stops at the line it refuses.",
    steps: [
      { line: "1", state: [["ints", "List<Integer>"]], note: "ints is a list of Integers." },
      { line: "2", state: [["ints.add takes", "an Integer"], ["the argument", "1, an int that Java wraps"]], note: "javac accepts the line: Java wraps 1 in an Integer." },
      { line: "3", state: [["nums", "List<Number>"], ["ints", "List<Integer>"]], err: ["error at: List<Number> nums = ints;   // a second name for the same list", "incompatible types: List<Integer> cannot be converted to List<Number>"], note: "The types in the brackets differ, so javac refuses the line. Lines 4 and 5 never run." },
    ],
  },
  arrays: {
    start: "Step through the run. Arrays compile here, and Java checks the store instead.",
    steps: [
      { line: "1", state: [["ints", "[null, null]"]], note: "An array made to hold Integers, two empty slots." },
      { line: "2", state: [["ints", "[1, null]"]], note: "Java wraps 1 in an Integer and stores it." },
      { line: "3", state: [["nums", "[1, null]"]], note: "nums is a second name for the same array. A Number[] variable may refer to an Integer[]." },
      { line: "4", threw: "ArrayStoreException", err: ["ArrayStoreException at: nums[1] = 2.5;"], note: "2.5 is a Double. The array remembers it was made for Integers, so the store throws." },
    ],
  },
  total1: {
    javac: true,
    start: "Step through what javac reads. total's lines are 1 to 7.",
    steps: [
      { line: "1-7", state: [["total takes", "List<Number>"], ["n", "a Number"]], note: "javac reads total first. Each element is a Number, so n.doubleValue() is fine." },
      { line: "9", state: [["ints", "List<Integer>"]], note: "ints is a list of Integers." },
      { line: "10", state: [["total(ints) passes", "List<Integer>"]], err: ["error at: System.out.println(total(ints));", "incompatible types: List<Integer> cannot be converted to List<Number>"], note: "total takes a List<Number>, and a List<Integer> is not one. javac refuses the call." },
    ],
  },
  total2: {
    start: "Step through the run. total's lines are 1 to 7.",
    steps: [
      { line: "9-10", stack: ["main at 10"], state: [["ints", "[1, 2, 3]"], ["doubles", "[0.5, 1.5]"]], note: "Two lists of different types." },
      { line: "11,2-3", stack: ["total at 3", "main at 11"], state: [["nums", "[1, 2, 3]"], ["sum", "0.0"], ["n", "1"]], note: "total(ints): nums is a List<? extends Number>, here a list of Integers. The loop reads the first one as a Number." },
      { line: "4,3", stack: ["total at 3", "main at 11"], state: [["sum", "1.0"], ["n", "2"]], note: "sum = 0.0 + 1.0, then the next element." },
      { line: "4,3", stack: ["total at 3", "main at 11"], state: [["sum", "3.0"], ["n", "3"]], note: "sum = 1.0 + 2.0." },
      { line: "4,3", stack: ["total at 3", "main at 11"], state: [["sum", "6.0"]], note: "sum = 3.0 + 3.0, and no elements are left." },
      { line: "6,11", stack: ["main at 11"], out: "6.0", note: "total returns 6.0." },
      { line: "12,2-3", stack: ["total at 3", "main at 12"], state: [["nums", "[0.5, 1.5]"], ["sum", "0.0"], ["n", "0.5"]], note: "total(doubles): the same method, now on a list of Doubles." },
      { line: "4,3", stack: ["total at 3", "main at 12"], state: [["sum", "0.5"], ["n", "1.5"]], note: "sum = 0.0 + 0.5." },
      { line: "4,3", stack: ["total at 3", "main at 12"], state: [["sum", "2.0"]], note: "sum = 0.5 + 1.5." },
      { line: "6,12", stack: ["main at 12"], out: "2.0", note: "total returns 2.0." },
    ],
  },
  addOne: {
    start: "Step through the run. addOne's lines are 1 to 3.",
    steps: [
      { line: "5", stack: ["main at 5"], state: [["nums", "[]"]], note: "An empty list of Numbers." },
      { line: "6,2", stack: ["addOne at 2", "main at 6"], state: [["nums", "[1]"]], note: "addOne(nums): list is a List<? super Integer>, here a list of Numbers, which can take an Integer. It adds 1." },
      { line: "7", stack: ["main at 7"], out: "[1]", note: "nums and list were the same list, so nums holds the 1." },
    ],
  },
  classes: {
    start: `Step through the run. ${QUEUE_LINES}`,
    steps: [
      { line: "13,1-2", stack: ["main at 13"], state: [["names.items", "[]"]], note: "A queue for Strings." },
      { line: "14,1-2", stack: ["main at 14"], state: [["tickets.items", "[]"]], note: "A queue for Integers. Both ran the same lines of the same class." },
      { line: "15", stack: ["main at 15"], out: "class Queue", note: "names' class is Queue: nothing in it says String." },
      { line: "16", stack: ["main at 16"], out: "class Queue", note: "tickets' class is the same Queue." },
    ],
  },
};

/* ------------------------------------------------------------ the home page: four versions of Duration */
export type Version = { id: string; label: string; with: string | null; out: string[]; say: string };
const VERSIONS: Version[] = [
  { id: "none", label: "No equals", with: "durNone", out: ["d1 == d2: false", "d1.equals(d2): false", "d1.equals(o): false", "set.contains(d2): false"],
    say: "Object's equals and hashCode: both ask about the object, not the span." },
  { id: "overload", label: "equals(Duration d)", with: "durOverload", out: ["d1 == d2: false", "d1.equals(d2): true", "d1.equals(o): false", "set.contains(d2): false"],
    say: "An overload: a second method named equals. A call whose argument is declared Object, like the set's, still runs Object's." },
  { id: "nohash", label: "equals(Object o)", with: "durNoHash", out: ["d1 == d2: false", "d1.equals(d2): true", "d1.equals(o): true", "set.contains(d2): false"],
    say: "An override, so every call reaches it. But the set looks d2 up by Object's hash code and searches the wrong bucket." },
  { id: "both", label: "equals and hashCode", with: null, out: ["d1 == d2: false", "d1.equals(d2): true", "d1.equals(o): true", "set.contains(d2): true"],
    say: "Both written from the length. Only == still says no: two objects." },
];

export const W6Sim = { VARIANTS, applyVariant, TRACES, PROGRAMS, lineList, VERSIONS };
type W6SimApi = typeof W6Sim;
declare global { var W6Sim: W6SimApi }
globalThis.W6Sim = W6Sim;
