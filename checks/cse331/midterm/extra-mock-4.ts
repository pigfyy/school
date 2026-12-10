// A fourth new mock midterm, tuned to the 26au midterm's sharpest edge cases and timed like it: 50 minutes, one
// Submit at the end. The same eight kinds of question and the same 72 answer boxes as extra-mock-3.ts. Its traps: the
// exception taxonomy and checkRep rules, specs whose domains overlap and one that throws, two «if»s in a row, a loop
// that ends in one step and one nested in a branch that never ends, both one-way halves of a flag invariant, a claim
// that is false of the empty list, a checked exception a never-reserved subclass may drop and an unchecked one it may
// not add, and coverage of «while (true)» with a «break». Written for this site, not by the course. verify.ts
// recomputes every key it can (questions 2 to 8) by brute force. Same markup as exam.ts.
import { ASSIGN, COND, COVERAGE, HASH, LOOP_BOXES, RI, STRENGTH, SUBTYPE, TF, WHILE, YN } from "./exam.ts";
import type { Box, Exam, ExamPage } from "./exam.ts";

const AF = "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions).";
const SEQ = "[The rule for a sequence](L/lecture07-reasoning/notes.html#the-rule-for-a-sequence)";
const TRIPLE = "Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple)";
const LOOP_RULE = "Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop)";
const SUB_BOX: Box[] = [{ label: "Subtype?", options: { Y: "Y, subtype", N: "N, not a subtype" } }];

