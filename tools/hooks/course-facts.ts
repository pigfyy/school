// Claude Code PreToolUse hook (.claude/settings.json): when a tool call looks up course logistics in materials/
// (a saved calendar, syllabus, task list, exam page or Ed dump, or a grep there for deadlines and dates), remind the
// agent once per session that those are old snapshots and that `bun tools/live.ts <course>` gives the current facts.
// It never blocks: week builds read the same files for lecture content.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

type HookInput = { session_id?: string; tool_name?: string; tool_input?: Record<string, unknown> };

const logistics =
  /\b(calendar|schedule|syllabus|tasks|info|exams?|ed[-_][\w-]*|INDEX|FINALS|project)\b|deadline|due (date|on|by)|exam (date|on)|office hours?|\b(nov|dec|jan)\b/i;

export function reminder(input: HookInput): string | null {
  const text = Object.values(input.tool_input ?? {}).filter((v) => typeof v === "string").join("\n");
  if (!/(^|[\s"'/])materials(\/|\s|$|["'])/.test(text) || !logistics.test(text)) return null;
  const course = text.match(/materials\/(cse\d+)/)?.[1];
  return [
    "materials/ holds snapshots saved when a week was built, often weeks old. For dates, deadlines, meetings, exams,",
    "grading or scope, get the current facts first: run `bun tools/live.ts " + (course ?? "<course>") + "` (live course",
    "site + recent Ed posts). Run it yourself; don't answer from the snapshot or offer to check.",
  ].join(" ");
}

if (import.meta.main) {
  const input = JSON.parse(await Bun.stdin.text()) as HookInput;
  const message = reminder(input);
  if (message) {
    const seen = join(tmpdir(), "school-course-facts", input.session_id ?? "none");
    if (!existsSync(seen)) {
      mkdirSync(join(tmpdir(), "school-course-facts"), { recursive: true });
      writeFileSync(seen, "");
      console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: message } }));
    }
  }
}
