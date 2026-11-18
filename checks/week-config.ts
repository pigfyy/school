// window.WEEK as a page's week.ts leaves it, for the verify scripts: the file with its types stripped, run in a context
// of its own (context holds whatever the file's top level reads, such as a stub document).
import { readFileSync } from "node:fs";
import vm from "node:vm";
import type { WeekConfig } from "../site/core/app.ts";

const transpiler = new Bun.Transpiler({ loader: "ts" });

export function weekConfig(file: string | URL, context: Record<string, unknown> = {}): WeekConfig {
  vm.runInNewContext(transpiler.transformSync(readFileSync(file, "utf8")), context);
  return context.WEEK as WeekConfig;
}
