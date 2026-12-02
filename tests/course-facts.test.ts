// The course-facts hook (tools/hooks/course-facts.ts) speaks up on real lookups that answered from stale snapshots,
// and stays quiet on week-building reads. The first three inputs are the commands an agent ran on Dec 1 to answer
// "what deadlines are coming up" from 11-day-old calendars, which got the CSE 331 project meeting wrong.
import { expect, test } from "bun:test";
import { reminder } from "../tools/hooks/course-facts.ts";

const bash = (command: string) => ({ tool_name: "Bash", tool_input: { command } });

test("speaks up on the Dec 1 deadline lookups", () => {
  for (const input of [
    bash(`grep -rliE "deadline|due (date|on|by)|exam (date|on)" --include=*.md --include=*.json --include=*.txt --include=*.ts materials site 2>/dev/null | head -40`),
    bash(`cat materials/cse332/w08/text/tasks.txt | grep -v '^\\s*$' | head -150`),
    bash(`grep -v '^\\s*$' materials/cse331/w07/text/calendar.txt | sed 's/^\\s*//' | head -250`),
    { tool_name: "Read", tool_input: { file_path: "/home/pigfy/.t3/projects/school/materials/cse331/midterm/ed-new.txt" } },
    { tool_name: "Read", tool_input: { file_path: "/home/pigfy/.t3/projects/school/materials/cse331/w02/text/info.txt" } },
  ]) expect(reminder(input)).toContain("bun tools/live.ts");
  expect(reminder(bash("grep -v x materials/cse331/w07/text/calendar.txt"))).toContain("bun tools/live.ts cse331");
});

test("stays quiet when building a week", () => {
  for (const input of [
    { tool_name: "Read", tool_input: { file_path: "/home/pigfy/.t3/projects/school/materials/cse332/w08/text/cse332-26au-lec18-ForkJoin.txt" } },
    bash("ls materials/cse332/w08/text"),
    bash("ls site/cse332/w08 && bun check cse332/w08"),
    { tool_name: "Grep", tool_input: { pattern: "ForkJoinPool", path: "materials/cse332/w08" } },
  ]) expect(reminder(input)).toBeNull();
});
