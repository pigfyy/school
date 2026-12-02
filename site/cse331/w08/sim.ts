/* CSE 331 week 8: the runs the pages step through, for week.ts (window.W8Sim) and for checks/cse331/w08/verify.ts
   (an import).
     PROGRAMS   a page's program stepped through: the pre[data-run] of that name with the pre[data-java] its data-with
                names, numbered by week.ts (each class, a blank row, then main's body). run is which command of its
                terminal (pre.wp-term[data-out]) the steps follow, counting from 0. A step lists the rows it runs and
                what holds after it: stack (top first, "add at 14"), state [[name, value]], out (lines printed), threw
                (an exception on its way to a catch). javac: the steps read the rows javac reads, up to the one it
                refuses, whose step has err. lang "js" is Section 7's page script, checked in a browser by verify.ts.
                verify.ts traces each Java run under the debugger (checks/cse331/w07/java/Tracer.java) and matches each
                step; --dump <name> prints the traced run.
     EXCHANGES  Lecture 19's finished guestbook answering requests, in order, from a fresh start: the lecture's own runs.
     HUNT       Section 7's bug hunts: a small page run against the course's server, again after each fix, and what the
                browser's Network and Console tabs and the page show. verify.ts runs each step in Chrome on the real server. */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
export type ProgramStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; err?: string[]; threw?: string; note: string };
export type ProgramTrace = { run?: number; javac?: boolean; lang?: "js"; cmd?: string; values?: string; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const PROGRAMS: Record<string, ProgramTrace> = {
  /* ---------------------------------------------------------- Section 7: a page's script, run in Chrome */
  doadd: {
    lang: "js", values: "Values and the page",
    start: "You click Add 7, and doAdd runs. The numbers count the script's lines.",
    steps: [
      { line: "3-5", stack: ["doAdd at 5"], state: [["num", "\"7\""], ["body", "num=7"]], note: "The click runs doAdd. Line 5 builds the request's body from {num}, so the field takes the variable's name: num=7." },
      { line: "6-7", stack: ["doAdd at 7"], state: [["the request", "POST /api/addNumber, num=7"], ["its status", "404 Not Found"], ["its response", "Not Found"]], err: ["Failed to load resource: the server responded with a status of 404 (Not Found)"], note: "fetch sends the request, and the Network tab shows its row. The server has nothing at /api/addNumber, so it answers 404 with the plain text Not Found, and Chrome logs the failed load in red. fetch doesn't throw on a 404: it hands back the response." },
      { line: "8", stack: ["doAdd at 8"], threw: "SyntaxError: Unexpected token 'N', \"Not Found\" is not valid JSON", note: "resp.json() reads the body as JSON. Not Found isn't JSON, so it throws, and line 9 never runs." },
      { line: "10-11", stack: ["doAdd at 11"], state: [["the page's message", "Could not reach server: SyntaxError: Unexpected token 'N', \"Not Found\" is not valid JSON"]], note: "The catch writes its message. \"Could not reach server\" is the page's own guess, and here it's wrong: the server answered. The Network row is what says so." },
      { line: "13", stack: ["doAdd at 13"], note: "doAdd ends, and 7 was never added. Hold the row up to the manual: it lists POST /api/add, and line 7 sends /api/addNumber. The bug is the page's path." },
    ],
  },
  /* ---------------------------------------------------------- Lecture 19 */
  books: {
    start: "Book's lines are 1 to 16, Books' 18 to 30, main's 32 to 40.",
    steps: [
      { line: "32", stack: ["main at 32"], note: "main's first line makes a Books. That runs Books' constructor, so we go there next." },
      { line: "18-19", stack: ["new Books at 19", "main at 32"], state: [["books.books", "{}"]], note: "Inside Books' constructor: it starts with an empty map. No user has a book yet." },
      { line: "33", stack: ["main at 33"], note: "Back in main, line 33 calls books.open(\"ada\"). Next we go inside open." },
      { line: "22-23", stack: ["open at 23", "main at 33"], note: "Inside open: the map has no \"ada\", so line 23 makes a new Book for her. That runs Book's constructor." },
      { line: "5,3,6", stack: ["new Book at 6", "open at 23", "main at 33"], note: "Inside Book's constructor: owner is ada, messages starts empty. open then puts this book in the map under \"ada\": each login maps to the book whose owner has that login." },
      { line: "34", stack: ["main at 34"], note: "Back in main, line 34 calls books.open(\"bob\")." },
      { line: "22-23", stack: ["open at 23", "main at 34"], note: "Inside open: no \"bob\" in the map either, so another new Book." },
      { line: "5,3,6", stack: ["new Book at 6", "open at 23", "main at 34"], note: "Bob gets a book of his own, empty, under \"bob\"." },
      { line: "35", stack: ["main at 35"], note: "Back in main, line 35 calls books.bookOf(\"ada\")." },
      { line: "28", stack: ["bookOf at 28", "main at 35"], note: "Inside bookOf: the map has ada's book, so the Optional it returns holds that book." },
      { line: "35", stack: ["main at 35"], state: [["adas.owner", "\"ada\""]], note: "Back in main: get() takes the book out of the Optional. adas is the Book in the map itself, not a copy." },
      { line: "36", stack: ["main at 36"], note: "Line 36 calls adas.add(\"ada\", \"hello\")." },
      { line: "10", stack: ["add at 10", "main at 36"], state: [["adas.messages", "[ada: hello]"]], note: "Inside add: ada signs her own book." },
      { line: "37", stack: ["main at 37"], note: "Back in main, line 37 calls adas.add(\"bob\", \"hi ada\")." },
      { line: "10", stack: ["add at 10", "main at 37"], state: [["adas.messages", "[ada: hello, bob: hi ada]"]], note: "Inside add: bob signs ada's book. Which book a post goes to is the client's choice (here, the path); who signed it is the next page's question." },
      { line: "38", stack: ["main at 38"], note: "Back in main, line 38 calls adas.messages() to print it." },
      { line: "14", stack: ["messages at 14", "main at 38"], note: "Inside messages: it returns a copy of ada's list." },
      { line: "38", stack: ["main at 38"], out: ["[ada: hello, bob: hi ada]"], note: "Back in main, println prints the copy: ada's book holds both, oldest first." },
      { line: "39", stack: ["main at 39"], note: "Line 39 first calls books.bookOf(\"bob\")." },
      { line: "28", stack: ["bookOf at 28", "main at 39"], note: "Inside bookOf: bob has a book, so the Optional holds it." },
      { line: "39", stack: ["main at 39"], note: "Back in main: get() takes bob's book out, and line 39 now calls its messages()." },
      { line: "14", stack: ["messages at 14", "main at 39"], note: "Inside messages, on bob's book: a copy of his list, which is empty." },
      { line: "39", stack: ["main at 39"], out: ["[]"], note: "Back in main, println prints []. Bob's message went to the book he named, ada's. With one book for everyone, it would show here too." },
      { line: "40", stack: ["main at 40"], note: "Line 40 calls books.bookOf(\"cy\"). cy never opened a book." },
      { line: "28", stack: ["bookOf at 28", "main at 40"], note: "Inside bookOf: the map has no \"cy\", so get returns null, and Optional.ofNullable turns that into an empty Optional." },
      { line: "40", stack: ["main at 40"], out: ["true"], note: "Back in main: isEmpty() is true, so println prints true. The server answers this case with a 404." },
    ],
  },
  who: {
    start: "User's lines are 1 to 19, main's 21 to 25. The first request has no headers; the second has the one Serve adds.",
    steps: [
      { line: "21", note: "The fields the post sent. The name field says zach, and anyone can type that." },
      { line: "22", stack: ["main at 22"], note: "Line 22 calls User.from on a request with no headers. Next we go inside from." },
      { line: "9", stack: ["from at 9", "main at 22"], state: [["login", "null"]], note: "Inside from: headers.get returns null for a header that isn't there." },
      { line: "10-11", stack: ["from at 11", "main at 22"], note: "Inside from: no login, so from returns an empty Optional: it found no user." },
      { line: "23", stack: ["main at 23"], out: ["401 not signed in"], note: "Back in main, the handler answers 401 before it even looks at the path." },
      { line: "24", stack: ["main at 24"], note: "Line 24 calls User.from on bob's request, through Serve. Serve dropped any copy of the header bob might have sent and added its own: bob." },
      { line: "9", stack: ["from at 9", "main at 24"], state: [["login", "\"bob\""]], note: "Inside from: this time headers.get finds bob." },
      { line: "10,13", stack: ["from at 13", "main at 24"], note: "Inside from: a login, so line 13 makes a User. That runs User's constructor." },
      { line: "4-5", stack: ["new User at 5", "from at 13", "main at 24"], note: "Inside User's constructor: it keeps the login, bob. The constructor is private: line 13, inside User, is the only place a User is made." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25 takes the User out of asker and calls its login() to sign the post." },
      { line: "17", stack: ["login at 17", "main at 25"], note: "Inside login: it returns bob." },
      { line: "25", stack: ["main at 25"], out: ["bob: hello"], note: "Back in main, println prints the post, signed with the login, bob. The name field, zach, is never read." },
    ],
  },
  delete: {
    start: "NotOwnerException's lines are 1 to 5, Book's 7 to 29, main's 31 to 39.",
    steps: [
      { line: "31", stack: ["main at 31"], note: "main's first line makes ada's Book. That runs Book's constructor, so we go there next." },
      { line: "11,9,12", stack: ["new Book at 12", "main at 31"], state: [["book.owner", "\"ada\""], ["book.messages", "[]"]], note: "Inside Book's constructor: ada's book, with no messages. owner is final: assigned here, never again." },
      { line: "32", stack: ["main at 32"], note: "Back in main, line 32 calls book.add(\"ada\", \"hello\")." },
      { line: "16", stack: ["add at 16", "main at 32"], state: [["book.messages", "[ada: hello]"]], note: "Inside add: ada posts hello." },
      { line: "34", stack: ["main at 34"], note: "Back in main, inside the try, line 34: bob asks to delete message 0. Next we go inside delete." },
      { line: "20", stack: ["delete at 20", "main at 34"], state: [["asker", "\"bob\""], ["owner", "\"ada\""]], note: "Inside delete: it is handed who is asking, and compares with the book's owner." },
      { line: "21", stack: ["delete at 21", "main at 34"], note: "Inside delete: bob isn't ada, so line 21 makes a NotOwnerException to throw. That runs its constructor." },
      { line: "3", stack: ["new NotOwnerException at 3", "delete at 21", "main at 34"], note: "Inside NotOwnerException's constructor: super(message) keeps the message, \"bob does not own this book\"." },
      { line: "21", stack: ["delete at 21", "main at 34"], threw: "NotOwnerException: bob does not own this book", note: "Back in delete: line 21 throws the exception, before line 23 removes anything. The book is left as it was, nothing to undo." },
      { line: "35-36", stack: ["main at 36"], out: ["403 bob does not own this book"], note: "Back in main, the catch runs. It is where the lecture's handler sends the 403, with the exception's message as the body." },
      { line: "38", stack: ["main at 38"], note: "Line 38: ada asks to delete message 0." },
      { line: "20,23", stack: ["delete at 23", "main at 38"], state: [["book.messages", "[]"]], note: "Inside delete: asker equals owner, so line 23 removes her message." },
      { line: "39", stack: ["main at 39"], note: "Back in main, line 39 calls book.messages() to print the book." },
      { line: "27", stack: ["messages at 27", "main at 39"], note: "Inside messages: it hands out a copy of the list, now empty." },
      { line: "39", stack: ["main at 39"], out: ["[]"], note: "Back in main, println prints []. Every delete passed through line 20. Reading Book is enough to know it: no other method removes a message, and messages() hands out a copy." },
    ],
  },
  swap: {
    start: "NotOwnerException is 1 to 5, Book 7 to 29, Handler 31 to 40, main 42 to 44. Bob asks to delete from ada's book.",
    steps: [
      { line: "42", stack: ["main at 42"], note: "main's first line makes ada's Book. That runs Book's constructor." },
      { line: "11,9,12", stack: ["new Book at 12", "main at 42"], state: [["book.owner", "\"ada\""]], note: "Inside Book's constructor: ada's book." },
      { line: "43", stack: ["main at 43"], note: "Back in main, line 43 calls book.add(\"ada\", \"hello\")." },
      { line: "16", stack: ["add at 16", "main at 43"], state: [["book.messages", "[ada: hello]"]], note: "Inside add: ada posts hello." },
      { line: "44", stack: ["main at 44"], note: "Back in main, line 44 calls Handler.delete: bob asks to delete from ada's book." },
      { line: "34", stack: ["delete at 34", "main at 44"], note: "Inside Handler.delete: it gets asker bob and owner ada, and line 34 passes owner where Book's delete wants the asker. Next we go inside Book's delete." },
      { line: "20", stack: ["delete at 20", "delete at 34", "main at 44"], state: [["asker", "\"ada\""], ["owner", "\"ada\""]], note: "Inside Book's delete: its parameter asker now holds ada. Line 20 compares ada with the book's owner, ada: equal." },
      { line: "23", stack: ["delete at 23", "delete at 34", "main at 44"], state: [["book.messages", "[]"]], note: "Inside Book's delete: so line 23 removes. The check compared the owner with the owner, which is equal on every book, so anyone deletes from any book. javac accepted line 34: delete asks for a String, and owner is one." },
      { line: "38", stack: ["delete at 38", "main at 44"], note: "Back in Handler.delete: nothing was thrown, so line 38 calls book.messages() for its answer." },
      { line: "27", stack: ["messages at 27", "delete at 38", "main at 44"], note: "Inside messages: a copy of ada's list, now empty." },
      { line: "38", stack: ["delete at 38", "main at 44"], note: "Back in Handler.delete: it returns \"200 []\" to main." },
      { line: "44", stack: ["main at 44"], out: ["200 []"], note: "Back in main, line 44 prints it. Bob deleted ada's message. A test with two users catches this handler, but not one written next year." },
    ],
  },
  typed: {
    javac: true,
    start: "Step through what javac reads. User is 1 to 7, Book 9 to 21, Handler 23 to 27. It stops at the line it refuses, and the program never runs.",
    steps: [
      { line: "1-2,4-7", state: [["User", "a class; its constructor is private"]], note: "User's constructor is private, so only code inside User can make one. (The finished program's one maker is User.from, on a request.)" },
      { line: "9-10,12-14,16-21", state: [["Book's delete takes", "a User, then an int"]], note: "Book holds its owner as a User, and delete asks for a User." },
      { line: "23-24", state: [["book", "a Book"], ["asker", "a User"], ["owner", "a String"]], note: "The handler has both keys again, but now they have different types: asker a User, owner a String from the path." },
      { line: "25", state: [["the argument", "owner, a String"]], err: ["error at: book.delete(owner, 0);", "incompatible types: String cannot be converted to User"], note: "The same mistake: owner where the asker belongs. A String isn't a User, so javac refuses the line, and no class file is written. Passing asker compiles." },
    ],
  },

  /* ---------------------------------------------------------- Lecture 20 */
  quickfix: {
    javac: true,
    start: "Step through what javac reads. User is 1 to 15, Book 17 to 21, Handler 23 to 27.",
    steps: [
      { line: "1-2,4-6", state: [["User's constructor", "private: only code inside User may call it"]], note: "javac reads User. Its constructor is private." },
      { line: "8-14", state: [["from", "static, inside User, so it may call new User"]], note: "from is inside User, so its new User on line 13 is allowed. It makes a User only from a request's login header." },
      { line: "17-21", state: [["Book's delete takes", "a User, then an int"]], note: "delete asks for a User, so a String from the path no longer fits." },
      { line: "23-25", state: [["new User(owner)", "a call of User's private constructor, from Handler"]], err: ["error at: book.delete(new User(owner), 0);", "User(String) has private access in User"], note: "The quick fix calls the constructor from outside User. javac refuses it: outside User, no code can turn a String into a User." },
    ],
  },
  oneplace: {
    start: "HelpQueue is lines 1 to 4, ListQueue 6 to 16, HelpQueues 18 to 22, main 24 to 27.",
    steps: [
      { line: "24", stack: ["main at 24"], note: "Which class is the queue? main doesn't say. Line 24 asks HelpQueues.empty() for a queue." },
      { line: "20", stack: ["empty at 20", "main at 24"], note: "Inside empty: line 20 is the one place in the program that names a class. It makes a ListQueue, which runs ListQueue's constructor." },
      { line: "6-7", stack: ["new ListQueue at 7", "empty at 20", "main at 24"], state: [["queue.list", "[]"]], note: "Inside ListQueue's constructor: list starts empty. empty returns the new queue, and main holds it as a HelpQueue, so main can call only join and next." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25: ada joins. Dynamic dispatch runs ListQueue's join, though main never wrote that name." },
      { line: "10", stack: ["join at 10", "main at 25"], state: [["queue.list", "[ada]"]], note: "Inside ListQueue's join: ada goes at the back." },
      { line: "26", stack: ["main at 26"], note: "Back in main, line 26: bob joins." },
      { line: "10", stack: ["join at 10", "main at 26"], state: [["queue.list", "[ada, bob]"]], note: "Inside join: bob goes behind her." },
      { line: "27", stack: ["main at 27"], note: "Back in main, line 27 calls queue.next() to print who is first." },
      { line: "14", stack: ["next at 14", "main at 27"], note: "Inside next: it removes and returns the front, ada." },
      { line: "27", stack: ["main at 27"], out: ["ada"], note: "Back in main, println prints ada. To switch every client to another class, edit line 20 alone. javac then checks that the new class is a HelpQueue." },
    ],
  },
  factory: {
    start: "QueueTest is lines 1 to 10, ArrayListTest 12 to 16, LinkedListTest 18 to 22, main 24 to 25.",
    steps: [
      { line: "24", stack: ["main at 24"], note: "Line 24 makes the ArrayList test, then calls its run(). Making it comes first, so we go into ArrayListTest's constructor." },
      { line: "12", stack: ["new ArrayListTest at 12", "main at 24"], note: "Inside ArrayListTest's constructor: it has no work of its own, and first runs its superclass QueueTest's constructor." },
      { line: "1", stack: ["new QueueTest at 1", "new ArrayListTest at 12", "main at 24"], note: "Inside QueueTest's constructor. QueueTest is abstract, so only a subclass can be made." },
      { line: "24", stack: ["main at 24"], note: "Back in main: the ArrayListTest is made, and line 24 now calls its run()." },
      { line: "5", stack: ["run at 5", "main at 24"], note: "Inside run: run is QueueTest's, and line 5 calls emptyQueue()." },
      { line: "14", stack: ["emptyQueue at 14", "run at 5", "main at 24"], note: "Inside emptyQueue: the object is an ArrayListTest, so dynamic dispatch runs ArrayListTest's: a new ArrayList." },
      { line: "6-7", stack: ["run at 7", "main at 24"], state: [["queue", "[ada, bob]"]], note: "Back in run: the test uses only List's methods. It never names a class." },
      { line: "8", stack: ["run at 8", "main at 24"], out: ["ArrayList [ada, bob]"], note: "Inside run: the test ran on an ArrayList." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25 makes the LinkedList test and calls its run()." },
      { line: "18", stack: ["new LinkedListTest at 18", "main at 25"], note: "Inside LinkedListTest's constructor: it first runs QueueTest's." },
      { line: "1", stack: ["new QueueTest at 1", "new LinkedListTest at 18", "main at 25"], note: "Inside QueueTest's constructor again." },
      { line: "25", stack: ["main at 25"], note: "Back in main: the LinkedListTest is made, and line 25 now calls its run()." },
      { line: "5", stack: ["run at 5", "main at 25"], note: "Inside run: the same line 5 calls emptyQueue()." },
      { line: "20", stack: ["emptyQueue at 20", "run at 5", "main at 25"], note: "Inside emptyQueue: this time LinkedListTest's runs, and makes a LinkedList." },
      { line: "6-8", stack: ["run at 8", "main at 25"], out: ["LinkedList [ada, bob]"], note: "Back in run: the same test, on a second class, with no line of run changed." },
    ],
  },
  singleton: {
    start: "OfficeQueue is lines 1 to 19, Door 21 to 27, Ta 29 to 36, main 38 to 42.",
    steps: [
      { line: "38", stack: ["main at 38"], note: "Line 38 makes a Door. That runs Door's constructor." },
      { line: "21-22", stack: ["new Door at 22", "main at 38"], note: "Inside Door's constructor: it sets its field from OfficeQueue.theQueue(). It's the first use of OfficeQueue, so Java first sets OfficeQueue's static field." },
      { line: "2", stack: ["OfficeQueue static fields at 2", "new Door at 22", "main at 38"], note: "Setting OfficeQueue's static field, line 2: new OfficeQueue() runs the private constructor." },
      { line: "5,3", stack: ["new OfficeQueue at 3", "OfficeQueue static fields at 2", "new Door at 22", "main at 38"], note: "Inside OfficeQueue's private constructor: its queue starts empty. This is the one OfficeQueue." },
      { line: "22", stack: ["new Door at 22", "main at 38"], note: "Back in Door's constructor: the static field is set, so line 22 now calls theQueue()." },
      { line: "9", stack: ["theQueue at 9", "new Door at 22", "main at 38"], state: [["door.queue.queue", "[]"]], note: "Inside theQueue: it returns that one queue to the Door." },
      { line: "39", stack: ["main at 39"], note: "Back in main, line 39 makes a Ta." },
      { line: "29-30", stack: ["new Ta at 30", "main at 39"], note: "Inside Ta's constructor: the Ta asks OfficeQueue.theQueue() too." },
      { line: "9", stack: ["theQueue at 9", "new Ta at 30", "main at 39"], state: [["ta.queue.queue", "[]"]], note: "Inside theQueue: line 2 already ran, so no second queue is made: the Ta gets the same object." },
      { line: "40", stack: ["main at 40"], note: "Back in main, line 40: ada arrives at the door." },
      { line: "25", stack: ["arrive at 25", "main at 40"], note: "Inside arrive: the Door passes ada on to its queue's join." },
      { line: "13", stack: ["join at 13", "arrive at 25", "main at 40"], state: [["door.queue.queue", "[ada]"], ["ta.queue.queue", "[ada]"]], note: "Inside join: ada joins at the door, and the Ta's queue shows her too: one object, two names." },
      { line: "41", stack: ["main at 41"], note: "Back in main, line 41: bob arrives." },
      { line: "25", stack: ["arrive at 25", "main at 41"], note: "Inside arrive: on to the queue's join again." },
      { line: "13", stack: ["join at 13", "arrive at 25", "main at 41"], state: [["ta.queue.queue", "[ada, bob]"]], note: "Inside join: bob joins behind her." },
      { line: "42", stack: ["main at 42"], note: "Back in main, line 42: the Ta helps." },
      { line: "33", stack: ["help at 33", "main at 42"], note: "Inside help: line 33 asks the Ta's queue for its next student." },
      { line: "17", stack: ["next at 17", "help at 33", "main at 42"], note: "Inside next: the queue isn't empty, so it removes and returns the front, ada." },
      { line: "34", stack: ["help at 34", "main at 42"], out: ["helping ada"], note: "Back in help, it prints. The Ta took the front of the one queue. With two queues, this printed \"nobody to help\"." },
    ],
  },
  sharing: {
    start: "Each line compares two expressions with ==: the same object, or not.",
    steps: [
      { line: "1", stack: ["main at 1"], out: ["true"], note: "Boolean.valueOf is a static factory method. Its documentation promises the one object Boolean.TRUE whenever its argument is true." },
      { line: "2", stack: ["main at 2"], out: ["true"], note: "Integer.valueOf promises one object for each int from -128 to 127. 100 is in that range." },
      { line: "3", stack: ["main at 3"], out: ["false"], note: "Same characters, but new always makes a new object: two objects." },
      { line: "4", stack: ["main at 4"], out: ["true"], note: "intern returns the one string String keeps for these characters. Every string literal is interned, so that's the object \"hello\" refers to." },
    ],
  },

  /* ---------------------------------------------------------- Lecture 21 */
  builder: {
    start: "Message is lines 1 to 43, its Builder 16 to 42 inside it, main 45 to 53. Three messages: right, swapped, and one with a part left out.",
    steps: [
      { line: "45-46", stack: ["main at 46"], state: [["asker", "\"bob\""], ["owner", "\"ada\""]], note: "Bob signs ada's book: he is the author, she the owner." },
      { line: "47", stack: ["main at 47"], note: "Line 47 builds a message in one chain: new Builder, then author, owner, text and build, each called on what the one before returned. First, new Message.Builder() runs Builder's constructor." },
      { line: "16", stack: ["new Message.Builder at 16", "main at 47"], note: "Inside Builder's constructor: a new Builder starts with every part null." },
      { line: "47", stack: ["main at 47"], note: "Back in main: the chain calls author(asker) on the new builder." },
      { line: "22-23", stack: ["author at 23", "main at 47"], state: [["author", "\"bob\""]], note: "Inside author: it sets author to bob and returns the builder itself, so the next call chains onto it." },
      { line: "47", stack: ["main at 47"], note: "Back in main: the chain calls owner(owner) on the builder author returned." },
      { line: "27-28", stack: ["owner at 28", "main at 47"], state: [["owner", "\"ada\""]], note: "Inside owner: it sets owner to ada and returns the builder." },
      { line: "47", stack: ["main at 47"], note: "Back in main: next in the chain, text(\"hi ada\")." },
      { line: "32-33", stack: ["text at 33", "main at 47"], state: [["text", "\"hi ada\""]], note: "Inside text: it sets text and returns the builder once more." },
      { line: "47", stack: ["main at 47"], note: "Back in main: last in the chain, build()." },
      { line: "37,40", stack: ["build at 40", "main at 47"], note: "Inside build: every part is set, so line 37's check passes, and line 40 makes the Message. That runs Message's constructor." },
      { line: "6-9", stack: ["new Message at 9", "build at 40", "main at 47"], note: "Inside Message's constructor: it copies the three parts. It is private, and only Message's own code, the nested Builder included, may call it. So every Message passed line 37's check. build returns it to main, and println calls its toString." },
      { line: "13", stack: ["toString at 13", "main at 47"], note: "Inside toString: it joins the parts into one line." },
      { line: "47", stack: ["main at 47"], out: ["bob signs ada's book: hi ada"], note: "Back in main, println prints it. Right." },
      { line: "48", stack: ["main at 48"], note: "Line 48: the same chain, with a swap: author(owner), owner(asker)." },
      { line: "16", stack: ["new Message.Builder at 16", "main at 48"], note: "Inside Builder's constructor: every part null again. Then the chain calls author." },
      { line: "22-23", stack: ["author at 23", "main at 48"], state: [["author", "\"ada\""]], note: "Inside author: author is set to ada, the owner. Then the chain calls owner." },
      { line: "27-28", stack: ["owner at 28", "main at 48"], state: [["owner", "\"bob\""]], note: "Inside owner: owner is set to bob. All Strings, so javac accepted it, as it accepts a swapped constructor call. What's new is that the call says author(owner), so a reader can see it." },
      { line: "32-33", stack: ["text at 33", "main at 48"], note: "Inside text: the text, as before. Then the chain calls build." },
      { line: "37,40", stack: ["build at 40", "main at 48"], note: "Inside build: every part is set, so it makes the Message." },
      { line: "6-9", stack: ["new Message at 9", "build at 40", "main at 48"], note: "Inside Message's constructor: it copies the swapped parts. Then println calls toString." },
      { line: "13", stack: ["toString at 13", "main at 48"], note: "Inside toString: the line, from the swapped parts." },
      { line: "48", stack: ["main at 48"], out: ["ada signs bob's book: hi ada"], note: "Back in main, println prints the wrong book. The builder made the swap visible, not impossible." },
      { line: "50", stack: ["main at 50"], note: "Line 50: a chain with no owner(…) call." },
      { line: "16", stack: ["new Message.Builder at 16", "main at 50"], note: "Inside Builder's constructor: every part null." },
      { line: "22-23", stack: ["author at 23", "main at 50"], state: [["author", "\"bob\""]], note: "Inside author: author is bob. The chain goes straight on to text." },
      { line: "32-33", stack: ["text at 33", "main at 50"], state: [["owner", "null"], ["text", "\"hi ada\""]], note: "Inside text: text is set, and owner is still null. This compiles too: a constructor call missing an argument wouldn't." },
      { line: "37-38", stack: ["build at 38", "main at 50"], threw: "IllegalStateException: a part is not set", note: "Inside build: it checks before making anything, and throws. Without lines 37 to 39 it would make a Message with a null owner, and the RI would be false." },
      { line: "51-52", stack: ["main at 52"], out: ["refused: a part is not set"], note: "Back in main: caught, but only at run time, and only because this run reached it." },
    ],
  },
  adapter: {
    start: "HelpQueue is lines 1 to 8, DequeQueue 10 to 27, main 29 to 36. Ada tries to join twice.",
    steps: [
      { line: "29", stack: ["main at 29"], note: "Line 29 makes a DequeQueue. That runs its constructor." },
      { line: "10-11", stack: ["new DequeQueue at 11", "main at 29"], state: [["queue.deque", "[]"]], note: "Inside DequeQueue's constructor: the adapter holds an ArrayDeque in its field. queue is declared a HelpQueue, which DequeQueue implements." },
      { line: "30", stack: ["main at 30"], note: "Back in main, line 30: ada joins." },
      { line: "14,17", stack: ["join at 17", "main at 30"], state: [["queue.deque", "[ada]"]], note: "Inside join: ada isn't in the deque yet, so line 17 adds her. join is HelpQueue's name; addLast is ArrayDeque's. The adapter forwards one to the other." },
      { line: "32", stack: ["main at 32"], note: "Back in main, inside the try, line 32: ada joins a second time." },
      { line: "14-15", stack: ["join at 15", "main at 32"], threw: "IllegalArgumentException: ada", note: "Inside join: the second join. ArrayDeque's addLast would add ada again: it promises nothing about duplicates. HelpQueue's join promises to throw, so the adapter checks, before adding anything." },
      { line: "33-34", stack: ["main at 34"], out: ["refused: ada"], note: "Back in main, the client's catch runs." },
      { line: "36", stack: ["main at 36"], note: "Line 36 calls queue.waiting() to print the line." },
      { line: "25", stack: ["waiting at 25", "main at 36"], note: "Inside waiting: it copies the deque, front first, into a new list: ada once." },
      { line: "36", stack: ["main at 36"], out: ["[ada]"], note: "Back in main, println prints [ada]." },
    ],
  },
  decorator: {
    start: "HelpQueue and ListQueue are lines 1 to 17, LoggingQueue 19 to 36, main 38 to 41.",
    steps: [
      { line: "38", stack: ["main at 38"], note: "Line 38 makes two objects: first new ListQueue(), then a LoggingQueue around it. ListQueue's constructor runs first." },
      { line: "7-8", stack: ["new ListQueue at 8", "main at 38"], note: "Inside ListQueue's constructor: its queue starts empty." },
      { line: "38", stack: ["main at 38"], note: "Back in main: line 38 passes the new ListQueue to LoggingQueue's constructor." },
      { line: "22-23", stack: ["new LoggingQueue at 23", "main at 38"], state: [["queue.inner.queue", "[]"]], note: "Inside LoggingQueue's constructor: it holds the ListQueue in inner. Two objects, and main holds only the LoggingQueue, as a HelpQueue." },
      { line: "39", stack: ["main at 39"], note: "Back in main, line 39: ada joins." },
      { line: "27", stack: ["join at 27", "main at 39"], note: "Inside LoggingQueue's join: it first passes the call on to inner, and waits on line 27." },
      { line: "11", stack: ["join at 11", "join at 27", "main at 39"], note: "Inside ListQueue's join: it adds ada. Nothing has been printed yet." },
      { line: "28", stack: ["join at 28", "main at 39"], state: [["queue.inner.queue", "[ada]"]], out: ["log: join ada"], note: "Back in LoggingQueue's join: the forward returned normally, so the join happened, and only now does LoggingQueue print. Had inner's join thrown, line 28 would never run: the log never shows a join that didn't happen." },
      { line: "40", stack: ["main at 40"], note: "Back in main, line 40: bob joins." },
      { line: "27", stack: ["join at 27", "main at 40"], note: "Inside LoggingQueue's join: forward to inner first." },
      { line: "11", stack: ["join at 11", "join at 27", "main at 40"], note: "Inside ListQueue's join: it adds bob." },
      { line: "28", stack: ["join at 28", "main at 40"], state: [["queue.inner.queue", "[ada, bob]"]], out: ["log: join bob"], note: "Back in LoggingQueue's join: then the log. bob the same way: forward, then log." },
      { line: "41", stack: ["main at 41"], note: "Back in main, line 41 calls queue.next() for println." },
      { line: "32", stack: ["next at 32", "main at 41"], note: "Inside LoggingQueue's next: it forwards first too, and waits on line 32 for the ListQueue's answer." },
      { line: "15", stack: ["next at 15", "next at 32", "main at 41"], note: "Inside ListQueue's next: it removes and returns its front: ada." },
      { line: "33-34", stack: ["next at 34", "main at 41"], out: ["log: next ada"], note: "Back in LoggingQueue's next: it logs, then returns exactly what inner returned." },
      { line: "41", stack: ["main at 41"], out: ["helping ada"], note: "Back in main, println prints it." },
    ],
  },
  subclass: {
    start: "ListQueue is lines 1 to 13, LoggingListQueue 15 to 29, main 31.",
    steps: [
      { line: "31", stack: ["main at 31"], note: "Line 31 makes a LoggingListQueue, then calls its joinAll. Making it comes first." },
      { line: "15", stack: ["new LoggingListQueue at 15", "main at 31"], note: "Inside LoggingListQueue's constructor: it first runs ListQueue's." },
      { line: "1-2", stack: ["new ListQueue at 2", "new LoggingListQueue at 15", "main at 31"], note: "Inside ListQueue's constructor: a LoggingListQueue's fields are ListQueue's." },
      { line: "31", stack: ["main at 31"], note: "Back in main: the LoggingListQueue is made, and line 31 now calls its joinAll." },
      { line: "24", stack: ["joinAll at 24", "main at 31"], note: "Inside the subclass's joinAll: line 24 calls super.joinAll, ListQueue's." },
      { line: "9-10", stack: ["joinAll at 10", "joinAll at 24", "main at 31"], note: "Inside ListQueue's joinAll: it loops, and calls join(netid) for ada." },
      { line: "18", stack: ["join at 18", "joinAll at 10", "joinAll at 24", "main at 31"], note: "Inside the subclass's join: that call is inside ListQueue, but the object is a LoggingListQueue, so dynamic dispatch runs the subclass's join. It calls super.join." },
      { line: "5", stack: ["join at 5", "join at 18", "joinAll at 10", "joinAll at 24", "main at 31"], note: "Inside ListQueue's join: it adds ada." },
      { line: "19", stack: ["join at 19", "joinAll at 10", "joinAll at 24", "main at 31"], out: ["log: join ada"], note: "Back in the subclass's join: it logs ada." },
      { line: "9-10", stack: ["joinAll at 10", "joinAll at 24", "main at 31"], note: "Back in ListQueue's joinAll: the loop goes on to bob, and calls join for him." },
      { line: "18", stack: ["join at 18", "joinAll at 10", "joinAll at 24", "main at 31"], note: "Inside the subclass's join again: super.join." },
      { line: "5", stack: ["join at 5", "join at 18", "joinAll at 10", "joinAll at 24", "main at 31"], note: "Inside ListQueue's join: it adds bob." },
      { line: "19", stack: ["join at 19", "joinAll at 10", "joinAll at 24", "main at 31"], out: ["log: join bob"], note: "Back in the subclass's join: it logs bob." },
      { line: "25-26", stack: ["joinAll at 26", "main at 31"], out: ["log: join ada"], note: "Back in the subclass's joinAll, which logs every student itself." },
      { line: "26", stack: ["joinAll at 26", "main at 31"], out: ["log: join bob"], note: "Inside the subclass's joinAll: each student logged twice. The log depends on how ListQueue's joinAll is written, which nothing in a specification promises." },
    ],
  },
  proxy: {
    start: "Photo and LoadedPhoto are lines 1 to 16, LazyPhoto 18 to 36, main 38 to 42.",
    steps: [
      { line: "38", stack: ["main at 38"], note: "Line 38 makes cat's LazyPhoto. That runs LazyPhoto's constructor." },
      { line: "22,20,23", stack: ["new LazyPhoto at 23", "main at 38"], note: "Inside LazyPhoto's constructor: cat's LazyPhoto keeps only the file's name. real starts null: nothing is loaded." },
      { line: "39", stack: ["main at 39"], note: "Back in main, line 39 makes dog's." },
      { line: "22,20,23", stack: ["new LazyPhoto at 23", "main at 39"], state: [["dog.real", "null"]], note: "Inside LazyPhoto's constructor: dog's too. Neither real holds a photo yet." },
      { line: "40", stack: ["main at 40"], out: ["album ready"], note: "Back in main: the album is ready, and no photo has been loaded." },
      { line: "41", stack: ["main at 41"], note: "Line 41 calls cat.show(), the first show()." },
      { line: "34", stack: ["show at 34", "main at 41"], note: "Inside LazyPhoto's show: it passes the call on through real()." },
      { line: "27-28", stack: ["real at 28", "show at 34", "main at 41"], note: "Inside real: real is still null, so real() makes the LoadedPhoto now." },
      { line: "8-10", stack: ["new LoadedPhoto at 10", "real at 28", "show at 34", "main at 41"], out: ["loading cat.jpg"], note: "Inside LoadedPhoto's constructor: the slow load happens here, at the first use." },
      { line: "30", stack: ["real at 30", "show at 34", "main at 41"], note: "Back in real: real now holds the LoadedPhoto, and real() returns it." },
      { line: "34", stack: ["show at 34", "main at 41"], note: "Back in LazyPhoto's show: it calls show() on the LoadedPhoto that real() returned." },
      { line: "14", stack: ["show at 14", "show at 34", "main at 41"], state: [["cat.real.file", "\"cat.jpg\""]], note: "Inside LoadedPhoto's show: it returns \"picture of cat.jpg\"." },
      { line: "34", stack: ["show at 34", "main at 41"], note: "Back in LazyPhoto's show: it returns the answer to main." },
      { line: "41", stack: ["main at 41"], out: ["picture of cat.jpg"], note: "Back in main, line 41 prints it. To main, cat is just a Photo." },
      { line: "42", stack: ["main at 42"], note: "Line 42 calls cat.show() a second time." },
      { line: "34", stack: ["show at 34", "main at 42"], note: "Inside LazyPhoto's show: through real() again." },
      { line: "27,30", stack: ["real at 30", "show at 34", "main at 42"], note: "Inside real: real isn't null, so real() skips the load and returns the same LoadedPhoto." },
      { line: "34", stack: ["show at 34", "main at 42"], note: "Back in LazyPhoto's show: it calls show() on that LoadedPhoto." },
      { line: "14", stack: ["show at 14", "show at 34", "main at 42"], note: "Inside LoadedPhoto's show: the same picture." },
      { line: "34", stack: ["show at 34", "main at 42"], note: "Back in LazyPhoto's show: it returns the same picture to main." },
      { line: "42", stack: ["main at 42"], out: ["picture of cat.jpg"], note: "Back in main, line 42 prints it. dog's photo is never loaded at all." },
    ],
  },
};

/* ------------------------------------------------------------ Lecture 19: requests to the finished guestbook */
export type Exchange = { login?: string; method: string; path: string; body?: string; status: string; reply: string; note: string };
export type ExchangeSession = { start: string; steps: Exchange[] };
const EXCHANGES: Record<string, ExchangeSession> = {
  home: {
    start: "Two servers, each started fresh. First the copy whose only check is in the page (the lecture's nocheck/Guestbook.java). Press Start.",
    steps: [
      { login: "ada@example.com", method: "POST", path: "/api/books/ada@example.com/messages", body: "message=hello", status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "The copy with the check only in the page. Ada posts hello to her book." },
      { login: "bob@example.com", method: "DELETE", path: "/api/books/ada@example.com/messages/0", status: "200 OK", reply: "[]", note: "Bob's DELETE, from curl: no page, so no page check. This copy's Book.delete removes for whoever calls it. Ada's hello is gone." },
      { login: "ada@example.com", method: "POST", path: "/api/books/ada@example.com/messages", body: "message=hello", status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "Now the finished program, started fresh. Ada posts hello again." },
      { login: "bob@example.com", method: "DELETE", path: "/api/books/ada@example.com/messages/0", status: "403 Forbidden", reply: "bob@example.com does not own this book", note: "The same DELETE. Book.delete compares bob with the book's owner and throws, and the server answers 403. Ada's hello stays." },
    ],
  },
  l19: {
    start: "The finished guestbook has just started: no user has a book yet. Press Start for the first request.",
    steps: [
      { method: "GET", path: "/", status: "401 Unauthorized", reply: "not signed in", note: "No Tailscale-User-Login header, so User.from finds no user, and the handler answers 401 before it looks at the path." },
      { login: "ada@example.com", method: "GET", path: "/api/me", status: "200 OK", reply: "ada@example.com", note: "With the header, the server knows who is asking. This first request from ada also opens her book, empty: a book exists only for a user who has signed in." },
      { login: "ada@example.com", method: "POST", path: "/api/books/ada@example.com/messages", body: "message=hello", status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "Ada signs her own book. The signature is her login, not anything she typed." },
      { login: "bob@example.com", method: "POST", path: "/api/books/ada@example.com/messages", body: "message=hi ada", status: "200 OK", reply: "[\"ada@example.com: hello\", \"bob@example.com: hi ada\"]", note: "Bob's first request opens his own book, then signs ada's: any user who has signed in may read and sign any book." },
      { login: "bob@example.com", method: "DELETE", path: "/api/books/ada@example.com/messages/0", status: "403 Forbidden", reply: "bob@example.com does not own this book", note: "Bob shows who he is, and is refused anyway: 403, understood and refused. Book.delete threw, and the handler turned the exception into this answer." },
      { login: "ada@example.com", method: "DELETE", path: "/api/books/ada@example.com/messages/0", status: "200 OK", reply: "[\"bob@example.com: hi ada\"]", note: "The same DELETE from the owner succeeds, and hello is gone." },
      { login: "ada@example.com", method: "GET", path: "/api/books/cy@example.com/messages", status: "404 Not Found", reply: "not found", note: "cy has never signed in, so she has no book. bookOf returns an empty Optional, and the server answers 404: nothing at that address." },
    ],
  },
};

/* ------------------------------------------------------------ Section 7: the bug hunts */
export type NetRow = { method: string; path: string; payload: string; status: number; response: string };
/** What one run shows: what you do (acts are verify.ts's script of it), the page's request in the Network tab (or null),
    the Console's red lines, and the page's message line. */
export type HuntRun = { do: string; acts: string[]; net: NetRow | null; console: string[]; page: string };
/** A step: the fixes in the listing (by data-fix name), its rows to light, a run (none: another look at the last run),
    and the note, in HTML: the question a student would ask here, and its answer. */
export type HuntStage = { fixed: string[]; lines?: number[]; run?: HuntRun; note: string };
/** A hunt: which code its listing is (the page's script, or the server's handler), and its steps. */
export type Hunt = { changes: "page" | "server"; start: string; steps: HuntStage[] };
const containsAgain = ["load", "click contains-btn"];
const removeAgain = ["post /api/add number=7", "load", "click remove-btn"];
const HUNT: Record<string, Hunt> = {
  contains: {
    changes: "page", start: "The script as written. Press Start to load the page and click Contains 7.",
    steps: [
      { fixed: [], run: { do: "Load the page and click Contains 7.", acts: containsAgain, net: null, console: [], page: "" },
        note: "<strong>Did a request go out?</strong> No: the Network tab is empty, so the server never heard of this click, and the bug is in the page. <strong>Did the script fail?</strong> Nothing is red either. Nothing ran at all: a click runs code only through a listener, and this script adds none." },
      { fixed: ["listen"], lines: [1, 10], run: { do: "Add the listener, line 10. Reload the page and click Contains 7.", acts: containsAgain, net: null, console: ["Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')"], page: "" },
        note: "<strong>Red, as soon as the page loads.</strong> Line 10 calls <code>addEventListener</code> on <code>null</code>. <code>containsBtn</code> is null because line 1 asks for <code>contain-btn</code>, and the button's id is <code>contains-btn</code>. The error stops the script, so the click still runs nothing." },
      { fixed: ["listen", "id"], lines: [6], run: { do: "Fix the id on line 1. Reload and click Contains 7.", acts: containsAgain, net: null, console: ["Uncaught (in promise) TypeError: Failed to execute 'fetch' on 'Window': Request with GET/HEAD method cannot have body."], page: "" },
        note: "<strong>Still no row, and a new red line.</strong> The click runs doContains now, and <code>fetch</code> on line 6 refuses to send: a GET can't carry a body. It throws before anything leaves the page. The manual says POST." },
      { fixed: ["listen", "id", "post"], run: { do: "Make line 6 a POST. Reload and click Contains 7.", acts: containsAgain, net: { method: "POST", path: "/api/contains", payload: "number=7", status: 200, response: "{\"status\":\"SUCCESS\",\"contained\":\"Not contained!\"}" }, console: [], page: "Not contained!" },
        note: "<strong>A row at last</strong>, status 200, with the answer: the set is empty, so 7 isn't in it. All three bugs were in the page, and none of them let a request out." },
    ],
  },
  remove: {
    changes: "server", start: "The server's set holds 7. Press Start to click Remove 7.",
    steps: [
      { fixed: [], run: { do: "Click Remove 7.", acts: removeAgain, net: { method: "POST", path: "/api/remove", payload: "number=7", status: 200, response: "{\"status\":\"SUCCESS\",\"set\":\"[7]\"}" }, console: [], page: "SUCCESS, the set is [7]" },
        note: "<strong>Did it work?</strong> The row's status is 200: the server answered without an error, and that's all a 200 says. <strong>Is the page drawing it wrong?</strong> Read the response: its <code>set</code> is <code>[7]</code>, and the page's script writes exactly that. The server itself says 7 is still there, so the bug is on the server." },
      { fixed: [], lines: [7], note: "<strong>Where on the server?</strong> The handler reads the number (line 2), then answers SUCCESS with the set (line 7). It never calls <code>remove</code>." },
      { fixed: ["remove"], run: { do: "Fix the handler and restart the server. Put 7 back, then click Remove 7.", acts: removeAgain, net: { method: "POST", path: "/api/remove", payload: "number=7", status: 200, response: "{\"status\":\"SUCCESS\",\"set\":\"[]\"}" }, console: [], page: "SUCCESS, the set is []" },
        note: "<strong>The fix:</strong> call <code>remove</code>, and answer 400, \"Number not in the set!\", when it returns false. Now the response's set is empty, and so is the page's." },
    ],
  },
};

export const W8Sim = { PROGRAMS, lineList, EXCHANGES, HUNT };
type W8SimApi = typeof W8Sim;
declare global { var W8Sim: W8SimApi }
globalThis.W8Sim = W8Sim;
