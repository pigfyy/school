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
  "cse331-w8-s7-qc-guess-remove": choice("server", [m("page", "redraw", "What does the response's set say? Where did the page get the [7] it shows?")]),
  "cse331-w8-s7-qc-getquery": choice("query", [
    m("header", "method", "The method is only GET, POST, and so on."),
    m("body", "get-body", "What does fetch do with a GET that has a body?"),
  ]),
  "cse331-w8-s7-qc-log": choice("never", [
    m("fetch", "log-ran", "If save had run, what would its first line have printed?"),
    m("server", "no-row-server", "With no row in Network, did a request leave the page?"),
  ]),
  "cse331-w8-s7-qc-fetch400": choice("answered", [
    m("threw", "fetch-throws", "fetch throws only when no answer comes back, or it refuses to send. Did the server answer?"),
    m("ok", "status-200", "The server refused the request. Which status did it send?"),
  ]),
  "cse331-w8-s7-qc-5xx": choice("server", [
    m("html", "5xx-page", "A 5XX means the request reached the server and the server failed on it."),
    m("listener", "5xx-page", "The request was sent, so the listener ran. Who failed after that?"),
  ]),
  "cse331-w8-s7-qc-why400": choice("report", [
    m("throws", "remove-throws", "MutableIntSet's remove returns false for a number that isn't there. Does it throw?"),
    m("noset", "status-means", "A 200 says the server answered without an error. Does it promise a change?"),
  ]),
  "cse331-w8-s7-p-wiring.found": choice("null", [m("button", "near-id", "Compare save-btn and savebtn.")]),
  "cse331-w8-s7-p-wiring.console": choice("null", [
    m("none", "silent", "saveBtn is null. What happens when you call a method on null?"),
    m("fail", "resource", "No request was sent. The error is in the script itself."),
  ]),
  "cse331-w8-s7-p-wiring.row": yesno("no", yes("Did the listener ever get added?")),
  "cse331-w8-s7-p-wiring.server": yesno("no", yes("Does any request reach the server when you click?")),
  "cse331-w8-s7-p-getbody.name": choice("TypeError", [
    m("SyntaxError", "json", "Nothing came back to parse. Does fetch send it at all?"),
    m("none", "sent", "A GET can't carry a body. Does fetch let it through?"),
  ]),
  "cse331-w8-s7-p-getbody.row": yesno("no", yes("If fetch throws before sending, what reaches the Network tab?")),
  "cse331-w8-s7-p-getbody.fix": choice("query", [m("post", "post-ok", "Which method does the manual list?")]),
  "cse331-w8-s7-p-rows.path": choice("path", [m("method", "row-method", "POST is the method the manual lists. Compare the path, letter by letter.")]),
  "cse331-w8-s7-p-rows.method": choice("method", [m("path", "row-path", "/api/add is in the manual. What else does a manual line name?")]),
  "cse331-w8-s7-p-rows.name": choice("name", [m("value", "row-value", "7 is an integer. Is the field called what the manual calls it?")]),
  "cse331-w8-s7-p-rows.value": choice("value", [m("name", "row-name", "The field is called number, as the manual says. What's in it?")]),
  "cse331-w8-s7-p-rows.none": choice("none", [
    m("path", "row-refused", "/api/remove is in the manual. Read the manual's whole line for it."),
    m("value", "row-refused", "8 is an integer. What does the manual say about a number that isn't in the set?"),
  ]),
  "cse331-w8-s7-p-who.v1": choice("page", [m("server", "who-server", "The manual names the field number. Which side sends something else?")]),
  "cse331-w8-s7-p-who.v2": choice("server", [m("page", "who-page", "This page sends number=7, as the manual says. Which side reads a different name?")]),
  "cse331-w8-s7-p-who.why": choice("manual", [
    m("status", "who-status", "Both versions get the same 400 and the same response. Can those tell them apart?"),
    m("easier", "who-easier", "Other pages and tests are written against the manual too. Which side broke it?"),
  ]),
  "cse331-w8-s7-p-payload.body": choice("tq", [
    m("tc", "manual-name", "The shorthand doesn't know what the manual wants. Whose name does qty's field get?"),
    m("vals", "no-names", "Each field is name=value."),
  ]),
  "cse331-w8-s7-p-payload.fix": choice("count", [m("qty", "backwards", "In {name: value}, the name comes first. Is there a variable named count?")]),
  "cse331-w8-s7-p-field.did": yesno("yes", no("Read the response: what is its contained field?")),
  "cse331-w8-s7-p-field.side": choice("page", [m("server", "field-server", "The response holds the answer. Who failed to show it?")]),
  "cse331-w8-s7-p-field.fix": choice("contained", [
    m("status", "field-status", "What is data.status when 7 is in the set, and when it isn't?"),
    m("fallback", "field-fallback", "What would that show when 7 isn't in the set?"),
  ]),
  "cse331-w8-s7-trap-200.p": trap("sometimes", { always: "A remove handler that answers SUCCESS without calling remove: what status does it send, and what's left in the set?", never: "A working handler answers 200 too." }),
  "cse331-w8-s7-trap-norow.p": trap("always", { sometimes: "With no request sent, how could the server have caused it?", never: "A button with no listener sends no request. Where is that bug?" }),
  "cse331-w8-s7-trap-red.p": trap("sometimes", { always: "Chrome prints a red line for a 404 response. Does fetch throw on a 404?", never: "Calling a method on null throws. Does the script go on past it?" }),
  "cse331-w8-s7-trap-reach.p": trap("sometimes", { always: "resp.json() is in the catch's try too. When does it throw?", never: "What does fetch do when the server is down?" }),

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
  "cse331-w8-l21-qc-guess-compiles": choice("yes", [
    m("spec", "javac-comment", "javac reads add's name and types. Does it read the comment above add?"),
    m("unused", "javac-unused", "javac doesn't require a method to use a field. Which of javac's checks would LoudCounter fail?"),
  ]),
  "cse331-w8-l21-qc-nocheck": choice("null", [
    m("javac", "javac-builder", "javac checks each method's name and argument type. Is a missing owner(…) call either one?"),
    m("throws", "build-throws", "This build() has no check left. What does the new Message get for owner?"),
  ]),
  "cse331-w8-l21-qc-when": choice("account", [
    m("point", "builder-small", "Two ints can swap, but a builder is a second class to write and read. How many parts make that worth it?"),
    m("both", "builder-small", "A builder is a second class to write and read. Does a two-part constructor earn one?"),
  ]),
  "cse331-w8-l21-qc-methods": choice("no", [m("yes", "structural", "javac decides from the extends and implements declarations alone, never from which methods a class has.")]),
  "cse331-w8-l21-qc-own": choice("implements", [
    m("adapter", "adapter-own", "An adapter is for a class you can't change, like Java's own. Can you change LineQueue?"),
    m("cast", "cast", "A cast compiles, but when it runs Java checks the object's class. Did LineQueue ever say implements HelpQueue?"),
  ]),
  "cse331-w8-l21-qc-throws": choice("no", [m("yes", "throw-after", "The println comes after inner.join. When inner.join throws, does the rest of join run?")]),
  "cse331-w8-l21-qc-around": choice("ada", [
    m("both", "same-queue", "Both students are in one ListQueue. But which join ran LoggingQueue's code?"),
    m("bob", "around", "bob's join went straight to the ListQueue. Which object's join prints?"),
  ]),
  "cse331-w8-l21-qc-writes": choice("wrapper", [
    m("subclass", "inherits", "LoggingListQueue extends ListQueue, which now writes clear. What does a subclass get from its superclass?"),
    m("both", "inherits", "A subclass inherits every method its superclass writes. Which of the two has no clear to inherit?"),
  ]),
  "cse331-w8-l21-qc-private": choice("wrapper", [
    m("subclass", "private-ctor", "A subclass's constructor runs its superclass's constructor first. May code outside OfficeQueue run OfficeQueue's?"),
    m("both", "private-ctor", "A subclass's constructor runs its superclass's constructor first. May code outside OfficeQueue run OfficeQueue's?"),
  ]),
  "cse331-w8-l21-qc-field": choice("npe", [
    m("reads", "field-read", "Nothing has called real() yet. What does the field real hold?"),
    m("javac", "field-javac", "The field and the method both have the type LoadedPhoto. Which types disagree?"),
  ]),
  "cse331-w8-l21-qc-throws-io": choice("no", [m("yes", "throws-free", "A method that implements an interface's method may declare only the checked exceptions that method declares. Does Photo's show declare IOException?")]),
  "cse331-w8-l21-p-bloch.noitem": yesno("no", yes("Builder's only constructor takes an item. Does new Order.Builder() pass one?")),
  "cse331-w8-l21-p-bloch.nocheck": choice("javac", [
    m("count", "default", "count's default is about count. What stops a builder from having no item?"),
    m("never", "never-used", "Which line makes sure that every builder has an item?"),
  ]),
  "cse331-w8-l21-p-bloch.when": choice("optional", [m("required", "bloch-required", "With every part required, every part goes to the constructor by position. What's left for named methods to do?")]),
  "cse331-w8-l21-p-stack.direct": yesno("no", yes("Does ArrayList's declaration say implements Stack?")),
  "cse331-w8-l21-p-stack.kind": choice("adapter", [
    m("decorator", "kind", "A decorator keeps the wrapped object's interface. Is ArrayList a Stack?"),
    m("proxy", "kind", "A proxy keeps the wrapped object's interface."),
  ]),
  "cse331-w8-l21-p-stack.empty": yesno("no", yes("On an empty list, list.size() - 1 is -1. What does remove(-1) throw, and what does pop promise to throw?")),
  "cse331-w8-l21-p-stack.fix": choice("check", [
    m("javac", "javac-spec", "javac checked that ListStack has Stack's methods with their types. Did it check what pop throws on an empty stack?"),
    m("catch", "caller-catch", "Callers were promised IllegalStateException. Should every caller have to know what ArrayList throws?"),
  ]),
  "cse331-w8-l21-p-quiet.compiles": yesno("yes", no("QuietQueue has HelpQueue's two methods with their types, and inner has waiting and join. Which type disagrees?")),
  "cse331-w8-l21-p-quiet.prints": choice("once", [
    m("caught", "quiet-throws", "Follow the second join into QuietQueue: when ada is already waiting, does it call inner.join at all?"),
    m("twice", "quiet-adds", "QuietQueue calls inner.join only when the student isn't waiting yet."),
  ]),
  "cse331-w8-l21-p-quiet.spec": yesno("no", yes("join's @throws line promises an IllegalArgumentException when the student is already in the queue. Does QuietQueue's join throw then?")),
  "cse331-w8-l21-p-quiet.may": choice("print", [
    m("ignore", "ignore-ok", "Does ignoring a second join keep join's @throws promise?"),
    m("either", "compiles-ok", "Both compile. Does compiling mean a decorator keeps the specification?"),
  ]),
  "cse331-w8-l21-p-tally.added": choice("6", [m("3", "no-self-call", "super.addAll runs Tally's loop. What does it call, and whose version runs on a CountingTally?")]),
  "cse331-w8-l21-p-tally.why": choice("dispatch", [m("twice", "added-twice", "Each number goes into the sum once: t.sum() is 18. What was counted twice, and by which method?")]),
  "cse331-w8-l21-p-tally.later": choice("3", [m("6", "still-calls", "This loop doesn't call add. Does CountingTally's add run at all?")]),
  "cse331-w8-l21-p-tally.fix": choice("wrapper", [
    m("addonly", "addonly", "With only add overridden, try the second Tally: does its addAll ever call add?"),
    m("none", "none-safe", "A wrapper's inner object is a plain Tally. Whose add does its addAll call?"),
  ]),
  "cse331-w8-l21-p-again.compiles": yesno("yes", no("Do any of the types disagree?")),
  "cse331-w8-l21-p-again.reads": choice("2", [
    m("1", "reads-once", "This real() makes a new LoadedPhoto on every call."),
    m("0", "reads-none", "Each show() calls real(). What does this real() make?"),
  ]),
  "cse331-w8-l21-p-again.spec": yesno("yes", no("Photo's specification says what show() returns. Does it say anything about how often a photo is loaded?")),
  "cse331-w8-l21-p-again.catch": choice("run", [
    m("javac", "javac-types", "Every type in the copy agrees. What would javac complain about?"),
    m("spec", "spec-silent", "Photo's specification says nothing about how often a photo is loaded. Can an argument from it find an extra load?"),
  ]),
  "cse331-w8-l21-p-javac.override": yesno("yes", no("What does @Override ask javac to check?")),
  "cse331-w8-l21-p-javac.returns": yesno("yes", no("greet is declared to return a String. Would return 5; compile?")),
  "cse331-w8-l21-p-javac.forwards": yesno("no", yes("Would inner.greet(\"bob\") compile in its place? It's a String too.")),
  "cse331-w8-l21-p-javac.spec": yesno("no", yes("javac reads names, types and throws clauses. Does it read the @return comment?")),
  "cse331-w8-l21-trap-javac.p": trap("sometimes", { always: "A wrapper whose join forgets to call inner.join: does it compile, and does the queue get the student?", never: "A wrapper that forwards each call and only adds a println: does it keep the specification?" }),
  "cse331-w8-l21-trap-swap.p": trap("never", { always: "What does javac check about each method's argument? Is the owner's login a String?", sometimes: "Is there any swap of two Strings that javac could tell apart?" }),
  "cse331-w8-l21-trap-refused.p": trap("sometimes", { always: "What if the decorator prints first, then forwards?", never: "What if it forwards first, then prints?" }),
  "cse331-w8-l21-trap-override.p": trap("sometimes", { always: "What about a superclass method that never calls the overridden one?", never: "What about a superclass method that calls it? Which version runs?" }),
  "cse331-w8-l21-trap-start.p": trap("never", { always: "When does a lazy proxy read its file?", sometimes: "Is there a lazy proxy that reads its file at the start?" }),
};
(globalThis.WEEK ||= {}).keys = keys;
