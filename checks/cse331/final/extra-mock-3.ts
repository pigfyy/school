// A third new mock final (extra mock final 3 — Gap-Boxer / Anti-Clone) designed to cover every official practice
// format and in-scope lecture topic (through Dec 4 / Lecture 26) skipped by mock.ts, extra-mock.ts, and extra-mock-2.ts:
// 12 questions, 93 items, 133 boxes, 397 points, timed for 110 minutes. Every domain, class, and snippet is fresh.
// build.ts renders it into site/cse331/final/index.html; verify.ts rechecks every computable key with javac, Java runs,
// a live HttpServer, and brute force.

import type { Exam, ExamBox, ExamPage } from "./mock.ts";

const TF: Record<string, string> = { T: "T, true", F: "F, false" };
const VALID: Record<string, string> = { T: "T, valid", F: "F, not valid" };
const SPEC_OPTS: Record<string, string> = { S: "S, stronger", W: "W, weaker", I: "I, incomparable" };
const CHECKS: Record<string, string> = { Y: "Y, passes", N: "N, fails" };
const YN: Record<string, string> = { Y: "Y, yes", N: "N, no" };
const RI_OPTS: Record<string, string> = { T: "T, always true", F: "F, not always" };
const ABCD: Record<string, string> = { A: "A", B: "B", C: "C", D: "D" };
const COMPILES: Record<string, string> = { Y: "Y, compiles", N: "N, fails to compile" };
const SUBTYPE: Record<string, string> = { Y: "Y, subtype", N: "N, not a subtype" };
const ACCEPTED: Record<string, string> = { Y: "Y, accepted", N: "N, refused" };
const REFUSED_TF: Record<string, string> = { T: "T, javac refuses", F: "F, javac accepts" };
const GOOD_EQUALS: Record<string, string> = { T: "T, good equals", F: "F, not good" };
const COMPATIBLE: Record<string, string> = { Y: "Y, compatible", N: "N, not compatible" };
const BUG_YN: Record<string, string> = { Y: "Y, bug", N: "N, no bug" };
const PATTERN_9: Record<string, string> = {
  A: "A · Static factory",
  B: "B · Factory Method",
  C: "C · Singleton",
  D: "D · Interning",
  E: "E · Builder",
  F: "F · Adapter",
  G: "G · Decorator",
  H: "H · Proxy",
  I: "I · Observer",
};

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
const EQ_GRID_BOXES: ExamBox[] = [
  { label: "Compatible with E1?", options: COMPATIBLE },
  { label: "Compatible with E2?", options: COMPATIBLE },
  { label: "Compatible with E3?", options: COMPATIBLE },
];
const SIG_MATRIX_BOXES: ExamBox[] = [
  { label: "Body", options: COMPILES },
  { label: "Call 1", options: COMPILES },
  { label: "Call 2", options: COMPILES },
  { label: "Call 3", options: COMPILES },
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

const NETWORK_TABLE = `<div class="table-wrap"><table class="plain">
  <tr><th>Request</th><th>Payload</th><th>Status</th><th>Response</th></tr>
  <tr><td><code>GET /api/note?book=dune</code></td><td>(none)</td><td><code>200</code></td><td><code>{"text": "great"}</code> <em>(page shows undefined)</em></td></tr>
  <tr><td><code>POST /api/note</code></td><td><code>book=&amp;text=great</code></td><td><code>404</code></td><td><code>Not Found</code></td></tr>
  <tr><td><code>POST /api/note</code> <em>(after fixing routing)</em></td><td><code>book=dune&amp;text=great</code></td><td><code>200</code></td><td><code>{"error": "missing field"}</code></td></tr>
</table></div>`;

const PAGES: ExamPage[] = [
  /* ---------------------------------------------------------------- Q1 */
  {
    id: "emock3-q1", q: 1, title: "Concepts: True or False", points: "24 points, 3 per box",
    parts: [{
      intro: `Use the course notes' terminology and conventions (covering Lectures 1–26, through December 4).

For each statement, choose:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        {
          label: "a",
          heading: "For code without loops (using the course's assignment, sequence, and «if» rules), backward reasoning from a given postcondition finds the weakest precondition.",
          key: ["T"],
          summary: "True: backward reasoning finds the weakest precondition (broadest safe starting states); forward reasoning finds the strongest postcondition.",
          steps: [
            `- Forward reasoning from «P» carries along every fact known from «P» and the code, yielding the strongest postcondition.
- Backward reasoning from «Q» substitutes backwards to find the weakest precondition that still guarantees «Q».`,
            "See Lecture 7's [Two directions](L/lecture07-reasoning/notes.html#two-directions).",
          ],
        },
        {
          label: "b",
          heading: "In Java, any method whose body may throw a subclass of «Error» must either catch it or declare it in a «throws» clause.",
          key: ["F"],
          summary: "False: «Error» and its subclasses (like «RuntimeException» and its subclasses) are unchecked exceptions.",
          steps: [
            `- Under «Throwable», «Error» is unchecked, and «Exception» is checked except for «RuntimeException» and its subclasses.
- «javac» requires catching or declaring «throws» only for checked exceptions.`,
            "See Lecture 13's [Checked and unchecked exceptions](L/lecture13-exceptions/notes.html).",
          ],
        },
        {
          label: "c",
          heading: "An immutable class (whose abstract value and internal representation never change after construction) has no need for a representation invariant.",
          key: ["F"],
          summary: "False: an immutable class still needs a representation invariant so observers and methods can trust what the constructor established.",
          steps: [
            `- For example, an immutable «Fraction» with «private final int num, den» still needs «RI: 0 < den» so every method can divide by «den» or cross-multiply safely.
- Constructors establish the RI; observers rely on it even when no mutator exists.`,
            RI_RULE,
          ],
        },
        {
          label: "d",
          heading: "Mutating a field of an object that «equals» and «hashCode» depend on, while that object is stored in a «HashSet», can cause «contains» to return «false» for that very object.",
          key: ["T"],
          summary: "True: the object stays in its original hash bucket, while «contains» looks in the bucket for its new «hashCode».",
          steps: [
            `- «HashSet» places an element into a bucket chosen by its «hashCode()» when «add» runs.
- Changing a field that «hashCode()» uses does not move the element, so later «contains» lookups can search a different bucket and miss it.`,
            "See Lecture 16's [Back to the queues](L/lecture16-equality/notes.html#back-to-the-queues).",
          ],
        },
        {
          label: "e",
          heading: "If subclass «Sub» extends «Super», adds a new field that is part of «Sub»'s abstract state (taking at least two distinct values for the same «Super» fields), and defines «equals» symmetrically so that a «Sub» equals a «Super» whenever their «Super» fields match, then «equals» can still be reflexive, symmetric, and transitive on all «Super» and «Sub» objects while distinguishing «Sub» objects with different values of the new field.",
          key: ["F"],
          summary: "False: this breaks transitivity, just like «Duration» and «NanoDuration».",
          steps: [
            `- Take «s1 = Sub(x, 1)», «u = Super(x)», and «s2 = Sub(x, 2)».
- If «s1.equals(u)» and «u.equals(s2)» are both true (matching «Super» fields), transitivity forces «s1.equals(s2)» to be true, contradicting that «s1» and «s2» differ in the new field.`,
            "See Lecture 16's [When no answer exists](L/lecture16-equality/notes.html#when-no-answer-exists).",
          ],
        },
        {
          label: "f",
          heading: "For a variable «x» declared with type «Object», because Java implements generics using type erasure, «javac» refuses the expression «x instanceof List<String>».",
          key: ["T"],
          summary: "True: type arguments are erased at compile time, so the JVM cannot test whether an arbitrary «Object» is a «List<String>» rather than a «List<Integer>» at run time.",
          steps: [
            `- At run time, every «List<String>» is just a raw «List».
- Because «instanceof» runs at run time, «javac» refuses «x instanceof List<String>» when «x» has type «Object» (only «x instanceof List<?>» or «x instanceof List» is allowed).`,
            "See Lecture 17's [When the program runs](L/lecture17-generics/notes.html#when-the-program-runs).",
          ],
        },
        {
          label: "g",
          heading: "Interning (keeping one shared object per abstract value and returning it whenever that value is requested) is safe for a mutable class as long as its constructor is «private».",
          key: ["F"],
          summary: "False: interning is safe only for immutable classes, because mutating a shared instance changes it for every other caller holding that value.",
          steps: [
            `- Making the constructor «private» forces clients through the interning factory, which guarantees sharing.
- If the class is mutable, one client's mutation silently corrupts every other client's view of that shared object.`,
            "See Lecture 21's [Interning](L/lecture21-patterns2/notes.html#interning).",
          ],
        },
        {
          label: "h",
          heading: "When updating a saved file on disk, writing the new data to a temporary file, flushing it to disk, and then atomically renaming it over the old file avoids leaving a half-written file if the machine crashes mid-write.",
          key: ["T"],
          summary: "True: if the machine crashes during the write, the old file is untouched; the rename switches from the complete old file to the complete new file in one atomic step.",
          steps: [
            `- Overwriting the target file in place can leave a truncated or mixed file if a crash happens midway.
- Writing to a new temporary file and renaming it over the target guarantees that recovery sees either the complete previous version or the complete new version.`,
            "See Lecture 18's [A crash of the machine](L/lecture18-persistence/notes.html#a-crash-of-the-machine).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q2 */
  {
    id: "emock3-q2", q: 2, title: "Specification Strength: Find a Room", points: "36 points, 6 per box",
    listing: `Consider four possible specifications for a method «static String findRoom(Map<String, Integer> rooms, int need)». Every call passes a non-null, mutable «rooms» mapping non-null, non-empty room names to positive seat capacities, and a positive «need».

A room **fits** if its capacity in «rooms» at method entry («rooms_0») is at least «need». "Alphabetically first" uses «String.compareTo». A specification with no «@modifies» clause forbids modifying «rooms».

~~~
Spec A
  @requires some room in rooms_0 fits need
  @return the alphabetically first room name in rooms_0 that fits need

Spec B
  @return the alphabetically first room name in rooms_0 that fits need,
          or "" if no room in rooms_0 fits need

Spec C
  @return some room name in rooms_0 that fits need
  @throws NoSuchElementException if no room in rooms_0 fits need

Spec D
  @requires some room in rooms_0 fits need
  @modifies rooms
  @effects may remove entries from rooms, and changes nothing else
  @return the alphabetically first room name in rooms_0 that fits need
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
          label: "a", heading: "A and B", key: ["W"],
          summary: "Weaker: A asks more than B and promises the same on the calls A allows.",
          steps: [
            `B's precondition is weaker.
- B asks nothing; A requires that some room fit «need».`,
            `The postconditions agree on the calls A allows.
- When some room fits, both forbid modifying «rooms» and both require the alphabetically first fitting room name.
- B's extra promise (returning «""» when no room fits) applies only on calls A's precondition forbids.`,
            STRENGTH,
          ],
        },
        {
          label: "b", heading: "A and C", key: ["I"],
          summary: "Incomparable: C asks less than A, but on calls with two fitting rooms C allows results A forbids.",
          steps: [
            `C's precondition is weaker.
- C allows calls where no room fits (requiring «NoSuchElementException»); A forbids them. So A cannot be stronger than C.`,
            `A's postcondition is stronger where both allow the call.
- On «{"A": 10, "B": 10}» with «need = 5», A allows only «"A"», while C allows «"B"» too.
- An implementation returning the alphabetically last fitting room (or throwing when none fits) meets C and not A, so C cannot be stronger than A.`,
            STRENGTH,
          ],
        },
        {
          label: "c", heading: "A and D", key: ["S"],
          summary: "Stronger: they have the same precondition, and A forbids modifying «rooms» while D allows removing entries.",
          steps: [
            `The preconditions are identical.
- Both require that some room in «rooms» fit «need».`,
            `A's postcondition is stronger.
- Both require returning the alphabetically first fitting room name.
- A has no «@modifies», so «rooms» must stay unchanged. D's «@modifies rooms» and "may remove entries" permit either leaving «rooms» unchanged or removing entries.
- Every implementation that meets A leaves «rooms» unchanged and therefore also meets D; an implementation that clears «rooms» after picking the first fitting room meets D and not A.`,
            STRENGTH,
          ],
        },
        {
          label: "d", heading: "B and C", key: ["I"],
          summary: "Incomparable: both ask nothing, and when no room fits each promises an outcome the other forbids.",
          steps: [
            `The preconditions are identical (neither requires anything beyond the method header's assumptions).`,
            `The postconditions disagree when no room fits.
- On «{"A": 2}» with «need = 5», B requires returning «""» while C requires throwing «NoSuchElementException».
- No implementation can both return «""» and throw, so neither spec is stronger than the other.`,
            STRENGTH,
          ],
        },
        {
          label: "e", heading: "B and D", key: ["S"],
          summary: "Stronger: B asks less than D and promises at least as much on every call D allows.",
          steps: [
            `B's precondition is weaker.
- B allows calls where no room fits; D forbids them.`,
            `B's postcondition is stronger on the calls D allows.
- When some room fits, B leaves «rooms» unchanged (which D's "may remove entries" permits) and returns the alphabetically first fitting room name (as D asks).
- Every implementation that meets B therefore meets D.`,
            STRENGTH,
          ],
        },
        {
          label: "f", heading: "C and D", key: ["I"],
          summary: "Incomparable: C asks less and forbids mutation, while D requires the alphabetically first fitting room.",
          steps: [
            `C's precondition is weaker.
- C allows calls where no room fits; D forbids them, so D cannot be stronger than C.`,
            `C's postcondition allows a return value D forbids.
- On «{"A": 10, "B": 10}» with «need = 5», an implementation that returns «"B"» (and throws when none fits) meets C and not D, because D requires «"A"».
- So C cannot be stronger than D either.`,
            STRENGTH,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q3 */
  {
    id: "emock3-q3", q: 3, title: "Hoare Triples: Branches, Sequences, and Loops", points: "35 points, 5 per box",
    parts: [{
      work: true,
      intro: `Each row is a Hoare triple. All variables have type «int». Assume no arithmetic here ever overflows. For Java integers, «/» drops the fractional part toward 0: «3 / 2» is 1 and «-1 / 2» is 0.

Look only at the runs of a triple's code that start with its first claim true and that come to an end. The triple is valid if every one of those runs ends with its last claim true.

For each triple, choose:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: VALID }],
      items: [
        {
          label: "a", heading: "Triple a", key: ["T"],
          prompt: `~~~
{{ x < y }}
x = x + y;
y = x - y;
x = x - y;
{{ y < x }}
~~~`,
          summary: "Valid: the three assignments swap «x» and «y».",
          steps: [
            `Reason backward from «y < x»:
- Before «x = x - y»: «y < x - y».
- Before «y = x - y»: «x - y < x - (x - y)», i.e., «x - y < y».
- Before «x = x + y»: «(x + y) - y < y», which simplifies to «x < y».`,
            "- The precondition «x < y» directly implies «x < y», so the triple is valid.",
            TRIPLE_RULE,
          ],
        },
        {
          label: "b", heading: "Triple b", key: ["F"],
          prompt: `~~~
{{ true }}
if (x <= 0) { x = -x; }
if (x >= 0) { x = x - 1; }
{{ 0 <= x }}
~~~`,
          summary: "Not valid: when «x = 0», both «if» branches run and leave «x = -1».",
          steps: [
            `Counterexample: «x = 0».
- First «if»: «0 <= 0» is true, so «x» stays 0.
- Second «if»: «0 >= 0» is true, so «x» becomes -1.
- The run ends with «x = -1», and «0 <= -1» is false.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "c", heading: "Triple c", key: ["F"],
          prompt: `~~~
{{ x < y }}
while (x != y) {
    x = x + 1;
    y = y - 1;
}
{{ false }}
~~~`,
          summary: "Not valid: whenever «y - x» is even, «x» and «y» meet and the loop ends.",
          steps: [
            `Counterexample: «x = 0, y = 2».
- «0 < 2» holds at entry.
- Pass 1 sets «x = 1» and «y = 1».
- Now «1 != 1» is false, so the loop ends, and «false» is false.`,
            "- Runs with odd «y - x» never end (they cross past each other), which asks nothing; but every run that does end must satisfy the postcondition.",
            TRIPLE_RULE,
          ],
        },
        {
          label: "d", heading: "Triple d", key: ["T"],
          prompt: `~~~
{{ true }}
if (x < 0) {
    while (x < 0) { x = x - 1; }
} else {
    y = 2 * x;
}
{{ 0 <= y }}
~~~`,
          summary: "Valid: the «if» branch never terminates (satisfying «false»), and the «else» branch sets «y = 2 * x >= 0».",
          steps: [
            `- When «x < 0», each pass decreases «x» by 1, so «x < 0» stays true forever. That branch produces no ending run (it satisfies «{{ false }}»).
- When «0 <= x», the «else» branch sets «y = 2 * x», which satisfies «0 <= y».
- Joining the branches gives «false or 0 <= y», which is «0 <= y».`,
            TRIPLE_AND_END,
          ],
        },
        {
          label: "e", heading: "Triple e", key: ["F"],
          prompt: `~~~
{{ true }}
y = (x + 1) / 2;
{{ 2 * y <= x + 1 }}
~~~`,
          summary: "Not valid: for negative odd «x + 1», integer division truncates toward 0 (upward), making «2 * y» larger than «x + 1».",
          steps: [
            `Counterexample: «x = -2».
- «x + 1» is -1, and «-1 / 2» is 0 (truncating toward 0).
- So «y = 0» and «2 * y = 0», while «x + 1 = -1», making «0 <= -1» false.`,
            "- Under «0 <= x» this triple would be valid, because truncation toward 0 rounds downward on nonnegative integers.",
            TRIPLE_RULE,
          ],
        },
        {
          label: "f", heading: "Triple f", key: ["T"],
          prompt: `~~~
{{ x * x = 2 }}
y = x + 1;
{{ y = 99 }}
~~~`,
          summary: "Valid: no integer «x» satisfies «x * x = 2», so no run starts with the precondition true.",
          steps: [
            `- «x» has type «int», and «1 * 1 = 1 < 2 < 4 = 2 * 2» (and squares of negative ints are identical).
- Because no starting state satisfies «x * x = 2», there are zero runs to check, so the triple is vacuously valid.`,
            TRIPLE_RULE,
          ],
        },
        {
          label: "g", heading: "Triple g", key: ["T"],
          prompt: `~~~
{{ 0 <= n }}
int i = 1;
while (i != n) { i = i * 2; }
{{ i = n }}
~~~`,
          summary: "Valid: the loop can end only when «i != n» is false, i.e., when «i = n».",
          steps: [
            `- When «n» is a power of 2 (1, 2, 4, ...), «i» reaches «n» and the loop ends with «i = n».
- When «n» is 0 or not a power of 2 (e.g., 3), «i» doubles forever without hitting «n» (assuming no overflow), so those runs never end and ask nothing.`,
            TRIPLE_AND_END,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q4 */
  {
    id: "emock3-q4", q: 4, title: "Loop Checks and Termination: Linear Scan and Two Pointers", points: "34 points, 2 per box",
    listing: `**Part 1 code**

«a» is a non-null «int[]» of length «n» («0 <= n»). «a[0..i]» is the slice of elements at indexes 0 through «i - 1» (empty when «i = 0»). «a[0..i] has a negative» means some index «j» with «0 <= j < i» has «a[j] < 0». «found» has type «boolean». «R» is short for «0 <= i and i <= n».

«iff» means if and only if; «X implies Y» is false only when «X» is true and «Y» is false.

~~~
{{ P: i = 0 and found = false }}
{{ Inv: I }}
while (i < n) {
    if (a[i] < 0) {
        found = true;
    }
    i = i + 1;
}
{{ Q: found iff a has a negative }}
~~~

**Part 2 code**

Every variable is an «int», except the array «a». No arithmetic overflows.

~~~
/** @requires a != null and 1 <= a.length */
static int countPairs(int[] a, int target) {
    int left = 0;
    int right = a.length - 1;
    int count = 0;
    while (left < right) {
        int s = a[left] + a[right];
        if (s == target) {
            count = count + 1;
            left = left + 1;
            right = right - 1;
        } else if (s < target) {
            left = left + 1;
        } else {
            right = right - 1;
        }
    }
    return count;
}
~~~`,
    parts: [
      {
        intro: `**Part 1**

Each row is a candidate loop invariant «I» for the **Part 1** loop above. With «P» and «Q» as labeled and «b» the condition «i < n», check:
- Check (1): «P» implies «I».
- Check (2): «{{ I and b }} body {{ I }}» is valid.
- Check (3): «I and not b» implies «Q».

Only Check (1) may use «P». Checks (2) and (3) start from **any** state where their claims are true, even one the loop never reaches. Choose **Y** if the check passes or **N** if it fails.`,
        boxes: LOOP_BOXES,
        items: [
          {
            label: "a", heading: "Candidate a: «I» = «R and (found implies a[0..i] has a negative)»", key: ["Y", "Y", "N"],
            summary: "Passes (1) and (2), but fails (3): it allows «found = false» on an array that has a negative.",
            steps: [
              `Check (1) passes.
- «P» gives «i = 0» (so «0 <= 0 <= n») and «found = false».
- Since «found» is false, «found implies ...» is vacuously true.`,
              `Check (2) passes.
- Suppose «I and i < n» holds before the body. After the body, «i' = i + 1 <= n».
- If «found'» is false, the implication is vacuously true.
- If «found'» is true, either «found» was already true (so by «I», «a[0..i]» had a negative, hence «a[0..i+1]» does too), or «a[i] < 0» (so «a[0..i+1]» has a negative at «i»).`,
              `Check (3) fails.
- Counterexample: «a = {-1}» («n = 1»), «i = 1», «found = false».
- «I» holds (left side of implication is false) and «not (1 < 1)» holds, yet «Q» is false because «a» has a negative while «found» is false.`,
              WHILE_RULE,
            ],
          },
          {
            label: "b", heading: "Candidate b: «I» = «R and (a[0..i] has a negative implies found)»", key: ["Y", "Y", "N"],
            summary: "Passes (1) and (2), but fails (3): it allows «found = true» on an array with no negative.",
            steps: [
              `Check (1) passes.
- «P» gives «i = 0» («0 <= 0 <= n»). The empty slice «a[0..0]» has no negative, so «false implies false» is true.`,
              `Check (2) passes.
- Suppose «I and i < n» holds before the body. After the body, assume «a[0..i+1]» has a negative.
- Either «a[0..i]» already had a negative (so by «I», «found» was true, and the body never sets «found» to false), or «a[i] < 0» (so the body sets «found = true»).
- Either way, «found'» is true.`,
              `Check (3) fails.
- Counterexample: «a = {5}» («n = 1»), «i = 1», «found = true».
- «I» holds (left side of implication is false) and «not (1 < 1)» holds, yet «Q» is false because «found» is true while «a» has no negative.`,
              WHILE_RULE,
            ],
          },
          {
            label: "c", heading: "Candidate c: «I» = «R and found and a[0..i] has a negative»", key: ["N", "Y", "Y"],
            summary: "Fails (1) because «P» has «found = false», but passes both (2) and (3).",
            steps: [
              `Check (1) fails.
- «P» gives «found = false», contradicting «found» in «I».`,
              `Check (2) passes.
- Start from any state where «I and i < n» holds: «found» is true and stays true, and «a[0..i]» has a negative, so the longer prefix «a[0..i+1]» still contains that negative.`,
              `Check (3) passes.
- «I and not (i < n)» forces «i = n».
- Then «found» is true AND «a[0..n]» (the whole array «a») has a negative. Both sides of «found iff a has a negative» are true, so «Q» holds.`,
              WHILE_RULE,
            ],
          },
          {
            label: "d", heading: "Candidate d: «I» = «R and (found iff a[0..i] has a negative)»", key: ["Y", "Y", "Y"],
            summary: "All three checks pass, proving the loop valid.",
            steps: [
              `Check (1) passes: «i = 0», «found = false», and «a[0..0]» has no negative («false iff false»).`,
              `Check (2) passes: combining the arguments of (a) and (b), «found'» is true after the body iff either «found» was true (meaning «a[0..i]» had a negative) or «a[i] < 0», which is iff «a[0..i+1]» has a negative.`,
              `Check (3) passes: «i <= n» and «not (i < n)» give «i = n», turning «a[0..i]» into the whole array «a», which is «Q».`,
              WHILE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2**

This part is about whether the **Part 2** loop («countPairs») ends. For each integer quantity in «left» and «right», choose:
- **Y** if, for every array «a» (with «1 <= a.length») and every «target», BOTH hold:
  - its value is at least 0 each time the loop tests «left < right» (including the final test where «left < right» is false)
  - each pass of the loop makes its value strictly smaller
- **N** if, for some allowed «a» and «target», one of the two fails`,
        boxes: [{ label: "Counts down?", options: YN }],
        items: [
          {
            label: "e", heading: "«right - left»", key: ["N"],
            summary: "No: when «left + 1 == right» and «s == target», both pointers move and cross, leaving «right - left = -1» at the final test.",
            steps: [
              `Counterexample: «a = {2, 3}», «target = 5».
- Pass 1 starts with «left = 0, right = 1». Since «2 + 3 == 5», the pass sets «left = 1, right = 0».
- At the next (final) condition test, «right - left = 0 - 1 = -1 < 0».`,
              LOOP_END,
            ],
          },
          {
            label: "f", heading: "«right - left + 1»", key: ["Y"],
            summary: "Yes: every pass decreases it by 1 or 2, and even if the pointers cross by 1, «right - left >= -1», so «right - left + 1 >= 0».",
            steps: [
              `- Initially «left = 0, right = n - 1 >= 0», so «right - left + 1 = n >= 1 >= 0».
- On any pass, «left < right» means «right - left >= 1».
  - The «s == target» branch reduces «right - left» by 2 (leaving «right - left >= -1», so «right - left + 1 >= 0»).
  - Each «else» branch reduces «right - left» by 1 (leaving «right - left >= 0»).`,
              LOOP_END,
            ],
          },
          {
            label: "g", heading: "«right»", key: ["N"],
            summary: "No: when «s < target», only «left» increases, leaving «right» unchanged.",
            steps: [
              `Counterexample: «a = {1, 2}», «target = 10».
- At the first test, «left = 0, right = 1».
- «1 + 2 = 3 < 10», so «left» becomes 1 and «right» stays 1 (not smaller).`,
              LOOP_END,
            ],
          },
          {
            label: "h", heading: "«2 * right - left + 2»", key: ["Y"],
            summary: "Yes: «right >= 0» and «right - left + 1 >= 0» always hold at every test, and every pass strictly lowers it.",
            steps: [
              `- Rewrite as «right + (right - left + 1) + 1».
- Every pass enters with «0 <= left < right», so «right >= 1», meaning after decrementing «right» by at most 1 we still have «right >= 0» at the next test.
- Combined with «right - left + 1 >= 0», the whole expression is at least 1 (hence «>= 0») at every test.
- Each pass lowers it by 1 («left++»), 2 («right--»), or 3 (both).`,
              LOOP_END,
            ],
          },
          {
            label: "i", heading: "«right - 2 * left + 1»", key: ["N"],
            summary: "No: every pass makes it smaller, but when «left» advances repeatedly it drops below 0.",
            steps: [
              `Counterexample: «a = {0, 0, 0, 0}», «target = 10».
- «right» stays 3 while «left» increments 0 → 1 → 2 → 3.
- At the test with «left = 3, right = 3», the value is «3 - 6 + 1 = -2 < 0».`,
              LOOP_END,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q5 */
  {
    id: "emock3-q5", q: 5, title: "ADTs: A Bag of Tags (RI, Rep Exposure, and AF)", points: "32 points, 4 per box",
    listing: `Here is a class «TagBag» tracking a multiset of non-null string tags (how many copies of each tag are currently in the bag). You may assume no arithmetic overflows.

~~~
/** A mutable multiset of non-null string tags. */
public class TagBag {
    private final Map<String, Integer> counts;
    private final List<String> tags;
    private int total;
    // RI: ...  AF(this) = ...

    /** @effects makes an empty bag */
    public TagBag() {
        counts = new HashMap<>();
        tags = new ArrayList<>();
        total = 0;
    }

    /** @requires tag != null
     *  @modifies this
     *  @effects adds one copy of tag to this bag */
    public void add(String tag) {
        if (counts.containsKey(tag)) {
            counts.put(tag, counts.get(tag) + 1);
        } else {
            counts.put(tag, 1);
            tags.add(tag);
        }
        total = total + 1;
    }

    /** @requires tag != null
     *  @modifies this
     *  @effects removes one copy of tag if present; otherwise does nothing */
    public void remove(String tag) {
        if (!counts.containsKey(tag)) { return; }
        int c = counts.get(tag);
        if (c == 1) {
            counts.remove(tag);
            tags.remove(tag);
        } else {
            counts.put(tag, c - 1);
        }
        total = total - 1;
    }
}
~~~`,
    parts: [
      {
        intro: `**Part 1: Representation Invariants**

Assume every call is sequential and satisfies its precondition, using only the code shown above and ordinary Java access (no reflection). For each claim, choose:
- **T** if it is true of every «TagBag» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every object?", options: RI_OPTS }],
        items: [
          {
            label: "a", heading: "For every key «k» in «counts», «1 <= counts.get(k)»", key: ["T"],
            summary: "True: new keys enter with value 1, «add» only increases values, and «remove» removes the key when its value is 1.",
            steps: [
              `- Constructor leaves «counts» empty (vacuously true for every key).
- «add» inserts 1 for a new key or increments an existing key's count.
- «remove» removes the key when «c == 1», and subtracts 1 only when «c >= 2», keeping «c - 1 >= 1».`,
              RI_RULE,
            ],
          },
          {
            label: "b", heading: "«tags» contains an element whose value in «counts» is at least 1", key: ["F"],
            summary: "False: an empty «TagBag» has no elements in «tags» at all.",
            steps: [
              `Counterexample: «new TagBag()».
- No method is running, and «tags» is empty, so it does NOT contain any element.
- Unlike a universal claim ("for every key..."), an unguarded existential claim ("contains an element...") fails on the empty state.`,
              RI_RULE,
            ],
          },
          {
            label: "c", heading: "«counts.size() == tags.size()»", key: ["T"],
            summary: "True: «tags» adds a tag only when «counts» did not contain it, and removes a tag exactly when «counts» removes it.",
            steps: [
              `- Constructor: «0 == 0».
- «add»: inserts into «tags» only in the «else» branch where «counts» gains a new key.
- «remove»: calls «tags.remove(tag)» only when «c == 1», which is exactly when «counts.remove(tag)» removes the key.`,
              RI_RULE,
            ],
          },
          {
            label: "d", heading: "«total == tags.size()»", key: ["F"],
            summary: "False: adding the same tag twice increments «total» to 2 while «tags» holds only one distinct tag.",
            steps: [
              `Counterexample:
- Make «new TagBag()», then call «add("java")» twice.
- Now «total» is 2, while «tags» is «["java"]» (size 1).`,
              RI_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Representation Exposure**

Suppose we add one new public member to «TagBag» (each row on its own). Assume sequential clients obey every «@requires» and only call public constructors and methods (no reflection). Choose:
- **Y** if a client can break «TagBag»'s invariant «counts.size() == tags.size()»
- **N** if no client can break that invariant`,
        boxes: [{ label: "Client can break RI?", options: YN }],
        items: [
          {
            label: "e", heading: "Direct return of «tags»", key: ["Y"],
            prompt: `~~~
/** @return the distinct tags in this bag */
public List<String> distinctTags() {
    return tags;
}
~~~`,
            summary: "Yes: returning the internal «List» directly exposes the rep.",
            steps: [
              `- A client can call «bag.distinctTags().add("ghost")».
- That mutates «bag.tags» directly (size becomes 1) while «bag.counts» stays empty (size 0), breaking «counts.size() == tags.size()».`,
              RI_RULE,
            ],
          },
          {
            label: "f", heading: "Returning an unmodifiable view of «tags»", key: ["N"],
            prompt: `~~~
/** @return an unmodifiable view of the distinct tags in this bag */
public List<String> distinctTags() {
    return Collections.unmodifiableList(tags);
}
~~~`,
            summary: "No: «Collections.unmodifiableList» refuses every mutation attempt, and «String» elements are immutable.",
            steps: [
              `- Any call to «add», «remove», «set», or «clear» on the returned view throws «UnsupportedOperationException» without changing «tags».
- Because «String» is immutable, a client cannot mutate an element inside the list either, so the client cannot break «counts.size() == tags.size()».`,
              RI_RULE,
            ],
          },
          {
            label: "g", heading: "Constructor storing the caller's list", key: ["Y"],
            prompt: `~~~
/** @requires initial != null, has no nulls, and has no duplicates
 *  @effects makes a bag with one copy of each tag in initial */
public TagBag(List<String> initial) {
    tags = initial;
    counts = new HashMap<>();
    for (String s : initial) {
        counts.put(s, 1);
    }
    total = initial.size();
}
~~~`,
            summary: "Yes: storing «initial» without copying lets the caller mutate «tags» through their own reference.",
            steps: [
              `- A client passes «List<String> xs = new ArrayList<>(List.of("a")); TagBag b = new TagBag(xs);» (satisfying «@requires»), then calls «xs.clear()».
- Because «b.tags» aliases «xs», «b.tags.size()» becomes 0 while «b.counts.size()» stays 1.`,
              RI_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 3: Abstraction Function**

Using the original «TagBag» class (without Part 2's additions), which expression gives «AF(this)», the abstract multiset of tags currently in the bag?
- **A.** The set of elements of «tags», each appearing once
- **B.** The multiset containing each key «k» of «counts» exactly «counts.get(k)» times
- **C.** The multiset containing each element of «tags» exactly «total» times
- **D.** The multiset containing each key «k» of «counts» exactly «total - counts.get(k)» times`,
        boxes: [{ label: "AF(this) = option", options: ABCD }],
        items: [
          {
            label: "h", heading: "«AF(this)»", key: ["B"],
            summary: "B: each key «k» in «counts» maps to its exact multiplicity in the bag.",
            steps: [
              `Test on «add("x"); add("x"); add("y");»:
- Fields: «counts = {"x": 2, "y": 1}», «tags = ["x", "y"]», «total = 3».
- Abstract multiset must be «{"x", "x", "y"}».
  - A gives «{"x", "y"}» (drops multiplicities).
  - B gives two «"x"»s and one «"y"» — matches!
  - C gives three «"x"»s and three «"y"»s.
  - D gives one «"x"» and two «"y"»s.`,
              AF_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q6 */
  {
    id: "emock3-q6", q: 6, title: "Subtyping: A Ticket Booth", points: "32 points, 4 per box",
    listing: `Here is a class «TicketBooth» and three exceptions. Standard Java imports (such as «java.io.IOException» and «java.util.*») are present. «ArrayList<String>» is a behavioral subtype of «List<String>». Every method leaves unmentioned abstract state unchanged.

~~~
public class SoldOutException extends Exception {}
public class VenueClosedException extends SoldOutException {}
public class InvalidCodeException extends RuntimeException {}

/** A ticket booth for an event. The event may have seats left or be sold out. */
public class TicketBooth {
    /**
     * @requires 0 < count
     * @return a new, non-null list of count seat labels when enough seats remain
     * @throws SoldOutException if fewer than count seats remain
     */
    public List<String> claim(int count) throws SoldOutException { ... }

    /**
     * @requires code != null
     * @modifies this
     * @effects records code as checked in
     */
    public void checkIn(String code) { ... }

    /** @return the number of seats remaining */
    public int remaining() { ... }
}
~~~`,
    parts: [
      {
        intro: `**Part 1: What «javac» Accepts**

Each row is the only method declared in «class SubBooth extends TicketBooth». Its «...» stands for a body with no error of its own. Consider each row alone. Choose:
- **Y** if «javac» accepts «SubBooth»
- **N** if «javac» refuses it`,
        boxes: [{ label: "Compiles?", options: COMPILES }],
        items: [
          {
            label: "a", heading: "Row a", key: ["N"],
            prompt: `~~~
public List<Object> claim(int count) throws SoldOutException { ... }
~~~`,
            summary: "Refused: «List<Object>» is not a subtype of «List<String>» (generic type arguments are invariant).",
            steps: [
              `- An override's return type must be «List<String>» or a subtype of it.
- Neither «List<Object>» nor «List<String>» is a subtype of the other.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "b", heading: "Row b", key: ["Y"],
            prompt: `~~~
public ArrayList<String> claim(int count)
        throws VenueClosedException, InvalidCodeException { ... }
~~~`,
            summary: "Accepted: covariant return type, narrower checked exception, and an unchecked exception.",
            steps: [
              `- «ArrayList<String>» is a subtype of «List<String>».
- «VenueClosedException» is a subclass of «SoldOutException».
- «InvalidCodeException» extends «RuntimeException» (unchecked), which «javac» allows any override to declare.`,
              COMPILER_RULE,
            ],
          },
          {
            label: "c", heading: "Row c", key: ["N"],
            prompt: `~~~
public List<String> claim(int count) throws IOException { ... }
~~~`,
            summary: "Refused: «IOException» is a checked exception that is not a subclass of «SoldOutException».",
            steps: [
              `- A client calling «TicketBooth.claim» only handles «SoldOutException», not «IOException».`,
              COMPILER_RULE,
            ],
          },
          {
            label: "d", heading: "Row d", key: ["N"],
            prompt: `~~~
@Override
public void checkIn(Object code) { ... }
~~~`,
            summary: "Refused: «checkIn(Object)» overloads «checkIn(String)» instead of overriding it, so «@Override» is a compile error.",
            steps: [
              `- Java overrides require exact parameter type matches; widening «String» to «Object» creates an overload, not an override.`,
              COMPILER_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Behavioral Subtyping**

Every class below compiles. Inherited methods keep «TicketBooth»'s specifications. Compare public instance methods and **class-wide promises** (including class comments). Consider each row alone. Choose:
- **Y** if the subclass is a behavioral subtype of «TicketBooth»
- **N** if it is not`,
        boxes: [{ label: "Subtype?", options: SUBTYPE }],
        items: [
          {
            label: "e", heading: "Row e", key: ["Y"],
            prompt: `~~~
/** A ticket booth that automatically restocks so it always has
 *  enough seats to fill every claim (never sells out). */
public class OnlineBooth extends TicketBooth {
    /**
     * @requires 0 < count
     * @return a new, non-null ArrayList of count seat labels
     */
    public ArrayList<String> claim(int count) { ... }
}
~~~`,
            summary: "Yes: the class comment promises the event never sells out, so «TicketBooth»'s sold-out exception case never arises.",
            steps: [
              `- «TicketBooth» allows an event to sell out, but does not promise that any event will; never selling out is a stronger class-wide property.
- On every «OnlineBooth», enough seats always remain, so «SoldOutException» is never required.
- Returning a new, non-null «ArrayList<String>» of «count» seat labels satisfies «TicketBooth»'s return promise.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "f", heading: "Row f", key: ["N"],
            prompt: `~~~
public class QuietBooth extends TicketBooth {
    /**
     * @requires 0 < count
     * @return a new, non-null list of count seat labels when enough seats remain,
     *     or an empty list if fewer than count seats remain
     */
    public List<String> claim(int count) { ... }
}
~~~`,
            summary: "No: without a class-wide promise that it never sells out, returning an empty list breaks «TicketBooth»'s «@throws SoldOutException» promise.",
            steps: [
              `- A «QuietBooth» can have fewer than «count» seats remaining.
- On that call, «TicketBooth» promises «SoldOutException», while «QuietBooth» promises an empty list.
- Dropping «throws» in the Java signature compiles, but breaks behavioral subtyping here.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "g", heading: "Row g", key: ["N"],
            prompt: `~~~
public class StrictBooth extends TicketBooth {
    /**
     * @requires code != null
     * @modifies this
     * @effects if code starts with "T-", records code as checked in;
     *     otherwise leaves this unchanged
     * @throws InvalidCodeException if code does not start with "T-"
     */
    public void checkIn(String code) throws InvalidCodeException { ... }
}
~~~`,
            summary: "No: on «checkIn(\"ABC\")», «TicketBooth» promises normal check-in while «StrictBooth» throws «InvalidCodeException».",
            steps: [
              `- «InvalidCodeException» is unchecked, so «javac» accepts the override.
- Behavioral subtyping still checks the Javadoc contract: «TicketBooth» allows «checkIn("ABC")» and promises to record it without throwing, which «StrictBooth» violates.`,
              SUBTYPE_RULE,
            ],
          },
          {
            label: "h", heading: "Row h", key: ["Y"],
            prompt: `~~~
public class GuardedBooth extends TicketBooth {
    /**
     * @modifies this
     * @effects records code as checked in
     * @throws InvalidCodeException if code == null, leaving this unchanged
     */
    public void checkIn(String code) { ... }
}
~~~`,
            summary: "Yes: it weakens the precondition (dropping «code != null») and keeps «TicketBooth»'s exact promise on every non-null «code».",
            steps: [
              `- «TicketBooth» forbids «code == null» via «@requires», so it makes no promise for «null».
- Throwing «InvalidCodeException» on «null» only affects newly allowed calls; on every non-null «code», «GuardedBooth» behaves identically to «TicketBooth».`,
              SUBTYPE_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q7 */
  {
    id: "emock3-q7", q: 7, title: "Test Coverage: Even Digits", points: "32 points, 2 per box",
    listing: `Here is a method, with its specification in Javadoc comments. Its code has **one mistake**. Don't fix it. You may assume no arithmetic overflows.

For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «132 / 10» is 13 and «132 % 10» is 2. A «break;» statement exits the enclosing loop.

~~~
/**
 * Counts the even base-10 digits (0, 2, 4, 6, 8) in n.
 * For n = 0, its single digit is 0, which is even, so returns 1.
 *
 * @requires 0 <= n
 * @return the number of even digits in n written in base 10
 */
static int evenDigits(int n) {
    int count = 0;
    while (true) {
        if ((n % 10) % 2 == 0) {
            count = count + 1;
        }
        n = n / 10;
        if (n < 10) {
            break;
        }
    }
    return count;
}
~~~`,
    parts: [{
      intro: `Each row lists calls to «evenDigits». Each call is one test that checks the returned value against the specification. Remember Lecture 5's conventions:
- An «if» without an «else» still has two branches (true and implicit empty false).
- Statement, branch, and loop coverage count **only** statements, branches, and iteration counts (0, 1, >1) that some allowed input can actually reach.

For each row, choose **Y** for yes or **N** for no.`,
      boxes: COV_BOXES,
      items: [
        {
          label: "a", heading: "«evenDigits(0)», «evenDigits(5)»", key: ["Y", "N", "N", "N"],
          summary: "Runs every statement and passes every test, but never takes the false branch of «if (n < 10)» and never loops more than once.",
          steps: [
            `Statement coverage: yes.
- «evenDigits(0)» runs «count = count + 1;», «n = n / 10;», «break;», and «return count;». Every statement runs.`,
            `Branch coverage: no.
- The first «if» takes both true (on 0) and false (on 5).
- On both inputs, «n / 10» is 0, so «n < 10» is always true; its implicit false branch never runs (though «100» reaches it).`,
            `Loop coverage: no.
- Because the loop condition is «true», 0 passes is unreachable by any allowed input, so loop coverage requires 1 pass and >1 pass.
- Both calls run 1 pass; neither runs >1 pass.`,
            `Some test fails: no.
- Returns 1 on 0 (spec: 1) and 0 on 5 (spec: 0).`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "b", heading: "«evenDigits(21)»", key: ["N", "N", "N", "Y"],
          summary: "Its single test catches the bug without running «count = count + 1».",
          steps: [
            `Statement coverage: no.
- On 21, «21 % 10 = 1» (odd), so «count = count + 1» never runs.`,
            `Branch coverage: no.
- Neither «if» takes both branches.`,
            `Loop coverage: no.
- Runs 1 pass only; never >1 pass.`,
            `Some test fails: yes.
- After checking digit 1, «n = 21 / 10 = 2 < 10», so the loop breaks early without checking digit 2 and returns 0 instead of 1.`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "c", heading: "«evenDigits(5)», «evenDigits(132)»", key: ["Y", "Y", "Y", "N"],
          summary: "Achieves statement, branch, and loop coverage — and still every test passes!",
          steps: [
            `Statement coverage: yes.
- «evenDigits(132)» runs «count = count + 1» on digit 2, plus every other statement.`,
            `Branch coverage: yes.
- First «if»: true on 132 (digit 2), false on 13 (digit 3) and 5 (digit 5).
- Second «if»: false after pass 1 of 132 («n = 13 >= 10»), true after pass 2 («n = 1 < 10»).
- Loop guard «true» has no reachable false branch.`,
            `Loop coverage: yes.
- 0 passes is unreachable; «evenDigits(5)» runs 1 pass and «evenDigits(132)» runs 2 passes (>1).`,
            `Some test fails: no.
- The bug skips the leading digit whenever «n >= 10», so it fails only when «n >= 10» and the leading digit is even.
- On 132 the leading digit is 1 (odd), so returning 1 matches the spec; 5 returns 0 (matches).`,
            COVERAGE_RULE,
          ],
        },
        {
          label: "d", heading: "«evenDigits(24)», «evenDigits(124)»", key: ["Y", "N", "Y", "Y"],
          summary: "Has statement and loop coverage and catches the bug, but misses the false branch of the first «if».",
          steps: [
            `Statement coverage: yes.
- Both calls run «count = count + 1», «break», and «return».`,
            `Branch coverage: no.
- Every digit inspected is even (4 on 24; 4 then 2 on 124 — leading digit 1 is skipped!). So «(n % 10) % 2 == 0» is never false.`,
            `Loop coverage: yes.
- «evenDigits(24)» runs 1 pass and «evenDigits(124)» runs 2 passes (and 0 passes is unreachable).`,
            `Some test fails: yes.
- On 24, the method skips the leading 2 and returns 1 instead of 2.`,
            COVERAGE_RULE,
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q8 */
  {
    id: "emock3-q8", q: 8, title: "Equality and Hash Codes: Conference Badges", points: "32 points, 2 per box",
    listing: `A final class «Badge» is an immutable conference badge. Assume «handle» is non-null ASCII letters/digits (e.g., «"Ada"» or «"ada"»), «year» is positive, and «role» is non-null (e.g., «"speaker"»). All strings are ASCII, and «Locale.ROOT» is used for lowercasing, so «toLowerCase(Locale.ROOT)» preserves string length and agrees with «equalsIgnoreCase». Assume no arithmetic overflows.

~~~
public final class Badge {
    private final String handle;
    private final int year;
    private final String role;
    // AF(this) = (handle in lowercase, year)

    public Badge(String handle, int year, String role) {
        this.handle = handle; this.year = year; this.role = role;
    }
    private String norm() { return handle.toLowerCase(Locale.ROOT); }
}
~~~

**Part 1's baseline good «equals»:**

~~~listing Badge.java
@Override
public boolean equals(Object o) {
    if (!(o instanceof Badge)) { return false; }
    Badge b = (Badge) o;
    return norm().equals(b.norm()) && year == b.year;
}
~~~

**Part 2's three equality relations (fields may vary independently):**

~~~
E1: return this.norm().equals(b.norm());
E2: return this.norm().equals(b.norm()) && this.year == b.year;
E3: return this.handle.equals(b.handle) && this.role.equals(b.role);
~~~`,
    parts: [
      {
        intro: `**Part 1: Good «equals»?**

«Badge» has a good «equals» when every call «x.equals(o)» (with «x» declared «Badge» and «o» declared either «Object» or «Badge») returns «true» iff «o» is a «Badge» with the same «AF» as «x», and «false» otherwise («null» included), without throwing.

Each row is one change to the baseline «equals» above (alone). Every change compiles. Choose **T** if it is still a good «equals», or **F** if not.`,
        boxes: [{ label: "Good equals?", options: GOOD_EQUALS }],
        items: [
          {
            label: "a", heading: "Line 5 has «norm() == b.norm()» in place of «norm().equals(b.norm())»", key: ["F"],
            summary: "False: «==» compares String references, not contents.",
            steps: [
              `- «handle.toLowerCase()» creates a new «String» when casing changes.
- For «new Badge("Ada", 2026, "a")» and «new Badge("ada", 2026, "a")», «norm()» and «b.norm()» hold equal text «"ada"» in different «String» objects, so «==» returns «false».`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "b", heading: "Line 3 is removed", key: ["F"],
            summary: "False: passing a non-«Badge» or «null» throws instead of returning «false».",
            steps: [
              `- Calling «x.equals("Ada")» throws «ClassCastException» on line 4.
- Calling «x.equals(null)» throws «NullPointerException» on line 5 when evaluating «b.norm()».`,
              EQ_VALUE_RULE,
            ],
          },
          {
            label: "c", heading: "Line 1 is removed, line 2 becomes «public boolean equals(Badge b)», and lines 3–4 become «if (b == null) { return false; }»", key: ["F"],
            summary: "False: this overloads «equals» instead of overriding «Object.equals(Object)».",
            steps: [
              `- When «o» has declared type «Object» (as in «Object o = new Badge("ada", 2026, "a"); x.equals(o);» or inside a «HashSet»), Java resolves the call at compile time to «Object.equals(Object)».
- «Object.equals» checks reference identity («==»), returning «false» for two distinct equal «Badge» objects.`,
              "See Lecture 16's [An overload is not an override](L/lecture16-equality/notes.html#an-overload-is-not-an-override).",
            ],
          },
          {
            label: "d", heading: "Line 5 becomes «return handle.equalsIgnoreCase(b.handle) && year == b.year;»", key: ["T"],
            summary: "True: on ASCII strings, «equalsIgnoreCase» agrees with comparing «toLowerCase()».",
            steps: [
              `- Line 3 still rejects «null» and non-«Badge» objects, and the method still overrides «Object.equals(Object)».
- Two ASCII strings are equal ignoring case iff their lowercase versions are equal, so it matches «AF(this)» exactly.`,
              EQ_VALUE_RULE,
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Hash Code Compatibility Grid**

Ignore «AF» and judge each proposed «hashCode()» body against each of «E1», «E2», and «E3» independently. Collisions between unequal objects are allowed. Choose:
- **Y** if two «Badge» objects equal under that relation always have equal hash codes
- **N** if two equal «Badge» objects can have different hash codes`,
        boxes: EQ_GRID_BOXES,
        items: [
          {
            label: "e", heading: "«H1: return this.handle.hashCode();»", key: ["N", "N", "Y"],
            summary: "Incompatible with E1 and E2 (case-sensitive); compatible with E3 (exact «handle.equals»).",
            steps: [
              `- **E1: N.** «("Ada", 2026, "a")» and «("ada", 2026, "a")» satisfy E1, but «"Ada".hashCode() != "ada".hashCode()».
- **E2: N.** The same pair has matching «year», so it satisfies E2 too while hashing differently.
- **E3: Y.** E3 requires exact «handle.equals», which guarantees equal «handle.hashCode()».`,
              HASH_RULE,
            ],
          },
          {
            label: "f", heading: "«H2: return this.handle.length();»", key: ["Y", "Y", "Y"],
            summary: "Compatible with all three: ASCII case folding preserves string length.",
            steps: [
              `- **E1: Y.** Equal lowercase ASCII strings always have the same length.
- **E2: Y.** E2 implies E1, so equal objects still have the same «handle.length()».
- **E3: Y.** Equal «handle» strings have the same length.`,
              HASH_RULE,
            ],
          },
          {
            label: "g", heading: "«H3: return this.norm().hashCode() + 31 * this.year;»", key: ["N", "Y", "N"],
            summary: "Compatible only with E2; E1 and E3 both ignore «year».",
            steps: [
              `- **E1: N.** «("ada", 2025, "a")» and «("ada", 2026, "a")» satisfy E1 but differ by 31 in H3.
- **E2: Y.** E2 guarantees equal «norm()» and equal «year», so H3 is guaranteed equal.
- **E3: N.** «("ada", 2025, "a")» and «("ada", 2026, "a")» satisfy E3 (same handle and role) but differ in «year».`,
              HASH_RULE,
            ],
          },
          {
            label: "h", heading: "«H4: return this.year * 7 + this.role.length();»", key: ["N", "N", "N"],
            summary: "Incompatible with all three: every relation ignores at least one of «year» or «role».",
            steps: [
              `- **E1: N.** E1 ignores both «year» and «role».
- **E2: N.** «("ada", 2026, "a")» and «("ada", 2026, "ab")» satisfy E2, but «role.length()» differs.
- **E3: N.** «("ada", 2025, "a")» and «("ada", 2026, "a")» satisfy E3, but «year» differs.`,
              HASH_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q9 */
  {
    id: "emock3-q9", q: 9, title: "Generics: Wildcards, Erasure, and Signature Matrix", points: "42 points, 2 per box",
    listing: `Every list here is a «java.util.List».

**Part 1 setup:**

~~~
class Media { }
class Audio extends Media { int seconds() { ... } }
class Podcast extends Audio { }
class Video extends Media { }

static void check(
        List<Media> media,
        List<? extends Media> anyMedia,
        List<? extends Audio> anyAudio,
        List<? super Podcast> forPods,
        List<? super Audio> forAudio) {
    // Each row's statement goes here alone.
}
~~~

**Part 2 setup:**

~~~
interface Track { int seconds(); }
interface Episode extends Track { }

SIGNATURE {
    if (x.get(0).seconds() < y.get(0).seconds()) {
        return y.get(0);
    }
    return x.get(0);
}

void client(List<String> titles, List<Track> tracks, List<Episode> eps) {
    String s  = longer(titles, titles); // Call 1
    Track t   = longer(eps, tracks);    // Call 2
    Episode e = longer(eps, eps);       // Call 3
}
~~~`,
    parts: [
      {
        intro: `**Part 1: Wildcard Assignability and Erasure**

For each statement placed alone in the body of «check», choose:
- **Y** if «javac» accepts it
- **N** if «javac» refuses it`,
        boxes: [{ label: "Accepted?", options: ACCEPTED }],
        items: [
          {
            label: "a", heading: "«forPods = forAudio;»", key: ["Y"],
            summary: "Accepted: every list «forAudio» may hold («Audio», «Media», or «Object») is also a valid «List<? super Podcast>».",
            steps: [
              `- «forAudio» allows element types «{Audio, Media, Object}».
- «forPods» allows «{Podcast, Audio, Media, Object}».
- Since «{ RHS } ⊆ { LHS }», «javac» accepts the assignment.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "b", heading: "«forAudio = forPods;»", key: ["N"],
            summary: "Refused: «forPods» may refer to a «List<Podcast>», which is not a «List<? super Audio>».",
            steps: [
              `- «forPods» could hold a «List<Podcast>».
- «forAudio» promises you can call «forAudio.add(new Audio())», which would be unsafe on a «List<Podcast>».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "c", heading: "«anyMedia = forAudio;»", key: ["N"],
            summary: "Refused: «forAudio» may refer to a «List<Object>», whose elements are not guaranteed to be «Media».",
            steps: [
              `- «forAudio» can be a «List<Object>» containing a «String».
- «anyMedia» requires a list whose elements are all «Media» (or a subtype).`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "d", heading: "«anyAudio.add(null);»", key: ["Y"],
            summary: "Accepted: «null» is a valid value of every reference type, so it is the one value «add» accepts on «List<? extends ...>».",
            steps: [
              `- «anyAudio» holds elements of some unknown subtype of «Audio».
- No non-null object can be safely added, because it might not match that unknown subtype.
- «null» belongs to every reference type, so «javac» accepts «add(null)».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "e", heading: "«boolean ok = anyMedia instanceof List<Audio>;»", key: ["N"],
            summary: "Refused: type erasure removes «<Audio>» at run time, so «javac» refuses checking whether «anyMedia» is a «List<Audio>».",
            steps: [
              `- At run time, both «List<Audio>» and «List<Video>» are erased to raw «List».
- «javac» refuses «anyMedia instanceof List<Audio>» because the JVM cannot check the erased type argument «Audio» at run time.`,
              "See Lecture 17's [When the program runs](L/lecture17-generics/notes.html#when-the-program-runs).",
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Signature Matrix**

Each row gives a signature for «longer» in Part 2 above. Remember: «javac» checks each call in «client» against the **signature** of «longer», **not** against its body (so a call can compile even when «Body» fails!). For each row, choose **Y** (compiles) or **N** (fails to compile) for «Body», «Call 1», «Call 2», and «Call 3».`,
        boxes: SIG_MATRIX_BOXES,
        items: [
          {
            label: "f", heading: "«<T extends Track> T longer(List<T> x, List<T> y)»", key: ["Y", "N", "N", "Y"],
            summary: "Body compiles and Call 3 compiles («T = Episode»), but Call 1 fails the bound and Call 2 fails invariance.",
            steps: [
              `- **Body: Y.** Both lists hold «T», and «T extends Track» gives «seconds()» and returns «T».
- **Call 1: N.** «String» does not extend «Track».
- **Call 2: N.** Invariance: «x» needs «T = Episode» and «y» needs «T = Track»; no single «T» matches both «List<Episode>» and «List<Track>».
- **Call 3: Y.** «T = Episode» fits both lists and returns «Episode».`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "g", heading: "«<T> T longer(List<T> x, List<T> y)»", key: ["N", "Y", "N", "Y"],
            summary: "Body fails («Object» has no «seconds()»), yet Call 1 and Call 3 compile against the signature!",
            steps: [
              `- **Body: N.** Unbounded «T» has only «Object»'s methods, not «seconds()».
- **Call 1: Y.** Checked against the signature only: «T = String» fits both «List<String>» arguments and returns «String».
- **Call 2: N.** Invariance: no single «T» makes «List<Episode>» and «List<Track>» both equal to «List<T>».
- **Call 3: Y.** «T = Episode» fits both lists and returns «Episode».`,
              "See Lecture 17's [What the code may do with an E](L/lecture17-generics/notes.html#what-the-code-may-do-with-an-e).",
            ],
          },
          {
            label: "h", heading: "«Track longer(List<? extends Track> x, List<? extends Track> y)»", key: ["Y", "N", "Y", "N"],
            summary: "Body and Call 2 compile, but Call 3 fails because the return type is widened to «Track».",
            steps: [
              `- **Body: Y.** Elements of both lists are «Track»s, so «seconds()» compiles and returning a «Track» compiles.
- **Call 1: N.** «List<String>» is not «List<? extends Track>».
- **Call 2: Y.** Both «List<Episode>» and «List<Track>» fit «List<? extends Track>», and the result fits «Track t».
- **Call 3: N.** The call returns «Track», which cannot be assigned to «Episode e» without a cast.`,
              WILDCARD_RULE,
            ],
          },
          {
            label: "i", heading: "«<T extends Track> T longer(List<? extends T> x, List<? extends T> y)»", key: ["Y", "N", "Y", "Y"],
            summary: "Best signature: Body, Call 2 («T = Track»), and Call 3 («T = Episode») all compile, while Call 1 is properly rejected.",
            steps: [
              `- **Body: Y.** Elements of «x» and «y» are «T» (which extends «Track»), so «seconds()» and returning «T» both compile.
- **Call 1: N.** «String» does not extend «Track».
- **Call 2: Y.** «T = Track» fits both «List<Episode>» and «List<Track>» as «List<? extends Track>», returning «Track».
- **Call 3: Y.** «T = Episode» fits both lists and returns «Episode».`,
              WILDCARD_RULE,
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q10 */
  {
    id: "emock3-q10", q: 10, title: "Design Patterns: Choose the Pattern", points: "32 points, 4 per box", refLabel: "Patterns",
    listing: `A wrapper holds another object in a field and does its work by calling that object's methods. Choose the most specific pattern that solves each problem. A letter may be used more than once, or not at all. Where **C** (Singleton) or **D** (Interning) solves a row's problem, choose that letter rather than **A** (Static factory method).

- **A · Static factory method:** a «static» method clients call instead of a constructor to obtain an object (can return a subtype, an «Optional», or enforce a private constructor).
- **B · Factory Method:** an instance method a class declares for creating an object, which each subclass overrides to say which class of object to make.
- **C · Singleton:** a class that has only one instance in the whole program, handed out by one method.
- **D · Interning:** keeping one shared instance per abstract value and returning that same instance whenever that value is requested.
- **E · Builder:** an object that collects parts via named methods and then constructs the target object all at once.
- **F · Adapter:** a wrapper that gives a wrapped object a different interface.
- **G · Decorator:** a wrapper that keeps the wrapped object's interface and adds or changes behavior.
- **H · Proxy:** a wrapper that keeps the wrapped object's interface and controls access (when the wrapped object is created or which callers may use it).
- **I · Observer:** objects registered with a subject to be notified of each change; the set of registered objects may change while the program runs.`,
    parts: [{
      intro: "For each scenario, choose the letter (**A**–**I**) of the pattern that best solves it.",
      boxes: [{ label: "Pattern", options: PATTERN_9 }],
      items: [
        {
          label: "a",
          heading: "An immutable «RequestOptions» has a URL, a user-agent string, an auth header, a proxy host, and three optional timeouts. Callers keep passing the user-agent where the URL belongs; you want each part named at the call site before building the object.",
          key: ["E"],
          summary: "E · Builder: named methods (e.g., «.url(...).userAgent(...).build()») eliminate positional argument swaps.",
          steps: [
            `- Several parameters share the same type («String» / «int»), so «javac» accepts swapped positional arguments.
- A builder names each part separately and constructs the immutable object once in «build()».`,
            "See Lecture 21's [A builder names each part](L/lecture21-patterns2/notes.html#a-builder-names-each-part).",
          ],
        },
        {
          label: "b",
          heading: "An immutable «LetterGrade» has only 12 valid values («\"A\"», «\"A-\"», …, «\"F\"»), yet a transcript job creates millions of them. You want «LetterGrade.of(\"A\")» to always return the exact same object so at most 12 instances ever exist.",
          key: ["D"],
          summary: "D · Interning: one shared instance per distinct value (12 total, not 1 total).",
          steps: [
            `- Singleton would mean one object for the whole class; here there are 12 values, one object each.
- Sharing is safe because «LetterGrade» is immutable.`,
            "See Lecture 21's [Interning](L/lecture21-patterns2/notes.html#interning).",
          ],
        },
        {
          label: "c",
          heading: "A library class «PdfCanvas» has «drawGlyph(int y, int x, char c)» and cannot be changed, while your app is written against an interface «Grid» with «put(int x, int y, char c)». You write a wrapper implementing «Grid» that holds a «PdfCanvas».",
          key: ["F"],
          summary: "F · Adapter: the wrapper gives «PdfCanvas» an interface («Grid») that its class lacks.",
          steps: [
            `- «PdfCanvas» already does the work under a different method name and parameter order.
- Only an adapter changes the interface; decorators and proxies preserve it.`,
            "See Lecture 21's [Wrappers, and an adapter for the help queue](L/lecture21-patterns2/notes.html#wrappers-and-an-adapter-for-the-help-queue).",
          ],
        },
        {
          label: "d",
          heading: "To authenticate an HTTP request, clients call one method «Session.from(exchange)» which returns an «Optional<Session>» — holding a «Session» if the cookie is valid, and empty otherwise — while preventing any client from calling «new Session(...)» directly.",
          key: ["A"],
          summary: "A · Static factory method: a constructor cannot return an «Optional» or refuse to make a «Session» without throwing.",
          steps: [
            `- A «static» method chooses its own return type («Optional<Session>») and pairs with a «private» constructor so «javac» enforces that every «Session» came through «from».
- There is no limit to 1 object (not Singleton) or 1 per value (not Interning).`,
            "See Lecture 20's [Design Patterns 1](L/lecture20-patterns1/notes.html).",
          ],
        },
        {
          label: "e",
          heading: "An abstract test class «MapSpecTest» has 35 tests written only against the «SimpleMap» interface. To run all 35 tests on «ArrayMap» and on «TreeMap», each subclass overrides one short method «makeEmpty()» saying which class of map to instantiate.",
          key: ["B"],
          summary: "B · Factory Method: subclasses override an instance method to decide which concrete class to create.",
          steps: [
            `- Static methods cannot be overridden by subclasses, so a static factory method does not fit.
- Each test subclass overrides «makeEmpty()», reusing all 35 tests unchanged.`,
            "See Lecture 20's [Design Patterns 1](L/lecture20-patterns1/notes.html).",
          ],
        },
        {
          label: "f",
          heading: "Live dashboard panels display every update made to a «TicketQueue». Throughout the day, new dashboards connect and old ones disconnect; each connected dashboard should be notified of every queue update while connected.",
          key: ["I"],
          summary: "I · Observer: panels register and unregister dynamically to be told of each change.",
          steps: [
            `- A decorator is fixed at wrapping time and cannot easily add/remove listeners while other code holds a reference to the queue.
- Observer keeps a mutable list of registered listeners notified on each state change.`,
            "See Lecture 24's [The observer](L/lecture24-patterns3/notes.html#the-observer).",
          ],
        },
        {
          label: "g",
          heading: "Each «Archive» holds a 200 MB file on disk, and most archives are never queried during a run. You want an object that clients use exactly like an «Archive», which loads the real file only on the first call.",
          key: ["H"],
          summary: "H · Proxy: keeps the «Archive» interface and controls when the expensive underlying object is created.",
          steps: [
            `- Clients keep using «Archive» unchanged; the wrapper defers loading until the first call (lazy initialization) without altering what calls return.`,
            "See Lecture 21's [A proxy for each saved book](L/lecture21-patterns2/notes.html#a-proxy-for-each-saved-book).",
          ],
        },
        {
          label: "h",
          heading: "You want every call made through the «Archive» interface on any implementation — including calls that only read from the archive — to also record its elapsed time to a log, using one new class without modifying any existing implementation.",
          key: ["G"],
          summary: "G · Decorator: keeps the «Archive» interface and adds timing behavior to every call across any implementation.",
          steps: [
            `- Every call still reaches the wrapped archive (not access control, so not Proxy).
- Read-only calls change no state, so Observer (which notifies on changes) does not cover them; a Decorator wraps every method.`,
            "See Lecture 21's [A decorator for every help queue](L/lecture21-patterns2/notes.html#a-decorator-for-every-help-queue).",
          ],
        },
      ],
    }],
  },

  /* ---------------------------------------------------------------- Q11 */
  {
    id: "emock3-q11", q: 11, title: "Design Patterns: What javac Checks and Dispatch", points: "30 points, 5 per box",
    listing: `**Part 2 code (Overloading, Overriding, and Visitor Double Dispatch):**

~~~
interface Node {
    String kind();
    String accept(Printer p);
}
class Lit implements Node {
    public String kind() { return "Lit"; }
    public String accept(Printer p) { return p.visit(this); }
}
class Add implements Node {
    public String kind() { return "Add"; }
    public String accept(Printer p) { return p.visit(this); }
}
class Printer {
    String label(Node n) { return "Node"; }
    String label(Lit n)  { return "Lit"; }
    String label(Add n)  { return "Add"; }

    String visit(Lit n)  { return "V-Lit"; }
    String visit(Add n)  { return "V-Add"; }
}
~~~

A method runs:

~~~
Node x = new Lit();
Printer p = new Printer();
~~~`,
    parts: [
      {
        intro: `**Part 1: What Does «javac» Check?**

Each claim describes Java code using a design pattern. Assume all undescribed parts compile. Choose:
- **T** if «javac» refuses the code
- **F** if «javac» accepts it`,
        boxes: [{ label: "Refused?", options: REFUSED_TF }],
        items: [
          {
            label: "a",
            heading: "In a Visitor pattern, interface «StmtVisitor<R>» declares abstract methods «R visitAssign(Assign a)» and «R visitIf(If s)». Concrete class «PrettyPrint implements StmtVisitor<String>» implements «visitAssign(Assign)» and inherits no other methods, omitting «visitIf(If)». Claim: «javac» refuses «PrettyPrint».",
            key: ["T"],
            summary: "True: a concrete class must implement every abstract method of its interface, so «javac» catches missing visitor cases.",
            steps: [
              `- That compile-time exhaustiveness check is one of the main advantages of the Visitor pattern.`,
              "See Lecture 24's [What javac checks about a visitor](L/lecture24-patterns3/notes.html#what-javac-checks-about-a-visitor).",
            ],
          },
          {
            label: "b",
            heading: "In an Observer pattern, «ObservedCache.put(k, v)» calls «notifyObservers()» before calling «inner.put(k, v)», breaking the Javadoc comment that observers are notified after each change. Claim: «javac» refuses «ObservedCache».",
            key: ["F"],
            summary: "False: «javac» checks types and signatures, never Javadoc promises or call order.",
            steps: [
              `- Both calls are type-correct, so «javac» accepts «ObservedCache»; observers simply see stale state at run time.`,
              "See Lecture 24's [What javac checks about an observer](L/lecture24-patterns3/notes.html#what-javac-checks-about-an-observer).",
            ],
          },
          {
            label: "c",
            heading: "Interface «Cache» declares «String get(String key)» with no «throws» clause. «FileCacheProxy implements Cache» declares «public String get(String key) throws java.io.IOException». Claim: «javac» refuses «FileCacheProxy».",
            key: ["T"],
            summary: "True: «IOException» is checked, and an implementation cannot add a checked exception not declared on the interface method.",
            steps: [
              `- A client typed against «Cache» is not required to catch «IOException», so «javac» refuses the override.`,
              "See Lecture 21's [What javac checks about a proxy](L/lecture21-patterns2/notes.html#what-javac-checks-about-a-proxy).",
            ],
          },
          {
            label: "d",
            heading: "«Query.Builder» has fluent setters «Builder table(String)» and «Builder limit(int)», and «Query build()» throws «IllegalStateException» if «table» was not set. A client calls «new Query.Builder().limit(10).build()» without calling «table(...)». Claim: «javac» refuses the call.",
            key: ["F"],
            summary: "False: «javac» checks only that each chained method exists with matching types, not that every required setter was called.",
            steps: [
              `- The missing «table» is detected only at run time inside «build()».`,
              "See Lecture 21's [A builder names each part](L/lecture21-patterns2/notes.html#a-builder-names-each-part).",
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Overloading vs. Overriding and Double Dispatch**

Refer to the **Part 2 code** («Node», «Lit», «Add», «Printer») with «Node x = new Lit();» and «Printer p = new Printer();». Choose the letter of the right answer.`,
        boxes: [{ label: "Choice", options: ABCD }],
        items: [
          {
            label: "e", heading: "What does «p.label(x) + \"/\" + x.kind()» evaluate to?", key: ["B"],
            prompt: `- **A.** «"Node/Node"»
- **B.** «"Node/Lit"»
- **C.** «"Lit/Lit"»
- **D.** Does not compile`,
            summary: "B: overloading picks «label(Node)» from «x»'s compile-time type («Node»), while overriding dispatches «x.kind()» on «x»'s runtime class («Lit»).",
            steps: [
              `- «p.label(x)»: «label» is overloaded, so «javac» picks the overload using the argument's declared compile-time type («Node»), calling «label(Node)» → «"Node"».
- «x.kind()»: «kind» is overridden, so Java dispatches on the receiver's runtime class («Lit»), returning «"Lit"».`,
              "See Lecture 24's [Can overloading choose the case?](L/lecture24-patterns3/notes.html#can-overloading-choose-the-case).",
            ],
          },
          {
            label: "f", heading: "What does «x.accept(p)» evaluate to?", key: ["A"],
            prompt: `- **A.** «"V-Lit"»
- **B.** «"Node"»
- **C.** «"V-Add"»
- **D.** Does not compile because «Printer» has no «visit(Node)» method`,
            summary: "A: double dispatch! «x.accept(p)» dynamically dispatches to «Lit.accept», where «this» has compile-time type «Lit», resolving «p.visit(this)» to «visit(Lit)».",
            steps: [
              `- First dispatch (runtime overriding): «x.accept(p)» runs «Lit.accept(Printer p)».
- Second dispatch (compile-time overloading inside «Lit»): «this» has static type «Lit», so «p.visit(this)» binds to «visit(Lit)» and returns «"V-Lit"».
- «Printer» needs no «visit(Node)» method because «visit» is never called with a «Node»-typed expression.`,
              "See Lecture 24's [The visitor](L/lecture24-patterns3/notes.html#the-visitor).",
            ],
          },
        ],
      },
    ],
  },

  /* ---------------------------------------------------------------- Q12 */
  {
    id: "emock3-q12", q: 12, title: "Web Apps and Live Systems: Debugging, Auth, and Upgrades", points: "36 points, 3 per box",
    rawListingPrefix: NETWORK_TABLE,
    listing: `This web app loads and saves short notes per book (book names and note text are plain words without quotes). The HTML page has «<input id="book" type="text">», «<input id="note" type="text">», and «<button id="save">Save</button>» (not in any «<form>»), and loads «notes.js» after those elements. Code not shown is correct.

~~~listing notes.js
// showNote and showError (not shown) display their argument on the page.
// response.ok is true for a status from 200 to 299.
async function loadNote(book) {
  const response = await fetch("/api/note?book=" + encodeURIComponent(book));
  if (!response.ok) {
    showError(response.status);
    return;
  }
  const data = response.json();
  showNote(data.text);
}
async function saveNote() {
  const book = document.getElementById("book").textContent;
  const text = document.getElementById("note").value;
  const response = await fetch("/api/note", {
    method: "POST",
    body: new URLSearchParams({book: book, text: text}),
  });
  if (!response.ok) {
    showError(response.status);
    return;
  }
  const data = await response.json();
  showNote(data.text);
}
document.getElementById("save").addEventListener("click", saveNote);
~~~

~~~listing NotesServer.java
// GET  /api/note  query param book; sends {"text": ...}, or 400 if book is missing
// POST /api/note  body fields book and text; saves note and sends {"text": ...},
//                 or 400 if book or text is missing
// getRawQuery() gives the part after ?, or null if none.
// parseForm URL-decodes keys and values, turning "a=1&b=2" into a map; given null or "", an empty map.
// sendJson and sendText send a status and a body.
private void handle(HttpExchange exchange) throws IOException {
    String method = exchange.getRequestMethod();
    String path = exchange.getRequestURI().getPath();
    if (method.equals("GET") && path.equals("/api/note")) {
        handleGet(exchange);
    } else if (method == "POST" && path.equals("/api/note")) {
        handlePost(exchange);
    } else {
        sendText(exchange, 404, "text/plain", "Not Found");
    }
}
private void handleGet(HttpExchange exchange) throws IOException {
    String query = exchange.getRequestURI().getRawQuery();
    String book = parseForm(query).get("book");
    if (book == null) {
        sendJson(exchange, 400, "{\\"error\\": \\"book required\\"}");
        return;
    }
    sendJson(exchange, 200, "{\\"text\\": \\"" + notes.getOrDefault(book, "") + "\\"}");
}
private void handlePost(HttpExchange exchange) throws IOException {
    String body = exchange.getRequestURI().getRawQuery();
    Map<String, String> fields = parseForm(body);
    String book = fields.get("book");
    String text = fields.get("text");
    if (book == null || text == null) {
        sendJson(exchange, 200, "{\\"error\\": \\"missing field\\"}");
        return;
    }
    notes.put(book, text);
    sendJson(exchange, 200, "{\\"text\\": \\"" + text + "\\"}");
}
~~~`,
    parts: [
      {
        intro: `**Part 1: Debugging with the Network Tab**

The Network tab (top of the reference panel) shows three requests: «loadNote("dune")», clicking «Save» with «"dune"» in «#book» and «"great"» in «#note», and a direct «POST /api/note» after fixing routing.

A line has a bug if it must change for the app to work as the comments atop «NotesServer.java» say (including returning status 400 when a required field is missing). Changing only the buggy lines is enough. Where a fault could be fixed on either of two lines, the bug is on the earlier one. Choose **Y** if the line has a bug, or **N** if it does not.`,
        boxes: [{ label: "Bug?", options: BUG_YN }],
        items: [
          {
            label: "a", heading: "«notes.js», line 9: «const data = response.json();»", key: ["Y"],
            summary: "Bug: missing «await».",
            steps: [
              `- «response.json()» returns a «Promise», not the parsed object, so «data.text» is «undefined».
- Fix: «const data = await response.json();».`,
              "See Lecture 12's [What fetch returns](L/lecture12-js/notes.html#what-fetch-returns).",
            ],
          },
          {
            label: "b", heading: "«notes.js», line 13: «const book = document.getElementById(\"book\").textContent;»", key: ["Y"],
            summary: "Bug: an «<input>» holds typed text in «.value», not «.textContent».",
            steps: [
              `- «.textContent» of an «<input>» is «""», which is why the Network tab shows «book=&text=great».
- Fix: «document.getElementById("book").value».`,
              "See Lecture 12's [Posting](L/lecture12-js/notes.html#posting).",
            ],
          },
          {
            label: "c", heading: "«notes.js», line 17: «body: new URLSearchParams({book: book, text: text}),»", key: ["N"],
            summary: "No bug: «URLSearchParams» encodes both form fields as «parseForm» expects.",
            steps: [
              `- It properly URL-encodes values containing «&» or «=» and matches the field names «book» and «text» read by «handlePost».`,
              "See Lecture 12's [Posting](L/lecture12-js/notes.html#posting).",
            ],
          },
          {
            label: "d", heading: "«notes.js», line 26: «document.getElementById(\"save\").addEventListener(\"click\", saveNote);»", key: ["N"],
            summary: "No bug: passes the function «saveNote» itself (without «()») as the click listener.",
            steps: [
              `- Passing «saveNote» registers the function to run on each click. Adding parentheses («saveNote()») would be the bug.`,
              "See Lecture 12's [Posting](L/lecture12-js/notes.html#posting).",
            ],
          },
          {
            label: "e", heading: "«NotesServer.java», line 12: «} else if (method == \"POST\" && path.equals(\"/api/note\")) {»", key: ["Y"],
            summary: "Bug: compares «String»s with «==» instead of «.equals(\"POST\")».",
            steps: [
              `- «exchange.getRequestMethod()» can return a distinct «String» object from the literal «"POST"», so «==» fails and falls through to 404 Not Found.
- Fix: «method.equals("POST")».`,
              "See Lecture 16's [The same queue twice](L/lecture16-equality/notes.html#the-same-queue-twice).",
            ],
          },
          {
            label: "f", heading: "«NotesServer.java», line 19: «String query = exchange.getRequestURI().getRawQuery();»", key: ["N"],
            summary: "No bug: a «GET» request carries its parameters in the URL query string.",
            steps: [
              `- «GET /api/note?book=dune» puts «book=dune» after the «?», which «getRawQuery()» reads accurately.`,
              "See Lecture 9's [GET asks, POST changes](L/lecture09-web/notes.html#get-asks-post-changes).",
            ],
          },
          {
            label: "g", heading: "«NotesServer.java», line 28: «String body = exchange.getRequestURI().getRawQuery();»", key: ["Y"],
            summary: "Bug: «handlePost» reads the URL query string instead of the «POST» request body.",
            steps: [
              `- «POST /api/note» puts «book=dune&text=great» in the request body, so «getRawQuery()» returns «null» and «fields» is empty.
- Fix: «new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8)».`,
              "See Lecture 9's [GET asks, POST changes](L/lecture09-web/notes.html#get-asks-post-changes).",
            ],
          },
          {
            label: "h", heading: "«NotesServer.java», line 33: «sendJson(exchange, 200, \"{\\\"error\\\": \\\"missing field\\\"}\");»", key: ["Y"],
            summary: "Bug: sends status 200 instead of 400 on a bad request.",
            steps: [
              `- With status 200, «response.ok» is true on the client, so «saveNote» skips «showError» and tries to display «data.text» («undefined»).
- Fix: send status «400».`,
              "See Lecture 9's [A request is text](L/lecture09-web/notes.html#a-request-is-text).",
            ],
          },
        ],
      },
      {
        intro: `**Part 2: Users, Authorization, and Live Upgrades (Lectures 18, 19, 22)**

Now suppose «NotesServer» is expanded to support per-user private notebooks stored on disk. For each statement about a design or upgrade choice, choose:
- **Y** if the claim is true / the choice is safe as stated
- **N** if not`,
        boxes: [{ label: "Safe / true?", options: YN }],
        items: [
          {
            label: "i",
            heading: "To delete a note, «app.js» sends «POST /api/delete» with form body «user=ada&book=dune», and «handleDelete» trusts «fields.get(\"user\")» without checking any server-side session or login header. This prevents «bob» from deleting «ada»'s notes.",
            key: ["N"],
            summary: "No: any client can forge «user=ada» in a POST body; identity must come from server-verified authentication.",
            steps: [
              `- A client is not limited to running «app.js»; «bob» can send «curl -d 'user=ada&book=dune'» directly.
- Authentication ("who is asking") must be checked on the server (e.g., via «User.from(exchange)»).`,
              "See Lecture 19's [Who is asking](L/lecture19-users/notes.html#who-is-asking) and [Who may do what?](L/lecture19-users/notes.html#who-may-do-what).",
            ],
          },
          {
            label: "j",
            heading: "When an already-authenticated user «bob» sends a valid request to delete a note from «ada»'s private notebook, returning HTTP «403» (Forbidden) rather than «401» (Unauthorized) properly distinguishes an authorization failure from an authentication failure.",
            key: ["Y"],
            summary: "Yes: «401» means unauthenticated (server doesn't know who you are); «403» means authenticated but unauthorized (you aren't allowed).",
            steps: [
              `- The server already knows the caller is «bob» (authenticated), and rejects the action because «bob» lacks permission on «ada»'s notebook (authorization → 403).`,
              "See Lecture 19's [Who may do what?](L/lecture19-users/notes.html#who-may-do-what).",
            ],
          },
          {
            label: "k",
            heading: "During a live upgrade where working Version 1 pages (with Part 1's bugs fixed) are still open in browsers, deploying Version 2 of «GET /api/note» that returns «{\"text\": \"...\", \"updatedAt\": 1700000000}» (adding an extra JSON field while keeping «\"text\"» and status codes unchanged) keeps Version 1 pages working, since Version 1 reads only «data.text» and «response.ok».",
            key: ["Y"],
            summary: "Yes: preserving existing fields and statuses while adding an optional field is backward-compatible with Version 1 clients.",
            steps: [
              `- Version 1 clients still receive status 200 and «data.text», ignoring the extra «updatedAt» property.
- Strengthening or backward-compatibly extending a server's response breaks no valid existing client.`,
              "See Lecture 22's [A stronger specification breaks no client](L/lecture22-upgrading/notes.html#a-stronger-specification-breaks-no-client).",
            ],
          },
          {
            label: "l",
            heading: "Deploying Version 2 of «NotesServer» that switches the on-disk file format from plain «book:text» lines to JSON, without migrating or still reading the old «book:text» files, still satisfies the persistence promise for notes saved by Version 1.",
            key: ["N"],
            summary: "No: stored data is a client from the past — if Version 2 cannot read or migrate Version 1's files, previously saved notes are broken or lost.",
            steps: [
              `- Persistence promises that saved notes survive across restarts, including upgrades.
- Version 2 must either migrate existing files or support reading the old format.`,
              "See Lecture 22's [Stored data is a client from the past](L/lecture22-upgrading/notes.html#stored-data-is-a-client-from-the-past).",
            ],
          },
        ],
      },
    ],
  },
];

export const EXTRA_MOCK_3: Exam = {
  name: "Extra mock final 3 (Gap-Boxer)",
  about: "An anti-clone 110-minute mock final (12 questions, 133 boxes, 397 points) targeting every official practice format and in-scope lecture topic skipped by the official mock final and extra mocks 1–2.",
  solution: "the worked answer",
  submit: "exam",
  minutes: 110,
  links: [],
  pages: PAGES,
};
