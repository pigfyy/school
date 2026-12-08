// A second new mock midterm, written to match the 26au midterm's difficulty: the same eight kinds of question, the same
// 72 answer boxes, a hard loop question built on iff and implies, and traps spread across the rest. Written for this
// site, not by the course. verify.ts recomputes every key it can (questions 2 to 8) by brute force. Same markup as
// exam.ts.
import { ASSIGN, COND, COVERAGE, HASH, LOOP_BOXES, RI, STRENGTH, SUBTYPE, TF, WHILE, YN } from "./exam.ts";
import type { Box, Exam, ExamPage } from "./exam.ts";

const AF = "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions).";
const SEQ = "[The rule for a sequence](L/lecture07-reasoning/notes.html#the-rule-for-a-sequence)";
const TRIPLE = "Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple)";
const LOOP_RULE = "Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop)";
const SUB_BOX: Box[] = [{ label: "Subtype?", options: { Y: "Y, subtype", N: "N, not a subtype" } }];
const SMALLEST = "the smallest index of the largest value";

const PAGES: ExamPage[] = [
  {
    id: "ymock-q1", q: 1, title: "Concepts: True or False", points: "12 points",
    parts: [{
      intro: `Use the course notes' terminology and coverage conventions.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "A Hoare triple whose precondition is «false» is valid, whatever code it contains.", key: "T",
          summary: "True. No state satisfies the precondition, so no run can break the triple.",
          steps: [`- A triple asks: from every state where the precondition holds, does every run that ends satisfy the postcondition?
- With precondition «false» there is no such state, so the answer is yes for any code and any postcondition.`,
            `The definition: ${TRIPLE}.`] },
        { label: "b", heading: "Loop coverage of a method requires a test in which the loop body runs zero times, even when no allowed input makes it run zero times.", key: "F",
          summary: "False. Coverage asks only for the cases some allowed input reaches.",
          steps: [`- A loop whose precondition guarantees at least one pass, like a «while (true)» loop that always breaks later, cannot run zero times.
- The course's coverage conventions count only the numbers of runs that some allowed input gives.`,
            COVERAGE] },
        { label: "c", heading: "In Java, an overriding method may declare a checked exception that is neither one the method it overrides declares nor a subclass of one.", key: "F",
          summary: "False. The compiler rejects it: an override may declare fewer or narrower checked exceptions, never new ones.",
          steps: [`- A client calling through the superclass type has no «catch» for an exception the superclass never declared.
- Narrower is allowed: an override of a method that declares «IOException» may declare «FileNotFoundException», a subclass of it.
- Unchecked exceptions are not limited this way, but a behavioral subtype still may not throw one where the superclass promised a result.`,
            "The rules: Lecture 6's [A checked exception](L/lecture06-errors/notes.html#a-checked-exception) and [behavioral subtyping](L/lecture14-subtyping/notes.html#a-behavioral-subtype-keeps-every-promise)."] },
        { label: "d", heading: "If «a.equals(b)» is false, then «a.hashCode() != b.hashCode()» must be true.", key: "F",
          summary: "False. Unequal objects may share a hash code; only equal objects must.",
          steps: [`- The contract runs one way: equal objects need equal hash codes.
- Collisions between unequal objects are allowed. They only make a hash table slower.`,
            HASH] },
        { label: "e", heading: "A representation invariant may be false partway through a method of the class, as long as it is true again when the method returns.", key: "T",
          summary: "True. The invariant must hold whenever no method of the class is running.",
          steps: [`- Inside a method, the fields may pass through states that break it, as Lecture 11 shows inside «FastQueue»'s «next».
- What matters is that every public method starts and ends with it true.`,
            RI] },
        { label: "f", heading: "If a method's specification is replaced by a stronger one, and its implementation still meets the new one, a client that was correct under the old specification can break.", key: "F",
          summary: "False. A stronger specification can replace a weaker one for every client.",
          steps: [`- A stronger specification accepts every call the old one did and promises at least as much.
- So any client that relied only on the old promises still gets them.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "ymock-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static int indexOfMax(int[] a)». Every call passes a non-null «a», and the method does not change it.

~~~
Spec A
  @requires a.length > 0
  @return an index i such that a[i] is the largest value in a

Spec B
  @requires no two values of a are equal
  @return the index of the largest value in a, or 0 if a is
           empty

Spec C
  @requires a.length > 0
  @return the smallest index i such that a[i] is the largest
           value in a

Spec D
  @return the smallest index i such that a[i] is the largest
           value in a, or -1 if a is empty
~~~`,
    parts: [{
      intro: `For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and B", key: "I",
          summary: "Incomparable: each allows a call the other forbids.",
          steps: [`**Neither precondition is weaker.**
- B allows the empty array, since it has no two equal values; A forbids it. So A cannot be stronger than B.
- A allows «[1, 1]»; B forbids it. So B cannot be stronger than A.`,
            `**Two implementations that show it:**
- One that throws on an empty array, and otherwise returns ${SMALLEST}, meets A and not B: B asks for 0 on «[]».
- One that returns -1 when two values are equal, and otherwise does what B asks, meets B and not A: on «[1, 1]» A asks for 0 or 1.`,
            STRENGTH] },
        { label: "b", heading: "C and A", key: "S",
          summary: "Stronger: C asks the same as A and promises more.",
          steps: [`**The preconditions are the same.**
- Both ask that «a» be nonempty.`,
            `**C's postcondition is stronger.**
- C allows one result, ${SMALLEST}. A allows it too.
- A also allows any later index of the largest value: on «[2, 2]» it allows 1.`,
            `**An implementation that shows it:**
- One that returns the last index of the largest value meets A and not C: on «[2, 2]» it returns 1, and C asks for 0.`,
            STRENGTH] },
        { label: "c", heading: "B and C", key: "I",
          summary: "Incomparable: each allows a call the other forbids.",
          steps: [`**Neither precondition is weaker.**
- B allows «[]»; C forbids it.
- C allows «[1, 1]»; B forbids it.`,
            `**Where both allow a call, they agree.**
- On a nonempty array with no two equal values, the largest value has one index, and both ask for it.
- That is not enough: a spec is stronger only if it allows every call the other allows.`,
            STRENGTH] },
        { label: "d", heading: "D and B", key: "I",
          summary: "Incomparable: D accepts every call B does, but on the empty array it promises -1 where B promises 0.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; B asks that no two values be equal.
- So B cannot be stronger than D.`,
            `**The postconditions disagree on a call both allow.**
- B allows «[]», and there it asks for 0. D asks for -1.
- So D does not keep B's promise on every call B allows, and D cannot be stronger than B either.`,
            `**The trap:**
- On nonempty arrays with no two equal values they agree, so D looks stronger. The empty array, which B quietly allows, is where they part.`,
            STRENGTH] },
        { label: "e", heading: "A and D", key: "W",
          summary: "Weaker: A asks more than D and promises less on the calls A allows.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; A asks that «a» be nonempty.`,
            `**D's postcondition is stronger.**
- On a nonempty array, D allows only ${SMALLEST}; A allows any index of the largest value.
- On «[2, 2]», A allows 1 and D does not.`,
            `**An implementation that shows it:**
- One that throws on «[]» and otherwise returns the last index of the largest value meets A and not D.`,
            STRENGTH] },
        { label: "f", heading: "D and C", key: "S",
          summary: "Stronger: D asks less than C and promises the same on the calls C allows.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; C asks that «a» be nonempty.`,
            `**The postconditions agree on the calls C allows.**
- On a nonempty array both allow only ${SMALLEST}.
- D promises more only on «[]», which C rules out.`,
            `**An implementation that shows it:**
- One that throws on «[]» and otherwise returns ${SMALLEST} meets C and not D.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "ymock-q3", q: 3, title: "Hoare Triples", points: "36 points",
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
x = x * 2;
y = y + y;
{{ x = y }}
~~~`,
          summary: "Valid: both sides double.",
          steps: [`**Backward**, from the postcondition:
~~~
{{ x = y }}
{{ x * 2 = y + y }}
x = x * 2;
{{ x = y + y }}
y = y + y;
{{ x = y }}
~~~
1. Before «y = y + y», put «y + y» for «y».
2. Before «x = x * 2», put «x * 2» for «x».
3. «x * 2 = y + y» is the same claim as «x = y».`,
            `The rules: Lecture 7's ${ASSIGN} and ${SEQ}.`] },
        { label: "b", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x < y }}
if (x < 0) {
    x = -x;
}
{{ x < y }}
~~~`,
          summary: "Not valid: flipping a negative «x» can carry it past «y».",
          steps: [`**A counterexample:**
- Start from «x = -3» and «y = 1», so «x < y».
- The condition is true, so «x» becomes 3.
- «3 < 1» is false.`,
            `**Where backward reasoning stops:**
- The true branch needs «-x < y» before it; the precondition gives only «x < y».`,
            `The rule: Lecture 7's ${COND}.`] },
        { label: "c", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
y = x;
if (y < 0) {
    y = -y;
}
{{ 0 <= y and (y = x or y = -x) }}
~~~`,
          summary: "Valid: «y» ends as the absolute value of «x».",
          steps: [`**Forward**, from the precondition:
~~~
{{ true }}
y = x;
{{ y = x }}
if (y < 0) {
    {{ y = x and y < 0 }}
    y = -y;
    {{ y = -x and x < 0 }}
} else {
    {{ y = x and 0 <= y }}
}
{{ (y = -x and x < 0) or (y = x and 0 <= y) }}
{{ 0 <= y and (y = x or y = -x) }}
~~~
1. The assignment gives «y = x».
2. In the true branch «x < 0», so «y = -x» is positive.
3. In the false branch «y = x» is already nonnegative.
4. Both cases give the postcondition.`,
            `The rules: Lecture 7's ${ASSIGN} and ${COND}.`] },
        { label: "d", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ 0 <= x }}
while (x > 1) {
    x = x - 2;
}
{{ x = 0 or x = 1 }}
~~~`,
          summary: "Valid: with invariant «0 <= x», the loop stops at 0 or 1.",
          steps: [`**With invariant «0 <= x»:**
1. Check (1): the precondition is the invariant.
2. Check (2): the body runs only when «x > 1», so «x - 2 >= 0».
3. Check (3): «0 <= x» and the false condition «x <= 1» give «x = 0 or x = 1».`,
            `The rule: ${LOOP_RULE}.`] },
        { label: "e", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = 1 }}
while (x != 0) {
    x = x - 2;
}
{{ false }}
~~~`,
          summary: "Valid: «x» stays odd, so it never reaches 0 and the loop never ends.",
          steps: [`**With invariant «x is odd»:**
1. Check (1): 1 is odd.
2. Check (2): an odd number minus 2 is odd.
3. Check (3): «x is odd» and the false condition «x = 0» cannot both hold, so they imply «false».`,
            `**Why that is enough:**
- The run goes 1, -1, -3, … and never ends.
- A triple asks only about runs that end, so no run breaks it.`,
            `The rules: ${TRIPLE} and ${LOOP_RULE}.`] },
        { label: "f", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ true }}
