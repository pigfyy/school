// This quarter's midterm (26au, Fri Nov 13) as data: the exam's wording, its keys and the official key's worked
// answers, from materials/cse331/midterm/actual/midterm.txt and midterm-key.txt (URLs in sources.json). Also the
// types and rule links that mock.ts (the course's mock midterm) and extra-mock.ts (a new one) share.
// build.ts renders every exam into the midterm tab; verify.ts checks the keys against the keys' text and by brute force.
//
// Text is a small markup that build.ts turns into HTML (md): «code», **bold**, [text](url) with L/ for the course's
// lectures, lines starting "- " or "1. " (indent two spaces to nest), ~~~ fences around code, and paragraphs.

export const EXAM_URL = "https://courses.cs.washington.edu/courses/cse331/26au/exams/midterm.pdf";
export const KEY_URL = "https://courses.cs.washington.edu/courses/cse331/26au/exams/midterm-key.pdf";

/** One answer box: its label and the options it offers, value to label. */
export type Box = { label: string; options: Record<string, string> };
/** A lettered item. key holds one letter per box (written items have none); steps are the key's worked answer. */
export type ExamItem = { label: string; heading: string; prompt?: string; key: string; summary: string; steps: string[] };
/** Items that share boxes and the instructions above them. written: a free answer marked against the solution.
 *  work: each item keeps a "Your work" box, with a button that copies its code in (Hoare triples). */
export type ExamPart = { intro: string; boxes: Box[]; written?: boolean; work?: boolean; items: ExamItem[] };
/** One page of the site: a question. listing: the code its items read, kept beside them on a wide screen. */
export type ExamPage = { id: string; q: number | "ec"; title: string; points: string; listing?: string; parts: ExamPart[] };
/** One exam in the rail. about opens each page's lede; solution names what Solution opens; links go on each page.
 *  submit: nothing is checked until a Submit, one per question page ("page") or one at the end of the whole exam
 *  ("exam"), which is also timed: its pages stay covered until Start, and the time on each question is kept against
 *  minutes. See site/cse331/midterm/week.ts. Without submit each pick is checked at once. */
export type Exam = { name: string; about: string; solution: string; links: [text: string, url: string][]; pages: ExamPage[] }
  & ({ submit?: "page" } | { submit: "exam"; minutes: number });

export const TF = { T: "T, true", F: "F, false" };
export const YN = { Y: "Y, yes", N: "N, no" };
export const CHECKS = { Y: "Y, passes", N: "N, fails" };
export const LOOP_BOXES: Box[] = [
  { label: "(1) «P» implies «I»", options: CHECKS },
  { label: "(2) the body keeps «I»", options: CHECKS },
  { label: "(3) «I» at exit implies «Q»", options: CHECKS },
];

export const STRENGTH = "The rule: Lecture 2's [Stronger and weaker](L/lecture02-specifications/notes.html#stronger-and-weaker).";
export const ASSIGN = "[The rules for an assignment](L/lecture07-reasoning/notes.html#the-rules-for-an-assignment)";
export const COND = "[The rule for a conditional](L/lecture07-reasoning/notes.html#the-rule-for-a-conditional)";
export const WHILE = "The rule: Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop).";
export const RI = "The definition: Lecture 11's [Representation invariants](L/lecture11-reps/notes.html#representation-invariants).";
export const SUBTYPE = "The rule: [behavioral subtyping](L/lecture14-subtyping/notes.html#a-behavioral-subtype-keeps-every-promise).";
export const HASH = "The rule: [Lecture 16 on «equals» and «hashCode»](L/lecture16-equality/notes.html#the-override-and-the-hash-code).";
export const COVERAGE = "The definitions: Lecture 5's [Statement coverage](L/lecture05-coverage/notes.html#statement-coverage), [Branch coverage](L/lecture05-coverage/notes.html#branch-coverage), and [Loop coverage](L/lecture05-coverage/notes.html#loop-coverage).";

const REPLACE_ALL = `~~~
for (int i = 0; i < list.size(); i++) {
    if (list.get(i) == x) {
        list.set(i, y);
    }
}
~~~`;
const REPLACE_FIRST = `~~~
for (int i = 0; i < list.size(); i++) {
    if (list.get(i) == x) {
        list.set(i, y);
        return;
    }
}
~~~`;

const SOUP_RULES = `Compare public instance methods and class-wide promises. Ignore constructor signatures. You may assume no arithmetic here ever overflows.

Ingredients are a sequence of non-null strings, oldest first. Serving and noodle counts are nonnegative. Every method leaves unmentioned abstract state unchanged. «getServings_0» and «getNoodles_0» mean the counts at method entry.

For each declaration with «extends», consider the row independently. Inherited methods keep their superclass specifications.

All declarations with «extends» are legal Java. For each one, decide whether it is a behavioral subtype of its superclass: its contracts must keep every promise the superclass makes.

For each class, write in its box:
- **Y** if it is a behavioral subtype of its superclass
- **N** if it is not`;
const SUBTYPE_BOX: Box[] = [{ label: "Subtype?", options: { Y: "Y, subtype", N: "N, not a subtype" } }];

