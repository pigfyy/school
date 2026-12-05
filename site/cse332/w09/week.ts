/* CSE 332 w09: Lecture 21's animated scenes (scenes.ts, drawn from sim.ts's scheduler and played by core/board.ts:
   <div class="scene" data-scene="bank">), and misconception feedback. */
import type { StudyApi } from "../../core/app.ts";

const week = (globalThis.WEEK ||= {});
week.messages = {
  "one-at-a-time": "That's what you get when one thread finishes before the other starts. Here both read before either writes.",
  "first-writer": "Both writes happen; the balance keeps whichever comes last.",
  "no-write": "Both tests pass, so both threads write. The balance can't stay where it started.",
  "no-overlap": "That assumes increments never overlap. One thread's read can come before the other's write.",
  "all-lost": "Each thread's second increment reads after its own first write, so not every update can be lost.",
  "count-from-1": "The lecture's count starts at 0 on the first acquire; each acquire by the holder adds 1.",
  "count-calls": "Count only the acquires still open: a method that returned has released its layer.",
};
week.widgets = function (api: StudyApi) {
  Board.start(api, window.Cse332W9Boards);
};

export {};
