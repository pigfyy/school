// What a week's checks/cse331/wNN/java/Tracer.java prints, one JSON object per line: the lines the traced method has,
// the state at each line it reaches, then how the run ended. Weeks 2 and 3 print the plain version (the locals only,
// an array as a JSON array); weeks 4 and 6 add this, the statics and objects by their fields, and week 6 each caught
// exception. Week 7 adds the files it watches and the program's own call stack. Types only.

/** Weeks 2 and 3: a number, a boolean, a char or String, null, an array, or another object by its type name. */
export type PlainValue = number | boolean | string | null | PlainValue[];
/** Weeks 2 and 3: the locals after a line runs. */
export type PlainState = { line: number; method: string; vars: Record<string, PlainValue> };
/** Weeks 2 and 3: a state, the method's lines (the first line printed), or the value it returned (the last). */
export type PlainRow = Partial<PlainState> & { lines?: number[]; return?: PlainValue };

/** A Java value: a number, a boolean, a char or String (as a string), null, or an object (JavaObject). */
export type JavaValue = number | boolean | string | null | JavaObject;
/** An array ({ len, items }, items null past 64), an object of the lecture's code by its fields (two levels deep), a
    library object by its toString ({ str }), or a deeper object by its type name. */
export type JavaObject = { len?: number; items?: JavaValue[] | null; fields?: Record<string, JavaValue>; str?: string; type?: string };
/** The state after a line runs: the line, its method, the locals, this (null in a static method) and the statics. */
export type TraceState = {
  line: number; method: string; vars: Record<string, JavaValue>; this: JavaObject | null; statics: Record<string, JavaValue>;
  /** Week 7: each watched file's text, or null when it doesn't exist. */
  files?: Record<string, string | null>;
  /** Week 7: the program's own frames, top first, as [class, method, line]. */
  stack?: [cls: string, method: string, line: number][];
};
/** A line Tracer prints: a state, the method's lines, an exception caught (week 6: its class, the catch's line), or the
    end (the exception thrown or the value returned). */
export type TraceRow = Partial<TraceState> & { lines?: number[]; caught?: string; at?: number; threw?: string; return?: JavaValue };
