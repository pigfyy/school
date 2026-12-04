/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
   window.WEEK.keys. checks/cse331/w10/verify.ts recomputes every key a run or a compile can decide and compares. For
   multiple choice and data-options parts, `answer` is the correct option's id. Feedback names the likely wrong idea and
   never gives the answer; verify.ts grades every listed wrong answer and checks its message shows. */
import type { Keys } from "../../core/app.ts";
import type { AnswerSpec, Misconception } from "../../core/grader.ts";

const m = (when: string, kind: string, message: string): Misconception => ({ when, kind, message });
const choice = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "choice", answer, misconceptions });
const yesno = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "yesno", answer, misconceptions });
const int = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "int", answer, misconceptions });
const said = (n: string, message: string) => m(n, `said-${n}`, message);
const no = (message: string) => [m("no", "said-no", message)];
const yes = (message: string) => [m("yes", "said-yes", message)];
const trap = (answer: string, others: Record<string, string>) => choice(answer, Object.entries(others).map(([w, msg]) => m(w, `trap-${w}`, msg)));
// a number compared by value ("4", "4.0"); exact grading reads miscon and messages, verify.ts the misconceptions list
export const keys: Keys = {
  /* ================================================================ Lecture 23 */
  // goals
  "cse331-w10-l23-qc-guess-ada": yesno("no", yes("Which releases does the proxy send ada to? Was the new one ever written into backends.txt?")),
  // CI and CD
  "cse331-w10-l23-qc-uncommitted": choice("uncommitted", [
    m("rerun", "ci-flaky", "CI starts from nothing but the commit, every time. Would a second run see anything new?"),
    m("jdk", "ci-jdk", "Helper is the team's own class, not Java's. Where does a clean machine get the team's classes?"),
  ]),
  "cse331-w10-l23-qc-vmrestart": yesno("no", yes("The provider brings the VM back. What starts the guestbook process on it?")),
  "cse331-w10-l23-qc-fits": choice("convert", [m("counter", "sls-state", "The platform may end a copy and answer the next request with a fresh one. What happens to the field?")]),
  // the proxy
  "cse331-w10-l23-qc-gapsave": choice("fails", [
    m("queued", "gap-queues", "Between the stop and the start, is any program listening for her request?"),
    m("old", "gap-old", "The old server stopped at 3:00:00. Is it still running at 3:00:02?"),
  ]),
  "cse331-w10-l23-qc-bgwho": choice("blue", [
    m("green", "bg-started", "Started isn't listed. Which release does backends.txt name until the check passes?"),
    m("none", "bg-waits", "The proxy keeps sending requests to the release backends.txt lists. Which one is that?"),
  ]),
  "cse331-w10-l23-qc-sharedlost": choice("no", [m("yes", "shared-is-enough", "What did B's book in memory hold when it wrote the file?")]),
  "cse331-w10-l23-qc-careless": yesno("yes", no("The script switches on the first 200 ok. What does this /health answer?")),
  "cse331-w10-l23-qc-full": choice("200", [m("503", "checks-space", "isWritable asks about permission, not space. Does a full disk change the permission?")]),
  "cse331-w10-l23-qc-watcher": choice("stopped", [
    m("busy", "watch-busy", "Think of the worst night: the server has crashed, or its machine has lost power. Who notices?"),
    m("proxy", "watch-proxy", "deploy.sh asks /health directly, past the proxy, and that counts. What can a server that has stopped not do?"),
  ]),
  // latency
  "cse331-w10-l23-qc-halfsheet": choice("other", [
    m("lost", "saved-elsewhere", "The machine that answered did save it, in its own directory. Which machine answered the read?"),
    m("cache", "browser-cache", "The read went to the server. Which of the two machines got it?"),
  ]),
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
  "cse331-w10-l23-p-who.vmos": choice("we", [m("provider", "vm-os", "On a VM, we chose the operating system.")]),
  "cse331-w10-l23-p-who.vmpower": choice("provider", [m("we", "vm-power", "What does renting a VM hand to the provider?")]),
  "cse331-w10-l23-p-who.slsos": choice("provider", [m("we", "sls-os", "Serverless runs on an operating system we never manage.")]),
  "cse331-w10-l23-p-who.bug": choice("we", [m("provider", "sls-bug", "The function is our code.")]),
  "cse331-w10-l23-p-health.real": choice("old", [m("new", "health-switch", "The real check answers 503. Which branch of the if runs?"), m("nobody", "health-nobody", "Which release did the script stop?")]),
  "cse331-w10-l23-p-health.careless": choice("new", [m("old", "health-careless", "The careless check answers 200 ok. Which branch of the if runs?"), m("nobody", "health-nobody", "Which release did the script stop?")]),
  "cse331-w10-l23-p-health.post": choice("none", [m("saved", "health-saved", "Its books' directory can't be written. Where would the message go?")]),
  "cse331-w10-l23-p-health.claim": choice("write", [
    m("runs", "health-runs", "A check that always says 200 also needs a running server to say it."),
    m("ci", "health-ci", "Neither check looks at CI. Which one asks about this server's directory?"),
  ]),
  "cse331-w10-l23-p-join.two": yesno("yes", no("Write out both for a and b.")),
  "cse331-w10-l23-p-join.none": yesno("no", yes("loop adds nothing for no messages. What does joined return?")),
  "cse331-w10-l23-p-join.refactor": yesno("no", yes("A refactoring must still meet the specification on every input, the empty book included.")),
  "cse331-w10-l23-trap-ci.p": trap("sometimes", { always: "CI never ran on the server. What if the server's books' directory can't be written?", never: "With a books' directory it can write, does a passing release fail its check?" }),
  "cse331-w10-l23-trap-health.p": trap("sometimes", { always: "A full disk still gets 200, and the claim can change a minute later.", never: "Usually a 200 does come before a saved post." }),
  "cse331-w10-l23-trap-copies.p": trap("sometimes", { always: "What if each copy keeps its own copy of the book in memory?", never: "Stateless copies, posts sent one at a time: is anything lost?" }),
  "cse331-w10-l23-trap-refactor.p": trap("sometimes", { always: "What does String.join(\"\\n\", messages) + \"\\n\" return for no messages, and what do the tests try?", never: "A StringBuilder in text() returns the same string for every list." }),

  /* ================================================================ Lecture 24 */
  "cse331-w10-l24-qc-guess-paged": yesno("no", yes("door holds the ScreenQueue. Does any call through door reach the PagerQueue?")),
  // the observer
  "cse331-w10-l24-qc-moveline": choice("door", [
    m("assign", "rewrap-assign", "Then queue holds the ScreenQueue again. Does anything still hold the PagerQueue?"),
    m("none", "rewrap-next", "PagerQueue's join pages too, after the change. Which calls reach it?"),
  ]),
  "cse331-w10-l24-qc-latecounter": int("2", [
    said("3", "register's promise: told of each change from now on. Was ada's join before it, or after?"),
    said("0", "door and queue hold one ObservedQueue. Whose list is the Counter on?"),
  ]),
  "cse331-w10-l24-qc-behind": choice("adabob", [
    m("bob", "tellfirst-after", "This copy tells before inner.next(). Who is still waiting at that moment?"),
    m("ada", "tellfirst-join", "Both joins have finished before next starts. Who is waiting then?"),
  ]),
  // the visitor
  "cse331-w10-l24-qc-subwho": choice("run", [
    m("javac", "chain-javac", "Every instanceof in eval still compiles. What would javac object to?"),
    m("never", "chain-zero", "Read eval's last line. What does it do with a kind it doesn't know?"),
  ]),
  "cse331-w10-l24-qc-picks": choice("marks", [
    m("nums", "overload-runtime", "javac chose the show for a.left as it compiled. What is a.left declared as?"),
    m("one", "overload-arg", "This argument is declared an Add. Which show takes an Add?"),
  ]),
  "cse331-w10-l24-qc-accepts": int("5", [
    said("2", "Num and Var nodes have accept too, and visitMul calls theirs. Count every node."),
    said("1", "visitAdd calls a.left.accept(this). Is that an accept?"),
  ]),
  "cse331-w10-l24-qc-newjob": choice("one", [
    m("nodes", "visitor-nodes", "Each node's accept takes any ExprVisitor. Does a new visitor need a new accept?"),
    m("visitors", "visitor-kind", "That's the cost of a new kind. Count is a new job: does ExprVisitor gain a method?"),
  ]),
  "cse331-w10-l24-qc-evaltwice": choice("20", [
    m("11", "eval-right", "a.right is never accepted. What is a.left's value, twice?"),
    m("refuse", "eval-javac", "Every method of ExprVisitor is still there. What would javac object to?"),
  ]),
  // the iterator
  "cse331-w10-l24-qc-walkagain": choice("nothing", [
    m("same", "walk-again", "The first walk called HelpQueue's next twice. What is left in the queue?"),
    m("throws", "walk-throws", "for calls hasNext first. What does it return for an empty queue?"),
  ]),
  // practice
  "cse331-w10-l24-p-counts.early": int("3", [said("2", "early was registered before ada joined. Count every change after that.")]),
  "cse331-w10-l24-p-counts.late": int("2", [
    said("1", "late is on the list twice. How many times does tell call it for one change?"),
    said("3", "late was registered after both joins. Which changes come after?"),
  ]),
  "cse331-w10-l24-p-wrapreg.wrapped": int("2", [said("3", "door holds the ListQueue itself. Does ada's join pass through the CountQueue?")]),
  "cse331-w10-l24-p-wrapreg.registered": int("3", [said("2", "door and queue hold one ObservedQueue. Does ada's join reach the counter?")]),
  "cse331-w10-l24-p-wrapreg.which": choice("observer", [
    m("decorator", "wrap-reach", "In the first program, was ada's join through door counted?"),
    m("both", "wrap-both", "Compare the two counts. Did both reach door's join?"),
  ]),
  "cse331-w10-l24-p-count.compiles": yesno("yes", no("javac checks that Count has each method ExprVisitor declares. Is one missing?")),
  "cse331-w10-l24-p-count.value": int("4", [said("5", "Follow visitMul: which child does it never accept?")]),
  "cse331-w10-l24-p-count.sub": yesno("no", yes("ExprVisitor now declares visitSub. Does Count write it?")),
  "cse331-w10-l24-p-names.first": choice("expr", [m("num", "names-dispatch", "An overload is chosen as javac compiles. What is e declared as?")]),
  "cse331-w10-l24-p-names.second": choice("num", [m("expr", "names-decl", "n is declared a Num. Which name takes a Num?")]),
  "cse331-w10-l24-p-names.third": choice("num", [m("expr", "names-visit", "e.accept is chosen as it runs, by the object's class. Which accept runs?")]),
  "cse331-w10-l24-trap-told.p": trap("sometimes", { always: "What about the changes before its register?", never: "Registered before a change, is it told of it?" }),
  "cse331-w10-l24-trap-wrap.p": trap("never", { always: "In Rewrapped, did door's joins reach the PagerQueue?", sometimes: "Wrapping makes a new object. What does the old reference still name?" }),
  "cse331-w10-l24-trap-newkind.p": trap("sometimes", { always: "What if the new kind's accept returns null, and ExprVisitor never gains its method?", never: "With visitSub in ExprVisitor, what did javac say about Eval and Show?" }),
  "cse331-w10-l24-trap-walk.p": trap("sometimes", { always: "What did walking a SelfQueue do to it?", never: "Did WalkQueue's walk change the queue?" }),
};
(globalThis.WEEK ||= {}).keys = keys;
