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
