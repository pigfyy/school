// The course's official 26au mock final (Thu Dec 10) as data: the exam's wording, its keys, and the official key's
// worked answers, from materials/cse331/final/mock/mock-final.txt and mock-final-key.txt (URLs in sources.json).
// build.ts renders it into site/cse331/final/index.html; verify.ts checks every key against the official key PDF text
// and rechecks the computable questions with javac, Java runs, and brute force.
//
// Text is the same small markup midterm/build.ts uses (md): «code», **bold**, [text](url) with L/ for the course's
// lectures, lines starting "- " or "1. " (indent two spaces to nest), ~~~ code fences, ~~~listing filename for
// 1-based line-numbered listings, and paragraphs.

export const MOCK_FINAL_URL = "https://courses.cs.washington.edu/courses/cse331/26au/exams/mock-final.pdf";
export const MOCK_FINAL_KEY_URL = "https://courses.cs.washington.edu/courses/cse331/26au/exams/mock-final-key.pdf";
export const WALKTHROUGH_VIDEO_URL = "https://drive.google.com/file/d/1pT8c_bogPTOxqS3Cv6fjETaTaxlYd7Hf/view?usp=sharing";

export type ExamBox = { label: string; options: Record<string, string> };
export type ExamItem = { label: string; heading: string; prompt?: string; key: string[]; summary: string; steps: string[] };
export type ExamPart = { intro: string; boxes: ExamBox[]; work?: boolean; items: ExamItem[] };
export type ExamPage = { id: string; q: number; title: string; points: string; listing?: string; rawListingPrefix?: string; refLabel?: string; parts: ExamPart[] };
export type Exam = { name: string; about: string; solution: string; links: [text: string, url: string][]; pages: ExamPage[] }
  & ({ submit?: "page" } | { submit: "exam"; minutes: number });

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

const WAITLIST_SKETCH = `<figure class="ui-sketch" aria-label="The waitlist page before any click">
  <div class="ui-sketch-col"><div class="ui-sketch-input"></div><div class="ui-sketch-cap">the box, id <code>name</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-btn">Join</div><div class="ui-sketch-cap">the button, id <code>go</code></div></div>
  <div class="ui-sketch-col"><div class="ui-sketch-out"></div><div class="ui-sketch-cap">where <code>show</code> displays its argument</div></div>
</figure>`;