const EXAM: ExamPage[] = [
  {
    id: "exam-q1", q: 1, title: "Concepts: True or False", points: "12 points",
    parts: [{
      intro: `Use the course notes' terminology and coverage conventions.

For each statement, write in its box:
- **T** if the statement is true
- **F** if the statement is false`,
      boxes: [{ label: "True?", options: TF }],
      items: [
        { label: "a", heading: "The course motto is \"Your job is to deliver code that you know works.\"", key: "T",
          summary: "True. The motto asks for both working code and knowledge that it works.",
          steps: ["The source: [Lecture 1](L/lecture01-assertions/notes.html)."] },
        { label: "b", heading: "For code without loops, forward reasoning from a given precondition finds the weakest postcondition.", key: "F",
          summary: "False. The forward rules find the strongest postcondition, not the weakest one.",
          steps: [`- A desired postcondition may be weaker than the claim they find.
- The restriction to code without loops matters: in general, no rule computes the strongest postcondition of every loop.`,
            "The rules: Lecture 7's [Two directions](L/lecture07-reasoning/notes.html#two-directions) and Lecture 8's [A loop](L/lecture08-loops/notes.html#a-loop)."] },
        { label: "c", heading: "Every subclass of Java's «Exception» class is a checked exception.", key: "F",
          summary: "False. «RuntimeException» is a subclass of «Exception», but is unchecked.",
          steps: [`- Its subclasses are unchecked too.
- Checked exceptions must be caught or declared; unchecked exceptions do not have that compiler requirement.`,
            "The rule: Lecture 6's [A checked exception](L/lecture06-errors/notes.html#a-checked-exception)."] },
        { label: "d", heading: "«checkRep» should be called at both the beginning and the end of every constructor.", key: "F",
          summary: "False. Check at the end of a constructor.",
          steps: [`- A constructor must establish the representation invariant.
- The fields can violate it before initialization, so a check at the beginning can fail even when the constructor is correct.
- The beginning-and-end rule applies to non-private mutators.`,
            "The rule: Lecture 11's [Checking the representation invariant with checkRep](L/lecture11-reps/notes.html#checking-the-representation-invariant-with-checkrep)."] },
        { label: "e", heading: "An «equals» method that satisfies Java's contract must return true for «x.equals(x)» for every non-null object reference «x».", key: "T",
          summary: "True. This is reflexivity, one of the requirements of the contract.",
          steps: ["- The non-null qualification matters: calling a method on «null» throws rather than returning a boolean.",
            "The contract: [Lecture 16's notes on equality](L/lecture16-equality/notes.html)."] },
        { label: "f", heading: "Every test suite that achieves branch coverage of a method also achieves statement coverage of that method.", key: "T",
          summary: "True under the course's coverage conventions. Branch coverage includes statement coverage.",
          steps: [`- Only branches and statements reachable on allowed inputs count.
- The converse does not hold: running every statement can leave the false branch of an «if» without an «else» untested.`,
            "The relationship: Lecture 5's [When to stop](L/lecture05-coverage/notes.html#when-to-stop)."] },
      ],
    }],
  },
  {
    id: "exam-q2", q: 2, title: "Specification Strength", points: "36 points",
    listing: `Consider four possible specifications for a method «static void replace(List<Integer> list, int x, int y)». Every call passes a non-null «list».

~~~
Spec A
  @requires x occurs in list at most once
  @modifies list
  @effects replaces the occurrence of x in list, if any, with y,
            leaving the other elements unchanged

Spec B
  @modifies list
  @effects if x occurs in list, replaces its first occurrence with
            y, leaving the other elements unchanged; otherwise
            leaves list unchanged

Spec C
  @requires x occurs in list
  @modifies list
  @effects replaces the first occurrence of x in list with y,
            leaving the other elements unchanged

Spec D
  @modifies list
  @effects replaces every occurrence of x in list with y, leaving
            the other elements unchanged
~~~`,
    parts: [{
      intro: `For each pair, write in its box:
- **S** if the first specification is stronger than the second
- **W** if the first is weaker than the second
- **I** if the two are incomparable`,
      boxes: [{ label: "The first spec is", options: { S: "S, stronger", W: "W, weaker", I: "I, incomparable" } }],
      items: [
        { label: "a", heading: "A and B", key: "W",
          summary: "Weaker: A asks more than B and promises the same on the calls A allows.",
          steps: [`**B's precondition is weaker.**
- B asks nothing; A asks that «x» occur in «list» at most once.`,
            `**The postconditions agree on the calls A allows.**
- A allows only calls where «x» occurs at most once, so compare them on those calls.
- There, the first occurrence of «x» is the only one, so B's one result, that occurrence replaced by «y», is A's one result.`,
            `**An implementation that shows it:**
${REPLACE_ALL}
- It meets A and not B.
  - Where «x» occurs at most once, it replaces that occurrence, if any, and nothing else, as A asks.
  - On «[1, 1]» with «x = 1» and «y = 2» it leaves «[2, 2]», and B asks for «[2, 1]».`,
            STRENGTH] },
        { label: "b", heading: "A and C", key: "I",
          summary: "Incomparable: each allows a call the other forbids.",
          steps: [`**Neither precondition is weaker.**
- A allows a call where «x» does not occur in «list»; C forbids it. So C cannot be stronger than A.
- C allows a call where «x» occurs twice; A forbids it. So A cannot be stronger than C.`,
            `**Two implementations that show it:**
- One that replaces the occurrence of «x», if any, when «x» occurs at most once, and otherwise leaves «list» as it is, meets A and not C.
  - Where «x» occurs at most once, it does what A asks.
  - On «[1, 1]» with «x = 1» and «y = 2» it leaves «[1, 1]», and C asks for «[2, 1]».
- One that replaces the first occurrence of «x» when «x» occurs, and otherwise clears «list», meets C and not A.
  - Where «x» occurs, it replaces the first occurrence and nothing else, as C asks.
  - On «[2]» with «x = 1» it leaves «[]», and A asks that «list» not change.`,
            STRENGTH] },
        { label: "c", heading: "B and C", key: "S",
          summary: "Stronger: B asks less than C and promises the same on the calls C allows.",
          steps: [`**B's precondition is weaker.**
- B asks nothing; C asks that «x» occur in «list».`,
            `**The postconditions agree on the calls C allows.**
- C allows only calls where «x» occurs, so compare them on those calls.
- There, B's one result is the first occurrence of «x» replaced by «y», the rest of «list» as it was: C's one result.
- B promises more only where «x» does not occur, which C's precondition rules out.`,
            `**An implementation that shows it:**
- One that replaces the first occurrence of «x» when «x» occurs, and otherwise clears «list», meets C and not B.
  - Where «x» occurs, it does what C asks.
  - On «[2]» with «x = 1» it leaves «[]», and B asks that «list» not change.`,
            STRENGTH] },
        { label: "d", heading: "B and D", key: "I",
          summary: "Incomparable: they ask the same, and where «x» occurs twice each promises a result the other forbids.",
          steps: [`**The preconditions are the same.**
- Neither asks anything.`,
            `**The postconditions disagree.**
- Where «x» occurs at most once, the first occurrence is every occurrence, so they agree.
- On «[1, 1]» with «x = 1» and «y = 2», B allows only «[2, 1]» and D allows only «[2, 2]».
- So B allows a result D forbids, and D allows a result B forbids.`,
            `**Two implementations that show it:**
- The loop that replaces every occurrence, from the why for A and B, meets D and not B: on «[1, 1]» it leaves «[2, 2]».
- The loop that returns after replacing one, from the why for A and D, meets B and not D: on «[1, 1]» it leaves «[2, 1]».`,
            STRENGTH] },
        { label: "e", heading: "A and D", key: "W",
          summary: "Weaker: A asks more than D and promises the same on the calls A allows.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; A asks that «x» occur in «list» at most once.`,
            `**The postconditions agree on the calls A allows.**
- A allows only calls where «x» occurs at most once, so compare them on those calls.
- There, every occurrence of «x» is the one occurrence, if any, so D's one result is A's one result.`,
            `**An implementation that shows it:**
${REPLACE_FIRST}
- It meets A and not D.
  - Where «x» occurs at most once, it replaces that occurrence, if any, and nothing else, as A asks.
  - On «[1, 1]» with «x = 1» and «y = 2» it leaves «[2, 1]», and D asks for «[2, 2]».`,
            STRENGTH] },
        { label: "f", heading: "C and D", key: "I",
          summary: "Incomparable: D asks less than C, but where «x» occurs twice each promises a result the other forbids.",
          steps: [`**D's precondition is weaker.**
- D asks nothing; C asks that «x» occur in «list».
- So C cannot be stronger than D.`,
            `**The postconditions disagree on the calls C allows.**
- C allows only calls where «x» occurs, so compare them on those calls.
- Where «x» occurs once, the first occurrence is every occurrence, so they agree.
- On «[1, 1]» with «x = 1» and «y = 2», C allows only «[2, 1]» and D allows only «[2, 2]».
- So D allows a result C forbids, and D cannot be stronger than C either.`,
            `**Two implementations that show it:**
${REPLACE_FIRST}
- This loop meets C and not D.
  - Where «x» occurs, it replaces the first occurrence and nothing else, as C asks.
  - On «[1, 1]» with «x = 1» and «y = 2» it leaves «[2, 1]», and D asks for «[2, 2]».
- The loop that replaces every occurrence, from the why for A and B, meets D and not C: on «[1, 1]» it leaves «[2, 2]», and C asks for «[2, 1]».`,
            STRENGTH] },
      ],
    }],
  },
  {
    id: "exam-q3", q: 3, title: "Hoare Triples", points: "36 points",
    parts: [{
      intro: `Each row is a Hoare triple. Variable «done» has type «boolean». All other variables have type «int». You may assume no arithmetic here ever overflows.

For each triple, write in its box:
- **T** if the triple is valid
- **F** if it is not`,
      boxes: [{ label: "Valid?", options: { T: "T, valid", F: "F, not valid" } }], work: true,
      items: [
        { label: "a", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x = 0 or y = 0 }}
x = y;
{{ x = 0 }}
~~~`,
          summary: "Not valid: the precondition does not require «y = 0».",
          steps: [`**A counterexample:**
- Start from «x = 0» and «y = 1».
- The precondition is true because «x = 0».
- The assignment makes «x = 1».
- The postcondition «x = 0» is false.`,
            `**Where backward reasoning stops:**
- Backward reasoning requires «y = 0» before «x = y».
- The given precondition allows states where only «x = 0» is true.`,
            `The rule: Lecture 7's ${ASSIGN}.`] },
        { label: "b", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ x = y }}
if (x != y) {
    x = 0;
    y = 1;
}
{{ x = y }}
~~~`,
          summary: "Valid: the true branch cannot execute from the precondition.",
          steps: [`**Forward**, from the precondition:
~~~
{{ x = y }}
if (x != y) {
    {{ x = y and x != y }}
    {{ false }}
    x = 0;
    {{ false }}
    y = 1;
    {{ false }}
}
{{ false or x = y }}
{{ x = y }}
~~~
1. The conditional rule adds «x != y» in the true branch.
2. No state has both «x = y» and «x != y».
3. The first assignment preserves «false».
4. The second assignment preserves «false».
5. The conditional rule joins «false» with the empty false branch's unchanged claim, «x = y».
6. «false or x = y» simplifies to the postcondition, «x = y».`,
            `The rules: Lecture 7's ${COND} and ${ASSIGN}.`] },
        { label: "c", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
if (x < 0) {
    y = -1;
} else {
    y = 1;
}
{{ 0 <= x * y }}
~~~`,
          summary: "Valid: each branch makes «0 <= x * y» true.",
          steps: [`**Forward**, from the precondition:
~~~
{{ true }}
if (x < 0) {
    {{ x < 0 }}
    y = -1;
    {{ x < 0 and y = -1 }}
    {{ 0 <= x * y }}
} else {
    {{ 0 <= x }}
    y = 1;
    {{ 0 <= x and y = 1 }}
    {{ 0 <= x * y }}
}
{{ 0 <= x * y }}
~~~
1. The conditional rule adds «x < 0» in the true branch.
2. The assignment preserves «x < 0» and adds «y = -1».
3. Here «x * y = -x», which is positive because «x < 0».
4. The false branch starts with «0 <= x», as its condition is false.
5. The assignment preserves «0 <= x» and adds «y = 1».
6. Here «x * y = x», which is nonnegative because «0 <= x».
7. Both branches make the postcondition true, so the conditional rule gives it after the «if».`,
            `The rules: Lecture 7's ${COND} and ${ASSIGN}.`] },
        { label: "d", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x != 0 }}
if (x < 0) {
    x = -x;
}
if (0 < x) {
    x = -x;
}
{{ 0 < x }}
~~~`,
          summary: "Not valid: both assignments can execute on the same run.",
          steps: [`**A counterexample:**
- Start from «x = -1», which the precondition allows.
- The first condition is true, so its assignment makes «x = 1».
- The second condition reads the updated «x», so it is also true.
- The second assignment makes «x = -1».
- The postcondition «0 < x» is false.`,
            `The rules: Lecture 7's ${COND} and [The rule for a sequence](L/lecture07-reasoning/notes.html#the-rule-for-a-sequence).`] },
        { label: "e", heading: "Hoare triple", key: "F",
          prompt: `~~~
{{ x != y }}
while (x != y) {
    x = y;
    y = x;
}
{{ false }}
~~~`,
          summary: "Not valid: a run from the precondition terminates.",
          steps: [`**A counterexample:**
- Start from «x = 0» and «y = 1», so the precondition is true.
- The condition is true, so the body executes.
- The first assignment sets «x = 1».
- The second assignment reads the new «x» and sets «y = 1».
- The condition is now false, so the loop ends.
- The postcondition «false» is false in this final state.`,
            "The rule: Lecture 7's [A triple](L/lecture07-reasoning/notes.html#a-triple)."] },
        { label: "f", heading: "Hoare triple", key: "T",
          prompt: `~~~
{{ true }}
if (x == 0) {
    while (x == 0) {
        x = 0;
    }
} else {
    y = 0;
}
{{ y = 0 }}
~~~`,
          summary: "Valid: every terminating run takes the false branch.",
          steps: [`**Forward**, with invariant «x = 0» for the loop:
~~~
{{ true }}
if (x == 0) {
    {{ Inv: x = 0 }}
    while (x == 0) {
        x = 0;
        {{ x = 0 }}
    }
    {{ false }}
} else {
    y = 0;
    {{ y = 0 }}
}
{{ y = 0 }}
~~~
1. The conditional rule gives «x = 0» in the true branch. That is the invariant, so check (1) passes.
2. The assignment preserves «x = 0», so check (2) passes.
3. At exit, the invariant «x = 0» and the false condition «x != 0» imply «false», so check (3) passes.
4. The assignment in the false branch makes «y = 0» true.
5. The conditional rule joins the branch claims with «or», giving «false or y = 0», which implies the postcondition.`,
            `The rules: Lecture 7's ${COND} and Lecture 8's [The rule for a while loop](L/lecture08-loops/notes.html#the-rule-for-a-while-loop).`] },
      ],
    }],
  },
  {
    id: "exam-q4", q: 4, title: "Loop Checks: Test Whether an Array Is Sorted", points: "36 points",
    listing: `«a» is an array of «int»s. You may assume that «a» is not null. Let «n» stand for the length of «a» and assume «0 < n». «a[l..r]» is the slice starting at «l» and ending just before «r». «i» is an «int». You may assume no arithmetic here ever overflows. «sorted» is a «boolean». A slice is sorted when its values are in nondecreasing order; equal adjacent values are allowed. Empty and one-element slices are sorted.

«iff» means if and only if: the claims on its two sides must have the same truth value.

~~~
{{ i = 1 and sorted = true }}
{{ Inv: I }}
while (i < n) {
    if (a[i] < a[i - 1]) {
        sorted = false;
    }
    i = i + 1;
}
{{ sorted iff a is sorted }}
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
        { label: "a", heading: "«I» = «{{ 1 <= i <= n and sorted and a[0..i] is sorted }}»", key: "YNY",
          summary: "Too strong: an unsorted array makes the flag false, and the candidate demands it stay true.",
          steps: [`**Check (1) passes.**
- The initial flag is true and the one-element prefix is sorted.`,
            `**Check (2) fails.**
- A descending adjacent pair makes the flag false and the extended prefix unsorted.
- **A counterexample:** before, «n = 2; a = [0, -1]; i = 1; sorted = true».
  - The candidate is true before the body.
  - The condition is true before the body.
  - After: «n = 2; a = [0, -1]; i = 2; sorted = false».
  - The candidate is now false.`,
            `**Check (3) passes.**
- At exit the array is sorted and the flag is true, so the equivalence holds.`,
            WHILE] },
        { label: "b", heading: "«I» = «{{ 1 <= i <= n and not sorted and a[0..i] is not sorted }}»", key: "NYY",
          summary: "It never holds at the start: the flag starts true and a one-element prefix is sorted.",
          steps: [`**Check (1) fails.**
- Initially the flag is true and the one-element prefix is sorted, so both extra requirements fail.
- **A counterexample:** «n = 1; a = [0]; i = 1; sorted = true».
  - The precondition is true.
  - The candidate is false.`,
            `**Check (2) passes.**
- The body never changes a false flag back to true.
- A descent already present in the prefix remains after extending it, so the prefix stays unsorted.
- The condition «i < n» keeps the incremented index in range.`,
            `**Check (3) passes.**
- At exit the whole array is unsorted and the flag is false, so the equivalence holds.`,
            WHILE] },
        { label: "c", heading: "«I» = «{{ 1 <= i <= n and (sorted implies a[0..i] is sorted) }}»", key: "YYN",
          summary: "Only one direction: it allows a false flag on a sorted array.",
          steps: [`**Check (1) passes.**
- Initially both the flag and prefix-sorted claim are true.`,
            `**Check (2) passes.**
- If the new flag is true, the old flag was true and the new pair is nondecreasing.
- The candidate then makes the old prefix sorted, so the extended prefix is sorted too.
- A false new flag satisfies the implication automatically.
- The condition «i < n» keeps the incremented index in range.`,
            `**Check (3) fails.**
- The implication allows a false flag on a sorted array.
- It proves only one direction of the required equivalence.
- **A counterexample:** «n = 1; a = [0]; i = 1; sorted = false».
  - The candidate is true.
  - The condition is false.
  - The postcondition is false.`,
            WHILE] },
        { label: "d", heading: "«I» = «{{ 1 <= i <= n and (sorted iff a[0..i] is sorted) }}»", key: "YYY",
          summary: "The invariant that works: the flag says whether the prefix seen so far is sorted.",
          steps: [`**Check (1) passes.**
- The initial one-element prefix is sorted and the flag is true.`,
            `**Check (2) passes.**
- The extended prefix is sorted exactly when the old prefix is sorted and the new adjacent pair is nondecreasing.
- The body keeps the flag true exactly when the old flag is true and the new pair is in order.
- Thus the flag still says whether the processed prefix is sorted.
- The condition «i < n» keeps the new index in range.`,
            `**Check (3) passes.**
- At exit «i = n», so the equivalence concerns the whole array.`,
            WHILE] },
        { label: "e", heading: "«I» = «{{ 1 <= i <= n and (a[0..i] is sorted implies sorted) }}»", key: "YYN",
          summary: "Only the other direction: it allows a true flag on an unsorted array.",
          steps: [`**Check (1) passes.**
- The initial prefix is sorted and the flag is true.`,
            `**Check (2) passes.**
- If the extended prefix is sorted, its old prefix was sorted and the new pair is nondecreasing.
- The candidate gives an old true flag, which the body leaves true.
- If the extended prefix is unsorted, the implication holds automatically.
- The condition «i < n» keeps the incremented index in range.`,
            `**Check (3) fails.**
- The implication allows a true flag on an unsorted array.
- It proves only the other direction of the required equivalence.
- **A counterexample:** «n = 2; a = [0, -1]; i = 2; sorted = true».
  - The candidate is true.
  - The condition is false.
  - The postcondition is false.`,
            WHILE] },
        { label: "f", heading: "«I» = «{{ 1 <= i <= n and (sorted iff a is sorted) }}»", key: "NYY",
          summary: "It talks about the whole array from the start, which the initial flag cannot know.",
          steps: [`**Check (1) fails.**
- The flag starts true even when the whole array is unsorted.
- **A counterexample:** «n = 2; a = [1, 0]; i = 1; sorted = true».
  - The precondition is true.
  - The candidate is false.`,
            `**Check (2) passes.**
- If the array is sorted, the candidate requires a true flag.
- Every adjacent pair is in order, so the body keeps that flag true.
- If the array is unsorted, the candidate requires a false flag.
- The body never changes a false flag to true.
- The array does not change.
- The condition «i < n» preserves the index bounds.`,
            `**Check (3) passes.**
- The candidate already includes the postcondition.`,
            WHILE] },
      ],
    }],
  },
  {
    id: "exam-q5", q: 5, title: "A List Represented by a Map", points: "36 points",
    listing: `Here is a class «UniqueList», with its specification in Javadoc comments. Positions in a list start at 0. You may assume no arithmetic here ever overflows.

~~~
/** A list of non-null strings, with no string appearing twice. */
class UniqueList {
    private Map<String, Integer> index; // RI: ... AF(this) = ...

    /** @effects makes an empty list */
    UniqueList() { index = new HashMap<>(); }

    /**
     * @requires s != null
     * @modifies this
     * @effects appends s if absent; otherwise does nothing
     */
    void add(String s) {
        if (!index.containsKey(s)) { index.put(s, index.size()); }
    }

    /**
     * @requires s != null
     * @modifies this
     * @effects removes s if present, keeping the other strings
     *     in their previous order; otherwise does nothing
     */
    void remove(String s) {
        if (index.containsKey(s)) {
            int old = index.remove(s);
            for (String t : index.keySet()) {
                if (old < index.get(t)) {
                    index.put(t, index.get(t) - 1);
                }
            }
        }
    }

    /** @return the number of strings in the list */
    int size() { return index.size(); }
}
~~~

A map has at most one entry per key, but different keys may have equal values. «keySet()» visits the keys in no promised order. Replacing the value for an existing key during that loop is allowed.`,
    parts: [
      {
        intro: `**Part 1.** Assume every call satisfies its precondition. For each claim, write in its box:
- **T** if it is true of every «UniqueList» whenever no method of the class is running
- **F** if not`,
        boxes: [{ label: "True of every list?", options: { T: "T, always true", F: "F, not always" } }],
        items: [
          { label: "a", heading: "For every key «s», «0 <= index.get(s) < index.size()»", key: "T",
            summary: "True: the values are exactly the positions from 0 to one less than the number of keys.",
            steps: [`**The constructor makes it true.**
- The map has no keys, so none can violate the claim.`,
              `**Each method keeps it true.**
- If there are «n» keys, adding a new key gives it value «n». The new size is «n + 1», so every value is in range.
- Removing the key at position «k» decreases the size by 1. Each later position decreases by 1 too. The remaining positions run from 0 to «n - 2».
- Adding a present key or removing an absent key changes nothing.
- «size()» changes nothing.`,
              RI] },
          { label: "b", heading: "«index» contains a key whose value is 0", key: "F",
            summary: "False: an empty list has no key at position 0.",
            steps: [`**A counterexample:**
- «new UniqueList()» makes an empty map.
- The constructor has returned, but no key has value 0.
- The claim would be true with the extra condition that the list is nonempty.`,
              RI] },
          { label: "c", heading: "Different keys in «index» have different values", key: "T",
            summary: "True: these methods keep the values distinct, though a map alone does not require distinct values.",
            steps: [`- The empty map has no pair of keys with equal values.
- With «n» keys, the values are 0 through «n - 1». «add» gives a new key the unused value «n».
- When «remove» deletes position «k», values below «k» stay put. Values above «k» decrease by 1 and fill the gap. No two remaining keys end at the same position.
- The other calls change nothing.`,
              RI] },
          { label: "d", heading: "For any two keys «s» and «t», if «s» comes before «t» alphabetically, then «index.get(s) < index.get(t)»", key: "F",
            summary: "False: the list keeps the order of additions, which need not be alphabetical.",
            steps: [`**A counterexample:**
- On a new list, call «add(\"bob\")», then «add(\"ada\")».
- The map is «{\"bob\": 0, \"ada\": 1}».
- «\"ada\"» comes before «\"bob\"» alphabetically, but «1 < 0» is false.`,
              RI] },
          { label: "e", heading: "The sum of the values in «index» is «index.size() * (index.size() - 1) / 2»", key: "T",
            summary: "True: the values are the integers 0 through «n - 1», each once, where «n = index.size()».",
            steps: [`- The constructor starts with no positions.
- «add» appends the next position, and «remove» closes its gap.
- Thus the sum is «0 + 1 + ... + (n - 1) = n * (n - 1) / 2».
- For the empty map the sum is 0, and the formula gives 0 too.`,
              RI] },
        ],
      },
      {
        intro: `**Part 2.** Which is the abstraction function? Write its letter in the box. Each option gives a list containing every key of «index» once:
- **A.** The keys in alphabetical order
- **B.** The keys in decreasing order of their values in «index»
- **C.** The keys in increasing order of their values in «index»`,
        boxes: [{ label: "AF(this) = option", options: { A: "A", B: "B", C: "C" } }],
        items: [
          { label: "f", heading: "«AF(this)»", key: "C",
            summary: "C: each key's value is its position in the list.",
            steps: [`**Why the operations agree:**
- The empty map stands for the empty list.
- «add» gives a new string the next position, at the end.
- «remove» shifts every later position down by 1. This removes the string and keeps the others in their order.`,
              `**One run tells the options apart:**
- On a new list, add «\"bob\"», then «\"ada\"», then «\"eve\"».
- The map is «{\"bob\": 0, \"ada\": 1, \"eve\": 2}».
- The specification gives the list «[\"bob\", \"ada\", \"eve\"]».
  - A gives «[\"ada\", \"bob\", \"eve\"]».
  - B gives «[\"eve\", \"ada\", \"bob\"]».
  - C gives «[\"bob\", \"ada\", \"eve\"]».`,
              "The definition: Lecture 11's [Abstraction functions](L/lecture11-reps/notes.html#abstraction-functions)."] },
        ],
      },
    ],
  },
  {
    id: "exam-q6", q: 6, title: "Souptyping: Behavioral Subtyping", points: "36 points",
    listing: `**Part 1.** «NoodleSoup» and «ChickenNoodle» may be fresh or spoiled. «ArrayList<String>» is a behavioral subtype of «List<String>».

~~~
public class SpoiledSoupException extends Exception {}

public class NoodleSoup {
    /** @return a new, non-null list of ingredients, oldest first,
     *      when the soup is not spoiled
     * @throws SpoiledSoupException if the soup is spoiled
     */
    public List<String> getIngredients()
            throws SpoiledSoupException { ... }

    /** @param noodles the number to eat
     * @requires 0 < noodles and noodles <= getNoodles()
     * @modifies this
     * @effects getNoodles() = getNoodles_0 - noodles
     */
    public void slurp(int noodles) { ... }

    /** @return the number of noodles */
    public int getNoodles() { ... }
}
~~~

**Part 2.** This part uses a new «CreamySoup» definition.

~~~
public class TooHotException extends RuntimeException {}

public class CreamySoup {
    /** @return a new, non-null list of ingredients, oldest first */
    public List<String> getIngredients() { ... }

    /** @param item the ingredient; must be non-null
     * @modifies this
     * @effects appends item to the ingredients
     */
    public void addIngredient(String item) { ... }

    /** @requires 0 < getServings()
     * @modifies this
     * @effects getServings() = getServings_0 - 1
     */
    public void eat() { ... }

    /** @return the number of servings */
    public int getServings() { ... }
}
~~~`,
    parts: [{
      intro: SOUP_RULES,
      boxes: SUBTYPE_BOX,
      items: [
        { label: "a", heading: "«Pho» overrides «getIngredients»", key: "Y",
          prompt: `~~~
/** A noodle soup that never spoils. */
public class Pho extends NoodleSoup {
    /** @return a new, non-null ArrayList of ingredients,
     *      oldest first
     */
    public ArrayList<String> getIngredients() { ... }
}
~~~`,
          summary: "Subtype: yes.",
          steps: [`- «Pho» never spoils, so the superclass's required exception case cannot arise for a «Pho» object.
- In every possible «Pho» state, the superclass requires the ingredients oldest first. The new «ArrayList» keeps that promise.
- This matches Lecture 14's «ArraySource»: its numbers can always be read, so «Source»'s required exception case cannot arise.
- The class guarantee justifies the answer. Omitting a «throws» clause alone would not establish that «Pho» never spoils.`,
            SUBTYPE] },
        { label: "b", heading: "«ChickenNoodle» overrides «getIngredients»", key: "N",
          prompt: `~~~
public class ChickenNoodle extends NoodleSoup {
    /** @return a new, non-null list of ingredients,
     *      in any order, when the soup is not spoiled
     * @throws SpoiledSoupException if the soup is spoiled
     */
    public List<String> getIngredients()
            throws SpoiledSoupException { ... }
}
~~~`,
          summary: "Subtype: no.",
          steps: [`- Take fresh soup with ingredients «[\"carrot\", \"beef\"]», oldest first.
- The superclass requires that list in that order.
- The new contract permits «[\"beef\", \"carrot\"]». It weakens the postcondition by allowing a result the superclass forbids.
- A particular implementation could preserve the order, but this specification does not require it to do so.`,
            SUBTYPE] },
        { label: "c", heading: "«Pho» overrides «slurp»", key: "Y",
          prompt: `~~~
/** A noodle soup that never spoils. */
public class Pho extends NoodleSoup {
    /** @param noodles the number requested
     * @requires 0 < noodles
     * @modifies this
     * @effects getNoodles() = max(getNoodles_0 - noodles, 0)
     */
    public void slurp(int noodles) { ... }
}
~~~`,
          summary: "Subtype: yes.",
          steps: [`- Every superclass-permitted call has «0 < noodles» and «noodles <= getNoodles_0», so it meets the new precondition.
- On those calls, «0 <= getNoodles_0 - noodles». The «max» therefore returns exactly the count the superclass promises.
- Accepting larger requests weakens the precondition without changing any promised result on the superclass's allowed calls.`,
            SUBTYPE] },
        { label: "d", heading: "«ChickenNoodle» overrides «slurp»", key: "N",
          prompt: `~~~
public class ChickenNoodle extends NoodleSoup {
    /** @param noodles the number to eat
     * @requires 0 < noodles and noodles <= getNoodles()
     * @modifies this
     * @effects decreases the noodle count by 1
     */
    public void slurp(int noodles) { ... }
}
~~~`,
          summary: "Subtype: no.",
          steps: [`- Start with 3 noodles and call «slurp(2)».
- Both preconditions permit the call.
- The superclass promises 1 noodle afterward, but the new contract promises 2. The postcondition breaks the superclass's promise.`,
            SUBTYPE] },
      ],
    }, {
      intro: "**Part 2** uses the new «CreamySoup» definition. For each class, write **Y** if it is a behavioral subtype of its superclass, **N** if it is not.",
      boxes: SUBTYPE_BOX,
      items: [
        { label: "e", heading: "«TomatoSoup» overrides «addIngredient»", key: "N",
          prompt: `~~~
public class TomatoSoup extends CreamySoup {
    /** @param item the ingredient
     * @requires item != null and item is not meat
     * @modifies this
     * @effects appends item to the ingredients
     */
    public void addIngredient(String item) { ... }
}
~~~`,
          summary: "Subtype: no.",
          steps: [`- «CreamySoup» permits «addIngredient(\"beef\")» and promises to append the ingredient.
- The new precondition excludes that call. Its specification promises nothing on a call the superclass permits.`,
            SUBTYPE] },
        { label: "f", heading: "«BroccoliCheddar» overrides «eat»", key: "N",
          prompt: `~~~
public class BroccoliCheddar extends CreamySoup {
    /** @requires 0 < getServings()
     * @modifies this
     * @effects if not just served, decreases servings by 1;
     *      otherwise leaves this unchanged
     * @throws TooHotException if this soup was just served
     */
    public void eat() throws TooHotException { ... }
}
~~~`,
          summary: "Subtype: no.",
          steps: [`- With 1 serving just served, the superclass requires a normal return leaving 0 servings.
- The new specification instead requires «TooHotException» and leaves 1 serving.
- «TooHotException» is unchecked, so this declaration is legal Java. That does not make the exceptional behavior satisfy the contract.`,
            SUBTYPE] },
      ],
    }],
  },
  {
    id: "exam-q7", q: 7, title: "Equality and Hash Codes: Student Records", points: "36 points",
    listing: `An immutable «StudentRecord» has the fields below. All strings are non-null, and «age» is nonnegative. Field values may vary independently: two records can have the same NetID and different names or ages, for example when recorded at different times.

~~~
private String firstName;
private String lastName;
private String netid;
private int age;
~~~

Each proposed «equals(Object o)» first returns false if «o» is not a «StudentRecord», then declares «StudentRecord s = (StudentRecord) o;». Its final return statement is one of the following:

~~~
E1: return this.netid.equals(s.netid);
E2: return this.netid.equals(s.netid) && this.age == s.age;
E3: return this.firstName.equals(s.firstName) && this.lastName.equals(s.lastName);
~~~`,
    parts: [{
      intro: `The rows give the proposed bodies of «hashCode()». You may assume no arithmetic here ever overflows.

For each hash function and equality relation, write in its box:
- **Y** if equal objects always have equal hash codes
- **N** if two equal objects can have different hash codes

Judge only compatibility with the given equality relation, not whether that relation is the right equality for the class. Collisions between unequal objects are allowed.`,
      boxes: ["E1", "E2", "E3"].map((e) => ({ label: `With ${e}`, options: { Y: "Y, always equal", N: "N, can differ" } })),
      items: [
        { label: "a", heading: "H1: «return this.age * this.age;»", key: "NYN",
          summary: "Only E2 compares ages, so only E2 forces equal hash codes.",
          steps: [`**E1: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Al\", \"Li\", \"al\", 21)» satisfy E1, since their NetIDs agree.
- Their hash codes are 400 and 441.`,
            `**E2: Y.**
- E2 requires equal ages, so their squares agree.
- Unequal records of the same age may share a hash code.`,
            `**E3: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Al\", \"Li\", \"al\", 21)» satisfy E3.
- Their hash codes are 400 and 441.`,
            HASH] },
        { label: "b", heading: "H2: «return this.firstName.length() + this.lastName.length();»", key: "NNY",
          summary: "Only E3 compares names, so only E3 forces equal hash codes.",
          steps: [`**E1: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Alice\", \"Li\", \"al\", 20)» satisfy E1.
- Their hash codes are 4 and 7.`,
            `**E2: N.**
- The same two records satisfy E2 as well: NetID and age agree.
- Their hash codes are still 4 and 7.`,
            `**E3: Y.**
- E3 requires equal first names and equal last names.
- The two lengths, and therefore their sum, agree.`,
            HASH] },
        { label: "c", heading: "H4: «return this.netid.length();»", key: "YYN",
          summary: "E1 and E2 both compare NetIDs; E3 does not.",
          steps: [`**E1: Y.**
- E1 requires equal NetIDs, so their lengths agree.
- Different NetIDs can have the same length; that collision is allowed.`,
            `**E2: Y.**
- E2 also requires equal NetIDs, so their lengths agree.
- A hash code need not use every field that «equals» compares.`,
            `**E3: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Al\", \"Li\", \"ali\", 20)» satisfy E3.
- Their hash codes are 2 and 3.`,
            HASH] },
        { label: "d", heading: "H3: «return this.age * 331 + this.netid.hashCode() % 331;»", key: "NYN",
          summary: "It uses both age and NetID, and only E2 compares both.",
          steps: [`**E1: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Al\", \"Li\", \"al\", 21)» satisfy E1, since their NetIDs agree.
- Their NetID remainder terms agree, but their ages differ by 1.
- Their hash codes differ by 331.`,
            `**E2: Y.**
- E2 requires equal ages and equal NetIDs.
- Equal ages give equal «age * 331» terms.
- Equal NetIDs give equal «String» hash codes and equal remainders.
- Both terms agree, so their sums agree.`,
            `**E3: N.**
- «(\"Al\", \"Li\", \"al\", 20)» and «(\"Al\", \"Li\", \"al\", 21)» satisfy E3.
- Their NetIDs agree, so the remainder terms agree.
- Their ages differ by 1, so their hash codes differ by 331.`,
            HASH] },
      ],
    }],
  },
  {
    id: "exam-q8", q: 8, title: "Test Coverage: Nonzero Digits", points: "36 points",
    listing: `Here is a method, with its specification in Javadoc comments. You may assume no arithmetic here ever overflows.

~~~
/**
 * @requires 0 <= n
 * @return the number of nonzero digits in n written in base 10
 */
static int digits(int n) {
    int d = 0;
    while (true) {
        if (n % 10 != 0) {
            d = d + 1;
        }
        n = n / 10;
        if (n == 0) {
            break;
        }
    }
    return d;
}
~~~

A «break;» statement exits the enclosing loop. For nonnegative integers, «/» drops the remainder and «%» gives the remainder: «105 / 10» is «10» and «105 % 10» is «5».`,
    parts: [{
      intro: `Each row is a test suite: one test per call. For each kind of coverage, write in its box:
- **Y** if the suite has that coverage of «digits»
- **N** if not`,
      boxes: ["Statement", "Branch", "Loop"].map((c) => ({ label: `${c} coverage?`, options: YN })),
      items: [
        { label: "a", heading: "«digits(0)» «digits(5)» «digits(9)»", key: "YNN",
          summary: "Every call stops after one pass, so the break never fails and the body never runs twice.",
          steps: [`**Statement coverage: yes.**
- The calls on 5 and 9 execute the increment.
- Every call reaches the division, «break», and «return».
- Every statement runs.`,
            `**Branch coverage: no.**
- The first «if» takes both outcomes across the suite.
- Every call breaks on its first iteration.
- The break condition never takes its false branch, although input 10 would reach it.`,
            `**Loop coverage: no.**
- Every call runs the body once, including the call on 0.
- No call covers 2+ iterations, although input 10 would.`,
            COVERAGE] },
        { label: "b", heading: "«digits(0)» «digits(11)» «digits(111)»", key: "YYY",
          summary: "A zero digit, nonzero digits, and one, two and three passes: everything reachable is covered.",
          steps: [`**Statement coverage: yes.**
- The calls on 11 and 111 execute the increment.
- Every statement runs, including the «break» and «return».`,
            `**Branch coverage: yes.**
- The call on 0 takes the first «if»'s false branch.
- The other calls take its true branch.
- The calls on 11 and 111 take both outcomes of the break condition.
- The «while (true)» condition has no reachable false branch.`,
            `**Loop coverage: yes.**
- The body runs once on 0, twice on 11, and three times on 111.
- Zero iterations are impossible: the loop enters before the «break».`,
            COVERAGE] },
        { label: "c", heading: "«digits(7)» «digits(22)» «digits(111)»", key: "YNY",
          summary: "No digit is ever 0, so the first «if» never takes its false branch.",
          steps: [`**Statement coverage: yes.**
- Each call examines a nonzero digit, so the increment runs.
- Every call also reaches the division, «break», and «return».
- Every statement runs.`,
            `**Branch coverage: no.**
- Every digit examined is nonzero.
- The first «if» never takes its false branch.
- That branch is reachable, for example on input 0.`,
            `**Loop coverage: yes.**
- The body runs once on 7, twice on 22, and three times on 111.
- The condition is always true and the «break» is at the end, so no allowed input runs the body zero times.`,
            COVERAGE] },
        { label: "d", heading: "«digits(10)» «digits(101)» «digits(100)»", key: "YYN",
          summary: "Every call has at least two digits, so no test runs the body exactly once.",
          steps: [`**Statement coverage: yes.**
- Each call examines a nonzero digit, so the increment runs.
- Every statement runs, including the «break» and «return».`,
            `**Branch coverage: yes.**
- Each call examines both zero and nonzero digits.
- The break condition is false before the last iteration and true on the last iteration.
- The «while (true)» condition is true on every evaluation; its false branch is unreachable and is not required.`,
            `**Loop coverage: no.**
- The body runs twice on 10 and three times on 101 and 100.
- No test runs it once, although input 7 would.
- Returning 1 from «digits(100)» does not mean the body runs once.`,
            COVERAGE] },
      ],
    }],
  },
  {
    id: "exam-ec", q: "ec", title: "Is Java's Type System Sound?", points: "6 bonus points",
    listing: `A type system is sound if programs accepted by the type checker cannot violate the type guarantees it provides. For example, we would expect Java to prevent an «Integer» from being used as a «String» without an explicit cast.

In 2016, researchers Nada Amin and Ross Tate discovered a fundamental flaw in Java's type system: by combining ordinary language features, they could convert a value of any type into any other type, without explicit casts! Although this particular example was fixed in later Java compilers, the broader unsoundness has not been fully resolved even today.

The following program is adapted from their discovery. It compiles under the affected Java 8 compiler, but throws a «ClassCastException» when executed.

~~~
class Unsound {
    static class Witness<A, B extends A> {}

    static class Upcast<A> {
        <B extends A> A upcast(Witness<A, B> w, B x) {
            return x;
        }
    }

    static <T, U> U magic(T x) {
        Witness<U, ? super T> w = null;
        Upcast<U> u = new Upcast<U>();
        return u.upcast(w, x);
    }

    public static void main(String[] args) {
        // This type-checks with the affected Java 8 compiler!
        String s = Unsound.<Integer, String>magic(42);
    }
}
~~~

Recall that Java supports two kinds of bounded wildcards:
- «? extends T» represents some unknown subtype of «T».
- «? super T» represents some unknown supertype of «T».`,
    parts: [{
      intro: "Optional, and graded apart from the 264 regular points. Write each answer in its box, then open the solution and mark how it went.",
      boxes: [],
      written: true,
      items: [
        { label: "1", heading: "Understanding «upcast» (1 point)", key: "",
          prompt: "Why is the statement «return x;» valid in the «upcast» method, even though «x» has type «B» but the method returns type «A»?",
          summary: "«<B extends A>» bounds «B» by «A». Every value of type «B» can be used where an «A» is expected, so returning «x» is a permitted upcast.",
          steps: ["**1 point:** connects the declared bound to the valid return."] },
        { label: "2", heading: "Understanding «Witness» (1 point)", key: "",
          prompt: "What does the type «Witness<A, B>» tell us about the relationship between «A» and «B»?",
          summary: "«B» must be «A» or a Java subtype of «A», as required by the class's «B extends A» declaration. The empty body does not remove the bound.",
          steps: ["**1 point:** states «B» is a subtype of «A» (equality allowed)."] },
        { label: "3", heading: "Understanding wildcards (2 points)", key: "",
          prompt: "In «Witness<U, ? super T>», let «V» represent the unknown type «?». What do we know from this type? Fill in: ___ is a subtype of ___, and ___ is a subtype of ___.",
          summary: "«T» is a subtype of «V»; «V» is a subtype of «U».",
          steps: [`- The first bound comes from «super T»; the second substitutes «U» for «A» in «B extends A».
- These are bounds the compiler uses, not proof that a suitable «V» actually exists for arbitrary «T» and «U».`,
            "**2 points:** both relations, in either order; 1 point for each correct relation."] },
        { label: "4", heading: "Finding the flaw (2 points)", key: "",
          prompt: "The compiler accepts a conversion from «Integer» to «String», even though «Integer» is not a subtype of «String». What went wrong? Which language feature of Java is to blame?",
          summary: "The flaw is the interaction of wildcard bounds and Java's implicit «null» references.",
          steps: [`- A «null» can be assigned to «w» without constructing a «Witness» object or supplying a concrete type «V» between «Integer» and «String».
- Nevertheless, the affected compiler uses the captured bounds as evidence for «T» being a subtype of «U» when it checks the call to «upcast».
- The returned value is still the boxed integer. The compiler-inserted cast at the assignment to «s» throws «ClassCastException»; the JVM does not turn the integer into a string.`,
            `**2 points:** 1 for identifying «null», and 1 for explaining why it provides no actual witness for the incompatible bounds yet lets the compiler infer the invalid subtype relationship.
- Not required: capture-conversion terminology, a bytecode explanation, or discussion of null dereferences.
- Saying only "generics" or "type erasure" does not identify the flaw.`] },
      ],
    }],
  },
];

export const MIDTERM: Exam = {
  name: "26au midterm",
  about: "This quarter's midterm, in its own wording.",
  solution: "the official key's worked answer",
  links: [["the exam", EXAM_URL], ["the key", KEY_URL]],
  pages: EXAM,
  submit: "exam",
  minutes: 50, // "You have 50 minutes." (actual/midterm.txt)
};