const PAGES: ExamPage[] = [
  {
    id: "vmock-q1", q: 1, title: "Concepts: True or False", points: "12 points",
    parts: [{
      intro: `Use the course notes' terminology and coverage conventions. «P» and «Q» are logical claims about the program's variables, and «S» is code.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "For code without loops, forward reasoning from a given precondition finds the strongest postcondition.", key: "T",
          summary: "True. The forward rules keep the strongest claim at each point, so they end with the strongest postcondition.",
          steps: [`- Each forward rule gives the strongest claim true after its line, given the claim before it.
- A desired postcondition may be weaker than that claim, and then the triple is still valid: the strongest claim implies it.
- The restriction to code without loops matters: in general, no rule computes the strongest postcondition of every loop.`,
            "The rules: Lecture 7's [Two directions](L/lecture07-reasoning/notes.html#two-directions) and Lecture 8's [A loop](L/lecture08-loops/notes.html#a-loop)."] },
        { label: "b", heading: "In Java, a method that throws a subclass of «Error» must either catch it or declare it in a «throws» clause.", key: "F",
          summary: "False. «Error» and its subclasses are unchecked, like «RuntimeException» and its subclasses.",
          steps: [`**Java's exception classes:**
- «Throwable» has two standard subclasses, «Error» and «Exception».
- «RuntimeException» is a subclass of «Exception».
- Subclasses of «Error» and of «RuntimeException» are unchecked: the compiler asks no «throws» clause for them.
- Every other subclass of «Exception» is checked: a method that may throw one must catch it or declare it.`,
            `**The trap:** «Error» is not a subclass of «Exception», so "everything that is not a «RuntimeException» is checked" is wrong.`,
            "The rule: Lecture 6's [A checked exception](L/lecture06-errors/notes.html#a-checked-exception)."] },
        { label: "c", heading: "In a class with a representation invariant, a non-private mutator should call «checkRep» at both its beginning and its end.", key: "T",
          summary: "True. At the end it checks the method's own changes; at the beginning it catches a change made through an alias since the last call.",
          steps: [`- The notes ask for «checkRep» at the beginning and end of every mutator, at the beginning of every non-mutator, and at the end of the constructor.
- The contrast is the constructor: before it runs the fields hold nothing yet, so a check at its beginning can fail even when the constructor is correct.`,
            "The rule: Lecture 11's [Checking the representation invariant with checkRep](L/lecture11-reps/notes.html#checking-the-representation-invariant-with-checkrep)."] },
        { label: "d", heading: "A test suite with loop coverage of a method always has branch coverage of that method.", key: "F",
          summary: "False. Loop coverage asks only how many times each loop runs, not which way each «if» inside it goes.",
          steps: [`**A counterexample:**
- A loop whose body holds «if (i % 3 == 0) { c = c + 1; }», run 0, 1 and 2 times starting from «i = 1».
- The loop runs 0, 1 and 2 or more times, but the «if» is never true.`,
            COVERAGE] },
        { label: "e", heading: "An «equals(Object)» method that satisfies Java's contract must return «false» for «x.equals(null)» whenever «x» is a non-null object reference.", key: "T",
          summary: "True. The contract asks exactly this of every non-null «x».",
          steps: [`- The non-null qualification matters: calling a method on «null» throws rather than returning a boolean.
- So an «equals» that first returns false when its argument is not of the class meets this rule: «null» is not an instance of any class.`,
            "The contract: [Lecture 16's notes on equality](L/lecture16-equality/notes.html)."] },
        { label: "f", heading: "If «{{ P }} S {{ Q }}» is valid, then «{{ not P }} S {{ not Q }}» is valid.", key: "F",
          summary: "False. The triple promises nothing about states outside «P».",
          steps: [`**A counterexample:**
- «{{ x > 0 }} x = 1; {{ x = 1 }}» is valid.
- «{{ x <= 0 }} x = 1; {{ x != 1 }}» is not: every run ends with «x = 1».`,
            `The definition: ${TRIPLE}.`] },
      ],
    }],
  },
  {
    id: "vmock-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static void removeNeg(List<Integer> list)». Every call passes a non-null, mutable «list» whose elements are non-null.

~~~
Spec A
  @requires list contains at most one negative element
  @modifies list
  @effects removes the negative element from list if any,
           leaving the other elements in their original order

Spec B
  @requires list contains at least one negative element
  @modifies list
  @effects removes the first negative element from list,
           leaving the other elements in their original order

Spec C
  @modifies list
  @effects removes every negative element from list,
           leaving the other elements in their original order

Spec D
  @modifies list
  @effects removes the first negative element from list if
           any, leaving the other elements in their original
           order
  @throws IllegalArgumentException if list contains no
           negative elements, leaving list unchanged
~~~`,
    parts: [{
      intro: `For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and C", key: "W",
          summary: "Weaker: C asks nothing, and on the calls A allows, removing every negative is removing the one.",
          steps: [`**C's precondition is weaker.**
- C asks nothing; A asks that «list» hold at most one negative element.`,
            `**The postconditions agree on the calls A allows.**
- With no negative element, both leave «list» as it was.
- With one, "every negative element" is that one, so both remove it and keep the rest in order.`,
            `**An implementation that shows it:**
- One that removes only the first negative element meets A and not C.
  - Where «list» holds at most one negative element, it removes that one, if any, as A asks.
  - On «[-1, -2]» it leaves «[-2]», and C asks for «[]».`,
            `**The trap:** "the negative element" and "every negative element" read differently, but they differ only on lists A rules out.`,
            STRENGTH] },
        { label: "b", heading: "A and B", key: "I",
          summary: "Incomparable: each allows a call the other forbids.",
          steps: [`**Neither precondition is weaker.**
- A allows «[1]», with no negative element; B forbids it. So B cannot be stronger than A.
- B allows «[-1, -2]», with two; A forbids it. So A cannot be stronger than B.`,
            `**Two implementations that show it:**
- One that removes the first negative element when there is one, and otherwise clears «list», meets B and not A.
  - Where «list» holds a negative element, it does what B asks.
  - On «[1]» it leaves «[]», and A asks that «list» not change.
- One that removes the negative element when there is exactly one, and otherwise leaves «list» as it is, meets A and not B.
  - Where «list» holds at most one negative element, it does what A asks.
  - On «[-1, -2]» it leaves «[-1, -2]», and B asks for «[-2]».`,
            `**The trap:** the two domains overlap on lists with exactly one negative element, and there the two agree. Agreeing on the overlap is not enough: neither domain contains the other.`,
            STRENGTH] },
        { label: "c", heading: "D and B", key: "S",
          summary: "Stronger: D asks nothing, and it throws only on lists B rules out.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; B asks that «list» hold a negative element.`,
            `**The postconditions agree on the calls B allows.**
- B allows only lists with a negative element, so compare them there.
- There, D removes the first negative element and keeps the rest in order: B's one result.
- D throws only when «list» holds no negative element, which B's precondition rules out.`,
            `**An implementation that shows it:**
- One that removes the first negative element when there is one, and otherwise clears «list», meets B and not D.
  - On «[1]» it leaves «[]», and D asks for «IllegalArgumentException» and an unchanged list.`,
            `**The trap:** a «@throws» clause does not make a spec weaker. Here it is a promise about calls B never makes.`,
            STRENGTH] },
        { label: "d", heading: "A and D", key: "I",
          summary: "Incomparable: D asks less, but on a list A allows with no negative element, D throws where A returns.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; A asks that «list» hold at most one negative element.
- So A cannot be stronger than D.`,
            `**The postconditions disagree on a call A allows.**
- On «[1]», A promises a normal return with «list» unchanged.
- D promises «IllegalArgumentException».
- So D allows an outcome A forbids, and D cannot be stronger than A either.`,
            `**Two implementations that show it:**
- One that removes every negative element and never throws meets A and not D: on «[1]» it returns normally.
- One that removes the first negative element when there is one, and otherwise throws «IllegalArgumentException», meets D and not A: on «[1]» it throws.`,
            `**The trap:** a weaker precondition is only half of "stronger". The throw falls on a call A allows.`,
            STRENGTH] },
        { label: "e", heading: "B and C", key: "I",
          summary: "Incomparable: C asks less, but with two negative elements B removes one and C removes both.",
          steps: [`**C's precondition is weaker.**
- C asks nothing; B asks that «list» hold a negative element.
- So B cannot be stronger than C.`,
            `**The postconditions disagree on a call B allows.**
- On «[-1, -2]», B allows only «[-2]» and C allows only «[]».
- So C allows a result B forbids, and C cannot be stronger than B either.`,
            `**Two implementations that show it:**
- One that removes only the first negative element meets B and not C: on «[-1, -2]» it leaves «[-2]».
- One that removes every negative element meets C and not B: on «[-1, -2]» it leaves «[]».`,
            STRENGTH] },
        { label: "f", heading: "C and D", key: "I",
          summary: "Incomparable: they ask the same, and they disagree on lists with no negative element and with two.",
          steps: [`**The preconditions are the same.**
- Neither asks anything.`,
            `**The postconditions disagree.**
- With exactly one negative element, both remove it.
- On «[1]», C promises a normal return with «list» unchanged, and D promises «IllegalArgumentException».
- On «[-1, -2]», C allows only «[]», and D allows only «[-2]».
- So each allows an outcome the other forbids.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "vmock-q3", q: 3, title: "Hoare Triples", points: "36 points",
    parts: [{
      intro: `Each row is a Hoare triple. All variables have type «int». On «int»s, «/» drops the remainder, rounding toward zero: «-3 / 2» is «-1». You may assume no arithmetic here ever overflows.

For each triple, write in its box:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: { T: "T, valid", F: "F, not valid" } }], work: true,
      items: [
        { label: "a", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = 2 * y }}
y = y + 1;
x = x + 1;
{{ x = 2 * y - 1 }}
~~~`,
          summary: "Valid: both sides of the postcondition end up one more than the old «2 * y».",
          steps: [`**Backward**, from the postcondition:
~~~
{{ x + 1 = 2 * (y + 1) - 1 }}
y = y + 1;
{{ x + 1 = 2 * y - 1 }}
x = x + 1;
{{ x = 2 * y - 1 }}
~~~
- «x + 1 = 2 * (y + 1) - 1» simplifies to «x + 1 = 2 * y + 1», that is, «x = 2 * y».
- That is the precondition.`,
            `The rules: Lecture 7's ${ASSIGN} and ${SEQ}.`] },
        { label: "b", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x = 0 or x = 1 }}
if (x == 0) {
    x = 1;
}
if (x == 1) {
    x = 0;
}
{{ x = 1 }}
~~~`,
          summary: "Not valid: the second «if» reads the «x» the first one just set, so every run ends with «x = 0».",
          steps: [`**A counterexample:**
- Start from «x = 0», which the precondition allows.
- The first condition is true, so «x = 1».
- The second condition reads the updated «x», so it is also true, and «x = 0».
- The postcondition «x = 1» is false.`,
            `**From «x = 1»** the first «if» does nothing and the second sets «x = 0», so that run fails too.`,
            `**The trap:** read as «if ... else if ...», the code would swap 0 and 1. Two separate «if»s are a sequence: the second tests the state the first one left.`,
            `The rules: Lecture 7's ${COND} and ${SEQ}.`] },
        { label: "c", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ true }}
y = x / 2;
{{ 2 * y <= x }}
~~~`,
          summary: "Not valid: «/» rounds toward zero, so for a negative odd «x» it rounds up.",
          steps: [`**A counterexample:**
- «x = -3». Then «y = -3 / 2 = -1».
- «2 * y = -2», and «-2 <= -3» is false.`,
            `**Why it looks valid:** for «x >= 0», «x / 2» rounds down, and «2 * (x / 2) <= x» holds. Rounding toward zero rounds negative numbers up.`,
            `The rule: Lecture 7's ${ASSIGN}.`] },
        { label: "d", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x != y }}
if (x < y) {
    z = x;
    x = y;
    y = z;
}
{{ x > y }}
~~~`,
          summary: "Valid: the swap runs when «x < y», and otherwise «x > y» already, since the two differ.",
          steps: [`**Forward**:
~~~
{{ x != y }}
if (x < y) {
    {{ x < y }}
    z = x;
    {{ z = x and x < y }}
    x = y;
    {{ z < x }}
    y = z;
    {{ y < x }}
} else {
    {{ x != y and x >= y }}
    {{ x > y }}
}
{{ x > y }}
~~~
1. In the true branch the three lines swap «x» and «y» through «z».
2. In the false branch «x >= y», and «x != y» rules out equal.`,
            `**The trap:** without «x != y» it would fail on «x = y», where nothing swaps and «x > y» is false.`,
            `The rules: Lecture 7's ${ASSIGN} and ${COND}.`] },
        { label: "e", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x > 0 }}
while (x > 0) {
    y = x;
    x = y - x;
}
{{ false }}
~~~`,
          summary: "Not valid: the body sets «x» to 0, so every run ends after one pass.",
          steps: [`**A counterexample:**
- Start from «x = 1», so the precondition is true.
- The condition is true, so the body runs.
- «y = 1», then «x = y - x = 1 - 1 = 0».
- The condition is now false, so the loop ends.
- The postcondition «false» is false in this final state.`,
            `**The trap:** «{{ false }}» after a loop is valid only when no run from the precondition ends. «y - x» reads the «y» just set to «x», so it is 0.`,
            `The definition: ${TRIPLE}.`] },
        { label: "f", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
if (x < 0) {
    while (x < 0) {
        x = x - 1;
    }
} else {
    y = x;
}
{{ 0 <= y }}
~~~`,
          summary: "Valid: the loop in the true branch never ends, and the false branch sets «y» to a nonnegative «x».",
          steps: [`**Forward**, with invariant «x < 0» for the loop:
~~~
{{ true }}
if (x < 0) {
    {{ Inv: x < 0 }}
    while (x < 0) {
        x = x - 1;
        {{ x < 0 }}
    }
    {{ false }}
} else {
    {{ 0 <= x }}
    y = x;
    {{ 0 <= y }}
}
{{ 0 <= y }}
~~~
1. The conditional rule gives «x < 0» in the true branch. That is the invariant, so check (1) passes.
2. Taking 1 from a negative number keeps it negative, so check (2) passes.
3. At exit, the invariant «x < 0» and the false condition «0 <= x» imply «false», so check (3) passes.
4. In the false branch «0 <= x», and «y = x» makes «0 <= y».
5. The conditional rule joins the branch claims with «or», giving «false or 0 <= y», which implies the postcondition.`,
            `**The trap:** the true branch never sets «y». That does not matter: no run through it ends, and a valid triple asks only about runs that end.`,
            `The rules: Lecture 7's ${COND} and ${LOOP_RULE}.`] },
      ],
    }],
  },
  {
    id: "vmock-q4", q: 4, title: "Loop Checks: Test Whether All Elements Are Equal", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a» and assume «0 < n». «a[l..r]» is the slice starting at «l» and ending just before «r». «i» is an «int». You may assume no arithmetic here ever overflows. «same» is a «boolean». All elements of a slice are equal when no two of its elements differ. Empty and one-element slices have all elements equal.

«iff» means if and only if: the claims on its two sides must have the same truth value.

~~~
{{ i = 1 and same = true }}
{{ Inv: I }}
while (i < n) {
    if (a[i] != a[i - 1]) {
        same = false;
    }
    i = i + 1;
}
{{ same iff all elements of a are equal }}
~~~`,
    parts: [{
      intro: `Each row is a candidate loop invariant «I». With «P» the precondition on the line above «Inv», «c» the loop's condition, and «Q» the postcondition just after the loop, the rule for a while loop asks three checks of «I»:
- **Check (1):** «P» implies «I».
- **Check (2):** «{{ I and c }} body {{ I }}» is valid.
- **Check (3):** «I and not c» implies «Q».

Every check may use the stated array shapes and unmodified inputs; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches.

For each candidate «I», write in each check's box:
- **Y** if the check passes
- **N** if it fails`,
      boxes: LOOP_BOXES,
      items: [
        { label: "a", heading: "«I» = «{{ 1 <= i <= n and (same iff all elements of a[0..i] are equal) }}»", key: "YYY",
          summary: "The invariant that works: the flag says whether the prefix seen so far has all elements equal.",
          steps: [`**Check (1) passes.**
- «i = 1», so the prefix «a[0..1]» has one element, and its elements are all equal. The flag is true.`,
            `**Check (2) passes.**
- The extended prefix «a[0..i+1]» has all elements equal exactly when «a[0..i]» does and «a[i]» equals «a[i - 1]».
- The body keeps the flag true exactly when the old flag is true and «a[i] == a[i - 1]».
- So the flag still says whether the processed prefix has all elements equal.
- The condition «i < n» keeps the new index at most «n».`,
            `**Check (3) passes.**
- «i <= n» and the false condition «n <= i» give «i = n», so the equivalence is about all of «a».`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 1 <= i <= n and not same and a[0..i] has two different elements }}»", key: "NYY",
          summary: "It never holds at the start: the flag starts true and a one-element prefix has no two different elements.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; same = true».
  - The precondition is true.
  - The candidate is false: the flag is true, and «a[0..1]» has one element.`,
            `**Check (2) passes.**
- The body never sets a false flag back to true.
- Two different elements in «a[0..i]» are still in the longer prefix.
- The condition «i < n» keeps the new index at most «n».`,
            `**Check (3) passes.**
- At exit «i = n», so «a» has two different elements and the flag is false. The equivalence holds: both sides are false.`,
            `**The point:** this is the false half of candidate a. It is kept by the body and gives «Q», but the loop does not start in it.`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 1 <= i <= n and (same implies all elements of a[0..i] are equal) }}»", key: "YYN",
          summary: "Only one direction: it allows a false flag on an array whose elements are all equal.",
          steps: [`**Check (1) passes.**
- The flag is true and the one-element prefix has all elements equal.`,
            `**Check (2) passes.**
- If the new flag is true, the old flag was true and «a[i] == a[i - 1]».
- The candidate then makes the old prefix all equal, so the extended prefix is all equal too.
- A false new flag satisfies the implication automatically.
- The condition «i < n» keeps the new index at most «n».`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; same = false».
  - The candidate is true: a false flag implies anything.
  - The condition is false.
  - The postcondition is false: the elements of «a» are all equal, and the flag is false.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ 1 <= i <= n and (all elements of a[0..i] are equal implies same) }}»", key: "YYN",
          summary: "Only the other direction: it allows a true flag on an array with two different elements.",
          steps: [`**Check (1) passes.**
- The one-element prefix has all elements equal, and the flag is true.`,
            `**Check (2) passes.**
- If the extended prefix has all elements equal, so does the old prefix, and «a[i] == a[i - 1]».
- The candidate gives an old true flag, which the body leaves true.
- If the extended prefix has two different elements, the implication holds automatically.
- The condition «i < n» keeps the new index at most «n».`,
            `**Check (3) fails.**
- **A counterexample:** «n = 2; a = [0, 1]; i = 2; same = true».
  - The candidate is true: «a[0..2]» has two different elements, so the implication holds.
  - The condition is false.
  - The postcondition is false: the flag is true, and the elements of «a» are not all equal.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 1 <= i < n and (same iff all elements of a[0..i] are equal) }}»", key: "NNY",
          summary: "«i < n» is false at the start on a one-element array, and after the last pass.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; same = true». The precondition is true, but «1 < 1» is false.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 2; a = [0, 0]; i = 1; same = true».
  - The candidate and the condition are true.
  - After: «i = 2», and «2 < 2» is false.`,
            `**Check (3) passes.** The candidate says «i < n», so it and «n <= i» are never both true: the check holds vacuously.`,
            `**The point:** a candidate that rules out the exit state passes check (3) for free, and fails check (2) because the loop does reach that state.`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 1 <= i <= n and same and all elements of a[0..i] are equal }}»", key: "YNY",
          summary: "Too strong: an array with two different elements makes the flag false, and the candidate demands it stay true.",
          steps: [`**Check (1) passes.**
- The flag is true and the one-element prefix has all elements equal.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 2; a = [0, 1]; i = 1; same = true».
  - The candidate and the condition are true.
  - After: «i = 2; same = false». The candidate is now false.`,
            `**Check (3) passes.**
- At exit «i = n», the flag is true and the elements of «a» are all equal, so the equivalence holds.`,
            WHILE] },
      ],
    }],
  },
  {
    id: "vmock-q5", q: 5, title: "A List Stored as Runs", points: "36 points",
    listing: `Here is a class «RunList», with its specification in Javadoc comments. It stores a list of characters as runs: «"aaab"» is stored as the runs «'a'» 3 times and «'b'» once.

~~~
/** A list of chars. */
class RunList {
    private List<Character> chars; // RI: ... AF(this) = ...
    private List<Integer> counts;

    /** @effects makes an empty list */
    RunList() { chars = new ArrayList<>(); counts = new ArrayList<>(); }

    /** @requires 0 <= i and i < the length of the list
     *  @return the char at index i */
    char get(int i) {
        int k = 0;
        while (i >= counts.get(k)) {
            i = i - counts.get(k);
            k = k + 1;
        }
        return chars.get(k);
    }

    /**
     * @modifies this
     * @effects adds c at the end
     */
    void append(char c) {
        int last = chars.size() - 1;
        if (last >= 0 && chars.get(last) == c) {
            counts.set(last, counts.get(last) + 1);
        } else {
            chars.add(c);
            counts.add(1);
        }
    }

    /**
     * @requires the list is not empty
     * @modifies this
     * @effects removes the last char
     */
    void removeLast() {
        int last = counts.size() - 1;
        counts.set(last, counts.get(last) - 1);
        if (counts.get(last) == 0) {
            chars.remove(last);
            counts.remove(last);
        }
    }

    /**
     * @requires other != null
     * @modifies this
     * @effects adds other's chars at the end, in order
     */
    void appendAll(RunList other) {
        int n = other.chars.size();
        for (int k = 0; k < n; k++) {
            chars.add(other.chars.get(k));
            counts.add(other.counts.get(k));
        }
    }
}
~~~

«add» appends at the end of a list, «set(k, v)» replaces the element at index «k», and «remove(k)» removes the element at index «k». A run is an index «k» of «chars»: the char «chars.get(k)» repeated «counts.get(k)» times. You may assume no count ever overflows.`,
    parts: [
      {
        intro: `**Part 1.** Assume every call satisfies its precondition. For each claim, write in its box:
- **T** if it is true of every «RunList» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every list?", options: { T: "T, always true", F: "F, not always" } }],
        items: [
          { label: "a", heading: "«chars.size() == counts.size()»", key: "T",
            summary: "True: every method adds to both lists together or removes from both together.",
            steps: [`- The constructor makes both empty.
- «append» either replaces a count or adds to both lists.
- «removeLast» replaces a count, then may remove index «last» from both.
- «appendAll» adds to both once per run of «other».`,
              RI] },
          { label: "b", heading: "«counts» contains an entry that is at least 1", key: "F",
            summary: "False: a new «RunList» has no runs, so «counts» has no entry at all.",
            steps: [`**A counterexample:** «new RunList()». Its «counts» is empty, so it contains no entry, at least 1 or otherwise.`,
              `**The contrast with c:** "every count is at least 1" is true of an empty «counts», since no count breaks it. "Some entry is at least 1" needs an entry to exist, and the empty list is a state every «RunList» starts in.`,
              RI] },
          { label: "c", heading: "Every count is at least 1", key: "T",
            summary: "True: a new run starts at 1, and «removeLast» removes a run as soon as its count reaches 0.",
            steps: [`**Each method keeps it true.**
- «append» adds a run with count 1 or adds one to a count.
- «removeLast» takes one from the last count, and removes that run if it reaches 0.
- «appendAll» copies counts from «other», which are at least 1 because «other» satisfies the claim too.`,
              RI] },
          { label: "d", heading: "No two neighboring runs hold the same char", key: "F",
            summary: "False: «appendAll» copies runs without merging the first one into this list's last.",
            steps: [`**A counterexample:**
- Make «x» and «y» each with «append('a')», then call «x.appendAll(y)».
- «x.chars = ['a', 'a']», «x.counts = [1, 1]».`,
              `**The trap:** «append» never makes two neighboring runs alike, and «removeLast» only shortens the list of runs. You have to read «appendAll» to find the method that does.`,
              `**It is still correct:** the list «"aa"» is right. The class just does not keep this tidier representation.`,
              RI] },
          { label: "e", heading: "The sum of the counts is at least «chars.size()»", key: "T",
            summary: "True: it follows from claims a and c. Each run adds at least 1 to the sum.",
            steps: [`- There are «counts.size()» runs, which is «chars.size()» by claim a.
- Each count is at least 1 by claim c, so the sum is at least the number of runs.`,
              RI] },
        ],
      },
      {
        intro: `**Part 2.** Which is the abstraction function? Write its letter in the box. Each option describes the list «AF(this)»:
- **A.** «chars.get(0)», «chars.get(1)», …, in order: each run's char once
- **B.** «chars.get(k)» repeated «counts.get(k)» times, for «k» from 0 up, joined in order
- **C.** «chars.get(k)» repeated «counts.get(k)» times, for «k» from the last run down to 0, joined in that order
- **D.** each different char in «chars», in order of first appearance, repeated the total of its runs' counts`,
        boxes: [{ label: "AF(this) = option", options: { A: "A", B: "B", C: "C", D: "D" } }],
        items: [
          { label: "f", heading: "«AF(this)»", key: "B",
            summary: "B: the runs spelled out in order, first run first.",
            steps: [`**Three examples tell them apart:**
- «append('a')», «append('a')»: «chars = ['a']», «counts = [2]». The list is «"aa"». A gives «"a"».
- «append('a')», «append('b')»: the list is «"ab"». C gives «"ba"».
- «append('a')», «append('b')», «append('a')»: the list is «"aba"». D gives «"aab"».
- B gives the right list each time.`,
              `**Why B in general:** «get(i)» skips whole runs from the first one until «i» falls inside run «k», then returns «chars.get(k)». That is the «i»th char of B's list.`,
              AF] },
        ],
      },
    ],
  },
  {
    id: "vmock-q6", q: 6, title: "Behavioral Subtyping: Shelves", points: "36 points",
    listing: `A shelf may be reserved or public. «ArrayList<String>» is a behavioral subtype of «List<String>». Books are non-null strings, and each is either light or heavy (both kinds exist). Every class below extends «Shelf».

~~~
public class ReservedException extends Exception {}

public class TooHeavyException extends RuntimeException {}

/** A shelf of books, in order, holding at most capacity()
 *  books. Each shelf's capacity is set when it is made
 *  and never changes.
 */
public class Shelf {
    /** @return a new, non-null list of the book titles,
     *      oldest first, when the shelf is public
     *  @throws ReservedException if the shelf is reserved
     */
    public List<String> titles()
            throws ReservedException { ... }

    /** @return the most books this shelf can hold */
    public int capacity() { ... }

    /** @return the number of books */
    public int size() { ... }

    /** @requires book != null
     *  @modifies this
     *  @effects adds book at the end if size() < capacity()
     *  @return true if book was added, false if the shelf
     *      was full, and then nothing changes
     */
    public boolean put(String book) { ... }

    /** @requires size() > 0
     *  @modifies this
     *  @effects removes the last book
     *  @return the book removed
     */
    public String take() { ... }
}
~~~`,
    parts: [{
      intro: `Compare public instance methods and class-wide promises. Ignore constructor signatures. You may assume no arithmetic here ever overflows. Every method leaves unmentioned abstract state unchanged.

Each class overrides or adds the methods shown and inherits the rest. Consider each class independently. All the classes are legal Java.

For each class, write in its box:
- **Y** if it is a behavioral subtype of «Shelf»
- **N** if it is not`,
      boxes: SUB_BOX,
      items: [
        { label: "a", heading: "«PublicShelf» overrides «titles»", key: "Y",
          prompt: `~~~
/** A shelf that is never reserved. */
public class PublicShelf extends Shelf {
    /** @return a new, non-null ArrayList of the book
     *      titles, oldest first
     */
    public ArrayList<String> titles() { ... }
}
~~~`,
          summary: "Subtype: a «PublicShelf» is never reserved, so «Shelf»'s exception case never arises, and the titles come back as «Shelf» promises.",
          steps: [`- The class comment promises the shelf is never reserved, so the state where «Shelf» requires «ReservedException» never arises.
- On every public shelf, «Shelf» promises a new, non-null list of the titles, oldest first. A new «ArrayList» of them, oldest first, keeps that promise.
- Dropping «throws ReservedException» and returning «ArrayList<String>» are both legal in an override: it may throw fewer checked exceptions and return a subtype.`,
            `**The trap:** the class comment justifies the answer. Dropping the «throws» clause alone would not: on a reserved shelf, «Shelf» requires the exception, and this method could not throw it.`,
            SUBTYPE] },
        { label: "b", heading: "«StrictShelf» overrides «put»", key: "N",
          prompt: `~~~
public class StrictShelf extends Shelf {
    /** @requires book != null and size() < capacity()
     *  @modifies this
     *  @effects adds book at the end
     *  @return true
     */
    public boolean put(String book) { ... }
}
~~~`,
          summary: "Not a subtype: its precondition is stronger, so it rejects a call «Shelf» allows.",
          steps: [`- «Shelf» allows «put» on a full shelf, and promises false and no change.
- «StrictShelf» does not allow that call, so it promises nothing there.
- A client that tries «put» and checks the result breaks «StrictShelf»'s precondition.`,
            SUBTYPE] },
        { label: "c", heading: "«CountingShelf» overrides «put» and adds «puts»", key: "Y",
          prompt: `~~~
public class CountingShelf extends Shelf {
    /** @requires book != null
     *  @modifies this
     *  @effects if size() < capacity(), adds book at the
     *      end and adds 1 to puts()
     *  @return true if book was added, false if the shelf
     *      was full, and then nothing changes
     */
    public boolean put(String book) { ... }

    /** @return how many books put has added so far */
    public int puts() { ... }
}
~~~`,
          summary: "Subtype: «put» does what «Shelf»'s does to the books, and the new state it tracks is its own.",
          steps: [`- On every call, «put» changes the books and returns exactly what «Shelf»'s «put» promises.
- The count is new abstract state that «Shelf» knows nothing about, so changing it breaks no promise.
- «puts» only reads. Neither method changes the capacity.`,
            `**The contrast with d:** adding state and methods is fine. What matters is whether any promise «Shelf» made is broken.`,
            SUBTYPE] },
        { label: "d", heading: "«EndlessShelf» overrides «capacity» and «put»", key: "N",
          prompt: `~~~
/** A shelf that never fills: its capacity is always
 *  one more than its size. */
public class EndlessShelf extends Shelf {
    /** @return size() + 1 */
    public int capacity() { ... }

    /** @requires book != null
     *  @modifies this
     *  @effects adds book at the end
     *  @return true
     */
    public boolean put(String book) { ... }
}
~~~`,
          summary: "Not a subtype: its capacity changes with every «put» and «take», and «Shelf» promises it never changes.",
          steps: [`- Each method on its own looks fine. Since the shelf is never full, «Shelf»'s «put» would also add the book and return true.
- But «Shelf»'s class comment promises that a shelf's capacity never changes. Here «put» raises it by one, and the inherited «take» lowers it by one.
- A client that reads «capacity()» once and relies on it later is misled.`,
            `**The trap:** a subclass may skip a case that never arises for it, which here is the full shelf. But the full shelf never arises only because this class breaks a different promise.`,
            SUBTYPE] },
        { label: "e", heading: "«WeightLimitedShelf» overrides «put»", key: "N",
          prompt: `~~~
public class WeightLimitedShelf extends Shelf {
    /** @requires book != null
     *  @modifies this
     *  @effects if book is not too heavy and size() <
     *      capacity(), adds book at the end; otherwise
     *      leaves this unchanged
     *  @return true if book was added, false if book is
     *      not too heavy and the shelf was full
     *  @throws TooHeavyException if book is too heavy
     */
    public boolean put(String book)
            throws TooHeavyException { ... }
}
~~~`,
          summary: "Not a subtype: on a heavy book with room left, «Shelf» promises to add it, and this class throws instead.",
          steps: [`- Take an empty shelf of capacity 2 and a heavy book.
- «Shelf»'s «put» allows the call, and promises to add the book at the end and return true.
- «WeightLimitedShelf» promises «TooHeavyException» and an unchanged shelf.`,
            `**The trap:** «TooHeavyException» extends «RuntimeException», so it is unchecked, and «javac» accepts the «throws» clause on the override. Legal Java is not the same as keeping «Shelf»'s promises: the compiler checks only checked exceptions, never behavior.`,
            SUBTYPE] },
        { label: "f", heading: "«TolerantShelf» overrides «take»", key: "Y",
          prompt: `~~~
public class TolerantShelf extends Shelf {
    /** @modifies this
     *  @effects removes the last book, if there is one
     *  @return the book removed, or null if the shelf
     *      was empty
     */
    public String take() { ... }
}
~~~`,
          summary: "Subtype: it accepts an empty shelf too, and on every call «Shelf» allows it does the same thing.",
          steps: [`- Its precondition is weaker: it drops «size() > 0».
- On every call «Shelf» allows, the shelf is not empty, so it removes and returns the last book, as «Shelf» promises.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "vmock-q7", q: 7, title: "Equality and Hash Codes: Dominoes", points: "36 points",
    listing: `An immutable «Domino» extends «Object» directly and has the fields below, its two ends. Each is from 0 to 6.

~~~
private final int left;
private final int right;
~~~

Each proposed «equals(Object o)» first returns false if «o» is not a «Domino», then declares «Domino d = (Domino) o;». Its final return statement is one of the following:

~~~
E1: return this.left == d.left;
E2: return (this.left == d.left && this.right == d.right)
        || (this.left == d.right && this.right == d.left);
E3: return this.left + this.right == d.left + d.right;
~~~`,
    parts: [{
      intro: `The rows give the proposed bodies of «hashCode()».

For each hash function and equality relation, write in its box:
- **Y** if equal objects always have equal hash codes
- **N** if two equal objects can have different hash codes

Judge only compatibility with the given equality relation, not whether that relation is the right equality for the class. Collisions between unequal objects are allowed.`,
      boxes: ["E1", "E2", "E3"].map((e) => ({ label: `With ${e}`, options: { Y: "Y, always equal", N: "N, can differ" } })),
      items: [
        { label: "a", heading: "H1: «return this.left + this.right;»", key: "NYY",
          summary: "The hash is the total, which E2 and E3 fix and E1 does not.",
          steps: [`**E1: N.**
- «1|2» and «1|3» have the same left end; their hash codes are 3 and 4.`,
            `**E2: Y.** Turning a domino around does not change its total.`,
            `**E3: Y.** E3 compares exactly the total.`,
            HASH] },
        { label: "b", heading: "H2: «return 7 * this.left + this.right;»", key: "NNN",
          summary: "The hash tells the two ends apart and keeps their order, which none of these relations does.",
          steps: [`**E1: N.** «1|2» and «1|3» are equal; their hash codes are 9 and 10.`,
            `**E2: N.** «1|2» and «2|1» are equal; their hash codes are 9 and 15.`,
            `**E3: N.** «1|2» and «2|1» again: equal totals, hash codes 9 and 15.`,
            `**The point:** a hash that uses more of the object than «equals» does is the dangerous direction. It is fine for a hash to use less.`,
            HASH] },
        { label: "c", heading: "H3: «return this.left;»", key: "YNN",
          summary: "The hash is the left end, which only E1 fixes.",
          steps: [`**E1: Y.** E1 compares exactly the left end.`,
            `**E2: N.** «1|2» and «2|1» are equal; their hash codes are 1 and 2.`,
            `**E3: N.** «0|3» and «3|0» have the same total; their hash codes are 0 and 3.`,
            HASH] },
        { label: "d", heading: "H4: «return Math.max(this.left, this.right);»", key: "NYN",
          summary: "The larger end: it does not depend on the order of the ends, but the total does not fix it.",
          steps: [`**E1: N.** «1|2» and «1|3» have the same left end; their hash codes are 2 and 3.`,
            `**E2: Y.** Equal dominoes have the same two ends, maybe swapped, and «max» ignores the order.`,
            `**E3: N.** «0|3» and «1|2» have the same total; their hash codes are 3 and 2.`,
            HASH] },
      ],
    }],
  },
  {
    id: "vmock-q8", q: 8, title: "Test Coverage: Odd Digits", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/**
 * @requires 0 <= n
 * @return the number of odd digits in n written in base 10
 */
static int oddDigits(int n) {
    int odd = 0;
    while (true) {
        if (n % 2 == 1) {
            odd = odd + 1;
        }
        n = n / 10;
        if (n == 0) {
            break;
        }
    }
    return odd;
}
~~~

A «break;» statement exits the enclosing loop. For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «105 / 10» is «10» and «105 % 2» is «1». A number is odd exactly when its last digit is.`,
    parts: [{
      intro: `Each row is a test suite: one test per call. For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «oddDigits»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«oddDigits(0)» «oddDigits(3)»", key: "YNN",
          summary: "Both calls stop after one pass, so the «break» test is never false and the body never runs twice.",
          steps: [`**Statement coverage: yes.**
- The call on 3 runs the increment.
- Both calls reach the division, «break», and «return».`,
            `**Branch coverage: no.**
- The first «if» is false on 0 and true on 3.
- Every call breaks on its first pass, so «if (n == 0)» never takes its false branch, although input 10 would.`,
            `**Loop coverage: no.**
- Both calls run the body once. The call on 0 is not a zero-pass run: the loop enters before the «break».
- No call runs it twice or more, although input 10 would.`,
            COVERAGE] },
        { label: "b", heading: "«oddDigits(24)» «oddDigits(10)»", key: "YYN",
          summary: "Even and odd digits, and the «break» test both ways, but every call has two digits.",
          steps: [`**Statement coverage: yes.**
- The call on 10 sees the digit 1 on its second pass and runs the increment.
- Every statement runs, including the «break» and «return».`,
            `**Branch coverage: yes.**
- The first «if» is false on 4, 2 and 0, and true on 1.
- «if (n == 0)» is false after each call's first pass and true after its last.
- The «while (true)» condition is true on every evaluation; its false branch is unreachable and is not required.`,
            `**Loop coverage: no.**
- Both calls run the body twice.
- No test runs it once, although input 3 would.`,
            COVERAGE] },
        { label: "c", heading: "«oddDigits(5)» «oddDigits(13)» «oddDigits(777)»", key: "YNY",
          summary: "No digit is ever even, so the first «if» never takes its false branch.",
          steps: [`**Statement coverage: yes.**
- Every digit is odd, so the increment runs.
- Every call also reaches the division, «break», and «return».`,
            `**Branch coverage: no.**
- Every digit examined is odd, so the first «if» never takes its false branch.
- That branch is reachable, for example on input 0 or 2.`,
            `**Loop coverage: yes.**
- The body runs once on 5, twice on 13, and three times on 777.
- The condition is always true and the «break» comes after the body's work, so no allowed input runs the body zero times.`,
            COVERAGE] },
        { label: "d", heading: "«oddDigits(0)» «oddDigits(12)» «oddDigits(35)»", key: "YYY",
          summary: "An even digit, odd digits, and one pass and two: everything reachable is covered.",
          steps: [`**Statement coverage: yes.**
- The digit 1 in 12 and both digits of 35 run the increment.
- Every statement runs, including the «break» and «return».`,
            `**Branch coverage: yes.**
- The first «if» is false on 0 and on the 2 in 12, and true on 1, 3 and 5.
- «if (n == 0)» is false after the first pass on 12 and 35, and true at the end of every call.
- The «while (true)» condition has no reachable false branch.`,
            `**Loop coverage: yes.**
- The body runs once on 0, and twice on 12 and 35.
- Zero passes are impossible: the loop enters before the «break».`,
            COVERAGE] },
      ],
    }],
  },
];

export const EXTRA_MOCK_4: Exam = {
  name: "Extra mock midterm 4",
  about: "A fourth new exam, written for this site, not by the course, and tuned to the real midterm's sharpest edge cases.",
  solution: "a worked answer",
  links: [],
  pages: PAGES,
  submit: "exam",
  minutes: 50, // as long as the real midterm
};
