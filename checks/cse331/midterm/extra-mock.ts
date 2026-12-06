// A new mock midterm in the 26au midterm's format: the same eight kinds of question in the same order, with new code
// in each. Written for this site, not by the course. verify.ts recomputes every key it can (questions 2 to 8) by
// brute force. Same markup as exam.ts.
import { ASSIGN, COND, COVERAGE, HASH, LOOP_BOXES, RI, STRENGTH, SUBTYPE, TF, WHILE, YN } from "./exam.ts";
import type { Box, Exam, ExamPage } from "./exam.ts";

const AF = "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions).";
const SEQ = "[The rule for a sequence](L/lecture07-reasoning/notes.html#the-rule-for-a-sequence)";
const SUB_BOX: Box[] = [{ label: "Subtype?", options: { Y: "Y, subtype", N: "N, not a subtype" } }];
const LAST = "One that returns the last index of «x» when «x» occurs";

const PAGES: ExamPage[] = [
  {
    id: "xmock-q1", q: 1, title: "Concepts: True or False", points: "12 points",
    parts: [{
      intro: `Use the course notes' terminology and coverage conventions.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "For code without loops, backward reasoning from a given postcondition finds the weakest precondition.", key: "T",
          summary: "True. Backward reasoning finds exactly the states from which the code reaches the postcondition.",
          steps: [`- Any stronger claim would rule out some states from which the code still reaches the postcondition.
- Forward reasoning is the other direction: from a precondition it finds the strongest postcondition.`,
            "The rule: Lecture 7's [Two directions](L/lecture07-reasoning/notes.html#two-directions)."] },
        { label: "b", heading: "A method may throw an «IllegalArgumentException» without declaring it in a «throws» clause.", key: "T",
          summary: "True. «IllegalArgumentException» extends «RuntimeException», so it is unchecked.",
          steps: [`- Only checked exceptions, which extend «Exception» but not «RuntimeException», must appear in a «throws» clause.
- The specification should still name it in a «@throws» tag. That is documentation, not a compiler requirement.`,
            "The rule: Lecture 6's [A checked exception](L/lecture06-errors/notes.html#a-checked-exception)."] },
        { label: "c", heading: "If specification S1 is stronger than specification S2, then S1's precondition is at least as strong as S2's.", key: "F",
          summary: "False. A stronger specification asks no more: its precondition is weaker or the same.",
          steps: [`- A stronger specification can replace the weaker one for every client, so it must accept every call the weaker one accepts.
- Its postcondition is the part that is at least as strong.`,
            STRENGTH] },
        { label: "d", heading: "The abstraction function must map every value of the fields, including values that break the representation invariant, to an abstract state.", key: "F",
          summary: "False. The abstraction function maps only the field values the representation invariant allows.",
          steps: [`- Field values that break the invariant stand for no abstract state, so the abstraction function need not say anything about them.
- That is why a method may assume the invariant when it starts: only then do the fields mean something.`,
            AF] },
        { label: "e", heading: "If «a.equals(b)» is true, then «a.hashCode() == b.hashCode()» must be true.", key: "T",
          summary: "True. Equal objects must have equal hash codes.",
          steps: [`- A «HashSet» looks only in the bucket for the hash code, so an equal object with a different hash code would never be found.
- The converse is not required: unequal objects may share a hash code.`,
            HASH] },
        { label: "f", heading: "Every test suite that achieves statement coverage of a method also achieves branch coverage of that method.", key: "F",
          summary: "False. Branch coverage includes statement coverage, not the other way around.",
          steps: [`- An «if» with no «else» shows it: one test that makes the condition true runs every statement.
- The false outcome of that «if» is still untested.`,
            "The relationship: Lecture 5's [When to stop](L/lecture05-coverage/notes.html#when-to-stop)."] },
      ],
    }],
  },
  {
    id: "xmock-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static int find(List<Integer> list, int x)». Every call passes a non-null «list», and the method does not change it.

~~~
Spec A
  @requires x occurs in list
  @return an index i such that list.get(i) == x

Spec B
  @return the smallest index i such that list.get(i) == x,
           or -1 if x does not occur in list

Spec C
  @requires x occurs in list
  @return the smallest index i such that list.get(i) == x

Spec D
  @return an index i such that list.get(i) == x if x occurs
           in list; otherwise any negative number
~~~`,
    parts: [{
      intro: `For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and B", key: "W",
          summary: "Weaker: A asks more than B and promises less on the calls A allows.",
          steps: [`**B's precondition is weaker.**
- B asks nothing; A asks that «x» occur in «list».`,
            `**B's postcondition is stronger.**
- A allows only calls where «x» occurs, so compare them on those calls.
- B allows one result there, the smallest index of «x». A allows it too.
- A allows more: on «[1, 1]» with «x = 1», A allows 0 or 1, and B allows only 0.`,
            `**An implementation that shows it:**
- ${LAST}, and -1 otherwise, meets A and not B: on «[1, 1]» with «x = 1» it returns 1.`,
            STRENGTH] },
        { label: "b", heading: "C and A", key: "S",
          summary: "Stronger: C asks the same as A and promises more.",
          steps: [`**The preconditions are the same.**
- Both ask that «x» occur in «list».`,
            `**C's postcondition is stronger.**
- C allows one result, the smallest index of «x», and A allows it too.
- A also allows any later index of «x».`,
            `**An implementation that shows it:**
- ${LAST} meets A and not C: on «[1, 1]» with «x = 1» it returns 1, and C asks for 0.`,
            STRENGTH] },
        { label: "c", heading: "B and C", key: "S",
          summary: "Stronger: B asks less than C and promises the same on the calls C allows.",
          steps: [`**B's precondition is weaker.**
- B asks nothing; C asks that «x» occur in «list».`,
            `**The postconditions agree on the calls C allows.**
- Where «x» occurs, both allow only the smallest index of «x».
- B promises more only where «x» does not occur, which C's precondition rules out.`,
            `**An implementation that shows it:**
- One that returns the smallest index of «x» when «x» occurs, and 0 otherwise, meets C and not B: on «[2]» with «x = 1» it returns 0, and B asks for -1.`,
            STRENGTH] },
        { label: "d", heading: "C and D", key: "I",
          summary: "Incomparable: C asks more than D, but promises more on the calls C allows.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; C asks that «x» occur in «list».
- So C cannot be stronger than D.`,
            `**C's postcondition is stronger.**
- On the calls C allows, C allows only the smallest index of «x»; D allows any index of «x».
- On «[1, 1]» with «x = 1», D allows 1 and C does not.
- So D cannot be stronger than C either.`,
            `**Two implementations that show it:**
- One that returns the smallest index of «x» when «x» occurs, and 0 otherwise, meets C and not D: on «[2]» with «x = 1» it returns 0, and D asks for a negative number.
- ${LAST}, and -1 otherwise, meets D and not C: on «[1, 1]» with «x = 1» it returns 1.`,
            STRENGTH] },
        { label: "e", heading: "D and A", key: "S",
          summary: "Stronger: D asks less than A and promises the same on the calls A allows.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; A asks that «x» occur in «list».`,
            `**The postconditions agree on the calls A allows.**
- Where «x» occurs, both allow exactly the indexes of «x».
- D promises more only where «x» does not occur, which A's precondition rules out.`,
            `**An implementation that shows it:**
- ${LAST}, and 0 otherwise, meets A and not D: on «[2]» with «x = 1» it returns 0, and D asks for a negative number.`,
            STRENGTH] },
        { label: "f", heading: "D and B", key: "W",
          summary: "Weaker: D asks the same as B and promises less.",
          steps: [`**The preconditions are the same.**
- Neither asks anything.`,
            `**B's postcondition is stronger.**
- B allows one result: the smallest index of «x», or -1. D allows it too, since -1 is negative.
- D allows more: on «[1, 1]» with «x = 1» it allows 1, and on «[2]» with «x = 1» it allows -7.`,
            `**An implementation that shows it:**
- ${LAST}, and -1 otherwise, meets D and not B: on «[1, 1]» with «x = 1» it returns 1, and B asks for 0.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "xmock-q3", q: 3, title: "Hoare Triples", points: "36 points",
    parts: [{
      intro: `Each row is a Hoare triple. All variables have type «int». You may assume no arithmetic here ever overflows.

For each triple, write in its box:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: { T: "T, valid", F: "F, not valid" } }], work: true,
      items: [
        { label: "a", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = y }}
x = x + 1;
y = y + 1;
{{ x = y }}
~~~`,
          summary: "Valid: both sides grow by 1.",
          steps: [`**Backward**, from the postcondition:
~~~
{{ x = y }}
{{ x + 1 = y + 1 }}
x = x + 1;
{{ x = y + 1 }}
y = y + 1;
{{ x = y }}
~~~
1. Before «y = y + 1», put «y + 1» for «y» in the postcondition.
2. Before «x = x + 1», put «x + 1» for «x» in the claim below it.
3. «x + 1 = y + 1» is the same claim as «x = y», so the precondition implies the weakest precondition.`,
            `The rules: Lecture 7's ${ASSIGN} and ${SEQ}.`] },
        { label: "b", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ 0 < x }}
y = x - 1;
{{ 0 < y }}
~~~`,
          summary: "Not valid: «x = 1» makes «y» 0.",
          steps: [`**A counterexample:**
- Start from «x = 1», which the precondition allows.
- The assignment makes «y = 0».
- «0 < 0» is false.`,
            `**Where backward reasoning stops:**
- Backward reasoning needs «0 < x - 1», that is, «1 < x».
- The precondition allows «x = 1».`,
            `The rule: Lecture 7's ${ASSIGN}.`] },
        { label: "c", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
if (x < y) {
    z = y;
} else {
    z = x;
}
{{ x <= z and y <= z }}
~~~`,
          summary: "Valid: each branch sets «z» to the larger of «x» and «y».",
          steps: [`**Forward**, from the precondition:
~~~
{{ true }}
if (x < y) {
    {{ x < y }}
    z = y;
    {{ x < y and z = y }}
} else {
    {{ y <= x }}
    z = x;
    {{ y <= x and z = x }}
}
{{ (x < y and z = y) or (y <= x and z = x) }}
{{ x <= z and y <= z }}
~~~
1. The conditional rule adds «x < y» in the true branch and «y <= x» in the false branch.
2. Each assignment adds what it sets «z» to.
3. In the first case «x < y = z»; in the second «y <= x = z». Either way both claims of the postcondition hold.`,
            `The rules: Lecture 7's ${COND} and ${ASSIGN}.`] },
        { label: "d", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x = 0 or x = 1 }}
if (x == 0) {
    x = 1;
} else {
    x = 0;
}
y = x;
{{ x + y = 1 }}
~~~`,
          summary: "Not valid: «y» copies «x», so «x + y» is 0 or 2.",
          steps: [`**A counterexample:**
- Start from «x = 0».
- The true branch makes «x = 1».
- «y = x» makes «y = 1».
- «x + y» is 2, so «x + y = 1» is false.`,
            `**Where backward reasoning stops:**
- Before «y = x», the postcondition becomes «x + x = 1», which no «int» satisfies.
- So the weakest precondition is «false», and the given precondition does not imply it.`,
            `The rules: Lecture 7's ${COND} and ${SEQ}.`] },
        { label: "e", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x < 10 }}
while (x < 10) {
    x = x + 3;
}
{{ x = 10 }}
~~~`,
          summary: "Not valid: steps of 3 can jump past 10.",
          steps: [`**A counterexample:**
- Start from «x = 3», which the precondition allows.
- The body runs three times: «x» becomes 6, 9, then 12.
- The condition is now false, so the loop ends with «x = 12», and «x = 10» is false.`,
            `**What the loop does promise:**
- At exit, the false condition gives «10 <= x».
- The loop ends at exactly 10 only when «x» starts 1 more than a multiple of 3.`,
            "The rules: Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple) and Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop)."] },
        { label: "f", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
while (x != 0) {
    x = x - 1;
}
{{ x = 0 }}
~~~`,
          summary: "Valid: every run that ends, ends with «x = 0»; runs from a negative «x» never end.",
          steps: [`**With invariant «true»:**
1. Check (1): the precondition «true» implies «true».
2. Check (2): the body keeps «true».
3. Check (3): «true» and the false condition, «x = 0», imply the postcondition.`,
            `**Runs that never end:**
- From «x = -1», the body makes «x» -2, -3, and so on, so the loop never ends.
- A valid triple asks only about runs that end, so these runs do not make it invalid.`,
            "The rules: Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple) and Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop)."] },
      ],
    }],
  },
  {
    id: "xmock-q4", q: 4, title: "Loop Checks: Find the Largest Element", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a» and assume «0 < n». «a[l..r]» is the slice starting at «l» and ending just before «r». «i» and «m» are «int»s. You may assume no arithmetic here ever overflows. «max of a[l..r]» is the largest value in a nonempty slice.

~~~
{{ i = 1 and m = a[0] }}
{{ Inv: I }}
while (i < n) {
    if (m < a[i]) {
        m = a[i];
    }
    i = i + 1;
}
{{ m = max of a }}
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
        { label: "a", heading: "«I» = «{{ 1 <= i <= n and m = max of a[0..i] }}»", key: "YYY",
          summary: "The invariant: «m» is the largest value seen so far.",
          steps: [`**Check (1) passes.**
- With «i = 1» the prefix is «a[0..1]», whose largest value is «a[0] = m».`,
            `**Check (2) passes.**
- The body makes «m» the larger of «m» and «a[i]», the largest of the prefix one element longer.
- The condition «i < n» keeps the new «i» at most «n».`,
            `**Check (3) passes.**
- The bounds and the false condition give «i = n», so the prefix is all of «a».`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 1 <= i <= n and m is an element of a[0..i] }}»", key: "YYN",
          summary: "True all along, but too weak: an element is not necessarily the largest.",
          steps: [`**Check (1) passes.**
- «m = a[0]», an element of «a[0..1]».`,
            `**Check (2) passes.**
- The body leaves «m» alone or sets it to «a[i]». Either way it is an element of «a[0..i + 1]».`,
            `**Check (3) fails.**
- **A counterexample:** «n = 2; a = [0, 1]; i = 2; m = 0».
  - The candidate is true: 0 is an element of the array.
  - The condition is false.
  - The postcondition is false: the largest value is 1.`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 1 <= i <= n and every element of a[0..i] is at most m }}»", key: "YYN",
          summary: "True all along, but too weak: «m» may be larger than every element without being one.",
          steps: [`**Check (1) passes.**
- The only element of «a[0..1]» is «a[0] = m».`,
            `**Check (2) passes.**
- The body makes «m» at least «a[i]» and never smaller, so every element of the longer prefix is at most «m».`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; m = 5».
  - The candidate is true: 0 is at most 5.
  - The condition is false.
  - The postcondition is false: the largest value is 0, not 5.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ i = 1 and m = a[0] }}»", key: "YNY",
          summary: "The precondition itself: true at the start, broken by the first pass.",
          steps: [`**Check (1) passes.**
- This candidate is the given precondition.`,
            `**Check (2) fails.**
- Every pass makes «i» 2.
- **A counterexample:** before, «n = 2; a = [0, 0]; i = 1; m = 0».
  - The candidate and the condition are true.
  - After: «i = 2», so the candidate is false.`,
            `**Check (3) passes.**
- «i = 1» and «not (i < n)» give «n <= 1», and «0 < n» makes «n = 1».
- The one element is «a[0] = m», so «m» is the largest.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 1 <= i <= n and m = max of a }}»", key: "NYY",
          summary: "It names the goal, which need not hold at the start.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 2; a = [0, 1]; i = 1; m = 0».
  - The precondition is true.
  - The candidate is false: the largest value is 1.`,
            `**Check (2) passes.**
- «m» is already the largest value, so «m < a[i]» is false and «m» stays.
- The condition «i < n» keeps the new «i» at most «n».`,
            `**Check (3) passes.**
- The candidate contains the postcondition.`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 1 <= i < n and m = max of a[0..i] }}»", key: "NNY",
          summary: "The upper bound is strict, so the state at exit can never satisfy it.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [0]; i = 1; m = 0».
  - The precondition is true.
  - The candidate is false: «1 < 1» is false.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 2; a = [0, 1]; i = 1; m = 0».
  - The candidate and the condition are true.
  - After: «i = 2; m = 1», and «2 < 2» is false.`,
            `**Check (3) passes.**
