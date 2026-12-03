/* CSE 331 week 9: the runs the pages step through, for week.ts (window.W9Sim) and for checks/cse331/w09/verify.ts
   (an import).
     PROGRAMS   a page's program stepped through: the pre[data-run] of that name with the pre[data-java] its data-with
                names, numbered by week.ts (each class, a blank row, then main's body). A step lists the rows it runs and
                what holds after it: stack (top first, "show at 21"), state [[name, value]], out (lines printed), threw (an
                exception on its way to a catch). javac true: the steps read the rows javac reads, up to the one it
                refuses, whose step has err. javac "each": the first step reads the declarations, and every later step's
                rows are compiled on their own after them; a step has err exactly when javac refuses its rows. verify.ts traces
                each Java run under the debugger (checks/cse331/w07/java/Tracer.java); --dump <name> prints the trace.
     EXCHANGES  Lecture 22's guestbook answering requests, as the lecture ran them (the week overview's). */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
export type ProgramStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; err?: string[]; threw?: string; note: string };
export type ProgramTrace = { run?: number; javac?: true | "each"; cmd?: string; values?: string; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const CAP = "CAP#1 is the one type the wildcard stands for, which javac doesn't know.";
const PROGRAMS: Record<string, ProgramTrace> = {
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
  expand: {
    start: "The finished program now runs where new/ ran, beside v1's book.txt. Press Start.",
    steps: [
      { server: "the finished program", method: "GET", path: "/api/messages", status: "200 OK", reply: "[\"ada: hello\", \"bob: hi ada\"]", note: "v1's request, with no login, on purpose. The finished program answers it as v1 did, from book.txt, before its login check." },
      { server: "the finished program", login: ADA, method: "POST", path: "/api/messages", body: "name=ada&message=still here?", status: "200 OK", reply: "[\"ada: hello\", \"bob: hi ada\", \"ada: still here?\"]", note: "The old page's post, which new/ refused. Now it's saved to book.txt, and the old page shows the list." },
      { server: "the finished program", login: ADA, method: "GET", path: `/api/v2/books/${ADA}/messages`, status: "200 OK", reply: "[\"ada@example.com: hello\"]", note: "The finished program's own page asks for ada's book. Its paths begin /api/v2/: a version on every request. Her hello, posted under new/, is still there." },
    ],
  },
};

export const W9Sim = { PROGRAMS, lineList, EXCHANGES };
type W9SimApi = typeof W9Sim;
declare global { var W9Sim: W9SimApi }
globalThis.W9Sim = W9Sim;
