/* CSE 331 week 5: the runs and arguments the pages step through, for week.js (window.W5Sim) and for
   checks/cse331/w05/verify.mjs (require).
     VARIANTS   changed copies of the lectures' files, as line edits: blank (lines left out) and replace (line -> new
                text; a "\n" in it puts in more lines under the same number). A pre.code.excerpt[data-changed] names one;
                verify.mjs builds each copy from the real file and compiles or runs it for the answer its page states.
     TRACES     the code traces. Each walks one real run a line or a few lines per step and states what is true
                after the step. week.js shows the lines `show` of `file`, rows copied from that lecture's code page, in
                core's debugger view.
                  loop     Lecture 12's app.js on the slowed server: running, waiting, requests out, the list.
                           verify.mjs runs app.js in Node with every line counted, a fake page and a fetch it answers
                           by hand, and matches every step's lines and values. A value a step doesn't name keeps its
                           last one.
                  plain    Lecture 13's Trace, and finally its TraceFinally: the stack after each step, top first (a
                           frame's handler in brackets), the exception in flight, the lines printed. verify.mjs runs
                           each under the debugger (checks/cse331/w05/java/Tracer.java) and matches the frames, the
                           throw and the output. A step marked unwind comes after a throw nothing catches: it takes
                           one frame off, and the last prints Java's trace (err), matched against the real stderr.
     CLAIMS     Section 4's removeUntil: one claim per step, written into the code after a line. Each has test(S), the
                claim as a function of a state; verify.mjs runs removeUntil on every small stack and checks each claim
                each time a run reaches its point.
     HERO       the home page's question: the end of a run of app.js, for each order of the two responses. */
import type { TraceStep } from "../../core/app.ts";
import type { Variant } from "../../core/content.ts";
/* ------------------------------------------------------------ changed copies */
const VARIANTS: Record<string, Variant> = {
  noAsync: { file: "app", label: "app.js without async on load", blank: [], replace: { 19: "function load() {" } },
  innerHtml: { file: "app", label: "show that sets innerHTML", blank: [], replace: { 13: "    item.innerHTML = message;" } },
  calcDraft: { file: "Calculator", label: "Calculator on a DraftStack", blank: [], replace: { 44: "        CalcStack stack = new DraftStack();" } },
  catchOrder: { file: "Calculator", label: "Calculator with a second catch, for DivideByZeroException", blank: [], replace: {
    61: '                } catch (CalcStack.DivideByZeroException e) { System.out.println("error: " + e.getMessage()); }' } },
  noTry: { file: "Calculator", label: "Calculator without the try", blank: [57, 59, 60, 61], replace: {} },
  fixedToString: { file: "Products", label: "Products whose toString calls getPrice", blank: [], replace: { 58: '        return name + ": $" + getPrice();' } },
  stringInCart: { file: "Products", label: "Products that adds a String to the cart", blank: [], replace: { 17: '        cart.add("skittles");' } },
  returnsCollection: { file: "Checks", label: "Checks with ArraySource's positions returning a Collection", blank: [], replace: { 4: "import java.util.Collection;", 36: "    Collection<Integer> positions(int x);" } },
  throwsException: { file: "Checks", label: "Checks with ArraySource's positions throwing Exception", blank: [], replace: { 36: "    ArrayList<Integer> positions(int x) throws Exception;" } },
  throwsNarrower: { file: "Checks", label: "Checks with ArraySource's positions throwing FileNotFoundException", blank: [], replace: { 4: "import java.io.FileNotFoundException;", 36: "    ArrayList<Integer> positions(int x) throws FileNotFoundException;" } },
  returnsList: { file: "Checks", label: "Checks with ArraySource's positions returning a List", blank: [], replace: { 36: "    List<Integer> positions(int x);" } },
  longParam: { file: "Checks", label: "Checks with ArraySource's positions taking a long", blank: [], replace: { 36: "    @Override\n    ArrayList<Integer> positions(long x);" } },
};
// The copy's lines, from the file's lines (an array of strings, line 1 first). A blanked line stays, empty, so the
// lines after it keep their numbers.
function applyVariant(lines: string[], v: string) {
  const V = VARIANTS[v];
  return lines.map((l, i) => (V.blank.includes(i + 1) ? "" : V.replace[i + 1] ?? l)).join("\n").split("\n");
}

