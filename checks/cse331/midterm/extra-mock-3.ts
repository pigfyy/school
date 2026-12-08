// A third new mock midterm, written to match the 26au midterm's difficulty: the same eight kinds of question and the
// same 72 answer boxes as extra-mock-2.ts, with harder representation and subtyping questions (a subclass that may drop
// an exception because its case never arises, and a class-wide promise a new method breaks). Written for this site,
// not by the course. verify.ts recomputes every key it can (questions 2 to 8) by brute force. Same markup as exam.ts.
import { ASSIGN, COND, COVERAGE, HASH, LOOP_BOXES, RI, STRENGTH, SUBTYPE, TF, WHILE, YN } from "./exam.ts";
import type { Box, Exam, ExamPage } from "./exam.ts";

const AF = "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions).";
const SEQ = "[The rule for a sequence](L/lecture07-reasoning/notes.html#the-rule-for-a-sequence)";
const TRIPLE = "Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple)";
const LOOP_RULE = "Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop)";
const SUB_BOX: Box[] = [{ label: "Subtype?", options: { Y: "Y, subtype", N: "N, not a subtype" } }];
const FLOOR = "the «r >= 0» with «r * r <= x < (r + 1) * (r + 1)»";

const PAGES: ExamPage[] = [
  {
    id: "zmock-q1", q: 1, title: "Concepts: True or False", points: "12 points",
    parts: [{
      intro: `Use the course notes' terminology. «P», «P2», «Q» and «R» are logical claims about the program's variables, and «S» is code.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "If «{{ P }} S {{ Q }}» is valid and «Q» implies «R», then «{{ P }} S {{ R }}» is valid.", key: "T",
          summary: "True. A weaker postcondition is easier to meet.",
          steps: [`- Every run of «S» from a state satisfying «P» that ends, ends in a state satisfying «Q».
- Every state satisfying «Q» satisfies «R», so that run ends in «R» as well.`,
            `The definition: ${TRIPLE}.`] },
        { label: "b", heading: "If «{{ P }} S {{ Q }}» is valid and «P» implies «P2», then «{{ P2 }} S {{ Q }}» is valid.", key: "F",
          summary: "False. «P2» is the weaker precondition: it lets in states «P» kept out.",
          steps: [`**A counterexample:**
- «{{ x > 0 }} x = x - 1; {{ x >= 0 }}» is valid.
- «x > 0» implies «true», but «{{ true }} x = x - 1; {{ x >= 0 }}» is not: from «x = 0» it ends with «x = -1».`,
            `**The direction that works** is the other one: a triple stays valid when its precondition is made stronger.`,
            `The definition: ${TRIPLE}.`] },
        { label: "c", heading: "A class whose objects are immutable has no need for a representation invariant.", key: "F",
          summary: "False. The invariant says which field values are legal, and an immutable object's fields still need that.",
          steps: [`- An immutable «Fraction» with «den > 0», or a sorted array that is never changed, still relies on a fact about its fields.
- Immutability makes the invariant easier to keep: the constructor establishes it and no method can break it. It does not make it unnecessary.`,
            RI] },
        { label: "d", heading: "For any correct «equals», if «a» is not null and «a == b», then «a.equals(b)» is true.", key: "T",
          summary: "True. «a == b» means they are the same object, and «equals» must be reflexive.",
          steps: [`- «==» on objects compares identity: «b» is the very object «a».
- A correct «equals» is reflexive, so «a.equals(a)» is true.`,
            HASH] },
        { label: "e", heading: "Changing a method's «@requires» so it no longer rules out some case, and adding a «@throws» clause that says what the method does in that case, leaving everything else the same, makes the specification stronger.", key: "T",
          summary: "True. The precondition gets weaker and every old promise stays.",
          steps: [`- The new specification accepts every call the old one did, plus the calls in the case it used to rule out.
- On the old calls it promises exactly what it did before. On the new calls it promises an exception, where the old one promised nothing.
- A weaker precondition with promises that are no weaker makes a stronger specification.`,
            STRENGTH] },
        { label: "f", heading: "If «B» is a behavioral subtype of «A», every method «B» overrides must have exactly the same precondition as «A»'s version.", key: "F",
          summary: "False. An override may weaken the precondition.",
          steps: [`- A subtype must accept every call «A» accepts and keep «A»'s promises there.
- Accepting more calls is allowed: «A»'s clients never make them.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "zmock-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static int isqrt(int x)», an integer square root.

~~~
Spec A
  @requires x >= 0
  @return the r >= 0 with r * r <= x < (r + 1) * (r + 1)

Spec B
  @requires x >= 0
  @return some r with r * r <= x

Spec C
  @return the r >= 0 with r * r <= x < (r + 1) * (r + 1)
          if x >= 0, or -1 if x < 0

Spec D
  @requires x is a perfect square: x == k * k for some int k
  @return some r with r * r == x
~~~`,
    parts: [{
      intro: `You may assume no arithmetic here ever overflows.

For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and B", key: "S",
          summary: "Stronger: the same precondition, and A allows one of the many results B allows.",
          steps: [`**The preconditions are the same.**`,
            `**A's postcondition is stronger.**
- A allows one result, ${FLOOR}. It satisfies «r * r <= x», so B allows it too.
- B also allows smaller and negative results: on «x = 10» it allows 0, 1, 2, 3, -1, -2 and -3.`,
            STRENGTH] },
        { label: "b", heading: "B and C", key: "W",
          summary: "Weaker: B asks more and promises less.",
          steps: [`**C's precondition is weaker.**
- C asks nothing; B asks «x >= 0».`,
            `**C's postcondition is stronger on the calls B allows.**
- On «x >= 0», C allows only ${FLOOR}, which B allows; B allows many more.`,
            `**An implementation that shows it:**
- One that always returns 0 on «x >= 0» and throws otherwise meets B and not C.`,
            STRENGTH] },
        { label: "c", heading: "B and D", key: "I",
          summary: "Incomparable: B accepts more calls, but on a perfect square it allows results D forbids.",
          steps: [`**B's precondition is weaker.**
- Every perfect square is at least 0, so B accepts every call D accepts, and more, such as «x = 2».
- So D cannot be stronger than B.`,
            `**B does not keep D's promise.**
- On «x = 4», D allows only 2 and -2. B allows 0, 1 and -1 as well.
- So B cannot be stronger than D either.`,
            `**The trap:** a weaker precondition is only half of "stronger". The postcondition must also be at least as strong on every call the other spec allows.`,
            STRENGTH] },
        { label: "d", heading: "D and A", key: "W",
          summary: "Weaker: D accepts fewer calls, and on those it allows a negative root A forbids.",
          steps: [`**A's precondition is weaker.**
- A accepts every «x >= 0»; D accepts only perfect squares.`,
            `**A's postcondition is stronger on the calls D allows.**
- On a perfect square «k * k», A allows only the root that is at least 0, which satisfies «r * r == x».
- D also allows the negative root: on «x = 9» it allows -3.`,
            `**An implementation that shows it:**
- One that returns «-k» on «k * k» and throws on everything else meets D and not A.`,
            STRENGTH] },
        { label: "e", heading: "C and D", key: "S",
          summary: "Stronger: C accepts every call and gives the nonnegative root on perfect squares.",
          steps: [`**C's precondition is weaker.**
- C asks nothing; D asks for a perfect square.`,
            `**C keeps D's promise.**
- On «x = k * k», ${FLOOR} is the nonnegative root, whose square is «x».`,
            STRENGTH] },
        { label: "f", heading: "C and A", key: "S",
          summary: "Stronger: C accepts negative «x» too, and agrees with A on every call A allows.",
          steps: [`**C's precondition is weaker.**
- C accepts negative «x»; A rules it out.`,
            `**The postconditions agree on the calls A allows.**
- On «x >= 0» both allow exactly ${FLOOR}.`,
            `**An implementation that shows it:**
- One that meets A and throws on negative «x» does not meet C, which asks for -1.`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "zmock-q3", q: 3, title: "Hoare Triples", points: "36 points",
    parts: [{
      intro: `Each row is a Hoare triple. All variables have type «int». On «int»s, «/» drops the remainder, rounding toward zero: «-3 / 2» is «-1». You may assume no arithmetic here ever overflows.

For each triple, write in its box:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: { T: "T, valid", F: "F, not valid" } }], work: true,
      items: [
        { label: "a", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ 0 < x and 0 < y }}
x = x + y;
y = x - y;
x = x - y;
{{ x > y }}
~~~`,
          summary: "Not valid: the three lines swap «x» and «y», and nothing says the old «y» was larger.",
          steps: [`**Forward**, naming the starting values «x0» and «y0»:
~~~
{{ x = x0 and y = y0 }}
x = x + y;
{{ x = x0 + y0 and y = y0 }}
y = x - y;
{{ x = x0 + y0 and y = x0 }}
x = x - y;
{{ x = y0 and y = x0 }}
~~~
The postcondition asks «y0 > x0».`,
            `**A counterexample:**
- Start from «x = 2» and «y = 1».
- The run ends with «x = 1» and «y = 2», and «1 > 2» is false.`,
            `The rules: Lecture 7's ${ASSIGN} and ${SEQ}.`] },
        { label: "b", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
if (x > y) {
    x = y;
    y = x;
}
{{ x <= y }}
~~~`,
          summary: "Valid: the broken swap leaves both equal to the old «y», and equal is enough.",
          steps: [`**Forward**:
~~~
{{ true }}
if (x > y) {
    {{ x > y }}
    x = y;
    {{ x = y }}
    y = x;
    {{ x = y }}
} else {
    {{ x <= y }}
}
{{ x = y or x <= y }}
{{ x <= y }}
~~~
1. In the true branch «x = y» copies «y» into «x»; «y = x» then copies it back, changing nothing.
2. In the false branch the condition is false, so «x <= y» already.`,
            `**The trap:** the code is not a swap, but the postcondition does not ask for one.`,
            `The rules: Lecture 7's ${ASSIGN} and ${COND}.`] },
        { label: "c", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x >= y }}
x = x - 1;
{{ x > y - 1 }}
~~~`,
          summary: "Not valid: the postcondition needs «x > y» before the line, and «x = y» is allowed.",
          steps: [`**Backward**, from the postcondition:
~~~
{{ x - 1 > y - 1 }}
x = x - 1;
{{ x > y - 1 }}
~~~
- «x - 1 > y - 1» is the same claim as «x > y».
- «x >= y» does not imply «x > y».`,
            `**A counterexample:** «x = 0» and «y = 0». The run ends with «x = -1», and «-1 > -1» is false.`,
            `The rule: Lecture 7's ${ASSIGN}.`] },
        { label: "d", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = y }}
while (x == y) {
    x = y;
    y = x + 1;
    x = y - 1;
}
{{ y = x + 1 }}
~~~`,
          summary: "Valid: the body runs once, leaves «x» alone and makes «y = x + 1», so the loop stops.",
          steps: [`**With invariant «x = y or y = x + 1»:**
1. Check (1): the precondition gives «x = y».
2. Check (2): the body starts with «x = y». «x = y» changes nothing, «y = x + 1» sets «y», and «x = y - 1» sets «x» back to its old value. So «y = x + 1» after.
3. Check (3): the invariant and the false condition «x != y» leave «y = x + 1».`,
            `**The trap:** «x == y» as a loop condition looks like it might never turn false. One pass breaks it.`,
            `The rule: ${LOOP_RULE}.`] },
        { label: "e", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ 0 <= x }}
while (x != 0) {
    x = x - 1;
    y = y + 1;
}
{{ y >= 0 }}
~~~`,
          summary: "Not valid: nothing is known about «y» at the start.",
          steps: [`**A counterexample:**
- Start from «x = 0» and «y = -1».
- The loop runs zero times, and «-1 >= 0» is false.`,
            `**What would make it valid:** a precondition with «0 <= y». Then «y» only grows.`,
            `The rule: ${LOOP_RULE}.`] },
        { label: "f", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
while (x != 1) {
    x = x / 2;
}
{{ x = 1 }}
~~~`,
          summary: "Valid: every run that ends, ends with «x = 1». The runs that reach 0 never end.",
          steps: [`**With invariant «true»:**
1. Checks (1) and (2) hold for any code.
2. Check (3): the false condition is «x = 1», which is the postcondition.`,
            `**What happens on each start:**
- Positive «x» halves down to 1 and stops.
- 0 stays 0, and negative «x» reaches 0 (for example -3, -1, 0). Those runs never end.
- A triple asks only about runs that end, so they cannot break it.`,
            `The rules: ${TRIPLE} and ${LOOP_RULE}.`] },
      ],
    }],
  },
  {
    id: "zmock-q4", q: 4, title: "Loop Checks: No Negatives", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a»; «n» may be 0. «a[l..r]» is the slice starting at «l» and ending just before «r». «i» is an «int» and «ok» is a «boolean».

«iff» means if and only if: the claims on its two sides must have the same truth value. «p implies q» is false only when «p» is true and «q» is false. The loop stops as soon as it finds a negative value.

~~~
{{ i = 0 and ok = true }}
{{ Inv: I }}
while (ok && i < n) {
    if (a[i] < 0) {
        ok = false;
    }
    i = i + 1;
}
{{ ok iff no element of a is negative }}
~~~`,
    parts: [{
      intro: `Each row is a candidate loop invariant «I». With «P» the precondition on the line above «Inv», «c» the loop's condition, and «Q» the postcondition just after the loop, the rule for a while loop asks three checks of «I»:
- **Check (1):** «P» implies «I».
- **Check (2):** «{{ I and c }} body {{ I }}» is valid.
- **Check (3):** «I and not c» implies «Q».

Every check may use the stated array shape; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches.

For each candidate «I», write in each check's box:
- **Y** if the check passes
- **N** if it fails`,
      boxes: LOOP_BOXES,
      items: [
        { label: "a", heading: "«I» = «{{ 0 <= i <= n and (ok iff no element of a[0..i] is negative) }}»", key: "YYY",
          summary: "The invariant: «ok» says exactly whether the part checked so far is free of negatives.",
          steps: [`**Check (1) passes.**
- The empty prefix has no negative, and «ok» starts true.`,
            `**Check (2) passes.**
- The condition gives «ok» true and «i < n», so the prefix has no negative.
- If «a[i] < 0», «ok» becomes false and the longer prefix has a negative.
- Otherwise «ok» stays true and the longer prefix still has none.`,
            `**Check (3) passes.** The condition is false in one of two ways:
- «i = n»: the prefix is all of «a», so the candidate is the postcondition.
- «ok» is false: the prefix has a negative, so «a» has one, and both sides of the postcondition are false.`,
            `**The trap:** the loop can stop early, so check (3) cannot assume «i = n».`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 0 <= i <= n and (ok implies no element of a[0..i] is negative) }}»", key: "YYN",
          summary: "Only half the iff: it rules out a missed negative, but not a false alarm.",
          steps: [`**Check (1) passes.** The empty prefix has no negative.`,
            `**Check (2) passes.**
- If the body sets «ok» false, the implication holds trivially.
- Otherwise «a[i] >= 0» and the longer prefix still has no negative.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [1]; i = 1; ok = false».
  - The candidate is true: «ok» is false.
  - The condition is false.
  - The postcondition is false: «a» has no negative, but «ok» is false.`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 0 <= i <= n and (ok iff no element of a is negative) }}»", key: "NYY",
          summary: "It names the goal about the whole array, which need not hold at the start.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [-1]; i = 0; ok = true».
  - The precondition is true.
  - The candidate is false: «a» has a negative, but «ok» is true.`,
            `**Check (2) passes.**
- The condition gives «ok» true, so by the candidate «a» has no negative.
- So «a[i] >= 0», «ok» stays true, and «i + 1 <= n».`,
            `**Check (3) passes.** The candidate contains the postcondition.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ 0 <= i <= n and ok }}»", key: "YNN",
          summary: "It holds only until the loop finds a negative.",
          steps: [`**Check (1) passes.** «ok» starts true.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 1; a = [-1]; i = 0; ok = true».
  - The candidate and the condition are true.
  - After: «ok = false», so the candidate is false.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [-1]; i = 1; ok = true».
  - The candidate is true and the condition is false.
  - The postcondition is false: «a» has a negative, but «ok» is true.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 0 <= i <= n and ok and no element of a[0..i] is negative }}»", key: "YNY",
          summary: "True at the start and enough at the end, but the body can break it.",
          steps: [`**Check (1) passes.** «ok» is true and the empty prefix has no negative.`,
            `**Check (2) fails.**
- **A counterexample:** before, «n = 1; a = [-1]; i = 0; ok = true».
  - After: «ok = false», so the candidate is false.`,
            `**Check (3) passes.**
- The candidate says «ok» is true, so the false condition means «i = n».
- Then no element of «a» is negative and «ok» is true: the postcondition holds.`,
            `**The point:** an invariant that passes checks (1) and (3) can still fail (2). Here the loop really does leave it, whenever «a» has a negative.`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 0 <= i <= n and (ok implies no element of a is negative) }}»", key: "NYN",
          summary: "A claim about the whole array: false at the start, and too weak at the end.",
          steps: [`**Check (1) fails.**
- **A counterexample:** «n = 1; a = [-1]; i = 0; ok = true».
  - «ok» is true, but «a» has a negative.`,
            `**Check (2) passes.**
- The condition gives «ok» true, so «a» has no negative, and the body leaves «ok» true.`,
            `**Check (3) fails.**
- **A counterexample:** «n = 1; a = [1]; i = 1; ok = false».
  - The candidate is true: «ok» is false.
  - The postcondition is false: «a» has no negative, but «ok» is false.`,
            WHILE] },
      ],
    }],
  },
  {
    id: "zmock-q5", q: 5, title: "A Set That Removes Lazily", points: "36 points",
    listing: `Here is a class «LazySet», with its specification in Javadoc comments. Removing an element only marks its entry dead; «purge» frees the dead entries later.

~~~
/** A set of ints. */
class LazySet {
    private List<Integer> items; // RI: ... AF(this) = ...
    private List<Boolean> live;

    /** @effects makes an empty set */
    LazySet() { items = new ArrayList<>(); live = new ArrayList<>(); }

    /** @return true if x is in the set */
    boolean contains(int x) {
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i) == x && live.get(i)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @modifies this
     * @effects adds x to the set
     */
    void add(int x) {
        if (!contains(x)) {
            items.add(x);
            live.add(true);
        }
    }

    /**
     * @modifies this
     * @effects removes x from the set, if it is there
     */
    void remove(int x) {
        for (int i = 0; i < items.size(); i++) {
            if (items.get(i) == x) {
                live.set(i, false);
            }
        }
    }

    /** Frees the space of removed elements. The set does not change. */
    void purge() {
        for (int i = items.size() - 1; i >= 0; i--) {
            if (!live.get(i)) {
                items.remove(i);
                live.remove(i);
            }
        }
    }
}
~~~

«add» appends at the end of a list, «set(k, v)» replaces the element at index «k», and «remove(k)» removes the element at index «k». An entry is an index «i» of «items»; it is live when «live.get(i)» is true and dead when it is false.`,
    parts: [
      {
        intro: `**Part 1.** For each claim, write in its box:
- **T** if it is true of every «LazySet» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every set?", options: { T: "T, always true", F: "F, not always" } }],
        items: [
          { label: "a", heading: "No value appears twice in «items»", key: "F",
            summary: "False: a value that is removed and added again gets a second entry.",
            steps: [`**A counterexample:**
- «add(1)», «remove(1)», «add(1)».
- The second «add» finds no live 1, so it appends: «items = [1, 1]», «live = [false, true]».`,
              RI] },
          { label: "b", heading: "«items.size() == live.size()»", key: "T",
            summary: "True: every change to one list is matched in the other.",
            steps: [`- The constructor makes both empty.
- «add» appends to both; «remove» only replaces flags; «purge» removes index «i» from both.
- «contains» changes nothing.`,
              RI] },
          { label: "c", heading: "Every dead entry's value is also held by some later entry of «items»", key: "F",
            summary: "False: removing a value without adding it back leaves a dead entry with nothing after it.",
            steps: [`**A counterexample:**
- «add(1)», «remove(1)».
- «items = [1]», «live = [false]»: the dead entry is the last one.`,
              RI] },
          { label: "d", heading: "No two live entries hold the same value", key: "T",
            summary: "True: «add» appends a live entry only when no live entry holds the value.",
            steps: [`**Each method keeps it true.**
- «add(x)» appends only when «contains(x)» is false, that is, when no live entry holds «x».
- «remove» only makes entries dead, and «purge» only deletes dead ones. Neither makes an entry live.`,
              RI] },
          { label: "e", heading: "If «items.get(i) == items.get(j)» and «i < j», then entry «i» is dead", key: "T",
            summary: "True: a repeat of a value is appended only after every earlier entry of it is dead, and dead entries stay dead.",
            steps: [`**Why it holds:**
- «add(x)» appends a new entry for «x» only when no live entry holds «x», so every earlier entry for «x» is dead at that moment.
- Nothing ever makes a dead entry live again.
- «purge» deletes some entries but keeps the rest in order, so an earlier entry stays earlier.`,
              `**The trap:** this is stronger than claim d, and still true. It also tells you that the live entry for a value, if any, is its last one.`,
              RI] },
        ],
      },
      {
        intro: `**Part 2.** Which is the abstraction function? Write its letter in the box. Each option describes the set «AF(this)»:
- **A.** every value in «items»
- **B.** every «items.get(i)» whose entry is live
- **C.** every «items.get(i)» whose entry is dead
- **D.** every value in «items» that no dead entry holds`,
        boxes: [{ label: "AF(this) = option", options: { A: "A", B: "B", C: "C", D: "D" } }],
        items: [
          { label: "f", heading: "«AF(this)»", key: "B",
            summary: "B: a value is in the set exactly when a live entry holds it.",
            steps: [`**Three runs tell them apart:**
- «add(1)»: «items = [1]», «live = [true]». The set is {1}. C gives {}.
- «add(1)», «remove(1)»: «items = [1]», «live = [false]». The set is {}. A gives {1}.
- «add(1)», «remove(1)», «add(1)»: «items = [1, 1]», «live = [false, true]». The set is {1}. D gives {}: a dead entry holds 1, even though a live one does too.
- B gives the right set each time.`,
              `**Why B in general:** «contains(x)» is true exactly when a live entry holds «x», and the specification says it reports whether «x» is in the set.`,
              AF] },
        ],
      },
    ],
  },
  {
    id: "zmock-q6", q: 6, title: "Behavioral Subtyping: Playlists", points: "36 points",
    listing: `Every class below extends this one.

~~~
public class LockedException extends Exception {}

/** A list of song titles. A playlist may be locked; when it
 *  locks is up to each class. Once a playlist is locked, it
 *  stays locked and its songs never change.
 */
public class Playlist {
    /** @return whether the playlist is locked */
    public boolean isLocked() { ... }

    /** @requires 0 <= i and i < size()
     *  @return the song at index i
     */
    public String get(int i) { ... }

    /** @requires song != null
     *  @modifies this
     *  @effects adds song at the end
     *  @throws LockedException if isLocked(), and then
     *      nothing changes
     */
    public void add(String song) throws LockedException { ... }

    /** @requires 0 <= i and i < size()
     *  @modifies this
     *  @effects removes the song at index i
     *  @throws LockedException if isLocked(), and then
     *      nothing changes
     */
    public void removeAt(int i) throws LockedException { ... }

    /** @return the number of songs */
    public int size() { ... }
}
~~~`,
    parts: [{
      intro: `Compare public instance methods and class-wide promises. Ignore constructor signatures. Every method leaves unmentioned abstract state unchanged.

Each class overrides or adds the methods shown and inherits the rest. Consider each class independently. All the classes are legal Java.

For each class, write in its box:
- **Y** if it is a behavioral subtype of «Playlist»
- **N** if it is not`,
      boxes: SUB_BOX,
      items: [
        { label: "a", heading: "«OpenPlaylist» overrides «isLocked» and «add»", key: "Y",
          prompt: `~~~
/** A playlist that is never locked. */
public class OpenPlaylist extends Playlist {
    /** @return false */
    public boolean isLocked() { ... }

    /** @requires song != null
     *  @modifies this
     *  @effects adds song at the end
     */
    public void add(String song) { ... }
}
~~~`,
          summary: "Subtype: it is never locked, so the case where «Playlist» promises the exception never arises.",
          steps: [`- «Playlist» leaves when it locks to each class, so a playlist that never locks breaks no promise, and «isLocked» returning false is accurate.
- «Playlist»'s «add» throws only «if isLocked()». On an «OpenPlaylist» that is never true, so on every call «Playlist»'s «add» promises to add the song at the end, which this «add» does.
- Dropping the checked exception is legal Java: an override may declare fewer.`,
            `**The contrast with b:** there the class can still be locked, and then it skips the exception «Playlist» promised.`,
            SUBTYPE] },
        { label: "b", heading: "«QuietPlaylist» overrides «add»", key: "N",
          prompt: `~~~
public class QuietPlaylist extends Playlist {
    /** @requires song != null
     *  @modifies this
     *  @effects adds song at the end, unless isLocked(),
     *      and then nothing changes
     */
    public void add(String song) { ... }
}
~~~`,
          summary: "Not a subtype: when it is locked, «Playlist» promises an exception, and this returns quietly.",
          steps: [`- It inherits «isLocked», so it can be locked.
- On a locked playlist, «Playlist»'s «add» throws «LockedException». A client may catch it to tell the user the song was not added.
- «QuietPlaylist» returns normally instead, and that client wrongly thinks the song was added.`,
            SUBTYPE] },
        { label: "c", heading: "«PeekPlaylist» overrides «get»", key: "Y",
          prompt: `~~~
public class PeekPlaylist extends Playlist {
    /** @requires 0 <= i
     *  @return the song at index i, or null if i >= size()
     */
    public String get(int i) { ... }
}
~~~`,
          summary: "Subtype: it accepts more indexes, and returns the same song on every index «Playlist» allows.",
          steps: [`- Its precondition is weaker: it drops «i < size()».
- On every call «Playlist» allows, «i < size()», so it returns the song at index «i».`,
            SUBTYPE] },
        { label: "d", heading: "«KeepOnePlaylist» overrides «removeAt»", key: "N",
          prompt: `~~~
public class KeepOnePlaylist extends Playlist {
    /** @requires 0 <= i and i < size()
     *  @modifies this
     *  @effects removes the song at index i, unless it is
     *      the only song
     *  @throws LockedException if isLocked(), and then
     *      nothing changes
     */
    public void removeAt(int i) throws LockedException { ... }
}
~~~`,
          summary: "Not a subtype: on a one-song playlist «Playlist» promises to remove the song, and this keeps it.",
          steps: [`- Start with an unlocked playlist holding «"a"», and call «removeAt(0)».
- «Playlist» promises an empty playlist; «KeepOnePlaylist» leaves «"a"».`,
            SUBTYPE] },
        { label: "e", heading: "«UnlockablePlaylist» adds «unlock»", key: "N",
          prompt: `~~~
public class UnlockablePlaylist extends Playlist {
    /** @modifies this
     *  @effects makes the playlist unlocked
     */
    public void unlock() { ... }
}
~~~`,
          summary: "Not a subtype: «Playlist» promises a locked playlist stays locked, and the new method breaks that.",
          steps: [`- It overrides nothing, so every inherited method keeps its promise.
- But «Playlist»'s class comment promises that once a playlist is locked it stays locked. A client may check «isLocked()» once and rely on the songs never changing after that.
- «unlock» lets the playlist change again, so a client holding it as a «Playlist» can see a promise broken.`,
            `**The point:** a new method can break a subtype through a class-wide promise, even though no inherited method changed.`,
            SUBTYPE] },
        { label: "f", heading: "«NoRepeatPlaylist» overrides «add»", key: "N",
          prompt: `~~~
public class NoRepeatPlaylist extends Playlist {
    /** @requires song != null and song is not already in
     *      the playlist
     *  @modifies this
     *  @effects adds song at the end
     *  @throws LockedException if isLocked(), and then
     *      nothing changes
     */
    public void add(String song) throws LockedException { ... }
}
~~~`,
          summary: "Not a subtype: its precondition is stronger, so it rejects a call «Playlist» allows.",
          steps: [`- «Playlist» allows «add("a")» when «"a"» is already in the playlist.
- «NoRepeatPlaylist» does not, so a client that adds a repeat breaks its precondition, and it promises nothing.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "zmock-q7", q: 7, title: "Equality and Hash Codes: Durations", points: "36 points",
    listing: `An immutable «Duration» extends «Object» directly and has the fields below. Both are at least 0, and durations are not normalized: «sec» may be 60 or more, so «1 min 0 sec» and «0 min 60 sec» can both exist.

~~~
private final int min;
private final int sec;
~~~

Each proposed «equals(Object o)» first returns false if «o» is not a «Duration», then declares «Duration d = (Duration) o;». Its final return statement is one of the following:

~~~
E1: return this.min == d.min && this.sec == d.sec;
E2: return 60 * this.min + this.sec == 60 * d.min + d.sec;
E3: return this.sec % 60 == d.sec % 60;
~~~

For a number at least 0, «%» gives the remainder: «125 % 60» is «5».`,
    parts: [{
      intro: `The rows give the proposed bodies of «hashCode()». You may assume no arithmetic here ever overflows.

For each hash function and equality relation, write in its box:
- **Y** if equal objects always have equal hash codes
- **N** if two equal objects can have different hash codes

Judge only compatibility with the given equality relation, not whether that relation is the right equality for the class. Collisions between unequal objects are allowed.`,
      boxes: ["E1", "E2", "E3"].map((e) => ({ label: `With ${e}`, options: { Y: "Y, always equal", N: "N, can differ" } })),
      items: [
        { label: "a", heading: "H1: «return 60 * this.min + this.sec;»", key: "YYN",
          summary: "The hash is the total in seconds, which E1 and E2 fix and E3 does not.",
          steps: [`**E1: Y.** Equal fields give equal totals.`,
            `**E2: Y.** E2 compares exactly this total.`,
            `**E3: N.**
- «0 min 5 sec» and «0 min 65 sec» satisfy E3: both have 5 left over.
- Their hash codes are 5 and 65.`,
            HASH] },
        { label: "b", heading: "H2: «return super.hashCode();»", key: "NNN",
          summary: "«Object»'s hash code follows identity, which none of these relations uses.",
          steps: [`- «super.hashCode()» is «Object»'s, which is usually different for two different objects.
- Under every relation here, two separately made «0 min 5 sec» objects are equal, yet their hash codes can differ.`,
            `**The point:** a class that overrides «equals» to compare fields must override «hashCode» to match.`,
            HASH] },
        { label: "c", heading: "H3: «return (60 * this.min + this.sec) % 60;»", key: "YYY",
          summary: "The total's remainder mod 60 is just «sec % 60», which every relation here fixes.",
          steps: [`**Simplify first.** «60 * min» is a multiple of 60, so the hash is «sec % 60».`,
            `**E1: Y.** Equal fields give equal remainders.`,
            `**E2: Y.** Equal totals have equal remainders mod 60.`,
            `**E3: Y.** E3 compares exactly «sec % 60».`,
            `**The trap:** it looks like a function of the total, which E3 does not fix. Simplifying shows it depends only on «sec % 60».`,
            HASH] },
        { label: "d", heading: "H4: «return this.min;»", key: "YNN",
          summary: "The hash is the minutes field, which only E1 fixes.",
          steps: [`**E1: Y.** Equal fields give equal minutes.`,
            `**E2: N.**
- «1 min 0 sec» and «0 min 60 sec» have the same total; their hash codes are 1 and 0.`,
            `**E3: N.**
- «0 min 5 sec» and «1 min 5 sec» are equal under E3; their hash codes are 0 and 1.`,
            HASH] },
      ],
    }],
  },
  {
    id: "zmock-q8", q: 8, title: "Test Coverage: Zero Digits", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments.

~~~
/**
 * @requires 0 < n
 * @return the number of 0 digits in n, written in base 10
 */
static int zeroDigits(int n) {
    int z = 0;
    while (n > 0) {
        if (n % 10 == 0) {
            z = z + 1;
        }
        n = n / 10;
    }
    return z;
}
~~~

For positive integers, «/» drops the remainder and «%» gives the remainder: «205 / 10» is «20» and «205 % 10» is «5».`,
    parts: [{
      intro: `Each row is a test suite: one test per call. A kind of coverage asks only for the statements, branches and numbers of loop passes that some allowed input reaches.

For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «zeroDigits»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«zeroDigits(7)»", key: "NNN",
          summary: "One digit, and it is not 0.",
          steps: [`**Statement coverage: no.** 7 has no 0 digit, so «z = z + 1» never runs.`,
            `**Branch coverage: no.** The «if» is never true.`,
            `**Loop coverage: no.** The body runs once; no test runs it two or more times.`,
            COVERAGE] },
        { label: "b", heading: "«zeroDigits(10)»", key: "YYN",
          summary: "Both outcomes of the «if» in one call, but only one loop count.",
          steps: [`**Statement coverage: yes.** The last digit is 0, so «z = z + 1» runs.`,
            `**Branch coverage: yes.**
- The «if» is true on 0 and false on 1.
- The loop condition is true twice and then false.`,
            `**Loop coverage: no.** The body runs twice. Input 5 would run it once, and no test does.`,
            COVERAGE] },
        { label: "c", heading: "«zeroDigits(5)» «zeroDigits(23)»", key: "NNY",
          summary: "One pass and two passes, which is every loop count an allowed input can give, but no 0 digit.",
          steps: [`**Statement coverage: no.** Neither input has a 0 digit.`,
            `**Branch coverage: no.** The «if» is never true.`,
            `**Loop coverage: yes.**
- 5 runs the body once; 23 runs it twice.
- Zero passes would need «n <= 0», which the precondition rules out, so loop coverage does not ask for it.`,
            COVERAGE] },
        { label: "d", heading: "«zeroDigits(3)» «zeroDigits(100)»", key: "YYY",
          summary: "A 0 digit, a nonzero digit, one pass and several.",
          steps: [`**Statement coverage: yes.** 100 runs «z = z + 1».`,
            `**Branch coverage: yes.**
- The «if» is true on 100's two 0s and false on its leading 1, and on 3.
- The loop condition takes both outcomes on every call.`,
            `**Loop coverage: yes.** One pass on 3, three on 100. Zero passes are unreachable.`,
            COVERAGE] },
      ],
    }],
  },
];

export const EXTRA_MOCK_3: Exam = {
  name: "Extra mock midterm 3",
  about: "A third new exam, written for this site to match the real midterm's difficulty, not by the course.",
  solution: "a worked answer",
  links: [],
  pages: PAGES,
  submit: "page",
};
