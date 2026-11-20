/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
   window.WEEK.keys. checks/cse331/w07/verify.ts recomputes every computed key from real runs (each program compiled
   and run in a fresh directory, files and crash points included) and compares. For multiple choice and data-options
   parts, `answer` is the correct option's id. Feedback names the likely wrong idea and never gives the answer;
   verify.ts grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const int = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "int", answer, misconceptions });
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];

export const keys: Keys = {
  /* ================================================================ Lecture 18 */
  "cse331-w7-l18-qc-third": choice("cy", [
    m("all", "remembers", "Where does the third run's Book come from? Is anything left of the first two runs?"),
    m("bobcy", "last-run", "The second run's list ended with the second run."),
  ]),
  "cse331-w7-l18-qc-batch": choice("run", [
    m("session", "interactive", "That's an interactive program. A batch program has one input and one run."),
    m("forever", "persistent", "The report goes to the screen, not to a file. Does the next run read anything this one left?"),
  ]),
  "cse331-w7-l18-qc-noarg": yesno("no", yes("Which method writes the file, and is it called when args is empty?")),
  "cse331-w7-l18-qc-between": choice("empty", [
    m("old", "untouched", "What does new FileOutputStream do to a file that exists?"),
    m("new", "written", "out.write hasn't run yet."),
  ]),
  "cse331-w7-l18-qc-empty": choice("empty", [
    m("blank", "throws", "The file exists, with no lines. What does readAllLines return for it?"),
    m("one", "old-input", "The test chose a different input file this time."),
  ]),
  "cse331-w7-l18-qc-allowed": yesno("no", yes("The promise is about posts that got an answer. Did this one?")),
  "cse331-w7-l18-qc-after": choice("new", [
    m("empty", "before-write", "This time the write has already run when the crash comes."),
    m("old", "not-closed", "halt stops the program, but the bytes were already handed to the operating system, which keeps running."),
  ]),
  "cse331-w7-l18-qc-first": yesno("yes", no("Opening for writing creates the file when there is none, before the crash point.")),
  "cse331-w7-l18-qc-tmp": yesno("no", yes("Which file does the constructor read?")),
  "cse331-w7-l18-qc-gap": choice("empty", [
    m("old", "old", "The old book was just deleted. What does the constructor do when there's no book.txt?"),
    m("new", "new", "The new book is still under the name book.txt.tmp. Does the constructor read that?"),
  ]),
  "cse331-w7-l18-qc-halt": yesno("no", yes("halt stops the program. Who writes the waiting bytes to the disk, and is it still running?")),
  "cse331-w7-l18-qc-lazy": choice("lazyfs", [
    m("written", "halt-test", "That crash halts the program. The operating system still writes the bytes, with or without the sync."),
    m("opened", "halt-test", "That crash halts the program, and comes before the bytes are even written."),
  ]),
  "cse331-w7-l18-qc-who": choice("reasoning", [
    m("testing", "two-points", "Those tests cover only the two points they crash at. What covers every point?"),
    m("tools", "compiler", "The compiler checks types, not what a crash leaves in a file."),
  ]),
  "cse331-w7-l18-qc-append": choice("half", [
    m("empty", "truncate", "Appending opens the file without cutting it short."),
    m("old", "atomic-append", "An append changes the only copy in place, partway."),
  ]),
  "cse331-w7-l18-p-visits.third": int("3", [m("1", "forgets", "count.txt keeps the count between runs.")]),
  "cse331-w7-l18-p-visits.bad": yesno("no", yes("What does Integer.parseInt do with \"ten\"?")),
  "cse331-w7-l18-p-visits.again": yesno("no", yes("Did the crashed run change count.txt?")),
  "cse331-w7-l18-qc-memvisits": int("1", [m("3", "static-persists", "A static field lives in the program's memory. Does it outlast the run?")]),
  "cse331-w7-l18-p-inplace.crash": choice("empty", [
    m("light", "untouched", "Opening the file for writing changes it before the crash point."),
    m("dark", "written", "The crash comes before the write."),
  ]),
  "cse331-w7-l18-p-inplace.next": choice("blue", [m("empty", "stuck", "This run has no crash: it opens and writes.")]),
  "cse331-w7-l18-p-order.told": yesno("yes", no("Which runs first, the println or the crash point?")),
  "cse331-w7-l18-p-order.file": yesno("no", yes("The crash point comes before writeString.")),
  "cse331-w7-l18-p-order.order": choice("save", [m("print", "print-first", "Put a crash between the print and the save. What has the user been told, and what is saved?")]),
  "cse331-w7-l18-p-moved.file": choice("light", [
    m("dark", "moved", "The crash comes before the move."),
    m("empty", "truncated", "Nothing in this save opens settings.txt for writing."),
  ]),
  "cse331-w7-l18-p-moved.tmp": choice("dark", [
    m("none", "no-tmp", "writeString ran before the crash point."),
    m("light", "old-tmp", "Which theme was written to the second file?"),
  ]),
  "cse331-w7-l18-p-moved.next": choice("blue", [m("dark", "reads-tmp", "The next run writes its own setting to the second file first.")]),
  "cse331-w7-l18-p-sync.same": yesno("no", yes("The program halts; does the operating system still write the bytes?")),
  "cse331-w7-l18-p-sync.when": choice("power", [
    m("halt", "halt", "After a halt the operating system keeps running and writes the waiting bytes."),
    m("both", "both", "After a halt the operating system keeps running and writes the waiting bytes."),
  ]),
  "cse331-w7-l18-p-notes.count": int("3", [m("2", "two-adds", "readAllLines counts lines, not adds. How many lines does the file have?")]),
  "cse331-w7-l18-p-notes.fixed": int("3", [m("2", "fixed-file", "Fixing add changes the code. Does it change notes.txt?")]),

  /* ================================================================ Section 6 */
  "cse331-w7-s6-qc-literal": yesno("no", yes("== asks whether a and b are one object. How many objects did new make?")),
  "cse331-w7-s6-qc-oo": choice("object", [m("thing", "runtime-pick", "The compiler picks the method from declared types. o is declared an Object.")]),
  "cse331-w7-s6-qc-contains": yesno("no", yes("contains calls equals(Object). Does Thing override that one?")),
  "cse331-w7-s6-qc-height": yesno("yes", no("Two equal rectangles have the same height. Do they get the same code?")),
  "cse331-w7-s6-qc-area": yesno("yes", no("Compute 2 × 3 and 1 × 6.")),
  "cse331-w7-s6-p-coin.ab": choice("coin", [m("object", "always-object", "b is declared a Coin, so equals(Coin) fits the call.")]),
  "cse331-w7-s6-p-coin.abv": choice("true", [m("false", "identity", "Coin's equals compares cents.")]),
  "cse331-w7-s6-p-coin.aob": choice("object", [m("coin", "runtime-pick", "ob is declared an Object. Which equals methods accept an Object?")]),
  "cse331-w7-s6-p-coin.aobv": choice("false", [m("true", "compares-cents", "Object's equals asks whether they are one object.")]),
  "cse331-w7-s6-p-coin.cast": choice("true", [m("false", "cast-ignored", "After the cast, the argument is declared a Coin.")]),
  "cse331-w7-s6-p-tag.override": yesno("no", yes("Does Object have an equals that takes a Coin?")),
  "cse331-w7-s6-p-tag.comment": yesno("yes", no("A line starting with // is a comment.")),
  "cse331-w7-s6-p-ticket.seat": yesno("yes", no("Two equal tickets have the same seat.")),
  "cse331-w7-s6-p-ticket.buyer": yesno("no", yes("Two equal tickets can have different buyers.")),
  "cse331-w7-s6-p-ticket.sum": yesno("yes", no("Two equal tickets have the same show and the same seat.")),
  "cse331-w7-s6-p-ticket.all": yesno("no", yes("Objects.hash mixes in every value it is given, the buyer too.")),
  "cse331-w7-s6-p-ticket.collide": choice("show", [
    m("buyer", "equal-pair", "Those two tickets are equal. A collision is two unequal objects with one code."),
    m("seat", "different-codes", "Seats 5 and 6 get codes 5 and 6."),
  ]),
  "cse331-w7-s6-qc-nohash": yesno("no", yes("Without hashCode, each Spot gets Object's, made for the object. Which bucket does the set search?")),
  "cse331-w7-s6-p-word.ws": choice("true", [m("false", "case", "equalsIgnoreCase ignores case.")]),
  "cse331-w7-s6-p-word.sw": choice("false", [m("true", "string-knows", "This call runs String's equals. Is a Word a String?")]),
  "cse331-w7-s6-p-word.which": choice("symmetric", [
    m("reflexive", "reflexive", "Does a Word equal itself?"),
    m("null", "null", "null is not a Word or a String, so the last line runs."),
  ]),
  "cse331-w7-s6-p-arrays.same": yesno("no", yes("== asks whether they are one object.")),
  "cse331-w7-s6-p-arrays.elems": yesno("yes", no("Compare the elements one by one.")),
  "cse331-w7-s6-p-arrays.kind": choice("obs", [
    m("beh", "mutation", "A change to a showed b didn't change. That's a sequence of operations telling them apart."),
    m("none", "reading", "Without changing either, can reading tell them apart?"),
  ]),
};
(globalThis.WEEK ||= {}).keys = keys;
