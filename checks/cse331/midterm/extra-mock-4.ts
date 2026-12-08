// A fourth new mock midterm, written to match the 26au midterm's difficulty: the same eight kinds of question and the
// same 72 answer boxes as extra-mock-3.ts. Its traps: a spec that throws against one that empties the list, a
// loop that counts down from the end, a representation whose one method quietly skips the merge the others do, and a
// subclass that never fills but breaks the promise that capacity never changes. Written for this site, not by the
// course. verify.ts recomputes every key it can (questions 2 to 8) by brute force. Same markup as exam.ts.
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
      intro: `Use the course notes' terminology and coverage conventions. «P», «Q» and «R» are logical claims about the program's variables, and «S» is code.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "If «{{ P }} S {{ Q }}» and «{{ P }} S {{ R }}» are both valid, then «{{ P }} S {{ Q and R }}» is valid.", key: "T",
          summary: "True. Every run that ends satisfies both postconditions, so it satisfies their conjunction.",
          steps: [`- Take a run of «S» from a state satisfying «P» that ends.
- The first triple says it ends in «Q»; the second says it ends in «R». So it ends in «Q and R».`,
            `The definition: ${TRIPLE}.`] },
        { label: "b", heading: "A test suite with loop coverage of a method always has branch coverage of it.", key: "F",
          summary: "False. Loop coverage asks only how many times each loop runs, not which way each «if» inside it goes.",
          steps: [`**A counterexample:**
- A loop whose body holds «if (i % 3 == 0) { c = c + 1; }», run 0, 1 and 2 times starting from «i = 1».
- The loop runs 0, 1 and 2 or more times, but the «if» is never true.`,
            COVERAGE] },
        { label: "c", heading: "If «a.equals(b)» is true and «a.hashCode() != b.hashCode()», the class breaks the «hashCode» contract.", key: "T",
          summary: "True. Equal objects must have equal hash codes.",
          steps: [`- The contract asks: whenever «a.equals(b)», «a.hashCode() == b.hashCode()».
- These two objects are equal and their hash codes differ.`,
            HASH] },
        { label: "d", heading: "If «{{ P }} S {{ Q }}» is valid, then «{{ not P }} S {{ not Q }}» is valid.", key: "F",
          summary: "False. The triple promises nothing about states outside «P».",
          steps: [`**A counterexample:**
- «{{ x > 0 }} x = 1; {{ x = 1 }}» is valid.
- «{{ x <= 0 }} x = 1; {{ x != 1 }}» is not: every run ends with «x = 1».`,
            `The definition: ${TRIPLE}.`] },
        { label: "e", heading: "A class's representation invariant must hold at every moment while one of its methods is running.", key: "F",
          summary: "False. A method may break the invariant part way through, as long as it holds again when the method returns.",
          steps: [`- The invariant must hold after the constructor and before and after every public method.
- In between, a method may break it for a while. Appending to one of two lists that must have the same size is an example: the sizes differ until the second «add».`,
            RI] },
        { label: "f", heading: "If specification «S1» is stronger than «S2», every implementation that satisfies «S1» also satisfies «S2».", key: "T",
          summary: "True. That is what stronger means: anything that meets the stronger spec meets the weaker one.",
          steps: [`- «S1» accepts every call «S2» accepts, and on those calls allows only results «S2» allows.
- So an implementation that meets «S1» meets «S2» on every call «S2» asks about.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "vmock-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static void keepFirst(List<Integer> list, int k)». Every call passes a non-null «list». In the specifications, «list0» is «list» as it was when the method was called.

~~~
Spec A
  @requires 0 <= k <= list.size()
  @modifies list
  @effects removes every element at index k or later,
           leaving the others unchanged

Spec B
  @modifies list
  @effects removes every element at index k or later (none
           if k >= list.size()), leaving the others
           unchanged; if k < 0, removes every element

Spec C
  @modifies list
  @effects removes every element at index k or later (none
           if k >= list.size()), leaving the others
           unchanged
  @throws IllegalArgumentException if k < 0, and then list
           is unchanged

