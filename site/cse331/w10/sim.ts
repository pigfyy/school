/* CSE 331 week 10: the runs the pages step through, for week.ts (window.W10Sim) and for checks/cse331/w10/verify.ts
   (an import).
     PROGRAMS   a page's program stepped through: the pre[data-run] of that name with the pre[data-java] its data-with
                names, numbered by week.ts (each class, a blank row, then main's body). run is which command of its
                terminal (pre.wp-term[data-out]) the steps follow, counting from 0; a command may set environment
                variables (PORT=9332 java Main). A step lists the rows it runs and what holds after it: stack (top first,
                "pick at 13"), state [[name, value]], out (lines printed), threw. verify.ts traces that command under the
                debugger (checks/cse331/w07/java/Tracer.java) and matches each step; --dump <name> prints the trace.
     STACK      where an app runs: for each event below the app, who acts (we, or the provider), on our own machine, a
                rented VM, or serverless. verify.ts checks it against the lecture's table. */

/** One step: the rows it runs, the call stack and values after it, the lines it prints, and a note. */
export type ProgramStep = { line: string; stack?: string[]; state?: [name: string, value: string][]; out?: string[]; err?: string[]; threw?: string; note: string };
export type ProgramTrace = { run?: number; javac?: true; values?: string; start: string; steps: ProgramStep[] };

const lineList = (s: string | number) => String(s).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, i) => a + i); });