- The candidate's «i < n» and the false condition's «n <= i» contradict, so no state satisfies both, and the check passes vacuously.`,
            WHILE] },
      ],
    }],
  },
  {
    id: "xmock-q5", q: 5, title: "A Queue in a Circular Array", points: "36 points",
    listing: `Here is a class «BoundedQueue», with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/** A first-in, first-out queue of ints that holds at most
 *  a fixed number of values, its capacity. */
class BoundedQueue {
    private int[] items; // RI: ...
    private int front;   // AF(this) = ...
    private int size;

    /**
     * @requires 0 < capacity
     * @effects makes an empty queue with the given capacity
     */
    BoundedQueue(int capacity) {
        items = new int[capacity]; front = 0; size = 0;
    }

    /**
     * @requires size() is less than the capacity
     * @modifies this
     * @effects adds x at the back
     */
    void enqueue(int x) {
        items[(front + size) % items.length] = x;
        size = size + 1;
    }

    /**
     * @requires 0 < size()
     * @modifies this
     * @effects removes the value at the front
     * @return the value removed
     */
    int dequeue() {
        int x = items[front];
        front = (front + 1) % items.length;
        size = size - 1;
        return x;
    }

    /** @return the number of values in the queue */
    int size() { return size; }
}
~~~

For nonnegative «a» and positive «b», «a % b» is the remainder, from 0 to «b - 1». «dequeue» leaves the old value in the array.`,
    parts: [
      {
        intro: `**Part 1.** Assume every call satisfies its precondition. For each claim, write in its box:
