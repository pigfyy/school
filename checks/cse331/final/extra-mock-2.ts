// A second new mock final (extra mock final 2) matched to the official 26au mock final (mock.ts) and the ten official
// practice units: 11 questions, 72 items, 98 boxes, 389 points, timed for 110 minutes. Its domains, classes and code
// are fresh: none comes from mock.ts or extra-mock.ts.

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
const INVARIANCE_RULE = "The rule: Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).";
const CAST_RULE = "The rule: Lecture 17's [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).";
const EQ_VALUE_RULE = "The definition: Lecture 16 on [equality of abstract values](L/lecture16-equality/notes.html#equal-means-the-same-abstract-value).";
const HASH_RULE = "The rule: Lecture 16 on [«equals» and «hashCode»](L/lecture16-equality/notes.html#the-override-and-the-hash-code).";
const ADAPTER_SEE = "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue).";
const DECORATOR_SEE = "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue).";
const PROXY_SEE = "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book).";

const TASKS_SKETCH = `<figure class="ui-sketch" aria-label="The task board page before any click">
  <div class="ui-sketch-col"><div class="ui-sketch-input"></div><div class="ui-sketch-cap">the box, id <code>title</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-btn">Add</div><div class="ui-sketch-cap">the button, id <code>add</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-out"></div><div class="ui-sketch-cap">where <code>show</code> displays its argument</div></div>
</figure>`;