const PAGES: ExamPage[] = [
  /* ---------------------------------------------------------------- Q1 */
  {
    id: "mock-q1", q: 1, title: "Hoare Triples: Loops", points: "35 points, 5 per box",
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
          label: "a", heading: "Triple a", key: ["T"],
          prompt: `~~~
{{ true }}
int i = 0;
while (true) { i = i + 1; }
{{ false }}
~~~`,
          summary: "Valid: no run of this code ends.",
          steps: [
            `- The condition «true» never fails, so the loop runs forever.
- A valid triple asks something only of runs that end.
- There are none, so nothing has to reach «false».`,
            "The rules: Lecture 7's [definition of a valid triple](L/lecture07-reasoning/notes.html#a-triple), and Lecture 8's [Does the loop end?](L/lecture08-loops/notes.html#does-the-loop-end), where all three checks pass for «while (true) { }» with the postcondition «false».",
          ],
        },
        {
          label: "b", heading: "Triple b", key: ["F"],
          prompt: `~~~
{{ true }}
while (b) { }
{{ false }}
~~~`,
          summary: "Not valid: some runs end, and no state makes «false» true.",
          steps: [
            `Counterexample: «b» is false.
- The loop's condition is false, so the loop ends at once.
- The run ends, and «false» is false.`,
            "When «b» is true, the run never ends and asks nothing. But every run that does end has to reach the last claim, and this one does not.",
            TRIPLE_RULE,
          ],
        },
        {
          label: "c", heading: "Triple c", key: ["F"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i < n) { i = i + 1; }
{{ i = n }}
~~~`,
          summary: "Not valid: when «n» is negative, the loop ends at once with «i» not «n».",
          steps: [
            "- The loop ends when «n <= i», which allows «i» greater than «n».",
            `Counterexample: «n = -3».
- «0 < -3» is false, so the body never runs.
- The run ends with «i = 0», and «0 = -3» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "d", heading: "Triple d", key: ["T"],
          prompt: `~~~
{{ true }}
int i = 1;
while (i != 10) { i = i + 2; }
{{ false }}
~~~`,
          summary: "Valid: no run of this code ends.",
          steps: [
            `- «i» starts odd, and each pass adds 2, so «i» stays odd: 1, 3, 5, and so on.
- 10 is even, so «i != 10» never fails, and the loop runs forever.
- With no run that ends, nothing has to reach «false».`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "e", heading: "Triple e", key: ["T"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i != n) { i = i + 1; }
{{ i = n }}
~~~`,
          summary: "Valid: every run that ends, ends with «i = n».",
          steps: [
            `- The loop can end only when its condition fails, that is, when «i = n».
- When «0 <= n», «i» counts up from 0 and reaches «n», so the run ends with «i = n».
- When «n < 0», «i» counts up from 0 and never reaches «n», so the run never ends and asks nothing.`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "f", heading: "Triple f", key: ["F"],
          prompt: `~~~
{{ true }}
int i = 0;
while (i != 10) { i = i + 5; }
{{ false }}
~~~`,
          summary: "Not valid: this loop ends, and no state makes «false» true.",
          steps: [
            `- «i» is 0, then 5, then 10, and the condition fails.
- So the one run ends, in the state «i = 10», where «false» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "g", heading: "Triple g", key: ["T"],
          prompt: `~~~
{{ true }}
while (b) { }
{{ not b }}
~~~`,
          summary: "Valid: every run that ends, ends with «not b».",
          steps: [
            `- When «b» is false, the loop ends at once, and «not b» is true.
- When «b» is true, the empty body never changes «b», so the run never ends and asks nothing.`,
            TRIPLE_AND_END,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q2 */
  {
    id: "mock-q2", q: 2, title: "Specification Strength", points: "36 points, 6 per box",
    listing: `Consider four possible specifications for a method «static void sort(List<Integer> list)». A list is in non-decreasing order when each element is less than or equal to the next one.

~~~
Spec A
  @requires list is non-null
  @modifies list
  @effects rearranges the elements of list into non-decreasing order

Spec B
  @requires list is non-null
  @modifies list
  @effects rearranges the elements of list into non-decreasing order
            and removes duplicates, keeping one copy of each value

Spec C
  @requires list is non-null, and no two of its elements are equal
  @modifies list
  @effects rearranges the elements of list into non-decreasing order

Spec D
  @modifies list
  @effects if list is null, does nothing; otherwise
            rearranges the elements of list into non-decreasing order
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
          summary: "Incomparable: they ask the same, and where «list» has two equal elements each promises a result the other forbids.",
          steps: [
            `The preconditions are the same.
- Both ask a non-null «list».`,
            `The postconditions disagree.
- Where no two elements are equal, B removes nothing, so they agree.
- On «[1, 1]», A allows only «[1, 1]» and B allows only «[1]».
- So A allows a result B forbids, and B allows a result A forbids.
- B does not promise more than A by removing duplicates. A promises that every element is still there, as many times as before, and B's result breaks that promise.`,
            `Two implementations that show it:
- «Collections.sort(list);» meets A and not B.
  - It rearranges the elements into non-decreasing order, as A asks.
  - On «[1, 1]» it leaves «[1, 1]», and B asks for «[1]».
- One that sorts «list» and then removes each element equal to the one before it meets B and not A.
  - It leaves one copy of each value, in non-decreasing order, as B asks.
  - On «[1, 1]» it leaves «[1]», and A asks for «[1, 1]».`,
            STRENGTH,
          ],
        },
        {
          label: "b", heading: "A and C", key: ["S"],
          summary: "Stronger: A asks less than C and promises the same.",
          steps: [
            `A's precondition is weaker.
- Both ask a non-null «list»; C also asks that no two of its elements be equal.`,
            `The postconditions are the same.
- Both allow one result: the elements of «list» in non-decreasing order.`,
            `An implementation that shows it:
- One that sorts «list» when no two of its elements are equal, and otherwise clears it, meets C and not A.
  - Where no two elements are equal, it does what C asks.
  - On «[1, 1]» it leaves «[]», and A asks for «[1, 1]».`,
            STRENGTH,
          ],
        },
        {
          label: "c", heading: "A and D", key: ["W"],
          summary: "Weaker: A asks more than D and promises the same on the calls A allows.",
          steps: [
            `D's precondition is weaker.
- D asks nothing; A asks a non-null «list».`,
            `The postconditions agree on the calls A allows.
- A allows only calls where «list» is non-null, so compare them on those calls.
- There both allow one result: the elements of «list» in non-decreasing order.
- D promises more only where «list» is null, which A's precondition rules out.`,
            `An implementation that shows it:
- «Collections.sort(list);» meets A and not D.
  - Where «list» is non-null, it rearranges the elements into non-decreasing order, as A asks.
  - On a null «list» it throws a «NullPointerException», and D asks that the call do nothing.`,
            STRENGTH,
          ],
        },
        {
          label: "d", heading: "B and C", key: ["S"],
          summary: "Stronger: B asks less than C and promises the same on the calls C allows.",
          steps: [
            `B's precondition is weaker.
- Both ask a non-null «list»; C also asks that no two of its elements be equal.`,
            `The postconditions agree on the calls C allows.
- C allows only calls where «list» is non-null with no two elements equal, so compare them on those calls.
- There B removes nothing, so B's one result is the elements in non-decreasing order: C's one result.
- B promises more only on a list with two equal elements, which C's precondition rules out.`,
            `An implementation that shows it:
- One that sorts «list» when no two of its elements are equal, and otherwise clears it, meets C and not B.
  - Where no two elements are equal, it does what C asks.
  - On «[1, 1]» it leaves «[]», and B asks for «[1]».`,
            STRENGTH,
          ],
        },
        {
          label: "e", heading: "B and D", key: ["I"],
          summary: "Incomparable: D asks less than B, but where «list» has two equal elements each promises a result the other forbids.",
          steps: [
            `D's precondition is weaker.
- D asks nothing; B asks a non-null «list».
- So B cannot be stronger than D.`,
            `The postconditions disagree on the calls B allows.
- B allows only calls where «list» is non-null, so compare them on those calls.
- Where no two elements are equal, B removes nothing, so they agree.
- On «[1, 1]», B allows only «[1]» and D allows only «[1, 1]».
- So D allows a result B forbids, and D cannot be stronger than B either.`,
            `Two implementations that show it:
- One that sorts «list» and then removes each element equal to the one before it meets B and not D.
  - It leaves one copy of each value, in non-decreasing order, as B asks.
  - On «[1, 1]» it leaves «[1]», and D asks for «[1, 1]».
- One that does nothing on a null «list», and otherwise sorts it, meets D and not B.
  - Where «list» is null it does nothing, and otherwise it rearranges the elements into non-decreasing order, as D asks.
  - On «[1, 1]» it leaves «[1, 1]», and B asks for «[1]».`,
            STRENGTH,
          ],
        },
        {
          label: "f", heading: "C and D", key: ["W"],
          summary: "Weaker: C asks more than D and promises the same on the calls C allows.",
          steps: [
            `D's precondition is weaker.
- D asks nothing; C asks a non-null «list» with no two elements equal.`,
            `The postconditions agree on the calls C allows.
- C allows only calls where «list» is non-null with no two elements equal, so compare them on those calls.
- There both allow one result: the elements of «list» in non-decreasing order.
- D promises more only on a null list or one with two equal elements, which C's precondition rules out.`,
            `An implementation that shows it:
- One that sorts «list» when no two of its elements are equal, and otherwise clears it, meets C and not D.
  - Where no two elements are equal, it does what C asks.
  - On «[1, 1]» it leaves «[]», and D asks for «[1, 1]».`,
            STRENGTH,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q3 */
  {
    id: "mock-q3", q: 3, title: "Loop Checks: Find the First Open Locker", points: "34 points, 2 per box",
    listing: `A row of lockers is an array «open», where «open[j]» says whether locker «j» is open. Every variable here is an «int», except «open». You may assume no arithmetic here ever overflows.

For nonnegative integers, «/» drops the remainder: «7 / 2» is 3.

Write «n» for «open.length», and «k» for the answer «firstOpen» must return: the index of the first open locker, or «n» if every locker is closed. So «0 <= k», «k <= n», and for each index «j» of «open», «open[j]» is true exactly when «k <= j».

«R» is short for «0 <= lo and lo <= hi and hi <= n».

~~~
/**
 * @requires open != null, and every closed locker comes before
 *     every open one
 * @return the index of the first open locker, or open.length if
 *     every locker is closed
 */
static int firstOpen(boolean[] open) {
    int lo = 0;
    int hi = open.length;
    {{ P: lo = 0 and hi = n }}

    {{ Inv: I }}
    while (lo < hi) {
        int mid = lo + (hi - lo) / 2;
        if (open[mid]) {
            hi = mid;
        } else {
            lo = mid + 1;
        }
    }
    {{ Q: lo = k }}
    return lo;
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is a candidate loop invariant «I». Each uses «R», short for «0 <= lo and lo <= hi and hi <= n». With «P» and «Q» the precondition and postcondition labeled in the code, and «b» the loop's condition, the rule for a while loop asks three checks of «I»:
- Check (1): «P» implies «I».
- Check (2): «{{ I and b }} body {{ I }}» is valid.
- Check (3): «I and not b» implies «Q».

Every check may use what the text above the code says about «open», «n», and «k», since the loop changes none of them; only check (1) may use «P». Checks (2) and (3) start from any state where their claims are true, even one the loop never reaches. For each candidate «I», choose **Y** if the check passes or **N** if it fails.`,
        boxes: LOOP_BOXES,
        items: [
          {
            label: "a", heading: "Candidate a: «I» = «R and lo <= k»", key: ["Y", "Y", "N"],
            summary: "It holds at every condition check, but it is too weak at the exit: it bounds «k» from below only, so it allows an exit state where «lo» is less than «k».",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n», and «0 <= n», since no array has a negative length. So «R» holds.
- «lo = 0» and «0 <= k», so «lo <= k».`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo <= mid» and «mid < hi»: «mid» is «lo» plus half the width «hi - lo», rounded down, which is at least 0 and less than the width.
- «0 <= lo» and «hi <= n», so «mid» is an index of «open».
- If «open[mid]» is true, the body sets «hi» to «mid».
  - «lo <= mid» and «mid < hi <= n», so «R» holds again.
  - «lo» does not change, so «lo <= k» still holds.
- If «open[mid]» is false, then «mid < k», and the body sets «lo» to «mid + 1».
  - «mid + 1 <= hi», and «0 <= mid + 1», so «R» holds again.
  - «mid < k», so «mid + 1 <= k».`,
              `Check (3) fails.
- The check: «I and not b» implies «Q».
- «I» says nothing about how «k» compares with «hi».
- A counterexample: «open» is «{false}», so «n = 1» and «k = 1», with «lo = 0» and «hi = 0».
  - «I» is true: «0 <= lo», «lo <= hi», «hi <= n», and «0 <= 1».
  - «not b» is true: «0 < 0» is false.
  - «Q» fails: «lo» is 0, not 1.
  - No run reaches this state, but the check asks about every state where «I and not b» is true.`,
              WHILE_RULE,
            ],
          },
          {
            label: "b", heading: "Candidate b: «I» = «R and lo <= k and k <= hi and hi = n»", key: ["Y", "N", "Y"],
            summary: "It is true at the start and strong enough at the exit, but a pass that finds an open locker moves «hi» below «n».",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n», and «0 <= n», so «R» and «hi = n» hold.
- «0 <= k» and «k <= n» give «lo <= k» and «k <= hi».`,
              `Check (2) fails.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- A pass that finds «open[mid]» true sets «hi» to «mid», and «mid < hi».
- A counterexample: «open» is «{true}», so «n = 1» and «k = 0», with «lo = 0» and «hi = 1».
  - «I and b» is true: «hi = n» and «0 < 1».
  - «mid» is 0, and «open[0]» is true, so the body sets «hi» to 0.
  - «I» fails: «hi» is 0, not 1.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «lo <= hi» and «not lo < hi» give «lo = hi».
- Then «lo <= k» and «k <= hi» give «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
          {
            label: "c", heading: "Candidate c: «I» = «R and lo = k»", key: ["N", "Y", "Y"],
            summary: "Each pass keeps it, and it gives «Q» at once, but it is false at the start of any call whose first locker is closed.",
            steps: [
              `Check (1) fails.
- The check: «P» implies «I».
- «P» gives «lo = 0», but «k» is 0 only when locker 0 is open or there are no lockers.
- A counterexample: «open» is «{false}», so «n = 1» and «k = 1», with «lo = 0» and «hi = 1».
  - «P» is true.
  - «I» fails: «lo» is 0, not 1.`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo <= mid» and «mid < hi»: «mid» is «lo» plus half the width «hi - lo», rounded down, which is at least 0 and less than the width.
- «0 <= lo» and «hi <= n», so «mid» is an index of «open».
- «lo = k», so «k <= mid», and «open[mid]» is true.
- So the body sets «hi» to «mid».
  - «lo <= mid» and «mid < hi <= n», so «R» holds again.
  - «lo» does not change, so «lo = k» still holds.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «I» has «lo = k», which is «Q», whatever «hi» is.`,
              WHILE_RULE,
            ],
          },
          {
            label: "d", heading: "Candidate d: «I» = «R and lo <= k and k <= hi»", key: ["Y", "Y", "Y"],
            summary: "It proves «{{ P }} while ... {{ Q }}» valid: all three checks pass.",
            steps: [
              `Check (1) passes.
- The check: «P» implies «I».
- «P» gives «lo = 0» and «hi = n», and «0 <= n», so «R» holds.
- «0 <= k» and «k <= n» give «lo <= k» and «k <= hi».`,
              `Check (2) passes.
- The check: «{{ I and b }} body {{ I }}» is valid: a pass that begins with «I and b» ends with «I».
- «lo < hi», so «lo <= mid» and «mid < hi»: «mid» is «lo» plus half the width «hi - lo», rounded down, which is at least 0 and less than the width.
- «0 <= lo» and «hi <= n», so «mid» is an index of «open».
- If «open[mid]» is true, then «k <= mid», and the body sets «hi» to «mid».
  - «lo <= mid» and «mid < hi <= n», so «R» holds again.
  - «k <= mid», so «k <= hi» holds again; «lo» does not change.
- If «open[mid]» is false, then «mid < k», and the body sets «lo» to «mid + 1».
  - «mid + 1 <= hi», and «0 <= mid + 1», so «R» holds again.
  - «mid < k», so «lo <= k» holds again; «hi» does not change.`,
              `Check (3) passes.
- The check: «I and not b» implies «Q».
- «lo <= hi» and «not lo < hi» give «lo = hi».
- Then «lo <= k» and «k <= hi» give «lo = k», which is «Q».`,
              WHILE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

This part is about whether the loop ends. One way to show that a loop ends is to find a quantity that counts down: an integer that is never below 0 when the loop tests its condition, and that every pass makes smaller. Then the loop can make only so many passes.

Each row is a quantity written with the variables «lo» and «hi». For each quantity, choose:
- **Y** if, for every array «open» that «@requires» allows, both of these hold:
  - its value is at least 0 each time the loop tests «lo < hi»
  - each pass of the loop makes its value smaller
- **N** if, for some such array, one of the two fails`,
        boxes: [{ label: "Counts down?", options: YN }],
        items: [
          {
            label: "e", heading: "«hi - lo»", key: ["Y"],
            summary: "Yes: it is the number of lockers left to search, and each pass removes at least one.",
            steps: [
              `- It is an integer, since «lo» and «hi» are «int»s.
- It is at least 0 at each condition check, since «lo <= hi» holds there.
  - It holds at the first, where «lo = 0» and «hi = n».
  - A pass begins with «lo < hi», so «lo <= mid» and «mid < hi», and either branch leaves «lo <= hi».
- Each pass makes it smaller.
  - «lo < hi», so «lo <= mid» and «mid < hi»: «mid» is «lo» plus half the width «hi - lo», rounded down, which is at least 0 and less than the width.
  - Setting «hi» to «mid» makes «hi» smaller.
  - Setting «lo» to «mid + 1» makes «lo» larger.`,
              LOOP_END,
            ],
          },
          {
            label: "f", heading: "«hi»", key: ["N"],
            summary: "No: a pass that finds a closed locker leaves «hi» as it was.",
            steps: [
              `A counterexample: «open» is «{false}».
- At the first condition check, «lo = 0» and «hi = 1».
- «mid» is 0, and «open[0]» is false, so the pass sets «lo» to 1.
- At the next condition check, «hi» is still 1, so the pass did not make it smaller.`,
              LOOP_END,
            ],
          },
          {
            label: "g", heading: "«hi - 2 * lo»", key: ["N"],
            summary: "No: every pass makes it smaller, but it can go below 0 while the loop still runs.",
            steps: [
              `A counterexample: «open» is «{false, false, false}».
- At the first condition check, «lo = 0» and «hi = 3», so the quantity is 3.
- «mid» is 1, and «open[1]» is false, so the pass sets «lo» to 2.
- At the next condition check, «lo = 2» and «hi = 3», and the quantity is «3 - 4», which is -1.`,
              LOOP_END,
            ],
          },
          {
            label: "h", heading: "«2 * hi - lo»", key: ["Y"],
            summary: "Yes: it is «hi + (hi - lo)», a sum of two quantities that are never negative, and each pass makes the second smaller without making the first larger.",
            steps: [
              `- It is an integer, since «lo» and «hi» are «int»s.
- It is at least 0 at each condition check.
  - «lo» starts at 0 and never gets smaller, and «lo <= hi» holds there: it holds at the first, and a pass that begins with «lo < hi» has «lo <= mid» and «mid < hi», so either branch leaves «lo <= hi».
  - So «0 <= hi» and «0 <= hi - lo», and their sum is at least 0.
- Each pass makes it smaller.
  - Each pass makes «hi - lo» smaller: «lo <= mid» and «mid < hi», so setting «hi» to «mid» makes «hi» smaller, and setting «lo» to «mid + 1» makes «lo» larger.
  - No pass makes «hi» larger: one branch makes it «mid», which is less than «hi», and the other leaves it as it was.`,
              LOOP_END,
            ],
          },
          {
            label: "i", heading: "«hi - lo - 1»", key: ["N"],
            summary: "No: at the last condition check, «lo = hi», so it is -1.",
            steps: [
              `A counterexample: «open» is empty.
- At the first condition check, «lo = 0» and «hi = 0», so the quantity is -1, which is below 0.
- Each pass of any call makes it smaller, but it must also be at least 0 at each condition check, the last one included.`,
              LOOP_END,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q4 */
  {
    id: "mock-q4", q: 4, title: "A Time Represented by Seconds", points: "36 points, 6 per box",
    listing: `Here is a class «Time», with its specification in Javadoc comments. Use a 24-hour clock with exactly 60 seconds per minute, 60 minutes per hour, and 24 hours per day. You may assume no arithmetic here ever overflows.

~~~
/** A time of day, from 00:00:00 through 23:59:59. */
class Time {
    private int seconds; // RI: ... AF(this) = ...

    /**
     * @requires 0 <= h < 24 and 0 <= m < 60 and 0 <= s < 60
     * @effects makes the time h:m:s
     */
    Time(int h, int m, int s) { seconds = 3600 * h + 60 * m + s; }

    /**
     * @modifies this
     * @effects advances by one second, wrapping 23:59:59 to 00:00:00
     */
    void tick() {
        seconds = seconds + 1;
        if (seconds == 86400) { seconds = 0; }
    }
}
~~~

All expressions below use Java integer arithmetic. For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «125 / 60» is 2 and «125 % 60» is 5.`,
    parts: [
      {
        intro: `**Part 1**

Assume every call satisfies its precondition. For each claim, choose:
- **T** if it is true of every «Time» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every object?", options: RI_OPTS }],
        items: [
          {
            label: "a", heading: "«0 <= seconds»", key: ["T"],
            summary: "True: the constructor and «tick()» keep «seconds» nonnegative.",
            steps: [
              `- The constructor's three arguments are nonnegative. Its sum «3600 * h + 60 * m + s» is therefore nonnegative.
- «tick()» may assume the claim when it is called, since the constructor or the call before it left the claim true. So «seconds» is at least 0.
- «tick()» adds 1, then either keeps that value or sets it to 0.
- Both possible results are nonnegative.`,
              RI_RULE,
            ],
          },
          {
            label: "b", heading: "«seconds % 3600 < 60»", key: ["F"],
            summary: "False: this remainder counts seconds within the hour, which can include whole minutes.",
            steps: [
              `A counterexample:
- «new Time(0, 1, 0)» stores «seconds = 60».
- «60 % 3600» is 60, so «60 < 60» is false.
- The second within the minute is 0, but 60 seconds have passed within the hour.`,
              RI_RULE,
            ],
          },
          {
            label: "c", heading: "«seconds / 3600 < 24»", key: ["T"],
            summary: "True: this counts the whole hours since midnight, and «tick()» resets «seconds» before it returns at midnight.",
            steps: [
              `The constructor makes it true.
- The largest legal arguments are 23, 59, and 59.
- They give «seconds = 86399», and «86399 / 3600» is 23.`,
              `«tick()» keeps it true on return.
- «tick()» may assume the claim when it is called, since the constructor or the call before it left the claim true. So «seconds» is at most 86399.
- If «seconds < 86399», adding 1 leaves it at most 86399, so the quotient is at most 23.
- If «seconds = 86399», adding 1 makes it 86400, and «86400 / 3600» is 24. The next line resets it to 0 before returning.
- The claim may be false inside the method. It is true again when no method is running.`,
              RI_RULE,
            ],
          },
          {
            label: "d", heading: "«seconds % 60 = 0»", key: ["F"],
            summary: "False: a time need not fall exactly on a minute boundary.",
            steps: [
              `A counterexample:
- On «new Time(0, 0, 0)», call «tick()» once.
- «seconds» becomes 1, and «1 % 60» is 1.
- No method is running, and «1 = 0» is false.`,
              RI_RULE,
            ],
          },
          {
            label: "e", heading: "«seconds / 60 < 60»", key: ["F"],
            summary: "False: this counts the whole minutes since midnight, not the minutes within the hour.",
            steps: [
              `A counterexample:
- «new Time(1, 0, 0)» stores «seconds = 3600».
- «3600 / 60» is 60, so «60 < 60» is false.`,
              RI_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Which is the abstraction function? Choose its letter. Each triple gives the hour, minute within the hour, and second within the minute, in that order:
- **A.** «(seconds / 3600, seconds / 60, seconds % 60)»
- **B.** «(seconds / 3600, seconds % 60, (seconds / 60) % 60)»
- **C.** «(seconds / 3600, seconds % 3600, seconds % 60)»
- **D.** «(seconds / 3600, (seconds / 60) % 60, seconds % 60)»`,
        boxes: [{ label: "AF(this) = option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«AF(this)»", key: ["D"],
            summary: "D: division counts whole hours or minutes, and the remainders give the parts within the hour and minute.",
            steps: [
              `Recover the three parts:
- «seconds / 3600» counts the whole hours since midnight.
- «seconds / 60» counts the whole minutes since midnight. Taking «% 60» removes the whole groups of 60 minutes.
- «seconds % 60» gives the seconds left after all whole minutes.`,
              `One time tells the options apart:
- «new Time(1, 2, 3)» stores «seconds = 3723».
- The specification gives 01:02:03.
  - A gives «(1, 62, 3)», with total minutes since midnight.
  - B gives «(1, 3, 2)», with minutes and seconds exchanged.
  - C gives «(1, 123, 3)», with seconds within the hour.
  - D gives «(1, 2, 3)».`,
              `At midnight:
- «tick()» changes the representation of 23:59:59 from 86399 to 0.
- D maps 0 to «(0, 0, 0)», as the specification requires.`,
              AF_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q5 */
  {
    id: "mock-q5", q: 5, title: "Subtyping: A Store of Notes", points: "32 points, 4 per box",
    listing: `Here is a class «NoteStore», after the two exceptions it uses: «StorageException», and its subclass «CorruptException». Imports are not shown; every file has the ones it needs. The words of a note are separated by spaces. Notes are numbered from 0.

~~~
public class StorageException extends Exception {}
public class CorruptException extends StorageException {}

/** A list of notes, each a non-null string, kept in storage. */
public class NoteStore {
    /**
     * @requires 0 <= i < size()
     * @return a new list containing the words of note i, in the order they appear in the note
     * @throws StorageException if note i could not be read
     */
    public List<String> words(int i) throws StorageException { ... }
    /**
     * @requires note != null
     * @modifies this
     * @effects adds note at the end of the list of notes
     * @return the index of the new note
     */
    public int add(String note) { ... }
    /** @return the number of notes */
    public int size() { ... }
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is the only method declared in «class LocalStore extends NoteStore». «LocalStore» inherits «NoteStore»'s other methods. Consider each row alone. Its «...» stands for a body with no error of its own, so only the lines shown can be at fault. For each row, choose:
- **Y** if «javac» accepts «LocalStore»
- **N** if «javac» refuses it`,
        boxes: [{ label: "Compiles?", options: COMPILES }],
        items: [
          {
            label: "a", heading: "Row a", key: ["Y"],
            prompt: `~~~
public ArrayList<String> words(int i) { ... }
~~~`,
            summary: "Accepted: the override returns a subtype of «List<String>» and declares fewer checked exceptions.",
            steps: [
              `- «ArrayList<String>» is a Java subtype of «List<String>», so a client promised a list still gets one.
- It declares no checked exception, and an override may declare fewer than the method it overrides.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["N"],
            prompt: `~~~
public Collection<String> words(int i)
        throws StorageException { ... }
~~~`,
            summary: "Refused: «Collection<String>» is a supertype of «List<String>», and an override may never return a supertype.",
            steps: [
              `- A client of «NoteStore» may call «get(0)» on what «words» returns.
- Only a list is sure to have «get».`,
              COMPILER_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["N"],
            prompt: `~~~
public List<String> words(int i)
        throws IOException { ... }
~~~`,
            summary: "Refused: «IOException» is a checked exception that «NoteStore»'s «words» does not declare.",
            steps: [
              `- «IOException» is not «StorageException» or a subclass of it.
- A client that catches «StorageException» would let an «IOException» pass, though nothing told it to expect one.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "d", heading: "Row d", key: ["Y"],
            prompt: `~~~
public List<String> words(int i)
        throws CorruptException { ... }
~~~`,
            summary: "Accepted: «CorruptException» is a subclass of «StorageException», so the override declares a narrower checked exception.",
            steps: [
              `- An override may declare a subclass of a checked exception that the method it overrides declares.
- A client of «NoteStore» catches «StorageException» or declares it.
- A catch for «StorageException» also catches a «CorruptException».`,
              "The rules: Lecture 14's [What the compiler checks](L/lecture14-subtyping/notes.html#what-the-compiler-checks), and Lecture 13's [The class in a catch](L/lecture13-exceptions/notes.html#the-class-in-a-catch).",
            ],
          },
          {
            label: "e", heading: "Row e", key: ["N"],
            prompt: `~~~
@Override
public int add(Object note) { ... }
~~~`,
            summary: "Refused: «add(Object)» overloads «add(String)» and does not override it, so «@Override» is an error.",
            steps: [
              `- Java tells two methods apart by their names and parameter types.
  - «add(Object)» is a second method beside the inherited «add(String)».
- Without «@Override», «javac» would accept the class, and a client of «NoteStore» would still call «add(String)».
- So an override cannot widen a parameter's type. A subtype can weaken a precondition only in its Javadoc.`,
              COMPILER_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Each row is the only method declared in «class LocalStore extends NoteStore». Inherited methods keep «NoteStore»'s specifications. Every row compiles. Consider each row alone, and judge it by its specification.

A specification promises nothing about a call that breaks its «@requires». «LocalStore» is a behavioral subtype of «NoteStore» if, on every call that meets «NoteStore»'s «@requires», «LocalStore»'s specification promises everything «NoteStore»'s does. For each row, choose:
- **Y** if «LocalStore» is a behavioral subtype of «NoteStore»
- **N** if it is not`,
        boxes: [{ label: "Subtype?", options: SUBTYPE }],
        items: [
          {
            label: "f", heading: "Row f", key: ["N"],
            prompt: `~~~
/**
 * @requires 0 <= i < size()
 * @return a new list containing the words of note i, in alphabetical order
 * @throws StorageException if note i could not be read
 */
public List<String> words(int i) throws StorageException { ... }
~~~`,
            summary: "No: on a call both allow, the two postconditions ask for different lists.",
            steps: [
              `A call that shows it:
- Say note 0 is «"see you soon"», and it can be read.
  - «NoteStore» promises «[see, you, soon]».
  - This version promises «[see, soon, you]».
- No list is both, so an object that meets this version fails «NoteStore»'s specification on this call.`,
              "- The two specifications are incomparable, and a behavioral subtype needs one at least as strong.",
              SUBTYPE_RULE,
            ],
          },
          {
            label: "g", heading: "Row g", key: ["Y"],
            prompt: `~~~
/**
 * @return a new ArrayList containing the words of note i, in
 *     the order they appear in the note, or an empty list if
 *     i < 0 or size() <= i
 * @throws StorageException if note i could not be read
 */
public ArrayList<String> words(int i) throws StorageException { ... }
~~~`,
            summary: "Yes: its precondition is weaker, and on the calls «NoteStore» allows it promises the same and more.",
            steps: [
              `The precondition is weaker.
- «NoteStore» requires «0 <= i < size()». This version requires nothing.`,
              `The postcondition is no weaker on the calls «NoteStore» allows.
- Where «0 <= i < size()», both return the words of note «i», in order, or throw «StorageException».
- This version also promises an «ArrayList», which is a «List».
- The empty list for other «i» is a promise on calls «NoteStore» does not allow, so it breaks none of «NoteStore»'s.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "h", heading: "Row h", key: ["Y"],
            prompt: `~~~
/**
 * @modifies this
 * @effects adds note at the end of the list of notes
 * @return the index of the new note
 * @throws IllegalArgumentException if note == null, and leaves
 *     the list of notes unchanged
 */
public int add(String note) { ... }
~~~`,
            summary: "Yes: it drops the precondition, and promises «NoteStore»'s result on every call «NoteStore» allows.",
            steps: [
              `The precondition is weaker.
- «NoteStore» requires «note != null». This version requires nothing.`,
              `The postcondition is the same on the calls «NoteStore» allows.
- Where «note != null», both add the note at the end and return its index.
- The exception comes only when «note == null», a call «NoteStore»'s clients may not make.
- If «NoteStore» had no «@requires», and its other tags stayed, the answer would be no: it would promise to add a null note, and this version would throw.
- «IllegalArgumentException» is unchecked, so «javac» needs no «throws» clause for it.`,
              SUBTYPE_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q6 */
  {
    id: "mock-q6", q: 6, title: "One Change, One Click: A Waitlist", points: "40 points, 5 per box",
    rawListingPrefix: WAITLIST_SKETCH,
    listing: `In this web app, a click adds a new name to a restaurant's waitlist and shows its place. Code not shown sends its page, which has a box whose id is «name» and a button whose id is «go». The button is in no form.

~~~listing app.js
// show (not shown) displays its argument on the page.
// response.ok is true for a status from 200 to 299.
async function join() {
  const name = document.getElementById("name").value;
  if (name === "") { show("type a name"); return; }
  const fields = new URLSearchParams();
  fields.append("name", name);
  const response = await fetch("/api/waitlist", {method: "POST", body: fields});
  await report(response);
}
async function report(response) {
  const data = await response.json();
  if (response.ok) { show(data.place); }
  else { show(data.message); }
}
document.getElementById("go").onclick = join;
~~~

~~~listing WaitlistServer.java
// names (not shown) is the waitlist, a List<String>. readBody gives the body.
// getPath() gives "/x" for "/x?a=1". parseForm (not shown) turns "a=1&b=" into a map
// from "a" to "1" and "b" to "". sendJson and sendText send a status and a body.
private void handle(HttpExchange exchange) throws IOException {
    String method = exchange.getRequestMethod();
    String path = exchange.getRequestURI().getPath();
    if (!path.equals("/api/waitlist")) {
        sendText(exchange, 404, "text/plain", "Not Found");
    } else if (method.equals("POST")) {
        handleJoin(exchange);
    } else {
        sendJson(exchange, 200, "{\\"waiting\\": " + names.size() + "}");
    }
}
private void handleJoin(HttpExchange exchange) throws IOException {
    String name = parseForm(readBody(exchange)).get("name");
    if (name == null || names.contains(name)) {
        sendJson(exchange, 400, "{\\"message\\": \\"name is missing or taken\\"}");
        return;
    }
    int place = names.size() + 1;
    names.add(name);
    sendJson(exchange, 200, "{\\"place\\": " + place + "}");
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

The server's waitlist holds 3 names: bo, cy and di. A user loads the page, types «ada» in the box, and clicks the button once. Each row is one change to the code, on its own. For each, choose what that click does:
- **A** if ada is added to the waitlist, and the page shows her place, 4
- **B** if ada is added to the waitlist, and the page does not show her place
- **C** if the click sends a request, and ada is not added to the waitlist
- **D** if the click sends no request`,
        boxes: [{ label: "One click", options: ABCD }],
        items: [
          {
            label: "a", heading: "«WaitlistServer.java», line 23 has «201» in place of «200»", key: ["A"],
            summary: "A. «response.ok» is true for 201 too.",
            steps: [
              `- The server adds ada on line 22, before line 23 sends anything.
- 201 is from 200 to 299, so line 13 of «app.js» still finds «response.ok» true.
- The page shows «data.place», 4.`,
              "See [Version numbers](L/lecture22-upgrading/notes.html#version-numbers), which says when «response.ok» is true.",
            ],
          },
          {
            label: "b", heading: "«app.js», line 12 has no «await»", key: ["B"],
            summary: "B. The request is right, so ada is added; the page does not wait for her place.",
            steps: [
              `- «response.json()» returns a promise. Without «await», «data» is that promise, not the object the server sent.
- «response.ok» is still true, so line 13 shows «data.place». A promise has no «place», so that is «undefined», not 4.`,
              "See [What fetch returns](L/lecture12-js/notes.html#what-fetch-returns).",
            ],
          },
          {
            label: "c", heading: "«app.js», line 16 has «join()» in place of «join»", key: ["D"],
            summary: "D. The button is given what a call of «join» returned, not «join».",
            steps: [
              `- With the parentheses, line 16 calls «join» once, when the browser first runs the file. The box is empty then, so line 5 returns before any request.
- «join» is «async», so that call returns a promise. Line 16 sets «onclick» to the promise, and a promise is not a function.
- The browser has no function to run for the click.`,
              "See [Posting](L/lecture12-js/notes.html#posting), on why the line that connects a button has no parentheses.",
            ],
          },
          {
            label: "d", heading: "«app.js», line 9 has no «await»", key: ["A"],
            summary: "A. «report» still runs; «join» only stops waiting for it to finish.",
            steps: [
              `- Line 9 still calls «report», with the response that line 8 waited for. A call of an «async» function runs it, with «await» or without: the last line of Lecture 12's «app.js» calls «load» that way.
- «report» reads the body and shows 4.
- The «await» would matter to code that came after line 9 in «join», and there is none.`,
              "See [One thing at a time](L/lecture12-js/notes.html#one-thing-at-a-time), on what an «async» function returns and what «await» does with it.",
            ],
          },
          {
            label: "e", heading: "«WaitlistServer.java», line 22 is removed", key: ["C"],
            summary: "C. The server answers as if it had added ada, and has not.",
            steps: [
              `- Line 21 works out the place, 4, and line 23 sends it, with the status 200. So the page shows 4.
- With line 22 gone, nothing puts ada on the list: it still holds 3 names.
- The page shows what the server sent, which need not be what the server holds.`,
              "See [Who is the client?](L/lecture12-js/notes.html#who-is-the-client): the page never sees the server's list, only the text of a response.",
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now the code is as printed, with no change, and the waitlist holds bo, cy and di. Each request below is sent to the server. For each, choose the status of the response: 200, 400, or 404. A status may be the answer to more than one row, or to none.`,
        boxes: [{ label: "Status", options: STATUS }],
        items: [
          {
            label: "f", heading: "«POST /api/waitlist», with body «name=bo»", key: ["400"],
            summary: "400. bo is already waiting.",
            steps: [
              `- The path and the method are right, so «handleJoin» runs.
- The body has «name», so line 16 gives «"bo"», not «null».
- «names.contains("bo")» is true, so line 18 sends 400.`,
              "See [A request is text](L/lecture09-web/notes.html#a-request-is-text), on a status in the 400s.",
            ],
          },
          {
            label: "g", heading: "«GET /api/waitlist?name=ada»", key: ["200"],
            summary: "200. This server answers a GET of that path, and adds nobody.",
            steps: [
              `- «getPath()» gives «/api/waitlist», without the part after the «?», so line 7's test is false.
- The method is GET, so line 12 sends 200 with the count, 3.
- The name in the URL is never read.`,
              "See [GET asks, POST changes](L/lecture09-web/notes.html#get-asks-post-changes).",
            ],
          },
          {
            label: "h", heading: "«POST /api/waitlist», with body «name=»", key: ["200"],
            summary: "200. To this server an empty name is a name.",
            steps: [
              `- The body has «name» with nothing after the «=», so line 16 gives the empty string, which is not «null».
- The list does not hold the empty string, so line 17's test is false.
- Line 22 adds it, and line 23 sends 200 with the place, 4.
- The page never sends this body, since line 5 of «app.js» stops an empty box. A program other than the page can send any request.`,
              "See [The manual, on every request](L/lecture09-web/notes.html#the-manual-on-every-request).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q7 */
  {
    id: "mock-q7", q: 7, title: "Test Coverage: In Order", points: "32 points, 2 per box",
    listing: `Here is a method, with its specification in Javadoc comments. Its code has one mistake. Don't fix it.

~~~
/**
 * Says whether an array is in order.
 *
 * @param a the array to check; must be non-null
 * @return true if no element of a is smaller than the element
 *     before it, and false otherwise
 */
static boolean inOrder(int[] a) {
    for (int i = 1; i < a.length - 1; i++) {
        if (a[i] < a[i - 1]) {
            return false;
        }
    }
    return true;
}
~~~`,
    parts: [{
      intro: `Each row lists arrays. For each array «a» in a row, one test calls «inOrder(a)» and checks the result against the specification. Count the whole «for» line, «i++» included, as one statement. For each row, answer each question about its tests:
- **Y** for yes
- **N** for no`,
      boxes: COV_BOXES,
      items: [
        {
          label: "a", heading: "«{2, 1}»", key: ["N", "N", "N", "Y"],
          summary: "Its one test finds the mistake without running the loop's body at all.",
          steps: [
            `Statement coverage: no.
- «a.length - 1» is 1, and «i» starts at 1, so the loop's condition «1 < 1» is false at once.
- So the «if» never runs, and neither does «return false».`,
            `Branch coverage: no.
- The loop's condition is never true, and the «if» takes neither of its branches.`,
            `Loop coverage: no.
- The body runs zero times.
- No test runs it once, or more than once.`,
            `Some test fails: yes.
- 1 is smaller than the 2 before it, so the specification asks for «false».
- The body never runs, so the method returns «true».`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "b", heading: "«{}», «{1, 2}», «{2, 1, 3}»", key: ["Y", "N", "N", "N"],
          summary: "Its tests run every statement, but the «if»'s condition is never false, and no test runs the loop's body more than once.",
          steps: [
            `Statement coverage: yes.
- On «{}» the loop ends at once, and «return true» runs.
- On «{2, 1, 3}» the body runs with «i» at 1. 1 is smaller than 2, so «return false» runs.
- No test here runs «i++», which the page counts with the rest of the «for» line.
- So every statement in the method runs.`,
            `Branch coverage: no.
- The body runs only once in all, on «{2, 1, 3}», and there the «if»'s condition is true.
- No test makes it false.`,
            `Loop coverage: no.
- The body runs zero times on «{}».
- It runs zero times on «{1, 2}» too: «a.length - 1» is 1, and «1 < 1» is false.
- It runs once on «{2, 1, 3}».
- No test runs it more than once.`,
            `Some test fails: no.
- «{}» and «{1, 2}» are in order, and the method returns «true».
- «{2, 1, 3}» is not, and the method returns «false».
- The mistake shows only when the last element is smaller than the one before it and no earlier element is. No array here ends so.`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "c", heading: "«{5}», «{3, 2, 1}», «{1, 3, 2, 4}»", key: ["Y", "Y", "Y", "N"],
          summary: "It has all three kinds of coverage, and still every test passes.",
          steps: [
            `Statement coverage: yes.
- On «{5}» the loop ends at once, and «return true» runs.
- On «{3, 2, 1}» the body runs with «i» at 1. 2 is smaller than 3, so «return false» runs.
- So every statement in the method runs.`,
            `Branch coverage: yes.
- The loop's condition is a branch too: true before each run of the body, and false on «{5}», where the loop ends.
- The «if»'s condition is true on «{3, 2, 1}».
- It is false on «{1, 3, 2, 4}» with «i» at 1, since 3 is not smaller than 1.`,
            `Loop coverage: yes.
- The body runs zero times on «{5}».
- It runs once on «{3, 2, 1}»: that run returns.
- It runs twice on «{1, 3, 2, 4}»: with «i» at 2, 2 is smaller than 3, and that run returns.`,
            `Some test fails: no.
- «{5}» is in order, and the method returns «true».
- «{3, 2, 1}» and «{1, 3, 2, 4}» are not, and the method returns «false» on each.
- The mistake shows only when the last element is smaller than the one before it and no earlier element is. No array here ends so.`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "d", heading: "«{1, 3, 2}», «{3, 1, 2}»", key: ["Y", "Y", "N", "Y"],
          summary: "Its two tests run every statement and take every branch, and one of them fails, but each runs the loop's body exactly once.",
          steps: [
            `Statement coverage: yes.
- On «{1, 3, 2}» the body runs with «i» at 1. 3 is not smaller than 1, the loop ends, and «return true» runs.
- On «{3, 1, 2}» the body runs with «i» at 1. 1 is smaller than 3, so «return false» runs.
- So every statement in the method runs.`,
            `Branch coverage: yes.
- The loop's condition is a branch too: true before each run of the body, and false on «{1, 3, 2}», where the loop ends.
- The «if»'s condition is false on «{1, 3, 2}», and true on «{3, 1, 2}».`,
            `Loop coverage: no.
- The body runs once in each test.
- No test runs it zero times, or more than once.`,
            `Some test fails: yes.
- In «{1, 3, 2}», 2 is smaller than the 3 before it, so the specification asks for «false».
- The body never runs with «i» at 2, so the method never compares 2 with 3, and returns «true».`,
            COVERAGE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q8 */
  {
    id: "mock-q8", q: 8, title: "Generics: Refused, Throws, or Runs?", points: "36 points, 6 per box",
    listing: `A class has «import java.util.*;» and these two methods:

~~~
static <T> void copy(List<T> from, List<T> to) { to.addAll(from); }
static <T> void pour(List<? extends T> from, List<T> to) { to.addAll(from); }
~~~

A method of the class starts with these three lines:

~~~
List<Integer> ints = new ArrayList<>(List.of(1, 2));
List<Number> nums = new ArrayList<>();
List<Object> things = new ArrayList<>();
~~~

«Integer» is a Java subtype of «Number», and «Number» of «Object».`,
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
Integer[] arr = {1, 2};
Object[] objs = arr;
objs[0] = "x";
~~~`,
          summary: "B. All three lines compile; the third throws when it runs.",
          steps: [
            `- An «Integer[]» is accepted where an «Object[]» is expected, and a «String» may be stored in an «Object[]» as far as «javac» checks.
- «objs» and «arr» are one array, made to hold «Integer»s. It keeps that, so storing a «String» in it throws «ArrayStoreException».`,
            "The rule: Lecture 17's [Arrays took the other answer](L/lecture17-generics/notes.html#arrays-took-the-other-answer).",
          ],
        },
        {
          label: "b", heading: "Row b", key: ["A"],
          prompt: `~~~
List<Object> objs = ints;
objs.add("x");
~~~`,
          summary: "A. «javac» refuses the first line.",
          steps: [
            `- A «List<Integer>» is not a «List<Object>»: the type arguments must be the same.
- If it were accepted, the second line would put a «String» in a list of «Integer»s. With lists, «javac» finds the mistake that, with an array, Java finds only when the program runs.`,
            "The rule: Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products).",
          ],
        },
        {
          label: "c", heading: "Row c", key: ["A"],
          prompt: `~~~
copy(ints, nums);
~~~`,
          summary: "A. No one «T» fits both lists, so «javac» refuses the call.",
          steps: [
            `- «T = Integer» needs «nums» to be a «List<Integer>», and it is a «List<Number>».
- «T = Number» needs «ints» to be a «List<Number>», and a «List<Integer>» is not one.`,
            "The rule: Lecture 17's [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products); its Exercise 6 has this «copy».",
          ],
        },
        {
          label: "d", heading: "Row d", key: ["C"],
          prompt: `~~~
pour(ints, nums);
~~~`,
          summary: "C. «T = Number» fits both lists.",
          steps: [
            `- «nums» is a «List<Number>», which is «List<T>».
- «ints» is a «List<Integer>», and «Integer» is a «Number», so it is a «List<? extends Number>».
- The call adds 1 and 2 to «nums», each of them a «Number».`,
            WILDCARD_RULE,
          ],
        },
        {
          label: "e", heading: "Row e", key: ["B"],
          prompt: `~~~
things.add(1);
String s = (String) things.get(0);
~~~`,
          summary: "B. Both lines compile; the cast throws when it runs.",
          steps: [
            `- A «List<Object>» takes any object, so «add(1)» compiles.
- «get» returns an «Object», and «javac» accepts a cast from «Object» to «String»: it cannot tell what the object will be.
- The object is an «Integer», so the cast throws «ClassCastException».`,
            "The rule: Lecture 17's [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).",
          ],
        },
        {
          label: "f", heading: "Row f", key: ["C"],
          prompt: `~~~
pour(ints, things);
Integer first = (Integer) things.get(0);
~~~`,
          summary: "C. Both lines compile, and the cast succeeds when it runs.",
          steps: [
            `- «T = Object» fits both lists: «things» is a «List<Object>», and «ints» is a «List<? extends Object>».
- «get» returns an «Object», and «javac» accepts the cast to «Integer».
- The call put 1 and 2 in «things», so the object is an «Integer», and the cast does not throw.`,
            "The rules: Lecture 17's [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less) and [A queue of anything](L/lecture17-generics/notes.html#a-queue-of-anything).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q9 */
  {
    id: "mock-q9", q: 9, title: "Wrappers: A Theater", points: "36 points, 3 per box",
    listing: `A wrapper is an object that holds another object in a field, and does its work by calling that object's methods. Three kinds of wrapper:
- An **adapter** gives the wrapped object an interface its class lacks.
- A **decorator** keeps the wrapped object's interface and changes what a call does.
- A **proxy** keeps the wrapped object's interface and controls access to that object: when it is made, or which callers may use it.

A decorator and a proxy can overlap. A wrapper that controls access is a proxy, even where it also changes what a call does.

Each class below implements «Theater». Some hold a «SeatMap», which comes from a library that cannot be changed. «HallTheater» is a class that satisfies «Theater»'s specification; «new HallTheater()» always succeeds, and makes a theater with every seat free.

~~~
interface Theater {
    /** @modifies this
     *  @effects marks seat as taken; may also print
     *  @throws IllegalStateException if seat is already taken,
     *      and leaves the theater unchanged */
    void reserve(String seat);
}
interface SeatMap {
    /** @modifies this
     *  @effects marks seat as taken, if it is free, and changes nothing otherwise
     *  @return true if seat was free, and false if it was already taken */
    boolean take(String seat);
}
~~~`,
    parts: [{
      intro: `Each row gives the fields a class holds and the body of its «reserve(String seat)». Every «Theater» and «SeatMap» a class holds satisfies its interface's specification. «User» is an interface with one method, «boolean isStaff()»; for some users it returns false.

A class satisfies «Theater»'s specification if every call of its «reserve» does what the comment says: for a seat that is free, it marks the seat as taken and returns; for a seat that is already taken, it throws «IllegalStateException» and leaves the theater unchanged. For each row, choose:
- under **Pattern**: **A** for an adapter, **D** for a decorator, or **P** for a proxy. A wrapper that controls access is **P**, even where it also changes what a call does.
- under **Satisfies?**: **Y** if the class satisfies «Theater»'s specification, or **N** if it does not`,
      boxes: [
        { label: "Pattern", options: WRAPPER },
        { label: "Satisfies?", options: YN },
      ],
      items: [
        {
          label: "a", heading: "Holds «SeatMap map»", key: ["A", "Y"],
          prompt: `~~~
if (!map.take(seat)) { throw new IllegalStateException(); }
~~~`,
          summary: "An adapter that satisfies the specification.",
          steps: [
            `- It holds a «SeatMap», which has no «reserve», and gives it «Theater»'s interface.
- For a free seat, «take» marks the seat as taken and returns true, so «reserve» returns.
- For a taken seat, «take» changes nothing and returns false, and the «if» throws «IllegalStateException», as «@throws» says.`,
            "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue), where «DequeQueue» adds the check that its «ArrayDeque» does not make.",
          ],
        },
        {
          label: "b", heading: "Holds «Theater inner»", key: ["D", "N"],
          prompt: `~~~
try { inner.reserve(seat); }
catch (IllegalStateException e) { System.out.println(seat); }
~~~`,
          summary: "A decorator that does not satisfy the specification.",
          steps: [
            `- It holds a «Theater» and is a «Theater», and every call reaches the wrapped theater. It changes what a call for a taken seat does.
- For a taken seat, the wrapped «reserve» throws «IllegalStateException». This class catches it, prints the seat, and returns.
- «@throws» is a promise too: this class's caller is never told that the seat was taken.`,
            "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue), and its Exercise 3, where «QuietQueue» stays quiet in the same way.",
          ],
        },
        {
          label: "c", heading: "Holds «Theater inner» and «User caller»", key: ["D", "Y"],
          prompt: `~~~
if (caller.isStaff()) { System.out.println(seat); }
inner.reserve(seat);
~~~`,
          summary: "A decorator that satisfies the specification.",
          steps: [
            `- It holds a «Theater» and is a «Theater», and it adds a printed line to what some calls of «reserve» do.
- Its «if» decides only whether a line is printed. Every call by every caller reaches the wrapped theater, so it does not control access.
- The wrapped «reserve» marks a free seat as taken, and throws for a taken one, as the comment says. The comment's «@effects» allows the printed line: a call "may also print".`,
            "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue).",
          ],
        },
        {
          label: "d", heading: "Holds «Theater inner», which starts as «null»", key: ["P", "N"],
          prompt: `~~~
inner = new HallTheater();
inner.reserve(seat);
~~~`,
          summary: "A proxy that does not satisfy the specification.",
          steps: [
            `- It holds a «Theater» and is a «Theater», and it decides when the wrapped theater is made: a new one at every call.
- Reserve one seat twice through one object of this class. The first call marks the seat as taken, so the second has to throw «IllegalStateException».
- The second call makes a new «HallTheater», where every seat is free, and returns.`,
            "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book), whose «LazyBook» makes its book only if it has not made one. In its Exercise 4 a copy that makes a new book at every call still satisfies, since each new book reads the file; a new «HallTheater» has every seat free.",
          ],
        },
        {
          label: "e", heading: "Holds «SeatMap map»", key: ["A", "N"],
          prompt: `~~~
if (map.take(seat)) { System.out.println(seat); }
~~~`,
          summary: "An adapter that does not satisfy the specification.",
          steps: [
            `- It holds a «SeatMap», which has no «reserve», and gives it «Theater»'s interface.
- For a taken seat, «take» returns false and throws nothing. This class uses what «take» returns only to decide whether to print, so «reserve» returns.
- «@throws» says that call throws «IllegalStateException».`,
            "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue), where «DequeQueue» without its check lets ada join twice.",
          ],
        },
        {
          label: "f", heading: "Holds «Theater inner» and «User caller»", key: ["P", "N"],
          prompt: `~~~
if (caller.isStaff()) { inner.reserve(seat); }
~~~`,
          summary: "A proxy that does not satisfy the specification.",
          steps: [
            `- It holds a «Theater» and is a «Theater», and it decides which callers may use the wrapped theater: it controls access.
- For a caller who is not staff, a call for a free seat returns, and the seat is still free. «@effects» says that call marks it as taken.
- Being a proxy does not settle this. Lecture 21's «LazyBook» is a proxy too, and it satisfies its interface's specification: it puts off reading the saved file, and then passes every call on.`,
            "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q10 */
  {
    id: "mock-q10", q: 10, title: "Generics: Dogs in Lists", points: "36 points, 6 per box",
    listing: `Here are four classes, with their method bodies left out. A subclass has every method of the class it extends. Every list in this question is a «java.util.List», and every variable and element in it is non-null.

~~~
class Animal { }
class Dog extends Animal {
    /** @return how loud this dog barks, in decibels */
    int volume() { ... }
}
class Puppy extends Dog { }
class Cat extends Animal { }
~~~

Part 1's method header:

~~~
static void check(Animal a, Dog d, Puppy p,
        List<Dog> dogs,
        List<? extends Dog> from,
        List<? super Dog> to) {
~~~`,
    parts: [
      {
        intro: `**Part 1**

For each line, alone as the body of «check», choose:
- **Y** if «javac» accepts it
- **N** if «javac» refuses it`,
        boxes: [{ label: "Accepted?", options: ACCEPTED }],
        items: [
          {
            label: "a", heading: "«dogs.add(p);»", key: ["Y"],
            summary: "Accepted: «dogs» is a «List<Dog>», so its «add» takes a «Dog», and a «Puppy» is a «Dog».",
            steps: [
              `- The type argument of «dogs» is written out: «Dog».
- «Puppy» extends «Dog», so «p» is accepted where a «Dog» is expected.
- This passes one element where an element is expected. The rule that type arguments must be the same is about a list passed where a list is expected.`,
              "The rule: Lecture 14's [A SaleProduct where a Product is expected](L/lecture14-subtyping/notes.html#a-saleproduct-where-a-product-is-expected).",
            ],
          },
          {
            label: "b", heading: "«from.add(d);»", key: ["N"],
            summary: "Refused: «from» may be a «List<Puppy>», and a plain «Dog» does not belong in it.",
            steps: [
              `A list it would be wrong for:
- «from» is a list of some one type that is «Dog» or a subtype of «Dog», and «javac» does not know which.
- A «List<Puppy>» is such a list.
  - «d» may refer to a «Dog» that is not a «Puppy».`,
              `- Through a «List<? extends Dog>», «add» accepts nothing but «null».
- So «from.add(p);» is refused too: «from» may be a list of a subclass of «Puppy» written later.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "c", heading: "«d = to.get(0);»", key: ["N"],
            summary: "Refused: «to» may be a «List<Animal>» that already holds a «Cat».",
            steps: [
              `A list it would be wrong for:
- «to» may be a «List<Animal>».
  - Everything that «to.add» accepts is a «Dog», but the list may have held a «Cat» before «check» was called.`,
              "- Through a «List<? super Dog>», «get» returns only an «Object».",
              WILDCARD_RULE,
            ],
          },
          {
            label: "d", heading: "«a = from.get(0);»", key: ["Y"],
            summary: "Accepted: whatever type «from» holds is «Dog» or a subtype, so an element is a «Dog», and a «Dog» is an «Animal».",
            steps: [
              `- Every list «from» may refer to holds «Dog»s, or objects of a subtype of «Dog».
- So «get» returns a «Dog», which is accepted where an «Animal» is expected.
- «p = from.get(0);» would be refused: «from» may be a «List<Dog>».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "e", heading: "«to.add(p);»", key: ["Y"],
            summary: "Accepted: «to» is a list of «Dog» or a supertype of «Dog», and each such list takes a «Puppy».",
            steps: [
              `- «to» may be a «List<Dog>», a «List<Animal>», or a «List<Object>».
- A «Puppy» is a «Dog», an «Animal», and an «Object», so it belongs in each.
- «to.add(a);» would be refused: «to» may be a «List<Dog>», and «a» may refer to a «Cat».`,
              WILDCARD_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

A client has a «List<Puppy>» named «puppies», which is not empty, and writes:

~~~
Puppy p = loudest(puppies);
~~~

Here is «loudest», with its signature left out. Its spec and body (the same under every option):

~~~
/**
 * @requires list is not empty
 * @return an element of list whose volume is the highest in list
 */
SIGNATURE {
    int best = 0;
    for (int i = 1; i < list.size(); i++) {
        if (list.get(best).volume() < list.get(i).volume()) {
            best = i;
        }
    }
    return list.get(best);
}
~~~

The options:
- **A.** «static Dog loudest(List<Dog> list)»
- **B.** «static Dog loudest(List<? extends Dog> list)»
- **C.** «static <T extends Dog> T loudest(List<T> list)»
- **D.** «static <T> T loudest(List<T> list)»

Which signature makes «javac» accept both the method and the client's line? Exactly one does.`,
        boxes: [{ label: "Option", options: ABCD }],
        items: [
          {
            label: "f", heading: "«loudest»'s signature", key: ["C"],
            summary: "C: it alone bounds the type by «Dog» and also names it, so the method returns the list's own element type.",
            steps: [
              `Why C works.
- For the client's call, «javac» works out that «T» is «Puppy».
- The bound «T extends Dog» says that each element of «list» is a «Dog», so the body may call «volume» on it.
- The call returns a «T», here a «Puppy», so it is stored in «p» with no cast.`,
              `Why each other option fails.
- A: «javac» refuses the call.
  - A «List<Puppy>» is not accepted where a «List<Dog>» is expected.
- B: «javac» refuses the client's line.
  - The call returns a «Dog», and «p» is declared a «Puppy».
- D: «javac» refuses the body.
  - «T»'s bound is «Object», and «Object» has no «volume».`,
              "The rules: Lecture 17's [What the code may do with an E](L/lecture17-generics/notes.html#what-the-code-may-do-with-an-e), [A list of sale products is not a list of products](L/lecture17-generics/notes.html#a-list-of-sale-products-is-not-a-list-of-products), and [A wildcard asks for less](L/lecture17-generics/notes.html#a-wildcard-asks-for-less).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q11 */
  {
    id: "mock-q11", q: 11, title: "Equality and Hash Codes: A Range of Integers", points: "36 points, 6 per box",
    listing: `A final class «Range» is an immutable set of consecutive integers. Here are its fields, its abstraction function, and its constructor. The constructor has no precondition: «new Range(5, 2)» is allowed.

~~~
private final int lo;
private final int hi;
// AF(this) = the set of every integer x with lo <= x and x < hi

/** @effects makes the set of every integer x with lo <= x and x < hi */
public Range(int lo, int hi) { this.lo = lo; this.hi = hi; }
~~~

A good «equals» for «Range» returns «true» exactly when its argument is a «Range» that stands for the same set as «this». «Math.max(a, b)» is the larger of «a» and «b». You may assume no arithmetic here ever overflows.

Part 1's «equals» template:

~~~
@Override
public boolean equals(Object o) {
    if (!(o instanceof Range)) return false;
    Range r = (Range) o;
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
if (hi <= lo || r.hi <= r.lo) { return true; }
return lo == r.lo && hi == r.hi;
~~~`,
            summary: "False: it calls the empty set equal to every set.",
            steps: [
              `- Let «x» be «new Range(3, 3)», the empty set, and «y» be «new Range(0, 2)», the set of 0 and 1.
- «x.hi <= x.lo», so «x.equals(y)» returns «true» at the first line.
- The two stand for different sets.
- With «&&» in place of «||», the first line would return «true» only when both stand for the empty set, and the method would be good.`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["F"],
            prompt: `~~~
return Math.max(0, hi - lo) == Math.max(0, r.hi - r.lo);
~~~`,
            summary: "False: it calls two different sets equal when they have the same size.",
            steps: [
              `- «Math.max(0, hi - lo)» is the number of members: «hi - lo» when «lo < hi», and 0 otherwise.
- Let «x» be «new Range(0, 2)», the set of 0 and 1, and «y» be «new Range(1, 3)», the set of 1 and 2.
- Each has 2 members, so «x.equals(y)» returns «true».
- The two stand for different sets.`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["T"],
            prompt: `~~~
return Math.max(0, hi - lo) == Math.max(0, r.hi - r.lo)
    && (hi <= lo || lo == r.lo);
~~~`,
            summary: "True: two sets of consecutive integers are the same when they have the same size and, unless they are empty, the same smallest member.",
            steps: [
              `- «Math.max(0, hi - lo)» is the number of members: «hi - lo» when «lo < hi», and 0 otherwise.
- «hi - lo» does not overflow, by the page's assumption.
- So the first line asks whether the two sets have the same size.`,
              `The sizes differ.
- The sets differ, and the first line makes the result «false».`,
              `Both sizes are 0.
- Both stand for the empty set.
- «hi <= lo», so the second line is true, and the result is «true».`,
              `The sizes are the same, and 1 or more.
- «hi <= lo» is false, so the result is «lo == r.lo».
- Each set's smallest member is its «lo», since «lo < hi».
- Each set is the consecutive integers from its smallest member up, as many as its size.
- So the two are the same set exactly when «lo == r.lo».`,
              EQ_VALUE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

Now suppose «Range» has a good «equals». Each row proposes the whole body of its «hashCode()». Consider each row on its own, and choose:
- **Y** if two equal «Range» objects always have equal hash codes
- **N** if two equal «Range» objects can have different hash codes

Unequal «Range» objects may share a hash code.`,
        boxes: [{ label: "Equal hash codes?", options: EQUAL_HASH }],
        items: [
          {
            label: "d", heading: "Row d", key: ["Y"],
            prompt: `~~~
return Math.max(0, hi - lo);
~~~`,
            summary: "Yes: it is the number of members, which comes from the set alone.",
            steps: [
              `- «Math.max(0, hi - lo)» is «hi - lo» when «lo < hi», and 0 otherwise: the number of integers «x» with «lo <= x» and «x < hi».
- «hi - lo» does not overflow, by the page's assumption.
- Two equal «Range»s stand for the same set, and so for the same number of members.
- Two different sets of the same size share a hash code, which the rule allows.`,
              HASH_RULE,
            ],
          },
          {
            label: "e", heading: "Row e", key: ["N"],
            prompt: `~~~
if (hi < lo) { return 0; }
return 31 * lo + hi;
~~~`,
            summary: "No: a «Range» whose «hi» equals its «lo» stands for the empty set too, and the first line passes it by.",
            steps: [
              `- «new Range(3, 3)» and «new Range(5, 2)» both stand for the empty set, so a good «equals» calls them equal.
- «new Range(5, 2)» has «hi < lo», so its hash code is 0.
- «new Range(3, 3)» does not, so its hash code is «31 * 3 + 3», which is 96.`,
              HASH_RULE,
            ],
          },
          {
            label: "f", heading: "Row f", key: ["Y"],
            prompt: `~~~
if (hi <= lo) { return 0; }
return 31 * lo + hi;
~~~`,
            summary: "Yes: the first line gives every «Range» for the empty set one number, and no other set has two «Range»s with different fields.",
            steps: [
              `Two equal «Range»s that stand for the empty set.
- Each has «hi <= lo», so each returns 0.`,
              `Two equal «Range»s that stand for a set with a member.
- The set's smallest member is «lo», and its largest is «hi - 1».
- So the two have the same «lo» and the same «hi», and the same «31 * lo + hi».`,
              HASH_RULE,
            ],
          },
        ],
      },
    ],
  },
];

export const MOCK_FINAL: Exam = {
  name: "26au mock final",
  about: "The course's mock final (11 questions, 98 boxes, 389 points), in the exam's own wording.",
  solution: "the official key's worked answer",
  submit: "exam",
  minutes: 110,
  links: [
    ["Mock final (PDF)", MOCK_FINAL_URL],
    ["Answer key (PDF)", MOCK_FINAL_KEY_URL],
    ["TA video walkthrough", WALKTHROUGH_VIDEO_URL],
  ],
  pages: PAGES,
};
