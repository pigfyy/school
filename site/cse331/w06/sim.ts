/* CSE 331 week 6: the runs the pages step through, for week.js (window.W6Sim) and for
   checks/cse331/w06/verify.mjs (require).
     VARIANTS   changed copies of the lectures' files, as line edits: blank (lines left empty) and replace (line -> new
                text; a "\n" in it puts in more lines under the same number). A pre.code.excerpt[data-changed] names one;
                verify.mjs builds each copy from the real file, compiles it, and runs it for the answer its page states.
     TRACES     the code steppers. Each walks one real run, a line or a few lines per step, and states the values after
                the step: state [[name, value]], cmp (a comparison), out (a line the program prints), threw. inner lists
                lines of a called method that the step also lights (Duration's equals, hashCode and seconds). week.js
                shows the lines `show` of `file`, rows copied from that lecture's code page. verify.mjs runs the Java
                under the debugger (checks/cse331/w06/java/Tracer.java) and the JavaScript with a line hook, and matches
                every step's lines and every stated value.
     VERSIONS   the home page's four versions of Duration: which copy, and the four lines its main prints. */
import type { Variant } from "../../core/content.ts";
/* ------------------------------------------------------------ changed copies */
const OVERLOAD = { 32: "    /** @return whether d is the same length as this */", 34: "    public boolean equals(Duration d) {", 35: "        return seconds() == d.seconds();", 36: "    }" };
const VARIANTS: Record<string, Variant> = {
  postNoRedraw: { file: "app", label: "post that assigns messages itself", blank: [], replace: { 53: "  messages = await response.json();" } },
  durNone: { file: "Duration", label: "Duration with no equals and no hashCode", blank: [32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44], replace: {} },
  durOverload: { file: "Duration", label: "Duration whose equals takes a Duration", blank: [33, 37, 38, 39, 40, 41, 42, 43, 44], replace: OVERLOAD },
  durOverloadTagged: { file: "Duration", label: "the equals that takes a Duration, with @Override", blank: [37, 38, 39, 40, 41, 42, 43, 44], replace: OVERLOAD },
  durNoHash: { file: "Duration", label: "Duration with equals(Object) and no hashCode", blank: [40, 41, 42, 43, 44], replace: {} },
  nanoSuper: { file: "NanoDuration", label: "NanoDuration whose equals hands a Duration to super.equals", blank: [], replace: {
    30: "    /**\n     * @return whether o is a NanoDuration of the same length as this,\n     *     or a Duration of the same length in whole seconds\n     */",
    36: "        return super.equals(o);",
    40: "        Duration nd1 = new NanoDuration(5, 10, 15);",
    41: "        Duration d = new Duration(5, 10);\n        Duration nd2 = new NanoDuration(5, 10, 30);",
    42: "        System.out.println(\"d.equals(nd1): \" + d.equals(nd1));\n        System.out.println(\"nd1.equals(d): \" + nd1.equals(d));",
    43: "        System.out.println(\"d.equals(nd2): \" + d.equals(nd2));\n        System.out.println(\"nd1.equals(nd2): \" + nd1.equals(nd2));" } },
  linkedNoEq: { file: "LinkedQueue", label: "LinkedQueue without equals and hashCode", blank: [69, 70, 71, 72, 73, 74, 75, 76, 77, 78, 79, 80, 81], replace: {} },
  eqTwo: { file: "EqualQueues", label: "EqualQueues that stops after two questions", blank: [39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49], replace: {} },
  swapFixed: { file: "Calculator", label: "the swap that checks first", blank: [], replace: {
    65: "            if (stack.size() < 2) {\n                throw new CalcStack.TooFewOperandsException(\n                    \"need two numbers to swap\");\n            }\n            int a = stack.pop();" } },
  parseNoCatch: { file: "Calculator", label: "parse without its catch", blank: [81, 82, 83, 84, 85], replace: { 80: "        return Integer.parseInt(token);" } },
  catchAll: { file: "Calculator", label: "main catching Exception", blank: [], replace: { 34: "                } catch (Exception e) {" } },
  gqInt: { file: "GenericQueue", label: "the client that joins a number", blank: [], replace: { 22: "        queue.join(1234567);\n        queue.join(\"eve\");" } },
  gqPrim: { file: "GenericQueue", label: "the client with int as the type argument", blank: [], replace: { 31: "        Queue<int> tickets = new ListQueue<int>();" } },
  cheapUnbounded: { file: "Cheapest", label: "cheapest with no bound", blank: [], replace: { 38: "    public static <P> P cheapest(List<P> list) {" } },
  cartsExact: { file: "Carts", label: "total taking a List<Product>", blank: [], replace: { 39: "    public static double total(List<Product> cart) {" } },
  cartsBag: { file: "Carts", label: "total that adds a bag", blank: [], replace: { 40: "        cart.add(new Product(\"bag\", 0.1));\n        double sum = 0.0;" } },
  mintsRead: { file: "Carts", label: "addMints that reads the first element", blank: [], replace: { 53: "        SaleProduct first = list.get(0);\n    }" } },
  erasureString: { file: "Erasure", label: "instanceof Queue<String>", blank: [], replace: { 27: "        System.out.println(\"Queue<String>: \" + (o instanceof Queue<String>));" } },
  copyBoth: { file: "Copy", label: "copy with a wildcard on each parameter", blank: [], replace: { 37: "    static <T> void copy(List<? extends T> src, List<? super T> dst) {" } },
  copyBothBack: { file: "Copy", label: "copy with both wildcards, called the other way", blank: [], replace: { 28: "        copy(cart, deals);", 37: "    static <T> void copy(List<? extends T> src, List<? super T> dst) {" } },
  oqLate: { file: "ObjectQueue", label: "the client that joins bob, then 42", blank: [], replace: { 24: "        queue.join(\"bob\");", 25: "        queue.join(42);" } },
  gqStringTicket: { file: "GenericQueue", label: "the client that joins the text 41", blank: [], replace: { 32: "        tickets.join(\"41\");" } },
  cheapObject: { file: "Cheapest", label: "main that also calls cheapest on a list of Objects", blank: [], replace: { 31: "        System.out.println(\"cheapest(deals): \" + s);\n        cheapest(new ArrayList<Object>());" } },
  cheapName: { file: "Cheapest", label: "cheapest that prints the name it found", blank: [], replace: { 45: "        System.out.println(best.getName());\n        return best;" } },
  maxProduct: { file: "Max", label: "main that also calls max on a list of products", blank: [], replace: { 20: "        System.out.println(\"max(tickets): \" + max(tickets));\n        max(new ArrayList<Product>());" } },
};
// The copy's lines, from the file's lines (an array of strings, line 1 first).
function applyVariant(lines: string[], v: string) {
  const V = VARIANTS[v];
  return lines.map((l, i) => (V.blank.includes(i + 1) ? "" : V.replace[i + 1] ?? l));
}

