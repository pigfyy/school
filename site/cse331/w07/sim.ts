/* CSE 331 week 7: the runs the pages step through, for week.ts (window.W7Sim) and for checks/cse331/w07/verify.ts
   (an import).
     PROGRAMS  a page's program stepped through: the pre[data-run] of that name with the pre[data-java] its data-with
               names, numbered by week.ts (each class, a blank row, then main's body). run is which command of its
               terminal (pre.wp-term[data-out]) the steps follow, counting from 0; the commands before it ran first, in
               the same directory. A session's steps say their own command (cmd), so one step-through can follow
               several runs, with an ended step between them. files names the files shown beside the variables. A step lists the rows it runs and
               what holds after it: stack (top first, "save at 26"), state [[name, value]] (a variable, "book.messages",
               or a file's lines, "(empty)" or "(no file)"), out (a line printed). verify.ts traces that command under
               the debugger (checks/cse331/w07/java/Tracer.java), reading the files at every step, and matches each step.
     SAVES     the home page's two saves: the save method, and the terminal after cy's crash.
     HASHES    Section 6's five hashCodes for ColoredRectangle, with each of four rectangles' hash codes. */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. In a session (a
    trace whose steps follow more than one command), cmd is the command the step runs in, and a step with ended and no
    line is the moment that command's run ends: its variables read "(gone)", and its files are what the run left. */
