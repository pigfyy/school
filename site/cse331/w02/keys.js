/* Answer keys and wrong-answer feedback, by quick-check id or "<problem id>.<part>". core/app.js reads them through
   window.WEEK.keys. checks/cse331/w02/verify.mjs recomputes every computed key from real runs (Sum.java and
   Methods.java, through the simulators it checks against them) or by enumerating small inputs, and compares.
   For multiple choice, `answer` is the correct option's data-option id. Feedback names the likely wrong idea and
   never gives the answer. */
(function (root) {
  "use strict";
  const m = (when, kind, message) => ({ when, kind, message });
  const STRENGTH = { type: "strength" };
  const strength = (answer, misconceptions = []) => ({ ...STRENGTH, answer, misconceptions });

  root.WEEK = root.WEEK || {};
  root.WEEK.keys = {
    /* ================================================================ Lecture 3: quick checks */
    "cse331-w2-l3-qc-manual-kind": { type: "choice", answer: "manual" },
    "cse331-w2-l3-qc-add-requires-d": { type: "choice", answer: "weaker" },
    "cse331-w2-l3-qc-args-file": { type: "choice", answer: "file" },
    "cse331-w2-l3-quiz-stack-trace-status": { type: "int", answer: "1", misconceptions: [
      m("0", "no-exit-call-means-zero", "Java picks 0 only when main finishes. Does a run that ends in a stack trace finish main?"),
    ] },
    "cse331-w2-l3-qc-manual-word": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "integers-covers-it", "The manual says Sum reads integers. Does it say what happens when a word isn't one: the message, where it goes, the status?"),
    ] },
    "cse331-w2-l3-qc-nan-script": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "nan-is-failure", "Nothing called fail and nothing threw, so main finished. What status does Java give that?"),
    ] },
    "cse331-w2-l3-qc-precondition-inside": { type: "yesno", answer: "yes", misconceptions: [
      m("no", "no-preconditions-anywhere", "The user owes Sum nothing. Who calls average, and what has that caller already checked?"),
    ] },
    "cse331-w2-l3-quiz-why-stderr": { type: "choice", answer: "keep-results-separate" },

    /* ================================================================ Lecture 3: problems */
    "cse331-w2-l3-p-runs.word": { type: "output", answer: "Sum: not an integer: three", misconceptions: [
      m("3", "skips-word", "This Sum doesn't stop quietly and print what it added so far. What does line 65 do?"),
      m("7", "skips-word-continues", "This Sum doesn't skip the word and carry on."),
      m("not an integer: three|Sum: not an integer: 1 2 three 4", "message-form", "Read fail on line 96: how does every message start, and what does line 65 pass it?"),
    ] },
    "cse331-w2-l3-p-runs.word-stream": { type: "stream", answer: "stderr", misconceptions: [
      m("stdout", "message-is-result", "It's a message, not a result. Where does fail print?"),
    ] },
    "cse331-w2-l3-p-runs.big": { type: "output", answer: "2147483648", misconceptions: [
      m("-2147483648", "int-wraps", "That's Lecture 1's Sum, which added in an int. What type is sum here?"),
      m("Sum: not an integer: 2147483647|Sum: not an integer: 1", "too-big-input", "Each number typed fits in an int. Only their sum doesn't."),
    ] },
    "cse331-w2-l3-p-runs.precision": { type: "output", answer: "4.00", misconceptions: [
      m("4.0", "precision-ignored", "That's println's form. With --precision=2, line 78 uses printf."),
      m("12|12.00", "sum-not-average", "-a asks for the average."),
    ] },
    "cse331-w2-l3-p-runs.two-files": { type: "output", answer: "Sum: too many file arguments: bad.txt", misconceptions: [
      m("12", "second-file-ignored", "The argument loop doesn't skip a second file name. What does line 49 do?"),
      m("Sum: not an integer: x", "reads-files", "Sum checks all its arguments before it opens any file."),
      m("Sum: too many file arguments: nums.txt", "first-is-extra", "The first file name is fine. Which one is one too many?"),
    ] },
    "cse331-w2-l3-p-redirect.a-terminal": { type: "output", answer: "Sum: cannot average zero values", misconceptions: [
      m("", "redirect-takes-both", "> moves only standard output. Where does fail print?"),
      m("NaN|0.0", "no-count-check", "The lecture's Sum has its check on lines 73–75."),
    ] },
    "cse331-w2-l3-p-redirect.a-file": { type: "output", answer: "", misconceptions: [
      m("Sum: cannot average zero values", "redirect-takes-both", "> moves only standard output. Where does fail print?"),
      m("NaN|0.0|0", "no-count-check", "The lecture's Sum has its check on lines 73–75."),
    ] },
    "cse331-w2-l3-p-redirect.a-status": { type: "int", answer: "1", misconceptions: [
      m("0", "redirect-hides-failure", "The redirection worked, but did Sum's run succeed?"),
    ] },
    "cse331-w2-l3-p-redirect.b-file": { type: "output", answer: "4.0", misconceptions: [
      m("4", "integer-average", "Line 76 divides as a double, and println prints a double with a decimal point."),
      m("4.00", "default-two-digits", "No --precision was given, so line 80 prints with println, not printf."),
      m("12", "sum-not-average", "-a asks for the average."),
    ] },
    "cse331-w2-l3-p-redirect.b-status": { type: "int", answer: "0", misconceptions: [
      m("1", "status-sticks", "Each run gets its own status. Did this one finish main?"),
    ] },
    "cse331-w2-l3-repair-manual.error-status": { type: "int", answer: "1", misconceptions: [
      m("0", "error-status-zero", "0 means success. Read line 97."),
    ] },
    "cse331-w2-l3-repair-manual.message-stream": { type: "stream", answer: "stderr", misconceptions: [
      m("stdout", "message-is-result", "Read line 96, in fail."),
    ] },
    "cse331-w2-l3-repair-manual.smallest-int": { type: "int", answer: "-2147483648", misconceptions: [
      m("-2147483647", "off-by-one-range", "An int's range isn't symmetric: it goes one further on the negative side."),
      m("-9223372036854775808", "long-range", "sum is a long, but each number is read with hasNextInt and nextInt."),
      m("0|1", "non-negative", "Negative numbers are integers too, and hasNextInt accepts them."),
    ] },
    "cse331-w2-l3-repair-manual.empty-sum": { type: "output", answer: "0", misconceptions: [
      m("", "empty-prints-nothing", "Without -a, nothing stops Sum before line 83. What is sum there?"),
      m("Sum: cannot average zero values", "empty-is-error", "That message is for -a. This run has no -a."),
      m("0.0|NaN", "average-format", "Without -a, line 83 prints the long sum."),
    ] },
    "cse331-w2-l3-repair-manual.manual": { type: "self" },
    "cse331-w2-l3-compare-manuals.m1-vs-m2": strength("stronger", [
      m("weaker", "more-text-weaker", "Is status 1 a nonzero status? Then which manual's versions all meet the other?"),
      m("incomparable", "different-is-incomparable", "Incomparable needs a version that meets M1 and not M2. Can there be one?"),
    ]),
    "cse331-w2-l3-compare-manuals.status-script": { type: "choice", answer: "both", misconceptions: [
      m("m1", "stronger-only", "What does this script rely on? Does M2 promise it?"),
      m("m2", "weaker-only", "Every version that meets M1 also meets M2. Does the script work with those?"),
      m("neither", "scripts-need-everything", "The script needs only a nonzero status on a bad word."),
    ] },
    "cse331-w2-l3-compare-manuals.message-script": { type: "choice", answer: "m1", misconceptions: [
      m("both", "weaker-is-enough", "Picture a version that meets M2 by exiting with status 2 and printing nothing. What does the script read?"),
      m("m2", "weaker-only", "M2 promises nothing about a message."),
      m("neither", "scripts-need-everything", "M1 promises the exact start the script reads."),
    ] },
    "cse331-w2-l3-p-no-negative.format": { type: "output", answer: "%.-1f%n|%.-1f", misconceptions: [
      m("%.1f%n|%.1f", "sign-dropped", "Joining an int to a string keeps its minus sign."),
      m("%.2f%n|%.2f", "wrong-precision", "Which precision did the command give?"),
    ] },
    "cse331-w2-l3-p-no-negative.trace": { type: "yesno", answer: "yes", misconceptions: [
      m("no", "something-catches", "The only catch in main is for NumberFormatException around parseInt, and for a missing file. Does either surround line 78?"),
    ] },
    "cse331-w2-l3-p-no-negative.status": { type: "int", answer: "1", misconceptions: [
      m("0", "no-exit-call-means-zero", "Java picks 0 only when main finishes. Did it?"),
    ] },
    "cse331-w2-l3-p-no-negative.with-check": { type: "output", answer: "Sum: --precision must not be negative, got: -1", misconceptions: [
      m("1.5|1.50", "check-skipped", "The check on line 40 runs while the arguments are read, before any input."),
      m("Sum: --precision must be an integer, got: -1", "parse-fails", "parseInt accepts -1. Which check catches it?"),
    ] },
    "cse331-w2-l3-p-split.relies-count": { type: "yesno", answer: "yes", misconceptions: [
      m("no", "forgot-count", "answer divides by the count when it averages. Which count would break that, and which check rules it out?"),
    ] },
    "cse331-w2-l3-p-split.relies-negative": { type: "yesno", answer: "yes", misconceptions: [
      m("no", "forgot-precision", "answer builds a format from the precision. Which value of it would break line 78?"),
    ] },
    "cse331-w2-l3-p-split.relies-int": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "all-checks", "This check guards main's own reading of the input. Does answer ever see a word of input?"),
    ] },
    "cse331-w2-l3-p-split.relies-file": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "all-checks", "This check guards main's own reading of the arguments. Does answer ever see a file name?"),
    ] },
    "cse331-w2-l3-p-split.main-pre": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "user-has-obligations", "Who runs main? The user owes Sum nothing."),
    ] },
    "cse331-w2-l3-p-split.why": { type: "self" },

    /* ================================================================ Section 1 */
    "cse331-w2-s1-qc-modifies-part": { type: "choice", answer: "post" },
    "cse331-w2-s1-qc-throws-to-requires": { type: "choice", answer: "weaker" },
    "cse331-w2-s1-qc-impl3-spec-a": { type: "yesno", answer: "no", misconceptions: [
      m("yes", "any-occurrence", "The first-x spec says which 4 to remove. Which one did this implementation remove?"),
    ] },
    "cse331-w2-q2-strength-rule": { type: "choice", answer: "o0" },
    "cse331-w2-s1-indexof-table.a-d": strength("weaker", [m("stronger", "fewer-inputs-stronger", "A asks more of the client. Does a stronger precondition make a spec stronger or weaker?")]),
    "cse331-w2-s1-indexof-table.b-d": strength("stronger", [m("weaker", "specific-is-weaker", "Is the smallest matching index some matching index?")]),
    "cse331-w2-s1-indexof-table.b-c": strength("incomparable", [m("stronger|weaker", "one-way", "On {5, 1, 5} with x = 5, what does each promise? Does one answer satisfy both?")]),
    "cse331-w2-s1-indexof-table.c-d": strength("stronger", [m("weaker", "specific-is-weaker", "Is the largest matching index some matching index?")]),
    "cse331-w2-s1-indexof-table.b-e": strength("incomparable", [m("stronger|weaker", "throw-vs-minus-one", "When x is absent, B promises −1 and E an exception. Can one implementation do both?")]),
    "cse331-w2-s1-indexof-table.d-e": strength("incomparable", [m("stronger|weaker", "throw-vs-minus-one", "When x is absent, D promises −1 and E an exception. Can one implementation do both?")]),
    "cse331-w2-s1-removevalue-strength.a-b": strength("stronger", [m("weaker", "specific-is-weaker", "Is \"first x out, order kept\" one of the results B allows?")]),
    "cse331-w2-s1-removevalue-strength.a-c": strength("incomparable", [m("stronger|weaker", "one-way", "On {4, 8, 4} with x = 4, how many 4s does each remove?")]),
    "cse331-w2-s1-removevalue-strength.c-d": strength("stronger", [m("weaker|incomparable", "remove-all-differs", "Where D's precondition holds, there's at most one x. What does C promise then?")]),
    "cse331-w2-s1-removevalue-strength.b-d": strength("incomparable", [m("stronger", "b-weaker-pre", "B has the weaker precondition, but does it promise the order D promises?"), m("weaker", "d-promises-more", "D promises more on inputs without duplicates, but what does it promise on inputs with them?")]),
    "cse331-w2-s1-run-impls.impl1-return": { type: "int", answer: "2", misconceptions: [m("3", "removes-one", "Impl 1 removes every 4, not just one.")] },
    "cse331-w2-s1-run-impls.impl1-first": { type: "int", answer: "8", misconceptions: [m("4", "unchanged", "Impl 1 writes over a[0] when w is 0. Follow r from 0: what is the first element it copies?")] },
    "cse331-w2-s1-run-impls.impl3-first": { type: "int", answer: "4", misconceptions: [m("8", "removes-first", "Impl 3 searches from the back. Which 4 does it find first?")] },
    "cse331-w2-s1-run-impls.impl4-first": { type: "int", answer: "6", misconceptions: [m("8", "shifts", "Impl 4 doesn't shift anything. Read the line inside its if: what does it copy over the first 4?")] },
    "cse331-w2-s1-which-specs.impl1": { type: "letters", allowed: "ABCD", answer: "CD", misconceptions: [m("C", "forgot-d", "Under D's precondition there is at most one x. Is removing all of them different from removing the one?")] },
    "cse331-w2-s1-which-specs.impl2": { type: "letters", allowed: "ABCD", answer: "ABD", misconceptions: [m("AD|A", "forgot-b", "B allows any order, and keeping the old order is one of them.")] },
    "cse331-w2-s1-which-specs.impl3": { type: "letters", allowed: "ABCD", answer: "BD", misconceptions: [m("B", "forgot-d", "Under D there's only one x, so the last x is the first x."), m("ABD", "last-is-first", "A asks for the first x to go. On {4, 8, 4, 6}, which one did Impl 3 remove?")] },
    "cse331-w2-s1-which-specs.impl4": { type: "letters", allowed: "ABCD", answer: "B", misconceptions: [m("BD|ABD", "order-kept", "D keeps the order like A. Did Impl 4 keep it?")] },
    "cse331-w2-s1-which-specs.why-d": { type: "self" },
    "cse331-w2-s1-sqrt-specs.s2-s1": strength("stronger", [m("weaker", "more-text-weaker", "Does every root with y >= 0 also meet the any-root promise?")]),
    "cse331-w2-s1-sqrt-specs.s3-s1": strength("stronger", [
      m("weaker", "throws-is-failure", "A @throws still promises what happens on that input. What does any-root promise for x = -1?"),
      m("incomparable", "throw-breaks-match", "For x < 0 any-root promises nothing, so a throw can't break it. For x >= 0, is a non-negative root a root?"),
    ]),
    "cse331-w2-s1-sqrt-specs.minus-two": { type: "choice", answer: "s1", misconceptions: [m("all|s1s2", "negative-root", "Read each @return again. Which ones say y >= 0?")] },

    /* ================================================================ Lecture 4 */
    "cse331-w2-q2-expected-source": { type: "choice", answer: "o1" },
    "cse331-w2-l4-qc-end-to-end": { type: "choice", answer: "end-to-end" },
    "cse331-w2-l4-qc-boolean": { type: "int", answer: "2", misconceptions: [m("1", "one-test", "A boolean has two values, and the spec allows both.")] },
    "cse331-w2-l4-qc-failing-spec-test": { type: "yesno", answer: "no", misconceptions: [m("yes", "tests-can-be-wrong", "A specification-based test passes on every correct implementation. So what does a failure say?")] },
    "cse331-w2-l4-qc-separately": { type: "choice", answer: "meets-spec" },
    "cse331-w2-l4-expected.x9": { type: "int", answer: "1" },
    "cse331-w2-l4-expected.x4-count": { type: "int", answer: "2", misconceptions: [m("1", "first-only", "The spec promises some match, not the first. How many indices in the range hold 4?")] },
    "cse331-w2-l4-expected.empty": { type: "int", answer: "-1", misconceptions: [m("1", "empty-not-empty", "Range 1 to 1 holds no index at all: lo == hi.")] },
    "cse331-w2-l4-expected.lo": { type: "int", answer: "2", misconceptions: [m("0", "lo-minus-one", "Index 0 is before lo = 1, outside the range.")] },
    "cse331-w2-l4-expected.hi": { type: "int", answer: "0", misconceptions: [m("2", "hi-inclusive", "hi is not in the range: a[0..2] is indices 0 and 1."), m("-1", "missed-lo", "Index 0 is in the range 0 to 2.")] },
    "cse331-w2-l4-boundary-hunt.catching-tests": { type: "set", tokens: ["1", "2", "3", "4", "5", "6", "7", "8"], answer: "2,4,5,7,8", misconceptions: [
      m("4,8", "forgot-throws", "Some tests make the extra step read past the end of the array. That counts too."),
      m("2,5,7", "forgot-wrong-match", "Some tests find x at index hi, outside the range, where the spec promises −1."),
    ] },
    "cse331-w2-l4-break-precondition.promises": { type: "yesno", answer: "no", misconceptions: [m("yes", "promise-minus-one", "Check the @requires: is hi <= a.length here?")] },
    "cse331-w2-l4-break-precondition.impl1": { type: "int", answer: "2", misconceptions: [m("-1", "test-expectation", "That's what the test expects. What does the loop find first?")] },
    "cse331-w2-l4-break-precondition.impl4": { type: "yesno", answer: "yes", misconceptions: [m("no", "starts-in-range", "The back-to-front search starts at hi - 1 = 3. Is there an a[3]?")] },
    "cse331-w2-l4-spec-based-which.t-expects-2": { type: "choice", answer: "all", misconceptions: [m("smallest|smallest-some|none", "one-match-differs", "On {3, 0, 7} with x = 7 there is one match. How many answers does each spec allow?")] },
    "cse331-w2-l4-spec-based-which.t-expects-minus-1": { type: "choice", answer: "all", misconceptions: [m("smallest|smallest-some|none", "absent-differs", "42 isn't in the range. What does each spec promise then?")] },
    "cse331-w2-l4-spec-based-which.t-expects-0": { type: "choice", answer: "smallest", misconceptions: [
      m("smallest-some|all", "first-is-some", "Some-match allows 0, 2 or 4. Does a test that demands 0 pass on all three?"),
      m("none", "never-spec-based", "Which spec promises exactly 0 on {5, 1, 5, 2, 5}?"),
    ] },
    "cse331-w2-l4-spec-based-which.t-in-range": { type: "choice", answer: "all", misconceptions: [m("smallest|smallest-some|none", "in-range-too-strict", "Take each answer a spec allows: 0, 2 or 4. Is each in the range and holding 5?")] },
    "cse331-w2-l4-spec-based-which.c-expects": { type: "int", answer: "4", misconceptions: [m("0", "smallest", "That's the smallest matching index. Which index does largest-index promise?")] },

    /* ================================================================ Lecture 5 */
    "cse331-w2-q2-fewest-tests": { type: "int", answer: "2", misconceptions: [m("1", "one-test", "A method that always returns the same value passes any single test that expects that value.")] },
    "cse331-w2-l5-qc-isprime-branch": { type: "int", answer: "1", misconceptions: [
      m("0", "true-is-enough", "The eleven tests only take the true branch. Branch coverage needs the false one too."),
      m("2", "two-tests-total", "Two tests in all, but the eleven already cover the true branch. How many more?"),
    ] },
    "cse331-w2-l5-qc-indexof-zero": { type: "int", answer: "0", misconceptions: [m("2", "more-than-once", "3 already counts as more than once. Which of zero, once and more than once is missing?")] },
    "cse331-w2-q2-coverage-limit": { type: "choice", answer: "o1" },
    "cse331-w2-l5-find-the-mistake.min": { type: "int", answer: "2", misconceptions: [m("1", "correct-answer", "That's the right answer. Run the faulty code: what is r after line 2, and does line 4 run?")] },
    "cse331-w2-l5-find-the-mistake.quadrant": { type: "int", answer: "2", misconceptions: [m("4", "correct-answer", "That's the right answer. Run the faulty code from q = 1.")] },
    "cse331-w2-l5-find-the-mistake.pow": { type: "int", answer: "3", misconceptions: [m("9", "correct-answer", "That's the right answer. What does r = b do on the second run?")] },
    "cse331-w2-l5-find-the-mistake.powrec": { type: "int", answer: "2", misconceptions: [m("8", "correct-answer", "That's the right answer. What happens to the value the recursive call returns?")] },
    "cse331-w2-l5-plan-tests.fewest": { type: "int", answer: "3", misconceptions: [m("2", "two-is-enough", "Two is the least for any method, but loop coverage needs three different counts here, and one test gives one count.")] },
    "cse331-w2-l5-plan-tests.plan": { type: "self" },
    "cse331-w2-l5-isprime.wrong-inputs": { type: "set", tokens: ["100", "121", "143", "169", "289"], answer: "121,169,289", misconceptions: [
      m("121,143,169,289", "all-odd-composites", "143 = 11 · 13. Does the loop reach k = 11 when n = 143?"),
      m("100,121,169,289", "hundred-wrong", "100 is even. What happens when k = 2?"),
    ] },
    "cse331-w2-l5-isprime.runs-10007": { type: "int", answer: "99", misconceptions: [m("100", "count-from-1", "k starts at 2."), m("98", "stops-early", "Check the last k you counted, and the one after it: is k · k still below 10007?")] },
    "cse331-w2-l5-isprime.runs-100": { type: "int", answer: "1", misconceptions: [m("0", "table-for-100", "The table covers n < 100. 100 isn't."), m("8|9", "no-early-return", "The body returns as soon as k divides n.")] },
    "cse331-w2-q2-first-bad-prime": { type: "int", answer: "121", misconceptions: [
      m("100|101", "near-100", "Check it: 100 is even, and 101 is prime. Both come out right."),
      m("4|9|25|49", "small-square", "Below 100 the table answers, and the table is right."),
    ] },
    "cse331-w2-l5-count-impls.front": { type: "int", answer: "3" },
    "cse331-w2-l5-count-impls.front-body": { type: "int", answer: "3" },
    "cse331-w2-l5-count-impls.back": { type: "int", answer: "1", misconceptions: [m("3", "back-finds-all", "After 4, the next search is indexOf(a, 5, 5, 5). Which indices are in that range?")] },
  };
})(typeof self !== "undefined" ? self : this);
