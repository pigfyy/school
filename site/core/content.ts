/* Shapes that several weeks' sims share. Types only: this file compiles to nothing. */

/** A changed copy of a lecture file, as line edits on the original: blank lists lines left empty, and replace gives a
    line new text (a "\n" in it puts more lines under the same number). */
export type LineEdits = { label: string; blank: number[]; replace: Record<number, string> };
/** A changed copy of one of a week's lecture files. A pre.code.excerpt[data-changed] names one. */
export type Variant = LineEdits & { file: string };
/** One whiteboard line of a stepper: the code line(s) it runs, a label, the math it shows, and a note. */
export type BoardStep = { line: string; lab: string; mth: string; note: string };
/** A binary tree node as the CSE 332 lectures draw it: height is 0 for a leaf (an empty tree counts as -1). */
export type TreeNode<K = number> = { key: K; left: TreeNode<K> | null; right: TreeNode<K> | null; height: number };
export type Tree<K = number> = TreeNode<K> | null;

/* CSE 332's hash tables (weeks 4 and 5): one state per operation. A slot is a chain (mode "chain"), or a key, a
   tombstone or nothing (open addressing). */
export type Tombstone = "✝";
export type Slot = number[] | number | Tombstone | null;
export type HashMode = "chain" | "linear" | "quadratic" | "double";
export type HashKind = "insert" | "find" | "delete" | "empty" | "rehash";
export type HashOp = { kind: HashKind; key?: number };
export type Probe = { i: number; at: number; v?: Slot };
export type HashResult = { probes?: Probe[]; at?: number; hit?: number; result?: string; say: string };
export type HashStep = HashResult & { size: number; mode: HashMode; n: number; op: HashOp | null; opi: number; slots: Slot[]; probes: Probe[]; at: number };
export type HashScenario = { size: number; mode: HashMode; R?: number; ops: string };
