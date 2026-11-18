/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.js reads them through
   window.WEEK.keys. checks/cse331/w06/verify.ts recomputes every computed key from real runs (the JavaScript on a fake
   page, the Java compiled and run, every "does javac accept it?" compiled) and compares. For multiple choice and
   data-options parts, `answer` is the correct option's id. Feedback names the likely wrong idea and never gives the
   answer. The exact grader reads feedback from miscon (value -> tag) and messages (tag -> text); every other type reads
   misconceptions. verify.ts grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception, MisconTable } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const int = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "int", answer, misconceptions });
const output = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "output", answer, misconceptions });
const text = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "text", answer, misconceptions });
const self: AnswerSpec = { type: "self" };
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];
const SPACING = "Write it as p does: square brackets, and a comma and a space between numbers.";

export const keys: Keys = {
  /* ================================================================ Lecture 15 */
  "cse331-w6-l15-qc-three": choice("2", [
    m("3", "restores", "Clearing the box runs filter with the empty text, which removes nothing. Does it put anything back?"),
    m("1", "too-many", "Typing ada removed only the items that don't start with ada."),
  ]),
  "cse331-w6-l15-qc-post": choice("all", [
    m("ada", "box-read", "This show takes the server's list and draws every message in it. Does it read the box?"),
    m("ada-eve", "keeps-filter", "The list is emptied and drawn again from the server's answer, which holds every message."),
  ]),
  "cse331-w6-l15-qc-length": choice("2", [m("1", "page-count", "That is how many items the page shows. Does show change the variable?")]),
  "cse331-w6-l15-qc-twice": choice("ada", [
    m("all", "unfiltered", "update calls show, and show reads the box before it draws."),
    m("eve", "newest", "show draws every message in the variable that starts with the box's text."),
  ]),
  "cse331-w6-l15-qc-reset": choice("2", [m("0", "assign-redraws", "Assigning a variable doesn't redraw anything. What draws the page?")]),
  "cse331-w6-l15-qc-when": choice("mid", [
    m("between", "between", "Between events is when the claim must hold: every callback leaves it true before it returns."),
    m("never", "never", "Halfway through show, the list is half drawn."),
  ]),
  "cse331-w6-l15-qc-filter": choice("2", [m("1", "filter-mutates", "That is how many line 19 keeps in shown. filter returns a new list; does it change messages?")]),
  "cse331-w6-l15-qc-onchange": choice("setonly", [
    m("load", "load-key", "load runs once, after the first drawing (line 17)."),
    m("nothing", "browser-owns", "The box's text is state here. Line 24 says what a keystroke does."),
  ]),
  "cse331-w6-l15-qc-breaks": choice("inner", [
    m("update", "update-breaks", "update assigns the variable and redraws: it is how the claim is kept."),
    m("count", "count-breaks", "Reading the variable changes neither the variable nor the page."),
  ]),

  "cse331-w6-l15-p-names.page": int("2", [m("3", "redrawn", "hideBob removes an item from the page, and nothing has redrawn it since.")]),
  "cse331-w6-l15-p-names.kept": int("3", [m("2", "page-is-data", "hideBob changes the page's list. Does it touch the variable names?")]),
  "cse331-w6-l15-p-names.again": int("3", [m("2", "stays-gone", "show empties the list and draws every name in the variable.")]),
  "cse331-w6-l15-p-counter.shown": int("3", [m("0", "reset-redraws", "reset assigns count. Which line would redraw the page?")]),
  "cse331-w6-l15-p-counter.next": int("1", [m("4", "reset-ignored", "add reads count, and reset set it to 0.")]),
  "cse331-w6-l15-p-counter.who": choice("reset", [
    m("add", "add", "add goes through update, which assigns and redraws."),
    m("show", "show", "show reads count. It never assigns it."),
  ]),
  "cse331-w6-l15-p-ri.fields": choice("both", [
    m("var", "var-only", "The claim says what the page's list shows. What two things does it relate?"),
    m("book", "book", "The server's book is not in the browser. The claim is about the variable and the page."),
  ]),
  "cse331-w6-l15-p-ri.methods": choice("callbacks", [
    m("update", "update-only", "update is called by load and post. What does the browser itself run, one at a time?"),
    m("lines", "lines", "A method runs as a whole, and the claim may be false while it runs. What does the browser run as a whole?"),
  ]),
  "cse331-w6-l15-p-ri.ctor": choice("load", [
    m("key", "first-key", "Before any keystroke, the page already shows the messages. What drew them?"),
    m("click", "click", "A click runs post, a method like the others. What runs once, at the start?"),
  ]),
  "cse331-w6-l15-p-ri.when": choice("between", [
    m("always", "always", "Halfway through show the list is half drawn."),
    m("after", "after-update", "show runs on a keystroke without update, and leaves the claim true too."),
  ]),
  "cse331-w6-l15-p-empty.where": choice("before", [
    m("after", "after-send", "By line 53 the request has already gone to the server."),
    m("show", "hide", "That only hides the message on this page; the server would store it."),
  ]),
  "cse331-w6-l15-p-empty.server": choice("anyone", [
    m("late", "late", "The page's check runs before the fetch. Who else can send the server a request?"),
    m("slow", "slow", "Speed isn't the reason. Who else can send the server a request?"),
  ]),
  "cse331-w6-l15-p-server.requests": int("3", [m("1", "one-request", "The input event fires on every keystroke, and each sends its own request.")]),
  "cse331-w6-l15-p-server.gets": choice("nocopy", [
    m("faster", "faster", "Each keystroke would now wait for an answer over the network."),
    m("offline", "offline", "With no network there would be no answer at all."),
  ]),

  /* ================================================================ Section 5 */
  "cse331-w6-s5-qc-extends": yesno("no", yes("Follow it on the square: setWidth(4) makes the side 4, then setHeight(2) makes it 2. What is width × height?")),
  "cse331-w6-s5-qc-swap12": output("[2, 1]", [
    m("[1, 2]", "unswapped", "That is the stack before s. s swaps the top two."),
    m("[2,1]|2 1|2, 1|[2 1]", "format", SPACING),
  ]),
  "cse331-w6-s5-qc-abc": output("[5]", [
    m("error: don't understand 'abc'", "error-line", "That is what abc prints. The question asks what p prints."),
    m("[]", "abc-clears", "A command that fails leaves the stack as it was; the 5 was pushed before."),
    m("5", "format", SPACING),
  ]),
  "cse331-w6-s5-qc-nfe": yesno("no", yes("A catch takes its class and the classes that extend it. Look at the tree: is NumberFormatException under CalcException?")),
  "cse331-w6-s5-p-shapes.sqrect": yesno("no", yes("Compare setWidth's two specifications. Can a Rectangle's client still change width and height independently?")),
  "cse331-w6-s5-p-shapes.rectimm": yesno("yes", no("Rectangle has both of ImmutableRectangle's methods, with the same specifications. Do extra methods hurt a client that never calls them?")),
  "cse331-w6-s5-p-shapes.immsq": yesno("yes", no("An immutable rectangle promises only its two observers. Does a square keep those promises?")),
  "cse331-w6-s5-p-shapes.immrect": yesno("no", yes("A behavioral subtype needs every method of the supertype. Does ImmutableRectangle have setWidth?")),
  "cse331-w6-s5-p-swap.twice": output("[3, 4]", [
    m("[4, 3]", "once", "There are two s commands."),
    m("[3,4]|3 4|3, 4", "format", SPACING),
  ]),
  "cse331-w6-s5-p-swap.fixed": output("[6]", [m("[]", "pops-first", "The fixed copy checks the size before it pops anything.")]),
  "cse331-w6-s5-p-swap.which": choice("few", [
    m("empty", "empty", "The fixed copy throws before either pop runs."),
    m("none", "none", "The fixed copy's first line throws when the stack has fewer than two numbers."),
  ]),
  "cse331-w6-s5-p-parse.stops": choice("trace", [
    m("error", "translated", "That message comes from parse's catch, which this copy removed."),
    m("skip", "skip", "Nothing in this copy catches the exception."),
  ]),
  "cse331-w6-s5-p-parse.wide": output("error: For input string: \"abc\"", [
    m("error: don't understand 'abc'", "translated", "That message came from parse's catch, which this copy removed. main prints the NumberFormatException's own message."),
  ]),
  "cse331-w6-s5-p-parse.cost": self,
  "cse331-w6-s5-p-coverage.unreached": yesno("no", yes("Zero iterations means the loop's condition is checked and is false. Was it checked?")),
  "cse331-w6-s5-p-coverage.out": output("[4, 0, 0, 2, 0]", [
    m("[4, 2]", "shrinks", "The array keeps its length: a duplicate is replaced, not removed."),
    m("[4, 0, 0, 2, 2]", "missed-last", "Index 4 holds 2, which also appears at index 3."),
    m("[4,0,0,2,0]|4 0 0 2 0", "format", "Write it as [a, b, …], with a comma and a space between numbers."),
  ]),
  "cse331-w6-s5-p-coverage.which": choice("seven", [
    m("empty", "never-reached", "With no elements the outer loop never runs, so the inner loop's condition is never reached."),
    m("five", "many", "With five elements the outer loop runs five times."),
  ]),
  "cse331-w6-s5-p-proof.power": self,
  "cse331-w6-s5-p-proof.cases": self,

  /* ================================================================ Lecture 16 */
  "cse331-w6-l16-qc-alias": yesno("yes", no("q3 = q1 copies the reference, not the queue. How many objects are there?")),
  "cse331-w6-l16-qc-spec": yesno("no", yes("Read the five promises again. Does any of them mention ==?")),
  "cse331-w6-l16-qc-declared": yesno("no", yes("x is declared an Object, so javac picks equals(Object). Does this copy override that one?")),
  "cse331-w6-l16-qc-tag": choice("check", [
    m("replace", "tag-changes", "@Override changes nothing about the method; it only asks for a check."),
    m("runtime", "tag-runtime", "Which method a call picks doesn't depend on the annotation."),
  ]),
  "cse331-w6-l16-qc-min": yesno("no", yes("d1 and d2 are equal by equals. What does return min give for each?")),
  "cse331-w6-l16-qc-zero": yesno("yes", no("Equal objects get 0 and 0. Does the rule ask anything of unequal objects?")),
  "cse331-w6-l16-qc-dispatch": choice("nano", [
    m("dur", "declared", "The declared type picks an overload. equals is overridden here, and an override is picked by the object."),
    m("obj", "param", "NanoDuration's equals overrides Object's, so Object's doesn't run for a NanoDuration."),
  ]),
  "cse331-w6-l16-qc-instanceof": choice("spec", [
    m("compile", "compiles", "A class may test instanceof against itself; that compiles."),
    m("null", "null", "Every instanceof is false for null."),
  ]),

  "cse331-w6-l16-p-same.ab": yesno("yes", no("b = a makes b a second name. Does writing a[0] show up in b[0]?")),
  "cse331-w6-l16-p-same.ac": yesno("no", yes("c was made by its own initializer. Does writing a[0] change c[0]?")),
  "cse331-w6-l16-p-same.first": int("1", [m("2", "not-restored", "Line 13 puts a[0] back before same returns.")]),
  "cse331-w6-l16-p-same.eq": yesno("no", yes("An array's equals is Object's. Are a and c one array?")),
  "cse331-w6-l16-p-same.arrays": yesno("yes", no("Arrays.equals compares the elements in order.")),
  "cse331-w6-l16-p-combos.tt": yesno("yes", no("Think of d1 and d2.")),
  "cse331-w6-l16-p-combos.tf": yesno("no", yes("What does hashCode's rule say about two objects that equals calls equal?")),
  "cse331-w6-l16-p-combos.ft": yesno("yes", no("The rule runs one way: equal objects must share a hash code. Must unequal ones differ?")),
  "cse331-w6-l16-p-combos.ff": yesno("yes", no("Think of two Durations of different lengths.")),
  "cse331-w6-l16-p-counted.dcd": yesno("yes", no("Duration's equals asks instanceof Duration and compares seconds(). Is a CountedDuration a Duration?")),
  "cse331-w6-l16-p-counted.cdd": yesno("yes", no("CountedDuration declares no equals, so the call runs the one it inherits.")),
  "cse331-w6-l16-p-counted.count": int("1", [m("2", "counts-both", "d is a plain Duration; CountedDuration's constructor didn't run for it.")]),
  "cse331-w6-l16-p-counted.override": yesno("no", yes("Does the count belong to any object's value? Then is Duration's equals already right?")),
  "cse331-w6-l16-p-patch.dnd2": yesno("yes", no("d.equals runs Duration's method, which compares whole seconds only.")),
  "cse331-w6-l16-p-patch.nd12": yesno("no", yes("Both are NanoDurations, so the first branch compares nanoseconds.")),
  "cse331-w6-l16-p-patch.broken": choice("trans", [
    m("sym", "sym", "Check both orders for d and nd1: this copy makes them agree."),
    m("refl", "refl", "Every object here equals itself."),
  ]),
  "cse331-w6-l16-p-onesided.q1q2": yesno("yes", no("q1.equals runs FasterQueue's method. Is q2 a HelpQueue with the same students?")),
  "cse331-w6-l16-p-onesided.q2q1": yesno("no", yes("q2.equals runs the method LinkedQueue has in this copy: Object's.")),
  "cse331-w6-l16-p-onesided.broken": choice("sym", [
    m("trans", "trans", "Only two objects are involved."),
    m("null", "null", "Neither call passes null."),
  ]),
  "cse331-w6-l16-p-lost.q2": yesno("no", yes("q2 was filed under the hash code of [bob, eve]. Which hash code does it report now?")),
  "cse331-w6-l16-p-lost.q1": yesno("no", yes("The bucket is right. Then the set asks q1.equals(q2). Are their lists the same now?")),

  /* ================================================================ Lecture 17 */
  "cse331-w6-l17-qc-late": int("29", [m("25", "join-throws", "join takes an Object, so line 25 is accepted and runs. Where does an element get checked?")]),
  "cse331-w6-l17-qc-printed": int("2", [
    m("1", "early", "ada and bob are both Strings. The cast fails on the third element."),
    m("3", "late", "The third element is the Integer: its cast throws before the print."),
  ]),
  "cse331-w6-l17-qc-ticket": yesno("no", yes("tickets is a Queue<Integer>, so its join takes an Integer. Is \"41\" one?")),
  "cse331-w6-l17-qc-int": text("Integer|java.lang.Integer", [
    m("int", "primitive", "int is what javac refused: a type argument must be a reference type."),
    m("Number|Object", "too-wide", "That is a type javac would accept, but then next would return that type, not a number you can store in an int. Which class holds exactly one int?"),
  ]),
  "cse331-w6-l17-qc-object": yesno("no", yes("P would be Object. Does Object meet the bound extends Product?")),
  "cse331-w6-l17-qc-name": yesno("yes", no("The bound lets the body use a P as a Product. Does Product have getName?")),
  "cse331-w6-l17-qc-objlist": yesno("yes", no("Inside the brackets the two types are the same. Outside, does ArrayList implement List?")),
  "cse331-w6-l17-qc-store": choice("store", [
    m("fine", "fine", "The array was made to hold Strings, and it remembers that while the program runs."),
    m("cast", "cast", "There is no cast on that line; the check belongs to the array."),
  ]),
  "cse331-w6-l17-qc-null": yesno("yes", no("null fits in a list of any type, whichever type the ? stands for.")),
  "cse331-w6-l17-qc-printall": choice("extends", [
    m("exact", "exact", "A List<Integer> is not a List<Number>: inside the brackets the types must be the same."),
    m("super", "super", "Is Integer Number or a supertype of Number?"),
  ]),
  "cse331-w6-l17-qc-same": yesno("yes", no("What did lines 23 and 24 print for the two classes?")),

  "cse331-w6-l17-p-assign.made": yesno("yes", no("ArrayList implements List, and both type arguments are Product.")),
  "cse331-w6-l17-p-assign.deals": yesno("no", yes("Inside the brackets the types must be the same. Are Product and SaleProduct?")),
  "cse331-w6-l17-p-assign.things": yesno("no", yes("Inside the brackets the types must be the same, Object included.")),
  "cse331-w6-l17-p-assign.from": yesno("yes", no("from is a list of some one type that is Product or a subtype. Is SaleProduct one?")),
  "cse331-w6-l17-p-assign.to": yesno("yes", no("to is a list of some one type that is SaleProduct or a supertype. Is Object one?")),
  "cse331-w6-l17-p-assign.arrays": yesno("yes", no("Arrays took the other answer.")),
  "cse331-w6-l17-p-assign.back": yesno("no", yes("Is every Product a SaleProduct?")),
  "cse331-w6-l17-p-assign.narrow": yesno("no", yes("from might be a List<Product>. Would that be a list of sale products?")),
  "cse331-w6-l17-p-numbers.addo": yesno("no", yes("Could o be a String? Would that belong in a List<Number>?")),
  "cse331-w6-l17-p-numbers.getn": yesno("yes", no("Whatever type the ? stands for, it is Number or a subtype.")),
  "cse331-w6-l17-p-numbers.geti": yesno("no", yes("Could from be a List<Double>?")),
  "cse331-w6-l17-p-numbers.addnull": yesno("yes", no("null fits whatever type the ? stands for.")),
  "cse331-w6-l17-p-numbers.addn": yesno("no", yes("Could to be a List<Integer> while n is a Double?")),
  "cse331-w6-l17-p-numbers.tgetn": yesno("no", yes("Could to be a List<Object> that holds a String?")),
  "cse331-w6-l17-p-copy.refused": yesno("no", yes("Both parameters are a List<T> with one T. Which T fits both a List<SaleProduct> and a List<Product>?")),
  "cse331-w6-l17-p-copy.out": output("cart: [skittles: $2.0, m&ms: $1.0, chips: $1.5, gum: $0.5]", [
    m("cart: [chips: $1.5, gum: $0.5, skittles: $2.0, m&ms: $1.0]", "front", "copy adds at the end of dst."),
    m("cart: [skittles: $2.0, m&ms: $1.0]", "unchanged", "With the wildcards, javac accepts the call and it runs."),
  ]),
  "cse331-w6-l17-p-copy.reverse": yesno("no", yes("It would add the cart's products to deals. Could a plain Product go into a list of sale products?")),
  "cse331-w6-l17-p-max.bound": choice("comparable", [
    m("object", "object", "Object has no compareTo."),
    m("product", "product", "Neither String nor Integer is a Product."),
  ]),
  "cse331-w6-l17-p-max.names": text("eve", [m("ada", "smallest", "compareTo > 0 means greater. Which name comes last alphabetically?")]),
  "cse331-w6-l17-p-max.product": yesno("no", yes("T would be Product. Does Product implement Comparable<Product>?")),
  "cse331-w6-l17-p-equal.empty": yesno("yes", no("Both waiting lists are empty. When the program runs, does anything in either queue say String or Integer?")),
  "cse331-w6-l17-p-equal.mixed": yesno("no", yes("List's equals compares \"ada\" with 41 by equals.")),
  "cse331-w6-l17-p-equal.same": yesno("yes", no("Both queues hold the one element ada.")),
  "cse331-w6-l17-p-equal.why": choice("erased", [
    m("wide", "wide", "javac refuses instanceof Queue<E> outright. Why can't it be checked?"),
    m("faster", "faster", "javac refuses the other form; speed isn't the reason."),
  ]),
};
(globalThis.WEEK ||= {}).keys = keys;
