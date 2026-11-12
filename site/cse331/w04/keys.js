/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.js reads them through
   window.WEEK.keys. checks/cse331/w04/verify.mjs recomputes every computed key from real runs (Guestbook.java over
   HTTP, the queue classes and their changed copies) or by brute force, and compares. For multiple choice and
   data-options parts, `answer` is the correct option's id. Feedback names the likely wrong idea and never gives the
   answer. The exact grader reads feedback from miscon (value -> tag) and messages (tag -> text); every other type reads
   misconceptions. verify.mjs grades every listed wrong answer and checks its message shows. */
(function (root) {
  "use strict";
  const m = (when, kind, message) => ({ when, kind, message });
  const choice = (answer, misconceptions = []) => ({ type: "choice", answer, misconceptions });
  const yesno = (answer, misconceptions = []) => ({ type: "yesno", answer, misconceptions });
  const int = (answer, misconceptions = []) => ({ type: "int", answer, misconceptions });
  const output = (answer, misconceptions = []) => ({ type: "output", answer, misconceptions });
  const text = (answer, misconceptions = []) => ({ type: "text", answer, misconceptions });
  const exact = (answer, miscon = {}, messages = {}) => ({ type: "exact", answer, miscon, messages });
  const SPACE = "A space inside a value becomes +.";

  root.WEEK = root.WEEK || {};
  root.WEEK.keys = {
    /* ================================================================ Lecture 9 */
    "cse331-w4-l9-qc-stale": yesno("no", [m("yes", "window-live", "A window shows the page that last came back to it. Has the first window sent a request since Bob posted?")]),
    "cse331-w4-l9-qc-caller": choice("none", [
      m("28", "method-ref", "Line 28 has Guestbook::handle with no parentheses: it hands the method over as a value without running it."),
      m("29", "start-calls", "Line 29 starts the server and returns right away, before any request has come."),
    ]),
    "cse331-w4-l9-qc-length2": exact("221", { 220: "newline", 194: "from-empty", 195: "from-empty" }, {
      newline: "Count the newline at the end of Bob's line too.",
      "from-empty": "The page already holds Ada's line. Start from the 204-byte page, not the empty one.",
    }),
    "cse331-w4-l9-qc-bytes": choice("multibyte", [
      m("nostring", "string-unsendable", "Line 58 sends a number, the length. The question is which count that number must be."),
      m("faster", "speed", "Speed isn't the reason: the two counts can differ."),
    ]),
    "cse331-w4-l9-qc-encode": output("name=Bob&message=hi+there", [
      m("name=Bob&message=hi there", "space", SPACE),
      m("name=Bob message=hi+there|name=Bob,message=hi+there", "joiner", "The fields are joined by &."),
      m("Bob&hi+there", "no-names", "Each field is its name, =, and the value."),
    ]),
    "cse331-w4-l9-qc-crawler": yesno("no", [m("yes", "get-adds", "Line 46 checks the request's method. Which method does following a link send?")]),
    "cse331-w4-l9-qc-escape": output("<li>Eve: 1 &lt; 2</li>", [
      m("<li>Eve: 1 < 2</li>", "unescaped", "This copy calls escape on line 85. What does escape do to a <?"),
      m("<li>1 &lt; 2</li>", "unsigned", "The book stores the message signed with the name, and the page lists what the book holds."),
      m("<li>Eve: 1 &amp;lt; 2</li>", "double", "& is replaced first, while the message has no &. The &lt; is written after that."),
    ]),

    "cse331-w4-l9-p-refresh.log": output("POST /", [m("GET /", "refresh-get", "Refresh repeats the request the page on screen came from. Which request brought that page?")]),
    "cse331-w4-l9-p-refresh.times": int("2", [m("1", "once", "Line 50 runs on every POST, the repeated one too.")]),
    "cse331-w4-l9-p-refresh.get": yesno("no", [m("yes", "get-adds", "On a GET, line 46's condition is false.")]),
    "cse331-w4-l9-p-encode.body": output("name=Bob&message=hi+%26+bye", [
      m("name=Bob&message=hi+&+bye", "raw-amp", "An & inside the value would look like the start of a third field. It has to be encoded."),
      m("name=Bob&message=hi %26 bye", "space", SPACE),
    ]),
    "cse331-w4-l9-p-encode.stored": output("Bob: hi & bye", [
      m("Bob: hi+%26+bye", "undecoded", "parseForm decodes each value before add sees it."),
      m("hi & bye", "unsigned", "add signs the message with the name."),
    ]),
    "cse331-w4-l9-qc-search": choice("get", [m("post", "post-search", "Nothing on the server changes. And a search is worth bookmarking and sharing.")]),
    "cse331-w4-l9-p-missing.adds": output("null: hi", [
      m("hi|: hi", "no-null", "add joins its two arguments with \": \". What does get return for the missing name?"),
    ]),
    "cse331-w4-l9-p-missing.bytes": exact("178", { 188: "added", 192: "added" }, { added: "In the copy, does an empty body have both fields? Then does the book change?" }),
    "cse331-w4-l9-p-escape.line": output("<li>Eve: &lt;b&gt;hello&lt;/b&gt;</li>", [
      m("<li>Eve: <b>hello</b></li>", "unescaped", "Line 85 now calls escape on the message."),
      m("<li>&lt;b&gt;hello&lt;/b&gt;</li>", "unsigned", "The book stores the message signed with the name."),
    ]),
    "cse331-w4-l9-p-escape.late": output("&amp;lt;", [m("&lt;", "first-only", "The last replace changes every & in the text, the one the first replace just wrote too.")]),
    "cse331-w4-l9-qc-noresponse": choice("percent", [
      m("empty", "empty-closes", "An empty body has no % at all. It gets the page, with null: null added."),
      m("tag", "tag-closes", "%3C and %3E are each % and two hexadecimal digits: a correct encoding."),
    ]),

    /* ================================================================ Section 3 */
    "cse331-w4-s3-qc-swap": yesno("no", [m("yes", "swap-works", "Run it from x = 1, y = 2. What is x after the first line? Then what does the second line copy?")]),
    "cse331-w4-s3-qc-invert": choice("plus", [
      m("minus", "same-direction", "That subtracts 4 again. The line took 4 away, so the old x is the new x plus 4."),
      m("same", "unchanged", "x changed: x > 3 was a fact about the old x."),
    ]),
    "cse331-w4-s3-qc-wp": exact("7", { 13: "added" }, { added: "Solve x + 3 < 10 for x: take 3 from both sides." }),
    "cse331-w4-s3-p-warmup.if": yesno("yes", [m("no", "if-branch", "With x >= 10, which branch runs?")]),
    "cse331-w4-s3-p-warmup.swap": yesno("yes", [m("no", "swap", "Follow it with x = a and y = b: after the first line x is a + b.")]),
    "cse331-w4-s3-p-warmup.loop": yesno("yes", [m("no", "loop", "Try n = 0 and n = 2: where does i stop?")]),
    "cse331-w4-s3-p-warmup.abs": yesno("no", [m("yes", "abs-edge", "Try the smallest x the claim before allows.")]),
    "cse331-w4-s3-p-warmup.witness": exact("0", { "-1": "excluded" }, { excluded: "x = -1 makes x + 1 = 0, which the claim before rules out." }),
    "cse331-w4-s3-p-forward.one": choice("keep", [
      m("only", "dropped", "Keep every fact: y > 5 and z > 2 are still true after line 1."),
      m("z", "dropped", "Keep every fact: z > 2 is still true after line 1."),
    ]),
    "cse331-w4-s3-p-forward.two": choice("undo", [
      m("old", "kept-old", "y changed, so every fact about y was about the old y."),
      m("wrong", "wrong-way", "The line took 5 away, so the old y is the new y plus 5."),
    ]),
    "cse331-w4-s3-p-forward.three": choice("undo", [
      m("times", "wrong-way", "The line multiplied z by y, so the old z is the new z divided by y."),
      m("drop", "dropped", "Keep every fact, and undo the line in the one about z."),
    ]),
    "cse331-w4-s3-p-forward.implies": yesno("yes", [m("no", "implies", "Simplify first: y > 0, z > 2 * y, and x = 4 * y + 17. Then compare x with 2 * z + 20.")]),
    "cse331-w4-s3-p-backward.three": choice("sub", [
      m("same", "no-sub", "Line 3 sets a. Put what a becomes in place of a."),
      m("minus", "wrong-expr", "a becomes b + 1."),
    ]),
    "cse331-w4-s3-p-backward.two": choice("sub", [
      m("plus", "wrong-way", "Line 2 sets c to c - 1. Put c - 1 for c; don't undo the line."),
      m("same", "no-sub", "Line 2 changes c, so substitute."),
    ]),
    "cse331-w4-s3-p-backward.bound": exact("-2", { 2: "sign", 0: "dropped" }, {
      sign: "2 * c + 1 >= c - 1: take c from both sides, then 1. Watch the sign.",
      dropped: "Keep both constants: 2 * c + 1 >= c - 1.",
    }),
    "cse331-w4-s3-p-if.top": choice("and", [
      m("or", "true-branch", "That is the true branch's start. The false branch runs when the condition is false."),
      m("none", "no-cond", "Add what the run learned on the way in: the condition was false."),
    ]),
    "cse331-w4-s3-p-if.b": choice("right", [
      m("lost", "dropped", "Keep the facts from the top of the branch."),
      m("flip", "true-branch", "In the false branch, the condition was false."),
    ]),
    "cse331-w4-s3-p-if.run": exact("3", { 5: "took-true" }, { "took-true": "Is 3 + 5 <= 6? That decides the branch." }),
    "cse331-w4-s3-p-if.min": choice("min", [
      m("max", "max", "In A, s + d <= len means d <= len - s, and w = d."),
      m("d", "always-d", "In B, w = len - s."),
    ]),
    "cse331-w4-s3-p-loop.entry": choice("all", [
      m("drop", "dropped", "Keep every fact from the claim before."),
      m("inv", "inv", "That is I, which the entry check must show. The claim after line 2 is what the code gives."),
    ]),
    "cse331-w4-s3-p-loop.holds": yesno("yes", [m("no", "entry", "Put x = x0 and y = 0 into I: what is x0 - 10 * 0?")]),
    "cse331-w4-s3-p-loop.exit": choice("right", [
      m("cond", "cond", "The loop ends when the condition x >= 10 is false."),
      m("only", "dropped", "The invariant still holds after the loop."),
    ]),
    "cse331-w4-s3-p-loop.y": exact("4", { 5: "one-more", 3: "one-less" }, { "one-more": "The loop stops as soon as x < 10.", "one-less": "Count the passes: 47, 37, 27, 17, then x is below 10." }),
    "cse331-w4-s3-p-loop.x": exact("7", { "-3": "one-more", 17: "one-less" }, { "one-more": "The loop stops as soon as x < 10.", "one-less": "17 >= 10, so the loop goes around once more." }),
    "cse331-w4-s3-qc-where-inv": choice("inside", [
      m("after", "checks", "The invariant must hold at every condition check, the last one too."),
      m("before", "checks", "The invariant must hold at every condition check, the first one too."),
    ]),

    /* ================================================================ Lecture 10 */
    "cse331-w4-l10-qc-waiting": output("[bob, ada]", [
      m("[ada, bob, ada]|[ada, bob]", "no-leave", "next served ada: she left the queue."),
      m("[bob]", "no-rejoin", "ada isn't waiting after next, so join adds her again, at the back."),
    ]),
    "cse331-w4-l10-qc-instanceof": yesno("no", [m("yes", "arraylist-promised", "Which words of HelpQueue's specification say ArrayList?")]),
    "cse331-w4-l10-qc-officeline": yesno("no", [m("yes", "runtime-type", "The compiler checks against the declared type, HelpQueue. Does it have a field named queue?")]),
    "cse331-w4-l10-qc-third": yesno("yes", [m("no", "third-strict", "The third reading limits what the client may do. Can the client read a copy?")]),
    "cse331-w4-l10-p-back.served": yesno("yes", [m("no", "order", "With ada and bob waiting, which one does the copy's next remove?")]),
    "cse331-w4-l10-p-back.got": text("bob", [m("ada", "expected", "ada is the expected value. The second brackets hold what next returned.")]),
    "cse331-w4-l10-p-back.back": yesno("no", [m("yes", "one-student", "With one student waiting, which element is last?")]),
    "cse331-w4-l10-p-nocheck.twice": yesno("yes", [m("no", "throws", "Without lines 14 to 16, does the second join throw?")]),
    "cse331-w4-l10-p-nocheck.copy": yesno("no", [m("yes", "copy", "That test joins one student, once. Does the check matter?")]),
    "cse331-w4-l10-p-view.reading": choice("read", [
      m("new", "view-new", "A view stores nothing itself: it reads each element from queue."),
      m("own", "view-shared", "A change to the view throws instead of reaching the queue."),
    ]),
    "cse331-w4-l10-p-view.spec": yesno("no", [m("yes", "view-new", "Is a view a new list?")]),
    "cse331-w4-l10-p-view.copy": yesno("yes", [m("no", "view-pass", "What does copy.add(\"eve\") do on a view?")]),
    "cse331-w4-l10-p-front.spec": { type: "self" },
    "cse331-w4-l10-p-front.modifies": yesno("no", [m("yes", "modifies", "Does front change which students are waiting?")]),
    "cse331-w4-l10-qc-linkedmsg": yesno("yes", [m("no", "message", "Compare the expected words with the message LinkedQueue builds.")]),

    /* ================================================================ Lecture 11 */
    "cse331-w4-l11-qc-size": exact("2", { 1: "list" }, { list: "size counts the set, not the list. What does the set hold after next?" }),
    "cse331-w4-l11-qc-where": choice("start", [
      m("end", "end", "waiting changes nothing, so it can't make the RI false. Its check guards against something that happened before the call."),
      m("both", "end", "waiting changes nothing, so a check at its end would find what the check at its start found."),
    ]),
    "cse331-w4-l11-qc-af": text("bob, eve|bob,eve|bob eve", [m("eve, bob|eve,bob|eve bob", "inbox-first", "Lines 21 and 22 read the outbox first, last to first, then the inbox.")]),
    "cse331-w4-l11-qc-assume": choice("ri", [
      m("post", "post", "The postcondition is what the method must make true, not what it starts with."),
      m("nothing", "nothing", "The constructor made the RI true, and every earlier call left it true."),
    ]),
    "cse331-w4-l11-qc-string": yesno("no", [m("yes", "string", "Exposure needs a reference the client can change the fields through.")]),
    "cse331-w4-l11-p-join.false": int("55", [m("56", "after-56", "After line 56 both fields hold the student. Which line adds to one field only?")]),
    "cse331-w4-l11-p-join.true": int("56", [m("57", "checkrep", "checkRep changes no field. Which line makes the two fields agree?")]),
    "cse331-w4-l11-p-join.seen": yesno("no", [m("yes", "seen", "Which runs first, line 56 or line 57?")]),
    "cse331-w4-l11-p-setfirst.false": int("65", [m("66", "after-66", "After line 66 both fields have lost the front.")]),
    "cse331-w4-l11-p-setfirst.throws": yesno("no", [m("yes", "throws", "When line 67 runs, do the two fields agree again?")]),
    "cse331-w4-l11-p-setfirst.correct": yesno("yes", [m("no", "middle", "The rule puts the RI before the body and after it. Does it ask anything of the middle?")]),
    "cse331-w4-l11-p-linked.after": choice("both", [
      m("chain", "chain", "next only unhooked the front. Is any node in the chain twice?"),
      m("none", "none", "After next, front is null. Where does back point?"),
    ]),
    "cse331-w4-l11-p-linked.waiting": output("[]", [m("[ada]", "reachable", "waiting walks the chain from front. Where does front point?")]),
    "cse331-w4-l11-p-refill.out78": output("[kim, bob]", [m("[bob, kim]", "not-reversed", "The loop copies the inbox from its last student to its first.")]),
    "cse331-w4-l11-p-refill.ret": text("bob", [m("kim", "first-of-outbox", "Line 80 takes the outbox's last student.")]),
    "cse331-w4-l11-p-refill.af": text("kim", [m("bob", "served", "bob was served."), m("kim, bob|bob, kim", "both", "One student was served.")]),
    "cse331-w4-l11-p-reverse.af": choice("last", [m("first", "front-first", "Back first means the list's last element is the front.")]),
    "cse331-w4-l11-p-reverse.ri": choice("norepeat", [
      m("sorted", "order", "The order of the list is the queue's order; the RI can't fix it."),
      m("none", "none", "What queue would [ada, bob, ada] stand for?"),
    ]),
    "cse331-w4-l11-p-reverse.next": choice("last", [m("first", "front", "By the AF, which end of the list is the front of the queue?")]),
    "cse331-w4-l11-qc-many": exact("3", { 2: "two", 1: "one" }, { two: "The outbox can hold none, one, or both of the front students.", one: "Several values of the fields can stand for one queue." }),
    "cse331-w4-l11-p-own.fails": yesno("yes", [m("no", "own", "copy and the field are one list now. What does copy.add(\"eve\") change?")]),
    "cse331-w4-l11-p-own.how": choice("ise", [
      m("assert", "assert", "Before assertEquals can compare, the second waiting() runs. What does it call first?"),
      m("uoe", "uoe", "The field is an ArrayList, so add works on it."),
    ]),
  };
})(typeof self !== "undefined" ? self : this);