Spec D
  @requires 0 <= k
  @modifies list
  @effects leaves list holding min(k, list0.size()) of
           list0's elements, in their original order
~~~`,
    parts: [{
      intro: `For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and B", key: "W",
          summary: "Weaker: B accepts every call and does exactly what A does on the calls A accepts.",
          steps: [`**B's precondition is weaker.**
- B asks nothing; A asks «0 <= k <= list.size()».`,
            `**The postconditions agree on the calls A allows.**
- There «k» is a real cut point, and both keep exactly the first «k» elements.`,
            `**An implementation that shows it:**
- One that meets A and throws when «k > list.size()» does not meet B, which asks for no change.`,
            STRENGTH] },
        { label: "b", heading: "B and C", key: "I",
          summary: "Incomparable: on «k < 0», B empties the list and C throws, and neither allows the other's outcome.",
          steps: [`**The preconditions are the same:** neither asks anything.`,
            `**When «k >= 0»**, the two promise the same thing.`,
            `**When «k < 0»**, they promise different outcomes.
- B promises an empty list and a normal return.
- C promises «IllegalArgumentException» and an unchanged list.
- An implementation that empties the list meets B and not C; one that throws meets C and not B.`,
            `**The trap:** a spec that throws is not weaker or stronger than one that returns normally. On the same call they promise different outcomes.`,
            STRENGTH] },
        { label: "c", heading: "D and A", key: "I",
          summary: "Incomparable: D accepts more calls, but on the calls A accepts it allows lists A forbids.",
          steps: [`**D's precondition is weaker.**
- D accepts «k > list.size()», which A rules out.
- So A cannot be stronger than D.`,
            `**D does not keep A's promise.**
- On «list = [1, 2, 3]» and «k = 2», A allows only «[1, 2]». D also allows «[1, 3]» and «[2, 3]».
- So D cannot be stronger than A either.`,
            `**The trap:** a weaker precondition is only half of "stronger". The postcondition must also be at least as strong on every call the other spec allows.`,
            STRENGTH] },
        { label: "d", heading: "C and D", key: "S",
          summary: "Stronger: C accepts every call, and on D's calls it keeps the first elements, one of the lists D allows.",
          steps: [`**C's precondition is weaker.**
- C accepts «k < 0»; D rules it out.`,
            `**C's postcondition is stronger on the calls D allows.**
- When «k >= 0», C keeps the first «min(k, list0.size())» elements, in order. That is one of the lists D allows.
- D allows any of «list0»'s elements, as long as there are that many and they stay in order.`,
            STRENGTH] },
        { label: "e", heading: "A and C", key: "W",
          summary: "Weaker: C accepts every call and agrees with A on the calls A accepts.",
          steps: [`**C's precondition is weaker.**
- C accepts «k < 0» and «k > list.size()».`,
            `**The postconditions agree on the calls A allows:** both keep exactly the first «k» elements.`,
            STRENGTH] },
        { label: "f", heading: "D and B", key: "W",
          summary: "Weaker: B accepts every call, and on D's calls it gives one of the lists D allows.",
          steps: [`**B's precondition is weaker.**
- B accepts «k < 0»; D rules it out.`,
            `**B's postcondition is stronger on the calls D allows.**
- When «k >= 0», B keeps the first «min(k, list0.size())» elements, which D allows.`,
            `**Why B's behavior on «k < 0» does not matter here:** D makes no promise there, so any outcome B promises is fine.`,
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
        { label: "a", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x > 0 }}
y = x * x;
x = y - x;
{{ x > 0 }}
~~~`,
          summary: "Not valid: «x * x - x» is 0 when «x = 1».",
          steps: [`**Backward**, from the postcondition:
~~~
{{ x * x - x > 0 }}
y = x * x;
{{ y - x > 0 }}
x = y - x;
{{ x > 0 }}
~~~
- «x * x - x» is «x * (x - 1)», which is greater than 0 only when «x > 1» (for positive «x»).
- «x > 0» lets in «x = 1».`,
            `**A counterexample:** «x = 1». Then «y = 1», «x = 0», and «0 > 0» is false.`,
            `The rules: Lecture 7's ${ASSIGN} and ${SEQ}.`] },
        { label: "b", heading: "Hoare triple", key: "T",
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
        { label: "c", heading: "Hoare triple", key: "T",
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
        { label: "d", heading: "Hoare triple", key: "F",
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
        { label: "e", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x >= 0 and y = 0 }}
while (x > 0) {
    x = x - 2;
    y = y + 1;
}
{{ x = 0 }}
~~~`,
          summary: "Not valid: an odd «x» steps over 0 and ends at -1.",
          steps: [`**A counterexample:**
- Start from «x = 1» and «y = 0».
- One pass gives «x = -1», and the loop stops. «-1 = 0» is false.`,
            `**What the loop does give:** with invariant «x >= -1», the loop ends with «x = 0» or «x = -1».`,
            `The rule: ${LOOP_RULE}.`] },
        { label: "f", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = y }}
while (x > 0) {
    x = x - 1;
    y = y - 1;
}
{{ x = y and y <= 0 }}
~~~`,
          summary: "Valid: «x = y» is an invariant, and the loop stops only once «x <= 0».",
          steps: [`**With invariant «x = y»:**
1. Check (1): the precondition is the invariant.
2. Check (2): the body takes 1 from both, so they stay equal.
3. Check (3): the invariant and the false condition «x <= 0» give «y = x <= 0».`,
            `The rule: ${LOOP_RULE}.`] },
      ],
    }],
  },
  {
    id: "vmock-q4", q: 4, title: "Loop Checks: Count Zeros from the End", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a»; «n» may be 0. «a[l..r]» is the slice starting at «l» and ending just before «r», and «zeros(a[l..r])» is the number of 0s in it. «i» and «c» are «int»s. The loop walks from the end of «a» toward the start.

~~~
{{ i = n and c = 0 }}
{{ Inv: I }}
while (i > 0) {
    i = i - 1;
    if (a[i] == 0) {
        c = c + 1;
    }
}
{{ c = zeros(a[0..n]) }}
~~~`,
    parts: [{
      intro: `Each row is a candidate loop invariant «I». With «P» the precondition on the line above «Inv», «c» the loop's condition, and «Q» the postcondition just after the loop, the rule for a while loop asks three checks of «I»:
- **Check (1):** «P» implies «I».
- **Check (2):** «{{ I and i > 0 }} body {{ I }}» is valid.
- **Check (3):** «I and i <= 0» implies «Q».

Every check may use the stated array shape; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches.

For each candidate «I», write in each check's box:
- **Y** if the check passes
- **N** if it fails`,
      boxes: LOOP_BOXES,
      items: [
        { label: "a", heading: "«I» = «{{ 0 <= i <= n and c = zeros(a[i..n]) }}»", key: "YYY",
          summary: "The invariant: «c» counts the zeros in the part already walked, which is the end of the array.",
          steps: [`**Check (1) passes.** «i = n», so «a[i..n]» is empty, and «c = 0».`,
            `**Check (2) passes.**
- The body first sets «i» to «i - 1», then looks at «a[i]», the one element the slice grew by.
- If it is 0, «c» goes up by one, as «zeros(a[i..n])» does. Otherwise neither changes.
- «i > 0» before, so «0 <= i» after.`,
            `**Check (3) passes.** «0 <= i» and «i <= 0» give «i = 0», so «a[i..n]» is all of «a».`,
            `**The trap:** the loop walks backward, so the part it has seen is the end slice «a[i..n]», not the start.`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 0 <= i <= n and c <= zeros(a[i..n]) }}»", key: "YYN",
          summary: "True at the start and kept by the body, but «<=» is too weak to give the count at the end.",
          steps: [`**Check (1) passes.** «c = 0» and the slice is empty.`,
            `**Check (2) passes.** The body adds one to «c» exactly when it adds one to «zeros(a[i..n])».`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 0; c = 0».
  - The candidate is true: «0 <= 1».
  - The condition is false.
  - The postcondition is false: «a» holds one 0, and «c = 0».`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 0 <= i <= n and c = zeros(a[0..i]) }}»", key: "NNN",
          summary: "It counts the part not yet walked, which is the wrong slice at every step.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; c = 0».
  - The precondition is true.
  - The candidate is false: «a[0..1]» holds one 0.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 1; a = [0]; i = 1; c = 1».
  - The candidate and the condition are true.
  - After: «i = 0» and «c = 2», but «a[0..0]» is empty.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 0; c = 0».
  - The candidate is true: «a[0..0]» is empty.
  - The postcondition is false: «a» holds one 0.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ 0 < i <= n and c = zeros(a[i..n]) }}»", key: "NNY",
          summary: "«0 < i» is false at the start on an empty array, and after the last pass.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 0; a = []; i = 0; c = 0». The precondition is true, but «0 < i» is false.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 1; a = [1]; i = 1; c = 0».
  - After: «i = 0», so «0 < i» is false.`,
            `**Check (3) passes.** The candidate says «i > 0», so it and «i <= 0» are never both true: the check holds vacuously.`,
            `**The point:** a candidate that rules out the exit state passes check (3) for free, and fails check (2) because the loop does reach that state.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 0 <= i <= n and c = zeros(a[i..n]) and c <= i }}»", key: "YNY",
          summary: "The true invariant plus «c <= i», which the zeros at the end of the array break.",
          steps: [`**Check (1) passes.** «c = 0 <= n = i».`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 2; a = [0, 0]; i = 1; c = 1».
  - The candidate and the condition are true: «a[1..2]» holds one 0, and «1 <= 1».
  - After: «i = 0» and «c = 2», and «2 <= 0» is false.`,
            `**Check (3) passes.** It contains candidate a, which passes check (3).`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 0 <= i <= n and c + zeros(a[0..i]) = zeros(a[0..n]) }}»", key: "YYY",
          summary: "The same claim as candidate a, written another way.",
          steps: [`**Rewrite it first.**
- «zeros(a[0..n])» is «zeros(a[0..i]) + zeros(a[i..n])».
- So the candidate says «c = zeros(a[i..n])»: it is candidate a.`,
            `**So all three checks pass,** for the reasons given in a.`,
            `**The trap:** it looks like a claim about the start of the array, which candidate c showed is wrong. It is the whole count minus the start.`,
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
          { label: "b", heading: "No char is held by two different runs", key: "F",
            summary: "False: a char can come back after a different one.",
            steps: [`**A counterexample:**
- «append('a')», «append('b')», «append('a')».
- The last «append» sees «'b'» at the end, so it starts a new run: «chars = ['a', 'b', 'a']».`,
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
            steps: [`**Three runs tell them apart:**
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
    listing: `Every class below extends this one.

~~~
/** A shelf of books, in order, holding at most capacity()
 *  books. Each shelf's capacity is set when it is made
 *  and never changes.
 */
public class Shelf {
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
      intro: `Compare public instance methods and class-wide promises. Ignore constructor signatures. Every method leaves unmentioned abstract state unchanged.

Each class overrides or adds the methods shown and inherits the rest. Consider each class independently. All the classes are legal Java.

For each class, write in its box:
- **Y** if it is a behavioral subtype of «Shelf»
- **N** if it is not`,
      boxes: SUB_BOX,
      items: [
        { label: "a", heading: "«TolerantShelf» overrides «take»", key: "Y",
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
        { label: "e", heading: "«SortedShelf» overrides «put»", key: "N",
          prompt: `~~~
public class SortedShelf extends Shelf {
    /** @requires book != null
     *  @modifies this
     *  @effects adds book in alphabetical order if
     *      size() < capacity()
     *  @return true if book was added, false if the shelf
     *      was full, and then nothing changes
     */
    public boolean put(String book) { ... }
}
~~~`,
          summary: "Not a subtype: «Shelf» promises the new book goes at the end.",
          steps: [`- Start with an empty shelf of capacity 2, «put("b")», then «put("a")».
- «Shelf» promises the order «"b"», «"a"», and the next «take()» returns «"a"».
- «SortedShelf» gives «"a"», «"b"», and «take()» returns «"b"».`,
            SUBTYPE] },
        { label: "f", heading: "«NullSafeShelf» overrides «put»", key: "Y",
          prompt: `~~~
public class NullSafeShelf extends Shelf {
    /** @modifies this
     *  @effects adds book at the end if book != null and
     *      size() < capacity()
     *  @return true if book was added, false if book was
     *      null or the shelf was full, and then nothing
     *      changes
     */
    public boolean put(String book) { ... }
}
~~~`,
          summary: "Subtype: it also accepts null, and on every call «Shelf» allows it does what «Shelf» promises.",
          steps: [`- Its precondition is weaker: it drops «book != null».
- On every call «Shelf» allows, «book» is not null, so it adds the book at the end if there is room and returns whether it did.`,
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
    id: "vmock-q8", q: 8, title: "Test Coverage: Multiples of Three", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments.

~~~
/**
 * @requires 0 <= n
 * @return how many of 1, 2, ..., n are multiples of 3
 */
static int threes(int n) {
    int c = 0;
    int i = 1;
    while (i <= n) {
        if (i % 3 == 0) {
            c = c + 1;
        }
        i = i + 1;
    }
    return c;
}
~~~

For positive integers, «%» gives the remainder: «7 % 3» is «1».`,
    parts: [{
      intro: `Each row is a test suite: one test per call. A kind of coverage asks only for the statements, branches and numbers of loop passes that some allowed input reaches.

For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «threes»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«threes(5)»", key: "YYN",
          summary: "It reaches 3, so the «if» goes both ways, but it is one loop count.",
          steps: [`**Statement coverage: yes.** At «i = 3», «c = c + 1» runs.`,
            `**Branch coverage: yes.**
- The «if» is true at 3 and false at 1, 2, 4 and 5.
- The loop condition is true five times and then false.`,
            `**Loop coverage: no.** The body runs five times. Inputs 0 and 1 would run it zero times and once, and no test does.`,
            COVERAGE] },
        { label: "b", heading: "«threes(0)» «threes(1)» «threes(2)»", key: "NNY",
          summary: "Zero, one and two passes, but none of them reaches a multiple of 3.",
          steps: [`**Statement coverage: no.** «i» never reaches 3, so «c = c + 1» never runs.`,
            `**Branch coverage: no.** The «if» is never true.`,
            `**Loop coverage: yes.** 0 runs the body zero times, 1 runs it once, and 2 runs it twice.`,
            COVERAGE] },
        { label: "c", heading: "«threes(2)»", key: "NNN",
          summary: "Two passes, neither of them on a multiple of 3.",
          steps: [`**Statement coverage: no.** «c = c + 1» never runs.`,
            `**Branch coverage: no.** The «if» is never true.`,
            `**Loop coverage: no.** Only the two-pass count. Zero passes are reachable here, unlike a method that requires «0 < n», and so is one pass.`,
            COVERAGE] },
        { label: "d", heading: "«threes(1)» «threes(0)» «threes(3)»", key: "YYY",
          summary: "Every loop count, and 3 makes the «if» true.",
          steps: [`**Statement coverage: yes.** 3 runs «c = c + 1».`,
            `**Branch coverage: yes.**
- The «if» is true at 3 and false at 1.
- The loop condition is false at once on 0, and true then false on the others.`,
            `**Loop coverage: yes.** Zero passes on 0, one on 1, three on 3.`,
            COVERAGE] },
      ],
    }],
  },
];

export const EXTRA_MOCK_4: Exam = {
  name: "Extra mock midterm 4",
  about: "A fourth new exam, written for this site to match the real midterm's difficulty, not by the course.",
  solution: "a worked answer",
  links: [],
  pages: PAGES,
  submit: "page",
};