const SERVERS = "Disk is lines 1 to 4, Server 6 to 22, main from 24.";
const PROGRAMS: Record<string, ProgramTrace> = {
  config: {
    run: 1, start: "Step through the second command, PORT=9332 BOOKS=books-a java Main. The first, with neither set, printed the defaults.",
    steps: [
      { line: "1", state: [["port", "9332"]], note: "PORT is set for this command, so getOrDefault returns \"9332\", not the default." },
      { line: "2", state: [["dir", "\"books-a\""]], note: "BOOKS too. The code is the same as the first run's; only the environment differs." },
      { line: "3", out: ["Serving at http://localhost:9332/, with the books in books-a"], note: "A second copy of the same build, on its own port with its own books, beside the first." },
    ],
  },
  roundrobin: {
    start: "Proxy is lines 1 to 20, main 22 to 26. Four requests arrive.",
    steps: [
      { line: "22", stack: ["main at 22"], note: "Line 22 makes a proxy with two backends, 9332 and 9333. That runs Proxy's constructor." },
      { line: "5,3,6", stack: ["new Proxy at 6", "main at 22"], state: [["proxy.arrived", "0"]], note: "Inside Proxy's constructor: it keeps the list. No request has arrived yet." },
      { line: "23", stack: ["main at 23"], note: "Back in main, line 23: the first request. It calls pick, with no backend stopped." },
      { line: "10-15", stack: ["pick at 15", "main at 23"], state: [["proxy.arrived", "1"]], note: "Inside pick: request 0 starts at backend (0 + 0) % 2 = 0, 9332. It runs, so pick returns it." },
      { line: "23", stack: ["main at 23"], out: ["9332"], note: "Back in main, line 23 prints 9332." },
      { line: "24", stack: ["main at 24"], note: "Line 24: the second request." },
      { line: "10-15", stack: ["pick at 15", "main at 24"], state: [["proxy.arrived", "2"]], note: "Inside pick: request 1 starts one further along, (1 + 0) % 2 = 1: 9333. Round robin." },
      { line: "24", stack: ["main at 24"], out: ["9333"], note: "Back in main, line 24 prints 9333." },
      { line: "25", stack: ["main at 25"], note: "Line 25: the third request, while 9332 is stopped, as during a deploy." },
      { line: "10-14", stack: ["pick at 14", "main at 25"], state: [["first", "2"]], note: "Inside pick: request 2 starts at (2 + 0) % 2 = 0, 9332, but 9332 is stopped." },
      { line: "12-15", stack: ["pick at 15", "main at 25"], note: "Inside pick: so it tries the next, (2 + 1) % 2 = 1: 9333 runs, and pick returns it." },
      { line: "25", stack: ["main at 25"], out: ["9333"], note: "Back in main, line 25 prints 9333. The visitor never sees the stopped backend." },
      { line: "26", stack: ["main at 26"], note: "Line 26: the fourth request, with both backends stopped." },
      { line: "10-14,18", stack: ["pick at 18", "main at 26"], note: "Inside pick: every backend is stopped, so the loop runs out, and pick returns \"no answer\"." },
      { line: "26", stack: ["main at 26"], out: ["no answer"], note: "Back in main, line 26 prints no answer. The proxy hides a stopped backend only while another one runs." },
    ],
  },
  latency: {
    start: "Latency is lines 1 to 6, main 8 to 16.",
    steps: [
      { line: "8-9", stack: ["main at 9"], state: [["total", "0"]], note: "Ten times, sorted: percentile requires that." },
      { line: "10-11", stack: ["main at 11"], state: [["total", "100"]], note: "Add them up: 8 × 1 + 2 + 90 = 100." },
      { line: "13", stack: ["main at 13"], out: ["mean 10.0ms"], note: "100 / 10 = 10.0ms: slower than nine of the requests and far faster than the tenth. It describes no request at all." },
      { line: "14", stack: ["main at 14"], note: "Line 14 calls percentile(times, 50), the median. Next we go inside percentile." },
      { line: "3", stack: ["percentile at 3", "main at 14"], state: [["rank", "5"]], note: "Inside percentile, p = 50: rank ⌈50/100 × 10⌉ = 5." },
      { line: "4", stack: ["percentile at 4", "main at 14"], note: "Inside percentile: the 5th time, sorted.get(4), is 1ms, and percentile returns it." },
      { line: "14", stack: ["main at 14"], out: ["median 1ms"], note: "Back in main, line 14 prints it. Half the requests took no longer: the typical request was fast." },
      { line: "15", stack: ["main at 15"], note: "Line 15 calls percentile(times, 90)." },
      { line: "3", stack: ["percentile at 3", "main at 15"], state: [["rank", "9"]], note: "Inside percentile, p = 90: rank ⌈9⌉ = 9." },
      { line: "4", stack: ["percentile at 4", "main at 15"], note: "Inside percentile: the 9th time, sorted.get(8), is 2ms." },
      { line: "15", stack: ["main at 15"], out: ["90th 2ms"], note: "Back in main, line 15 prints it. The slow post is still hidden." },
      { line: "16", stack: ["main at 16"], note: "Line 16 calls percentile(times, 99)." },
      { line: "3", stack: ["percentile at 3", "main at 16"], state: [["rank", "10"]], note: "Inside percentile, p = 99: rank ⌈9.9⌉ = 10, the last of ten." },
      { line: "4", stack: ["percentile at 4", "main at 16"], note: "Inside percentile: the 10th time, sorted.get(9), is the slowest, 90ms." },
      { line: "16", stack: ["main at 16"], out: ["99th 90ms"], note: "Back in main, line 16 prints it. The tail shows the slow request; the median and the mean never would." },
    ],
  },
  stateful: {
    start: SERVERS,
    steps: [
      { line: "24", stack: ["main at 24"], note: "Line 24 makes copy a of the guestbook. That runs Server's constructor." },
      { line: "6,8", stack: ["new Server at 8", "main at 24"], state: [["a.book", "null"]], note: "Inside Server's constructor: a's book starts null. This copy hasn't read ada's file yet." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25 makes copy b." },
      { line: "6,8", stack: ["new Server at 8", "main at 25"], state: [["b.book", "null"]], note: "Inside Server's constructor: b has a book field of its own, also null." },
      { line: "26", stack: ["main at 26"], note: "Back in main, line 26 calls a.read(): ada's first read goes to copy a." },
      { line: "11-12", stack: ["read at 12", "main at 26"], note: "Inside read, on a: a has no book yet, so line 12 copies the file. This is the program's first use of Disk, so Java sets up Disk's static field first." },
      { line: "3", stack: ["Disk static fields at 3", "read at 12", "main at 26"], note: "Disk's static field: ada's file starts empty. Nobody has posted yet." },
      { line: "14", stack: ["read at 14", "main at 26"], state: [["a.book", "[]"]], note: "Back in read: a's book is now a copy of the file, empty, and a keeps it from here on. read returns it." },
      { line: "26", stack: ["main at 26"], out: ["[]"], note: "Back in main, line 26 prints []." },
      { line: "27", stack: ["main at 27"], note: "Line 27 calls b.read(): ada's second read goes to copy b." },
      { line: "11-12,14", stack: ["read at 14", "main at 27"], state: [["b.book", "[]"]], note: "Inside read, on b: b has no book yet either, so it copies the file, still empty, and keeps its own copy." },
      { line: "27", stack: ["main at 27"], out: ["[]"], note: "Back in main, line 27 prints []." },
      { line: "28", stack: ["main at 28"], note: "Line 28 calls a.post(\"hello\"): hello goes to copy a." },
      { line: "18", stack: ["post at 18", "main at 28"], note: "Inside post, on a: line 18 calls read() for the book to add to." },
      { line: "11,14", stack: ["read at 14", "post at 18", "main at 28"], note: "Inside read, on a: a already has a book, so read skips the file and returns the one a kept." },
      { line: "19-20", stack: ["post at 20", "main at 28"], state: [["a.book", "[hello]"]], note: "Back in post: line 19 adds hello to a's book, and line 20 writes a copy of it over the file. The file holds [hello]." },
      { line: "29", stack: ["main at 29"], note: "Back in main, line 29 calls b.read(): the next read goes to copy b." },
      { line: "11,14", stack: ["read at 14", "main at 29"], state: [["b.book", "[]"]], note: "Inside read, on b: b already has a book, the empty one it kept, so it never looks at the file again." },
      { line: "29", stack: ["main at 29"], out: ["[]"], note: "Back in main, line 29 prints []. The file holds hello, but b answers from its own copy: a wrong answer." },
      { line: "30", stack: ["main at 30"], note: "Line 30 calls b.post(\"hello again\"): it goes to copy b." },
      { line: "18", stack: ["post at 18", "main at 30"], note: "Inside post, on b: line 18 calls read()." },
      { line: "11,14", stack: ["read at 14", "post at 18", "main at 30"], note: "Inside read, on b: it returns b's kept book, still empty. It is stale: the file has hello." },
      { line: "19-20", stack: ["post at 20", "main at 30"], state: [["b.book", "[hello again]"]], note: "Back in post: hello again goes into b's stale book, and line 20 writes that over the file, dropping hello." },
      { line: "31", stack: ["main at 31"], out: ["[hello again]"], note: "Back in main, line 31 prints the file. hello is gone, though its post was answered. The trouble is the copy of the book each server keeps between requests." },
    ],
  },
  homestate: {
    start: SERVERS,
    steps: [
      { line: "24", stack: ["main at 24"], note: "Line 24 makes copy a of the guestbook. That runs Server's constructor." },
      { line: "6,8", stack: ["new Server at 8", "main at 24"], state: [["a.book", "null"]], note: "Inside Server's constructor: a's book starts null. It hasn't read ada's file yet." },
      { line: "25", stack: ["main at 25"], note: "Back in main, line 25 makes copy b." },
      { line: "6,8", stack: ["new Server at 8", "main at 25"], state: [["b.book", "null"]], note: "Inside Server's constructor: b's own book, also null." },
      { line: "26", stack: ["main at 26"], note: "Back in main, line 26: ada's first read goes to a." },
      { line: "11-12", stack: ["read at 12", "main at 26"], note: "Inside read, on a: no book yet, so a copies the file. This first use of Disk sets up its static field." },
      { line: "3", stack: ["Disk static fields at 3", "read at 12", "main at 26"], note: "Disk's static field: ada's file starts empty." },
      { line: "14", stack: ["read at 14", "main at 26"], state: [["a.book", "[]"]], note: "Back in read: no file yet, so a keeps an empty book for her." },
      { line: "27", stack: ["main at 27"], note: "Back in main, line 27: her next read goes to b." },
      { line: "11-12,14", stack: ["read at 14", "main at 27"], state: [["b.book", "[]"]], note: "Inside read, on b: b copies the file too, still empty, and keeps its own empty book." },
      { line: "28", stack: ["main at 28"], note: "Back in main, line 28: hello, through a." },
      { line: "18", stack: ["post at 18", "main at 28"], note: "Inside post, on a: it asks read() for the book." },
      { line: "11,14", stack: ["read at 14", "post at 18", "main at 28"], note: "Inside read, on a: a has its book, and returns it." },
      { line: "19-20", stack: ["post at 20", "main at 28"], state: [["a.book", "[hello]"]], note: "Back in post: hello goes into a's book, and the file now holds [hello] too." },
      { line: "29", stack: ["main at 29"], note: "Back in main, line 29: hello again, through b." },
      { line: "18", stack: ["post at 18", "main at 29"], note: "Inside post, on b: it asks read() for the book." },
      { line: "11,14", stack: ["read at 14", "post at 18", "main at 29"], note: "Inside read, on b: b's book is the empty one it kept before hello was saved." },
      { line: "19-20", stack: ["post at 20", "main at 29"], state: [["b.book", "[hello again]"]], note: "Back in post: b adds hello again to that book and writes it over the file." },
      { line: "30", stack: ["main at 30"], out: ["[hello again]"], note: "Back in main: both posts were answered, and the file keeps one." },
    ],
  },
  linebreak: {
    start: "Book is lines 1 to 9, main 11 to 14.",
    steps: [
      { line: "11", stack: ["main at 11"], state: [["messages", "[ada: hello, eve: hi ada\nbob: eve is great]"]], note: "Two messages. Eve's holds a line break, and after it, text that looks like a message from bob." },
      { line: "12", stack: ["main at 12"], note: "Line 12 calls Book.text(messages) to build the file's contents. Next we go inside text." },
      { line: "3-4", stack: ["text at 4", "main at 12"], state: [["text", "\"\""], ["m", "\"ada: hello\""]], note: "Inside text: it starts the contents empty and loops over the messages." },
      { line: "5", stack: ["text at 5", "main at 12"], state: [["text", "\"ada: hello\\n\""], ["m", "\"eve: hi ada\\nbob: eve is great\""]], note: "Inside text: each message, then a line break." },
      { line: "5,7", stack: ["text at 7", "main at 12"], note: "Inside text: eve's message goes in whole, its own line break with it, and text returns the contents." },
      { line: "12", stack: ["main at 12"], state: [["file", "\"ada: hello\\neve: hi ada\\nbob: eve is great\\n\""]], note: "Back in main, line 12 keeps the contents in file: three lines for two messages." },
      { line: "13", stack: ["main at 13"], out: ["2 messages saved"], note: "Two messages were saved." },
      { line: "14", stack: ["main at 14"], out: ["[ada: hello, eve: hi ada, bob: eve is great]"], note: "Read back one per line, as the guestbook does after a restart: three, and the third is signed bob. Two parts of the code disagree: text() writes each message then a line break, and the reader takes each line as a message. Eve has forged bob's signature." },
    ],
  },
};

/* ------------------------------------------------------------ where an app runs */
export type Place = "own" | "vm" | "sls";
export type StackEvent = { layer: string; event: string; who: Record<Place, "we" | "provider"> };
const STACK: { options: { id: Place; label: string; say: string }[]; events: StackEvent[] } = {
  options: [
    { id: "own", label: "Our own machine", say: "We own every layer, down to the power and the network, and do every job." },
    { id: "vm", label: "A rented VM", say: "The provider keeps the hardware running. We update the operating system and run the guestbook as a process, as on the laptop: when the VM comes back up, nothing starts the guestbook unless we set the operating system to." },
    { id: "sls", label: "Serverless", say: "We hand the platform a function. It runs copies on machines and an operating system we never manage, and starts and ends copies itself. Our code, and any bug in it, is still ours." },
  ],
  events: [
    { layer: "Operating system", event: "Linux gets a security update", who: { own: "we", vm: "we", sls: "provider" } },
    { layer: "The app", event: "The machine restarts in the night: start the guestbook again", who: { own: "we", vm: "we", sls: "provider" } },
    { layer: "Hardware", event: "The building's power goes out", who: { own: "we", vm: "provider", sls: "provider" } },
  ],
};

export const W10Sim = { PROGRAMS, lineList, STACK };
type W10SimApi = typeof W10Sim;
declare global { var W10Sim: W10SimApi }
globalThis.W10Sim = W10Sim;