const PAGES: ExamPage[] = [
  /* ---------------------------------------------------------------- Q1 */
  {
    id: "emock2-q1", q: 1, title: "Hoare Triples: Loops and State", points: "35 points, 5 per box",
    parts: [{
      work: true,
      intro: `Each row is a Hoare triple. «i», «n», «s», and «c» have type «int». You may assume no arithmetic here ever overflows. For a nonnegative «int» «i», «i % 2» is 0 exactly when «i» is even.

Look only at the runs of a triple's code that start with its first claim true and that come to an end. The triple is valid if every one of those runs ends with its last claim true.

For each triple, choose:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: VALID }],
      items: [
        {
          label: "a", heading: "Triple a", key: ["T"],
          prompt: `~~~
{{ 0 < n and n < 1 }}
int i = 0;
while (i < n) { i = i + 1; }
{{ i = 7 }}
~~~`,
          summary: "Valid: no state makes the first claim true, so there is no run to check.",
          steps: [
            `- «n» is an «int», and no integer is both greater than 0 and less than 1.
- So no run starts with the first claim true.
- A valid triple asks something only of those runs. There are none, so nothing has to reach «i = 7».`,
            "Over the real numbers, «n = 0.5» would make the first claim true; for «int»s it is always false, like the precondition «false».",
            TRIPLE_RULE,
          ],
        },
        {
          label: "b", heading: "Triple b", key: ["F"],
          prompt: `~~~
{{ true }}
int s = 0;
int i = 0;
while (i < n) { s = s + 2; i = i + 1; }
{{ s = 2 * n }}
~~~`,
          summary: "Not valid: when «n» is negative, the loop ends at once with «s = 0», and «2 * n» is negative.",
          steps: [
            "- When «0 <= n», the body runs «n» times, each adding 2 to «s», so the run ends with «s = 2 * n».",
            `Counterexample: «n = -1».
- «0 < -1» is false, so the body never runs.
- The run ends with «s = 0», and «2 * n» is -2.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "c", heading: "Triple c", key: ["T"],
          prompt: `~~~
{{ true }}
int i = 2 * n + 1;
while (i != 0) { i = i - 2; }
{{ false }}
~~~`,
          summary: "Valid: «i» starts odd and stays odd, so it is never 0, and no run ends.",
          steps: [
            `- «2 * n + 1» is odd for every integer «n», negative ones included.
- Each pass subtracts 2, so «i» stays odd.
- 0 is even, so «i != 0» never fails, and the loop runs forever.
- With no run that ends, nothing has to reach «false».`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "d", heading: "Triple d", key: ["T"],
          prompt: `~~~
{{ true }}
int c = 0;
int i = 0;
while (i < n) {
    if (i % 2 == 0) { c = c + 1; }
    i = i + 1;
}
{{ n <= 2 * c }}
~~~`,
          summary: "Valid: «c» counts the even numbers from 0 to «n - 1», and twice that count is at least «n».",
          steps: [
            `When «0 <= n».
- The body runs with «i» at 0, 1, …, «n - 1», and adds 1 to «c» for each even one.
- Every even «i» is followed by at most one odd one, so at least half of those «n» values are even: «n <= 2 * c».
- For example, «n = 3» counts 0 and 2, so «c = 2», and «3 <= 4».`,
            `When «n < 0».
- The body never runs, so «c = 0».
- «n <= 0» is true, since «n» is negative.`,
            "- Every run ends, since «i» counts up by 1 to «n» or the loop never starts.",
            TRIPLE_AND_END,
          ],
        },
        {
          label: "e", heading: "Triple e", key: ["F"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i != n) {
    if (n < 0) { n = -n; }
    i = i + 1;
}
{{ 0 < i }}
~~~`,
          summary: "Not valid: when «n = 0», the loop ends at once with «i = 0».",
          steps: [
            `- When «n» is negative, the first pass makes it positive, and «i» counts up to it, so the run ends with «0 < i».
- When «n» is positive, «i» counts up to it, so again the run ends with «0 < i».`,
            `Counterexample: «n = 0».
- «0 != 0» is false, so the body never runs.
- The run ends with «i = 0», and «0 < 0» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "f", heading: "Triple f", key: ["T"],
          prompt: `~~~
{{ 0 <= n }}
int i = 0;
while (i < n) { i = i + 3; }
{{ i < n + 3 }}
~~~`,
          summary: "Valid: the loop stops at the first multiple of 3 that is at least «n», which is less than «n + 3».",
          steps: [
            `- «i» takes the values 0, 3, 6, and so on, so the loop ends.
- When «n = 0», the body never runs, and «0 < 3».
- When «0 < n», the last pass started with «i < n» and added 3, so the run ends with «i < n + 3».`,
            `Without the first claim it would not be valid.
- With «n = -5», the body never runs, and «0 < -2» is false.`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "g", heading: "Triple g", key: ["F"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i * i != n) { i = i + 1; }
{{ false }}
~~~`,
          summary: "Not valid: when «n» is a perfect square, the loop ends, and no state makes «false» true.",
          steps: [
            `- When «n» is not a perfect square, «i * i != n» never fails, and the run never ends.
- That asks nothing, but every run that does end has to reach «false».`,
            `Counterexample: «n = 4».
- «i» is 0, then 1, then 2, and «2 * 2 != 4» is false.
- The run ends, in a state where «false» is false.`,
            TRIPLE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q2 */
  {
    id: "emock2-q2", q: 2, title: "Specification Strength", points: "36 points, 6 per box",
    listing: `Consider four possible specifications for a method «static void replace(List<String> list, String from, String to)». You may assume every non-null «list» is mutable (supports «set» with any non-null string) and every element of it is non-null. An element equals «from» when its «equals» returns true for «from». Matching refers to the elements of «list» at entry, and "first" means lowest index.

~~~
Spec A
  @requires list, from, and to are non-null
  @modifies list
  @effects replaces each element of list that equals from with to,
            and changes nothing else

Spec B
  @requires list, from, and to are non-null, and exactly one
            element of list equals from
  @modifies list
  @effects replaces each element of list that equals from with to,
            and changes nothing else

Spec C
  @requires list, from, and to are non-null, and at least one
            element of list equals from
  @modifies list
  @effects replaces each element of list that equals from with to,
            and changes nothing else

Spec D
  @requires list, from, and to are non-null
  @modifies list
  @effects replaces the first element of list that equals from
            with to, if there is one, and changes nothing else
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
          label: "a", heading: "A and B", key: ["S"],
          summary: "Stronger: A asks less than B and promises the same.",
          steps: [
            `A's precondition is weaker.
- Both ask for non-null arguments; B also asks that exactly one element equal «from».`,
            `The postconditions are the same.
- Both replace each element equal to «from» and change nothing else.`,
            `An implementation that shows it:
- One that replaces only the first element equal to «from» meets B and not A.
  - Where exactly one element equals «from», the first is the only one, so it does what B asks.
  - On «["x", "x"]» with «from» "x" and «to» "y", it leaves «["y", "x"]», and A asks for «["y", "y"]».`,
            STRENGTH,
          ],
        },
        {
          label: "b", heading: "A and C", key: ["S"],
          summary: "Stronger: A asks less than C and promises the same.",
          steps: [
            `A's precondition is weaker.
- Both ask for non-null arguments; C also asks that at least one element equal «from».`,
            `The postconditions are the same.
- Both replace each element equal to «from» and change nothing else.`,
            `An implementation that shows it:
- One that clears «list» when no element equals «from», and otherwise replaces each element equal to «from», meets C and not A.
  - Where some element equals «from», it does what C asks.
  - On «["z"]» with «from» "x", it leaves «[]», and A asks that «list» stay «["z"]».`,
            STRENGTH,
          ],
        },
        {
          label: "c", heading: "A and D", key: ["I"],
          summary: "Incomparable: they ask the same, and where two elements equal «from» each promises a result the other forbids.",
          steps: [
            `The preconditions are the same.
- Both ask for non-null arguments.`,
            `The postconditions disagree.
- Where at most one element equals «from», replacing each is replacing the first, so they agree.
- On «["x", "x"]» with «from» "x" and «to» "y", A allows only «["y", "y"]», and D allows only «["y", "x"]».`,
            `Two implementations that show it:
- One that replaces each element equal to «from» meets A and not D: on «["x", "x"]» it leaves «["y", "y"]».
- One that replaces only the first meets D and not A: on «["x", "x"]» it leaves «["y", "x"]».`,
            STRENGTH,
          ],
        },
        {
          label: "d", heading: "B and C", key: ["W"],
          summary: "Weaker: B asks more than C and promises the same on the calls B allows.",
          steps: [
            `C's precondition is weaker.
- B asks that exactly one element equal «from». Every such list has at least one, which is all C asks.
- C also allows lists where two or more elements equal «from».`,
            `The postconditions are the same.
- Both replace each element equal to «from» and change nothing else.`,
            `An implementation that shows it:
- One that replaces only the first element equal to «from» meets B and not C.
  - Where exactly one element equals «from», it does what B asks.
  - On «["x", "x"]» it leaves «["y", "x"]», and C asks for «["y", "y"]».`,
            STRENGTH,
          ],
        },
        {
          label: "e", heading: "B and D", key: ["W"],
          summary: "Weaker: B asks more than D and promises the same on the calls B allows.",
          steps: [
            `D's precondition is weaker.
- D asks for non-null arguments; B also asks that exactly one element equal «from».`,
            `The postconditions agree on the calls B allows.
- Where exactly one element equals «from», the first such element is the only one.
- So replacing the first is replacing each, and both allow one result.
- D promises something different only where two or more elements equal «from», which B's precondition rules out.`,
            `An implementation that shows it:
- One that replaces each element equal to «from» meets B and not D.
  - Where exactly one element equals «from», it does what B asks.
  - On «["x", "x"]» it leaves «["y", "y"]», and D asks for «["y", "x"]».`,
            STRENGTH,
          ],
        },
        {
          label: "f", heading: "C and D", key: ["I"],
          summary: "Incomparable: D asks less than C, but where two elements equal «from» each promises a result the other forbids.",
          steps: [
            `D's precondition is weaker.
- D asks for non-null arguments; C also asks that at least one element equal «from».
- So C cannot be stronger than D.`,
            `The postconditions disagree on the calls C allows.
- On «["x", "x"]» with «from» "x" and «to» "y", C allows only «["y", "y"]», and D allows only «["y", "x"]».
- So D allows a result C forbids, and D cannot be stronger than C either.`,
            `Two implementations that show it:
- One that replaces each element equal to «from» meets C and not D: on «["x", "x"]» it leaves «["y", "y"]».
- One that replaces only the first meets D and not C: on «["x", "x"]» it leaves «["y", "x"]».`,
            STRENGTH,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q3 */
  {
    id: "emock2-q3", q: 3, title: "Loop Checks: Last Element at Most Target", points: "34 points, 2 per box",
    listing: `Every variable here is an «int», except the array «a». You may assume no arithmetic here ever overflows.

For nonnegative integers, «/» drops the remainder: «7 / 2» is 3.

Write «n» for «a.length», and «k» for the answer «lastAtMost» must return: the largest index whose element is at most «target». So «0 <= k», «k <= n - 1», and for each index «j» of «a», «a[j] <= target» exactly when «j <= k».

«R» is short for «0 <= lo and lo <= hi and hi <= n - 1».

~~~
/**
 * @requires a != null, 1 <= a.length, a is in non-decreasing
 *     order, and a[0] <= target
 * @return the largest index k with a[k] <= target
 */
static int lastAtMost(int[] a, int target) {
    int lo = 0;
    int hi = a.length - 1;
    {{ P: lo = 0 and hi = n - 1 }}

    {{ Inv: I }}
    while (lo < hi) {
        int mid = lo + (hi - lo + 1) / 2;
        if (a[mid] <= target) {
            lo = mid;
        } else {
            hi = mid - 1;
        }
    }
    {{ Q: lo = k }}
    return lo;
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is a candidate loop invariant «I». Each uses «R», short for «0 <= lo and lo <= hi and hi <= n - 1». With «P» and «Q» the precondition and postcondition labeled in the code, and «b» the loop's condition, the rule for a while loop asks three checks of «I»:
- Check (1): «P» implies «I».
- Check (2): «{{ I and b }} body {{ I }}» is valid.
- Check (3): «I and not b» implies «Q».

Every check may use what the text above the code says about «a», «n», «target», and «k», since the loop changes none of them; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches. For each candidate «I», choose **Y** if the check passes or **N** if it fails.`,
        boxes: LOOP_BOXES,
        items: [
          {
            label: "a", heading: "Candidate a: «I» = «R and lo <= k and k <= hi and lo = 0»", key: ["Y", "N", "Y"],
            summary: "It is true at the start and strong enough at the exit, but a pass that finds an element at most «target» moves «lo» above 0.",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n - 1», and «1 <= n», so «R» and «lo = 0» hold.
- «0 <= k» and «k <= n - 1» give «lo <= k» and «k <= hi».`,
              `Check (2) fails.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- A pass that finds «a[mid] <= target» sets «lo» to «mid», and «lo < mid».
- A counterexample: «a» is «{1, 2}» and «target» is 5, so «n = 2» and «k = 1», with «lo = 0» and «hi = 1».
  - «I and b» is true: «lo <= k», «k <= hi», «lo = 0», and «0 < 1».
  - «mid» is «0 + 2 / 2», which is 1, and «a[1] <= 5», so the body sets «lo» to 1.
  - «I» fails: «lo» is 1, not 0.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «lo <= hi» and «not lo < hi» give «lo = hi».
- Then «lo <= k» and «k <= hi» give «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
          {
            label: "b", heading: "Candidate b: «I» = «R and hi = k»", key: ["N", "Y", "Y"],
            summary: "Each pass keeps it, and it gives «Q» at once, but it is false at the start of any call whose answer is not the last index.",
            steps: [
              `Check (1) fails.
- The check: «P» implies «I».
- «P» gives «hi = n - 1», but «k» is «n - 1» only when the last element is at most «target».
- A counterexample: «a» is «{1, 2}» and «target» is 1, so «n = 2» and «k = 0», with «lo = 0» and «hi = 1».
  - «P» is true.
  - «I» fails: «hi» is 1, not 0.`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo < mid» and «mid <= hi»: «mid» is «lo» plus half of «hi - lo + 1», rounded down, which is at least 1 and at most «hi - lo».
- «mid <= hi» and «hi = k», so «mid <= k», and «a[mid] <= target».
- So the body sets «lo» to «mid».
  - «0 <= lo < mid» and «mid <= hi», so «R» holds again.
  - «hi» does not change, so «hi = k» still holds.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «lo <= hi» and «not lo < hi» give «lo = hi», and «hi = k», so «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
          {
            label: "c", heading: "Candidate c: «I» = «R and a[lo] <= target and k <= hi»", key: ["Y", "Y", "Y"],
            summary: "It proves «{{ P }} while ... {{ Q }}» valid: all three checks pass. «a[lo] <= target» says the same as «lo <= k».",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n - 1», and «1 <= n», so «R» holds.
- «a[0] <= target» is in the «@requires», so «a[lo] <= target».
- «k <= n - 1», so «k <= hi».`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo < mid» and «mid <= hi»: «mid» is «lo» plus half of «hi - lo + 1», rounded down, which is at least 1 and at most «hi - lo».
- «0 <= lo» and «hi <= n - 1», so «mid» is an index of «a».
- If «a[mid] <= target», the body sets «lo» to «mid».
  - «0 <= mid <= hi», so «R» holds again.
  - «a[lo] <= target» now says «a[mid] <= target», which is true; «hi» does not change.
- If «a[mid] > target», then «k < mid», and the body sets «hi» to «mid - 1».
  - «lo <= mid - 1» and «mid - 1 < hi <= n - 1», so «R» holds again.
  - «k < mid», so «k <= mid - 1», which is «k <= hi»; «lo» does not change.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «lo <= hi» and «not lo < hi» give «lo = hi».
- «a[lo] <= target» means «lo <= k», by what the text says about «k».
- Then «lo <= k» and «k <= hi = lo» give «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
          {
            label: "d", heading: "Candidate d: «I» = «R and k <= hi»", key: ["Y", "Y", "N"],
            summary: "It holds at every condition check, but it is too weak at the exit: it bounds «k» from above only, so it allows an exit state where «lo» is greater than «k».",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n - 1», and «1 <= n», so «R» holds.
- «k <= n - 1», so «k <= hi».`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo < mid» and «mid <= hi»: «mid» is «lo» plus half of «hi - lo + 1», rounded down, which is at least 1 and at most «hi - lo».
- If «a[mid] <= target», the body sets «lo» to «mid».
  - «0 <= mid <= hi», so «R» holds again; «hi» does not change, so «k <= hi» still holds.
- If «a[mid] > target», then «k < mid», and the body sets «hi» to «mid - 1».
  - «lo <= mid - 1 < hi», so «R» holds again.
  - «k <= mid - 1», which is «k <= hi».`,
              `Check (3) fails.
- The check: «I and not b» implies «Q».
- «I» says nothing about how «k» compares with «lo».
- A counterexample: «a» is «{1, 2}» and «target» is 1, so «n = 2» and «k = 0», with «lo = 1» and «hi = 1».
  - «I» is true: «0 <= 1», «1 <= 1», «1 <= n - 1», and «0 <= 1».
  - «not b» is true: «1 < 1» is false.
  - «Q» fails: «lo» is 1, not 0.
  - No run reaches this state, but the check asks about every state where «I and not b» is true.`,
              WHILE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

This part is about whether the loop ends. One way to show that a loop ends is to find a quantity that counts down: an integer that is never below 0 when the loop tests its condition, and that every pass makes smaller. Then the loop can make only so many passes.

Each row is a quantity written with «lo» and «hi». For each quantity, choose:
- **Y** if, for every «a» and «target» that «@requires» allows, both of these hold:
  - its value is at least 0 each time the loop tests «lo < hi» (including the final test where «lo < hi» is false)
  - each pass of the loop makes its value smaller
- **N** if, for some such «a» and «target», one of the two fails`,
        boxes: [{ label: "Counts down?", options: YN }],
        items: [
          {
            label: "e", heading: "«hi - lo»", key: ["Y"],
            summary: "Yes: it is the number of indexes left to search, less one, and each pass removes at least one.",
            steps: [
              `- It is an integer, since «lo» and «hi» are «int»s.
- It is at least 0 at each condition check, since «lo <= hi» holds there.
  - It holds at the first, where «lo = 0» and «hi = n - 1», and «1 <= n».
  - A pass begins with «lo < hi», so «lo < mid» and «mid <= hi», and either branch leaves «lo <= hi».
- Each pass makes it smaller.
  - Setting «lo» to «mid» makes «lo» larger, since «lo < mid».
  - Setting «hi» to «mid - 1» makes «hi» smaller, since «mid <= hi».`,
              LOOP_END,
            ],
          },
          {
            label: "f", heading: "«hi»", key: ["N"],
            summary: "No: a pass that finds an element at most «target» leaves «hi» as it was.",
            steps: [
              `A counterexample: «a» is «{1, 2}» and «target» is 5.
- At the first condition check, «lo = 0» and «hi = 1».
- «mid» is 1, and «a[1] <= 5», so the pass sets «lo» to 1.
- At the next condition check, «hi» is still 1, so the pass did not make it smaller.`,
              LOOP_END,
            ],
          },
          {
            label: "g", heading: "«3 * hi - 2 * lo»", key: ["Y"],
            summary: "Yes: it equals «hi + 2 * (hi - lo)», which is never below 0, and each pass makes it smaller.",
            steps: [
              `- It is an integer, since «lo» and «hi» are «int»s.
- It is at least 0 at each condition check: «0 <= lo <= hi» gives «hi >= 0» and «hi - lo >= 0», so «hi + 2 * (hi - lo) >= 0».
- Each pass makes it smaller.
  - Setting «lo» to «mid» (with «lo < mid») lowers «3 * hi - 2 * lo» by «2 * (mid - lo) > 0».
  - Setting «hi» to «mid - 1» (with «mid - 1 < hi») lowers «3 * hi - 2 * lo» by «3 * (hi - (mid - 1)) > 0».`,
              LOOP_END,
            ],
          },
          {
            label: "h", heading: "«hi - 2 * lo»", key: ["N"],
            summary: "No: each pass makes it smaller, but it can drop below 0.",
            steps: [
              `- Each pass strictly decreases «hi - 2 * lo»: raising «lo» lowers it by «2 * (mid - lo)», and lowering «hi» lowers it by «hi - (mid - 1)».
- However, it does not stay at least 0.`,
              `A counterexample: «a» is «{1, 1, 1}» and «target» is 1.
- Start: «lo = 0, hi = 2». Pass 1 sets «mid = 1» and «lo = 1».
- Pass 2 sets «mid = 2» and «lo = 2».
- At the next condition check, «lo = 2» and «hi = 2», so «hi - 2 * lo = 2 - 4 = -2 < 0».`,
              LOOP_END,
            ],
          },
          {
            label: "i", heading: "«hi - lo - 1»", key: ["N"],
            summary: "No: at the last condition check, «lo = hi», so it is -1.",
            steps: [
              `A counterexample: «a» is «{4}» and «target» is 4.
- At the first condition check, «lo = 0» and «hi = 0», so the quantity is -1, which is below 0.
- Every call ends with «lo = hi», so the last condition check of every call finds -1.`,
              LOOP_END,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q4 */
  {
    id: "emock2-q4", q: 4, title: "A Fixed-Capacity Queue", points: "36 points, 6 per box",
    listing: `Here is a class «FixedQueue», with its specification in Javadoc comments. Its ints sit in a circular array: after the last slot of «data», the queue goes on at slot 0. You may assume no arithmetic here ever overflows.

~~~
/** A queue of ints, front first, that holds at most a fixed number of them. */
class FixedQueue {
    private final int[] data;
    private int head;
    private int size;
    // RI: ...  AF(this) = ...

    /** @requires 0 < capacity
     *  @effects makes an empty queue that holds at most capacity ints */
    FixedQueue(int capacity) { data = new int[capacity]; head = 0; size = 0; }

    /** @return the most ints this queue can hold */
    int capacity() { return data.length; }

    /** @return the number of ints in this queue */
    int size() { return size; }

    /** @requires size() < capacity()
     *  @modifies this
     *  @effects adds x at the back of this queue */
    void enqueue(int x) {
        data[(head + size) % data.length] = x;
        size = size + 1;
    }

    /** @requires 0 < size()
     *  @modifies this
     *  @effects removes the int at the front of this queue
     *  @return the int removed */
    int dequeue() {
        int x = data[head];
        head = (head + 1) % data.length;
        size = size - 1;
        return x;
    }
}
~~~

All expressions below use Java integer arithmetic. For nonnegative integers, «%» gives the remainder: «7 % 3» is 1 and «2 % 3» is 2.`,
    parts: [
      {
        intro: `**Part 1**

Assume every call is sequential and satisfies its precondition. For each claim, choose:
- **T** if it is true of every «FixedQueue» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every object?", options: RI_OPTS }],
        items: [
          {
            label: "a", heading: "«head + size <= data.length»", key: ["F"],
            summary: "False: once the queue wraps around, its back is before its front in the array.",
            steps: [
              `A counterexample:
- On «new FixedQueue(2)», call «enqueue(1)», «enqueue(2)», «dequeue()», and «enqueue(3)».
- The «dequeue()» moves «head» to 1, and leaves «size = 1».
- «enqueue(3)» stores 3 in slot «(1 + 1) % 2», which is 0, and makes «size = 2».
- «head + size» is 3, and «data.length» is 2.`,
              RI_RULE,
            ],
          },
          {
            label: "b", heading: "«0 <= size and size <= data.length»", key: ["T"],
            summary: "True: the preconditions stop «size» from going below 0 or above the capacity.",
            steps: [
              `- The constructor sets «size» to 0.
- «enqueue» requires «size() < capacity()», that is, «size < data.length», so «size + 1 <= data.length».
- «dequeue» requires «0 < size()», that is, «0 < size», so «0 <= size - 1».
- No other method changes «size».`,
              RI_RULE,
            ],
          },
          {
            label: "c", heading: "«size = 0 implies head = 0»", key: ["F"],
            summary: "False: emptying the queue leaves «head» wherever the last «dequeue» moved it.",
            steps: [
              `A counterexample:
- On «new FixedQueue(3)», call «enqueue(5)» and then «dequeue()».
- «dequeue» moves «head» to «(0 + 1) % 3», which is 1, and makes «size = 0».
- No method is running, «size = 0», and «head» is 1.`,
              RI_RULE,
            ],
          },
          {
            label: "d", heading: "«0 <= head and head < data.length»", key: ["T"],
            summary: "True: «head» starts at 0, and «dequeue» sets it to a remainder after division by «data.length».",
            steps: [
              `- The constructor sets «head» to 0, and «0 < data.length» by its precondition.
- «enqueue» does not change «head».
- «dequeue» may assume the claim when it is called, so «head + 1» is nonnegative.
- The remainder of a nonnegative number after division by «data.length» is at least 0 and less than «data.length».`,
              RI_RULE,
            ],
          },
          {
            label: "e", heading: "«0 < data.length»", key: ["T"],
            summary: "True: the constructor requires a positive capacity, and «data» is «final», so it is always that array.",
            steps: [
              `- The constructor requires «0 < capacity», and makes «data» an array of that length.
- «data» is «final», so no method can point it at another array.
- An array's length never changes.`,
              RI_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

The abstract value of a «FixedQueue» is its capacity together with the sequence of ints currently in it, front first: «size» ints, at positions 0 through «size - 1». Each option gives the int at position «i» in that sequence, for each «i» with «0 <= i < size». Which option gives the sequence component of «AF(this)»? Choose its letter.
- **A.** «data[i]»
- **B.** «data[head + i]»
- **C.** «data[(head + i) % data.length]»
- **D.** «data[(head + size - 1 - i) % data.length]»`,
        boxes: [{ label: "AF(this) = option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«AF(this)»", key: ["C"],
            summary: "C: the front is at «head», and each later int is one slot further on, wrapping past the end of «data» to slot 0.",
            steps: [
              `Follow the code:
- «dequeue» returns «data[head]», so position 0 is slot «head».
- «enqueue» stores at slot «(head + size) % data.length», one past the back, wrapping.
- So position «i» is slot «(head + i) % data.length».`,
              `One queue tells the options apart:
- On «new FixedQueue(3)», call «enqueue(1)», «enqueue(2)», «enqueue(3)», «dequeue()», and «enqueue(4)».
- Now «data» is «{4, 2, 3}», «head = 1», and «size = 3». The specification gives the queue 2, 3, 4, front first.
  - A gives 4, 2, 3: it ignores «head».
  - B asks for «data[3]» at position 2, which is past the end of the array.
  - C gives «data[1]», «data[2]», «data[0]»: 2, 3, 4.
  - D gives 4, 3, 2: the queue back first.`,
              AF_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q5 */
  {
    id: "emock2-q5", q: 5, title: "Subtyping: A Study Playlist", points: "32 points, 4 per box",
    listing: `Here is a class «Playlist», after the two exceptions it uses: «PlaybackException», and its subclass «FileMissingException». Imports are not shown; every file has the ones it needs. Tracks are numbered from 0.

~~~
public class PlaybackException extends Exception {}
public class FileMissingException extends PlaybackException {}

/** A study playlist: a list of tracks, each with a non-null title. */
public class Playlist {
    /**
     * @requires 0 <= from <= to <= size()
     * @return a new collection holding one title per track from from
     *     through to - 1 (including repeated titles), or an empty
     *     collection if from == to
     * @throws PlaybackException if one of those tracks could not be read
     */
    public Collection<String> titles(int from, int to) throws PlaybackException { ... }
    /**
     * @requires 0 <= i < size()
     * @modifies this
     * @effects moves track i to the front, keeping the other
     *     tracks in order
     */
    public void bump(int i) { ... }
    /** @return the number of tracks */
    public int size() { ... }
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is the only method declared in «class StudyList extends Playlist». «StudyList» inherits «Playlist»'s other methods. Consider each row alone. Its «...» stands for a body with no error of its own, so only the lines shown can be at fault. For each row, choose:
- **Y** if «javac» accepts «StudyList»
- **N** if «javac» refuses it`,
        boxes: [{ label: "Compiles?", options: COMPILES }],
        items: [
          {
            label: "a", heading: "Row a", key: ["N"],
            prompt: `~~~
public List<Object> titles(int from, int to)
        throws PlaybackException { ... }
~~~`,
            summary: "Refused: «List<Object>» is not a subtype of «Collection<String>».",
            steps: [
              `- An override's return type must be «Collection<String>» or a subtype of «Collection<String>».
- Generic type arguments are invariant: a «List<Object>» may hold non-«String» objects, so it is not a subtype of «Collection<String>» (nor of «List<String>»).`,
              `${COMPILER_RULE} See also Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).`,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["Y"],
            prompt: `~~~
public ArrayList<String> titles(int from, int to) { ... }
~~~`,
            summary: "Accepted: the override returns a subtype of «Collection<String>» and declares fewer checked exceptions.",
            steps: [
              `- «ArrayList<String>» is a Java subtype of «Collection<String>», so a client promised a collection still gets one.
- It declares no checked exception, and an override may declare fewer than the method it overrides.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["N"],
            prompt: `~~~
@Override
public void bump(long i) { ... }
~~~`,
            summary: "Refused: «bump(long)» overloads «bump(int)» and does not override it, so «@Override» is an error.",
            steps: [
              `- Java tells two methods apart by their names and parameter types, and «long» is not «int».
  - «bump(long)» is a second method beside the inherited «bump(int)».
- An «int» argument may be passed where a «long» is expected, but that does not make the two parameter types the same.
- Without «@Override», «javac» would accept the class, and «list.bump(3)» would still call the inherited «bump(int)».`,
              COMPILER_RULE,
            ],
          },
          {
            label: "d", heading: "Row d", key: ["Y"],
            prompt: `~~~
public Collection<String> titles(int from, int to)
        throws FileMissingException, IllegalStateException { ... }
~~~`,
            summary: "Accepted: «FileMissingException» is a subclass of the declared «PlaybackException», and «IllegalStateException» is unchecked.",
            steps: [
              `- An override may declare a subclass of a checked exception that the method it overrides declares.
  - A client of «Playlist» catches «PlaybackException» or declares it, and a catch for «PlaybackException» also catches a «FileMissingException».
- «IllegalStateException» is unchecked, so «javac» puts no limit on it: any method may declare it or throw it.`,
              "The rules: Lecture 14's [What the compiler checks](L/lecture14-subtyping/notes.html#what-the-compiler-checks), and Lecture 13's [The class in a catch](L/lecture13-exceptions/notes.html#the-class-in-a-catch).",
            ],
          },
          {
            label: "e", heading: "Row e", key: ["N"],
            prompt: `~~~
public Iterable<String> titles(int from, int to)
        throws PlaybackException { ... }
~~~`,
            summary: "Refused: «Iterable<String>» is a supertype of «Collection<String>», and an override may never return a supertype.",
            steps: [
              `- A client of «Playlist» may call «size()» on what «titles» returns.
- Only a collection is sure to have «size()»; an «Iterable» need not.`,
              COMPILER_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Each row is the only method declared in «class StudyList extends Playlist». Inherited methods keep «Playlist»'s specifications. Every row compiles. Consider each row alone, and judge it by its specification.

A specification promises nothing about a call that breaks its «@requires». «StudyList» is a behavioral subtype of «Playlist» if, on every call that meets «Playlist»'s «@requires», «StudyList»'s specification promises everything «Playlist»'s does. For each row, choose:
- **Y** if «StudyList» is a behavioral subtype of «Playlist»
- **N** if it is not`,
        boxes: [{ label: "Subtype?", options: SUBTYPE }],
        items: [
          {
            label: "f", heading: "Row f", key: ["N"],
            prompt: `~~~
/**
 * @requires 0 < i < size()
 * @modifies this
 * @effects moves track i to the front, keeping the other
 *     tracks in order
 */
public void bump(int i) { ... }
~~~`,
            summary: "No: its precondition is stronger, so it promises nothing about «bump(0)», a call «Playlist» allows.",
            steps: [
              `A call that shows it:
- On a playlist with 3 tracks, a client of «Playlist» may call «bump(0)», since «0 <= 0 < 3».
  - «Playlist» promises that the tracks stay as they are: track 0 is already at the front.
  - This version requires «0 < i», so it promises nothing about that call. It may throw, or clear the playlist.`,
              "- The postconditions are the same, but a behavioral subtype may not ask more of its callers.",
              SUBTYPE_RULE,
            ],
          },
          {
            label: "g", heading: "Row g", key: ["Y"],
            prompt: `~~~
/**
 * @return a new list holding one title per track from from through
 *     to - 1 (including repeated titles), in playlist order, or an
 *     empty list if not 0 <= from <= to <= size()
 * @throws PlaybackException if 0 <= from <= to <= size() and one
 *     of those tracks could not be read
 */
public List<String> titles(int from, int to) throws PlaybackException { ... }
~~~`,
            summary: "Yes: its precondition is weaker, and on the calls «Playlist» allows it promises the same and more.",
            steps: [
              `The precondition is weaker.
- «Playlist» requires «0 <= from <= to <= size()». This version requires nothing.`,
              `The postcondition is no weaker on the calls «Playlist» allows.
- There both return a new collection of the same titles, or throw «PlaybackException».
- This version also promises a «List», which is a «Collection», and an order.
- The empty list for other arguments is a promise on calls «Playlist» does not allow, so it breaks none of «Playlist»'s.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "h", heading: "Row h", key: ["N"],
            prompt: `~~~
/**
 * @requires 0 <= from <= to <= size()
 * @return a new collection holding the titles of some of the
 *     tracks from through to - 1
 * @throws PlaybackException if one of those tracks could not be read
 */
public Collection<String> titles(int from, int to) throws PlaybackException { ... }
~~~`,
            summary: "No: the preconditions are the same, and this version promises less: it may leave titles out.",
            steps: [
              `A call that shows it:
- On a playlist whose tracks can all be read, call «titles(0, 2)».
  - «Playlist» promises the titles of tracks 0 and 1.
  - This version allows a collection with only one of them, or none.
- An implementation that always returns an empty collection meets this version and not «Playlist».`,
              SUBTYPE_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q6 */
  {
    id: "emock2-q6", q: 6, title: "One Change, One Click: A Task Board", points: "40 points, 5 per box",
    rawListingPrefix: TASKS_SKETCH,
    listing: `In this web app, a click adds a task to a board of open tasks and shows how many are open. Code not shown sends its page, which has a box whose id is «title» and a button whose id is «add». The button is in no form.

~~~listing tasks.js
// show (not shown) displays its argument on the page.
// response.ok is true for a status from 200 to 299.
async function addTask() {
  const title = document.getElementById("title").value;
  if (title === "") { show("type a task"); return; }
  const fields = new URLSearchParams();
  fields.append("title", title);
  const response = await fetch("/api/tasks", {method: "POST", body: fields});
  const data = await response.json();
  if (response.ok) { show(data.open); }
  else { show(data.error); }
}
document.getElementById("add").onclick = addTask;
~~~

~~~listing TaskServer.java
// tasks (not shown) is the list of open tasks, a List<String>. readBody gives the body.
// getPath() gives "/x" for "/x?a=1". parseForm (not shown) turns "a=1&b=" into a map from
// "a" to "1" and "b" to "", and "" into an empty map. sendJson and sendText send a status and a body.
private void handle(HttpExchange exchange) throws IOException {
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/tasks")) {
        sendText(exchange, 404, "text/plain", "Not Found");
        return;
    }
    if (exchange.getRequestMethod().equals("GET")) {
        sendJson(exchange, 200, "{\\"open\\": " + tasks.size() + "}");
        return;
    }
    String title = parseForm(readBody(exchange)).get("title");
    if (title == null || title.isEmpty()) {
        sendJson(exchange, 400, "{\\"error\\": \\"title is missing\\"}");
        return;
    }
    tasks.add(title);
    sendJson(exchange, 200, "{\\"open\\": " + tasks.size() + "}");
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

The server's list holds 2 open tasks: hw5 and lab3. A user loads the page, types «quiz» in the box, and clicks the button once. Each row is one change to the code, on its own. For each, choose what that click does:
- **A** if quiz is added to the list, and the page shows the new count, 3
- **B** if quiz is added to the list, and the page does not show 3
- **C** if the click sends a request, and quiz is not added to the list
- **D** if the click sends no request`,
        boxes: [{ label: "One click", options: ABCD }],
        items: [
          {
            label: "a", heading: `«tasks.js», line 8 has «fetch("/api/tasks?title=" + title)» in place of «fetch("/api/tasks", {method: "POST", body: fields})»`, key: ["C"],
            summary: "C. With no options, «fetch» sends a GET with the title in the URL, and the server answers a GET with the count.",
            steps: [
              `- With no second argument, «fetch» sends a GET to «/api/tasks?title=quiz».
- «getPath()» gives «/api/tasks», so line 6's test is false, and the method is GET, so line 11 sends 200 with the count, 2.
- The server never reads the title in the URL, so quiz is not added. The page shows 2.`,
              "See [GET asks, POST changes](L/lecture09-web/notes.html#get-asks-post-changes).",
            ],
          },
          {
            label: "b", heading: `«TaskServer.java», line 20 has «"count"» in place of «"open"»`, key: ["B"],
            summary: "B. Line 19 still adds quiz, but the JSON reply uses the key «count» while line 10 of «tasks.js» reads «data.open».",
            steps: [
              `- The click sends «POST /api/tasks» with body «title=quiz», and line 19 adds quiz to «tasks» (making its size 3).
- Line 20 sends status 200 with «{"count": 3}».
- «response.ok» is true, so line 10 of «tasks.js» calls «show(data.open)». That object has no «open» property, so it shows «undefined», not 3.`,
              "See [Who is the client?](L/lecture12-js/notes.html#who-is-the-client).",
            ],
          },
          {
            label: "c", heading: "«tasks.js», line 5 has «!==» in place of «===»", key: ["D"],
            summary: "D. A box that is not empty now counts as a missing task.",
            steps: [
              `- The box holds «"quiz"», so «title !== ""» is true.
- Line 5 shows «type a task» and returns before line 8, so no request is sent.`,
              "See [Posting](L/lecture12-js/notes.html#posting).",
            ],
          },
          {
            label: "d", heading: "«TaskServer.java», line 16 has «200» in place of «400»", key: ["A"],
            summary: "A. Line 16 runs only for a missing or empty title, and this click sends quiz.",
            steps: [
              `- The click sends «POST /api/tasks» with body «title=quiz».
- Line 14 gives «"quiz"», so line 15's test is false, and line 16 never runs.
- Line 19 adds quiz, and line 20 sends 200 with «{"open": 3}». The page shows 3.`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text).",
            ],
          },
          {
            label: "e", heading: `«TaskServer.java», line 10 has «"POST"» in place of «"GET"»`, key: ["C"],
            summary: "C. The server now answers a POST with the count, before it reads the body.",
            steps: [
              `- The click sends a POST, so line 10's test is true.
- Line 11 sends 200 with the count, 2, and line 12 returns before line 19.
- So quiz is not added, though the page shows 2 with no error.`,
              "See [Who is the client?](L/lecture12-js/notes.html#who-is-the-client): the page sees only the text of a response.",
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now the code is as printed, with no change, and the list holds hw5 and lab3. Each request below reaches «handle» as printed. For each, choose the status of the response: 200, 400, or 404. A status may be the answer to more than one row, or to none.`,
        boxes: [{ label: "Status", options: STATUS }],
        items: [
          {
            label: "f", heading: "«POST /api/tasks/», with body «title=quiz»", key: ["404"],
            summary: "404. The path ends in a slash, so it is not «/api/tasks».",
            steps: [
              `- «getPath()» gives «/api/tasks/», and «"/api/tasks/".equals("/api/tasks")» is false.
- So line 7 sends 404, and line 8 returns before the body is read.`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text), on a status in the 400s.",
            ],
          },
          {
            label: "g", heading: "«DELETE /api/tasks», with body «title=hw5»", key: ["200"],
            summary: "200. This server treats every method but GET as a request to add, so it adds a second hw5.",
            steps: [
              `- The path is right, and DELETE is not GET, so lines 10 to 13 are skipped.
- Line 14 reads the body, and gives «"hw5"», which is not empty.
- A «List» may hold two equal elements, so line 19 adds hw5 again, and line 20 sends 200 with the count, 3.`,
              "See [The manual, on every request](L/lecture09-web/notes.html#the-manual-on-every-request): the server does what its code says, whatever the method's name suggests.",
            ],
          },
          {
            label: "h", heading: "«POST /api/tasks», with body «title=»", key: ["400"],
            summary: "400. The title is present but empty, and line 15 checks for that.",
            steps: [
              `- The body has «title» with nothing after the «=», so line 14 gives the empty string, which is not «null».
- «title.isEmpty()» is true, so line 16 sends 400, and nothing is added.
- The page never sends this body, since line 5 of «tasks.js» stops an empty box. A program other than the page can send any request.`,
              "See [The manual, on every request](L/lecture09-web/notes.html#the-manual-on-every-request).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q7 */
  {
    id: "emock2-q7", q: 7, title: "Test Coverage: All Even", points: "32 points, 2 per box",
    listing: `Here is a method, with its specification in Javadoc comments. Its code has one mistake. Don't fix it.

~~~
/**
 * Says whether every element of an array is even.
 *
 * @param a the array to check; must be non-null
 * @return true if every element of a is even, and false otherwise
 */
static boolean allEven(int[] a) {
    for (int i = 1; i < a.length; i++) {
        if (a[i] % 2 != 0) {
            return false;
        }
    }
    return true;
}
~~~`,
    parts: [{
      intro: `Each row lists arrays. For each array «a» in a row, one test calls «allEven(a)» and checks the result against the specification. Count the whole «for» line, «i++» included, as one statement. For each row, answer each question about its tests:
- **Y** for yes
- **N** for no`,
      boxes: COV_BOXES,
      items: [
        {
          label: "a", heading: "«{1, 3}»", key: ["N", "N", "N", "N"],
          summary: "Its one test passes, even though «a[0]» is odd: the method returns «false» because of «a[1]».",
          steps: [
            `Statement coverage: no.
- The body runs with «i» at 1. 3 is odd, so «return false» runs.
- «return true» never runs.`,
            `Branch coverage: no.
- The «if»'s condition is never false, and the loop's condition is never false: the only run of the body returns.`,
            `Loop coverage: no.
- The body runs once.
- No test runs it zero times, or more than once.`,
            `Some test fails: no.
- 1 is odd, so the specification asks for «false».
- The method never looks at 1, but 3 is odd too, so it returns «false».`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "b", heading: "«{7}», «{2, 9}»", key: ["Y", "N", "N", "Y"],
          summary: "Its tests run every statement and one of them fails, but the «if»'s condition is never false.",
          steps: [
            `Statement coverage: yes.
- On «{7}», «1 < 1» is false, so the loop ends at once, and «return true» runs.
- On «{2, 9}» the body runs with «i» at 1. 9 is odd, so «return false» runs.
- So every statement in the method runs.`,
            `Branch coverage: no.
- The «if»'s condition is true on «{2, 9}», and no test makes it false.`,
            `Loop coverage: no.
- The body runs zero times on «{7}», and once on «{2, 9}».
- No test runs it more than once.`,
            `Some test fails: yes.
- 7 is odd, so the specification asks for «false».
- The loop starts at index 1, so it never looks at 7, and the method returns «true».`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "c", heading: "«{2, 4}», «{6, 1}»", key: ["Y", "Y", "N", "N"],
          summary: "Its two tests run every statement and take every branch, and both pass, but each runs the loop's body exactly once.",
          steps: [
            `Statement coverage: yes.
- On «{2, 4}» the body runs with «i» at 1. 4 is even, the loop ends, and «return true» runs.
- On «{6, 1}» the body runs with «i» at 1. 1 is odd, so «return false» runs.`,
            `Branch coverage: yes.
- The loop's condition is a branch too: true before each run of the body, and false on «{2, 4}», where the loop ends.
- The «if»'s condition is false on «{2, 4}», and true on «{6, 1}».`,
            `Loop coverage: no.
- The body runs once in each test.
- No test runs it zero times, or more than once.`,
            `Some test fails: no.
- «{2, 4}» is all even, and the method returns «true».
- «{6, 1}» is not, and the method returns «false».
- The mistake shows only when «a[0]» is odd and every other element is even. No array here is so.`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "d", heading: "«{}», «{8, 3}», «{2, 4, 6}»", key: ["Y", "Y", "Y", "N"],
          summary: "It has all three kinds of coverage, and still every test passes.",
          steps: [
            `Statement coverage: yes.
- On «{}» the loop ends at once, and «return true» runs.
- On «{8, 3}» the body runs with «i» at 1. 3 is odd, so «return false» runs.`,
            `Branch coverage: yes.
- The loop's condition is true before each run of the body, and false on «{}».
- The «if»'s condition is true on «{8, 3}», and false on «{2, 4, 6}» with «i» at 1.`,
            `Loop coverage: yes.
- The body runs zero times on «{}», once on «{8, 3}», and twice on «{2, 4, 6}».`,
            `Some test fails: no.
- «{}» and «{2, 4, 6}» are all even, and the method returns «true».
- «{8, 3}» is not all even, and the method returns «false».
- The mistake shows only when «a[0]» is odd and every other element is even. No array here is so.`,
            COVERAGE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q8 */
  {
    id: "emock2-q8", q: 8, title: "Generics: Refused, Throws, or Runs?", points: "36 points, 6 per box",
    listing: `A class has «import java.util.*;», these four classes, each with a constructor that takes no arguments:

~~~
class Shape { }
class Polygon extends Shape { }
class Triangle extends Polygon { }
class Circle extends Shape { }
~~~

and these two methods:

~~~
static <T> void transfer(List<T> from, List<T> to) { to.addAll(from); }
static <T> void spill(List<? extends T> from, List<? super T> to) { to.addAll(from); }
~~~

A method of the class starts with these three lines:

~~~
List<Triangle> tris = new ArrayList<>(List.of(new Triangle()));
List<Polygon> polys = new ArrayList<>();
List<Shape> shapes = new ArrayList<>(List.of(new Circle()));
~~~`,
    parts: [{
      intro: `Each row is the rest of that method: its lines come right after the three above, and no other row's lines are there. For each row, choose:
- **A** if «javac» refuses the method
- **B** if it compiles, and throws an exception when it runs
- **C** if it compiles, and runs with no exception`,
      boxes: [{ label: "Answer", options: REFUSED_THROWS_RUNS }],
      items: [
        {
          label: "a", heading: "Row a", key: ["A"],
          prompt: `~~~
transfer(tris, polys);
~~~`,
          summary: "A. No one «T» fits both lists, so «javac» refuses the call.",
          steps: [
            `- «T = Triangle» needs «polys» to be a «List<Triangle>», and it is a «List<Polygon>».
- «T = Polygon» needs «tris» to be a «List<Polygon>», and a «List<Triangle>» is not one.`,
            INVARIANCE_RULE,
          ],
        },
        {
          label: "b", heading: "Row b", key: ["B"],
          prompt: `~~~
Shape[] arr = new Triangle[2];
arr[0] = new Polygon();
~~~`,
          summary: "B. Both lines compile; the second throws when it runs.",
          steps: [
            `- A «Triangle[]» is accepted where a «Shape[]» is expected, and a «Polygon» may be stored in a «Shape[]» as far as «javac» checks.
- The array was made to hold «Triangle»s, and it keeps that. A «Polygon» is not a «Triangle», so the store throws «ArrayStoreException».`,
            "The rule: Lecture 17's [Arrays took the other answer](L/lecture17-generics/notes.html#arrays-took-the-other-answer).",
          ],
        },
        {
          label: "c", heading: "Row c", key: ["C"],
          prompt: `~~~
spill(tris, polys);
Triangle t = (Triangle) polys.get(0);
~~~`,
          summary: "C. Both lines compile, and the cast succeeds when it runs.",
          steps: [
            `- «T = Triangle» fits both lists: «tris» is a «List<? extends Triangle>», and «polys» is a «List<? super Triangle>».
- The call puts the one «Triangle» in «polys».
- «get» returns a «Polygon», and «javac» accepts a cast to its subclass «Triangle». The object is a «Triangle», so the cast does not throw.`,
            "The rules: Lecture 17's [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less) and [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).",
          ],
        },
        {
          label: "d", heading: "Row d", key: ["B"],
          prompt: `~~~
Polygon p = (Polygon) shapes.get(0);
~~~`,
          summary: "B. The line compiles; the cast throws when it runs.",
          steps: [
            `- «get» returns a «Shape», and «javac» accepts a cast from «Shape» to its subclass «Polygon»: it cannot tell what the object will be.
- The object is the «Circle» from the third line, which is not a «Polygon», so the cast throws «ClassCastException».`,
            CAST_RULE,
          ],
        },
        {
          label: "e", heading: "Row e", key: ["A"],
          prompt: `~~~
List<? extends Polygon> ps = tris;
ps.add(new Triangle());
~~~`,
          summary: "A. The first line compiles; «javac» refuses the second.",
          steps: [
            `- A «List<Triangle>» is a «List<? extends Polygon>», so the first line is accepted.
- «ps» is a list of some one type that is «Polygon» or a subtype, and «javac» does not know which. It may be a list of a subclass of «Triangle» written later.
- Through a «List<? extends Polygon>», «add» accepts nothing but «null».`,
            WILDCARD_RULE,
          ],
        },
        {
          label: "f", heading: "Row f", key: ["C"],
          prompt: `~~~
spill(tris, shapes);
Circle c = (Circle) shapes.get(0);
~~~`,
          summary: "C. Both lines compile, and the cast succeeds: «addAll» puts the «Triangle» after the «Circle».",
          steps: [
            `- «T = Triangle» fits both lists: «shapes» is a «List<? super Triangle>».
- «addAll» adds at the end, so «shapes» holds the «Circle», then the «Triangle».
- «get(0)» is still the «Circle», so the cast to «Circle» does not throw.`,
            "The rules: Lecture 17's [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less) and [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q9 */
  {
    id: "emock2-q9", q: 9, title: "Wrappers: A Coupon Registry", points: "36 points, 3 per box",
    listing: `A wrapper is an object that holds another object in a field, and does its work by calling that object's methods. Three kinds of wrapper:
- An **adapter** gives the wrapped object an interface its class lacks.
- A **decorator** keeps the wrapped object's interface and changes what a call does.
- A **proxy** keeps the wrapped object's interface and controls access to that object: when it is made, or which callers may use it.

A decorator and a proxy can overlap. A wrapper that controls access is a proxy, even where it also changes what a call does.

Each class below implements «CouponRegistry». Some hold a «CodeSet», which comes from a library that cannot be changed, and does not implement «CouponRegistry». «MemRegistry» is a class that satisfies «CouponRegistry»'s specification; «new MemRegistry()» always succeeds, and makes a registry where no code is redeemed. Codes are compared with «equals», so «"save10"» and «"SAVE10"» are different codes.

~~~
interface CouponRegistry {
    /** @requires code != null
     *  @modifies this
     *  @effects marks code as redeemed; may also print
     *  @throws IllegalStateException if code was already redeemed,
     *      and leaves the registry unchanged */
    void redeem(String code);
}
interface CodeSet {
    /** @requires code != null
     *  @modifies this
     *  @effects adds code to the set, if it is absent, and changes nothing otherwise
     *  @return true if code was absent, and false if it was already in the set */
    boolean addIfAbsent(String code);
}
~~~`,
    parts: [{
      intro: `Each row gives the fields a class holds and the body of its «redeem(String code)». Except for the «inner» that row d says starts as «null», every field holds a non-null object. Every «CouponRegistry» and «CodeSet» a class holds satisfies its interface's specification. «User» is an interface with one method, «boolean isStaff()», which returns normally without changing anything; for some users it returns false.

A class satisfies «CouponRegistry»'s specification if, under sequential calls on an initially empty registry, every call of its «redeem» with a non-null «code» does what the comment says: for a code not yet redeemed, it marks the code as redeemed and returns (and may also print); for a code already redeemed, it throws «IllegalStateException» and leaves the registry unchanged. For each row, choose:
- under **Pattern**: **A** for an adapter, **D** for a decorator, or **P** for a proxy. A wrapper that controls access is **P**, even where it also changes what a call does.
- under **Satisfies?**: **Y** if the class satisfies «CouponRegistry»'s specification, or **N** if it does not`,
      boxes: [
        { label: "Pattern", options: WRAPPER },
        { label: "Satisfies?", options: YN },
      ],
      items: [
        {
          label: "a", heading: "Holds «CouponRegistry inner» and «User caller»", key: ["P", "N"],
          prompt: `~~~
if (!caller.isStaff() && !code.startsWith("PUB")) { return; }
inner.redeem(code);
~~~`,
          summary: "A proxy that does not satisfy the specification.",
          steps: [
            `- It holds a «CouponRegistry» and is a «CouponRegistry», and it decides which callers may reach the wrapped registry: it controls access.
- For a caller who is not staff redeeming «"VIP10"» (which does not start with «"PUB"»), the call returns without marking «"VIP10"» as redeemed.
- «@effects» says that call marks the code as redeemed, and a second call with «"VIP10"» would not throw «IllegalStateException».`,
            PROXY_SEE,
          ],
        },
        {
          label: "b", heading: "Holds «CodeSet set»", key: ["A", "Y"],
          prompt: `~~~
if (!set.addIfAbsent(code)) { throw new IllegalStateException(); }
System.out.println(code);
~~~`,
          summary: "An adapter that satisfies the specification.",
          steps: [
            `- It holds a «CodeSet», which has no «redeem», and gives it «CouponRegistry»'s interface.
- For a code not yet redeemed, «addIfAbsent» adds it and returns true; the class prints the code (allowed by "may also print") and returns.
- For a code already redeemed, «addIfAbsent» changes nothing and returns false, and the «if» throws «IllegalStateException», as «@throws» says.`,
            `${ADAPTER_SEE} Like «DequeQueue», it adds the check that the wrapped object does not make.`,
          ],
        },
        {
          label: "c", heading: "Holds «CouponRegistry inner»", key: ["D", "N"],
          prompt: `~~~
inner.redeem(code.toUpperCase());
~~~`,
          summary: "A decorator that does not satisfy the specification.",
          steps: [
            `- It holds a «CouponRegistry» and is a «CouponRegistry», and every call reaches the wrapped registry. It changes what a call does: it redeems a different code.
- Redeem «"save10"» and then «"SAVE10"» through one object of this class. Both calls redeem «"SAVE10"» in the wrapped registry, so the second throws «IllegalStateException».
- «"SAVE10"» was not yet redeemed through this class, so the second call has to mark it as redeemed and return.`,
            DECORATOR_SEE,
          ],
        },
        {
          label: "d", heading: "Holds «CouponRegistry inner», which starts as «null»", key: ["P", "Y"],
          prompt: `~~~
if (inner == null) { inner = new MemRegistry(); }
inner.redeem(code);
~~~`,
          summary: "A proxy that satisfies the specification.",
          steps: [
            `- It holds a «CouponRegistry» and is a «CouponRegistry», and it decides when the wrapped registry is made: at the first call.
- Every later call reuses that one «MemRegistry», so a code redeemed once stays redeemed.
- Each call passes on to «MemRegistry», which marks a new code as redeemed and throws for a code already redeemed.`,
            `${PROXY_SEE} Like «LazyBook», it makes its object only if it has not made one.`,
          ],
        },
        {
          label: "e", heading: "Holds «CouponRegistry inner»", key: ["D", "Y"],
          prompt: `~~~
inner.redeem(code);
System.out.println("redeemed " + code);
~~~`,
          summary: "A decorator that satisfies the specification.",
          steps: [
            `- It holds a «CouponRegistry» and is a «CouponRegistry», passes every call to the wrapped registry, and adds a printed line after a successful call.
- It does not restrict access or delay creation, so it is a decorator, not a proxy.
- The wrapped «redeem» marks a new code and throws for a redeemed one; when it throws, the second line never runs, and when it succeeds, «@effects» allows printing ("may also print").`,
            DECORATOR_SEE,
          ],
        },
        {
          label: "f", heading: "Holds «CodeSet set»", key: ["A", "N"],
          prompt: `~~~
if (!set.addIfAbsent(code)) { throw new IllegalArgumentException(); }
~~~`,
          summary: "An adapter that does not satisfy the specification.",
          steps: [
            `- It holds a «CodeSet», which has no «redeem», and gives it «CouponRegistry»'s interface.
- For a code already redeemed, «@throws» promises «IllegalStateException».
- Throwing «IllegalArgumentException» instead breaks that promise: a caller catching «IllegalStateException» will not catch it.`,
            ADAPTER_SEE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q10 */
  {
    id: "emock2-q10", q: 10, title: "Generics: Books in Lists", points: "36 points, 6 per box",
    listing: `Here are four classes, with their method bodies left out. A subclass has every method of the class it extends. Every list in this question is a «java.util.List», and every variable and element in it is non-null.

~~~
class Item { }
class Book extends Item {
    /** @return the number of pages in this book */
    int pages() { ... }
}
class Textbook extends Book { }
class Magazine extends Item { }
~~~

Part 1's method header:

~~~
static void shelve(Item i,
        List<Book> books,
        List<? extends Book> from,
        List<? super Book> to) {
~~~`,
    parts: [
      {
        intro: `**Part 1**

For each line, alone as the body of «shelve», choose:
- **Y** if «javac» accepts it
- **N** if «javac» refuses it`,
        boxes: [{ label: "Accepted?", options: ACCEPTED }],
        items: [
          {
            label: "a", heading: "«int n = from.get(0).pages();»", key: ["Y"],
            summary: "Accepted: whatever type «from» holds is «Book» or a subtype, so an element is a «Book», and a «Book» has «pages».",
            steps: [
              `- Every list «from» may refer to holds «Book»s, or objects of a subtype of «Book».
- So «get» returns a «Book», and the call to «pages» is accepted.
- «t = from.get(0);» would be refused: «from» may be a «List<Book>».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "b", heading: "«List<? super Textbook> ys = to;»", key: ["Y"],
            summary: "Accepted: «to» holds «Book» or a supertype of «Book», and each of those is a supertype of «Textbook».",
            steps: [
              `- «to» may be a «List<Book>», a «List<Item>», or a «List<Object>».
- «Book», «Item», and «Object» are each «Textbook» or a supertype of it, so each such list is a «List<? super Textbook>».
- Through «ys», «add» takes a «Textbook», and every list «to» may be takes one.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "c", heading: "«books.addAll(to);»", key: ["N"],
            summary: "Refused: «to» may be a «List<Item>» that holds a «Magazine», and a «List<Book>» takes only «Book»s.",
            steps: [
              `A list it would be wrong for:
- «books.addAll» takes a collection of «Book» or a subtype.
- «to» may be a «List<Item>», whose elements may be «Magazine»s.`,
              "- Through a «List<? super Book>», «javac» knows only that an element is an «Object».",
              WILDCARD_RULE,
            ],
          },
          {
            label: "d", heading: "«to.add(i);»", key: ["N"],
            summary: "Refused: «to» may be a «List<Book>», and «i» may refer to a «Magazine».",
            steps: [
              `A list it would be wrong for:
- «to» may be a «List<Book>».
  - «i» is declared an «Item», and may refer to a «Magazine», which does not belong in a list of «Book»s.`,
              "- Through a «List<? super Book>», «add» accepts a «Book», or an object of a subtype of «Book». So passing a «Book» or a «Textbook» to «to.add» would be accepted.",
              WILDCARD_RULE,
            ],
          },
          {
            label: "e", heading: "«List<? extends Item> xs = from;»", key: ["Y"],
            summary: "Accepted: «from» holds «Book» or a subtype, and each of those is a subtype of «Item».",
            steps: [
              `- «from» may be a «List<Book>» or a «List<Textbook>».
- «Book» and «Textbook» are each a subtype of «Item», so each such list is a «List<? extends Item>».
- «List<Item> xs = from;» would be refused: a «List<Book>» is not a «List<Item>».`,
              WILDCARD_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

A client has a «List<Textbook>» named «texts» and a «List<Book>» named «books», neither of them empty, and writes both lines:

~~~
Book b = thicker(texts, books);
Textbook t = thicker(texts, texts);
~~~

Here is «thicker», with its signature left out. Its spec and body (the same under every option):

~~~
/**
 * @requires first and second are not empty
 * @return first.get(0) if it has at least as many pages as
 *     second.get(0), and second.get(0) otherwise
 */
SIGNATURE {
    if (first.get(0).pages() >= second.get(0).pages()) {
        return first.get(0);
    }
    return second.get(0);
}
~~~

The options:
- **A.** «static <T extends Book> T thicker(List<? extends T> first, List<? extends T> second)»
- **B.** «static Book thicker(List<? extends Book> first, List<? extends Book> second)»
- **C.** «static <T extends Book> T thicker(List<T> first, List<T> second)»
- **D.** «static <T> T thicker(List<? extends T> first, List<? extends T> second)»

Which signature makes «javac» accept the method and both client lines? Exactly one does.`,
        boxes: [{ label: "Option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«thicker»'s signature", key: ["A"],
            summary: "A: its bound lets the body call «pages», its wildcards let the two lists differ, and its «T» lets the second call return a «Textbook».",
            steps: [
              `Why A works.
- Each element of «first» and «second» is a «T», and «T extends Book», so the body may call «pages», and may return either element as a «T».
- For the first line, «javac» picks «T = Book»: a «List<Textbook>» and a «List<Book>» are both «List<? extends Book>». The call returns a «Book».
- For the second line, «javac» picks «T = Textbook», so the call returns a «Textbook», stored in «t» with no cast.`,
              `Why each other option fails.
- B: «javac» refuses the second line.
  - The call returns a «Book», and «t» is declared a «Textbook».
- C: «javac» refuses the first line.
  - «T» must be «Textbook» to match «texts» and «Book» to match «books», and no one type is both.
- D: «javac» refuses the body.
  - «T»'s bound is «Object», and «Object» has no «pages».`,
              "The rules: Lecture 17's [What the code may do with an E](L/lecture17-generics/notes.html#what-the-code-may-do-with-an-e), [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products), and [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q11 */
  {
    id: "emock2-q11", q: 11, title: "Equality and Hash Codes: A Compass Angle", points: "36 points, 6 per box",
    listing: `A final class «Angle» is an immutable compass direction. Here are its field, its abstraction function, and its constructor. The constructor has no precondition: any «int» is allowed, negative ones included.

~~~
private final int deg;
// AF(this) = the compass direction deg degrees clockwise from north

/** @effects makes the direction deg degrees clockwise from north */
public Angle(int deg) { this.deg = deg; }
~~~

Turning 360 degrees comes back to the same direction, so two «Angle»s stand for the same direction exactly when the difference of their «deg»s is a multiple of 360: «new Angle(-90)» and «new Angle(270)» both point west.

A good «equals» for «Angle» returns «true» exactly when its argument is an «Angle» that stands for the same direction as «this». «Math.abs(x)» is the absolute value of «x». You may assume no arithmetic here ever overflows.

Java's «%» gives a remainder with the sign of the number divided: «270 % 360» is 270, «-90 % 360» is -90, and «-720 % 360» is 0.

Part 1's «equals» template:

~~~
@Override
public boolean equals(Object o) {
    if (!(o instanceof Angle)) return false;
    Angle a = (Angle) o;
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
            label: "a", heading: "Row a", key: ["F"],
            prompt: `~~~
return deg % 360 == a.deg % 360;
~~~`,
            summary: "False: «%» keeps the sign, so a negative angle and a positive one for the same direction get different remainders.",
            steps: [
              `- Let «x» be «new Angle(-90)» and «y» be «new Angle(270)». Both point west.
- «-90 % 360» is -90, and «270 % 360» is 270, so «x.equals(y)» returns «false».
- For two nonnegative «deg»s the row would be right; the negative ones break it.`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["T"],
            prompt: `~~~
return (deg - a.deg) % 360 == 0;
~~~`,
            summary: "True: the remainder is 0 exactly when the difference is a multiple of 360, whatever its sign.",
            steps: [
              `- «deg - a.deg» does not overflow, by the page's assumption.
- For any «int» «d», positive or negative, «d % 360» is 0 exactly when «d» is a multiple of 360: «-720 % 360» is 0, and «-90 % 360» is -90.
- So the row returns «true» exactly when the two «Angle»s stand for the same direction.`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["F"],
            prompt: `~~~
return Math.abs(deg) % 360 == Math.abs(a.deg) % 360;
~~~`,
            summary: "False: taking the absolute value mirrors a direction, so east and west look the same.",
            steps: [
              `- Let «x» be «new Angle(-90)», which points west, and «y» be «new Angle(90)», which points east.
- «Math.abs(-90) % 360» and «Math.abs(90) % 360» are both 90, so «x.equals(y)» returns «true».
- The two stand for different directions.
- It also calls «new Angle(-90)» and «new Angle(270)» unequal: 90 and 270.`,
              EQ_VALUE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now suppose «Angle» has a good «equals». Each row proposes the whole body of its «hashCode()». Consider each row on its own, and choose:
- **Y** if two equal «Angle» objects always have equal hash codes
- **N** if two equal «Angle» objects can have different hash codes

Unequal «Angle» objects may share a hash code.`,
        boxes: [{ label: "Equal hash codes?", options: EQUAL_HASH }],
        items: [
          {
            label: "d", heading: "Row d", key: ["N"],
            prompt: `~~~
return deg % 360;
~~~`,
            summary: "No: «new Angle(-90)» and «new Angle(270)» are equal, and get -90 and 270.",
            steps: [
              `- «new Angle(-90)» and «new Angle(270)» both point west, so a good «equals» calls them equal.
- «-90 % 360» is -90, and «270 % 360» is 270.`,
              HASH_RULE,
            ],
          },
          {
            label: "e", heading: "Row e", key: ["Y"],
            prompt: `~~~
return ((deg % 360) + 360) % 360;
~~~`,
            summary: "Yes: it maps every «deg» to the one number from 0 to 359 for its direction.",
            steps: [
              `- «deg % 360» is from -359 to 359, so adding 360 gives a number from 1 to 719, and the last «% 360» gives a number from 0 to 359.
- Each step changes the number by a multiple of 360, so the result differs from «deg» by a multiple of 360.
- Two equal «Angle»s differ by a multiple of 360, so both land on the same number from 0 to 359: «-90» and «270» both give 270.`,
              HASH_RULE,
            ],
          },
          {
            label: "f", heading: "Row f", key: ["Y"],
            prompt: `~~~
return ((deg % 180) + 180) % 180;
~~~`,
            summary: "Yes: equal angles differ by a multiple of 360, which is also a multiple of 180; the code only lets some unequal angles share a hash code.",
            steps: [
              `- By the same steps as row e, this gives the one number from 0 to 179 that differs from «deg» by a multiple of 180.
- Two equal «Angle»s differ by a multiple of 360, which is a multiple of 180, so they give the same number.
- «new Angle(0)» and «new Angle(180)», north and south, both give 0. They are unequal, and the rule allows unequal objects to share a hash code.`,
              HASH_RULE,
            ],
          },
        ],
      },
    ],
  },
];

export const EXTRA_MOCK_2: Exam = {
  name: "Extra mock final 2",
  about: "A second new mock final (11 questions, 98 boxes, 389 points) matched to the 26au mock final and practice problems, with fresh code in every question.",
  solution: "the worked answer",
  submit: "exam",
  minutes: 110,
  links: [],
  pages: PAGES,
};
