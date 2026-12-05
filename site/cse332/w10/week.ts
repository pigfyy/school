/* CSE 332 w10: the lectures' and Section 9's animated scenes (scenes.ts, drawn from week 9's scheduler and this week's
   sim.ts, played by core/board.ts: <div class="scene" data-scene="peek">), and misconception feedback. */
import type { StudyApi } from "../../core/app.ts";

const week = (globalThis.WEEK ||= {});
week.messages = {
  "no-overlap": "That's when no two updates overlap. All of them can read before any of them writes.",
  "no-write": "Every thread writes, so the value can't stay where it started.",
  "cap-holds": "That's when each thread checks after the others have pushed. All of them can check first.",
  "two-only": "With three threads, all three tests can pass before any write.",
  "old-chain": "T6 is heavier now: add up the chain through it again.",
  "amdahl-p": "Only the parallel part is divided by P. The sequential 20% stays whole.",
  "two-to-n": "That's 2ⁿ, the number of subsets. The number of orders of n nodes is n!.",
  "n-not-2n": "Each guest is in or out of a list: two choices per guest.",
  "sec-not-min": "At a million steps a second, divide the steps by a million to get seconds.",
};
week.widgets = function (api: StudyApi) {
  Board.start(api, window.Cse332W10Boards);
};

export {};
