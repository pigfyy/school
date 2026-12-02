/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
   window.WEEK.keys. checks/cse331/w08/verify.ts recomputes every key a run can decide (each program compiled and run)
   and compares. For multiple choice and data-options parts, `answer` is the correct option's id. Feedback names the
   likely wrong idea and never gives the answer; verify.ts grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];

const trap = (answer: string, others: Record<string, string>) => choice(answer, Object.entries(others).map(([w, msg]) => m(w, `trap-${w}`, msg)));

export const keys: Keys = {
  /* ================================================================ Lecture 19 */
  "cse331-w8-l19-qc-guess": choice("yes", [m("no", "page-guards", "The page only decides which buttons to draw. Does anything stop a DELETE that doesn't come from a button?")]),
  "cse331-w8-l19-qc-order": choice("none", [
    m("page", "rep-reaches", "messages() still returns them oldest first. What does the page receive, compared with before?"),
    m("all", "rep-reaches", "Only how Book stores its list changed. Does any method return something different?"),
  ]),
  "cse331-w8-l19-qc-newest": choice("yes", [m("no", "spec-hidden", "The page shows the list in the order it gets it, trusting \"oldest first\". Is that still the promise?")]),
  "cse331-w8-l19-qc-why-optional": choice("forced", [
    m("speed", "optional-speed", "The lookup is the same map lookup either way. What does the return type make a caller do?"),
    m("map", "optional-map", "map.get returns a Book, or null when the key is missing. What's wrong with handing back null?"),
  ]),
  "cse331-w8-l19-qc-query": choice("yes", [m("no", "client-sets", "The page adds it, but who controls the URL a browser or curl sends?")]),
  "cse331-w8-l19-qc-console": choice("refused", [
    m("deleted", "button-decides", "The button only sends a DELETE. Where is the DELETE decided in the finished program?"),
    m("nobutton", "show-draws", "show() draws buttons from me, and bob just set me to ada. What happens when he clicks one?"),
  ]),
  "cse331-w8-l19-qc-where": choice("later", [
    m("none", "check-place", "It does run on the server today. Which code would you have to read to know every delete is checked, now and next year?"),
    m("slow", "check-place", "The same comparison runs either way. What changes is which code you'd have to read to be sure."),
  ]),
  "cse331-w8-l19-qc-copy": choice("yes", [m("no", "copy", "With the list itself, the caller holds Book's own field. Does remove on it go through delete?")]),
  "cse331-w8-l19-qc-ownerowner": choice("no", [m("yes", "owner-owner", "Which login does the handler pass to Book's delete, cy's or the owner's?")]),
  "cse331-w8-l19-qc-noequals": choice("yes", [m("no", "same-login", "Without its own equals, User has Object's, which asks whether they are one object. Are they?")]),
  "cse331-w8-l19-p-owners.field": yesno("yes", no("It holds exactly one User. Can it hold ada and bob?")),
  "cse331-w8-l19-p-owners.delete": yesno("yes", no("It compares the asker with one owner. Would bob, a second owner, pass?")),
  "cse331-w8-l19-p-owners.manual": yesno("yes", no("Read its last words: for OWNER alone. Is that still true?")),
  "cse331-w8-l19-p-owners.from": yesno("no", yes("from works out who sent the request. Does that depend on how many owners a book has?")),
  "cse331-w8-l19-p-owners.nologin": yesno("no", yes("The 401 comes before any book is looked at. Does it know about owners?")),
  "cse331-w8-l19-p-owners.raise": choice("who", [
    m("empty", "old-none", "A book could already be empty with one owner. What's new?"),
    m("login", "old-none", "Requests could already lack a login with one owner. What's new?"),
  ]),
  "cse331-w8-l19-p-trust.field": yesno("no", yes("Could bob type ada into the box, or send name=ada with curl?")),
  "cse331-w8-l19-p-trust.query": yesno("no", yes("Could bob type a URL with ?user=ada himself?")),
  "cse331-w8-l19-p-trust.script": yesno("no", yes("The script runs in bob's browser. Could he change what it sets, or send the header with curl?")),
  "cse331-w8-l19-p-trust.serve": yesno("yes", no("Serve drops any copy the client sent and adds the login Tailscale signed in. Can bob make it say ada?")),
  "cse331-w8-l19-p-trust.cookie": yesno("yes", no("Bob can send any cookie, but does he know ada's long random number?")),
  "cse331-w8-l19-qc-cyget": choice("throws", [
    m("empty", "get-empty", "cy has no book at all, not an empty one. What does get() do on an empty Optional?"),
    m("null", "get-null", "Optional.ofNullable turned the null into an empty Optional. What does get() do on one?"),
  ]),
  "cse331-w8-l19-qc-spoof": choice("zach", [
    m("ada", "spoof", "Serve removes that header from what a client sends, before it adds its own."),
    m("none", "spoof-none", "zach is on the tailnet. After removing his copy, what does Serve add?"),
  ]),
  "cse331-w8-l19-qc-readcy": choice("404", [
    m("200", "empty-vs-none", "Bob's book is empty; cy has no book at all. Which one opens on a request?"),
    m("403", "403-read", "Reading is allowed for anyone signed in. What's missing here?"),
  ]),
  "cse331-w8-l19-qc-readada": choice("200", [
    m("403", "403-read", "The rules: any user who has signed in may read any book. Only deletes are the owner's."),
    m("401", "401-signed", "Bob's request carries his login."),
  ]),
  "cse331-w8-l19-p-cart.items": yesno("no", yes("One user's cart is still a list of items. Is that field about how many carts there are?")),
  "cse331-w8-l19-p-cart.field": yesno("yes", no("Read its comment. How many carts can it hold?")),
  "cse331-w8-l19-p-cart.path": yesno("yes", no("The path says nothing about whose cart. How would a request name one?")),
  "cse331-w8-l19-p-cart.add": yesno("no", yes("add puts an item in one cart. Does a second cart change what that means?")),
  "cse331-w8-l19-p-notebook.tear": choice("2", [m("1", "throw-after", "tear throws before remove runs.")]),
  "cse331-w8-l19-p-notebook.clear": choice("0", [m("2", "clear-checks", "Does clear compare anyone with the owner?")]),
  "cse331-w8-l19-p-notebook.which": choice("clear", [
    m("tear", "tear-ok", "tear compares the asker with the owner first."),
    m("write", "write-removes", "write adds a page. The rule is about removing."),
  ]),
  "cse331-w8-l19-p-pay.compiles": yesno("yes", no("pay wants a String, a String and an int. What types are the arguments?")),
  "cse331-w8-l19-p-pay.prints": choice("ba", [m("ab", "names", "javac and Java match arguments by position, not by name. What's the first argument?")]),
  "cse331-w8-l19-p-pay.typed": yesno("no", yes("The first parameter wants a Payer. What type is the first argument?")),
  "cse331-w8-l19-p-status.read": choice("200", [m("403", "403-read", "Any user who has signed in may read any book.")]),
  "cse331-w8-l19-p-status.nologin": choice("401", [m("200", "anon", "Every request needs a login first.")]),
  "cse331-w8-l19-p-status.cy": choice("404", [m("403", "order", "Is there a book for delete to be called on?")]),
  "cse331-w8-l19-p-status.bob": choice("403", [m("200", "nocheck", "The finished program's delete compares the asker with the owner.")]),
  "cse331-w8-l19-p-status.index": choice("404", [
    m("200", "index", "Is there a message 5 in a book of one message?"),
    m("403", "index-owner", "Ada owns the book. What else must be there for delete to run?"),
  ]),
  "cse331-w8-l19-trap-oneuser.p": trap("never", { always: "Which books can ada's requests reach, and who owns them?", sometimes: "Find a request from ada that the two versions answer differently." }),
  "cse331-w8-l19-trap-rep.p": trap("never", { always: "Does a client see the representation, if every method still meets its specification?", sometimes: "Which client could notice, if every method still meets its specification?" }),
  "cse331-w8-l19-trap-page.p": trap("never", { always: "Can a request reach the server without the page?", sometimes: "As a guarantee: is there any user it stops for sure?" }),
  /* ================================================================ Section 7 */
  "cse331-w8-s7-qc-guess": choice("js", [m("java", "blame-server", "The server answered, and it has /api/add. Which side wrote /api/addNumber?")]),
  "cse331-w8-s7-qc-5xx": choice("server", [
    m("html", "5xx-page", "A 5XX means the request reached the server and the server failed on it."),
    m("listener", "5xx-page", "The request was sent, so the listener ran. Who failed after that?"),
  ]),
  "cse331-w8-s7-qc-norow": yesno("no", yes("With no row, did any request reach the server for this click?")),
  "cse331-w8-s7-qc-payload": choice("required", [
    m("added", "path-only", "The path is fixed, but which field does the server read?"),
    m("reach", "json-again", "The 400's body is JSON, so resp.json() works this time. What does it say?"),
  ]),
  "cse331-w8-s7-qc-shorthand": { type: "text", answer: "count", misconceptions: [m("3", "value-name", "That's the value, after the =. What name does the shorthand give the field?"), m("number", "manual-name", "The shorthand takes the variable's name, whatever the server wants.")] },
  "cse331-w8-s7-qc-remove8": choice("400", [
    m("200", "remove-ok", "With the fix, remove returns false for a number not in the set. What does the handler send then?"),
    m("404", "remove-404", "The path /api/remove exists. Which status does the fixed handler use for a missing number?"),
  ]),
  "cse331-w8-s7-qc-getquery": choice("query", [
    m("header", "method", "The method is only GET, POST, and so on."),
    m("body", "get-body", "That was the bug: fetch refuses a GET with a body."),
  ]),
  "cse331-w8-s7-p-status.path": choice("404", [m("405", "path-method", "Is /api/adds a path the server has?")]),
  "cse331-w8-s7-p-status.field": choice("400", [m("200", "field-ok", "Which field does the server read?")]),
  "cse331-w8-s7-p-status.method": choice("405", [m("404", "method-path", "The path is right. What's wrong with the request?")]),
  "cse331-w8-s7-p-status.value": choice("400", [m("200", "value-ok", "Can \"seven\" be parsed as an int?")]),
  "cse331-w8-s7-p-status.ok": choice("200", [m("400", "absent-error", "Contains on an empty set has an answer: not contained.")]),
  "cse331-w8-s7-p-payload.body": choice("tq", [
    m("tc", "manual-name", "The shorthand doesn't know what the manual wants. Whose name does qty's field get?"),
    m("vals", "no-names", "Each field is name=value."),
  ]),
  "cse331-w8-s7-p-payload.count": choice("null", [m("two", "count-sent", "Is there a field named count in the body?")]),
  "cse331-w8-s7-p-payload.fix": choice("count", [m("qty", "backwards", "In {name: value}, the name comes first. Is there a variable named count?")]),
  "cse331-w8-s7-p-wiring.found": choice("null", [m("button", "near-id", "Compare save-btn and savebtn.")]),
  "cse331-w8-s7-p-wiring.console": choice("null", [
    m("none", "silent", "saveBtn is null. What happens when you call a method on null?"),
    m("fail", "resource", "No request was sent. The error is in the script itself."),
  ]),
  "cse331-w8-s7-p-wiring.row": yesno("no", yes("Did the listener ever get added?")),
  "cse331-w8-s7-p-getbody.name": choice("TypeError", [
    m("SyntaxError", "json", "Nothing came back to parse. Does fetch send it at all?"),
    m("none", "sent", "A GET can't carry a body. Does fetch let it through?"),
  ]),
  "cse331-w8-s7-p-getbody.row": yesno("no", yes("fetch threw before sending anything.")),
  "cse331-w8-s7-p-getbody.fix": choice("query", [m("post", "post-ok", "The manual lists a GET, with the id as a query.")]),
  "cse331-w8-s7-trap-200.p": trap("sometimes", { always: "Remove 7, before its fix: what did the response's set hold?", never: "All fixed, Contains 7 got 200 and the right answer." }),
  "cse331-w8-s7-trap-norow.p": trap("always", { sometimes: "With no request sent, how could the server have caused it?", never: "A missing listener sends no request. Where is that bug?" }),
  "cse331-w8-s7-trap-red.p": trap("sometimes", { always: "In the first bug, after the red 404 line, did the page still write its message?", never: "The null TypeError on load: did the line after it run?" }),
  "cse331-w8-s7-trap-json.p": trap("sometimes", { always: "What was the body of the first bug's 404?", never: "What was the body of the second bug's 400?" }),

  /* ================================================================ Lecture 20 */
  "cse331-w8-l20-qc-guess": choice("open", [
    m("true", "cache-all", "Integer's documentation promises one object for -128 to 127. Is 1000 in that range?"),
    m("false", "cache-never", "This JDK printed false. Does the documentation promise that?"),
  ]),
  "cse331-w8-l20-qc-read": choice("user", [
    m("handlers", "read-callers", "A caller of from gets a User that from made. Where is every User made?"),
    m("all", "read-all", "Only code inside User may call its constructor. How much code is that?"),
  ]),
  "cse331-w8-l20-qc-inside": choice("reader", [
    m("javac", "private-inside", "guest is inside User. May code inside a class call its own private constructor?"),
    m("callers", "read-callers", "The new User that breaks the promise is written in one place. Which class is it in?"),
  ]),
  "cse331-w8-l20-qc-sure": yesno("yes", no("javac checked that LinkedQueue is a HelpQueue, and OfficeHours calls only HelpQueue's methods. What could fail to compile?")),
  "cse331-w8-l20-qc-behave": yesno("no", yes("javac checks types. Does it check that LinkedQueue's next meets HelpQueue's specification?")),
  "cse331-w8-l20-qc-static": yesno("no", yes("A static method isn't chosen by dynamic dispatch. Which emptyQueue would run's call reach?")),
  "cse331-w8-l20-qc-where": choice("override", [
    m("static", "one-static", "One static method returns one class. How would the second run get the other class without editing it?"),
    m("test", "names-class", "Then which line has to change before the LinkedQueue run?"),
  ]),
  "cse331-w8-l20-qc-second": yesno("no", yes("Door is outside OfficeQueue. May it call a private constructor?")),
  "cse331-w8-l20-qc-rooms": choice("change", [
    m("new", "second-new", "The constructor is private. Does new OfficeQueue() compile outside the class?"),
    m("twice", "same-one", "theQueue() returns the same object on every call. Would the two rooms share it?"),
  ]),
  "cse331-w8-l20-qc-same": yesno("no", yes("100 is in the range Integer promises to share. What about 1000?")),
  "cse331-w8-l20-qc-mutable": choice("nine", [m("fresh", "intern-fresh", "Interning hands out the one object it kept for (1, 2). Was that object changed?")]),
  "cse331-w8-l20-p-token.outside": yesno("no", yes("main is outside Token. Who may call a private constructor?")),
  "cse331-w8-l20-p-token.read": choice("token", [
    m("callers", "read-callers", "A caller of of gets a Token that of made. Where is every Token made?"),
    m("all", "read-all", "Only code inside Token may call its constructor. How much code is that?"),
  ]),
  "cse331-w8-l20-p-token.padded": choice("breaks", [
    m("refused", "private-inside", "padded is inside Token. May it call Token's private constructor?"),
    m("holds", "padded-holds", "What is the first character of \" \" + text?"),
  ]),
  "cse331-w8-l20-p-switch.compiles": yesno("yes", no("BackQueue implements HelpQueue, and the client calls only join and next. What would fail?")),
  "cse331-w8-l20-p-switch.prints": choice("bob", [m("ada", "spec-assumed", "Read BackQueue's next: which end of the list does it remove?")]),
  "cse331-w8-l20-p-switch.check": choice("spec", [
    m("clients", "reread-clients", "The clients rely only on HelpQueue's specification. Which one class could break it?"),
    m("nothing", "javac-spec", "It compiled, and it printed bob. Does javac read specifications?"),
  ]),
  "cse331-w8-l20-p-cart.corner": choice("1", [m("2", "bag-corner", "CornerShop's cart starts empty.")]),
  "cse331-w8-l20-p-cart.bag": choice("2", [m("1", "declared-type", "s is declared a Shop. Which class is the object, and what is in its new cart?")]),
  "cse331-w8-l20-p-cart.compiles": yesno("yes", no("javac checks that newCart returns a List<String>. Does BagShop's?")),
  "cse331-w8-l20-p-cart.third": choice("sub", [
    m("checkout", "checkout-names", "checkout calls newCart and never names a class. Where is the class chosen?"),
    m("shop", "shop-abstract", "Shop's newCart is abstract, and CornerShop still wants an ArrayList. Where does each shop's choice live?"),
  ]),
  "cse331-w8-l20-p-counter.b": choice("3", [
    m("1", "two-counters", "Counter.the() returns the same object both times."),
    m("2", "b-own", "a and b are names for one Counter. How many times has it counted before this call?"),
  ]),
  "cse331-w8-l20-p-counter.one": choice("counter", [
    m("callers", "read-callers", "the() hands out the one Counter. Where can a Counter be made?"),
    m("all", "read-all", "Only code inside Counter may call its constructor. How much code is that?"),
  ]),
  "cse331-w8-l20-p-counter.fresh": yesno("no", yes("Can a test outside Counter call new Counter()?")),
  "cse331-w8-l20-p-intern.small": yesno("yes", no("127 is in the range Integer promises to share.")),
  "cse331-w8-l20-p-intern.big": yesno("no", yes("128 is outside the promised range. What does the documentation say about it?")),
  "cse331-w8-l20-p-intern.eq": yesno("yes", no("equals compares the values, for every int.")),
  "cse331-w8-l20-p-intern.str": yesno("yes", no("intern returns the one string kept for those characters.")),
  "cse331-w8-l20-trap-private.p": trap("never", { always: "Who may call a private constructor?", sometimes: "Is there any such class whose own code can't make one?" }),
  "cse331-w8-l20-trap-newobj.p": trap("sometimes", { always: "Boolean.valueOf(true), twice: one object or two?", never: "A static method whose body is return new ArrayList<String>();, called twice: one list or two?" }),
  "cse331-w8-l20-trap-clients.p": trap("always", { sometimes: "For empty() to compile, what must the new class be?", never: "The clients see only the return type." }),
  "cse331-w8-l20-trap-override.p": trap("sometimes", { always: "An override that returns a list with bag already in it: does it compile?", never: "An override whose body is return \"bag\";: does it compile?" }),
  "cse331-w8-l20-trap-intern.p": trap("always", { sometimes: "intern keeps one string per sequence of characters.", never: "Try s and t both \"hi\"." }),

  /* ================================================================ Lecture 21 */
  "cse331-w8-l21-qc-guess": choice("2", [
    m("1", "one-log", "Each LoggingQueue prints after its forward returns. How many LoggingQueues does the join pass through?"),
    m("0", "no-log", "The outer LoggingQueue's join forwards, then prints."),
  ]),
  "cse331-w8-l21-qc-typo": yesno("no", yes("javac checks that each method name is one Builder has. Does it have auther?")),
  "cse331-w8-l21-qc-twice": choice("cy", [
    m("bob", "first-wins", "Each setter assigns its field. Which author call ran last?"),
    m("throws", "twice-throws", "build() checks only that each part is set."),
  ]),
  "cse331-w8-l21-qc-empty": choice("throws", [m("null", "deque-null", "next calls removeFirst. What does ArrayDeque's removeFirst do when it's empty?")]),
  "cse331-w8-l21-qc-methods": yesno("no", yes("javac decides from the extends and implements declarations alone, never from which methods a class has.")),
  "cse331-w8-l21-qc-throws": yesno("no", yes("The println comes after inner.join. Does a thrown exception let it run?")),
  "cse331-w8-l21-qc-three": { type: "int", answer: "3", misconceptions: [m("1", "one-log", "Each of the three LoggingQueues prints once."), m("4", "count-list", "The ListQueue prints nothing.")] },
  "cse331-w8-l21-qc-nojoinall": choice("2", [
    m("4", "still-calls", "If joinAll doesn't call join, does the subclass's join run at all?"),
    m("0", "no-log", "The subclass's joinAll still prints each student itself."),
  ]),
  "cse331-w8-l21-qc-field": choice("npe", [
    m("reads", "field-read", "Nothing has called real() yet. What does the field real hold?"),
    m("empty", "field-empty", "real is null. What happens when you call a method on null?"),
  ]),
  "cse331-w8-l21-qc-bobread": { type: "int", answer: "2", misconceptions: [m("1", "bob-never", "Asking for bob's messages makes his SavedBook."), m("3", "ada-again", "Ada's second request read nothing.")] },
  "cse331-w8-l21-p-order.milk": choice("one", [m("zero", "default", "count starts at 1 in the builder."), m("throws", "count-required", "build() checks only item.")]),
  "cse331-w8-l21-p-order.compiles": yesno("yes", no("Does anything in the types say item is required?")),
  "cse331-w8-l21-p-order.runs": choice("throws", [m("null", "no-check", "Read build(): what does it do when item is null?")]),
  "cse331-w8-l21-p-order.string": yesno("no", yes("count takes an int.")),
  "cse331-w8-l21-p-stack.pop": choice("b", [m("a", "queue-order", "pop removes the list's last element. Which was added last?")]),
  "cse331-w8-l21-p-stack.direct": yesno("no", yes("Does ArrayList's declaration say implements Stack?")),
  "cse331-w8-l21-p-stack.kind": choice("adapter", [
    m("decorator", "kind", "A decorator keeps the wrapped object's interface. Is ArrayList a Stack?"),
    m("proxy", "kind", "A proxy keeps the wrapped object's interface."),
  ]),
  "cse331-w8-l21-p-count.joins": choice("1", [m("2", "around", "bob joined the plain queue directly. Did the wrapper see it?")]),
  "cse331-w8-l21-p-count.size": choice("2", [m("1", "two-queues", "The wrapper forwards to the same ListQueue bob joined.")]),
  "cse331-w8-l21-p-count.refused": yesno("yes", no("joins goes up before inner.join runs.")),
  "cse331-w8-l21-p-addall.added": choice("6", [
    m("3", "no-self-call", "super.addAll is the JDK's code. Does it call add?"),
    m("0", "no-count", "The override of addAll adds c.size() first."),
  ]),
  "cse331-w8-l21-p-addall.size": choice("3", [m("6", "stored-twice", "A set holds each element once.")]),
  "cse331-w8-l21-p-addall.why": choice("calls", [m("twice", "stored-twice", "A set holds each element once.")]),
  "cse331-w8-l21-p-again.compiles": yesno("yes", no("Do any of the types disagree?")),
  "cse331-w8-l21-p-again.reads": choice("2", [m("1", "reads-once", "This real() makes a new SavedBook on every call.")]),
  "cse331-w8-l21-p-again.spec": yesno("yes", no("Does Book's specification say anything about how often a file is read?")),
  "cse331-w8-l21-trap-javac.p": trap("sometimes", { always: "DequeQueue without its check: does it compile, and does it keep join's promise?", never: "LoggingQueue as written compiles and meets it." }),
  "cse331-w8-l21-trap-refused.p": trap("sometimes", { always: "CountingQueue counts before it forwards.", never: "LoggingQueue forwards before it prints." }),
  "cse331-w8-l21-trap-override.p": trap("sometimes", { always: "What if joinAll adds to the list directly?", never: "What if joinAll calls join?" }),
  "cse331-w8-l21-trap-start.p": trap("never", { always: "When does a LazyBook read its file?", sometimes: "Is there a LazyBook that reads at the start?" }),
};
(globalThis.WEEK ||= {}).keys = keys;
