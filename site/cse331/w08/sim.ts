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
     HUNT       Section 7's bug hunt: the app with the first k bugs fixed, one button clicked, and what the browser's
                Network and Console tabs and the page show. verify.ts runs each stage in Chrome against the real server. */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
export type ProgramStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; err?: string[]; threw?: string; note: string };
export type ProgramTrace = { run?: number; javac?: boolean; lang?: "js"; cmd?: string; values?: string; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const PROGRAMS: Record<string, ProgramTrace> = {
  /* ---------------------------------------------------------- Section 7: the page's script, run in Chrome */
  doadd: {
    lang: "js", values: "Values and the page",
    start: "The first bug, as the app ships. You typed 7 into the box; click to run doAdd. Line numbers are index.js's.",
    steps: [
      { line: "31-32", stack: ["doAdd at 32"], state: [["num", "\"7\""]], note: "The click runs doAdd. num is what you typed, as a string." },
      { line: "33", stack: ["doAdd at 33"], note: "num isn't empty, so the early return is skipped." },
      { line: "38-43", stack: ["doAdd at 40"], state: [["the request", "POST /api/addNumber, num=7"], ["its status", "404 Not Found"], ["its response", "Not Found"]], err: ["Failed to load resource: the server responded with a status of 404 (Not Found)"], note: "fetch sends the request, and the Network tab shows its row: the server has no /api/addNumber and answers 404, with the plain text Not Found. Chrome logs the failed load in red. fetch itself doesn't throw on a 404: it hands back the response." },
      { line: "44", stack: ["doAdd at 44"], threw: "SyntaxError: Unexpected token 'N', \"Not Found\" is not valid JSON", note: "resp.json() tries to read the body as JSON. \"Not Found\" isn't JSON, so it throws." },
      { line: "45-46,13", stack: ["showMessage at 13", "doAdd at 46"], state: [["the page's message", "Could not reach server: SyntaxError: Unexpected token 'N', \"Not Found\" is not valid JSON"]], note: "The catch shows its message. \"Could not reach server\" is the page's own guess, and here it's wrong: the server answered. The Network row is what tells you so." },
      { line: "47", stack: ["doAdd at 47"], note: "doAdd returns, and 7 was never added. The bug is the path on line 40: the manual lists POST /api/add." },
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
      { line: "22,9", stack: ["from at 9", "main at 22"], state: [["login", "null"]], note: "A request with no headers. headers.get returns null for a header that isn't there." },
      { line: "10-11", stack: ["from at 11", "main at 22"], note: "No login, so from returns an empty Optional: it found no user." },
      { line: "23", stack: ["main at 23"], out: ["401 not signed in"], note: "The handler answers 401 before it even looks at the path." },
      { line: "24,9", stack: ["from at 9", "main at 24"], state: [["login", "\"bob\""]], note: "Bob's request, through Serve. Serve dropped any copy of the header bob might have sent and added its own: bob." },
      { line: "10,13,4-5", stack: ["new User at 5", "from at 13", "main at 24"], note: "A login, so from makes a User. The constructor is private: line 13, inside User, is the only place a User is made." },
      { line: "25,17", stack: ["login at 17", "main at 25"], out: ["bob: hello"], note: "The post is signed with the login, bob. The name field, zach, is never read." },
    ],
  },
  delete: {
    start: "NotOwnerException's lines are 1 to 5, Book's 7 to 29, main's 31 to 39.",
    steps: [
      { line: "31,11,9,12", stack: ["new Book at 12", "main at 31"], state: [["book.owner", "\"ada\""], ["book.messages", "[]"]], note: "Ada's book. owner is final: assigned here, never again." },
      { line: "32,16", stack: ["add at 16", "main at 32"], state: [["book.messages", "[ada: hello]"]], note: "Ada posts hello." },
      { line: "34,20", stack: ["delete at 20", "main at 34"], state: [["asker", "\"bob\""], ["owner", "\"ada\""]], note: "Bob asks to delete message 0. delete is handed who is asking, and compares with the book's owner." },
      { line: "21,3", stack: ["new NotOwnerException at 3", "delete at 21", "main at 34"], threw: "NotOwnerException: bob does not own this book", note: "bob isn't ada, so delete throws before line 23 removes anything. The book is left as it was, nothing to undo." },
      { line: "35-36", stack: ["main at 36"], out: ["403 bob does not own this book"], note: "The catch is where the lecture's handler sends the 403, with the exception's message as the body." },
      { line: "38,20,23", stack: ["delete at 23", "main at 38"], state: [["book.messages", "[]"]], note: "Ada asks. asker equals owner, so line 23 removes her message." },
      { line: "39,27", stack: ["messages at 27", "main at 39"], out: ["[]"], note: "Every delete passed through line 20. Reading Book is enough to know it: no other method removes a message, and messages() hands out a copy." },
    ],
  },
  swap: {
    start: "NotOwnerException is 1 to 5, Book 7 to 29, Handler 31 to 40, main 42 to 44. Bob asks to delete from ada's book.",
    steps: [
      { line: "42,11,9,12", stack: ["new Book at 12", "main at 42"], state: [["book.owner", "\"ada\""]], note: "Ada's book." },
      { line: "43,16", stack: ["add at 16", "main at 43"], state: [["book.messages", "[ada: hello]"]], note: "Ada posts hello." },
      { line: "44,34", stack: ["delete at 34", "main at 44"], state: [["asker", "\"ada\""], ["owner", "\"ada\""]], note: "Handler.delete gets asker bob and owner ada, and line 34 passes owner where Book's delete wants the asker. Inside Book's delete, its parameter asker now holds ada." },
      { line: "20,23", stack: ["delete at 23", "delete at 34", "main at 44"], state: [["book.messages", "[]"]], note: "Line 20 compares ada with the book's owner, ada: equal, so it removes. The check compared the owner with the owner, which is equal on every book, so anyone deletes from any book. javac accepted line 34: delete asks for a String, and owner is one." },
      { line: "38,27", stack: ["messages at 27", "delete at 38", "main at 44"], out: ["200 []"], note: "Bob deleted ada's message. A test with two users catches this handler, but not one written next year." },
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
      { line: "24,20", stack: ["empty at 20", "main at 24"], note: "Which class is the queue? main doesn't say. It asks HelpQueues.empty() for a queue." },
      { line: "6-7", stack: ["new ListQueue at 7", "empty at 20", "main at 24"], state: [["queue.list", "[]"]], note: "Line 20 is the one place in the program that names a class: it makes a ListQueue. main holds it as a HelpQueue, so main can call only join and next." },
      { line: "25,10", stack: ["join at 10", "main at 25"], state: [["queue.list", "[ada]"]], note: "Ada joins at the back. Dynamic dispatch runs ListQueue's join, though main never wrote that name." },
      { line: "26,10", stack: ["join at 10", "main at 26"], state: [["queue.list", "[ada, bob]"]], note: "Bob joins behind her." },
      { line: "27,14", stack: ["next at 14", "main at 27"], out: ["ada"], note: "next hands out the front: ada. To switch every client to another class, edit line 20 alone. javac then checks that the new class is a HelpQueue." },
    ],
  },
  factory: {
    start: "QueueTest is lines 1 to 10, ArrayListTest 12 to 16, LinkedListTest 18 to 22, main 24 to 25.",
    steps: [
      { line: "24,12,1", stack: ["new QueueTest at 1", "new ArrayListTest at 12", "main at 24"], note: "Make the ArrayList test. QueueTest is abstract, so only a subclass can be made." },
      { line: "5,14", stack: ["emptyQueue at 14", "run at 5", "main at 24"], note: "run is QueueTest's, and it calls emptyQueue(). The object is an ArrayListTest, so dynamic dispatch runs ArrayListTest's: a new ArrayList." },
      { line: "6-7", stack: ["run at 7", "main at 24"], state: [["queue", "[ada, bob]"]], note: "The test uses only List's methods. It never names a class." },
      { line: "8", stack: ["run at 8", "main at 24"], out: ["ArrayList [ada, bob]"], note: "The test ran on an ArrayList." },
      { line: "25,18,1", stack: ["new QueueTest at 1", "new LinkedListTest at 18", "main at 25"], note: "Now the LinkedList test." },
      { line: "5,20", stack: ["emptyQueue at 20", "run at 5", "main at 25"], note: "The same line 5, and this time LinkedListTest's emptyQueue runs." },
      { line: "6-8", stack: ["run at 8", "main at 25"], out: ["LinkedList [ada, bob]"], note: "The same test, on a second class, with no line of run changed." },
    ],
  },
  singleton: {
    start: "OfficeQueue is lines 1 to 19, Door 21 to 27, Ta 29 to 36, main 38 to 42.",
    steps: [
      { line: "38,21-22,2,5,3", stack: ["new OfficeQueue at 3", "OfficeQueue static fields at 2", "new Door at 22", "main at 38"], note: "new Door() sets its field from OfficeQueue.theQueue(). It's the first use of OfficeQueue, so Java first sets its static field, line 2: the private constructor makes the one OfficeQueue." },
      { line: "9", stack: ["theQueue at 9", "new Door at 22", "main at 38"], state: [["door.queue.queue", "[]"]], note: "theQueue returns that one queue." },
      { line: "39,29-30,9", stack: ["theQueue at 9", "new Ta at 30", "main at 39"], state: [["ta.queue.queue", "[]"]], note: "The Ta asks too. Line 2 already ran, so no second queue is made: the Ta gets the same object." },
      { line: "40,25,13", stack: ["join at 13", "arrive at 25", "main at 40"], state: [["door.queue.queue", "[ada]"], ["ta.queue.queue", "[ada]"]], note: "Ada joins at the door, and the Ta's queue shows her too: one object, two names." },
      { line: "41,25,13", stack: ["join at 13", "arrive at 25", "main at 41"], state: [["ta.queue.queue", "[ada, bob]"]], note: "Bob joins behind her." },
      { line: "42,33,17,34", stack: ["help at 34", "main at 42"], out: ["helping ada"], note: "The Ta takes the front of the one queue. With two queues, this printed \"nobody to help\"." },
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
      { line: "47,16,22-23,27-28,32-33", stack: ["text at 33", "main at 47"], state: [["author", "\"bob\""], ["owner", "\"ada\""], ["text", "\"hi ada\""]], note: "A new Builder starts with every part null. Each setter sets its part and returns the builder itself, so the next call chains onto it." },
      { line: "37,40,6-9", stack: ["new Message at 9", "build at 40", "main at 47"], note: "Every part is set, so build() makes the Message. Its constructor is private, and only Message's own code, the nested Builder included, may call it. So every Message passed line 37's check." },
      { line: "13", stack: ["toString at 13", "main at 47"], out: ["bob signs ada's book: hi ada"], note: "Right." },
      { line: "48,16,22-23,27-28,32-33", stack: ["text at 33", "main at 48"], state: [["author", "\"ada\""], ["owner", "\"bob\""]], note: "The swap: author(owner), owner(asker). All Strings, so javac accepted it, as it accepts a swapped constructor call. What's new is that the call says author(owner), so a reader can see it." },
      { line: "37,40,6-9,13", stack: ["toString at 13", "main at 48"], out: ["ada signs bob's book: hi ada"], note: "The wrong book. The builder made the swap visible, not impossible." },
      { line: "50,16,22-23,32-33", stack: ["text at 33", "main at 50"], state: [["author", "\"bob\""], ["owner", "null"], ["text", "\"hi ada\""]], note: "No owner(…) call. This compiles too: a constructor call missing an argument wouldn't." },
      { line: "37-38", stack: ["build at 38", "main at 50"], threw: "IllegalStateException: a part is not set", note: "build() checks before making anything, and throws. Without lines 37 to 39 it would make a Message with a null owner, and the RI would be false." },
      { line: "51-52", stack: ["main at 52"], out: ["refused: a part is not set"], note: "Caught, but only at run time, and only because this run reached it." },
    ],
  },
  adapter: {
    start: "HelpQueue is lines 1 to 8, DequeQueue 10 to 27, main 29 to 36. Ada tries to join twice.",
    steps: [
      { line: "29,10-11", stack: ["new DequeQueue at 11", "main at 29"], state: [["queue.deque", "[]"]], note: "The adapter holds an ArrayDeque in its field. queue is declared a HelpQueue, which DequeQueue implements." },
      { line: "30,14,17", stack: ["join at 17", "main at 30"], state: [["queue.deque", "[ada]"]], note: "join is HelpQueue's name; addLast is ArrayDeque's. The adapter forwards one to the other." },
      { line: "32,14-15", stack: ["join at 15", "main at 32"], threw: "IllegalArgumentException: ada", note: "The second join. ArrayDeque's addLast would add ada again: it promises nothing about duplicates. HelpQueue's join promises to throw, so the adapter checks, before adding anything." },
      { line: "33-34", stack: ["main at 34"], out: ["refused: ada"], note: "The client's catch runs." },
      { line: "36,25", stack: ["waiting at 25", "main at 36"], out: ["[ada]"], note: "waiting copies the deque, front first, into a new list: ada once." },
    ],
  },
  decorator: {
    start: "HelpQueue and ListQueue are lines 1 to 17, LoggingQueue 19 to 36, main 38 to 41.",
    steps: [
      { line: "38,7-8,22-23", stack: ["new LoggingQueue at 23", "main at 38"], state: [["queue.inner.queue", "[]"]], note: "Two objects: a ListQueue, and a LoggingQueue that holds it in inner. main holds only the LoggingQueue, as a HelpQueue." },
      { line: "39,27", stack: ["join at 27", "main at 39"], note: "ada joins. LoggingQueue's join first passes the call on to inner, and waits on line 27." },
      { line: "11", stack: ["join at 11", "join at 27", "main at 39"], note: "The ListQueue adds ada. Nothing has been printed yet." },
      { line: "28", stack: ["join at 28", "main at 39"], state: [["queue.inner.queue", "[ada]"]], out: ["log: join ada"], note: "The forward returned normally, so the join happened, and only now does LoggingQueue print. Had inner's join thrown, line 28 would never run: the log never shows a join that didn't happen." },
      { line: "40,27,11,28", stack: ["join at 28", "main at 40"], state: [["queue.inner.queue", "[ada, bob]"]], out: ["log: join bob"], note: "bob the same way: forward, then log." },
      { line: "41,32", stack: ["next at 32", "main at 41"], note: "next forwards first too, and waits on line 32 for the ListQueue's answer." },
      { line: "15", stack: ["next at 15", "next at 32", "main at 41"], note: "The ListQueue removes and returns its front: ada." },
      { line: "33-34", stack: ["next at 34", "main at 41"], out: ["log: next ada", "helping ada"], note: "LoggingQueue logs, then returns exactly what inner returned, and main prints it." },
    ],
  },
  subclass: {
    start: "ListQueue is lines 1 to 13, LoggingListQueue 15 to 29, main 31.",
    steps: [
      { line: "31,15,1-2", stack: ["new ListQueue at 2", "new LoggingListQueue at 15", "main at 31"], note: "A LoggingListQueue: its fields are ListQueue's." },
      { line: "24,9-10", stack: ["joinAll at 10", "joinAll at 24", "main at 31"], note: "The subclass's joinAll calls super.joinAll, ListQueue's, which loops and calls join(netid) for ada." },
      { line: "18,5", stack: ["join at 5", "join at 18", "joinAll at 10", "joinAll at 24", "main at 31"], note: "That call is inside ListQueue, but the object is a LoggingListQueue, so dynamic dispatch runs the subclass's join, which calls super.join." },
      { line: "19", stack: ["join at 19", "joinAll at 10", "joinAll at 24", "main at 31"], out: ["log: join ada"], note: "The subclass's join logs ada." },
      { line: "10,18,5,19", stack: ["join at 19", "joinAll at 10", "joinAll at 24", "main at 31"], out: ["log: join bob"], note: "The same for bob." },
      { line: "25-26", stack: ["joinAll at 26", "main at 31"], out: ["log: join ada"], note: "Back in the subclass's joinAll, which logs every student itself." },
      { line: "26", stack: ["joinAll at 26", "main at 31"], out: ["log: join bob"], note: "Each student logged twice. The log depends on how ListQueue's joinAll is written, which nothing in a specification promises." },
    ],
  },
  proxy: {
    start: "Photo and LoadedPhoto are lines 1 to 16, LazyPhoto 18 to 36, main 38 to 42.",
    steps: [
      { line: "38,22,20,23", stack: ["new LazyPhoto at 23", "main at 38"], note: "cat's LazyPhoto keeps only the file's name. real starts null: nothing is loaded." },
      { line: "39,22,20,23", stack: ["new LazyPhoto at 23", "main at 39"], state: [["dog.real", "null"]], note: "dog's too. Neither real holds a photo yet." },
      { line: "40", stack: ["main at 40"], out: ["album ready"], note: "The album is ready, and no photo has been loaded." },
      { line: "41,34,27-28", stack: ["real at 28", "show at 34", "main at 41"], note: "The first show(). LazyPhoto's show passes the call on through real(), and real is still null, so real() makes the LoadedPhoto now." },
      { line: "8-10", stack: ["new LoadedPhoto at 10", "real at 28", "show at 34", "main at 41"], out: ["loading cat.jpg"], note: "The slow load happens here, at the first use." },
      { line: "30,14", stack: ["show at 14", "show at 34", "main at 41"], state: [["cat.real.file", "\"cat.jpg\""]], out: ["picture of cat.jpg"], note: "real now holds the LoadedPhoto, and real() returns it. LazyPhoto passes its answer on: to main, cat is just a Photo." },
      { line: "42,34,27,30,14", stack: ["show at 14", "show at 34", "main at 42"], out: ["picture of cat.jpg"], note: "The second show(): real isn't null, so real() skips the load and returns the same LoadedPhoto. dog's photo is never loaded at all." },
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

/* ------------------------------------------------------------ Section 7: the bug hunt */
export type NetRow = { method: string; path: string; payload: string; status: number; response: string };
/** A stage: the app with its first `fixes` bugs fixed; acts are what you do ("load", "add 7"); net, console and message are
    what the last act shows. look and fix are HTML. */
export type HuntStage = { id: string; label: string; fixes: number; acts: string[]; click: string; net: NetRow | null; console: string[]; message: string; look: string; fix: string };
const HUNT: HuntStage[] = [
  { id: "path", label: "1. Add 7", fixes: 0, acts: ["load", "add 7"], click: "type 7, click Add.",
    net: { method: "POST", path: "/api/addNumber", payload: "num=7", status: 404, response: "Not Found" },
    console: ["Failed to load resource: the server responded with a status of 404 (Not Found)"],
    message: "Could not reach server: SyntaxError: Unexpected token 'N', \"Not Found\" is not valid JSON",
    look: "A row, so the click reached the server. 404: the server has nothing at <code>/api/addNumber</code>. Its manual lists <code>/api/add</code>.",
    fix: "<code>index.js</code> line 40: <code>fetch('/api/add', …)</code>." },
  { id: "field", label: "2. Add 7 again", fixes: 1, acts: ["load", "add 7"], click: "type 7, click Add.",
    net: { method: "POST", path: "/api/add", payload: "num=7", status: 400, response: "{\"status\":\"ERROR\",\"message\":\"number is required.\"}" },
    console: ["Failed to load resource: the server responded with a status of 400 (Bad Request)"],
    message: "number is required.",
    look: "The path is right now. 400, and the response says why: the server wants a field named <code>number</code>, and the payload's field is <code>num</code>.",
    fix: "<code>index.js</code> lines 32, 33, 42 and 55: name the variable <code>number</code>, so <code>{number}</code> sends <code>number=7</code>." },
  { id: "remove", label: "3. Remove 7", fixes: 2, acts: ["load", "add 7", "remove 7"], click: "add 7, then type 7 and click Remove.",
    net: { method: "POST", path: "/api/remove", payload: "number=7", status: 200, response: "{\"status\":\"SUCCESS\",\"set\":\"[7]\"}" },
    console: [], message: "Removed \"7\".",
    look: "200 and SUCCESS, and the page says it removed 7, yet 7 is still listed. The response's <code>set</code> still holds 7, and the page drew exactly what it was sent. So the page is fine: the server never removed.",
    fix: "<code>FavoriteNumbersApp.java</code>, <code>handleRemove</code>: call <code>myFavoriteNumbers.remove(num)</code>, and answer 400, \"Number not in the set!\", when it returns false." },
  { id: "listener", label: "4. Contains 7", fixes: 3, acts: ["load", "add 7", "contains 7"], click: "add 7, then type 7 and click Contains.",
    net: null, console: [], message: "Added \"7\".",
    look: "No row and no error: the click ran nothing. At the bottom of <code>index.js</code>, Add and Remove get listeners; Contains doesn't. The message is still Add's, from before.",
    fix: "<code>index.js</code>, at the end: <code>containsBtn.addEventListener('click', doContains);</code>." },
  { id: "id", label: "5. Load the page", fixes: 4, acts: ["load"], click: "reload the page.",
    net: null, console: ["Uncaught TypeError: Cannot read properties of null (reading 'addEventListener')"], message: "",
    look: "The new line fails as the page loads: <code>containsBtn</code> is <code>null</code>. Line 5 asks for <code>contain-btn</code>; the HTML's button is <code>contains-btn</code>.",
    fix: "<code>index.js</code> line 5: <code>getElementById('contains-btn')</code>." },
  { id: "get", label: "6. Contains 7 again", fixes: 5, acts: ["load", "add 7", "contains 7"], click: "add 7, then type 7 and click Contains.",
    net: null, console: [], message: "Could not reach server: TypeError: Failed to execute 'fetch' on 'Window': Request with GET/HEAD method cannot have body.",
    look: "Still no row, but the page's message has the reason: the browser's <code>fetch</code> refused to send a GET with a body. The manual says <code>POST /api/contains</code>.",
    fix: "<code>index.js</code> line 99: <code>method: 'POST'</code>." },
  { id: "done", label: "All fixed: Contains 7", fixes: 6, acts: ["load", "add 7", "contains 7"], click: "add 7, then type 7 and click Contains.",
    net: { method: "POST", path: "/api/contains", payload: "number=7", status: 200, response: "{\"status\":\"SUCCESS\",\"contained\":\"Contained!\"}" },
    console: [], message: "Contained!",
    look: "A row, 200, and the answer in the response.",
    fix: "Nothing left. These six fixes are exactly the course's solution." },
];

export const W8Sim = { PROGRAMS, lineList, EXCHANGES, HUNT };
type W8SimApi = typeof W8Sim;
declare global { var W8Sim: W8SimApi }
globalThis.W8Sim = W8Sim;