/* ------------------------------------------------------------ code steppers: one real run each */
/** One step: the lines it runs (inner: lines of a method it calls), the values after it, and a note. */
export type StepperStep = { line: string; inner?: string; state?: [name: string, value: string][]; cmp?: string; out?: string; threw?: string; note: string };
/** One run of `file`, shown as the lines `show`. run, fn, input, methods and paths tell verify.mjs how to rerun it. */
export type Stepper = {
  file: string; show: string; lang: "js" | "java"; fn?: string; run?: string; input?: string; methods?: string[];
  paths?: Record<string, string>; start: string; steps: StepperStep[];
};
const TRACES: Record<string, Stepper> = {
  filterAda: {
    file: "first", show: "41-51", lang: "js", fn: "filter", run: "filterAda",
    start: "The page lists ada: hello and bob: hi, and nothing else in the browser holds them. You type ada in the box, so filter runs.",
    steps: [
      { line: "44", state: [["only", '"ada"']], note: "Read the box." },
      { line: "45", state: [["the page", "[ada: hello, bob: hi]"]], note: "Find the list on the page: two items." },
      { line: "46", state: [["item", '"ada: hello"']], note: "querySelectorAll hands back a fixed list of the two items. The loop starts with ada's." },
      { line: "47", cmp: '"ada: hello".startsWith("ada") is true', note: "So the if's test, its negation, is false: ada's item stays." },
      { line: "47", state: [["item", '"bob: hi"']], cmp: '"bob: hi".startsWith("ada") is false', note: "So the test is true." },
      { line: "48", state: [["the page", "[ada: hello]"]], note: "Bob's item comes off the page. It was the only copy of bob's message in the browser." },
    ],
  },
  durationMain: {
    file: "Duration", show: "27-56", lang: "java", run: "durationMain",
    start: "Duration with equals(Object) and hashCode, both written from the length in seconds. Lines inside equals, hashCode and seconds light up when a call runs them.",
    steps: [
      { line: "47-48", state: [["d1.seconds()", "99"], ["d2.seconds()", "99"]], note: "Two objects with different fields, 1 and 39 against 0 and 99. One span: 60 · 1 + 39 = 99 = 60 · 0 + 99." },
      { line: "49", note: "o is d2 under a second name, declared an Object." },
      { line: "50-51", inner: "43,29", state: [["d1.hashCode()", "99"]], note: "add asks d1 for its hash code, 99, and files d1 under that number." },
      { line: "52", out: "d1 == d2: false", note: "== asks whether the two names refer to one object. Two new expressions made two." },
      { line: "53", inner: "35-36,29", cmp: "99 == 99 is true", out: "d1.equals(d2): true", note: "The override: d2 is a Duration, so line 36 compares the two lengths." },
      { line: "54", inner: "35-36,29", cmp: "99 == 99 is true", out: "d1.equals(o): true", note: "o is declared an Object, and the same override runs: an override is picked by the object, not the declared type." },
      { line: "55", inner: "43,35-36,29", state: [["d2.hashCode()", "99"]], out: "set.contains(d2): true", note: "contains asks d2 for its hash code, 99, looks in that bucket only, finds d1 there, and calls d2.equals(d1): true." },
    ],
  },
  swap: {
    file: "Calculator", show: "17-39,49-72", lang: "java", input: "6 s p", methods: ["main", "step"],
    start: "The stack starts empty. You type 6 s p and press Enter.",
    paths: { stack: "stack.items" },
    steps: [
      { line: "18-19,21-22,25", state: [["line", '"6 s p"']], note: "main reads the line you typed." },
      { line: "26-27,29,33", state: [["token", '"6"']], note: "Not empty and not q, so main calls step inside its try." },
      { line: "50,52,54,56,58,60,62,64,70", state: [["stack", "[6]"]], note: "6 is no command, so the last branch pushes the number." },
      { line: "26-27,29,33", state: [["token", '"s"']], note: "The next token goes to step." },
      { line: "50,52,54,56,58,60,62,64", note: "s matches line 64: the swap." },
      { line: "65", state: [["a", "6"], ["stack", "[]"]], note: "The first pop takes the 6." },
      { line: "66", threw: "StackEmptyException: stack is empty", note: "The second pop finds the stack empty and throws. step has no catch, so step ends: lines 67 and 68 never run." },
      { line: "34-35", state: [["stack", "[]"]], out: "error: stack is empty", note: "main's catch is for CalcException, and a StackEmptyException is one. The 6 is gone." },
      { line: "26-27,29,33", state: [["token", '"p"']], note: "The last token goes to step." },
      { line: "50-51", out: "[]", note: "p prints the stack: empty." },
      { line: "26,21-23", note: "No tokens and no lines left, so main ends." },
    ],
  },
  objectQueue: {
    file: "ObjectQueue", show: "20-32", lang: "java", methods: ["main"],
    start: "The client of the queue of Objects. Its first comment says every element is a NetID.",
    paths: { "queue's list": "queue.queue" },
    steps: [
      { line: "22", state: [["queue's list", "[]"]], note: "An empty queue of Objects." },
      { line: "23", state: [["queue's list", "[ada]"]], note: "A String is an Object." },
      { line: "24", state: [["queue's list", "[ada, 1234567]"]], note: "The mistake. javac accepts it: join takes an Object, and Java wraps the int in an Integer, which is one." },
      { line: "25", state: [["queue's list", "[ada, 1234567, eve]"]], note: "Three elements, one of them not a NetID." },
      { line: "28", cmp: "queue.size() > 0 is true", note: "Three are waiting." },
      { line: "29", state: [["netid", '"ada"']], note: "next returns an Object; the cast checks that it is a String, while the program runs. It is." },
      { line: "30", out: "now helping ada", note: "The first element was a String." },
      { line: "28", cmp: "queue.size() > 0 is true", note: "Two are waiting." },
      { line: "29", threw: "ClassCastException", note: "next returns the Integer, and the cast throws: an Integer is not a String. The mistake was on line 24, five lines earlier." },
    ],
  },
};
const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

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

export const W6Sim = { VARIANTS, applyVariant, TRACES, lineList, VERSIONS };
type W6SimApi = typeof W6Sim;
declare global { var W6Sim: W6SimApi }
globalThis.W6Sim = W6Sim;
