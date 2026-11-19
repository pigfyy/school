/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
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
const text = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "text", answer, misconceptions });
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];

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
  "cse331-w6-s5-qc-cell": choice("unsafe", [
    m("safe", "is-a", "Every square is a rectangle, but does Square's setWidth keep Rectangle's promise?"),
    m("refused", "refused", "With extends, javac accepts a Square where a Rectangle is expected."),
  ]),
  "cse331-w6-s5-qc-area": yesno("no", yes("Code written for an ImmutableRectangle may now call area. Does Rectangle have it?")),
  "cse331-w6-s5-qc-swap-two": choice("21", [
    m("12", "unswapped", "That is the stack before s. s swaps the top two."),
    m("empty", "empty", "With two numbers on the stack, neither pop throws."),
  ]),
  "cse331-w6-s5-qc-fixed": choice("six", [m("empty", "pops-first", "The fixed swap checks the size before it pops anything.")]),
  "cse331-w6-s5-qc-divzero": yesno("yes", no("A catch takes the class it names and every class that extends it.")),
  "cse331-w6-s5-qc-abc-p": choice("five", [
    m("empty", "abc-clears", "parse throws before anything is pushed, and the 5 was pushed before abc."),
    m("stopped", "uncaught", "parse turns the exception into a CalcException, which main catches."),
  ]),
  "cse331-w6-s5-qc-pop": yesno("yes", no("Before the second pop the stack was empty. What did pop leave it as?")),

  "cse331-w6-s5-p-counters.read": yesno("yes", no("Code written for a ReadCounter calls only get. Does Counter's get keep that promise?")),
  "cse331-w6-s5-p-counters.back": yesno("no", yes("Code written for a Counter may call inc. Does ReadCounter have it?")),
  "cse331-w6-s5-p-counters.double": yesno("no", yes("From a count of 0, what does Counter's inc promise, and what does DoubleCounter's do?")),
  "cse331-w6-s5-p-wallet.cash": int("4", [
    m("10", "unchanged", "take(6) ran to the end before take(7) threw."),
    m("-3", "both-taken", "take(7) throws before it subtracts."),
  ]),
  "cse331-w6-s5-p-wallet.who": choice("pay", [
    m("take", "take", "take(7) threw and left the cash as it found it, as it promised."),
    m("none", "none", "payTwo's promise says what the cash is after a throw. Is it?"),
  ]),
  "cse331-w6-s5-p-wallet.fix": choice("check", [
    m("catch", "swallow", "Then payTwo throws nothing, and its @throws clause promises a throw."),
    m("swap", "order", "take(7) would succeed, then take(6) would throw. What is left?"),
  ]),
  "cse331-w6-s5-p-reader.x": text("not a number: x", [m("For input string: \"x\"", "untranslated", "read's catch throws its own AppError, with its own message.")]),
  "cse331-w6-s5-p-reader.five": yesno("yes", no("main's try and catch are inside the loop. What runs after the catch?")),
  "cse331-w6-s5-p-reader.nocatch": choice("stops", [
    m("error", "translated", "The error line came from AppError, which nothing throws now. Does main's catch take a NumberFormatException?"),
    m("skips", "skip", "Nothing in this copy catches the exception."),
  ]),
  "cse331-w6-s5-p-coverage.unreached": yesno("no", yes("Zero iterations means the loop's condition is checked and is false. Was it checked?")),
  "cse331-w6-s5-p-coverage.after": choice("zeros", [
    m("short", "shrinks", "The array keeps its length: a duplicate is replaced, not removed."),
    m("last", "missed-last", "Index 4 holds 2, which also appears at index 3."),
  ]),
  "cse331-w6-s5-p-coverage.which": choice("seven", [
    m("empty", "never-reached", "With no elements the outer loop never runs, so the inner loop's condition is never reached."),
    m("five", "many", "With five elements the outer loop runs five times."),
  ]),
  "cse331-w6-s5-p-power.combine": choice("exp", [
    m("less", "no-multiply", "That is temp alone. What does multiplying by base do to the power?"),
    m("twice", "added-exps", "base is base^1. Add the powers: 1 + (exp - 1)."),
  ]),
  "cse331-w6-s5-p-power.why": choice("both", [
    m("exp", "exp-only", "Try base = 1, or base = -2 with exp = 3. Is the power above 1?"),
    m("temp", "temp-only", "That fact gave the power. What makes the power big?"),
  ]),
  "cse331-w6-s5-p-power.neg": int("-8", [m("8", "sign", "temp = (-2)^2 is positive. What sign does multiplying by -2 give?")]),
  "cse331-w6-s5-p-jar.run": int("3", [
    m("5", "ignores-full", "The loop also stops when the jar is full. How much room does it have?"),
    m("2", "remaining", "That is what was left over. How many did it drop in?"),
  ]),
  "cse331-w6-s5-p-jar.stop": choice("or", [
    m("and", "both", "add(5) on a jar with room for 3 stops full with 2 still requested."),
    m("full", "always-full", "add(1) on an empty jar of 10 stops with room left."),
  ]),
  "cse331-w6-s5-p-jar.all": choice("req", [
    m("room", "room", "Which line of the invariant mentions remaining?"),
    m("zero", "none-added", "remaining starts at requested and drops by one per marble added."),
  ]),
  "cse331-w6-s5-p-jar.full": choice("room", [
    m("req", "req", "Which line of the invariant mentions this.count?"),
    m("cap", "cap", "The jar had count_0 marbles before add started."),
  ]),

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
  "cse331-w6-l16-qc-not-a-point": yesno("no", yes("This ColorPoint has no extends. Is it a Point?")),
  "cse331-w6-l16-qc-counted": yesno("no", yes("Does the count change what span an object stands for? Then is Duration's equals already right for it?")),
  "cse331-w6-l16-qc-instanceof": choice("spec", [
    m("compile", "compiles", "A class may test instanceof against itself; that compiles."),
    m("null", "null", "Every instanceof is false for null."),
  ]),
  "cse331-w6-l16-qc-string": yesno("no", yes("Can a String's value change after it is made?")),
  "cse331-w6-l16-qc-combos": yesno("yes", no("The rule runs one way: equal objects must share a hash code. Must unequal ones differ?")),
  "cse331-w6-l16-qc-onesided": yesno("no", yes("q2.equals runs the method LinkedQueue has in this copy: Object's.")),

  "cse331-w6-l16-p-arrays.ab": yesno("yes", no("b = a makes b a second name for the same array.")),
  "cse331-w6-l16-p-arrays.ac": yesno("no", yes("c was made by its own initializer. Is it the same array as a?")),
  "cse331-w6-l16-p-arrays.eq": yesno("no", yes("An array's equals is Object's. Are a and c one array?")),
  "cse331-w6-l16-p-arrays.arrays": yesno("yes", no("Arrays.equals compares the elements in order.")),
  "cse331-w6-l16-p-money.b": yesno("yes", no("b is declared a Money, so javac picks equals(Money).")),
  "cse331-w6-l16-p-money.o": yesno("no", yes("o is declared an Object. Which equals takes an Object here?")),
  "cse331-w6-l16-p-money.tag": yesno("no", yes("Does equals(Money) override a method of Object?")),
  "cse331-w6-l16-p-tag.plain": yesno("no", yes("Do \"Java\" and \"JAVA\" have the same String hash code?")),
  "cse331-w6-l16-p-tag.length": yesno("yes", no("Two names equal up to case have the same length. Does the rule ask more?")),
  "cse331-w6-l16-p-tag.lower": yesno("yes", no("Equal tags' names are the same String once lower-cased.")),
  "cse331-w6-l16-p-coin.oldc": yesno("yes", no("old.equals runs DatedCoin's. c isn't a DatedCoin, so which line runs?")),
  "cse331-w6-l16-p-coin.clater": yesno("yes", no("c.equals runs Coin's, which compares only cents.")),
  "cse331-w6-l16-p-coin.oldlater": yesno("no", yes("Both are DatedCoins. Do their years match?")),
  "cse331-w6-l16-p-coin.broken": choice("trans", [
    m("sym", "sym", "Check old.equals(c) and c.equals(old): both compare cents."),
    m("refl", "refl", "Does any coin fail to equal itself?"),
  ]),
  "cse331-w6-l16-p-box.b": yesno("no", yes("b was filed under hash code 1. What is its hash code now?")),
  "cse331-w6-l16-p-box.one": yesno("no", yes("The bucket for 1 holds b. Does new Cell(1) equal b now?")),
  "cse331-w6-l16-p-box.size": int("1", [m("0", "lost", "The set can't find b, but b is still in it.")]),

  /* ================================================================ Lecture 17 */
  "cse331-w6-l17-qc-boxint": yesno("no", yes("A type argument must be a class or interface. Is int one?")),
  "cse331-w6-l17-qc-boxget": yesno("yes", no("For a Box<Integer>, get returns an Integer. Can Java unwrap it into an int?")),
  "cse331-w6-l17-qc-late": choice("29", [
    m("25", "join-throws", "join takes an Object, so line 25 runs. Where is an element checked?"),
    m("30", "print", "The print never runs for 42. Which line checks that it is a String?"),
  ]),
  "cse331-w6-l17-qc-nocast": yesno("no", yes("next returns an Object. May an Object go where a String is expected?")),
  "cse331-w6-l17-qc-ticket": yesno("no", yes("tickets is a Queue<Integer>, so its join takes an Integer. Is \"41\" one?")),
  "cse331-w6-l17-qc-waiting": choice("integer", [
    m("object", "erased", "javac fills E in with the variable's type argument, in every method."),
    m("int", "primitive", "A type argument is never a primitive type."),
  ]),
  "cse331-w6-l17-qc-name": yesno("yes", no("The bound lets the body use a P as a Product. Does Product have getName?")),
  "cse331-w6-l17-qc-comparable": choice("comparable", [
    m("plain", "no-bound", "With no bound, a T may be any type. Does every type have compareTo?"),
    m("object", "object-bound", "extends Object is the same as no bound. Does Object have compareTo?"),
  ]),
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
  "cse331-w6-l17-qc-empty": yesno("yes", no("Both waiting lists are empty. When the program runs, does anything in either queue say String or Integer?")),
  "cse331-w6-l17-qc-why": choice("erased", [
    m("wide", "wide", "javac refuses instanceof Queue<E> outright. Why can't it be checked?"),
    m("faster", "faster", "javac refuses the other form; speed isn't the reason."),
  ]),
  "cse331-w6-l17-qc-node": yesno("no", yes("Node is static, so it belongs to no one Chain. Whose E would its field be? Give Node its own type parameter.")),
  "cse331-w6-l17-qc-object": yesno("no", yes("Inside the brackets the types must be the same, Object included.")),

  "cse331-w6-l17-p-box.set": yesno("no", yes("For a Box2<String>, set takes a String. Is 5 one?")),
  "cse331-w6-l17-p-box.get": yesno("yes", no("For a Box2<Integer>, get returns an Integer, and Java unwraps an Integer into an int.")),
  "cse331-w6-l17-p-box.prim": yesno("no", yes("A type argument must be a class or interface.")),
  "cse331-w6-l17-p-larger.names": text("eve", [m("bob", "smaller", "compareTo greater than 0 means later. Which name comes later in the alphabet?")]),
  "cse331-w6-l17-p-larger.nums": int("7", [m("3", "smaller", "larger returns a when a comes after b. Does 3 come after 7?")]),
  "cse331-w6-l17-p-larger.obj": yesno("no", yes("T would be Object. Is Object a Comparable<Object>?")),
  "cse331-w6-l17-p-pets.list": yesno("no", yes("Inside the brackets the types must be the same. Are Animal and Dog?")),
  "cse331-w6-l17-p-pets.wild": yesno("yes", no("A List<? extends Animal> is a list of some one subtype of Animal. Is Dog one?")),
  "cse331-w6-l17-p-pets.array": yesno("yes", no("Arrays took the other answer: a Dog[] goes where an Animal[] is expected.")),
  "cse331-w6-l17-p-pets.store": choice("store", [
    m("fine", "fine", "The array was made to hold Dogs, and it remembers that while the program runs."),
    m("cast", "cast", "There is no cast on that line; the check belongs to the array."),
  ]),
  "cse331-w6-l17-p-numbers.getn": yesno("yes", no("Whatever type the ? stands for, it is Number or a subtype.")),
  "cse331-w6-l17-p-numbers.addi": yesno("no", yes("Could from be a List<Double>?")),
  "cse331-w6-l17-p-numbers.toadd": yesno("yes", no("to is a list of Integer or a supertype. Does an Integer belong in each?")),
  "cse331-w6-l17-p-numbers.toget": yesno("no", yes("Could to be a List<Object> that holds a String?")),
  "cse331-w6-l17-p-copy.exact": yesno("no", yes("Both parameters are a List<T> with one T. Which T fits both a List<Integer> and a List<Number>?")),
  "cse331-w6-l17-p-copy.wild": yesno("yes", no("Try T = Integer: is ints a list of Integer or a subtype, and nums a list of Integer or a supertype?")),
  "cse331-w6-l17-p-copy.back": yesno("no", yes("It would add Numbers, maybe Doubles, to a list of Integers.")),
  "cse331-w6-l17-p-erased.cls": yesno("yes", no("When the program runs, is anything left of the type argument?")),
  "cse331-w6-l17-p-erased.eq": yesno("yes", no("List's equals compares the elements. How many does each have?")),
  "cse331-w6-l17-p-erased.inst": yesno("no", yes("Could anything check List<String> when the program runs?")),
};
(globalThis.WEEK ||= {}).keys = keys;
