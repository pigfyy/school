// A new mock final (extra mock final 1) matched to the official 26au mock final (mock.ts) and the ten official
// practice units: 11 questions, 72 items, 98 boxes, 389 points, timed for 110 minutes. Every question has fresh code
// and scenarios. build.ts renders it into site/cse331/final/index.html; verify.ts rechecks every computable key with
// javac, Java runs, a live HttpServer, and brute force.

import type { Exam, ExamBox, ExamPage } from "./mock.ts";

const VALID: Record<string, string> = { T: "T, valid", F: "F, not valid" };
const SPEC_OPTS: Record<string, string> = { S: "S, stronger", W: "W, weaker", I: "I, incomparable" };
const CHECKS: Record<string, string> = { Y: "Y, passes", N: "N, fails" };
const YN: Record<string, string> = { Y: "Y, yes", N: "N, no" };
const RI_OPTS: Record<string, string> = { T: "T, always true", F: "F, not always" };
const ABCD: Record<string, string> = { A: "A", B: "B", C: "C", D: "D" };
const COMPILES: Record<string, string> = { Y: "Y, compiles", N: "N, fails to compile" };
const SUBTYPE: Record<string, string> = { Y: "Y, subtype", N: "N, not a subtype" };
const STATUS: Record<string, string> = { "200": "200", "400": "400", "404": "404" };
const REFUSED_THROWS_RUNS: Record<string, string> = {
  A: "A · javac refuses",
  B: "B · compiles, throws",
  C: "C · compiles, runs",
};
const WRAPPER: Record<string, string> = { A: "A · Adapter", D: "D · Decorator", P: "P · Proxy" };
const ACCEPTED: Record<string, string> = { Y: "Y, accepted", N: "N, refused" };
const GOOD_EQUALS: Record<string, string> = { T: "T, good equals", F: "F, not good" };
const EQUAL_HASH: Record<string, string> = { Y: "Y, always equal", N: "N, can differ" };

const LOOP_BOXES: ExamBox[] = [
  { label: "(1) «P» implies «I»", options: CHECKS },
  { label: "(2) the body keeps «I»", options: CHECKS },
  { label: "(3) «I» at exit implies «Q»", options: CHECKS },
];
const COV_BOXES: ExamBox[] = [
  { label: "Statement coverage?", options: YN },
  { label: "Branch coverage?", options: YN },
  { label: "Loop coverage?", options: YN },
  { label: "Some test fails?", options: YN },
];

const TRIPLE_RULE = "The rule: Lecture 7's [definition of a valid triple](L/lecture07-reasoning/notes.html#a-triple).";
const TRIPLE_AND_END = "The rules: Lecture 7's [definition of a valid triple](L/lecture07-reasoning/notes.html#a-triple), and Lecture 8's [Does the loop end?](L/lecture08-loops/notes.html#does-the-loop-end).";
const STRENGTH = "The rule: Lecture 2's [Stronger and weaker](L/lecture02-specifications/notes.html#stronger-and-weaker).";
const WHILE_RULE = "The rule: Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop).";
const LOOP_END = "The rule: Lecture 8's [Does the loop end?](L/lecture08-loops/notes.html#does-the-loop-end).";
const RI_RULE = "The definition: Lecture 11's [Representation invariants](L/lecture11-reps/notes.html#representation-invariants).";
const AF_RULE = "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions).";
const COMPILER_RULE = "The rule: Lecture 14's [What the compiler checks](L/lecture14-subtyping/notes.html#what-the-compiler-checks).";
const SUBTYPE_RULE = "The rules: Lecture 14's [A behavioral subtype keeps every promise](L/lecture14-subtyping/notes.html#a-behavioral-subtype-keeps-every-promise), by Lecture 2's [Stronger and weaker](L/lecture02-specifications/notes.html#stronger-and-weaker).";
const COVERAGE_RULE = "The definitions: Lecture 5's [Statement coverage](L/lecture05-coverage/notes.html#statement-coverage), [Branch coverage](L/lecture05-coverage/notes.html#branch-coverage), and [Loop coverage](L/lecture05-coverage/notes.html#loop-coverage).";
const WILDCARD_RULE = "The rule: Lecture 17's [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less).";
const EQ_VALUE_RULE = "The definition: Lecture 16 on [equality of abstract values](L/lecture16-equality/notes.html#equal-means-the-same-abstract-value).";
const HASH_RULE = "The rule: Lecture 16 on [«equals» and «hashCode»](L/lecture16-equality/notes.html#the-override-and-the-hash-code).";

const POLL_SKETCH = `<figure class="ui-sketch" aria-label="The poll page before any click">
  <div class="ui-sketch-col"><div class="ui-sketch-input"></div><div class="ui-sketch-cap">the box, id <code>topic</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-btn">Vote</div><div class="ui-sketch-cap">the button, id <code>vote</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-out"></div><div class="ui-sketch-cap">where <code>show</code> displays its argument</div></div>
</figure>`;

