/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
   window.WEEK.keys. checks/cse331/w10/verify.ts recomputes every key a run or a compile can decide and compares. For
   multiple choice and data-options parts, `answer` is the correct option's id. Feedback names the likely wrong idea and
   never gives the answer; verify.ts grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];
const trap = (answer: string, others: Record<string, string>) => choice(answer, Object.entries(others).map(([w, msg]) => m(w, `trap-${w}`, msg)));
// a number compared by value ("4", "4.0"); exact grading reads miscon and messages, verify.ts the misconceptions list
const exact = (answer: string, misconceptions: Misconception[]): AnswerSpec =>
  ({ type: "exact", answer, misconceptions, miscon: Object.fromEntries(misconceptions.map((x) => [x.when, x.kind])), messages: Object.fromEntries(misconceptions.map((x) => [x.kind, x.message])) });

export const keys: Keys = {
  /* ================================================================ Lecture 23 */
  // goals
  "cse331-w10-l23-qc-guess-ada": yesno("no", yes("Which releases does the proxy send ada to? Was the new one ever written into backends.txt?")),
  // CI and CD
  "cse331-w10-l23-qc-uncommitted": choice("uncommitted", [
    m("rerun", "ci-flaky", "CI starts from nothing but the commit, every time. Would a second run see anything new?"),
    m("jdk", "ci-jdk", "Helper is the team's own class, not Java's. Where does a clean machine get the team's classes?"),
  ]),
  "cse331-w10-l23-qc-confirms": choice("types", [
    m("saved", "ci-runs", "Each test confirms its claim about its own run. Is a visitor's post one of those runs?"),
    m("dir", "ci-server", "CI's clean machine isn't the server. Did any test see the server's directory?"),
  ]),
  "cse331-w10-l23-qc-autograder": choice("grader", [
    m("laptop", "laptop-ci", "Your laptop holds more than the commit. CI runs on a clean machine."),
    m("review", "review-ci", "CI is a script that builds and tests, not a person."),
  ]),
  // configuration
  "cse331-w10-l23-qc-stays": choice("rule", [
    m("port", "config-port", "Two copies on one machine need two ports. Does the port differ from one place to the next?"),
    m("dir", "config-dir", "A teammate's copy keeps its books somewhere else. Does the directory differ from one place to the next?"),
    m("password", "config-password", "The server's database has its own password, and a password in the code is in every copy of the code."),
  ]),
  // where it runs
  "cse331-w10-l23-qc-vmrestart": yesno("no", yes("The provider brings the VM back. What starts the guestbook process on it?")),
  "cse331-w10-l23-qc-fits": choice("convert", [m("counter", "sls-state", "The platform may end a copy and answer the next request with a fresh one. What happens to the field?")]),
  // the proxy
  "cse331-w10-l23-qc-readonce": choice("none", [
    m("new", "reads-file", "When does this proxy read backends.txt?"),
    m("old", "old-stopped", "The deploy stopped the old release. What does a proxy do when every backend in its list is stopped?"),
  ]),
  "cse331-w10-l23-qc-share": { type: "int", answer: "2", misconceptions: [m("1", "rr-even", "Count request 1 too: its backend, 9333, is stopped. Where does it go instead?")] },
  // blue/green and rolling
  "cse331-w10-l23-qc-careless": yesno("yes", no("The script switches on the first 200 ok. What does this /health answer?")),
  "cse331-w10-l23-qc-count": choice("404", [
    m("count", "page-server", "The proxy picks a server for each request, not for each page. Which server got this one?"),
    m("list", "old-path", "The path ends in count, not messages. Does the old server know that path?"),
  ]),
  "cse331-w10-l23-qc-safe-roll": choice("same", [
    m("newest", "order-break", "A page loaded from the old release expects oldest first. What does it get from a new server?"),
    m("count", "new-request", "A page from the new release sends count. What if the proxy passes it to an old server?"),
  ]),
  // monitoring
  "cse331-w10-l23-qc-full": choice("200", [m("503", "checks-space", "isWritable asks about permission, not space. Does a full disk change the permission?")]),
  "cse331-w10-l23-qc-watcher": choice("stopped", [
    m("busy", "watch-busy", "Think of the worst night: the server has crashed, or its machine has lost power. Who notices?"),
    m("proxy", "watch-proxy", "deploy.sh asks /health directly, past the proxy, and that counts. What can a server that has stopped not do?"),
  ]),
  // latency
  "cse331-w10-l23-qc-mean5s": yesno("yes", no("Try 100 requests, one of them 5,000ms. How fast would the other 99 need to be for a mean of 100ms?")),
  "cse331-w10-l23-qc-p99-two": yesno("yes", no("2 of the 100 are slow, more than 1%. Which time is the 99th from the fastest?")),
  // scaling
  "cse331-w10-l23-qc-halfsheet": choice("other", [
    m("lost", "saved-elsewhere", "The machine that answered did save it, in its own directory. Which machine answered the read?"),
    m("cache", "browser-cache", "The read went to the server. Which of the two machines got it?"),
  ]),
  "cse331-w10-l23-qc-sticky-stop": choice("empty", [
    m("hers", "sticky-shared", "Each machine has its own directory. Which one holds her posts?"),
    m("error", "sticky-refuse", "B answers any signed-in user. What does its directory hold for her?"),
  ]),
  // maintaining
  "cse331-w10-l23-qc-repair": yesno("yes", no("The fix changed the code. Did it change ada's file?")),
  "cse331-w10-l23-qc-keeptest": choice("later", [
    m("repair", "test-repair", "A test runs the code on its own temporary data. Does it touch ada's file?"),
    m("proves", "test-proves", "A test confirms its claim about its own run. Does one run cover every message?"),
  ]),
  "cse331-w10-l23-qc-which-refactor": choice("builder", [
    m("nolast", "refactor-spec", "Does it still return the messages, each followed by a line break, for every list?"),
    m("refuse", "refactor-throw", "For a message with a line break, the old text() returned a string. Can a client tell the difference?"),
  ]),
  // practice
  "cse331-w10-l23-p-pipeline.mainfail": yesno("no", yes("The deploy stage starts only after every test job has passed.")),
  "cse331-w10-l23-p-pipeline.branch": yesno("no", yes("Read the rules line. Which branch does it name?")),
  "cse331-w10-l23-p-pipeline.mainpass": yesno("yes", no("Both conditions hold. Does anything else stop the deploy job?")),
  "cse331-w10-l23-p-pipeline.kind": choice("deployment", [m("delivery", "delivery", "In continuous delivery a person chooses when to deploy. Does anyone here?")]),
  "cse331-w10-l23-p-env.plain": choice("test30", [m("prod30", "env-carry", "Nothing sets MODE for this command."), m("test5", "env-carry", "Nothing sets TIMEOUT for this command.")]),
  "cse331-w10-l23-p-env.prod": choice("prod30", [m("test30", "default-mode", "MODE is set for this command."), m("prod5", "timeout-set", "Is TIMEOUT set?")]),
  "cse331-w10-l23-p-env.bad": choice("throws", [m("default", "bad-default", "getOrDefault uses the default only when the variable isn't set. Here it is set, to soon.")]),
  "cse331-w10-l23-p-who.vmos": choice("we", [m("provider", "vm-os", "On a VM, we chose the operating system.")]),
  "cse331-w10-l23-p-who.vmpower": choice("provider", [m("we", "vm-power", "What does renting a VM hand to the provider?")]),
  "cse331-w10-l23-p-who.slsos": choice("provider", [m("we", "sls-os", "Serverless runs on an operating system we never manage.")]),
  "cse331-w10-l23-p-who.bug": choice("we", [m("provider", "sls-bug", "The function is our code.")]),
  "cse331-w10-l23-p-canary.eight": { type: "int", answer: "2", misconceptions: [m("1", "canary-once", "Calls 0 to 7 go around the list of four twice.")] },
  "cse331-w10-l23-p-canary.stopped": { type: "int", answer: "0", misconceptions: [m("2", "canary-gap", "When the start backend is stopped, the loop tries the next one. Is it running?")] },
  "cse331-w10-l23-p-canary.why": choice("quarter", [
    m("never", "canary-never", "A canary that runs and answers wrongly isn't skipped. Which requests reach it?"),
    m("sooner", "canary-time", "A canary adds a stretch of watching. What does that stretch protect?"),
  ]),
  "cse331-w10-l23-p-health.real": choice("old", [m("new", "health-switch", "The real check answers 503. Which branch of the if runs?"), m("nobody", "health-nobody", "Which release did the script stop?")]),
  "cse331-w10-l23-p-health.careless": choice("new", [m("old", "health-careless", "The careless check answers 200 ok. Which branch of the if runs?"), m("nobody", "health-nobody", "Which release did the script stop?")]),
  "cse331-w10-l23-p-health.post": choice("none", [m("saved", "health-saved", "Its books' directory can't be written. Where would the message go?")]),
  "cse331-w10-l23-p-health.claim": choice("write", [
    m("runs", "health-runs", "A check that always says 200 also needs a running server to say it."),
    m("ci", "health-ci", "Neither check looks at CI. Which one asks about this server's directory?"),
  ]),
  "cse331-w10-l23-p-tail.median": exact("1", [m("4", "median-mean", "The median is one of the times, not an average.")]),
  "cse331-w10-l23-p-tail.p99": exact("1", [m("301", "rank-off", "rank is 99% of 1,000 = 990. Is the 990th time a read or a post?")]),
  "cse331-w10-l23-p-tail.mean": exact("4", [m("1", "mean-median", "That's the median. Add all 1,000 times, and divide by 1,000.")]),
  "cse331-w10-l23-p-tail.shows": choice("max", [
    m("p99", "p99-hides", "What did the 99th percentile come out to?"),
    m("median", "median-typical", "What did the median come out to?"),
  ]),
  "cse331-w10-l23-p-lost.file": choice("bob", [
    m("both", "lost-both", "Each copy writes back the whole book it read. Did B's copy have ada's message?"),
    m("ada", "lost-order", "Which write comes last?"),
  ]),
  "cse331-w10-l23-p-lost.stateless": yesno("no", yes("Did either copy keep a book between requests here? Was a post lost anyway?")),
  "cse331-w10-l23-p-lost.fix": choice("db", [
    m("sticky", "lost-sticky", "Ada and bob are different users. Where do their posts go with sticky sessions?"),
    m("health", "lost-health", "Both copies are healthy. Does a health check see two posts at once?"),
  ]),
  "cse331-w10-l23-p-join.two": yesno("yes", no("Write out both for a and b.")),
  "cse331-w10-l23-p-join.none": yesno("no", yes("loop adds nothing for no messages. What does joined return?")),
  "cse331-w10-l23-p-join.refactor": yesno("no", yes("A refactoring must still meet the specification on every input, the empty book included.")),
  "cse331-w10-l23-trap-ci.p": trap("sometimes", { always: "CI never ran on the server. What if the server's books' directory can't be written?", never: "With a books' directory it can write, does a passing release fail its check?" }),
  "cse331-w10-l23-trap-health.p": trap("sometimes", { always: "A full disk still gets 200, and the claim can change a minute later.", never: "Usually a 200 does come before a saved post." }),
  "cse331-w10-l23-trap-p99.p": trap("sometimes", { always: "10 slow requests among 1,000: what is the 990th time?", never: "20 slow among 1,000: what is the 990th time?" }),
  "cse331-w10-l23-trap-copies.p": trap("sometimes", { always: "What if each copy keeps its own copy of the book in memory?", never: "Stateless copies, posts sent one at a time: is anything lost?" }),
  "cse331-w10-l23-trap-sticky.p": trap("sometimes", { always: "What happens when the user's copy stops for a deploy?", never: "While the user's copy runs, it saw every post of theirs." }),
  "cse331-w10-l23-trap-refactor.p": trap("sometimes", { always: "What does String.join(\"\\n\", messages) + \"\\n\" return for no messages, and what do the tests try?", never: "A StringBuilder in text() returns the same string for every list." }),
};
(globalThis.WEEK ||= {}).keys = keys;
