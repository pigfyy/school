/* CSE 331 week 9: the runs the pages step through, for week.ts (window.W9Sim) and for checks/cse331/w09/verify.ts
   (an import).
     PROGRAMS   a page's program stepped through: the pre[data-run] of that name with the pre[data-java] its data-with
                names, numbered by week.ts (each class, a blank row, then main's body). A step lists the rows it runs and
                what holds after it: stack (top first, "show at 21"), state [[name, value]], out (lines printed), threw (an
                exception on its way to a catch). javac true: the steps read the rows javac reads, up to the one it
                refuses, whose step has err. javac "each": the first step reads the declarations, and every later step's
                rows are compiled on their own after them; a step has err exactly when javac refuses its rows. verify.ts traces
                each Java run under the debugger (checks/cse331/w07/java/Tracer.java); --dump <name> prints the trace.
     EXCHANGES  Lecture 22's guestbook versions answering requests, in the order the lecture ran them: its own runs. */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
export type ProgramStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; err?: string[]; threw?: string; note: string };
export type ProgramTrace = { run?: number; javac?: true | "each"; cmd?: string; values?: string; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const CAP = "CAP#1 is the one type the wildcard stands for, which javac doesn't know.";
const PROGRAMS: Record<string, ProgramTrace> = {
  /* ---------------------------------------------------------- Lecture 22 */
  order: {
    start: "V1 is lines 1 to 6, V2 8 to 13, OldPage 15 to 21, main 23 to 26.",
    steps: [
      { line: "23", stack: ["main at 23"], out: ["version 1:"], note: "Before the upgrade, the page shows version 1's answer." },
      { line: "24", stack: ["main at 24"], note: "Line 24 first calls V1.messages(), what version 1 answers. Next we go inside it." },
      { line: "4", stack: ["messages at 4", "main at 24"], note: "Inside V1's messages: the posted messages, oldest first. That meets its comment, \"the messages posted so far\"." },
      { line: "24", stack: ["main at 24"], note: "Back in main, line 24 passes that list to OldPage.show." },
      { line: "17-18", stack: ["show at 18", "main at 24"], out: ["  ada: hello"], note: "Inside show: it prints the messages in the order they arrive. ada's hello comes first." },
      { line: "18", stack: ["show at 18", "main at 24"], out: ["  bob: hi ada"], note: "Inside show: then bob's reply, under the message it answers." },
      { line: "25", stack: ["main at 25"], out: ["version 2:"], note: "Back in main, after the upgrade: the same page, unchanged, now gets version 2's answer." },
      { line: "26", stack: ["main at 26"], note: "Line 26 calls V2.messages()." },
      { line: "11", stack: ["messages at 11", "main at 26"], note: "Inside V2's messages: the same messages, newest first. That meets \"the messages posted so far\" exactly as well: version 2 keeps every promise of the manual." },
      { line: "26", stack: ["main at 26"], note: "Back in main, line 26 passes that list to the same OldPage.show." },
      { line: "17-18", stack: ["show at 18", "main at 26"], out: ["  bob: hi ada"], note: "Inside show: bob's reply now prints first, above the message it answers." },
      { line: "18", stack: ["show at 18", "main at 26"], out: ["  ada: hello"], note: "Inside show: the list reads from the bottom up. The page relied on the order, and no line of the manual promised it." },
    ],
  },
  migrate: {
    start: "V1 is lines 1 to 7, Migration 9 to 16, main 18 to 24. bookTxt stands for v1's book.txt, v2File for v2's file.",
    steps: [
      { line: "18-19", stack: ["main at 19"], state: [["bookTxt", "[]"], ["v2File", "[]"]], note: "v1's file and v2's both start empty." },
      { line: "20", stack: ["main at 20"], note: "Ada posts while v1 serves: line 20 calls V1.post. Next we go inside it." },
      { line: "4-5", stack: ["post at 5", "main at 20"], state: [["bookTxt", "[ada: hello]"]], note: "Inside post: v1 saves ada's message in its file, then answers 200 OK." },
      { line: "20", stack: ["main at 20"], out: ["ada gets 200 OK"], note: "Back in main, line 20 prints the answer ada got." },
      { line: "21", stack: ["main at 21"], note: "v1 is still serving. Line 21 runs the migration. Next we go inside it." },
      { line: "12-13", stack: ["run at 13", "main at 21"], state: [["v2File", "[ada: hello]"]], note: "Inside run: it copies what v1's file holds right now, only ada's message, into v2's file." },
      { line: "22", stack: ["main at 22"], note: "Back in main, cy posts, and v1 is still the server that answers: line 22 calls V1.post." },
      { line: "4-5", stack: ["post at 5", "main at 22"], state: [["bookTxt", "[ada: hello, cy: hi]"]], note: "Inside post: v1 saves cy's message in its file and answers 200 OK. That answer promises her message is kept forever." },
      { line: "22", stack: ["main at 22"], out: ["cy gets 200 OK"], note: "Back in main, line 22 prints the answer cy got." },
      { line: "23", stack: ["main at 23"], out: ["book.txt: [ada: hello, cy: hi]"], note: "v1's file has cy's message." },
      { line: "24", stack: ["main at 24"], out: ["v2 reads: [ada: hello]"], note: "v2 reads only its own file, which doesn't. Cy's answered post is lost, and the promise breaks. Nothing may write v1's file after the migration reads it." },
    ],
  },
  fileversion: {
    start: "ReaderV1 is lines 1 to 5, Checked 7 to 14, main 16 to 22.",
    steps: [
      { line: "16", stack: ["main at 16"], state: [["file", "[version 2, ada@example.com: hello]"]], note: "A file a later version wrote, with its version on the first line." },
      { line: "17", stack: ["main at 17"], note: "Line 17 hands the file to v1's reader, ReaderV1.read. Next we go inside it." },
      { line: "3", stack: ["read at 3", "main at 17"], note: "Inside ReaderV1's read: it returns every line as a message. It has no way to notice the file isn't its own." },
      { line: "17", stack: ["main at 17"], out: ["[version 2, ada@example.com: hello]"], note: "Back in main, line 17 prints what v1's reader returned: \"version 2\" shows up as a message." },
      { line: "19", stack: ["main at 19"], note: "Line 19, inside a try, hands the same file to Checked.read." },
      { line: "9-10", stack: ["read at 10", "main at 19"], threw: "IllegalStateException: unknown file version", note: "Inside Checked's read: the first line isn't \"version 1\", so it throws, refusing a file it doesn't know instead of showing it wrong." },
      { line: "20-21", stack: ["main at 21"], out: ["refused: unknown file version"], note: "Back in main, the catch on line 20 takes the exception, and line 21 prints why. The check had to be in the reader from its first release: no later version can add it to the old one." },
    ],
  },

  /* ---------------------------------------------------------- Section 8 */
  games: {
    javac: "each",
    start: "Step through the declarations, then each of the eleven lines, compiled on its own after them.",
    steps: [
      { line: "1-4,6-14", state: [["cardGames", "a list of some one subtype of CardGame"], ["goFishGames", "a list of GoFish or some one supertype of it"], ["videoGames", "exactly a list of VideoGame"]], note: "javac knows only the declared types. cardGames might really be a List<CardGame> or a List<GoFish>; goFishGames a List<GoFish>, List<CardGame>, List<Game> or List<Object>." },
      { line: "16", state: [["the argument", "an Object"]], err: ["error at: cardGames.add(obj);", "incompatible types: Object cannot be converted to CAP#1"], note: `Illegal. ${CAP} An Object isn't even a CardGame.` },
      { line: "17", state: [["the argument", "an Object"]], err: ["error at: videoGames.add(obj);", "incompatible types: Object cannot be converted to VideoGame"], note: "Illegal. videoGames holds exactly VideoGames, and an Object isn't one." },
      { line: "18", state: [["the argument", "an Object"]], err: ["error at: goFishGames.add(obj);", "incompatible types: Object cannot be converted to CAP#1"], note: "Illegal. goFishGames might be a List<GoFish>, and an Object isn't a GoFish." },
      { line: "19", state: [["the argument", "a GoFish"]], note: "Legal. Whatever goFishGames really is, GoFish or above it, a GoFish fits." },
      { line: "20", state: [["the argument", "a CardGame"]], err: ["error at: cardGames.add(cardGame);", "incompatible types: CardGame cannot be converted to CAP#1"], note: "Illegal. cardGames might be a List<GoFish>, and a CardGame isn't a GoFish. A ? extends list takes nothing but null." },
      { line: "21", state: [["the argument", "null"]], note: "Legal. null fits in a list of any type." },
      { line: "22", state: [["cardGames.get(0)", "some subtype of CardGame"]], note: "Legal. Whatever comes out is at least a CardGame." },
      { line: "23", state: [["videoGames.get(0)", "a VideoGame"]], note: "Legal." },
      { line: "24", state: [["goFishGames.get(0)", "GoFish or some supertype"]], err: ["error at: goFish = goFishGames.get(0);", "incompatible types: CAP#1 cannot be converted to GoFish"], note: "Illegal. The list might be a List<Game>, whose elements needn't be GoFish." },
      { line: "25", state: [["goFishGames.get(0)", "GoFish or some supertype"]], note: "Legal. Whatever it is, it's an Object." },
      { line: "26", state: [["cardGames.get(0)", "some subtype of CardGame"]], err: ["error at: goFish = cardGames.get(0);", "incompatible types: CAP#1 cannot be converted to GoFish"], note: "Illegal. It's at least a CardGame, but maybe not a GoFish." },
    ],
  },
  capture: {
    javac: true,
    start: "Step through what javac reads. It stops at the line it refuses, and the program never runs.",
    steps: [
      { line: "1", state: [["c", "a collection of some type that is Comparable to some other type"]], note: "Each ? is its own unknown. The elements are Comparable to something, and javac doesn't know what." },
      { line: "2-3", state: [["x", "Comparable<CAP#1>"], ["y", "Comparable<CAP#2>"]], note: "x compares only with a CAP#1, the type its ? stood for. y is some other unknown." },
      { line: "4", state: [["x.compareTo takes", "a CAP#1, which nobody can name"]], err: ["error at: System.out.println(x.compareTo(y));", "incompatible types: Comparable<CAP#1> cannot be converted to CAP#2"], note: "So no element can be compared with another: compareTo accepts only a type javac can't name, and only null fits. The type is legal, and you can't do what it suggests." },
    ],
  },
  maxset: {
    start: "ListSet is lines 1 to 21, main 23 to 27.",
    steps: [
      { line: "23", stack: ["main at 23"], note: "main's first line makes a ListSet<String>. javac accepts it: String is Comparable<String>, so it meets the bound. Making it runs ListSet's constructor." },
      { line: "1-2", stack: ["new ListSet at 2", "main at 23"], state: [["words.elems", "[]"]], note: "Inside the constructor: elems starts as an empty list." },
      { line: "24", stack: ["main at 24"], note: "Back in main, line 24 calls words.add(\"pear\")." },
      { line: "5-6", stack: ["add at 6", "main at 24"], state: [["words.elems", "[pear]"]], note: "Inside add, with T as String: elems doesn't contain \"pear\", so it's added." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25 calls words.add(\"apple\")." },
      { line: "5-6", stack: ["add at 6", "main at 25"], state: [["words.elems", "[pear, apple]"]], note: "Inside add: apple isn't there yet, so it's added." },
      { line: "26", stack: ["main at 26"], note: "Back in main, line 26 adds \"pear\" a second time." },
      { line: "5", stack: ["add at 5", "main at 26"], state: [["words.elems", "[pear, apple]"]], note: "Inside add: pear is there already (List's contains compares with equals), so the set stays as it was." },
      { line: "27", stack: ["main at 27"], note: "Back in main, line 27 calls words.max(), to print what it returns." },
      { line: "13-14", stack: ["max at 14", "main at 27"], state: [["best", "\"pear\""], ["x", "\"pear\""]], note: "Inside max: it starts from the first element. That's why it requires a set that isn't empty: get(0) on an empty list would throw." },
      { line: "15", stack: ["max at 15", "main at 27"], state: [["x", "\"apple\""]], note: "First x is pear: \"pear\".compareTo(\"pear\") is 0, not > 0, so best stays. This line compiles only because the bound promises every T has compareTo. Next x is apple." },
      { line: "15,19", stack: ["max at 19", "main at 27"], note: "\"apple\".compareTo(\"pear\") is negative: apple comes first alphabetically, so best stays pear, and max returns it." },
      { line: "27", stack: ["main at 27"], out: ["pear"], note: "Back in main, line 27 prints what max returned: pear, the largest by compareTo." },
    ],
  },
};

/* ------------------------------------------------------------ Lecture 22: requests to each version */
export type Exchange = { server?: string; login?: string; method: string; path: string; body?: string; status: string; reply: string; note: string };
export type ExchangeSession = { start: string; steps: Exchange[] };
const ADA = "ada@example.com";
const EXCHANGES: Record<string, ExchangeSession> = {
  upgrade: {
    start: "v1 is running: one book for every visitor, in book.txt. Press Start.",
    steps: [
      { server: "v1", method: "POST", path: "/api/messages", body: "name=ada&message=hello", status: "200 OK", reply: "[\"ada: hello\"]", note: "v1's page posts. v1 asks for no login, and signs with the name typed in." },
      { server: "v1", method: "POST", path: "/api/messages", body: "name=bob&message=hi ada", status: "200 OK", reply: "[\"ada: hello\", \"bob: hi ada\"]", note: "Bob posts too. book.txt now holds both lines." },
      { server: "new/", login: ADA, method: "GET", path: `/api/books/${ADA}/messages`, status: "200 OK", reply: "[]", note: "The upgrade: Ctrl+C, then new/ starts in the same directory. Ada opens a second tab, which loads new/'s page and asks for her book: empty. book.txt is still on the disk, and new/ never reads it." },
      { server: "new/", login: ADA, method: "POST", path: "/api/messages", body: "name=ada&message=still here?", status: "404 Not Found", reply: "not found", note: "In her first tab, still running v1's page, ada posts \"still here?\". new/'s manual has no /api/messages, so it answers 404. The old page calls response.json() on \"not found\", which throws, and nothing on the page says so." },
      { server: "new/", login: ADA, method: "POST", path: `/api/books/${ADA}/messages`, body: "message=hello", status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "From her second tab, new/'s page, the post works." },
    ],
  },
  expand: {
    start: "The finished program now runs where new/ ran, beside v1's book.txt. Press Start.",
    steps: [
      { server: "the finished program", method: "GET", path: "/api/messages", status: "200 OK", reply: "[\"ada: hello\", \"bob: hi ada\"]", note: "v1's request, with no login, on purpose. The finished program answers it as v1 did, from book.txt, before its login check." },
      { server: "the finished program", login: ADA, method: "POST", path: "/api/messages", body: "name=ada&message=still here?", status: "200 OK", reply: "[\"ada: hello\", \"bob: hi ada\", \"ada: still here?\"]", note: "The old page's post, which new/ refused. Now it's saved to book.txt, and the old page shows the list." },
      { server: "the finished program", login: ADA, method: "GET", path: `/api/v2/books/${ADA}/messages`, status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "The finished program's own page asks for ada's book. Its paths begin /api/v2/: a version on every request. Her hello, posted under new/, is still there." },
    ],
  },
  contract: {
    start: "contract/ runs in the same directory: the finished program without v1's requests. Press Start.",
    steps: [
      { server: "contract/", login: ADA, method: "POST", path: "/api/messages", body: "name=ada&message=still here?", status: "410 Gone", reply: "this page is out of date; reload it", note: "The old page's post. A path under /api/ with no v2 comes from a page loaded from an older version, so contract/ answers 410, Gone, with words that say what to do." },
      { server: "contract/", login: ADA, method: "GET", path: `/api/books/${ADA}/messages`, status: "410 Gone", reply: "this page is out of date; reload it", note: "A tab still open on new/'s page gets the same answer: new/'s paths had no version either." },
      { server: "contract/", login: ADA, method: "GET", path: `/api/v2/books/${ADA}/messages`, status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "The finished program's page, which contract/ still serves, is unaffected." },
    ],
  },
};

export const W9Sim = { PROGRAMS, lineList, EXCHANGES };
type W9SimApi = typeof W9Sim;
declare global { var W9Sim: W9SimApi }
globalThis.W9Sim = W9Sim;
