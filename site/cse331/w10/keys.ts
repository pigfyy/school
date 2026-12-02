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

// a number typed in a blank; text grading lets each listed wrong number show its own feedback
const num = (answer: string, misconceptions: Misconception[] = []): AnswerSpec => ({ type: "text", answer, misconceptions });

export const keys: Keys = {
  /* ================================================================ Lecture 23 */
  "cse331-w10-l23-qc-guess": yesno("no", yes("Before it switches, deploy.sh asks the new release's /health. What does a release that can't write its books answer?")),
  "cse331-w10-l23-qc-branch": yesno("no", yes("The deploy job's rule names one branch.")),
  "cse331-w10-l23-qc-autograder": choice("grader", [
    m("laptop", "laptop-ci", "Your laptop holds more than the commit. CI runs on a clean machine."),
    m("review", "review-ci", "CI is a script that builds and tests, not a person."),
  ]),
  "cse331-w10-l23-qc-books": { type: "int", answer: "9331", misconceptions: [m("9332", "carried-env", "NAME=value sets a variable for that one command only. Is PORT set for this one?")] },
  "cse331-w10-l23-qc-vmrestart": yesno("no", yes("The provider brings the VM back. What starts the guestbook process on it?")),
  "cse331-w10-l23-qc-fifth": choice("9332", [m("9333", "rr-count", "Four requests came before it, so first is 4. What is 4 % 2?")]),
  "cse331-w10-l23-qc-careless": yesno("yes", no("deploy.sh switches on the first 200 and ok.")),
  "cse331-w10-l23-qc-count": choice("404", [
    m("200", "old-knows", "The old release was written before count existed."),
    m("410", "gone", "410 means something was there and was removed on purpose."),
  ]),
  "cse331-w10-l23-qc-p90": { type: "int", answer: "1", misconceptions: [m("2", "rank-off", "rank = ⌈80/100 × 10⌉ = 8. Which time is 8th?")] },
  "cse331-w10-l23-qc-full": choice("200", [m("503", "checks-space", "problem asks only whether the directory exists and may be written.")]),
  "cse331-w10-l23-qc-sticky": choice("both", [m("again", "sticky-lost", "With one copy, there's one map, and it saw both posts.")]),
  "cse331-w10-l23-qc-join": yesno("no", yes("For no messages, String.join gives \"\". What does + \"\\n\" add?")),
  "cse331-w10-l23-qc-repair": yesno("yes", no("The fix changed the code. Did it change ada's file?")),
  "cse331-w10-l23-p-env.plain": choice("test30", [m("prod30", "env-carry", "Nothing sets MODE for this command."), m("test5", "env-carry", "Nothing sets TIMEOUT for this command.")]),
  "cse331-w10-l23-p-env.prod": choice("prod30", [m("test30", "default-mode", "MODE is set for this command."), m("prod5", "timeout-set", "Is TIMEOUT set?")]),
  "cse331-w10-l23-p-env.bad": choice("throws", [m("default", "bad-default", "getOrDefault uses the default only when the variable isn't set. Here it is set, to soon.")]),
  "cse331-w10-l23-p-rr.first": choice("9332", [m("9333", "rr-start", "The first call starts at index 0.")]),
  "cse331-w10-l23-p-rr.second": choice("9334", [m("9333", "rr-stopped", "9333 is stopped. What does the loop do then?"), m("9332", "rr-restart", "It moves forward from 9333, not back to the start.")]),
  "cse331-w10-l23-p-rr.third": choice("9334", [m("9332", "rr-third", "The third call starts at index 2.")]),
  "cse331-w10-l23-p-pct.median": num("2", [m("21", "median-mean", "The median is a time from the list, not an average.")]),
  "cse331-w10-l23-p-pct.p95": num("40", [m("200", "rank-off", "rank = ⌈95/100 × 20⌉ = 19. Which is the 19th time?")]),
  "cse331-w10-l23-p-pct.mean": num("13.8|13.80", [m("2", "median-mean", "That's the median. Add all twenty and divide.")]),
  "cse331-w10-l23-p-who.vmos": choice("we", [m("provider", "vm-os", "On a VM, we chose the operating system.")]),
  "cse331-w10-l23-p-who.vmpower": choice("provider", [m("we", "vm-power", "What does renting a VM hand to the provider?")]),
  "cse331-w10-l23-p-who.slsos": choice("provider", [m("we", "sls-os", "Serverless runs on an operating system we never manage.")]),
  "cse331-w10-l23-p-who.bug": choice("we", [m("provider", "sls-bug", "The function is our code.")]),
  "cse331-w10-l23-p-join.two": yesno("yes", no("Write out both for a and b.")),
  "cse331-w10-l23-p-join.none": yesno("no", yes("loop adds nothing for no messages. What does joined return?")),
  "cse331-w10-l23-p-join.refactor": yesno("no", yes("A refactoring must still meet the specification on every input, the empty book included.")),
  "cse331-w10-l23-trap-ci.p": trap("sometimes", { always: "releases/3 passed CI. What did its health check say?", never: "releases/1 passed both." }),
  "cse331-w10-l23-trap-health.p": trap("sometimes", { always: "A full disk still gets 200, and the claim can change a minute later.", never: "Usually a 200 does come before a saved post." }),
  "cse331-w10-l23-trap-p99.p": trap("sometimes", { always: "10 slow requests among 1,000: what is at rank 990?", never: "20 slow among 1,000: what is at rank 990?" }),
  "cse331-w10-l23-trap-copies.p": trap("sometimes", { always: "Copies that keep a map lost hello.", never: "Stateless copies kept every post sent one at a time." }),
};
(globalThis.WEEK ||= {}).keys = keys;