export type ProgramStep = { line: string; cmd?: number; ended?: true; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; note: string };
export type ProgramTrace = { run?: number; files?: string[]; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const SAVE = ["save at 26", "add at 14"];
const PROGRAMS: Record<string, ProgramTrace> = {
  forget: {
    files: ["book.txt"], start: "",
    steps: [
      { line: "1-2,13", cmd: 0, state: [["book.messages", "[]"], ["book.txt", "(no file)"]], note: "java Main ada starts the program, and the operating system gives it new, empty memory. args holds the words after java Main: here, ada. new Book() makes an empty list." },
      { line: "5,14-15", cmd: 0, state: [["book.messages", "[ada]"]], note: "args has a word, so main adds it to the book." },
      { line: "9,17", cmd: 0, out: ["[ada]"], note: "main prints the book." },
      { line: "", cmd: 0, ended: true, state: [["book.messages", "(gone)"], ["book.txt", "(no file)"]], note: "The run ends. The operating system takes its memory back, and the book goes with it. Nothing was written to a file." },
      { line: "1-2,13", cmd: 1, state: [["book.messages", "[]"]], note: "java Main bob is a new run, with new, empty memory. new Book() makes a new, empty list. Ada isn't in it: she was only ever in the first run's memory." },
      { line: "5,14-15", cmd: 1, state: [["book.messages", "[bob]"]], note: "main adds bob." },
      { line: "9,17", cmd: 1, out: ["[bob]"], note: "It prints [bob]. Not a bug: variables and objects last only as long as the run. For the book to outlast it, the program has to write it to a file, which the disk keeps after the program ends. That's the next page." },
    ],
  },
  saved: {
    run: 1, files: ["book.txt"], start: "Step through the second run, java Main bob. The first run left ada in book.txt.",
    steps: [
      { line: "32,5,3,6", stack: ["new Book at 6", "main at 32"], state: [["book.txt", "ada"]], note: "new Book(Path.of(\"book.txt\")): messages starts empty, and the constructor remembers the file. book.txt holds ada, from the first run." },
      { line: "7-8", stack: ["new Book at 8", "main at 32"], state: [["book.messages", "[ada]"]], note: "book.txt exists, so readAllLines reads it, a line per message. Ada is back." },
      { line: "33-34,13", stack: ["add at 13", "main at 34"], state: [["book.messages", "[ada, bob]"]], note: "args holds bob, so main calls add, which puts bob in the list." },
      { line: "14,22-24", stack: ["save at 24", "add at 14", "main at 34"], state: [["text", "\"ada\\nbob\\n\""]], note: "add calls save. The loop builds the text of the whole book, each message followed by a line break." },
      { line: "26", stack: [...SAVE, "main at 34"], state: [["book.txt", "(empty)"]], note: "The open truncates book.txt: the file is empty. For now ada is only in the program's memory." },
      { line: "27", stack: ["save at 27", "add at 14", "main at 34"], state: [["book.txt", "ada\nbob"]], note: "out.write puts the whole book in the file, and the try closes it." },
      { line: "36,18", stack: ["messages at 18", "main at 36"], out: ["[ada, bob]"], note: "main prints the book, after the save. book.txt holds both for the next run." },
    ],
  },
  filetest: {
    files: ["book.txt"], start: "Step through the test. There is no book.txt before it runs.",
    steps: [
      { line: "32", stack: ["main at 32"], state: [["book.txt", "ada\nbob"]], note: "The test writes the input file itself: two messages, a line each." },
      { line: "33,5,3,6-8", stack: ["new Book at 8", "main at 33"], state: [["book.messages", "[ada, bob]"]], note: "The constructor reads book.txt." },
      { line: "34,18", stack: ["messages at 18", "main at 34"], out: ["[ada, bob]"], note: "Check one, loading: messages() returns both, oldest first." },
      { line: "35,13-14,22-24", stack: ["save at 24", "add at 14", "main at 35"], state: [["book.messages", "[ada, bob, cy]"]], note: "add(\"cy\") puts cy in the list and calls save, which builds the text of all three." },
      { line: "26", stack: [...SAVE, "main at 35"], state: [["book.txt", "(empty)"]], note: "The open truncates book.txt." },
      { line: "27", stack: ["save at 27", "add at 14", "main at 35"], state: [["book.txt", "ada\nbob\ncy"]], note: "The write puts all three in the file." },
      { line: "36", stack: ["main at 36"], out: ["ada", "bob", "cy"], note: "Check two, saving: read book.txt back, as the next run would. A test of a persistent program checks the file it leaves." },
    ],
  },
  inplace: {
    run: 2, files: ["book.txt"], start: "Step through the crashed run, CRASH=opened java Main cy. book.txt holds ada and bob.",
    steps: [
      { line: "41,5,3,6-8", stack: ["new Book at 8", "main at 41"], state: [["book.messages", "[ada, bob]"], ["book.txt", "ada\nbob"]], note: "The constructor reads book.txt: ada and bob, from the first two runs." },
      { line: "42-43,13-14,22-24", stack: ["save at 24", "add at 14", "main at 43"], state: [["book.messages", "[ada, bob, cy]"]], note: "add puts cy in the list and calls save, which builds the text of all three." },
      { line: "26", stack: [...SAVE, "main at 43"], state: [["book.txt", "(empty)"]], note: "The open truncates book.txt. Ada and bob are now only in the program's memory." },
      { line: "27,35", stack: ["Crash.at at 35", "save at 27", "add at 14", "main at 43"], note: "Crash.at(\"opened\"): CRASH is opened, so the test is true." },
      { line: "36", stack: ["Crash.at at 36", "save at 27", "add at 14", "main at 43"], state: [["book.txt", "(empty)"]], note: "halt stops the program at once. The write never runs and main never prints. The memory, ada and bob with it, goes back to the operating system; book.txt stays empty. The next run prints []." },
    ],
  },
  moved: {
    run: 1, files: ["book.txt", "book.txt.tmp"], start: "Step through the second run, java Main bob. book.txt holds ada, and there is no book.txt.tmp. At each step, ask what a crash there would leave.",
    steps: [
      { line: "45,5,3,6-8", stack: ["new Book at 8", "main at 45"], state: [["book.messages", "[ada]"], ["book.txt", "ada"], ["book.txt.tmp", "(no file)"]], note: "The constructor reads book.txt: ada. There is no book.txt.tmp." },
      { line: "46-47,13-14,22-24", stack: ["save at 24", "add at 14", "main at 47"], state: [["book.messages", "[ada, bob]"]], note: "add puts bob in the list and calls save, which builds the new book's text. A crash so far leaves book.txt holding the old book." },
      { line: "26-27", stack: ["save at 27", "add at 14", "main at 47"], state: [["book.txt.tmp", "(empty)"]], note: "temp is book.txt.tmp, and opening it creates it, empty. book.txt is untouched." },
      { line: "28,39", stack: ["Crash.at at 39", "save at 28", "add at 14", "main at 47"], note: "Crash.at(\"opened\"): no CRASH is set, so it returns. Had it halted here (the CRASH=opened test), book.txt would still hold ada." },
      { line: "29", stack: ["save at 29", "add at 14", "main at 47"], state: [["book.txt.tmp", "ada\nbob"]], note: "The new book goes into book.txt.tmp. book.txt still holds the old one." },
      { line: "30", stack: ["save at 30", "add at 14", "main at 47"], note: "sync waits until book.txt.tmp's bytes are on the disk, not just handed to the operating system. Why that matters is the next page." },
      { line: "32,39", stack: ["Crash.at at 39", "save at 32", "add at 14", "main at 47"], note: "Crash.at(\"written\") returns. A crash here (the CRASH=written test) leaves the old book in book.txt and the new one in book.txt.tmp." },
      { line: "33", stack: ["save at 33", "add at 14", "main at 47"], state: [["book.txt", "ada\nbob"], ["book.txt.tmp", "(no file)"]], note: "The move, in one step: book.txt.tmp takes the name book.txt. Before it, the old book; after it, the new one; never neither." },
      { line: "49,18", stack: ["messages at 18", "main at 49"], out: ["[ada, bob]"], note: "Only now does main answer, with the book saved." },
    ],
  },
  things: {
    start: "Step through the five calls. When Thing's equals runs, its line 9 lights up; when Object's runs, nothing inside Thing does.",
    steps: [
      { line: "13,4-5", stack: ["new Thing at 5", "main at 13"], state: [["t.contents", "17"]], note: "t is a Thing holding 17." },
      { line: "14", stack: ["main at 14"], note: "o is a second name for the same object, declared an Object." },
      { line: "15,4-5", stack: ["new Thing at 5", "main at 15"], state: [["u.contents", "17"]], note: "u is a second Thing, also holding 17." },
      { line: "17", stack: ["main at 17"], out: ["true"], note: "t.equals(o): o is declared an Object, and Thing's equals takes a Thing, so the compiler picks equals(Object). Thing doesn't override it, so Object's runs: are t and o one object? Yes. Nothing in Thing lights up." },
      { line: "18,9", stack: ["equals at 9", "main at 18"], out: ["true"], note: "t.equals(u): u is declared a Thing, so the compiler picks equals(Thing), and Thing's runs: 17 == 17." },
      { line: "19", stack: ["main at 19"], out: ["false"], note: "o.equals(u): o is declared an Object, and an Object has only equals(Object). Thing doesn't override it, so Object's runs: two objects, false." },
      { line: "20", stack: ["main at 20"], out: ["false"], note: "u.equals(o): the argument is declared an Object, so equals(Object) again, Object's: false." },
      { line: "21,9", stack: ["equals at 9", "main at 21"], out: ["true"], note: "u.equals((Thing) o): the cast makes the argument a Thing, so the compiler picks equals(Thing). Thing's runs: true." },
    ],
  },
  rects: {
    start: "Step through it. ColoredRectangle's lines are 1 to 25.",
    steps: [
      { line: "27,6-9", stack: ["new ColoredRectangle at 9", "main at 27"], state: [["red.color", "\"red\""]], note: "red is a 2 by 3 rectangle, colored red." },
      { line: "28,6-9", stack: ["new ColoredRectangle at 9", "main at 28"], state: [["blue.color", "\"blue\""]], note: "blue is also 2 by 3, colored blue." },
      { line: "29,14,17-18", stack: ["equals at 18", "main at 29"], out: ["true"], note: "red.equals(blue): blue is a ColoredRectangle with the same width and height. Color doesn't count: true." },
      { line: "30,23", stack: ["hashCode at 23", "main at 30"], note: "red.hashCode() returns \"red\".hashCode()." },
      { line: "23", stack: ["hashCode at 23", "main at 30"], out: ["false"], note: "blue.hashCode() returns \"blue\".hashCode(), a different number. Two equal rectangles, two codes: the contract is broken." },
      { line: "32-33,23", stack: ["hashCode at 23", "main at 33"], note: "set.add(red) asks red for its hash code and puts red in that code's bucket." },
      { line: "34,23", stack: ["hashCode at 23", "main at 34"], out: ["false"], note: "set.contains(blue) asks blue for its hash code and looks in that bucket. red isn't there, so the set never even calls equals: false." },
    ],
  },
};

/* ------------------------------------------------------------ the home page: two ways to save */
export type Save = { id: string; label: string; save: string[]; term: string[]; say: string };
const RUNS = (last: string) => ["$ java Main ada", "[ada]", "$ java Main bob", "[ada, bob]", "$ CRASH=opened java Main cy", "$ java Main", last];
const SAVES: Save[] = [
  { id: "inplace", label: "Write book.txt over", term: RUNS("[]"),
    save: ["private void save() throws IOException {", "    String text = \"\";", "    for (String m : messages) {", "        text += m + \"\\n\";", "    }", "    try (FileOutputStream out = new FileOutputStream(file.toFile())) {", "        Crash.at(\"opened\");", "        out.write(text.getBytes());", "    }", "}"],
    say: "Opening book.txt cut it to nothing, and the crash came before the write. Ada and bob are gone, though both were answered." },
  { id: "moved", label: "Write book.txt.tmp, then move it", term: RUNS("[ada, bob]"),
    save: ["private void save() throws IOException {", "    String text = \"\";", "    for (String m : messages) {", "        text += m + \"\\n\";", "    }", "    Path temp = Path.of(file + \".tmp\");", "    try (FileOutputStream out = new FileOutputStream(temp.toFile())) {", "        Crash.at(\"opened\");", "        out.write(text.getBytes());", "        out.getFD().sync();", "    }", "    Crash.at(\"written\");", "    Files.move(temp, file, StandardCopyOption.ATOMIC_MOVE);", "}"],
    say: "The crash hit book.txt.tmp. book.txt was never opened for writing, so it still holds the old book, whole." },
];

/* ------------------------------------------------------------ Section 6: five hash codes */
export type Rect = { w: number; h: number; color: string };
export type HashChoice = { id: string; code: string; codes: number[]; keeps: boolean; say: string };
const RECTS: Rect[] = [{ w: 2, h: 3, color: "red" }, { w: 2, h: 3, color: "blue" }, { w: 3, h: 2, color: "red" }, { w: 2, h: 5, color: "red" }];
const HASHES: HashChoice[] = [
  { id: "width", code: "return width;", codes: [2, 2, 3, 2], keeps: true, say: "Keeps it: equal rectangles have the same width. Collisions: any two with the same width, like the 2 by 3 and the 2 by 5." },
  { id: "color", code: "return color.hashCode();", codes: [112785, 3027034, 112785, 112785], keeps: false, say: "Breaks it: the first two are equal, but red and blue give different codes. equals ignores color, so the hash code must too." },
  { id: "42", code: "return 42;", codes: [42, 42, 42, 42], keeps: true, say: "Keeps it: every rectangle gets 42, equal ones included. Every unequal pair collides, so a hash set puts them all in one bucket and searches it one by one." },
  { id: "xor3", code: "return width ^ height ^ color.hashCode();", codes: [112784, 3027035, 112784, 112790], keeps: false, say: "Breaks it: the color is mixed in, so the two equal rectangles get different codes." },
  { id: "xor", code: "return width ^ height;", codes: [1, 1, 1, 7], keeps: true, say: "Keeps it. Collisions: swapped sides, since 2 ^ 3 and 3 ^ 2 are both 1. (^ is bitwise exclusive or.)" },
];

export const W7Sim = { PROGRAMS, lineList, SAVES, RECTS, HASHES };
type W7SimApi = typeof W7Sim;
declare global { var W7Sim: W7SimApi }
globalThis.W7Sim = W7Sim;
