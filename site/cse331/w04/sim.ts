/* CSE 331 week 4: the runs and arguments the pages step through, for week.js (window.W4Sim) and for
   checks/cse331/w04/verify.mjs (require).
     VARIANTS   changed copies of the lectures' files, as line edits: blank (lines left empty) and replace (line -> new
                text; a "\n" in it puts in more lines under the same number). A pre.code.excerpt[data-changed] names one;
                verify.mjs builds each copy from the real file, compiles it, and runs it for the answer its page states.
     TRACES     the code steppers. Each walks one real run of one method, a line or a few lines per step, and states the
                values after the step: state [[name, value]], out (a line the program prints), threw, ret. week.js shows
                the lines `show` of `file` (rows copied from that lecture's code page, so the stepper is a slice of it).
                verify.mjs runs the method under the debugger (checks/cse331/w04/java/Tracer.java) and matches every
                step's lines and every stated value; for FasterQueue it also recomputes the stated AF.
     HOARE      Section 3's reasoning steppers: one claim per step, written into the listing after (or before) a line.
                rule says how the claim was made, so verify.mjs can recheck it by brute force over a range of states.
     claimFn    a claim in the course's notation ("y - 2 * x = x * x and w > 0") as a function of a state.
     exec       runs assignment lines on a state ("y = y + (2 * x); y = y + 1"). */
import type { Variant } from "../../core/content.ts";
/* ------------------------------------------------------------ changed copies */
const VARIANTS: Record<string, Variant> = {
  gbCheck: { file: "Guestbook", label: "handle that adds only when both fields came", blank: [], replace: {
    50: '            String name = fields.get("name");\n            String message = fields.get("message");\n            if (name != null && message != null) {\n                book.add(name, message);\n            }' } },
  gbEscape: { file: "Guestbook", label: "page that escapes each message", blank: [], replace: {
    85: '            html += "<li>" + escape(message) + "</li>\\n";',
    94: '    }\n\n    /** @return text with <, >, and & written as HTML spells them */\n    private static String escape(String text) {\n        return text.replace("&", "&amp;")\n            .replace("<", "&lt;")\n            .replace(">", "&gt;");\n    }' } },
  gbEscapeLate: { file: "Guestbook", label: "escape with & replaced last", blank: [], replace: {
    85: '            html += "<li>" + escape(message) + "</li>\\n";',
    94: '    }\n\n    /** @return text with <, >, and & written as HTML spells them */\n    private static String escape(String text) {\n        return text.replace("<", "&lt;")\n            .replace(">", "&gt;")\n            .replace("&", "&amp;");\n    }' } },
  officeLinked: { file: "OfficeHours", label: "OfficeHours on a LinkedQueue", blank: [], replace: { 4: "        HelpQueue queue = new LinkedQueue();" } },
  listPublic: { file: "ListQueue", label: "ListQueue with its field public", blank: [], replace: { 7: "    public List<String> queue = new ArrayList<String>();" } },
  listNoCheck: { file: "ListQueue", label: "ListQueue without join's check", blank: [14, 15, 16], replace: {} },
  listBack: { file: "ListQueue", label: "ListQueue whose next serves the back", blank: [], replace: { 24: "        return queue.remove(queue.size() - 1);" } },
  listShared: { file: "ListQueue", label: "ListQueue whose waiting hands out its own list", blank: [], replace: { 28: "        // The queue's own list.", 29: "        return queue;" } },
  listView: { file: "ListQueue", label: "ListQueue whose waiting hands out a view", blank: [], replace: {
    28: "        // A view, so that a client cannot change the queue through it.", 29: "        return java.util.Collections.unmodifiableList(queue);" } },
  linkedNoBack: { file: "LinkedQueue", label: "LinkedQueue without lines 56 to 58", blank: [56, 57, 58], replace: {} },
  fastNo66: { file: "FastQueue", label: "FastQueue without line 66", blank: [66], replace: {} },
  fastNo66NoCheck: { file: "FastQueue", label: "FastQueue without line 66 and without its checkRep calls", blank: [24, 33, 46, 51, 57, 61, 66, 67, 72], replace: {} },
  fastSetFirst: { file: "FastQueue", label: "FastQueue whose next takes the front out of the set first", blank: [], replace: {
    65: "        members.remove(queue.get(0));", 66: "        String front = queue.remove(0);" } },
  fastKeepList: { file: "FastQueue", label: "FastQueue that keeps the client's list", blank: [], replace: { 31: "        queue = netids;" } },
  fastOwnList: { file: "FastQueue", label: "FastQueue whose waiting hands out its own list", blank: [], replace: { 73: "        return queue;" } },
  fasterDraft: { file: "FasterQueue", label: "FasterQueue whose waiting copies the outbox as stored", blank: [90, 91], replace: { 89: "        list.addAll(outbox);" } },
};
// The copy's lines, from the file's lines (an array of strings, line 1 first).
function applyVariant(lines: string[], v: string) {
  const V = VARIANTS[v];
  return lines.map((l, i) => (V.blank.includes(i + 1) ? "" : V.replace[i + 1] ?? l));
}