if (x > 0) {
    y = 1;
} else if (x < 0) {
    y = -1;
}
x = x * y;
{{ 0 < x }}
~~~`,
          summary: "Not valid: «x = 0» skips both branches, and «0 * y» is 0.",
          steps: [`**A counterexample:**
- Start from «x = 0» and «y = 5».
- Neither condition is true, so «y» stays 5.
- «x = 0 * 5 = 0», and «0 < 0» is false.`,
            `**The trap:**
- For every nonzero «x» the triple holds: «x * 1» or «x * -1» is positive.
- The missing third case of the conditional is the whole question.`,
            `The rules: Lecture 7's ${COND} and ${SEQ}.`] },
      ],
    }],
  },
  {
    id: "ymock-q4", q: 4, title: "Loop Checks: Search for a Value", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a»; «n» may be 0. «a[l..r]» is the slice starting at «l» and ending just before «r». «i» and «x» are «int»s, and «x» does not change. «found» is a «boolean». You may assume no arithmetic here ever overflows.

«iff» means if and only if: the claims on its two sides must have the same truth value. «p implies q» is false only when «p» is true and «q» is false.

~~~
{{ i = 0 and found = false }}
{{ Inv: I }}
while (i < n) {
    if (a[i] == x) {
        found = true;
    }
    i = i + 1;
}
{{ found iff x occurs in a }}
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
        { label: "a", heading: "«I» = «{{ 0 <= i <= n and (found iff x occurs in a[0..i]) }}»", key: "YYY",
          summary: "The invariant: «found» says exactly whether «x» is in the part searched so far.",
          steps: [`**Check (1) passes.**
- The empty prefix has no «x», and «found» starts false.`,
            `**Check (2) passes.**
- If «a[i] == x», «found» becomes true and the longer prefix contains «x».
- Otherwise «found» keeps its value, and the longer prefix contains «x» exactly when the shorter one did.`,
            `**Check (3) passes.**
- The bounds and the false condition give «i = n», so the prefix is all of «a».`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 0 <= i <= n and (found implies x occurs in a[0..i]) }}»", key: "YYN",
          summary: "Only half the iff: it rules out a false alarm, but not a miss.",
          steps: [`**Check (1) passes.**
- «found» is false, so the implication holds.`,
            `**Check (2) passes.**
- «found» becomes true only when «a[i] == x», and then «x» is in the longer prefix.
- If «found» was already true, «x» was in the shorter prefix, which the longer one contains.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; x = 0; i = 1; found = false».
  - The candidate is true: «found» is false.
  - The condition is false.
  - The postcondition is false: «x» occurs in «a» but «found» is false.`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 0 <= i <= n and (x occurs in a[0..i] implies found) }}»", key: "YYN",
          summary: "The other half of the iff: it rules out a miss, but not a false alarm.",
          steps: [`**Check (1) passes.**
- The empty prefix has no «x», so the implication holds.`,
            `**Check (2) passes.**
- If «x» is in the longer prefix, either it was in the shorter one (so «found» was already true and stays true) or it is «a[i]» (so the body sets «found»).`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [1]; x = 0; i = 1; found = true».
  - The candidate is true: «x» is not in the prefix.
  - The condition is false.
  - The postcondition is false: «found» is true but «x» does not occur.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ 0 <= i <= n and not found }}»", key: "YNN",
          summary: "It holds only until the search succeeds.",
          steps: [`**Check (1) passes.**
- «found» starts false.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 1; a = [0]; x = 0; i = 0; found = false».
  - The candidate and the condition are true.
  - After: «found = true», so the candidate is false.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [0]; x = 0; i = 1; found = false».
  - The candidate is true and the condition is false.
  - The postcondition is false: «x» occurs.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 0 <= i <= n and (found iff x occurs in a) }}»", key: "NYY",
          summary: "It names the goal about the whole array, which need not hold at the start.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [0]; x = 0; i = 0; found = false».
  - The precondition is true.
  - The candidate is false: «x» occurs, but «found» is false.`,
            `**Check (2) passes.**
- If «x» occurs in «a», «found» is already true and stays true.
- If not, «a[i] == x» is false, so «found» stays false.
- The condition keeps «i + 1» at most «n».`,
            `**Check (3) passes.**
- The candidate contains the postcondition.`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 0 <= i <= n and (not found implies x does not occur in a[0..i]) }}»", key: "YYN",
          summary: "The same as candidate c, written as its contrapositive.",
          steps: [`**The same claim as c.**
- «not p implies not q» is the contrapositive of «q implies p», and the two are equivalent.
- Here «p» is «found» and «q» is «x occurs in a[0..i]», so this is c's claim, and it has c's answers.`,
            `**Check (3) fails**, with c's counterexample:
- «n = 1; a = [1]; x = 0; i = 1; found = true».
- «found» is true, so the implication holds; but «x» does not occur, so the postcondition is false.`,
            WHILE] },
      ],
    }],
  },
  {
    id: "ymock-q5", q: 5, title: "A Stack That Knows Its Minimum", points: "36 points",
    listing: `Here is a class «MinStack», with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/** A stack of ints that can report its smallest element. */
class MinStack {
    private List<Integer> items; // RI: ... AF(this) = ...
    private List<Integer> mins;

    /** @effects makes an empty stack */
    MinStack() { items = new ArrayList<>(); mins = new ArrayList<>(); }

    /**
     * @modifies this
     * @effects pushes x on top
     */
    void push(int x) {
        items.add(x);
        if (mins.isEmpty()) {
            mins.add(x);
        } else {
            mins.add(Math.min(x, mins.get(mins.size() - 1)));
        }
    }

    /**
     * @requires the stack is not empty
     * @modifies this
     * @effects removes the top element
     */
    void pop() {
        items.remove(items.size() - 1);
        mins.remove(mins.size() - 1);
    }

    /**
     * @requires the stack is not empty
     * @return the smallest element
     */
    int min() { return mins.get(mins.size() - 1); }
}
~~~

«add» appends at the end of a list, and «remove(k)» removes the element at index «k».`,
    parts: [
      {
        intro: `**Part 1.** Assume every call satisfies its precondition. For each claim, write in its box:
- **T** if it is true of every «MinStack» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every stack?", options: { T: "T, always true", F: "F, not always" } }],
        items: [
          { label: "a", heading: "«items.size() == mins.size()»", key: "T",
            summary: "True: every method adds to both lists or removes from both.",
            steps: [`**The constructor makes it true.**
- Both lists start empty.`,
              `**Each method keeps it true.**
- «push» adds one element to each list.
- «pop» removes one from each, and its precondition means both are nonempty.
- «min» changes nothing.`,
              RI] },
          { label: "b", heading: "No two adjacent elements of «mins» are equal", key: "F",
            summary: "False: pushing a larger value repeats the current minimum.",
            steps: [`**A counterexample:**
- «new MinStack()», then «push(1)», «push(2)».
- «mins» is «[1, 1]»: the second push adds «min(2, 1) = 1».`,
              RI] },
          { label: "c", heading: "For every index «i», «mins.get(i) <= items.get(i)»", key: "T",
            summary: "True: each push adds a minimum that is at most the value it pushes.",
            steps: [`- When «push(x)» adds at index «i», it adds «x» to «items» and «x» or «min(x, …)» to «mins», both at most «x».
- «pop» removes the last pair and leaves the others alone, so earlier pairs never change.`,
              RI] },
          { label: "d", heading: "If the stack is not empty, the last element of «mins» equals the last element of «items»", key: "F",
            summary: "False: the top element need not be the smallest.",
            steps: [`**A counterexample:**
- «push(1)», then «push(2)».
- The last element of «items» is 2; the last element of «mins» is 1.`,
              RI] },
          { label: "e", heading: "For every index «i > 0», «mins.get(i)» equals «items.get(i)» or «mins.get(i - 1)»", key: "T",
            summary: "True: «push» adds the smaller of the new value and the previous minimum.",
            steps: [`- When «push(x)» adds at index «i > 0», it adds «min(x, mins.get(i - 1))», which is one of the two.
- «pop» removes only the last pair, so the claim stays true for the rest.
- The constructor's empty lists have no index «i > 0».`,
              RI] },
        ],
      },
      {
        intro: `**Part 2.** Which is the abstraction function? Write its letter in the box. Each option lists the stack's elements from bottom to top:
- **A.** «items.get(0)», «items.get(1)», …, «items.get(items.size() - 1)»
- **B.** «items.get(items.size() - 1)», …, «items.get(1)», «items.get(0)»
- **C.** «mins.get(0)», «mins.get(1)», …, «mins.get(mins.size() - 1)»
- **D.** the elements of «items», from largest at the bottom to smallest at the top`,
        boxes: [{ label: "AF(this) = option", options: { A: "A", B: "B", C: "C", D: "D" } }],
        items: [
          { label: "f", heading: "«AF(this)»", key: "A",
            summary: "A: «push» adds at the end of «items» and «pop» removes from the end, so the end is the top.",
            steps: [`**What the fields hold:**
- «items» holds every element, in the order pushed.
- «mins» holds, at each index, the smallest of «items» up to that index. It is a helper for «min()», not the stack.`,
              `**One run tells them apart:**
- «push(3)», «push(1)», «push(2)»: the stack is 3, 1, 2 from bottom to top.
- The fields are «items = [3, 1, 2]» and «mins = [3, 1, 1]».
  - A gives 3, 1, 2.
  - B gives 2, 1, 3: the top at the bottom.
  - C gives 3, 1, 1: the running minimums.
  - D gives 3, 2, 1: sorted, not in push order.`,
              AF] },
        ],
      },
    ],
  },
  {
    id: "ymock-q6", q: 6, title: "Behavioral Subtyping: Queues", points: "36 points",
    listing: `Every class below extends this one.

~~~
public class EmptyQueueException extends Exception {}

/** A first-in, first-out queue of strings. */
public class Queue {
    /** @return the front item, without removing it
     *  @throws EmptyQueueException if the queue is empty
     */
    public String peek() throws EmptyQueueException { ... }

    /** @requires 0 < n and n <= size()
     *  @modifies this
     *  @effects removes the first n items
     */
    public void drop(int n) { ... }

    /** @requires item != null
     *  @modifies this
     *  @effects adds item at the back
     */
    public void add(String item) { ... }

    /** @return the number of items */
    public int size() { ... }
}
~~~`,
    parts: [{
      intro: `Compare public instance methods and class-wide promises. Ignore constructor signatures. Every method leaves unmentioned abstract state unchanged.

Each class overrides one method of «Queue» and inherits the rest. Consider each class independently. All the classes are legal Java.

For each class, write in its box:
- **Y** if it is a behavioral subtype of «Queue»
- **N** if it is not`,
      boxes: SUB_BOX,
      items: [
        { label: "a", heading: "«QuietQueue» overrides «peek»", key: "N",
          prompt: `~~~
public class QuietQueue extends Queue {
    /** @return the front item, without removing it,
     *      or null if the queue is empty
     */
    public String peek() { ... }
}
~~~`,
          summary: "Not a subtype: on an empty queue «Queue» promises an exception, and this returns null.",
          steps: [`- Dropping the checked exception is legal Java: an override may declare fewer.
- But «Queue»'s contract says what happens on an empty queue: it throws «EmptyQueueException».
- A client may rely on that, for example by catching it to stop. «QuietQueue» returns «null» instead.
- Compare a class that can never be empty: there the exceptional case never arises, so dropping it would break nothing.`,
            SUBTYPE] },
        { label: "b", heading: "«ZeroDropQueue» overrides «drop»", key: "Y",
          prompt: `~~~
public class ZeroDropQueue extends Queue {
    /** @requires 0 <= n and n <= size()
     *  @modifies this
     *  @effects removes the first n items
     */
    public void drop(int n) { ... }
}
~~~`,
          summary: "Subtype: it also accepts «n = 0» and does the same on every other call.",
          steps: [`- Its precondition is weaker: it adds «n = 0», where it removes nothing.
- On every call «Queue» allows, it removes the first «n» items as promised.`,
            SUBTYPE] },
        { label: "c", heading: "«ClampQueue» overrides «drop»", key: "Y",
          prompt: `~~~
public class ClampQueue extends Queue {
    /** @requires 0 < n
     *  @modifies this
     *  @effects removes the first n items, or every item if
     *      n > size()
     */
    public void drop(int n) { ... }
}
~~~`,
          summary: "Subtype: it accepts larger «n» too, and agrees whenever «n <= size()».",
          steps: [`- Its precondition is weaker: it drops «n <= size()».
- On every call «Queue» allows, «n <= size()», so it removes the first «n» items.
- On the extra calls it empties the queue, which «Queue» says nothing about.`,
            SUBTYPE] },
        { label: "d", heading: "«StackyQueue» overrides «drop»", key: "N",
          prompt: `~~~
public class StackyQueue extends Queue {
    /** @requires 0 < n and n <= size()
     *  @modifies this
     *  @effects removes the last n items
     */
    public void drop(int n) { ... }
}
~~~`,
          summary: "Not a subtype: it removes from the wrong end.",
          steps: [`- Start with «"a"», «"b"» in the queue, and call «drop(1)».
- «Queue» promises «"b"» is left; «StackyQueue» leaves «"a"».`,
            SUBTYPE] },
        { label: "e", heading: "«SetQueue» overrides «add»", key: "N",
          prompt: `~~~
public class SetQueue extends Queue {
    /** @requires item != null
     *  @modifies this
     *  @effects adds item at the back, unless it is already
     *      in the queue
     */
    public void add(String item) { ... }
}
~~~`,
          summary: "Not a subtype: «Queue» promises every «add» adds, even a repeat.",
          steps: [`- Start with «"a"» in the queue, and call «add("a")».
- «Queue» promises two items; «SetQueue» leaves one.
- A client that counts on «size()» going up by 1 now breaks.`,
            SUBTYPE] },
        { label: "f", heading: "«NullSafeQueue» overrides «add»", key: "Y",
          prompt: `~~~
public class NullSafeQueue extends Queue {
    /** @modifies this
     *  @effects adds item at the back; a null item is
     *      added as the string "null"
     */
    public void add(String item) { ... }
}
~~~`,
          summary: "Subtype: it accepts «null» too, and does the same on every non-null item.",
          steps: [`- Its precondition is weaker: it drops «item != null».
- On every call «Queue» allows, the item is non-null, so it adds it at the back as promised.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "ymock-q7", q: 7, title: "Equality and Hash Codes: Fractions", points: "36 points",
    listing: `An immutable «Fraction» has the fields below. «den» is positive, and fractions are not reduced: «1/2» and «2/4» can both exist.

~~~
private final int num;
private final int den;
~~~

Each proposed «equals(Object o)» first returns false if «o» is not a «Fraction», then declares «Fraction f = (Fraction) o;». Its final return statement is one of the following:

~~~
E1: return this.num == f.num && this.den == f.den;
E2: return this.num * f.den == f.num * this.den;
E3: return this.num == f.num;
~~~

On «int»s, «/» drops the remainder, rounding toward zero: «7 / 2» is «3» and «-7 / 2» is «-3». «Integer.signum(k)» is -1, 0 or 1 as «k» is negative, zero or positive.`,
    parts: [{
      intro: `The rows give the proposed bodies of «hashCode()». You may assume no arithmetic here ever overflows.

For each hash function and equality relation, write in its box:
- **Y** if equal objects always have equal hash codes
- **N** if two equal objects can have different hash codes

Judge only compatibility with the given equality relation, not whether that relation is the right equality for the class. Collisions between unequal objects are allowed.`,
      boxes: ["E1", "E2", "E3"].map((e) => ({ label: `With ${e}`, options: { Y: "Y, always equal", N: "N, can differ" } })),
      items: [
        { label: "a", heading: "H1: «return this.num;»", key: "YNY",
          summary: "The hash is the numerator, which E1 and E3 fix and E2 does not.",
          steps: [`**E1: Y.** Equal fields give equal numerators.`,
            `**E2: N.**
- «1/2» and «2/4» satisfy E2: «1 * 4 == 2 * 2».
- Their hash codes are 1 and 2.`,
            `**E3: Y.** E3 compares exactly the numerator.`,
            HASH] },
        { label: "b", heading: "H2: «return this.num * this.den;»", key: "YNN",
          summary: "The hash uses both fields, which only E1 fixes.",
          steps: [`**E1: Y.** Equal fields give equal products.`,
            `**E2: N.**
- «1/2» and «2/4» are equal under E2; their hash codes are 2 and 8.`,
            `**E3: N.**
- «1/2» and «1/3» have the same numerator; their hash codes are 2 and 3.`,
            HASH] },
        { label: "c", heading: "H3: «return Integer.signum(this.num);»", key: "YYY",
          summary: "The hash is the fraction's sign, which every relation here fixes, because «den» is positive.",
          steps: [`**E1: Y.** Equal fields give the same sign.`,
            `**E2: Y.**
- With positive denominators, «num * f.den == f.num * den» forces «num» and «f.num» to have the same sign (or both be 0).`,
            `**E3: Y.** Equal numerators have equal signs.`,
            `**The point:** a hash code this coarse is legal everywhere. It only makes a hash table slow.`,
            HASH] },
        { label: "d", heading: "H4: «return this.num / this.den;»", key: "YYN",
          summary: "The hash is the fraction rounded toward zero, which depends only on its value.",
          steps: [`**E1: Y.** Equal fields give equal quotients.`,
            `**E2: Y.**
- Fractions equal under E2 have the same value, and «num / den» rounds that value toward zero, so it is the same.
- For example «3/2» and «6/4» both give 1; «-1/2» and «-2/4» both give 0.`,
            `**E3: N.**
- «4/1» and «4/2» have the same numerator; their hash codes are 4 and 2.`,
            HASH] },
      ],
    }],
  },
  {
    id: "ymock-q8", q: 8, title: "Test Coverage: Halvings", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/**
 * @requires 0 < n
 * @return how many times n can be halved, rounding down,
 *     before it reaches 1
 */
static int halvings(int n) {
    int k = 0;
    while (n > 1) {
        if (n % 2 == 1) {
            n = n - 1;
        }
        n = n / 2;
        k = k + 1;
    }
    return k;
}
~~~

For positive integers, «/» drops the remainder and «%» gives the remainder: «7 / 2» is «3» and «7 % 2» is «1».`,
    parts: [{
      intro: `Each row is a test suite: one test per call. For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «halvings»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«halvings(1)» «halvings(2)» «halvings(4)»", key: "NNY",
          summary: "Every loop count appears, but no value the loop sees is odd.",
          steps: [`**Statement coverage: no.**
- 1 skips the loop; 2 and 4 halve through 2 and 1, all even.
- «n = n - 1» never runs.`,
            `**Branch coverage: no.** The «if» is never true.`,
            `**Loop coverage: yes.** The body runs zero times on 1, once on 2, and twice on 4.`,
            COVERAGE] },
        { label: "b", heading: "«halvings(3)» «halvings(8)»", key: "YYN",
          summary: "Both branches run, but no call skips the loop.",
          steps: [`**Statement coverage: yes.** 3 is odd, so «n = n - 1» runs.`,
            `**Branch coverage: yes.**
- The «if» is true on 3 and false on 8, 4 and 2.
- The loop condition is true on both calls and false at the end of each.`,
            `**Loop coverage: no.**
- 3 runs the body once (3 → 2 → 1), and 8 runs it three times.
- No call runs it zero times, although input 1 would.`,
            COVERAGE] },
        { label: "c", heading: "«halvings(1)» «halvings(3)» «halvings(6)»", key: "YYY",
          summary: "One call per loop count, and an odd value along the way.",
          steps: [`**Statement coverage: yes.** 3 runs «n = n - 1».`,
            `**Branch coverage: yes.**
- 6 is even, then becomes 3, which is odd.
- The loop condition takes both outcomes.`,
            `**Loop coverage: yes.** Zero passes on 1, one on 3, two on 6.`,
            COVERAGE] },
        { label: "d", heading: "«halvings(7)»", key: "YNN",
          summary: "Every value the loop sees is odd: 7, then 3.",
          steps: [`**Statement coverage: yes.**
- 7 → 6 → 3, then 3 → 2 → 1. Every statement runs.`,
            `**Branch coverage: no.**
- The «if» is true on both passes. An even value, as in input 2, would take the false branch.`,
            `**Loop coverage: no.** One call, two passes: no zero and no one.`,
            COVERAGE] },
      ],
    }],
  },
];

export const EXTRA_MOCK_2: Exam = {
  name: "Extra mock midterm 2",
  about: "A second new exam, written for this site to match the real midterm's difficulty, not by the course.",
  solution: "a worked answer",
  links: [],
  pages: PAGES,
  submit: "page",
};