/* ------------------------------------------------------------ the two steppers */
// line: the lines the step runs ("21-22,9-14"). ev: the event that starts the step, if one does.
/** A step as written here: lines as a list ("21-22,9-14") and the stack as "name at line [handler]", top first; week.ts
    turns them into core's TraceStep. unwind marks a step after a throw nothing catches. */
export type W5Step = Omit<TraceStep, "lines" | "frames"> & { line: string; stack?: string[]; unwind?: boolean };
/** tracer (class, method) and methods tell verify.mjs how to run it under the debugger. */
export type W5Trace = { kind: "loop" | "throw"; file: string; show: string; tracer?: [string, string]; methods?: string[]; cmd?: string; start: string; steps: W5Step[] };
const TRACES: Record<string, W5Trace> = {
  loop: {
    kind: "loop", file: "app", show: "8-16,19-23,26-37,39-40",
    start: "The server's book holds ada: hello, and the server waits ten seconds before it answers. You open the page, and while the list is still empty you type bob and hi and press Post.",
    steps: [
      { line: "39", state: [["running", "the file"], ["waiting", "nothing"]], note: "No call: post, with no parentheses, is handed to the browser as the button's callback." },
      { line: "40,20", state: [["running", "nothing: back to the loop"], ["waiting", "load"], ["requests out", "GET /api/messages"], ["list", "[]"]], note: "Line 40 calls load. fetch sends the GET, and await pauses load: it returns to line 40, the file ends, and the browser is back at its loop." },
      { line: "27-30", ev: "Post is clicked", state: [["running", "nothing: back to the loop"], ["waiting", "load, post"], ["requests out", "GET /api/messages, POST /api/messages"], ["list", "[]"]], note: "The loop runs the click's callback, post. It sends the POST and pauses at line 30. Two requests are out and nothing is running." },
      { line: "21", ev: "load's response arrives", state: [["running", "the rest of load"], ["waiting", "post"], ["load's response", '["ada: hello"]']], note: "The rest of load runs. The server answered the GET before it added bob's message, so the answer holds ada's only." },
      { line: "22,9-14", state: [["running", "nothing: back to the loop"], ["list", "[ada: hello]"]], note: "show empties the list and puts in one li per message." },
      { line: "34", ev: "post's response arrives", state: [["running", "the rest of post"], ["waiting", "nothing"], ["post's response", '["ada: hello", "bob: hi"]']], note: "The rest of post. The server added bob's message, then answered with the whole book." },
      { line: "35,9-14", state: [["list", "[ada: hello, bob: hi]"]], note: "show draws the list again, now with two items." },
      { line: "36", state: [["running", "nothing: back to the loop"], ["message box", '""']], note: "post empties the message box. The page shows both messages." },
    ],
  },
  plain: {
    kind: "throw", file: "Trace", show: "10-31", tracer: ["Trace", "main"], methods: ["main", "f", "g"], cmd: "$ java Trace",
    start: "Nothing in Trace catches. Watch the call stack: each call puts a frame on top, each return takes it off, and the throw ends frames without returning.",
    steps: [
      { line: "12", stack: ["main at 12"], out: ["main: calling f(2)"], note: "main is the only frame." },
      { line: "13,20", stack: ["f(2) at 20", "main at 13"], out: ["  f: calling g(2)"], note: "main calls f(2). A new frame goes on top, and main's frame waits at line 13, the line of the call." },
      { line: "21,26,29", stack: ["g(2) at 29", "f(2) at 21", "main at 13"], out: ["    g: 12 / 2 = 6"], note: "f calls g(2): three frames now. n is 2, so g skips the throw and prints." },
      { line: "22", stack: ["f(2) at 22", "main at 13"], out: ["  f: done"], note: "g returns. Its frame comes off, and f goes on at the line after its call." },
      { line: "14", stack: ["main at 14"], out: ["main: calling f(0)"], note: "f returns the same way. main goes on at line 14. That is the normal way out of a call." },
      { line: "15,20", stack: ["f(0) at 20", "main at 15"], out: ["  f: calling g(0)"], note: "The second call. So far it is the same as the first." },
      { line: "21,26", stack: ["g(0) at 26", "f(0) at 21", "main at 15"], cmp: "n == 0 is true", note: "f calls g(0), and this time the if is true." },
      { line: "27", stack: ["g(0) at 27", "f(0) at 21", "main at 15"], flight: "ArithmeticException: cannot divide by zero", note: "g throws. Line 29 never runs. From here on nothing returns: Java looks down the stack, frame by frame, for a catch." },
      { line: "21", unwind: true, stack: ["f(0) at 21", "main at 15"], flight: "ArithmeticException: cannot divide by zero", note: "g has no catch, so g's frame ends with no return. The exception lands in f at line 21, the line where f called g." },
      { line: "15", unwind: true, stack: ["main at 15"], flight: "ArithmeticException: cannot divide by zero", note: "f has no catch either. f's frame ends and line 22 never runs. The exception lands in main at line 15." },
      { line: "", unwind: true, stack: [], err: ['Exception in thread "main" java.lang.ArithmeticException: cannot divide by zero', "    at Trace.g(Trace.java:27)", "    at Trace.f(Trace.java:21)", "    at Trace.main(Trace.java:15)"], note: "main has no catch, so its frame ends too and line 16 never runs. No frame is left. Java prints the exception and the stack it came through, top first: the three frames at the throw, line for line." },
    ],
  },
  finally: {
    kind: "throw", file: "TraceFinally", show: "5-34", tracer: ["TraceFinally", "main"], methods: ["main", "f", "g"], cmd: "$ java TraceFinally",
    start: "main's try has a catch for ArithmeticException; f's try has only a finally. A frame inside a try shows its handler.",
    steps: [
      { line: "8", stack: ["main at 8 [catch ArithmeticException]"], out: ["main: calling f(2)"], note: "main is inside its try, so its frame carries the handler." },
      { line: "9,19,21,29,32", stack: ["g(2) at 32", "f(2) at 21 [finally]", "main at 9 [catch ArithmeticException]"], out: ["  f: calling g(2)", "    g: 12 / 2 = 6"], note: "main calls f(2), f enters its try and calls g(2). n is 2, so g doesn't throw. Three frames." },
      { line: "23", stack: ["f(2) at 23", "main at 9 [catch ArithmeticException]"], out: ["  f: finally"], note: "g returned and the try block ended normally. The finally block runs anyway." },
      { line: "25", stack: ["f(2) at 25", "main at 9 [catch ArithmeticException]"], out: ["  f: done"], note: "f goes on after the try and returns." },
      { line: "10", stack: ["main at 10 [catch ArithmeticException]"], out: ["main: calling f(0)"], note: "Still inside main's try: the handler is still there." },
      { line: "11,19,21,29", stack: ["g(0) at 29", "f(0) at 21 [finally]", "main at 11 [catch ArithmeticException]"], out: ["  f: calling g(0)"], cmp: "n == 0 is true", note: "The same three frames as before, now with n = 0." },
      { line: "30", stack: ["g(0) at 30", "f(0) at 21 [finally]", "main at 11 [catch ArithmeticException]"], flight: "ArithmeticException: cannot divide by zero", note: "g throws. g's frame has no handler, so g ends: line 32 never runs." },
      { line: "23", stack: ["f(0) at 23", "main at 11 [catch ArithmeticException]"], flight: "ArithmeticException: cannot divide by zero", out: ["  f: finally"], note: "f has no catch, but its finally runs on the way out, with the exception still in flight. Then f ends: line 25 never runs." },
      { line: "12-13", stack: ["main at 13"], out: ["main: caught: cannot divide by zero"], note: "main's frame has a catch for exactly this class: it takes the exception. The try is over, so the handler is gone." },
      { line: "15", stack: ["main at 15"], out: ["main: done"], note: "main goes on after the try statement, as on any run." },
    ],
  },
};
// "67,37-38" -> [67, 37, 38]
const lineList = (spec: string | number) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });

/* ------------------------------------------------------------ Section 4: removeUntil, claim by claim */
// The section's code, with its line numbers. A state S: snacks (the array), size, size0 (size at entry), top.
const REMOVE_UNTIL = `public boolean removeUntil() {
    while (size != 0) {
        String top = this.snacks[size - 1];
        if (top.equals("Almond Joy")) {
            return true;
        }
        size--;
    }
    return false;
}`;
/** removeUntil's state at a claim: the array, size, size at entry, and top once the loop has read it. */
type SnackState = { snacks: string[]; size: number; size0: number; top: string | undefined };
type Point = "entry" | "loopTop" | "found" | "beforeDec" | "afterDec" | "exit";
type Claim = { after: number; at: Point; label: string; claim: string; test: (S: SnackState) => boolean; note: string };
const noAJ = (S: SnackState, from: number, to: number) => S.snacks.slice(from, to).every((x) => x !== "Almond Joy");
const inv = (S: SnackState) => noAJ(S, S.size, S.size0) && S.size >= 0 && S.size <= S.snacks.length && S.size <= S.size0;
// after: the claim sits after code line `after` (0: above line 1). at: the point a run passes for verify.mjs.
const CLAIMS: Claim[] = [
  { after: 1, at: "entry", label: "P0", claim: "P0: 0 <= size <= snacks.length and size = size_0", test: (S) => S.size >= 0 && S.size <= S.snacks.length && S.size === S.size0, note: "At entry, all we know is the RI, and that size is still its starting value, size_0." },
  { after: 1, at: "entry", label: "Inv", claim: 'Inv: snacks[size .. size_0] has no "Almond Joy" and 0 <= size <= snacks.length and size <= size_0', test: inv, note: "The loop invariant, given. P0 implies it: with size = size_0, snacks[size .. size_0] is empty, so it holds no Almond Joy." },
  { after: 2, at: "loopTop", label: "", claim: "Inv and size != 0", test: (S) => inv(S) && S.size !== 0, note: "Inside the loop: the invariant, and the loop's condition was true." },
  { after: 4, at: "found", label: "P1", claim: 'P1: Inv and size != 0 and top = snacks[size - 1] and top = "Almond Joy"', test: (S) => inv(S) && S.size !== 0 && S.top === S.snacks[S.size - 1] && S.top === "Almond Joy", note: "The if was true: the top snack is an Almond Joy. Everything above it was taken off, so returning true meets the spec." },
  { after: 6, at: "beforeDec", label: "", claim: 'Inv and size != 0 and top = snacks[size - 1] and top != "Almond Joy"', test: (S) => inv(S) && S.size !== 0 && S.top === S.snacks[S.size - 1] && S.top !== "Almond Joy", note: "The if was false, so the top is not an Almond Joy." },
  { after: 7, at: "afterDec", label: "P2", claim: 'P2: snacks[size + 1 .. size_0] has no "Almond Joy" and 0 <= size + 1 <= snacks.length and size + 1 <= size_0 and size + 1 != 0 and top = snacks[size] and top != "Almond Joy"', test: (S) => { const T = { ...S, size: S.size + 1 }; return inv(T) && T.size !== 0 && S.top === S.snacks[T.size - 1] && S.top !== "Almond Joy"; }, note: "Forward over size--: the old size is size + 1, so write size + 1 for size in the claim above. It implies Inv again: the one slot added to snacks[size .. size_0] holds top, which isn't an Almond Joy." },
  { after: 8, at: "exit", label: "P3", claim: "P3: Inv and size = 0", test: (S) => inv(S) && S.size === 0, note: "After the loop: the invariant, and the condition is false. snacks[0 .. size_0] has no Almond Joy and the stack is empty, so returning false meets the spec." },
];
// removeUntil as the section writes it, calling visit(point, state) at each claim's point. Returns its result.
function runRemoveUntil(snacks: string[], size: number, visit: (at: Point, S: SnackState) => void) {
  const S: SnackState = { snacks, size, size0: size, top: undefined };
  visit("entry", { ...S });
  while (S.size !== 0) {
    visit("loopTop", { ...S });
    S.top = S.snacks[S.size - 1];
    if (S.top === "Almond Joy") { visit("found", { ...S }); return { result: true, size: S.size }; }
    visit("beforeDec", { ...S });
    S.size--;
    visit("afterDec", { ...S });
  }
  visit("exit", { ...S });
  return { result: false, size: S.size };
}

/* ------------------------------------------------------------ the home page's question */
// The run of app.js on the slowed server: load's GET is handled first, then post's POST. first: whose response
// reaches the browser first. Returns the boxes the loop runs and the list at the end.
function hero(first: "load" | "post") {
  const getAnswer = ["ada: hello"], postAnswer = ["ada: hello", "bob: hi"];
  const rest: [string, string[]][] = first === "load" ? [["the rest of load", getAnswer], ["the rest of post", postAnswer]] : [["the rest of post", postAnswer], ["the rest of load", getAnswer]];
  return { boxes: ["load, to its await", "post, to its await", ...rest.map((r) => r[0])], lists: rest.map((r) => r[1]), list: rest[1][1], book: postAnswer };
}

export const W5Sim = { VARIANTS, applyVariant, TRACES, lineList, REMOVE_UNTIL, CLAIMS, runRemoveUntil, hero };
type W5SimApi = typeof W5Sim;
declare global { var W5Sim: W5SimApi }
globalThis.W5Sim = W5Sim;