/* ------------------------------------------------------------ code steppers: one real run each */
// line: the lines the step runs ("67,37-38"). state: the values right after the step, as Java prints them; a set is
// written {a, b}, sorted. af: FasterQueue's AF(this) after the step, front first, or null where the RI is false.
export type StepperStep = { line: string; state?: [name: string, value: string][]; cmp?: string; out?: string; threw?: string; ret?: string; af?: string[] | null; note: string };
/** One run of `file` (with: a changed copy of it), shown as the lines `show`. tracer, run, input and paths tell verify.mjs how
    to rerun it under the debugger. */
export type Stepper = {
  file: string; show: string; with?: string; tracer: [cls: string, method: string]; run?: string; input?: string;
  paths?: Record<string, string>; start: string; steps: StepperStep[];
};
const TRACES: Record<string, Stepper> = {
  handlePost: {
    file: "Guestbook", show: "39-61", tracer: ["Guestbook", "over:handle"], run: "gb", input: "POST / name=Ada&message=hello+world",
    start: "The book is empty. The browser sent POST / with the body name=Ada&message=hello+world.",
    paths: { book: "book.messages" },
    steps: [
      { line: "41", state: [["method", '"POST"']], note: "Ask the request which kind it is." },
      { line: "42", out: "POST /", note: "The terminal prints the method and the path." },
      { line: "46", cmp: 'method.equals("POST") is true', note: "A POST, so lines 47 to 50 run." },
      { line: "47", state: [["bytes.length", "28"]], note: "Read the request's body: 28 bytes." },
      { line: "48", state: [["body", '"name=Ada&message=hello+world"']], note: "The bytes as text." },
      { line: "49", state: [["fields", "{name=Ada, message=hello world}"]], note: "parseForm splits at & and =, and turns + back into a space." },
      { line: "50", state: [["book", "[Ada: hello world]"]], note: "The book gains one message. Every later request sees it." },
      { line: "55", state: [["page.length", "204"]], note: "Build the page from the book, as bytes: 178 for the empty page, plus 26 for the new <li> line." },
      { line: "56-57", note: "Set the header that says the body is HTML." },
      { line: "58", note: "Send the status line, HTTP/1.1 200 OK, and the headers, with Content-length: 204." },
      { line: "59-60", note: "Send the body, the page, and end the response. The browser draws the page with Ada's message." },
    ],
  },
  shortcut: {
    file: "Shortcut", show: "3-12", tracer: ["Shortcut", "main"], with: "listPublic",
    start: "This run uses a copy of ListQueue whose field queue is public, so lines 8 and 9 compile.",
    paths: { "queue's list": "queue.queue" },
    steps: [
      { line: "4", state: [["queue's list", "[]"]], note: "A new, empty queue." },
      { line: "5", state: [["queue's list", "[ada]"]], note: "join checks that ada isn't waiting, then adds her at the back." },
      { line: "6", state: [["queue's list", "[ada, bob]"]], note: "bob joins behind her." },
      { line: "8", state: [["queue's list", "[ada, bob, ada]"]], note: "Straight into the list: no join, no check. ada is waiting twice." },
      { line: "9", state: [["queue's list", "[eve, ada, bob, ada]"]], note: "eve goes in at index 0, the front, ahead of students who joined first." },
      { line: "10", out: "[eve, ada, bob, ada]", note: "waiting prints the broken queue." },
      { line: "11", out: "helping eve", state: [["queue's list", "[ada, bob, ada]"]], note: "next serves eve, who never joined." },
    ],
  },
  fastNext66: {
    file: "FastQueue", with: "fastNo66", show: "36-43,60-69", tracer: ["FastQueue", "next"], run: "fastNext",
    start: "ada joined, so queue = [ada] and members = {ada}. Now next runs, in a copy with line 66 left blank.",
    steps: [
      { line: "61,37,40", state: [["queue", "[ada]"], ["members", "{ada}"]], note: "checkRep: the set of [ada] is {ada}, the same as members, and the sizes agree. The RI holds." },
      { line: "62", cmp: "queue.isEmpty() is false", note: "Someone is waiting, so no throw." },
      { line: "65", state: [["front", '"ada"'], ["queue", "[]"], ["members", "{ada}"]], note: "The list loses ada. Line 66 is blank in this copy, so the set keeps her." },
      { line: "67,37-38", threw: "IllegalStateException: members is not the queue", state: [["queue", "[]"], ["members", "{ada}"]], note: "checkRep: the set of [] is {}, and members is {ada}. Line 38 throws, inside the call on line 67: the report names next, the method that broke the RI." },
    ],
  },
  fasterNext: {
    file: "FasterQueue", show: "67-84", tracer: ["FasterQueue", "next"], run: "fasterNext",
    start: "ada, bob and eve joined, in that order: inbox = [ada, bob, eve], outbox = [], members = {ada, bob, eve}.",
    steps: [
      { line: "68", state: [["inbox", "[ada, bob, eve]"], ["outbox", "[]"], ["members", "{ada, bob, eve}"]], af: ["ada", "bob", "eve"], note: "checkRep passes. The outbox adds nobody; the inbox, first to last, is ada, bob, eve." },
      { line: "69", cmp: "members.isEmpty() is false", note: "Someone is waiting." },
      { line: "74", cmp: "outbox.isEmpty() is true", note: "The outbox is dry: refill it." },
      { line: "75-76", state: [["i", "2"], ["outbox", "[eve]"]], af: null, note: "i starts at the inbox's last index. eve is now in both lists, so the RI is false and the AF has no value." },
      { line: "75-76", state: [["i", "1"], ["outbox", "[eve, bob]"]], af: null, note: "bob is copied next." },
      { line: "75-76", state: [["i", "0"], ["outbox", "[eve, bob, ada]"]], af: null, note: "ada last, so she ends up at the end of the outbox." },
      { line: "75", cmp: "i = -1, so i >= 0 is false", note: "The loop ends." },
      { line: "78", state: [["inbox", "[]"], ["outbox", "[eve, bob, ada]"]], af: ["ada", "bob", "eve"], note: "The inbox is emptied. The RI holds again. The outbox, last to first, is ada, bob, eve: the same queue as at the start." },
      { line: "80", state: [["front", '"ada"'], ["outbox", "[eve, bob]"], ["members", "{ada, bob, eve}"]], af: null, note: "Take the outbox's last student, the front. The set still has ada, so the RI is false." },
      { line: "81", state: [["members", "{bob, eve}"]], af: ["bob", "eve"], note: "The set loses ada too. The RI holds. The queue is bob, eve: the old queue without its front." },
      { line: "82-83", ret: '"ada"', note: "checkRep passes, and next returns ada." },
    ],
  },
};
// "67,37-38" -> [67, 37, 38]
const lineList = (spec: string | number) => String(spec).split(",").flatMap((r) => { const [a, b = a] = r.split("-").map(Number); return Array.from({ length: b - a + 1 }, (_, j) => a + j); });

