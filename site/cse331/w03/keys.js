/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.js reads them through
   window.WEEK.keys. checks/cse331/w03/verify.mjs recomputes every computed key from real runs (Calculator.java and
   W03.java) or by brute force over small state spaces, and compares. For multiple choice and data-options parts,
   `answer` is the correct option's id. Feedback names the likely wrong idea and never gives the answer. The exact and
   range graders read feedback from miscon (value -> tag) and messages (tag -> text); every other type reads
   misconceptions. verify.mjs grades every listed wrong answer and checks the message shows. */
(function (root) {
  "use strict";
  const m = (when, kind, message) => ({ when, kind, message });
  const choice = (answer, misconceptions = []) => ({ type: "choice", answer, misconceptions });
  const yesno = (answer, misconceptions = []) => ({ type: "yesno", answer, misconceptions });
  const int = (answer, misconceptions = []) => ({ type: "int", answer, misconceptions });
  const output = (answer, misconceptions = []) => ({ type: "output", answer, misconceptions });
  const LEFT = "The number second from the top goes on the left of the operator.";

  root.WEEK = root.WEEK || {};
  root.WEEK.keys = {
    /* ================================================================ Lecture 6 */
    "cse331-w3-l6-qc-minus-order": output("[5]", [m("[-5]", "right-on-left", LEFT), m("5", "no-brackets", "p prints the whole stack, bottom first, the way the runs above show it."), m("72", "one-number", "Spaces split the line into words: 7 and 2 are two separate numbers. Then what does - do to them?"), m("[72]", "one-number", "Spaces split the line into words: 7 and 2 are two separate numbers. Then what does - do to them?"), m("[7 2]", "skipped-op", "That is the stack before -. The - takes the top two off and puts one number back.")]),
    "cse331-w3-l6-qc-parseint": choice("exception"),
    "cse331-w3-l6-qc-declared": yesno("yes", [m("no", "must-catch", "The compiler asks every caller to catch it or declare it. Which of the two did this copy do?")]),
    "cse331-w3-l6-qc-bloch": choice("checked"),

    "cse331-w3-l6-p-runs.minus": output("[4]", [m("[-4]", "right-on-left", LEFT), m("4", "no-brackets", "p prints the whole stack in brackets, bottom first."), m("[5 1]", "skipped-op", "That is the stack before -. The - takes the top two off and puts one number back.")]),
    "cse331-w3-l6-p-runs.divide": output("[2]", [m("[0]", "right-on-left", LEFT), m("[2.6666666666666665]|[2.67]|[3]", "real-division", "The calculator works in int: / drops the fraction (rounds toward zero)."), m("2", "no-brackets", "p prints the whole stack in brackets, bottom first.")]),
    "cse331-w3-l6-p-runs.zero": output("[4 0]", [m("[]|[4]", "lost-operands", "divide pops both numbers, finds the zero, and then what does it do before it throws?")]),
    "cse331-w3-l6-p-runs.pop": output("error: stack is empty", [
      m("null", "null-printed", "main checks pop's answer for null before it prints."),
      m("3|4", "count-dots", "Count the dots: each one takes a number off. How many numbers are left for the last one?"),
    ]),
    "cse331-w3-l6-p-ways.pop": choice("special", [m("wrapper", "integer-is-wrapper", "Integer can hold null, but it isn't a box you have to open: null itself is the answer here.")]),
    "cse331-w3-l6-p-ways.add": choice("flag", [m("special", "boolean-special", "add has no answer to give besides yes or no. A special value stands in for a real answer.")]),
    "cse331-w3-l6-p-ways.top": choice("wrapper"),
    "cse331-w3-l6-p-ways.multiply": choice("pre", [m("exc", "assumed-throw", "multiply checks nothing. What does @requires make the caller do?")]),
    "cse331-w3-l6-p-ways.subtract": choice("checked", [m("exc", "unchecked", "Look at subtract's signature. Which kind of exception has to be declared there?")]),
    "cse331-w3-l6-qc-minus-one": yesno("no", [m("yes", "minus-one-free", "Push −1 and ask for the top. Could the caller tell that answer from an empty stack?")]),
    "cse331-w3-l6-p-forget.flag": choice("silent", [m("trace", "flag-throws", "add doesn't throw: it returns false and leaves the stack alone.")]),
    "cse331-w3-l6-p-forget.null": choice("null", [m("trace", "npe", "The answer is kept in an Integer, which can hold null. What does println do with null?")]),
    "cse331-w3-l6-p-forget.divide": choice("trace", [m("compile", "divide-checked", "TooFewOperandsException extends RuntimeException. Does the compiler make callers catch that kind?")]),
    "cse331-w3-l6-p-forget.subtract": choice("compile", [m("trace", "subtract-unchecked", "StackException extends Exception, not RuntimeException. What does the compiler ask of every caller?")]),
    "cse331-w3-l6-p-checked.as-is": yesno("no", [m("yes", "throws-enough", "store declares the exception, but caller is a caller too. Does it catch or declare?")]),
    "cse331-w3-l6-p-checked.runtime": yesno("yes", [m("no", "clause-forces", "A throws clause naming an unchecked exception asks nothing of callers.")]),
    "cse331-w3-l6-p-pop-exception.type": { type: "text", answer: "int", misconceptions: [m("Integer", "keeps-integer", "Integer was there only so pop could return null. Does it still need to?")] },
    "cse331-w3-l6-p-pop-exception.tag": { type: "text", answer: "@throws|throws", misconceptions: [m("@requires|requires", "precondition", "A precondition would let pop do anything on an empty stack. Which tag promises the exception?")] },
    "cse331-w3-l6-p-pop-exception.main": { type: "self" },
    "cse331-w3-l6-p-overflow.way": choice("exc", [m("flag", "flag-again", "false already means too few numbers. Could the caller tell the two failures apart?"), m("pre", "pre-overflow", "Checking whether a sum fits costs about as much as computing it.")]),
    "cse331-w3-l6-p-overflow.left": output("[]", [
      m("[2147483647 1]", "pushed-back", "addExact throws after both pops. Does anything push them back?"),
      m("[-2147483648]", "still-wraps", "addExact throws instead of wrapping."),
    ]),
    "cse331-w3-l6-qc-stream": choice("stderr"),

    /* ================================================================ Section 2 */
    "cse331-w3-s2-qc-exhaustive-boolean": int("2", [m("1", "one-test", "Exhaustive means every possible input. How many values does a boolean have?")]),
    "cse331-w3-s2-qc-first-call": int("0", [m("1", "runs-once", "With n = 0, is 0 < 0 true when the loop first checks?")]),
    "cse331-w3-s2-qc-parse-args": yesno("yes", [m("no", "needs-command-line", "Its input is a String[] parameter. Where can a test get one?")]),

    "cse331-w3-s2-p-arraysum.multi": { type: "exact", answer: "5", miscon: { 7: "dropped-negative" }, messages: { "dropped-negative": "One element is negative." } },
    "cse331-w3-s2-p-arraysum.exhaustive": yesno("no", [m("yes", "few-inputs", "Exhaustive testing needs only a few possible inputs. How many int arrays are there?")]),
    "cse331-w3-s2-p-arraysum.empty": choice("fail", [m("pass", "empty-ok", "What does arr[0] do on an empty array?")]),
    "cse331-w3-s2-p-arraysum.single": choice("fail", [m("pass", "single-ok", "The loop also adds arr[0]. How many times is the 5 counted?")]),
    "cse331-w3-s2-p-arraysum.many": choice("pass", [m("fail", "many-fails", "What is arr[0] in this array, and what does counting it twice add?")]),
    "cse331-w3-s2-p-coverage.first": int("0"),
    "cse331-w3-s2-p-coverage.second-branch": choice("false", [m("true", "not-equal", "The condition is a[r] != x. Is a[0] = 1 different from x = 1?")]),
    "cse331-w3-s2-p-coverage.second": int("0", [m("1", "kept-x", "a[0] is the x being removed, so it isn't kept.")]),
    "cse331-w3-s2-p-coverage.third": int("1", [m("2", "count-n", "How many of a[0] and a[1] are not 1?")]),
    "cse331-w3-s2-p-overspec.k": int("1", [m("0|3", "k-range", "k counts the copies of x = 1 in a[0..1], the first element only.")]),
    "cse331-w3-s2-p-overspec.index": int("0", [m("1|2", "wrong-slice", "a[n-k..n] with n = 1 and k = 1: which indices are from n − k up to, not including, n?")]),
    "cse331-w3-s2-p-overspec.too-much": yesno("yes", [m("no", "array-unchanged", "The array happens to be unchanged here. Does the spec promise what arr[0] holds?")]),
    "cse331-w3-s2-p-throws.line": choice("lambda", [
      m("call", "eager-call", "When does Java run stack.divide() in this line: before assertThrows starts, or inside it?"),
      m("equals", "equals-throw", "divide returns void, and a call that throws returns nothing at all to compare."),
    ]),
    "cse331-w3-s2-p-throws.after": output("[]", [m("[1]", "other-test", "This test pushed nothing before calling divide.")]),
    "cse331-w3-s2-p-helpers.which": choice("sum", [m("read", "read-helper", "readNumbers still needs something to read from. Which helper only takes values and returns one?")]),
    "cse331-w3-s2-p-helpers.test": { type: "self" },

    /* ================================================================ Lecture 7 */
    "cse331-w3-l7-qc-stronger-x": choice("gt2"),
    "cse331-w3-l7-qc-forward-old-value": choice("old"),
    "cse331-w3-l7-qc-wp-double": choice("sub"),
    "cse331-w3-l7-qc-after-return": choice("ge"),
    "cse331-w3-l7-qc-min-counterexample": choice("31"),
    "cse331-w3-l7-qc-ghost": choice("changes"),

    "cse331-w3-l7-p-valid.five": yesno("yes"),
    "cse331-w3-l7-p-valid.less": yesno("yes", [m("no", "says-less", "A claim after may say less than everything that's true. Is 0 < y true after the line?")]),
    "cse331-w3-l7-p-valid.any": yesno("no", [m("yes", "x-is-3", "The claim before is true. Does it promise anything about x?")]),
    "cse331-w3-l7-p-valid.witness": { type: "range", integer: true, answer: "0|<3|>3", miscon: { 3: "the-good-x" }, messages: { "the-good-x": "From x = 3 the line makes y 4. Find a start where it doesn't." } },
    "cse331-w3-l7-p-valid.false": yesno("yes", [m("no", "false-invalid", "No state makes false true. Which runs must end with x = 1?")]),
    "cse331-w3-l7-p-plus-three.forward": choice("moved", [
      m("low", "not-strongest", "It's true after the line, but it lost a fact. Forward reasoning keeps everything."),
      m("same", "old-facts", "Those facts were about the old n. After the line, the old n is n − 3."),
    ]),
    "cse331-w3-l7-p-plus-three.implies": yesno("yes", [m("no", "square", "With n at least 4, how small can n * n be?")]),
    "cse331-w3-l7-p-plus-three.backward": choice("sub", [m("minus", "inverse", "Backward puts the expression on the right of = for the variable: what n is about to become.")]),
    "cse331-w3-l7-p-plus-three.valid": yesno("yes"),
    "cse331-w3-l7-p-under-hour.top": choice("right", [m("h", "too-weak-h", "That's needed, but not enough: try h = 0 and m = 90.")]),
    "cse331-w3-l7-p-under-hour.h": int("0", [m("1", "h-bound", "One hour is already 3600 seconds, and the claim needs fewer.")]),
    "cse331-w3-l7-p-under-hour.a": yesno("yes"),
    "cse331-w3-l7-p-under-hour.b": yesno("no", [m("yes", "hours-zero", "h is 0, but how many seconds are 90 minutes?")]),
    "cse331-w3-l7-p-call.keeps": yesno("no", [m("yes", "pre-kept", "Look for an h that h <= 2 allows but the precondition, with the arguments put in, rules out.")]),
    "cse331-w3-l7-p-call.after": choice("post", [
      m("body", "reads-body", "The spec is the call's triple. Once the caller has kept the precondition, what does the postcondition promise?"),
      m("params", "no-arguments", "This call passes 30 and 0. Put the arguments in for the parameters m and s."),
    ]),
    "cse331-w3-l7-p-compare.after-first": choice("lt", [m("le", "kept-equal", "Runs with a = b also took the first branch and returned.")]),
    "cse331-w3-l7-p-compare.reach": yesno("no", [m("yes", "reachable", "Runs that get past the first if have b < a. Can such a run have a == b?")]),
    "cse331-w3-l7-p-compare.call": int("-1", [m("0", "spec-answer", "That's what the spec promises. Run the changed code: is 3 <= 3?")]),
    "cse331-w3-l7-p-quadrant.q1": int("1"),
    "cse331-w3-l7-p-quadrant.q2": int("2"),
    "cse331-w3-l7-p-quadrant.q3": int("3"),
    "cse331-w3-l7-p-quadrant.q4": int("2", [m("4", "spec-answer", "That's what the spec promises. Follow the code: is x < 0 here?")]),
    "cse331-w3-l7-p-quadrant.wrong": int("4", [m("2", "q-not-quadrant", "That is the q the code returns. Which quadrant was that case supposed to be?")]),
    "cse331-w3-l7-p-min-repair.top-else": choice("right", [m("cond", "true-branch", "That's the top of the true branch. The else branch found a <= b false.")]),
    "cse331-w3-l7-p-min-repair.end-else": choice("right", [m("old", "kept-old-r", "r = b replaces what was known about r.")]),
    "cse331-w3-l7-p-min-repair.meets": yesno("yes"),
    "cse331-w3-l7-p-if-backward.wp": choice("right", [
      m("nob", "dropped-condition", "A run in the true branch found x < 3, and one in the false branch found it false. Keep each branch's condition with its claim."),
      m("swap", "swapped-branches", "The true branch runs when x < 3. Which claim does that branch need at its start?"),
    ]),
    "cse331-w3-l7-p-if-backward.four": yesno("no", [m("yes", "x4", "Is 4 < 3? Then which case of the claim must hold, and does it?")]),

    /* ================================================================ Lecture 8 */
    "cse331-w3-l8-qc-s-at-check": int("8", [m("9", "all-added", "At the check where i = 2, how many elements have been added?"), m("2", "i-not-s", "That's i. What is s there?")]),
    "cse331-w3-l8-qc-too-weak": choice("exit"),
    "cse331-w3-l8-qc-variant-r": choice("r"),
    "cse331-w3-l8-qc-count-inv": choice("i"),
    "cse331-w3-l8-qc-empty-misses": yesno("no", [m("yes", "empty-catches", "Run it on {}: is 0 < -1 true? What does it return, and what's the right sum?")]),
    "cse331-w3-l8-qc-too-strong": choice("empty"),

    "cse331-w3-l8-p-copies.start-check": choice("entry", [m("exit", "start-exit", "The condition is sum's. What differs is the state when the loop is first reached.")]),
    "cse331-w3-l8-p-copies.start-run": int("9", [m("12", "full-sum", "Which element does it never add?")]),
    "cse331-w3-l8-p-copies.swap-check": choice("body", [m("entry", "swap-entry", "The start is sum's: s = 0 and i = 0 still fit the invariant.")]),
    "cse331-w3-l8-p-copies.swap-run": choice("throws", [m("12", "swap-same", "Trace it: which index does the first pass read?"), m("9", "swap-nine", "Follow i to the third pass: which index does it read then?")]),
    "cse331-w3-l8-p-sumto-swapped.check": choice("body"),
    "cse331-w3-l8-p-sumto-swapped.run": int("6", [m("10", "spec-answer", "That's what the spec promises. What does the first pass add?")]),
    "cse331-w3-l8-p-sumto-swapped.spec": int("10"),
    "cse331-w3-l8-p-factorial.entry": yesno("yes", [m("no", "empty-product", "1 * 2 * ... * 0 has no factors. What is a product of no numbers?")]),
    "cse331-w3-l8-p-factorial.after5": choice("right", [
      m("old", "old-facts", "Those facts were about the old i. After the line, the old i is i - 1."),
      m("loose", "not-strongest", "It's true after the line, but i - 1 != n was dropped. With it, how large can the new i be?"),
    ]),
    "cse331-w3-l8-p-factorial.after6": choice("right", [
      m("same", "f-unchanged", "Line 6 changes f. What is the old f times the new i?"),
      m("ahead", "one-ahead", "The old f was the product up to i - 1, and line 6 multiplies by i."),
    ]),
    "cse331-w3-l8-p-factorial.variant": choice("ni", [m("i", "grows", "i grows each pass. A variant has to shrink.")]),
    "cse331-w3-l8-p-quotient.after5": choice("right", [
      m("old", "old-facts", "Those facts were about the old q. After the line, the old q is q - 1."),
      m("plus", "inverse", "Forward, the old value is written in terms of the new one: the old q is q - 1."),
    ]),
    "cse331-w3-l8-p-quotient.after6": choice("right", [
      m("kept", "old-bound", "y <= r was about the old r. After the line, the old r is r + y."),
      m("wrong", "wrong-direction", "The old r is r + y. Put that into (q - 1) * y + r = x."),
    ]),
    "cse331-w3-l8-p-quotient.exit": yesno("yes", [m("no", "exit-fails", "At the exit r < y. Write x as q * y + r: how far above q * y can x be?")]),
    "cse331-w3-l8-p-find.smallest": yesno("yes", [m("no", "not-smallest", "What does the invariant say about every index below i?")]),
    "cse331-w3-l8-p-find.none": yesno("no", [m("yes", "maybe-there", "not (i < a.length) and i <= a.length give i = a.length. Which indices does the invariant then cover?")]),
  };
})(typeof self !== "undefined" ? self : this);
