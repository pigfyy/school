/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.js reads them through
   window.WEEK.keys. checks/cse331/w05/verify.mjs recomputes every computed key from real runs (app.js in Node, the
   lectures' Java and its changed copies) or by brute force, and compares. For multiple choice and data-options parts,
   `answer` is the correct option's id. Feedback names the likely wrong idea and never gives the answer. The exact
   grader reads feedback from miscon (value -> tag) and messages (tag -> text); every other type reads misconceptions.
   verify.mjs grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception, MisconTable } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const int = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "int", answer, misconceptions });
const output = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "output", answer, misconceptions });
const text = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "text", answer, misconceptions });
const exact = (answer: string, miscon: MisconTable = {}, messages: Record<string, string> = {}): AnswerSpec => ({ type: "exact", answer, miscon, messages });
const reps = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "set", answer, tokens: ["1", "2", "3"], misconceptions });
const self: AnswerSpec = { type: "self" };

export const keys: Keys = {
  /* ================================================================ Lecture 12 */
  "cse331-w5-l12-qc-text": choice("typed", [m("bold", "text-parsed", "Line 13 sets textContent. Does setting text read tags out of the string?")]),
  "cse331-w5-l12-qc-inner": choice("bold", [m("typed", "inner-text", "This copy sets innerHTML, which reads the string as HTML.")]),
  "cse331-w5-l12-qc-promise": choice("promise", [
    m("response", "fetch-waits", "Without await, fetch doesn't wait for the server. What can it hand back before any answer has come?"),
    m("list", "fetch-json", "Even with an answer, the list needs response.json() and a second await."),
  ]),
  "cse331-w5-l12-qc-noasync": int("0", [
    m("1", "load-only", "The browser reads the whole file first, and the error is in it. Does line 40 run?"),
    m("2", "all-run", "An await in a function not declared async is a syntax error. What does the browser do with a file that has one?"),
  ]),
  "cse331-w5-l12-qc-pieces": int("3", [m("2", "count-awaits", "Count the awaits in post, then add one: the part before the first await is a piece too.")]),
  "cse331-w5-l12-qc-next": choice("arrive", [
    m("called", "call-order", "The rest of a function is the callback for its promise. When does the loop run a callback?"),
    m("file", "file-order", "Where a function sits in the file doesn't decide when its callback runs."),
  ]),
  "cse331-w5-l12-qc-404": int("404", [m("200", "all-200", "Line 46 and the two else-ifs test the path. Does /favicon.ico match any of them?")]),
  "cse331-w5-l12-p-visit.count": int("4", [
    m("3", "no-icon", "The browser in this question also asks for its tab's icon."),
    m("2", "first-guestbook", "Line 13 asks for the program, and the program asks for the messages: both are requests."),
  ]),
  "cse331-w5-l12-p-visit.who": choice("api", [
    m("page", "page-request", "The browser asks for the page before any program has run."),
    m("app", "script-tag", "The browser asks for app.js when it reaches line 13 of the page. Which request does app.js itself send?"),
    m("icon", "icon-request", "The browser asks for its icon on its own."),
  ]),
  "cse331-w5-l12-p-visit.refresh": int("0", [m("1", "refresh-posts", "Refresh repeats the request the page came from. Did this page come from a POST?")]),
  "cse331-w5-l12-qc-thread": yesno("no", [m("yes", "two-at-once", "The browser runs the program on one thread. A function that waits at an await isn't running.")]),
  "cse331-w5-l12-p-order.third": choice("post", [m("load", "call-order", "The loop runs the rest of a function when its answer reaches the browser. Whose answer arrives first here?")]),
  "cse331-w5-l12-p-order.shows": yesno("no", [m("yes", "last-wins", "Each rest ends with show, which replaces the whole list. Which show runs last, and what did its answer hold?")]),
  "cse331-w5-l12-p-order.book": yesno("yes", [m("no", "page-is-book", "The server handled the POST and added the message. The page is only a picture of what the browser was last told.")]),
  "cse331-w5-l12-p-async.list": choice("empty", [m("ada", "load-ran", "The browser refused the whole file. Did line 40's call of load run?")]),
  "cse331-w5-l12-p-async.line": int("39", [
    m("40", "load-line", "Line 40 calls load, which loads the list. Which line connects the button to post?"),
    m("26", "post-line", "Line 26 only declares post. Which line hands it to the button?"),
  ]),
  "cse331-w5-l12-p-json.out": output('["Eve: say \\"hi\\""]', [
    m('["Eve: say "hi""]', "unescaped", "A quote inside a JSON string would end the string. Line 92 writes each one differently."),
    m('[Eve: say \\"hi\\"]', "no-quotes", "Line 91 puts each string in double quotes."),
    m('Eve: say \\"hi\\"', "no-brackets", "Line 94 puts the list in square brackets."),
  ]),
  "cse331-w5-l12-p-json.empty": output("[]", [m('[""]', "empty-string", "With no strings there is nothing to quote. What does joining nothing give?")]),
  "cse331-w5-l12-p-manual.relies": int("13", [
    m("11", "list-line", "Line 11 relies on a list. Which line uses each element as text?"),
    m("21", "json-line", "Line 21 relies on JSON. Which line uses each element as text?"),
  ]),
  "cse331-w5-l12-p-manual.sentence": self,

  /* ================================================================ Section 4 */
  "cse331-w5-s4-qc-add3": yesno("no", [m("yes", "modifies-must", "@modifies says add may change this. What does @effects say when this_0 already contains n?")]),
  "cse331-w5-s4-qc-static": choice("same", [m("four", "static-mutates", "The static method has no @modifies clause. What does that promise about old?")]),
  "cse331-w5-s4-qc-sorted": yesno("no", [m("yes", "end-sorted", "add puts 1 at index size, after 2 and 3. Is [2, 3, 1] sorted?")]),
  "cse331-w5-s4-qc-empty": choice("empty", [
    m("ri", "ri-says", "The RI is only 0 <= size <= snacks.length. It says nothing about Almond Joys."),
    m("spec", "spec-says", "The spec says what to do, not what the array holds. Look at the range snacks[size .. size_0] when size = size_0."),
  ]),
  "cse331-w5-s4-p-spec.size": int("3", [
    m("4", "dup-counted", "A set holds each number once. T.add(7) and T.add(5) found theirs already there."),
    m("5", "all-added", "Two of the three numbers were already in T."),
  ]),
  "cse331-w5-s4-p-spec.changed": yesno("no", [m("yes", "modifies-must", "7 was already in T. What does add's @effects say then?")]),
  "cse331-w5-s4-p-spec.spec": self,
  "cse331-w5-s4-p-contains.binary": reps("3", [
    m("1,2,3", "binary-any", "Binary search finds a value only in a sorted range. Which RI promises one?"),
    m("2,3", "no-dups-enough", "No duplicates doesn't make the range sorted. The worked example on the page breaks binary search on an array with no duplicates."),
  ]),
  "cse331-w5-s4-p-contains.loop": reps("1,2,3", [m("2,3|3|2", "loop-needs", "The loop looks at every element of elems[0 .. size]. Does it need any order, or no duplicates?")]),
  "cse331-w5-s4-p-contains.value": text("false", [m("true", "found-it", "Follow the search: index 1 holds 1, which is less than 3, so it goes right. Does it ever look at index 0?")]),
  "cse331-w5-s4-p-mutators.add": reps("1,2", [
    m("1,2,3", "add-sorted", "add puts n at the end. Does that keep the array sorted?"),
    m("1", "add-dups", "add checks contains first, so it never adds a duplicate."),
  ]),
  "cse331-w5-s4-p-mutators.remove": reps("2", [
    m("2,3", "remove-sorted", "Representation (3) is sorted, but may it hold a number twice? remove stops at the first copy."),
    m("1,2,3", "remove-any", "remove takes out the first copy only. Which representations can hold a second one?"),
  ]),
  "cse331-w5-s4-p-mutators.left": yesno("yes", [m("no", "all-copies", "remove returns after the first copy. What is left in elems[0 .. size]?")]),
  "cse331-w5-s4-p-checkrep.first": yesno("no", [m("yes", "whole-array", "Look at elems[0 .. 3], the first three elements: is any number there twice?")]),
  "cse331-w5-s4-p-checkrep.second": yesno("yes", [m("no", "whole-array", "Only the first size elements are in the set. With size = 2, is the second 4 one of them?")]),
  "cse331-w5-s4-p-checkrep.code": self,
  "cse331-w5-s4-p-exposure.ri": yesno("no", [m("yes", "copy-returned", "elements returns the field itself, not a copy. What is elems after a[0] = 9?")]),
  "cse331-w5-s4-p-exposure.nine": text("false", [m("true", "search-finds", "Binary search on [9, 2, 3]: index 1 holds 2, less than 9, so it goes right. Does it ever look at index 0?")]),
  "cse331-w5-s4-p-exposure.fix": choice("copy", [
    m("final", "final-fixes", "final stops the field from being reassigned. Does it stop a[0] = 9?"),
    m("private", "private-fixes", "A private method can't be called by clients at all, so the method is no longer useful."),
  ]),
  "cse331-w5-s4-p-loop.size": int("2", [
    m("1", "removes-aj", "The spec says the Almond Joy is not removed."),
    m("3", "no-removal", "KitKat is on top and isn't an Almond Joy."),
  ]),
  "cse331-w5-s4-p-loop.none": int("0", [m("2", "nothing-removed", "With no Almond Joy, the spec says remove all elements.")]),
  "cse331-w5-s4-p-loop.check": self,

  /* ================================================================ Lecture 13 */
  "cse331-w5-l13-qc-lines": int("6", [
    m("7", "f-done", "After g(0) throws, does f get to print f: done?"),
    m("8", "main-done", "Nothing catches, so neither f: done nor main: done prints the second time."),
  ]),
  "cse331-w5-l13-qc-frame": choice("call", [
    m("throw", "throw-line", "The trace's top line is the throw. This is f's frame, below it."),
    m("last", "last-done", "A frame records the line it is at, and f is still at its call of g."),
  ]),
  "cse331-w5-l13-qc-finally": int("2", [m("1", "finally-throw-only", "The finally runs on every way out of the try: the normal end, too.")]),
  "cse331-w5-l13-qc-fdone": yesno("no", [m("yes", "f-resumes", "f has no handler. When the exception reaches f's frame, does f go on to its next line?")]),
  "cse331-w5-l13-qc-order": yesno("no", [m("yes", "order-free", "Java takes the first catch whose class matches. Can a DivideByZeroException ever get past the catch for CalcException?")]),
  "cse331-w5-l13-qc-status": int("0", [m("1", "nonzero", "The catch took the exception, and main returned normally.")]),
  "cse331-w5-l13-qc-draft": output("[]", [m("[6, 0]", "draft-unchanged", "Line 72 runs before line 73 checks. What does it do to the stack?")]),
  "cse331-w5-l13-qc-five": output("[5]", [
    m("[]", "pop-first", "Line 66 checks the size before anything is popped."),
    m("error: need two numbers to divide", "error-line", "That line is printed for the /. The question asks what p prints."),
  ]),
  "cse331-w5-l13-p-catch.next": output("main: caught: cannot divide by zero", [
    m("  f: done|f: done", "f-resumes", "f has no handler, so it ends at its call of g."),
    m("main: done", "skip-catch", "Control goes to the catch block before it goes on after the try."),
  ]),
  "cse331-w5-l13-p-catch.ended": choice("gf", [
    m("g", "f-resumes", "f has no handler: when the exception reaches its frame, f ends too."),
    m("all", "main-ends", "main's frame has the matching catch, and goes on after it."),
  ]),
  "cse331-w5-l13-p-catch.status": int("0", [m("1", "nonzero", "The exception was caught, and main returned normally.")]),
  "cse331-w5-l13-p-notry.top": int("71", [m("89", "caller-line", "The first frame is the one that threw, inside ListStack.")]),
  "cse331-w5-l13-p-notry.frames": int("3", [m("2", "no-step", "step is a frame too: main calls it, and it calls divide.")]),
  "cse331-w5-l13-p-notry.main": int("58", [m("57", "copy-numbers", "In this copy the try is gone, but the call of step keeps its line number.")]),
  "cse331-w5-l13-qc-wide": yesno("yes", [m("no", "exact-class", "A catch takes its class and every class that extends it. ArithmeticException extends RuntimeException, which extends Exception.")]),
  "cse331-w5-l13-p-parse.error": output("error: don't understand 'x'", [m("error: x|don't understand 'x'", "message-shape", "main's catch prints \"error: \" and the exception's message. Lines 104 and 105 build the message.")]),
  "cse331-w5-l13-p-parse.stack": output("[1, 2]", [m("[1, 2, x]|[1, 2, 0]", "pushed", "Line 91 calls parse first. Does push run when parse throws?")]),
  "cse331-w5-l13-p-parse.kept": yesno("yes", [m("no", "pushed", "parse throws before anything is pushed. Is the stack what it was before x?")]),
  "cse331-w5-l13-p-draft.after": output("[]", [m("[6, 0]", "draft-unchanged", "Line 72 pops both numbers before line 73 checks the divisor.")]),
  "cse331-w5-l13-p-draft.fails": int("1", [m("2", "one-number", "On one number, line 68 throws before anything is popped. Does that test still pass?")]),
  "cse331-w5-l13-p-draft.fix": choice("before", [
    m("catch", "catch-fix", "Catching inside divide would hide the exception the spec says to throw, and the numbers would still be gone."),
    m("spec", "spec-fix", "Clients like main's catch rely on that promise. Change the code, not the promise."),
  ]),

  /* ================================================================ Lecture 14 */
  "cse331-w5-l14-qc-puppy": choice("woof", [m("dots", "declared-type", "The object is a Puppy. Look for sound starting at Puppy and going up."), m("yip", "wrong-method", "Puppy overrides greet, not sound. Which class nearest Puppy writes sound?")]),
  "cse331-w5-l14-qc-yip": choice("yip", [m("says-woof", "inherited-greet", "Puppy writes its own greet. Which class's greet runs on a Puppy?"), m("says-dots", "declared-type", "The object is a Puppy, so its own methods run first.")]),
  "cse331-w5-l14-qc-gumline": exact("4", { "3": "dispatch-field" }, { "dispatch-field": "That is the discounted price. Does toString call getPrice, or read the field?" }),
  "cse331-w5-l14-qc-gumtotal": exact("3", { "4": "total-field" }, { "total-field": "total calls getPrice. Which getPrice runs on a SaleProduct?" }),
  "cse331-w5-l14-qc-string": yesno("no", [m("yes", "any-object", "add takes a Product. Does String reach Product by any extends or implements?")]),
  "cse331-w5-l14-qc-first": yesno("yes", [m("no", "stronger-post-bad", "The preconditions are the same. Is the smallest index with a[i] == x an index with a[i] == x?")]),
  "cse331-w5-l14-qc-fixpf": choice("minus1", [m("anyindex", "weaker-post", "The precondition is still stronger than Finder's, and now the return is weaker too."), m("nonempty", "more-pre", "Another @requires makes the precondition stronger still.")]),
  "cse331-w5-l14-qc-list": yesno("yes", [m("no", "must-throw", "An override may declare fewer checked exceptions, even none, and the same return type is allowed.")]),
  "cse331-w5-l14-qc-immutable": choice("5by2", [m("5by5", "square-result", "Square inherits withWidth word for word. Whose height does line 54 use?"), m("2by2", "mutates", "withWidth returns a new rectangle. What are its width and height?")]),
  "cse331-w5-l14-p-ticket.price": exact("5", { "10": "declared-type" }, { "declared-type": "t is declared a Ticket, but the object is a ChildTicket. Which price() runs?" }),
  "cse331-w5-l14-p-ticket.label": exact("10", { "5": "field-read" }, { "field-read": "label reads the field base. Does overriding price() change the field?" }),
  "cse331-w5-l14-p-ticket.receipt": exact("5", { "10": "receipt-field" }, { "receipt-field": "receipt calls price(). Which class's price() runs on this object?" }),
  "cse331-w5-l14-p-rings.ring": yesno("yes", [m("no", "one-step", "The chain may be more than one step: Ring, then Circle, then Shape.")]),
  "cse331-w5-l14-p-rings.circle": yesno("no", [m("yes", "chain-down", "The chain only goes up from the object's class. Does Circle extend Ring?")]),
  "cse331-w5-l14-p-rings.declared": yesno("no", [m("yes", "object-not-declared", "The compiler knows only the declared type of s. Is every Shape a Circle?")]),
  "cse331-w5-l14-p-halver.any": yesno("yes", [m("no", "weaker-pre-bad", "A weaker precondition is allowed: AnyHalver accepts every call Halver does, and on those returns the same.")]),
  "cse331-w5-l14-p-halver.positive": yesno("no", [m("yes", "stronger-pre-ok", "Halver allows half(-4). What does PositiveHalver promise on that call?")]),
  "cse331-w5-l14-p-halver.loose": yesno("no", [m("yes", "weaker-post-ok", "On half(4), Halver promises 2. May LooseHalver return something else?")]),
  "cse331-w5-l14-p-reader.arraylist": yesno("yes", [m("no", "same-return", "An override may return a subtype of the declared return type, and declare fewer exceptions.")]),
  "cse331-w5-l14-p-reader.collection": yesno("no", [m("yes", "return-wider", "An override may return the same type or a subtype. Is Collection a subtype of List?")]),
  "cse331-w5-l14-p-reader.exception": yesno("no", [m("yes", "exception-wider", "An override may declare the same checked exceptions, fewer, or narrower ones. Is Exception narrower than IOException?")]),
  "cse331-w5-l14-p-widen.ret": int("12", [m("16", "area-after", "widen returns w times the height it saved before the call.")]),
  "cse331-w5-l14-p-widen.area": int("16", [m("12", "trust-return", "Square's setWidth sets both sides. What are they now?")]),
  "cse331-w5-l14-p-widen.composed": yesno("no", [m("yes", "is-a", "Without extends or implements, a Square isn't a Java subtype of Rectangle.")]),
};
(globalThis.WEEK ||= {}).keys = keys;
