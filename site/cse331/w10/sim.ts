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

const SERVERS = "Disk is lines 1 to 3, Server 5 to 20, main from 22.";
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
      { line: "22,5,3,6", stack: ["new Proxy at 6", "main at 22"], state: [["proxy.arrived", "0"]], note: "Two backends behind the proxy, and no request has arrived yet." },
      { line: "23,10-15", stack: ["pick at 15", "main at 23"], out: ["9332"], state: [["proxy.arrived", "1"]], note: "Request 0 starts at backend 0, which runs." },
      { line: "24,10-15", stack: ["pick at 15", "main at 24"], out: ["9333"], state: [["proxy.arrived", "2"]], note: "Request 1 starts one further along: (1 + 0) % 2 = 1, 9333. Round robin." },
      { line: "25,10-14", stack: ["pick at 14", "main at 25"], state: [["first", "2"]], note: "Request 2 starts at (2 + 0) % 2 = 0, 9332, but 9332 is stopped, as during a deploy." },
      { line: "12-15", stack: ["pick at 15", "main at 25"], out: ["9333"], note: "So it tries the next, (2 + 1) % 2 = 1: 9333 runs, and answers. The visitor never sees the stopped one." },
      { line: "26,10-14,18", stack: ["pick at 18", "main at 26"], out: ["no answer"], note: "Both stopped: the loop runs out, and nothing answers. The proxy hides a stopped backend only while another one runs." },
    ],
  },
  latency: {
    start: "Latency is lines 1 to 6, main 8 to 16.",
    steps: [
      { line: "8-9", stack: ["main at 9"], state: [["total", "0"]], note: "Ten times, sorted: percentile requires that." },
      { line: "10-11", stack: ["main at 11"], state: [["total", "100"]], note: "Add them up: 8 × 1 + 2 + 90 = 100." },
      { line: "13", stack: ["main at 13"], out: ["mean 10.0ms"], note: "100 / 10 = 10.0ms: slower than nine of the requests and far faster than the tenth. It describes no request at all." },
      { line: "14,3", stack: ["percentile at 3", "main at 14"], state: [["rank", "5"]], note: "The median, p = 50: rank ⌈50/100 × 10⌉ = 5." },
      { line: "4", stack: ["percentile at 4", "main at 14"], out: ["median 1ms"], note: "The 5th time, sorted.get(4): 1ms. Half the requests took no longer. The typical request was fast." },
      { line: "15,3", stack: ["percentile at 3", "main at 15"], state: [["rank", "9"]], note: "The 90th percentile: rank ⌈9⌉ = 9." },
      { line: "4", stack: ["percentile at 4", "main at 15"], out: ["90th 2ms"], note: "The 9th time, 2ms. The slow post is still hidden." },
      { line: "16,3", stack: ["percentile at 3", "main at 16"], state: [["rank", "10"]], note: "The 99th: rank ⌈9.9⌉ = 10, the last of ten." },
      { line: "4", stack: ["percentile at 4", "main at 16"], out: ["99th 90ms"], note: "The tail shows the slow request; the median and the mean never would." },
    ],
  },
  stateful: {
    start: SERVERS,
    steps: [
      { line: "22,5-6", stack: ["new Server at 6", "main at 22"], note: "Copy a, with its own empty map." },
      { line: "23,5-6", stack: ["new Server at 6", "main at 23"], note: "Copy b, with another." },
      { line: "24,9-10,2,12", stack: ["read at 12", "main at 24"], out: ["[]"], note: "Ada's first read goes to a. Her book isn't in a's map, so a reads the file (none yet) and keeps the empty book in its map." },
      { line: "25,9-10,12", stack: ["read at 12", "main at 25"], out: ["[]"], note: "Her second read goes to b, which does the same: b now keeps its own empty book." },
      { line: "26,16,9,12,17-18", stack: ["post at 18", "main at 26"], state: [["a.books", "{ada=[hello]}"]], note: "hello goes to a. a adds it to its book and writes the file: the file holds [hello]." },
      { line: "27,9,12", stack: ["read at 12", "main at 27"], out: ["[]"], note: "The next read goes to b. b has ada in its map, so it never looks at the file again: [], a wrong answer." },
      { line: "28,16,9,12,17-18", stack: ["post at 18", "main at 28"], state: [["b.books", "{ada=[hello again]}"]], note: "hello again goes to b, which adds it to its own, stale book and writes that over the file." },
      { line: "29", stack: ["main at 29"], out: ["[hello again]"], note: "hello is gone, though its post was answered. The trouble is the copy of the book each server keeps between requests." },
    ],
  },
  homestate: {
    start: SERVERS,
    steps: [
      { line: "22-23,5-6", stack: ["new Server at 6", "main at 23"], note: "Two copies of the guestbook, a and b, each with its own map." },
      { line: "24,9-10,2,12", stack: ["read at 12", "main at 24"], state: [["a.books", "{ada=[]}"]], note: "Ada's first read goes to a: no file yet, so a keeps an empty book for her." },
      { line: "25,9-10,12", stack: ["read at 12", "main at 25"], state: [["b.books", "{ada=[]}"]], note: "Her next read goes to b, which keeps its own empty book." },
      { line: "26,16,9,12,17-18", stack: ["post at 18", "main at 26"], state: [["a.books", "{ada=[hello]}"]], note: "hello, through a: a's book and the file now hold it." },
      { line: "27,16,9,12,17-18", stack: ["post at 18", "main at 27"], state: [["b.books", "{ada=[hello again]}"]], note: "hello again, through b. b's book is the empty one it kept, so it adds to that and writes it over the file." },
      { line: "28", stack: ["main at 28"], out: ["[hello again]"], note: "Both posts were answered, and the file keeps one." },
    ],
  },
  linebreak: {
    start: "Book is lines 1 to 9, main 11 to 14.",
    steps: [
      { line: "11", stack: ["main at 11"], state: [["messages", "[ada: hello, eve: hi ada\nbob: eve is great]"]], note: "Two messages. Eve's holds a line break, and after it, text that looks like a message from bob." },
      { line: "12,3-4", stack: ["text at 4", "main at 12"], state: [["text", "\"\""], ["m", "\"ada: hello\""]], note: "text() starts the file's contents and loops over the messages." },
      { line: "5", stack: ["text at 5", "main at 12"], state: [["text", "\"ada: hello\\n\""], ["m", "\"eve: hi ada\\nbob: eve is great\""]], note: "Each message, then a line break." },
      { line: "5,7", stack: ["text at 7", "main at 12"], state: [["file", "\"ada: hello\\neve: hi ada\\nbob: eve is great\\n\""]], note: "Eve's message goes in whole, its own line break with it." },
      { line: "13", stack: ["main at 13"], out: ["2 messages saved"], note: "Two messages were saved." },
      { line: "14", stack: ["main at 14"], out: ["[ada: hello, eve: hi ada, bob: eve is great]"], note: "Read back one per line, as the constructor does after a restart: three, and the third is signed bob. Two lines of the code disagree: text() writes each message then a line break; the reader takes each line as a message. Eve has forged bob's signature." },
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