/* ------------------------------------------------------------ Section 3: claims */
// Tokens: numbers, names, and, or, not, = != < <= > >=, + - * / ( ).
function tokens(text: string) {
  const out: string[] = [];
  const re = /\s*(<=|>=|!=|==|\d+|[A-Za-z_]\w*|[-+*/%()=<>])/y;
  let m;
  re.lastIndex = 0;
  while (re.lastIndex < text.length && (m = re.exec(text))) out.push(m[1]);
  if (!/^\s*$/.test(text.slice(re.lastIndex))) throw new Error(`can't read claim: ${text}`);
  return out;
}
const WORDS: Record<string, string> = { and: "&&", or: "||", not: "!", true: "true", false: "false" };
function toJs(t: string[]) {
  return t.map((w) => (w in WORDS ? WORDS[w] : w === "=" || w === "==" ? "===" : w === "!=" ? "!==" : /^[A-Za-z_]\w*$/.test(w) ? `S[${JSON.stringify(w)}]` : w)).join(" ");
}
/** The ints a claim talks about, by name. */
export type ClaimState = Record<string, number>;
type ClaimFn = (S: ClaimState) => number | boolean;
const cache = new Map<string, ClaimFn>();
function claimFn(text: string): ClaimFn {
  if (cache.has(text)) return cache.get(text)!;
  // tokens() admits only numbers, names, operators and parentheses, so the body is an arithmetic or boolean expression.
  const fn = new Function("S", `return (${toJs(tokens(text))});`) as ClaimFn;
  cache.set(text, fn);
  return fn;
}
// "y = y + (2 * x); y = y + 1" (int and semicolons allowed): the state after, as a new object. Java's / on ints.
function exec(stmts: string, S: ClaimState): ClaimState {
  const T = { ...S };
  for (const st of stmts.split(";").map((x) => x.trim()).filter(Boolean)) {
    const m = /^(?:int\s+)?([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(st);
    if (!m) throw new Error(`can't run ${st}`);
    T[m[1]] = Math.trunc(claimFn(m[2])(T) as number);
  }
  return T;
}

/* ------------------------------------------------------------ Section 3: the reasoning steppers */
// Each step writes one claim after code line `after` (0: above line 1); steps at one point sit in `order`.
// rule: pre (the precondition), post (the postcondition), assign (forward rule from step `from`, by invertible
// operations or a new variable), wp (backward rule from `from`), same (says exactly what `from` says, simplified:
// marked <->), implies (follows from `from`), above (implies the claim `from` below it).
const SRC = {
  nextSquare: `static int nextSquare(int x) {
    int y = x * x;
    y = y + (2 * x);
    y = y + 1;
    return y;
}`,
  task2: `y = 4 * w;
x = x * 2;
z = x - 8;`,
};
export type HoareRule = "pre" | "post" | "assign" | "wp" | "same" | "implies" | "above";
/** One claim of a reasoning stepper, written after line `after` (order: its place among claims after the same line). */
export type HoareStep = { after: number; order: number; claim: string; rule: HoareRule; from?: number; stmt?: string; note: string };
export type Hoare = { src: string; pre?: string; post: string; steps: HoareStep[] };
const HOARE: Record<string, Hoare> = {
  nextSquareForward: {
    src: "nextSquare", pre: "true", post: "y = (x + 1) * (x + 1)",
    steps: [
      { after: 1, order: 1, claim: "true", rule: "pre", note: "No precondition: start from true." },
      { after: 2, order: 1, claim: "y = x * x", rule: "assign", from: 0, stmt: "y = x * x", note: "Line 2 makes a new variable y. Nothing to invert: y = x * x." },
      { after: 3, order: 1, claim: "y - 2 * x = x * x", rule: "assign", from: 1, stmt: "y = y + (2 * x)", note: "Line 3 adds 2 * x to y, so the old y is the new y minus 2 * x. Put y - 2 * x for y in the claim above." },
      { after: 4, order: 1, claim: "y - 2 * x - 1 = x * x", rule: "assign", from: 2, stmt: "y = y + 1", note: "Line 4 adds 1, so the old y is y - 1. Put y - 1 for y: (y - 1) - 2 * x is y - 2 * x - 1." },
      { after: 4, order: 2, claim: "y = x * x + 2 * x + 1", rule: "same", from: 3, note: "Now simplify, once, at the end: move 2 * x + 1 to the right. It says exactly the same thing, so write ↔." },
      { after: 4, order: 3, claim: "y = (x + 1) * (x + 1)", rule: "implies", from: 4, note: "x * x + 2 * x + 1 is (x + 1) * (x + 1). That is the @return clause, so nextSquare meets its spec." },
    ],
  },
  task2Backward: {
    src: "task2", pre: "x < w + 1 and w > 0", post: "z < y",
    steps: [
      { after: 3, order: 1, claim: "z < y", rule: "post", note: "Start from the claim wanted at the end." },
      { after: 2, order: 1, claim: "x - 8 < y", rule: "wp", from: 0, stmt: "z = x - 8", note: "Line 3 sets z to x - 8. Put x - 8 for z." },
      { after: 1, order: 1, claim: "2 * x - 8 < y", rule: "wp", from: 1, stmt: "x = x * 2", note: "Line 2 sets x to x * 2. Put x * 2 for every x." },
      { after: 0, order: 3, claim: "2 * x - 8 < 4 * w", rule: "wp", from: 2, stmt: "y = 4 * w", note: "Line 1 sets y to 4 * w. Put 4 * w for y. This is the weakest precondition." },
      { after: 0, order: 2, claim: "x < 2 * w + 4", rule: "same", from: 3, note: "Simplify at the end: add 8 to both sides, then halve. The same states, so ↔." },
      { after: 0, order: 1, claim: "x < w + 1 and w > 0", rule: "above", from: 4, note: "The precondition: w > 0, so x < w + 1 gives x <= w, which is less than 2 * w + 4. It implies the weakest precondition, so the triple is valid." },
    ],
  },
};

export const W4Sim = { VARIANTS, applyVariant, TRACES, lineList, SRC, HOARE, claimFn, exec };
type W4SimApi = typeof W4Sim;
declare global { var W4Sim: W4SimApi }
globalThis.W4Sim = W4Sim;