const PAGES: ExamPage[] = [
  /* ---------------------------------------------------------------- Q1 */
  {
    id: "emock-q1", q: 1, title: "Hoare Triples: Loops and Branches", points: "35 points, 5 per box",
    parts: [{
      work: true,
      intro: `Each row is a Hoare triple. «i» and «n» have type «int», and «b» has type «boolean». You may assume no arithmetic here ever overflows.

Look only at the runs of a triple's code that start with its first claim true and that come to an end. The triple is valid if every one of those runs ends with its last claim true.

For each triple, choose:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: VALID }],
      items: [
        {
          label: "a", heading: "Triple a", key: ["F"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i < n) { i = i + 2; }
{{ i = n }}
~~~`,
          summary: "Not valid: «i» can overshoot an odd positive «n», or stay 0 when «n» is negative.",
          steps: [
            `Counterexample: «n = 1».
- «i» starts at 0. «0 < 1» is true, so the body sets «i» to 2.
- «2 < 1» is false, so the loop ends with «i = 2», and «2 = 1» is false.`,
            "- Any negative «n» (such as «n = -1») is also a counterexample: the body never runs, leaving «i = 0».",
            TRIPLE_RULE,
          ],
        },
        {
          label: "b", heading: "Triple b", key: ["T"],
          prompt: `~~~
{{ 0 <= n }}
int i = 0;
while (i != 2 * n + 1) { i = i + 2; }
{{ false }}
~~~`,
          summary: "Valid: no run of this code ends.",
          steps: [
            `- «i» starts at 0 (even) and increases by 2 on every pass, so «i» stays even forever.
- «2 * n + 1» is always odd, so «i != 2 * n + 1» never becomes false.
- A valid triple asks something only of runs that end; there are none, so nothing has to reach «false».`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "c", heading: "Triple c", key: ["F"],
          prompt: `~~~
{{ true }}
int i = n;
while (i > 0) { i = i - 1; }
{{ i = 0 }}
~~~`,
          summary: "Not valid: when «n» is negative, the loop ends at once with «i = n», not 0.",
          steps: [
            `Counterexample: «n = -1».
- «i» starts at -1. «-1 > 0» is false, so the body never runs.
- The run ends with «i = -1», and «-1 = 0» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "d", heading: "Triple d", key: ["T"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i != n) { i = i - 1; }
{{ i = n }}
~~~`,
          summary: "Valid: every run that ends, ends with «i = n».",
          steps: [
            `- The loop can end only when its condition «i != n» is false, which is «i = n».
- When «n <= 0», «i» counts down from 0 and reaches «n», ending with «i = n».
- When «0 < n», «i» counts down forever and never reaches «n», so the run never ends and asks nothing.`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "e", heading: "Triple e", key: ["T"],
          prompt: `~~~
{{ true }}
if (b) { while (true) { } } else { i = 5; }
{{ i = 5 }}
~~~`,
          summary: "Valid: the «if» branch never ends, and the «else» branch sets «i» to 5.",
          steps: [
            `- When «b» is true, «while (true) { }» runs forever, so that branch produces no ending run.
- When «b» is false, the «else» branch runs «i = 5;», so the run ends with «i = 5».
- Every run that ends reaches «i = 5».`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "f", heading: "Triple f", key: ["F"],
          prompt: `~~~
{{ 0 <= n }}
int i = 0;
while (i != 3 * n) { i = i + 3; }
{{ false }}
~~~`,
          summary: "Not valid: every run with «0 <= n» ends, and no state makes «false» true.",
          steps: [
            `Counterexample: «n = 0» (or «n = 1»).
- For «n = 0», «3 * n = 0», so «0 != 0» is false at once and the loop ends immediately.
- The run ends, and «false» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "g", heading: "Triple g", key: ["T"],
          prompt: `~~~
{{ true }}
while (b) { b = false; }
{{ not b }}
~~~`,
          summary: "Valid: every run ends with «b» false.",
          steps: [
            `- When «b» starts false, the body never runs and «not b» holds.
- When «b» starts true, the body runs once, sets «b» to false, and the loop ends with «not b» true.`,
            TRIPLE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q2 */
  {
    id: "emock-q2", q: 2, title: "Specification Strength", points: "36 points, 6 per box",
    listing: `Consider four possible specifications for a method «static int indexOfMin(List<Integer> list)». You may assume every element of a non-null «list» is non-null.

~~~
Spec A
  @requires list is non-null and non-empty
  @return the smallest index i such that list.get(i) is less than or equal to
          every element of list

Spec B
  @requires list is non-null and non-empty
  @return the largest index i such that list.get(i) is less than or equal to
          every element of list

Spec C
  @requires list is non-null
  @return -1 if list is empty; otherwise the smallest index i such that list.get(i)
          is less than or equal to every element of list

Spec D
  @requires list is non-null, non-empty, and no two of its elements are equal
  @return the index i such that list.get(i) is less than or equal to
          every element of list
~~~`,
    parts: [{
      intro: `One specification is stronger than another if every implementation that meets the first also meets the second; the second is then weaker than the first. Two specifications are incomparable if neither is stronger than the other.

For each pair, choose:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: SPEC_OPTS }],
      items: [
        {
          label: "a", heading: "A and B", key: ["I"],
          summary: "Incomparable: they ask the same, and on lists with tied minimums each requires an index the other forbids.",
          steps: [
            `The preconditions are the same.
- Both ask for a non-null, non-empty «list».`,
            `The postconditions disagree on tied minimums.
- On «[2, 2]», A allows only «0» and B allows only «1».
- No implementation can return both 0 and 1, so neither specification is stronger than the other.`,
            STRENGTH,
          ],
        },
        {
          label: "b", heading: "A and C", key: ["W"],
          summary: "Weaker: A asks more than C and promises the same on the calls A allows.",
          steps: [
            `C's precondition is weaker.
- C allows an empty «list»; A forbids it.`,
            `The postconditions agree on the calls A allows.
- On every non-null, non-empty «list», both require the smallest index of a minimum element.
- An implementation that returns the smallest minimum index on non-empty lists and throws «IndexOutOfBoundsException» on «[]» meets A and not C.`,
            STRENGTH,
          ],
        },
        {
          label: "c", heading: "A and D", key: ["S"],
          summary: "Stronger: A asks less than D and promises the same on the calls D allows.",
          steps: [
            `A's precondition is weaker.
- D additionally requires that no two elements of «list» are equal.`,
            `The postconditions agree on the calls D allows.
- When all elements are distinct, there is only one minimum element, so its smallest index is its unique index.`,
            STRENGTH,
          ],
        },
        {
          label: "d", heading: "B and C", key: ["I"],
          summary: "Incomparable: C asks less than B, but on lists with tied minimums each requires an index the other forbids.",
          steps: [
            `C's precondition is weaker.
- C allows «[]», which B forbids. So B cannot be stronger than C.`,
            `The postconditions disagree on tied minimums.
- On «[2, 2]», B allows only «1» while C allows only «0».
- So C cannot be stronger than B either.`,
            STRENGTH,
          ],
        },
        {
          label: "e", heading: "B and D", key: ["S"],
          summary: "Stronger: B asks less than D and promises the same on the calls D allows.",
          steps: [
            `B's precondition is weaker.
- B allows duplicate elements; D forbids them.`,
            `The postconditions agree on the calls D allows.
- When no two elements are equal, the minimum appears at a single index, which is automatically the largest index of a minimum.`,
            STRENGTH,
          ],
        },
        {
          label: "f", heading: "C and D", key: ["S"],
          summary: "Stronger: C asks less than D and promises the same on the calls D allows.",
          steps: [
            `C's precondition is weaker.
- C requires only a non-null list; D also requires the list to be non-empty with all elements distinct.`,
            `The postconditions agree on the calls D allows.
- On any non-empty list with distinct elements, there is one unique minimum index, which both C and D require.`,
            STRENGTH,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q3 */
  {
    id: "emock-q3", q: 3, title: "Loop Checks: Integer Square Root", points: "34 points, 2 per box",
    listing: `Every variable here is an «int». You may assume no arithmetic here ever overflows. For nonnegative integers, «/» drops the remainder: «7 / 2» is 3.

Write «k» for the answer «isqrt(n)» must return: the largest nonnegative integer with «k * k <= n». So «0 <= k», «k * k <= n», and «n < (k + 1) * (k + 1)». In particular, «0 <= k» and «k <= n».

«R» is short for «0 <= lo and lo < hi and hi <= n + 1».

~~~
/**
 * @requires 0 <= n
 * @return the largest integer k with k * k <= n
 */
static int isqrt(int n) {
    int lo = 0;
    int hi = n + 1;
    {{ P: lo = 0 and hi = n + 1 }}

    {{ Inv: I }}
    while (lo + 1 < hi) {
        int mid = lo + (hi - lo) / 2;
        if (mid * mid <= n) {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    {{ Q: lo = k }}
    return lo;
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is a candidate loop invariant «I». Each uses «R», short for «0 <= lo and lo < hi and hi <= n + 1». With «P» and «Q» the precondition and postcondition labeled in the code, and «b» the loop's condition «lo + 1 < hi», the rule for a while loop asks three checks of «I»:
- Check (1): «P» implies «I».
- Check (2): «{{ I and b }} body {{ I }}» is valid.
- Check (3): «I and not b» implies «Q».

Every check may use what the text above the code says about «n» and «k», since the loop changes neither; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches. For each candidate «I», choose **Y** if the check passes or **N** if it fails.`,
        boxes: LOOP_BOXES,
        items: [
          {
            label: "a", heading: "Candidate a: «I» = «R and lo <= k and k <= hi»", key: ["Y", "Y", "N"],
            summary: "It passes checks (1) and (2), but «k <= hi» instead of «k < hi» leaves room at exit for «k» to equal «hi = lo + 1» instead of «lo».",
            steps: [
              `Check (1) passes.
- «P» gives «lo = 0» and «hi = n + 1». Since «0 <= n», «0 < n + 1» so «R» holds.
- «0 <= k <= n < n + 1», so «lo <= k» and «k <= hi» both hold.`,
              `Check (2) passes.
- When «lo + 1 < hi», «hi - lo >= 2», so «(hi - lo) / 2 >= 1» and «lo < mid < hi».
- If «mid * mid <= n», then «mid <= k», and setting «lo = mid» keeps «R», «lo <= k», and «k <= hi».
- If «mid * mid > n», then «k < mid», so «k <= mid», and setting «hi = mid» keeps «R», «lo <= k», and «k <= hi».`,
              `Check (3) fails.
- Counterexample: «n = 1» (so «k = 1»), with «lo = 0» and «hi = 1».
- «R» holds («0 <= 0 < 1 <= 2»), «0 <= 1 <= 1» holds, and «not (0 + 1 < 1)» holds, yet «lo = 0 != 1».`,
              WHILE_RULE,
            ],
          },
          {
            label: "b", heading: "Candidate b: «I» = «R and lo <= k and k < hi and hi = n + 1»", key: ["Y", "N", "Y"],
            summary: "It holds initially and forces «lo = k» at exit, but a pass where «mid * mid > n» lowers «hi» below «n + 1».",
            steps: [
              `Check (1) passes.
- «P» gives «lo = 0» and «hi = n + 1», and «0 <= k < n + 1».`,
              `Check (2) fails.
- Counterexample: «n = 3» (so «k = 1»), with «lo = 0» and «hi = 4».
- «I and b» holds («0 + 1 < 4» and «hi = n + 1 = 4»).
- «mid = 0 + (4 - 0) / 2 = 2», and «2 * 2 = 4 > 3», so the body sets «hi = 2 != 4».`,
              `Check (3) passes.
- «lo < hi» (from «R») and «not (lo + 1 < hi)» give «hi = lo + 1».
- Combined with «lo <= k < hi = lo + 1», this forces «lo = k».`,
              WHILE_RULE,
            ],
          },
          {
            label: "c", heading: "Candidate c: «I» = «R and lo = k»", key: ["N", "Y", "Y"],
            summary: "Each pass preserves it and it implies «Q» directly, but it fails at entry whenever «k > 0».",
            steps: [
              `Check (1) fails.
- Counterexample: «n = 1» (so «k = 1»), where «P» gives «lo = 0 != 1».`,
              `Check (2) passes.
- Assuming «I and b», we have «lo = k» and «lo + 1 < hi», so «k = lo < mid < hi».
- Because «k < mid», we have «mid * mid > n» (since «k» is the largest integer with «k * k <= n»).
- So the body takes the «else» branch and sets «hi = mid». «lo» stays «k», and «0 <= lo < mid < hi <= n + 1» keeps «R».`,
              `Check (3) passes.
- «I» already contains «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
          {
            label: "d", heading: "Candidate d: «I» = «R and lo <= k and k < hi»", key: ["Y", "Y", "Y"],
            summary: "All three checks pass, proving «{{ P }} while ... {{ Q }}» valid.",
            steps: [
              `Check (1) passes.
- «P» gives «lo = 0» and «hi = n + 1». Since «0 <= n», «R» holds and «0 <= k <= n < n + 1».`,
              `Check (2) passes.
- From «lo + 1 < hi», «lo < mid < hi», so either branch preserves «R».
- If «mid * mid <= n», then «mid <= k», so setting «lo = mid» keeps «lo <= k» (and «hi» is unchanged).
- If «mid * mid > n», then «k < mid», so setting «hi = mid» keeps «k < hi» (and «lo» is unchanged).`,
              `Check (3) passes.
- «lo < hi» and «not (lo + 1 < hi)» give «hi = lo + 1».
- Then «lo <= k < lo + 1» forces «lo = k».`,
              WHILE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

This part is about whether the loop ends. One way to show that a loop ends is to find a quantity that counts down: an integer that is never below 0 when the loop tests its condition, and that every pass makes smaller. Then the loop can make only so many passes.

Each row is a quantity written with «lo» and «hi». For each quantity, choose:
- **Y** if, for every «n» that «@requires» allows («0 <= n»), both of these hold:
  - its value is at least 0 each time the loop tests «lo + 1 < hi»
  - each pass of the loop makes its value smaller
- **N** if, for some such «n», one of the two fails`,
        boxes: [{ label: "Counts down?", options: YN }],
        items: [
          {
            label: "e", heading: "«hi - lo - 1»", key: ["Y"],
            summary: "Yes: «lo < hi» holds at every condition check (so «hi - lo - 1 >= 0»), and every pass strictly shrinks «hi - lo».",
            steps: [
              `- Initially «lo = 0» and «hi = n + 1 >= 1», so «hi - lo - 1 = n >= 0».
- Every pass starts with «lo + 1 < hi», so «lo < mid < hi». Either «lo = mid» or «hi = mid» leaves «lo < hi» (so «hi - lo - 1 >= 0» even on the final exit check where «hi = lo + 1») and strictly decreases «hi - lo».`,
              LOOP_END,
            ],
          },
          {
            label: "f", heading: "«hi - lo - 2»", key: ["N"],
            summary: "No: at the final condition check, «hi = lo + 1», so the quantity is -1.",
            steps: [
              `Counterexample: «n = 0».
- At the first (and only) condition check, «lo = 0» and «hi = 1», so «hi - lo - 2 = -1 < 0».`,
              LOOP_END,
            ],
          },
          {
            label: "g", heading: "«hi»", key: ["N"],
            summary: "No: a pass where «mid * mid <= n» leaves «hi» unchanged.",
            steps: [
              `Counterexample: «n = 1».
- At the first check, «lo = 0» and «hi = 2».
- «mid = 1» and «1 * 1 <= 1», so the pass sets «lo = 1» and leaves «hi = 2».`,
              LOOP_END,
            ],
          },
          {
            label: "h", heading: "«2 * hi - lo»", key: ["Y"],
            summary: "Yes: it equals «hi + (hi - lo)», which is always positive, and every pass decreases it.",
            steps: [
              `- At every condition check, «0 <= lo < hi», so «hi >= 1» and «hi - lo >= 1», making «2 * hi - lo >= 2 >= 0».
- On each pass, «lo < mid < hi»: setting «hi = mid» lowers «2 * hi - lo» by «2 * (hi - mid) > 0», and setting «lo = mid» lowers it by «mid - lo > 0».`,
              LOOP_END,
            ],
          },
          {
            label: "i", heading: "«hi - 2 * lo»", key: ["N"],
            summary: "No: every pass makes it smaller, but it can drop below 0.",
            steps: [
              `Counterexample: «n = 9».
- Start: «lo = 0, hi = 10». Pass 1: «mid = 5», «25 > 9», «hi = 5».
- Pass 2: «mid = 2», «4 <= 9», «lo = 2».
- Pass 3: «mid = 3», «9 <= 9», «lo = 3».
- At the next check, «lo = 3, hi = 5», so «hi - 2 * lo = 5 - 6 = -1 < 0».`,
              LOOP_END,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q4 */
  {
    id: "emock-q4", q: 4, title: "A Coffee Punch Card", points: "36 points, 6 per box",
    listing: `Here is a class «PunchCard», with its specification in Javadoc comments. Every 5 unredeemed stamps make 1 free drink available, and redeeming a free drink uses up 5 of them. Stamps never expire. You may assume no arithmetic here ever overflows.

~~~
/** A coffee punch card tracking total stamps ever earned,
 *  free drinks currently available, and extra stamps (0 to 4)
 *  toward the next free drink. */
class PunchCard {
    private int stamps;   // unredeemed stamps
    private int redeemed; // free drinks redeemed so far
    private int total;    // total stamps ever earned
    // RI: ...  AF(this) = ...

    /** @effects makes a new card with 0 stamps and 0 free drinks */
    PunchCard() { stamps = 0; redeemed = 0; total = 0; }

    /**
     * @modifies this
     * @effects adds one stamp to this card
     */
    void stamp() {
        stamps = stamps + 1;
        total = total + 1;
    }

    /**
     * @requires at least 1 free drink is currently available
     * @modifies this
     * @effects redeems one free drink
     */
    void redeem() {
        stamps = stamps - 5;
        redeemed = redeemed + 1;
    }
}
~~~

All expressions below use Java integer arithmetic. For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «12 / 5» is 2 and «12 % 5» is 2.`,
    parts: [
      {
        intro: `**Part 1**

Assume every call satisfies its precondition. For each claim, choose:
- **T** if it is true of every «PunchCard» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every object?", options: RI_OPTS }],
        items: [
          {
            label: "a", heading: "«0 <= stamps»", key: ["T"],
            summary: "True: the constructor starts «stamps» at 0, «stamp()» adds 1, and «redeem()»'s precondition guarantees «stamps >= 5» before subtracting 5.",
            steps: [
              `- Constructor sets «stamps = 0 >= 0».
- «stamp()» increases «stamps» by 1, preserving «0 <= stamps».
- «redeem()» requires at least 1 free drink available, which means «stamps >= 5», so «stamps - 5 >= 0».`,
              RI_RULE,
            ],
          },
          {
            label: "b", heading: "«stamps < 5»", key: ["F"],
            summary: "False: earning stamps does not automatically redeem them, so «stamps» can reach 5 or more.",
            steps: [
              `Counterexample:
- Make «new PunchCard()» and call «stamp()» 5 times.
- «stamps» is 5, so «5 < 5» is false.`,
              RI_RULE,
            ],
          },
          {
            label: "c", heading: "«total = stamps + 5 * redeemed»", key: ["T"],
            summary: "True: both methods keep «stamps + 5 * redeemed» equal to «total».",
            steps: [
              `- Constructor: «0 = 0 + 5 * 0».
- «stamp()»: adds 1 to «stamps» and 1 to «total», leaving both sides equal.
- «redeem()»: subtracts 5 from «stamps» and adds 1 to «redeemed», leaving «(stamps - 5) + 5 * (redeemed + 1) = stamps + 5 * redeemed = total».`,
              RI_RULE,
            ],
          },
          {
            label: "d", heading: "«redeemed <= total / 5»", key: ["T"],
            summary: "True: since «0 <= stamps» and «total = stamps + 5 * redeemed», we always have «5 * redeemed <= total».",
            steps: [
              `- From «0 <= stamps» and «total = stamps + 5 * redeemed», it follows that «5 * redeemed <= total».
- Dividing both nonnegative sides by 5 (dropping the remainder) gives «redeemed <= total / 5».`,
              RI_RULE,
            ],
          },
          {
            label: "e", heading: "«redeemed <= stamps»", key: ["F"],
            summary: "False: redeeming a drink can leave «stamps» smaller than «redeemed».",
            steps: [
              `Counterexample:
- Make «new PunchCard()», call «stamp()» 5 times, and call «redeem()» once.
- Now «redeemed = 1» and «stamps = 0», so «1 <= 0» is false.`,
              RI_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Which is the abstraction function? Choose its letter. Each triple gives «(total stamps ever earned, free drinks currently available, extra stamps toward the next free drink)», in that order:
- **A.** «(total, total / 5, stamps % 5)»
- **B.** «(total, stamps / 5, stamps)»
- **C.** «(stamps, stamps / 5, stamps % 5)»
- **D.** «(total, stamps / 5, stamps % 5)»`,
        boxes: [{ label: "AF(this) = option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«AF(this)»", key: ["D"],
            summary: "D: «total» tracks all stamps ever earned, «stamps / 5» counts unredeemed free drinks, and «stamps % 5» gives the 0 to 4 leftover stamps.",
            steps: [
              `Check on a single sequence: 12 calls to «stamp()» followed by 1 call to «redeem()».
- The fields are «total = 12», «stamps = 7», «redeemed = 1».
- The abstract value must be «(12, 1, 2)»: 12 total stamps earned, 1 free drink left, 2 extra stamps toward the next.
  - A gives «(12, 2, 2)» (ignores the redeemed drink).
  - B gives «(12, 1, 7)» (extra stamps must be 0 to 4).
  - C gives «(7, 1, 2)» (drops the 5 redeemed stamps from total earned).
  - D gives «(12, 1, 2)».`,
              AF_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q5 */
  {
    id: "emock-q5", q: 5, title: "Subtyping: A Book Catalog", points: "32 points, 4 per box",
    listing: `Here is a class «Catalog», after the two exceptions it uses: «CatalogException», and its subclass «MissingBookException». Imports are not shown; every file has the ones it needs.

~~~
public class CatalogException extends Exception {}
public class MissingBookException extends CatalogException {}

/** A catalog of books. */
public class Catalog {
    /**
     * @requires author != null
     * @return a new list containing all titles by author, in any order
     * @throws CatalogException if the catalog cannot be reached
     */
    public List<String> titles(String author) throws CatalogException { ... }
    /**
     * @requires title != null and 0 < year
     * @modifies this
     * @effects adds title with publication year to this catalog
     */
    public void addBook(String title, int year) { ... }
    /** @return the number of books in this catalog */
    public int count() { ... }
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is the only method declared in «class DigitalCatalog extends Catalog». «DigitalCatalog» inherits «Catalog»'s other methods. Consider each row alone. Its «...» stands for a body with no error of its own, so only the lines shown can be at fault. For each row, choose:
- **Y** if «javac» accepts «DigitalCatalog»
- **N** if «javac» refuses it`,
        boxes: [{ label: "Compiles?", options: COMPILES }],
        items: [
          {
            label: "a", heading: "Row a", key: ["N"],
            prompt: `~~~
public Set<String> titles(String author) { ... }
~~~`,
            summary: "Refused: «Set<String>» is not a subtype of «List<String>».",
            steps: [
              `- Both «Set<String>» and «List<String>» extend «Collection<String>», but neither is a subtype of the other.
- An override's return type must be «List<String>» or a subtype of «List<String>».`,
              COMPILER_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["Y"],
            prompt: `~~~
public List<String> titles(String author)
        throws MissingBookException, IllegalStateException { ... }
~~~`,
            summary: "Accepted: «MissingBookException» is a subclass of «CatalogException», and «IllegalStateException» is unchecked.",
            steps: [
              `- An override may declare a subclass of a checked exception declared by the superclass method.
- «IllegalStateException» extends «RuntimeException» (unchecked), so «javac» allows declaring it on any override.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["Y"],
            prompt: `~~~
public LinkedList<String> titles(String author) { ... }
~~~`,
            summary: "Accepted: «LinkedList<String>» is a subtype of «List<String>», and the override declares fewer checked exceptions.",
            steps: [
              `- «LinkedList<String>» implements «List<String>», so returning it is a legal covariant return.
- Dropping «throws CatalogException» is allowed because an override may declare fewer checked exceptions.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "d", heading: "Row d", key: ["N"],
            prompt: `~~~
public List<String> titles(String author)
        throws Exception { ... }
~~~`,
            summary: "Refused: «Exception» is a broader checked exception than «CatalogException».",
            steps: [
              `- A client of «Catalog» only has to catch or declare «CatalogException».
- Declaring «throws Exception» would allow other checked exceptions to escape unhandled.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "e", heading: "Row e", key: ["N"],
            prompt: `~~~
@Override
public void addBook(CharSequence title, int year) { ... }
~~~`,
            summary: "Refused: changing «String» to «CharSequence» overloads «addBook» rather than overriding it, so «@Override» is a compile error.",
            steps: [
              `- Java matches overrides by exact parameter types, not parameter supertypes.
- «addBook(CharSequence, int)» does not override «addBook(String, int)», so «javac» rejects «@Override».`,
              COMPILER_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Each row is the only method declared in «class DigitalCatalog extends Catalog». Inherited methods keep «Catalog»'s specifications. Every row compiles. Consider each row alone, and judge it by its specification.

A specification promises nothing about a call that breaks its «@requires». «DigitalCatalog» is a behavioral subtype of «Catalog» if, on every call that meets «Catalog»'s «@requires», «DigitalCatalog»'s specification promises everything «Catalog»'s does. For each row, choose:
- **Y** if «DigitalCatalog» is a behavioral subtype of «Catalog»
- **N** if it is not`,
        boxes: [{ label: "Subtype?", options: SUBTYPE }],
        items: [
          {
            label: "f", heading: "Row f", key: ["Y"],
            prompt: `~~~
/**
 * @return a new ArrayList containing all titles by author in alphabetical order,
 *     or an empty list if author == null
 * @throws CatalogException if author != null and the catalog cannot be reached
 */
public ArrayList<String> titles(String author) throws CatalogException { ... }
~~~`,
            summary: "Yes: it weakens the precondition and strengthens the postcondition.",
            steps: [
              `- «Catalog» requires «author != null»; this version requires nothing.
- On every call with «author != null», returning a new «ArrayList» in alphabetical order (or throwing «CatalogException» if unreachable) satisfies "a new list containing all titles by author, in any order".`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "g", heading: "Row g", key: ["N"],
            prompt: `~~~
/**
 * @requires author != null and !author.isEmpty()
 * @return a new list containing all titles by author, in any order
 * @throws CatalogException if the catalog cannot be reached
 */
public List<String> titles(String author) throws CatalogException { ... }
~~~`,
            summary: "No: it strengthens the precondition by rejecting the empty string.",
            steps: [
              `- «Catalog» allows calling «titles("")».
- This version's «@requires» forbids «author.isEmpty()», so it promises nothing on «titles("")», breaking «Catalog»'s promise.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "h", heading: "Row h", key: ["N"],
            prompt: `~~~
/**
 * @requires author != null
 * @return a new list containing all titles by author, in any order
 * @throws CatalogException if the catalog cannot be reached or
 *     author has no titles in this catalog
 */
public List<String> titles(String author) throws CatalogException { ... }
~~~`,
            summary: "No: when the catalog can be reached and an author has no titles, «Catalog» promises an empty list, not a «CatalogException».",
            steps: [
              `- Even though the Java signature is identical, this specification throws «CatalogException» in a new case where «Catalog» promised a normal return (an empty list).
- Throwing where the supertype promised a return weakens the postcondition and breaks behavioral subtyping.`,
              SUBTYPE_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q6 */
  {
    id: "emock-q6", q: 6, title: "One Change, One Click: A Classroom Poll", points: "40 points, 5 per box",
    rawListingPrefix: POLL_SKETCH,
    listing: `In this web app, a click casts one vote for a topic and shows its new vote count. Code not shown sends its page, which has a box whose id is «topic» and a button whose id is «vote». The button is in no form.

~~~listing poll.js
// show (not shown) displays its argument on the page.
// response.ok is true for a status from 200 to 299.
async function castVote() {
  const topic = document.getElementById("topic").value;
  if (topic === "") { show("pick a topic"); return; }
  const fields = new URLSearchParams();
  fields.append("topic", topic);
  const response = await fetch("/api/votes", {method: "POST", body: fields});
  await display(response);
}
async function display(response) {
  const data = await response.json();
  if (response.ok) { show(data.votes); }
  else { show(data.error); }
}
document.getElementById("vote").onclick = castVote;
~~~

~~~listing PollServer.java
// counts (not shown) maps each known topic to its vote count (Map<String, Integer>).
// readBody gives the request body. getPath() gives "/x" for "/x?a=1".
// parseForm turns "a=1&b=" into a map from "a" to "1" and "b" to "", and "" into an empty map.
private void handle(HttpExchange exchange) throws IOException {
    String method = exchange.getRequestMethod();
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/votes")) {
        sendText(exchange, 404, "text/plain", "Not Found");
    } else if (method.equals("POST")) {
        handleVote(exchange);
    } else {
        int total = counts.values().stream().mapToInt(Integer::intValue).sum();
        sendJson(exchange, 200, "{\\"total\\": " + total + "}");
    }
}
private void handleVote(HttpExchange exchange) throws IOException {
    String topic = parseForm(readBody(exchange)).get("topic");
    if (topic == null || !counts.containsKey(topic)) {
        sendJson(exchange, 400, "{\\"error\\": \\"unknown topic\\"}");
        return;
    }
    int next = counts.get(topic) + 1;
    counts.put(topic, next);
    sendJson(exchange, 200, "{\\"votes\\": " + next + "}");
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

The server's «counts» holds «{"java": 2, "js": 1}». A user loads the page, types «js» in the box, and clicks the button once. Each row is one change to the code, on its own. For each, choose what that click does:
- **A** if «js» is incremented to 2 on the server, and the page shows 2
- **B** if «js» is incremented to 2 on the server, and the page does not show 2
- **C** if the click sends a request, and «js» is not incremented on the server
- **D** if the click sends no request`,
        boxes: [{ label: "One click", options: ABCD }],
        items: [
          {
            label: "a", heading: "«poll.js», line 7 has «\"choice\"» in place of «\"topic\"»", key: ["C"],
            summary: "C. The click sends a POST request with «choice=js», so the server reads «topic» as «null» and responds 400 without incrementing «js».",
            steps: [
              `- Line 8 sends «POST /api/votes» with body «choice=js».
- Line 17 of «PollServer.java» looks up «"topic"», gets «null», and line 19 sends 400 and returns before line 23.`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text).",
            ],
          },
          {
            label: "b", heading: "«poll.js», line 8 has no «await»", key: ["B"],
            summary: "B. «fetch» still sends the POST request immediately (so «js» becomes 2), but «response» is a Promise, so «display» fails instead of showing 2.",
            steps: [
              `- Calling «fetch(...)» starts the HTTP POST request even without «await», so the server receives «topic=js» and increments «js» to 2.
- Without «await», «response» is a «Promise», not a «Response» object.
- In «display», «response.json()» fails because a Promise has no «json» method, so «show(2)» never runs.`,
              "See [What fetch returns](L/lecture12-js/notes.html#what-fetch-returns).",
            ],
          },
          {
            label: "c", heading: "«PollServer.java», line 24 has «201» in place of «200»", key: ["A"],
            summary: "A. «response.ok» is true for every status from 200 to 299, 201 included.",
            steps: [
              `- Line 23 increments «js» to 2, and line 24 sends 201 with «{"votes": 2}».
- «response.ok» is true for 201, so line 13 of «poll.js» calls «show(data.votes)», displaying 2.`,
              "See [Version numbers](L/lecture22-upgrading/notes.html#version-numbers).",
            ],
          },
          {
            label: "d", heading: "«poll.js», line 16 has «castVote()» in place of «castVote»", key: ["D"],
            summary: "D. Line 16 calls «castVote()» when the page loads (while the box is empty) and assigns the returned Promise to «onclick», not a function.",
            steps: [
              `- When the script runs on page load, «castVote()» executes immediately while «topic» is «""», so line 5 returns before sending any request.
- «castVote» is «async», so it returns a Promise; assigning that Promise to «onclick» gives the button no click handler, so clicking later sends no request.`,
              "See [Posting](L/lecture12-js/notes.html#posting), on why attaching a button handler has no parentheses.",
            ],
          },
          {
            label: "e", heading: "«poll.js», line 9 has no «await»", key: ["A"],
            summary: "A. «display(response)» still runs with the awaited response and shows 2; «castVote» simply stops waiting for «display» to finish.",
            steps: [
              `- Line 8 still awaits «fetch», so the server increments «js» to 2 and «response» is a real «Response».
- Calling «display(response)» without «await» still runs «display», which awaits «response.json()» and calls «show(2)».
- There is no code after line 9 in «castVote», so dropping «await» on line 9 changes nothing observable.`,
              "See [One thing at a time](L/lecture12-js/notes.html#one-thing-at-a-time).",
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now the code is as printed, with no change, and «counts» holds «{"java": 2, "js": 1}». Each request below is sent to the server. For each, choose the status of the response: 200, 400, or 404. A status may be the answer to more than one row, or to none.`,
        boxes: [{ label: "Status", options: STATUS }],
        items: [
          {
            label: "f", heading: "«POST /api/votes?topic=js», with an empty body", key: ["400"],
            summary: "400. «handleVote» reads the request body, not the URL query string.",
            steps: [
              `- «getPath()» strips «?topic=js» and gives «"/api/votes"», and the method is POST, so «handleVote» runs.
- Line 17 parses the empty body, gets «topic == null», and line 19 sends 400.`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text).",
            ],
          },
          {
            label: "g", heading: "«POST /api/votes/js», with body «topic=js»", key: ["404"],
            summary: "404. The path is «/api/votes/js», not «/api/votes».",
            steps: [
              `- Line 7 checks «!path.equals("/api/votes")», which is true for «"/api/votes/js"».
- Line 8 sends 404 Not Found without calling «handleVote».`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text).",
            ],
          },
          {
            label: "h", heading: "«GET /api/votes?topic=unknown»", key: ["200"],
            summary: "200. «getPath()» matches «/api/votes», and GET goes to the «else» branch without reading «topic».",
            steps: [
              `- «getPath()» returns «"/api/votes"», ignoring the query string.
- Because the method is GET (not POST), lines 12–13 send 200 with «{"total": 3}».`,
              "See [GET asks, POST changes](L/lecture09-web/notes.html#get-asks-post-changes).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q7 */
  {
    id: "emock-q7", q: 7, title: "Test Coverage: Last Index", points: "32 points, 2 per box",
    listing: `Here is a method, with its specification in Javadoc comments. Its code has one mistake. Don't fix it.

~~~
/**
 * Returns the last index where target appears in a, or -1 if absent.
 *
 * @param a the array to search; must be non-null
 * @return the largest index i with a[i] == target, or -1 if no such index exists
 */
static int lastIndexOf(int[] a, int target) {
    for (int i = a.length - 1; i > 0; i--) {
        if (a[i] == target) {
            return i;
        }
    }
    return -1;
}
~~~`,
    parts: [{
      intro: `Each row lists arrays. For each array «a» in a row, one test calls «lastIndexOf(a, 5)» (with «target = 5») and checks the result against the specification. Count the whole «for» line, «i--» included, as one statement. For each row, answer each question about its tests:
- **Y** for yes
- **N** for no`,
      boxes: COV_BOXES,
      items: [
        {
          label: "a", heading: "«{5}»", key: ["N", "N", "N", "Y"],
          summary: "Its single test catches the bug without ever entering the loop body.",
          steps: [
            `Statement coverage: no.
- «i» starts at «1 - 1 = 0», so «0 > 0» is false at once. Neither the «if» nor «return i» runs.`,
            `Branch coverage: no.
- The loop condition is never true, and the «if» never runs.`,
            `Loop coverage: no.
- The body runs 0 times; no test runs it once or more than once.`,
            `Some test fails: yes.
- The specification asks for «0» (since «a[0] == 5»), but the method returns «-1».`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "b", heading: "«{}», «{1, 5}»", key: ["Y", "N", "N", "N"],
          summary: "Every statement runs, but the «if» condition is never false and no test runs the body more than once.",
          steps: [
            `Statement coverage: yes.
- «{}» runs the «for» line and «return -1».
- «{1, 5}» enters the body with «i = 1», finds «a[1] == 5», and runs «return i».`,
            `Branch coverage: no.
- The «if» runs only once (on «{1, 5}»), where its condition is true; its false branch never runs.`,
            `Loop coverage: no.
- «{}» runs the body 0 times and «{1, 5}» runs it once; no test runs it more than once.`,
            `Some test fails: no.
- «{}» returns «-1» (correct) and «{1, 5}» returns «1» (correct).`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "c", heading: "«{2}», «{1, 5}», «{5, 5, 2}»", key: ["Y", "Y", "Y", "N"],
          summary: "It achieves statement, branch, and loop coverage, yet every test passes.",
          steps: [
            `Statement coverage: yes.
- «{2}» runs the «for» line and «return -1»; «{1, 5}» runs the «if» and «return i».`,
            `Branch coverage: yes.
- Loop condition is true on «{1, 5}» and false on «{2}».
- «if» condition is true on «{1, 5}» and false on «{5, 5, 2}» at «i = 2».`,
            `Loop coverage: yes.
- Body runs 0 times on «{2}», 1 time on «{1, 5}», and 2 times on «{5, 5, 2}» («i = 2», then «i = 1»).`,
            `Some test fails: no.
- The bug only appears when 5 occurs at index 0 and nowhere else. On «{5, 5, 2}», the largest index of 5 is 1, which the method finds and returns; «{2}» gives «-1» and «{1, 5}» gives «1».`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "d", heading: "«{5, 2}», «{2, 5}»", key: ["Y", "Y", "N", "Y"],
          summary: "It reaches statement and branch coverage and catches the bug, but every test runs the loop body exactly once.",
          steps: [
            `Statement coverage: yes.
- «{5, 2}» runs «for», «if», and «return -1». «{2, 5}» runs «return i».`,
            `Branch coverage: yes.
- Loop condition is true at «i = 1» and false at «i = 0» on «{5, 2}».
- «if» condition is false on «{5, 2}» and true on «{2, 5}».`,
            `Loop coverage: no.
- Both arrays have length 2, so each test runs the loop body once; neither runs it 0 times nor more than once.`,
            `Some test fails: yes.
- On «{5, 2}», the specification asks for «0», but the loop stops before «i = 0» and returns «-1».`,
            COVERAGE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q8 */
  {
    id: "emock-q8", q: 8, title: "Generics: Refused, Throws, or Runs?", points: "36 points, 6 per box",
    listing: `A class has «import java.util.*;» and these two methods:

~~~
static <T> void moveAll(List<T> from, List<T> to) { to.addAll(from); }
static <T> void drain(List<T> from, List<? super T> to) { to.addAll(from); }
~~~

A method of the class starts with these three lines:

~~~
List<String> words = new ArrayList<>(List.of("hi", "bye"));
List<CharSequence> seqs = new ArrayList<>();
List<Object> bag = new ArrayList<>();
~~~

«String» and «StringBuilder» are both Java subtypes of «CharSequence», and «CharSequence» is a Java subtype of «Object».`,
    parts: [{
      intro: `Each row is the rest of that method: its lines come right after the three above, and no other row's lines are there. For each row, choose:
- **A** if «javac» refuses the method
- **B** if it compiles, and throws an exception when it runs
- **C** if it compiles, and runs with no exception`,
      boxes: [{ label: "Answer", options: REFUSED_THROWS_RUNS }],
      items: [
        {
          label: "a", heading: "Row a", key: ["B"],
          prompt: `~~~
String[] arr = {"hi"};
CharSequence[] cs = arr;
cs[0] = new StringBuilder("x");
~~~`,
          summary: "B. Arrays are covariant so all three lines compile, but storing a «StringBuilder» in a «String[]» throws «ArrayStoreException» at runtime.",
          steps: [
            `- «String[]» is accepted as «CharSequence[]», and «javac» allows storing any «CharSequence» into a «CharSequence[]».
- At runtime, «cs» refers to the «String[]» array, which rejects the «StringBuilder» with «ArrayStoreException».`,
            "The rule: Lecture 17's [Arrays took the other answer](L/lecture17-generics/notes.html#arrays-took-the-other-answer).",
          ],
        },
        {
          label: "b", heading: "Row b", key: ["A"],
          prompt: `~~~
moveAll(words, seqs);
~~~`,
          summary: "A. No single «T» matches both «List<String>» and «List<CharSequence>».",
          steps: [
            `- «T = String» requires «seqs» to be «List<String>», which it is not.
- «T = CharSequence» requires «words» to be «List<CharSequence>», which it is not (generics are invariant).`,
            "The rule: Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).",
          ],
        },
        {
          label: "c", heading: "Row c", key: ["C"],
          prompt: `~~~
drain(words, seqs);
~~~`,
          summary: "C. «T = String» fits both parameters and runs cleanly.",
          steps: [
            `- «words» is a «List<String>» («List<T>»).
- «seqs» is a «List<CharSequence>», and «CharSequence» is a supertype of «String», so it fits «List<? super String>».
- Both strings are added to «seqs» with no exception.`,
            WILDCARD_RULE,
          ],
        },
        {
          label: "d", heading: "Row d", key: ["A"],
          prompt: `~~~
List<CharSequence> cs = words;
cs.add(new StringBuilder("x"));
~~~`,
          summary: "A. «javac» refuses the first line because «List<String>» is not a subtype of «List<CharSequence>».",
          steps: [
            `- Generic type arguments must match exactly on a plain «List<...>» assignment.
- Refusing the assignment prevents putting a «StringBuilder» into «words».`,
            "The rule: Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).",
          ],
        },
        {
          label: "e", heading: "Row e", key: ["C"],
          prompt: `~~~
drain(words, bag);
CharSequence c = (CharSequence) bag.get(0);
~~~`,
          summary: "C. «T = String» compiles «drain», and the cast succeeds because element 0 is a «String» (which is a «CharSequence»).",
          steps: [
            `- With «T = String», «bag» («List<Object>») fits «List<? super String>».
- «bag.get(0)» has static type «Object», so «javac» accepts the cast to «CharSequence».
- At runtime, element 0 is «"hi"», which is a «String» and therefore a «CharSequence».`,
            WILDCARD_RULE,
          ],
        },
        {
          label: "f", heading: "Row f", key: ["B"],
          prompt: `~~~
seqs.add(new StringBuilder("x"));
String s = (String) seqs.get(0);
~~~`,
          summary: "B. Both lines compile, and the cast throws «ClassCastException» at runtime.",
          steps: [
            `- «StringBuilder» is a «CharSequence», so «seqs.add(...)» compiles.
- «seqs.get(0)» has static type «CharSequence», and «javac» accepts downcasting «CharSequence» to «String».
- At runtime, the object is a «StringBuilder», not a «String», so the cast throws «ClassCastException».`,
            "The rule: Lecture 17's [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q9 */
  {
    id: "emock-q9", q: 9, title: "Wrappers: A Key-Value Vault", points: "36 points, 3 per box",
    listing: `A wrapper is an object that holds another object in a field, and does its work by calling that object's methods. Three kinds of wrapper:
- An **adapter** gives the wrapped object an interface its class lacks.
- A **decorator** keeps the wrapped object's interface and changes what a call does.
- A **proxy** keeps the wrapped object's interface and controls access to that object: when it is made, or which callers may use it.

A decorator and a proxy can overlap. A wrapper that controls access is a proxy, even where it also changes what a call does.

Each class below implements «Vault». Some hold a «KeyMap», which comes from a library that cannot be changed. «MemVault» is a class that satisfies «Vault»'s specification; «new MemVault()» always succeeds, and makes an empty vault.

~~~
interface Vault {
    /** @requires key != null and value != null
     *  @modifies this
     *  @effects stores value under key; may also print
     *  @throws IllegalStateException if key is already stored,
     *      and leaves the vault unchanged */
    void store(String key, String value);
}
interface KeyMap {
    /** @requires key != null and value != null
     *  @modifies this
     *  @effects if key is not present, stores value under key and returns true;
     *      otherwise leaves the map unchanged and returns false */
    boolean putIfNew(String key, String value);
}
~~~`,
    parts: [{
      intro: `Each row gives the fields a class holds and the body of its «store(String key, String value)». Except for the explicitly «null» «inner» in row a, all fields hold non-null objects, and the wrapped «KeyMap» objects do not implement «Vault». Every «Vault» and «KeyMap» a class holds satisfies its interface's specification. «User» is an interface with one method, «boolean isAdmin()», which returns normally without changing state and returns false for some users.

A class satisfies «Vault»'s specification if, on every call with non-null arguments, storing a new key stores it and returns (possibly printing), and storing a key that is already stored throws «IllegalStateException» without changing the vault. For each row, choose:
- under **Pattern**: **A** for an adapter, **D** for a decorator, or **P** for a proxy. A wrapper that controls access is **P**, even where it also changes what a call does.
- under **Satisfies?**: **Y** if the class satisfies «Vault»'s specification, or **N** if it does not`,
      boxes: [
        { label: "Pattern", options: WRAPPER },
        { label: "Satisfies?", options: YN },
      ],
      items: [
        {
          label: "a", heading: "Holds «Vault inner», which starts as «null»", key: ["P", "Y"],
          prompt: `~~~
if (inner == null) { inner = new MemVault(); }
inner.store(key, value);
~~~`,
          summary: "A proxy that satisfies the specification: it delays creating «MemVault» until the first call and reuses it thereafter.",
          steps: [
            `- It holds a «Vault» and implements «Vault», controlling when the wrapped vault is created (lazy initialization): that is a proxy.
- Because it creates «new MemVault()» only once (when «inner == null») and delegates every call to that same instance, storing a key twice throws «IllegalStateException» as required.`,
            "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book).",
          ],
        },
        {
          label: "b", heading: "Holds «KeyMap map»", key: ["A", "Y"],
          prompt: `~~~
if (!map.putIfNew(key, value)) { throw new IllegalStateException(); }
~~~`,
          summary: "An adapter that satisfies the specification.",
          steps: [
            `- It wraps a «KeyMap» (which lacks «store») to implement «Vault»: that is an adapter.
- When «key» is new, «putIfNew» stores it and returns true; when «key» is already present, «putIfNew» leaves the map unchanged and returns false, and the wrapper throws «IllegalStateException».`,
            "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue).",
          ],
        },
        {
          label: "c", heading: "Holds «Vault inner» and «User caller»", key: ["P", "N"],
          prompt: `~~~
if (!caller.isAdmin()) { throw new IllegalStateException(); }
inner.store(key, value);
~~~`,
          summary: "A proxy that does not satisfy the specification: it rejects non-admin callers even for a brand-new key.",
          steps: [
            `- It keeps the «Vault» interface and decides which callers may reach «inner»: that is a proxy.
- For a non-admin caller storing a new key, it throws «IllegalStateException» instead of storing the key, breaking «Vault»'s «@effects».`,
            "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book).",
          ],
        },
        {
          label: "d", heading: "Holds «Vault inner» and «User caller»", key: ["D", "Y"],
          prompt: `~~~
inner.store(key, value);
if (caller.isAdmin()) { System.out.println(key); }
~~~`,
          summary: "A decorator that satisfies the specification: the «if» only decides whether to print, never whether «inner.store» is called.",
          steps: [
            `- It holds a «Vault» and implements «Vault», passing every call by every caller to «inner» and conditionally logging: because it does not control access to «inner», it is a decorator, not a proxy.
- «Vault»'s «@effects» allows printing ("may also print"), and duplicate keys still throw «IllegalStateException» from «inner.store» before printing.`,
            "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue).",
          ],
        },
        {
          label: "e", heading: "Holds «Vault inner»", key: ["D", "N"],
          prompt: `~~~
try { inner.store(key, value); }
catch (IllegalStateException e) { }
~~~`,
          summary: "A decorator that does not satisfy the specification: it swallows «IllegalStateException» on duplicate keys.",
          steps: [
            `- It wraps a «Vault» with the same interface and changes what a duplicate call does (no access control): that is a decorator.
- Catching and ignoring «IllegalStateException» breaks «Vault»'s «@throws» promise.`,
            "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue).",
          ],
        },
        {
          label: "f", heading: "Holds «KeyMap map»", key: ["A", "N"],
          prompt: `~~~
map.putIfNew(key, value);
~~~`,
          summary: "An adapter that does not satisfy the specification: it ignores the «false» return value on duplicate keys.",
          steps: [
            `- It wraps a «KeyMap» to give it «Vault»'s interface: that is an adapter.
- When «key» is already stored, «putIfNew» returns false and this method returns normally instead of throwing «IllegalStateException».`,
            "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q10 */
  {
    id: "emock-q10", q: 10, title: "Generics: Vehicles in Lists", points: "36 points, 6 per box",
    listing: `Here are four classes, with their method bodies left out. A subclass has every method of the class it extends. Every list in this question is a «java.util.List», and every variable and element in it is non-null.

~~~
class Vehicle { }
class Car extends Vehicle {
    /** @return top speed in km/h */
    int maxSpeed() { ... }
}
class RaceCar extends Car { }
class Bike extends Vehicle { }
~~~

Part 1's method header:

~~~
static void inspect(Vehicle v, Car c, RaceCar r,
        List<? extends Car> src,
        List<? super Car> dst) {
~~~`,
    parts: [
      {
        intro: `**Part 1**

For each line, alone as the body of «inspect», choose:
- **Y** if «javac» accepts it
- **N** if «javac» refuses it`,
        boxes: [{ label: "Accepted?", options: ACCEPTED }],
        items: [
          {
            label: "a", heading: "«src.add(r);»", key: ["N"],
            summary: "Refused: through a «List<? extends Car>», «add» rejects every non-null element, even a «RaceCar».",
            steps: [
              `- «src» could hold a list of some subclass of «RaceCar» (or a sibling subclass of «Car» that is not «RaceCar»).
- Because «javac» does not know which specific subtype «src» holds, it refuses «src.add(r)».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "b", heading: "«dst.add(c);»", key: ["Y"],
            summary: "Accepted: «dst» holds «Car» or a supertype of «Car», and every such list accepts a «Car».",
            steps: [
              `- «dst» may be a «List<Car>», «List<Vehicle>», or «List<Object>».
- A «Car» belongs in every one of them.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "c", heading: "«Vehicle x = src.get(0);»", key: ["Y"],
            summary: "Accepted: «src.get(0)» returns a «Car», which fits in a «Vehicle» variable.",
            steps: [
              `- Every element of «List<? extends Car>» is at least a «Car», and every «Car» is a «Vehicle».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "d", heading: "«Car x = dst.get(0);»", key: ["N"],
            summary: "Refused: «dst» may be a «List<Vehicle>» that already holds a «Bike».",
            steps: [
              `- «dst» has type «List<? super Car>», so it may refer to a «List<Vehicle>» or «List<Object>» containing elements that are not «Car»s (such as a «Bike»).
- Through «List<? super Car>», «get» returns only «Object», which does not fit in a «Car» variable without a cast.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "e", heading: "«dst.add(v);»", key: ["N"],
            summary: "Refused: «dst» may be a «List<Car>», and «v» may refer to a «Bike».",
            steps: [
              `- «List<? super Car>» only accepts «Car» and its subtypes.
- «v» has static type «Vehicle», which might be a «Bike», not a «Car».`,
              WILDCARD_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

A client has a «List<RaceCar>» named «racers», a «List<Vehicle>» named «fleet», and a «List<Car>» named «cars», and writes both lines:

~~~
copyFast(racers, fleet, 200);
copyFast(racers, cars, 200);
~~~

Here is «copyFast», with its signature left out. Its body (the same under every option):

~~~
SIGNATURE {
    for (int i = 0; i < from.size(); i++) {
        if (from.get(i).maxSpeed() > limit) {
            to.add(from.get(i));
        }
    }
}
~~~

The options:
- **A.** «static <T extends Car> void copyFast(List<T> from, List<T> to, int limit)»
- **B.** «static void copyFast(List<? extends Car> from, List<? super Car> to, int limit)»
- **C.** «static void copyFast(List<? extends Vehicle> from, List<? super Vehicle> to, int limit)»
- **D.** «static void copyFast(List<? extends Car> from, List<? super RaceCar> to, int limit)»

Which signature makes «javac» accept the method and both client calls? Exactly one does.`,
        boxes: [{ label: "Option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«copyFast»'s signature", key: ["B"],
            summary: "B: «List<? extends Car>» lets the body call «maxSpeed()» and read a «Car», and «List<? super Car>» lets it add that «Car» while accepting both «List<Vehicle>» and «List<Car>».",
            steps: [
              `Why B works:
- In the body, «from.get(i)» is a «Car», so «.maxSpeed()» compiles and «to.add(...)» accepts a «Car» into «List<? super Car>».
- For «copyFast(racers, fleet, 200)», «List<RaceCar>» fits «List<? extends Car>» and «List<Vehicle>» fits «List<? super Car>».
- For «copyFast(racers, cars, 200)», «List<Car>» also fits «List<? super Car>».`,
              `Why each other option fails:
- A: refuses «copyFast(racers, fleet, 200)» because no single «T extends Car» matches both «List<RaceCar>» and «List<Vehicle>».
- C: refuses the body because «Vehicle» has no «maxSpeed()» method.
- D: accepts both client calls, but refuses the body: «from.get(i)» has static type «Car», and «List<? super RaceCar>» only accepts «RaceCar» (it could be a «List<RaceCar>»).`,
              "The rules: Lecture 17's [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less) and [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q11 */
  {
    id: "emock-q11", q: 11, title: "Equality and Hash Codes: A Fraction", points: "36 points, 6 per box",
    listing: `A final class «Fraction» is an immutable rational number. Here are its fields, its abstraction function, and its constructor. Fractions are not reduced in the constructor: «new Fraction(2, 4)» keeps «num = 2» and «den = 4».

~~~
private final int num;
private final int den; // RI: 0 < den
// AF(this) = the exact rational quotient of num divided by den

/** @requires 0 < den
 *  @effects makes the rational number num / den */
public Fraction(int num, int den) { this.num = num; this.den = den; }
~~~

A good «equals» for «Fraction» returns «true» exactly when its argument is a «Fraction» that stands for the same rational number as «this». «Math.abs(a)» is the absolute value of «a». You may assume no arithmetic here ever overflows. All «/» and «%» below are Java integer division and remainder (which truncate toward 0: «-3 / 2» is -1 and «-3 % 2» is -1).

Part 1's «equals» template:

~~~
@Override
public boolean equals(Object o) {
    if (!(o instanceof Fraction)) return false;
    Fraction f = (Fraction) o;
    // The row's lines go here.
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row proposes the lines that replace the comment in «equals». Consider each row on its own, and choose:
- **T** if it makes a good «equals»
- **F** if not`,
        boxes: [{ label: "Good equals?", options: GOOD_EQUALS }],
        items: [
          {
            label: "a", heading: "Row a", key: ["T"],
            prompt: `~~~
return num * f.den == f.num * den;
~~~`,
            summary: "True: because both denominators are positive and multiplication does not overflow, cross-multiplication is exact.",
            steps: [
              `- With «0 < den» and «0 < f.den», the rational numbers «num / den» and «f.num / f.den» are equal if and only if «num * f.den == f.num * den».
- This handles equivalent unreduced fractions like «1/2» and «2/4», negative fractions like «-1/2» and «-2/4», and zero fractions like «0/3» and «0/7».`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["F"],
            prompt: `~~~
return num / den == f.num / f.den;
~~~`,
            summary: "False: integer division drops the fractional part, calling unequal fractions equal.",
            steps: [
              `Counterexample:
- «new Fraction(1, 2)» and «new Fraction(1, 3)» stand for different rational numbers.
- Both «1 / 2» and «1 / 3» evaluate to «0», so this method returns «true».`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["F"],
            prompt: `~~~
return num * f.den == f.num * den
    && num % den == f.num % f.den;
~~~`,
            summary: "False: the second conjunct checks remainders, which differ for equivalent fractions with different denominators.",
            steps: [
              `Counterexample:
- «new Fraction(1, 2)» and «new Fraction(2, 4)» stand for the same rational number (1/2).
- «1 * 4 == 2 * 2» is true, but «1 % 2» is 1 while «2 % 4» is 2, so this method returns «false».`,
              EQ_VALUE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now suppose «Fraction» has a good «equals». Each row proposes the whole body of its «hashCode()». Consider each row on its own, and choose:
- **Y** if two equal «Fraction» objects always have equal hash codes
- **N** if two equal «Fraction» objects can have different hash codes

Unequal «Fraction» objects may share a hash code.`,
        boxes: [{ label: "Equal hash codes?", options: EQUAL_HASH }],
        items: [
          {
            label: "d", heading: "Row d", key: ["Y"],
            prompt: `~~~
return num / den;
~~~`,
            summary: "Yes: the truncated integer quotient depends only on the rational value «num / den», not on how it is scaled.",
            steps: [
              `- If «a / b» and «c / d» are the same rational number (with «b > 0, d > 0»), their exact real quotient is identical, so truncating toward 0 produces the exact same «int».
- Unequal fractions like «1/2» and «1/3» share hash code 0, which the contract allows.`,
              HASH_RULE,
            ],
          },
          {
            label: "e", heading: "Row e", key: ["N"],
            prompt: `~~~
if (num == 0) { return 0; }
return num % den;
~~~`,
            summary: "No: scaling both «num» and «den» scales the remainder too.",
            steps: [
              `Counterexample:
- «new Fraction(1, 2)» and «new Fraction(2, 4)» are equal.
- «1 % 2» is 1, while «2 % 4» is 2, so equal fractions get different hash codes.`,
              HASH_RULE,
            ],
          },
          {
            label: "f", heading: "Row f", key: ["Y"],
            prompt: `~~~
return Math.abs(num) / den;
~~~`,
            summary: "Yes: «Math.abs(num) / den» is the integer part of «|num / den|», which depends only on the rational value.",
            steps: [
              `- Since «0 < den», «Math.abs(num) / den» equals «floor(|num / den|)» for the exact rational quotient.
- Two equal «Fraction»s have the same exact rational value, hence the same absolute value and the same integer part.`,
              HASH_RULE,
            ],
          },
        ],
      },
    ],
  },
];

export const EXTRA_MOCK: Exam = {
  name: "Extra mock final 1",
  about: "A new mock final (11 questions, 98 boxes, 389 points) matched to the 26au mock final and practice problems, with fresh code in every question.",
  solution: "the worked answer",
  submit: "exam",
  minutes: 110,
  links: [],
  pages: PAGES,
};