- **T** if it is true of every «BoundedQueue» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every queue?", options: { T: "T, always true", F: "F, not always" } }],
        items: [
          { label: "a", heading: "«0 <= front < items.length»", key: "T",
            summary: "True: «front» only ever changes to a remainder of «items.length».",
            steps: [`**The constructor makes it true.**
- It sets «front» to 0, and its precondition makes «items.length» positive.`,
              `**Each method keeps it true.**
- «enqueue» does not change «front».
- «dequeue» sets «front» to «(front + 1) % items.length», which is from 0 to «items.length - 1».
- «size()» changes nothing.`,
              RI] },
          { label: "b", heading: "«0 <= size <= items.length»", key: "T",
            summary: "True: the preconditions stop «size» from leaving that range.",
            steps: [`**The constructor makes it true.**
- It sets «size» to 0.`,
              `**Each method keeps it true.**
- «enqueue» requires «size» below the capacity, «items.length», so «size + 1» is at most «items.length».
- «dequeue» requires «0 < size», so «size - 1» is at least 0.
- «size()» changes nothing.`,
              `**Why the preconditions count:**
- The claim relies on every call satisfying its precondition, as the instructions say. An «enqueue» on a full queue would break it.`,
              RI] },
          { label: "c", heading: "«front + size <= items.length»", key: "F",
            summary: "False: once the queue wraps around the end of the array, «front + size» passes «items.length».",
            steps: [`**A counterexample:**
- «new BoundedQueue(2)», then «enqueue(1)», «enqueue(2)», «dequeue()», «enqueue(3)».
- The last «enqueue» writes at index «(1 + 1) % 2 = 0».
- The fields are «items = [3, 2]», «front = 1», «size = 2», and «1 + 2 <= 2» is false.
- That state is correct: the queue holds 2 then 3, wrapped around the end of the array.`,
              RI] },
          { label: "d", heading: "If «size == 0», then «front == 0»", key: "F",
            summary: "False: an empty queue can start anywhere in the array.",
            steps: [`**A counterexample:**
- «new BoundedQueue(2)», then «enqueue(1)», «dequeue()».
- The queue is empty, so «size» is 0, but «dequeue» moved «front» to 1.`,
              RI] },
          { label: "e", heading: "«front + size < 2 * items.length»", key: "T",
            summary: "True: it follows from claims a and b.",
            steps: [`- Claim a gives «front <= items.length - 1».
- Claim b gives «size <= items.length».
- Adding them, «front + size <= 2 * items.length - 1».
- So the index «front + size» never wraps around more than once, which is why one «%» is enough.`,
              RI] },
        ],
      },
      {
        intro: `**Part 2.** Which is the abstraction function? Write its letter in the box. Each option lists the queue's values, front first:
- **A.** «items[0]», «items[1]», …, «items[size - 1]»
- **B.** «items[(front + j) % items.length]» for «j» from 0 to «size - 1»
- **C.** «items[(front + size - 1 - j) % items.length]» for «j» from 0 to «size - 1»
- **D.** «items[(front + j) % items.length]» for «j» from 0 to «items.length - 1»

An empty range lists no values.`,
        boxes: [{ label: "AF(this) = option", options: { A: "A", B: "B", C: "C", D: "D" } }],
        items: [
          { label: "f", heading: "«AF(this)»", key: "B",
            summary: "B: the queue is the «size» values starting at «front», wrapping around the end of the array.",
            steps: [`**What the fields hold:**
- «dequeue» returns «items[front]», so the front value is at index «front».
- «enqueue» writes at «(front + size) % items.length», just past the last value, wrapping to 0 at the end.
- So the values, front first, are at «front», «front + 1», …, «size» of them, each index taken «% items.length». That is B.`,
              `**One run tells them apart:**
- «new BoundedQueue(3)», then «enqueue(1)», «enqueue(2)», «dequeue()», «dequeue()», «enqueue(3)», «enqueue(4)».
- The queue holds 3 then 4. The fields are «items = [4, 2, 3]», «front = 2», «size = 2».
  - A gives «[4, 2]»: it ignores «front».
  - B gives «[3, 4]».
  - C gives «[4, 3]»: the right values, newest first.
  - D gives «[3, 4, 2]»: it adds the stale 2 that «dequeue» left behind.`,
              AF] },
        ],
      },
    ],
  },
  {
    id: "xmock-q6", q: 6, title: "Behavioral Subtyping: Bank Accounts", points: "36 points",
    listing: `Every class below extends this one. Amounts and balances are in cents.

~~~
/** A bank account. Its balance is never negative. */
public class Account {
    /** @effects makes an account with balance 0 */
    public Account() { ... }

    /** @requires 0 < amount
     * @modifies this
     * @effects getBalance() = getBalance_0 + amount
     */
    public void deposit(int amount) { ... }

    /** @requires 0 < amount and amount <= getBalance()
     * @modifies this
     * @effects getBalance() = getBalance_0 - amount
     */
    public void withdraw(int amount) { ... }

    /** @return the balance */
    public int getBalance() { ... }
}
~~~`,
    parts: [{
      intro: `Compare public instance methods and class-wide promises. Ignore constructor signatures. You may assume no arithmetic here ever overflows. «getBalance_0» means the balance at method entry. Every method leaves unmentioned abstract state unchanged.

Each class overrides one method of «Account» and inherits the rest; it may add methods of its own. Consider each class independently. All the classes are legal Java.

For each class, write in its box:
- **Y** if it is a behavioral subtype of «Account»
- **N** if it is not`,
      boxes: SUB_BOX,
      items: [
        { label: "a", heading: "«FeeAccount» overrides «withdraw»", key: "N",
          prompt: `~~~
/** An account that charges 1 cent per withdrawal. */
public class FeeAccount extends Account {
    /** @requires 0 < amount and amount + 1 <= getBalance()
     * @modifies this
     * @effects getBalance() = getBalance_0 - amount - 1
     */
    public void withdraw(int amount) { ... }
}
~~~`,
          summary: "Not a subtype: it asks more and promises a different balance.",
          steps: [`- **A call it rejects:** with balance 5, «withdraw(5)» meets «Account»'s precondition but not «FeeAccount»'s.
- **A promise it breaks:** with balance 5, «withdraw(1)» must leave 4, and «FeeAccount» leaves 3.
- Either one alone would make the answer N.`,
            SUBTYPE] },
        { label: "b", heading: "«FlexibleAccount» overrides «withdraw»", key: "Y",
          prompt: `~~~
public class FlexibleAccount extends Account {
    /** @requires 0 < amount
     * @modifies this
     * @effects if amount <= getBalance_0, getBalance() =
     *     getBalance_0 - amount; otherwise leaves the balance
     *     unchanged
     */
    public void withdraw(int amount) { ... }
}
~~~`,
          summary: "Subtype: it asks less and keeps every promise on the calls «Account» allows.",
          steps: [`- Its precondition is weaker: it drops «amount <= getBalance()».
- On every call «Account» allows, «amount <= getBalance_0», so it subtracts «amount» exactly as promised.
- On the extra calls it allows, it leaves the balance alone, so the balance stays nonnegative.`,
            SUBTYPE] },
        { label: "c", heading: "«CappedAccount» overrides «deposit»", key: "N",
          prompt: `~~~
public class CappedAccount extends Account {
    /** @requires 0 < amount and amount <= 100
     * @modifies this
     * @effects getBalance() = getBalance_0 + amount
     */
    public void deposit(int amount) { ... }
}
~~~`,
          summary: "Not a subtype: its precondition is stronger.",
          steps: [`- «deposit(150)» meets «Account»'s precondition, «0 < amount».
- It breaks «CappedAccount»'s, so a client written for «Account» may make a call this class does not allow.
- The promised effect is the same, but a stronger precondition alone is enough to answer N.`,
            SUBTYPE] },
        { label: "d", heading: "«StrictAccount» overrides «withdraw»", key: "Y",
          prompt: `~~~
public class StrictAccount extends Account {
    /** @requires 0 < amount
     * @modifies this
     * @effects if amount <= getBalance_0, getBalance() =
     *     getBalance_0 - amount
     * @throws IllegalArgumentException if getBalance_0 < amount,
     *     leaving the balance unchanged
     */
    public void withdraw(int amount) { ... }
}
~~~`,
          summary: "Subtype: it throws only on calls «Account» never allows.",
          steps: [`- Its precondition is weaker: it drops «amount <= getBalance()» and handles that case with an exception.
- On every call «Account» allows, the balance is at least «amount», so it does not throw and subtracts «amount» as promised.
- «IllegalArgumentException» is unchecked, so overriding with it is legal Java.`,
            SUBTYPE] },
        { label: "e", heading: "«LoggedAccount» overrides «deposit»", key: "Y",
          prompt: `~~~
/** An account that also keeps a log of its deposits. */
public class LoggedAccount extends Account {
    /** @requires 0 < amount
     * @modifies this
     * @effects getBalance() = getBalance_0 + amount, and
     *     appends amount to the log
     */
    public void deposit(int amount) { ... }

    /** @return a new list of the deposits, oldest first */
    public List<Integer> getLog() { ... }
}
~~~`,
          summary: "Subtype: it keeps every promise and adds state «Account» says nothing about.",
          steps: [`- The precondition is the same, and the balance changes exactly as «Account» promises.
- The log is new abstract state. «Account»'s clients cannot see it, so changing it breaks none of their promises.
- Adding «getLog» is allowed: a subtype may promise more.`,
            SUBTYPE] },
        { label: "f", heading: "«OverdraftAccount» overrides «withdraw»", key: "N",
          prompt: `~~~
/** An account that may be overdrawn by up to 100 cents. */
public class OverdraftAccount extends Account {
    /** @requires 0 < amount and amount <= getBalance() + 100
     * @modifies this
     * @effects getBalance() = getBalance_0 - amount
     */
    public void withdraw(int amount) { ... }
}
~~~`,
          summary: "Not a subtype: it breaks the class-wide promise that the balance is never negative.",
          steps: [`- On every call «Account» allows, it does just what «Account» promises. The method's own contract is fine.
- But «Account» also promises every object a nonnegative balance.
- A new «OverdraftAccount» with «withdraw(50)» meets this class's precondition and leaves the balance at -50.
- Code that receives that object as an «Account» then sees «getBalance()» return -50, which «Account» says cannot happen.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "xmock-q7", q: 7, title: "Equality and Hash Codes: Intervals", points: "36 points",
    listing: `An immutable «Interval» holds the integers from «lo» to «hi», inclusive. It has the fields below, and «lo <= hi».

~~~
private final int lo;
private final int hi;
~~~

Each proposed «equals(Object o)» first returns false if «o» is not an «Interval», then declares «Interval v = (Interval) o;». Its final return statement is one of the following:

~~~
E1: return this.lo == v.lo && this.hi == v.hi;
E2: return this.hi - this.lo == v.hi - v.lo;
E3: return this.lo + this.hi == v.lo + v.hi;
~~~

«super.hashCode()» is «Object»'s hash code, which can differ for two separate objects even when their fields are equal. For a nonnegative «a», «a % 2» is 0 if «a» is even and 1 if it is odd.`,
    parts: [{
      intro: `The rows give the proposed bodies of «hashCode()». You may assume no arithmetic here ever overflows.

For each hash function and equality relation, write in its box:
- **Y** if equal objects always have equal hash codes
- **N** if two equal objects can have different hash codes

Judge only compatibility with the given equality relation, not whether that relation is the right equality for the class. Collisions between unequal objects are allowed.`,
      boxes: ["E1", "E2", "E3"].map((e) => ({ label: `With ${e}`, options: { Y: "Y, always equal", N: "N, can differ" } })),
      items: [
        { label: "a", heading: "H1: «return this.hi - this.lo;»", key: "YYN",
          summary: "The hash is the interval's width, which E1 and E2 fix and E3 does not.",
          steps: [`**E1: Y.**
- Equal fields give equal widths.`,
            `**E2: Y.**
- E2 compares exactly the width.`,
            `**E3: N.**
- «[0, 2]» and «[1, 1]» satisfy E3: both sums are 2.
- Their hash codes are 2 and 0.`,
            HASH] },
        { label: "b", heading: "H2: «return this.lo + this.hi;»", key: "YNY",
          summary: "The hash is the sum, which E1 and E3 fix and E2 does not.",
          steps: [`**E1: Y.**
- Equal fields give equal sums.`,
            `**E2: N.**
- «[0, 1]» and «[1, 2]» satisfy E2: both widths are 1.
- Their hash codes are 1 and 3.`,
            `**E3: Y.**
- E3 compares exactly the sum.`,
            HASH] },
        { label: "c", heading: "H3: «return (this.hi - this.lo) % 2;»", key: "YYY",
          summary: "The hash is the width's parity, and the width and the sum always have the same parity.",
          steps: [`**E1: Y.**
- Equal fields give equal widths, so equal parities.`,
            `**E2: Y.**
- Equal widths have equal parities.`,
            `**E3: Y.**
- «hi - lo = (lo + hi) - 2 * lo», and subtracting an even number keeps the parity.
- So equal sums give widths of the same parity, and so equal hash codes.
- «hi - lo» is nonnegative because «lo <= hi», so «%» gives 0 or 1.`,
            HASH] },
        { label: "d", heading: "H4: «return super.hashCode();»", key: "NNN",
          summary: "«Object»'s hash code knows nothing of the fields, so no equality relation here can rely on it.",
          steps: [`**E1, E2 and E3: N.**
- Two separate «new Interval(0, 1)» objects satisfy all three relations.
- «Object»'s hash code can differ for them, since it is not computed from «lo» and «hi».
- A class that overrides «equals» must override «hashCode» to match. Keeping «Object»'s is the classic mistake.`,
            HASH] },
      ],
    }],
  },
  {
    id: "xmock-q8", q: 8, title: "Test Coverage: Even Digits", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/**
 * @requires 0 <= n
 * @return the sum of the even digits of n written in base 10
 */
static int evenDigitSum(int n) {
    int s = 0;
    while (n > 0) {
        int d = n % 10;
        if (d % 2 == 0) {
            s = s + d;
        }
        n = n / 10;
    }
    return s;
}
~~~

For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «46 / 10» is «4» and «46 % 10» is «6».`,
    parts: [{
      intro: `Each row is a test suite: one test per call. For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «evenDigitSum»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«evenDigitSum(0)» «evenDigitSum(12)» «evenDigitSum(35)»", key: "YYN",
          summary: "Both kinds of digit appear, but no call runs the loop exactly once.",
          steps: [`**Statement coverage: yes.**
- The digit 2 in 12 runs «s = s + d».
- Every call runs «int s = 0» and «return s», and 12 and 35 run the rest of the body.`,
            `**Branch coverage: yes.**
- The «if» is true on the digit 2 and false on 1, 3 and 5.
- The loop condition is true on 12 and 35 and false at the end of every call.`,
            `**Loop coverage: no.**
- The body runs zero times on 0 and twice on 12 and on 35.
- No call runs it once, although any one-digit input, such as 7, would.`,
            COVERAGE] },
        { label: "b", heading: "«evenDigitSum(0)» «evenDigitSum(8)» «evenDigitSum(46)»", key: "YNY",
          summary: "Every loop count appears, but every digit is even.",
          steps: [`**Statement coverage: yes.**
- 8 and 46 run «s = s + d», and every other statement runs too.`,
            `**Branch coverage: no.**
- The digits 8, 6 and 4 are all even, so the «if» is never false.
- An odd digit, as in input 1, would take that branch.`,
            `**Loop coverage: yes.**
- The body runs zero times on 0, once on 8, and twice on 46.`,
            COVERAGE] },
        { label: "c", heading: "«evenDigitSum(5)» «evenDigitSum(13)»", key: "NNN",
          summary: "Every digit is odd, so «s = s + d» never runs, and no call skips the loop.",
          steps: [`**Statement coverage: no.**
- The digits 5, 3 and 1 are all odd, so «s = s + d» never runs.`,
            `**Branch coverage: no.**
- The «if» is never true.
- The loop condition does take both outcomes.`,
            `**Loop coverage: no.**
- The body runs once on 5 and twice on 13.
- No call runs it zero times, although input 0 would.`,
            COVERAGE] },
        { label: "d", heading: "«evenDigitSum(0)» «evenDigitSum(3)» «evenDigitSum(2)» «evenDigitSum(31)»", key: "YYY",
          summary: "One call for each loop count, and both kinds of digit.",
          steps: [`**Statement coverage: yes.**
- 2 runs «s = s + d», and every other statement runs too.`,
            `**Branch coverage: yes.**
- The «if» is true on 2 and false on 3 and 1.
- The loop condition is true on 3, 2 and 31, and false at the end of every call.`,
            `**Loop coverage: yes.**
- The body runs zero times on 0, once on 3 and on 2, and twice on 31.`,
            COVERAGE] },
      ],
    }],
  },
];

export const EXTRA_MOCK: Exam = {
  name: "Extra mock midterm 1",
  about: "A new exam in this quarter's midterm format, written for this site, not by the course.",
  solution: "a worked answer",
  links: [],
  pages: PAGES,
  submit: "page",
};
