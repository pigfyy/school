/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.ts reads them through
   window.WEEK.keys. checks/cse331/w09/verify.ts recomputes every key a run or a compile can decide and compares. For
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

export const keys: Keys = {
  /* ================================================================ Lecture 22 */
  "cse331-w9-l22-qc-guess": yesno("yes", no("Both orders are \"the messages posted so far\". Does the new version break any line of the manual?")),
  "cse331-w9-l22-qc-json": choice("throws", [
    m("shows", "page-shows", "v1's page has no code that shows an error. What does response.json() do with \"not found\"?"),
    m("reloads", "page-reloads", "The server can't change a page already loaded in a tab."),
  ]),
  "cse331-w9-l22-qc-gap": yesno("no", yes("The promise is about posts the server responded to. Did any server respond?")),
  "cse331-w9-l22-qc-count": yesno("yes", no("v1 promised nothing for that path. Is any old promise broken?")),
  "cse331-w9-l22-qc-empty": choice("no", [m("yes", "error-is-more", "v1 accepted an empty message. The new version refuses a request v1 allowed: what does that do to the precondition?")]),
  "cse331-w9-l22-qc-loginfirst": yesno("no", yes("v1 asked for no login. What would the old page's post get, with the check first?")),
  "cse331-w9-l22-qc-newtab": choice("410", [
    m("200", "v2-path", "new/'s paths start /api/books/, with no v2."),
    m("401", "login", "The tab sends ada's login. Which check comes first in contract/?"),
  ]),
  "cse331-w9-l22-qc-swap": choice("both", [m("ada", "still-lost", "Now cy is saved before the migration reads. What does it read?")]),
  "cse331-w9-l22-qc-rollback": yesno("no", yes("Her hello is in books/. Does v1 read books/?")),
  "cse331-w9-l22-qc-checkedv1": choice("msg", [
    m("all", "keeps-header", "Checked returns the lines after the first."),
    m("throws", "throws-v1", "The first line is exactly \"version 1\"."),
  ]),
  "cse331-w9-l22-qc-410": choice("gone", [
    m("auth", "401", "A missing login is 401."),
    m("json", "json", "The old page does parse it as JSON, and that's the problem. Why choose 410 anyway?"),
  ]),
  "cse331-w9-l22-p-stronger.count": yesno("yes", no("Does adding a path break any of version 1's promises?")),
  "cse331-w9-l22-p-stronger.login": yesno("no", yes("Version 1 asked for no login. What does an old client get now?")),
  "cse331-w9-l22-p-stronger.open": yesno("no", yes("Is \"only the tasks not yet done\" at least \"the tasks added so far\"?")),
  "cse331-w9-l22-p-stronger.empty": yesno("no", yes("Version 1 added an empty title. Does the new one ask more of that request?")),
  "cse331-w9-l22-p-hyrum.v1": choice("bob", [m("ada", "first-last", "latest takes the last element.")]),
  "cse331-w9-l22-p-hyrum.re": choice("ada", [m("bob", "same-order", "reorder's last element is a different message.")]),
  "cse331-w9-l22-p-hyrum.broke": yesno("no", yes("Both lists are the messages posted so far. Which promise did reorder break?")),
  "cse331-w9-l22-p-migrate.v2": choice("ab", [
    m("abc", "after-read", "The migration copied what the file held at line 3."),
    m("a", "before-bob", "bob's save comes before the read."),
  ]),
  "cse331-w9-l22-p-migrate.lost": choice("cy", [m("bob", "before-bob", "bob was saved before the read."), m("none", "nothing-lost", "v2 reads only v2.txt. Is every answered post in it?")]),
  "cse331-w9-l22-p-migrate.fix": choice("stop", [m("again", "window", "Each migration still reads while v1 can write after it.")]),
  "cse331-w9-l22-p-semver.add": choice("minor", [m("major", "add-major", "Does adding a request break an old promise?"), m("patch", "add-patch", "The specification changed: it promises more.")]),
  "cse331-w9-l22-p-semver.remove": choice("major", [m("minor", "remove-minor", "An old client still sends that request.")]),
  "cse331-w9-l22-p-semver.fix": choice("patch", [m("major", "fix-major", "The specification already said oldest first. Did it change?")]),
  "cse331-w9-l22-p-semver.newest": choice("major", [m("minor", "newest-minor", "\"Newest first\" contradicts \"oldest first\". Is that stronger?"), m("patch", "newest-patch", "The manual changed. A PATCH keeps the specification the same.")]),
  "cse331-w9-l22-trap-stronger.p": trap("sometimes", { always: "reorder/ met v1's manual. Did the old page keep working?", never: "The finished program kept v1's promises, and the old page worked." }),
  "cse331-w9-l22-trap-log.p": trap("never", { always: "Can an absence of requests prove a tab won't post later?", sometimes: "Is there any week of logs that proves it?" }),
  "cse331-w9-l22-trap-pages.p": trap("sometimes", { always: "A tab loaded before the change still sends it.", never: "With no old tab and no script, who would send it?" }),
  "cse331-w9-l22-trap-patch.p": trap("sometimes", { always: "A client that relied on the bug: Hyrum's Law.", never: "A client relying only on the specification is safe." }),

  /* ================================================================ Section 8 */
  "cse331-w9-s8-qc-guess": yesno("no", yes("goFishGames might be a List<Game>. Is every Game a GoFish?")),
  "cse331-w9-s8-qc-assign": choice("gofish", [
    m("game", "extends-up", "? extends CardGame: CardGame or a subtype of it. Is Game one?"),
    m("video", "sibling", "Is VideoGame a CardGame?"),
  ]),
  "cse331-w9-s8-qc-param": choice("super", [
    m("extends", "add-extends", "games might really be a List<VideoGame>. Can a GoFish go in it?"),
    m("game", "exact-game", "Is a List<GoFish> a List<Game>?"),
  ]),
  "cse331-w9-s8-qc-tt": yesno("yes", no("T1 and T2 are separate, so nothing ties the two lists together, just like two ?s.")),
  "cse331-w9-s8-qc-first": choice("t", [
    m("obj", "object-result", "It compiles. What type does the caller get back, and does it fit in a String variable?"),
    m("q", "bare-q", "A ? can stand only inside angle brackets, never as a whole type."),
  ]),
  "cse331-w9-s8-qc-order": choice("spec", [
    m("code", "fix-code", "max did what it was written to do. For a set of any T, what does \"largest\" mean unless the spec says?"),
    m("client", "blame-client", "Where would the client read that max compares with compareTo? The spec says only \"largest\"."),
  ]),
  "cse331-w9-s8-qc-point": choice("no", [m("yes", "bound-on-max", "The bound is on the class, not on max. Is a Point a Comparable<Point>?")]),
  "cse331-w9-s8-p-zoo.a": yesno("yes", no("Whatever dogs really holds, its elements are Dogs.")),
  "cse331-w9-s8-p-zoo.b": yesno("no", yes("dogs might be a List of some other subtype of Dog. What may go into a ? extends list?")),
  "cse331-w9-s8-p-zoo.c": yesno("yes", no("homes holds Dog or something above it. Is a Puppy a Dog?")),
  "cse331-w9-s8-p-zoo.d": yesno("no", yes("homes might be a List<Object>. What does get give, as far as javac knows?")),
  "cse331-w9-s8-p-zoo.e": yesno("yes", no("Is Animal Dog or a supertype of Dog?")),
  "cse331-w9-s8-p-kennel.type": choice("extends", [
    m("exact", "exact-dog", "Is a List<Puppy> a List<Dog>?"),
    m("super", "super-dog", "Does a List<Puppy> fit ? super Dog? And what comes out of such a list?"),
  ]),
  "cse331-w9-s8-p-kennel.add": yesno("no", yes("dogs might be a list of some other subtype of Dog. What may go into a ? extends list?")),
  "cse331-w9-s8-p-sum.exact": yesno("no", yes("Is a List<Integer> a List<Number>?")),
  "cse331-w9-s8-p-sum.wide": yesno("yes", no("Integer extends Number.")),
  "cse331-w9-s8-p-sum.which": choice("wide", [m("exact", "narrow-strong", "Which one accepts more calls?"), m("neither", "incomparable", "Does wide accept every call exact does?")]),
  "cse331-w9-s8-p-addall.tight": yesno("no", yes("ints needs T = Integer and nums needs T = Number. Can one T be both?")),
  "cse331-w9-s8-p-addall.loose": yesno("yes", no("Try T = Integer. Is ints a list of a subtype of Integer, and nums a list of a supertype?")),
  "cse331-w9-s8-p-addall.which": choice("loose", [m("tight", "tight-strong", "Which one accepts more calls, for the same copying?"), m("neither", "incomparable", "Is there a call tight accepts and loose refuses?")]),
  "cse331-w9-s8-p-bound.ints": yesno("yes", no("12 and 9 are Integers. Is Integer a Comparable<Integer>?")),
  "cse331-w9-s8-p-bound.mixed": yesno("no", yes("One T must fit both arguments, and be Comparable to itself.")),
  "cse331-w9-s8-p-bound.nobound": yesno("no", yes("Without a bound, which methods does javac know a T has?")),
  "cse331-w9-s8-p-bound.wild": yesno("no", yes("Each ? is its own unknown type. Does a's compareTo take whatever b is?")),
  "cse331-w9-s8-p-stack.push": yesno("yes", no("x is the element being pushed.")),
  "cse331-w9-s8-p-stack.pop": yesno("yes", no("pop returns an element.")),
  "cse331-w9-s8-p-stack.size": yesno("no", yes("size is a count, whatever the elements are.")),
  "cse331-w9-s8-p-stack.depth": yesno("no", yes("depth is a position on the stack, not an element.")),
  "cse331-w9-s8-p-stack.peek": yesno("yes", no("peekAt returns an element of the stack.")),
  "cse331-w9-s8-p-spec.what": yesno("no", yes("Are the elements still integers?")),
  "cse331-w9-s8-p-spec.size": yesno("yes", no("Is the number of elements a different thing for a set of Strings?")),
  "cse331-w9-s8-p-spec.requires": yesno("yes", no("Does an empty set of Strings have a largest element to return?")),
  "cse331-w9-s8-p-spec.largest": yesno("no", yes("Is the result an integer? And largest by what order?")),
  "cse331-w9-s8-trap-add.p": trap("never", { always: "The list might really be a List<Double>.", sometimes: "Even when it really is a List<Integer>, what does javac allow?" }),
  "cse331-w9-s8-trap-get.p": trap("never", { always: "The list might be a List<Object>.", sometimes: "Even when xs really holds Integers, what is get's declared type?" }),
  "cse331-w9-s8-trap-t.p": trap("sometimes", { always: "With a single ?, do List<?> and <T> List<T> accept different calls?", never: "Two ?s, one T: can a List<String> and a List<Integer> still go in together?" }),
  "cse331-w9-s8-trap-bound.p": trap("always", { sometimes: "Every T is a B.", never: "That's what a bound is for." }),
};
(globalThis.WEEK ||= {}).keys = keys;
