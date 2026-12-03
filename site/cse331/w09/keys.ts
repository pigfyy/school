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
  "cse331-w9-l22-qc-guess-order": choice("breaks", [
    m("safe", "safe-by-spec", "Every promise is kept. Does that cover a page that relies on something the manual never says?"),
    m("promise", "order-promised", "Both orders are \"the messages posted so far\". Which line of the manual does version 2 break?"),
  ]),
  "cse331-w9-l22-qc-oldlogin": choice("no", [m("yes", "name-is-enough", "The function's name is the same. What does v2 now ask of every call, and does her tab's call have it?")]),
  "cse331-w9-l22-qc-notfound": choice("script", [
    m("spec", "body-promised", "Which words of the spec name the body's text?"),
    m("none", "spec-protects", "The spec is kept. Does the script rely only on the spec?"),
  ]),
  "cse331-w9-l22-qc-quietlog": choice("yes", [m("no", "log-proves", "The log covers the last 30 days. What does it say about a tab that is open now and calls tomorrow?")]),
  "cse331-w9-l22-qc-migorder": choice("stop", [m("first", "migrate-first", "After the migration has read book.txt, is v1 still answering posts?")]),
  "cse331-w9-l22-qc-optional": choice("minor", [m("major", "param-major", "An old call passes no limit. What does it get back now, and is that less than before?")]),
  "cse331-w9-l22-qc-empty": choice("no", [m("yes", "error-is-more", "Version 1 accepted an empty message. Version 2 refuses a request version 1 allowed: what does that do to the precondition?")]),
  "cse331-w9-l22-qc-requirement": choice("yes", [m("no", "whole-manual", "True of the whole manual. But which requests does this script rely on?")]),
  "cse331-w9-l22-qc-midversion": choice("keep", [
    m("brief", "brief-version", "Bob's tab loaded during that hour. Does the length of the hour change what his tab sends?"),
    m("old", "which-old", "Which old version's requests? Bob's tab sends version 2's path."),
  ]),
  "cse331-w9-l22-qc-whosebook": choice("v2", [
    m("none", "kept-is-enough", "Who typed \"ada\"? Version 1 never checked."),
    m("saved", "v1-promise", "The message is still kept. What does its new signature claim?"),
  ]),
  "cse331-w9-l22-qc-unversioned": choice("old", [
    m("nothing", "bare-404", "Every page since version 2 sends /api/v2/. So which pages send a path without it?"),
    m("login", "path-login", "The path says nothing about a login. What does a missing v2 say?"),
  ]),
  "cse331-w9-l22-qc-firstrelease": choice("own", [
    m("page", "change-old-page", "The browser loaded version 1's page code once. Can a server change it now?"),
    m("reader", "change-old-reader", "A rollback runs version 1's code as it was released. Does that code check anything?"),
  ]),
  "cse331-w9-l22-p-gap.first": choice("fetch", [m("json", "json-first", "With no server listening, is there an answer for response.json() to read?"), m("show", "show-first", "Does any server answer between the stop and the start?")]),
  "cse331-w9-l22-p-gap.second": choice("json", [m("fetch", "404-throws", "fetch throws only when no server answers. Version 2 answers, with 404."), m("show", "404-json", "Is \"not found\" JSON?")]),
  "cse331-w9-l22-p-gap.fix": choice("reload", [m("wait", "wait-works", "Every click runs the same old page, which sends the same request."), m("never", "lost-forever", "What would the tab run after a reload?")]),
  "cse331-w9-l22-p-stronger.count": yesno("yes", no("Does adding a path break any of version 1's promises?")),
  "cse331-w9-l22-p-stronger.login": yesno("no", yes("Version 1 asked for no login. What does an old client get now?")),
  "cse331-w9-l22-p-stronger.open": yesno("no", yes("Is \"only the tasks not yet done\" at least \"the tasks added so far\"?")),
  "cse331-w9-l22-p-timestamp.same": yesno("yes", no("The manual says \"the messages posted so far, as JSON\". Which part of that does version 2 break?")),
  "cse331-w9-l22-p-timestamp.v2": choice("false", [m("true", "contains-prefix", "contains compares whole elements with equals. Is v2's element exactly \"ada: hello\"?")]),
  "cse331-w9-l22-p-timestamp.why": choice("form", [
    m("broke", "promise-broken", "Find the promise in the manual's one line that version 2 breaks."),
    m("bug", "always-wrong", "On version 1's answer, the script worked."),
  ]),
  "cse331-w9-l22-p-rename.a": choice("stronger", [m("not", "a-not", "Which request did the old server answer that release A doesn't?")]),
  "cse331-w9-l22-p-rename.c": choice("not", [m("stronger", "c-stronger", "Release A answered /api/tasks. Does release C?")]),
  "cse331-w9-l22-p-rename.breaks": choice("old", [
    m("none", "no-old-tabs", "A tab loaded before release A and never reloaded: what does it send?"),
    m("all", "all-tabs", "A tab loaded after release A sends /api/v2/tasks. Does release C answer it?"),
  ]),
  "cse331-w9-l22-p-rollback.v2": choice("both", [m("none", "clear-first", "clear() runs after the loop has copied each message.")]),
  "cse331-w9-l22-p-rollback.back": choice("none", [m("both", "v1-reads-v2", "v1 reads only bookTxt. What did clear() leave in it?")]),
  "cse331-w9-l22-p-rollback.fix": choice("keep", [m("later", "later-ok", "v2 could still go wrong after it has started. What would a rollback find then?")]),
  "cse331-w9-l22-p-semver.add": choice("minor", [m("major", "add-major", "Does adding a request break an old promise?"), m("patch", "add-patch", "The specification changed: it promises more.")]),
  "cse331-w9-l22-p-semver.remove": choice("major", [m("minor", "remove-minor", "An old client still sends that request.")]),
  "cse331-w9-l22-p-semver.fix": choice("patch", [m("major", "fix-major", "The specification already said oldest first. Did it change?")]),
  "cse331-w9-l22-p-semver.newest": choice("major", [m("minor", "newest-minor", "\"Newest first\" contradicts \"oldest first\". Is that stronger?"), m("patch", "newest-patch", "The manual changed. A PATCH keeps the specification the same.")]),
  "cse331-w9-l22-trap-stronger.p": trap("sometimes", { always: "A page that relies on the order of a list nobody promised: does it keep working?", never: "A client that relies only on the old specification is safe." }),
  "cse331-w9-l22-trap-log.p": trap("never", { always: "Can an absence of requests prove a tab won't post later?", sometimes: "Is there any week of logs that proves it?" }),
  "cse331-w9-l22-trap-pages.p": trap("sometimes", { always: "A tab loaded before the change still sends it.", never: "With no old tab and no script, who would send it?" }),
  "cse331-w9-l22-trap-patch.p": trap("sometimes", { always: "A client that relied on the bug: Hyrum's Law.", never: "A client relying only on the specification is safe." }),
  "cse331-w9-l22-trap-migrate.p": trap("sometimes", { always: "What if nobody posts between the migration's read and the old version's stop?", never: "What if the old version answers a post right after the migration reads its file?" }),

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
