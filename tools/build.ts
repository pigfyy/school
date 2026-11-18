// Pages name their scripts by source file (<script src="week.ts">). Browsers can't run TypeScript, so:
//   bun dev            compiles each .ts to JavaScript in memory when a page asks for it (compile below);
//   bun run build      writes dist/, the site as deployed: site/ copied, every .ts compiled to a .js beside it,
//                      and each page's <script src="….ts"> pointed at that .js. dist/ also works from file://.
// Each output is a classic script (a strict-mode IIFE), so files share values only through globals (window.WEEK,
// window.Grader, window.W5Sim, ...). A browser file may import types from another file, never values: a value import
// would put a second copy of that file into this one. A file that holds only types compiles to nothing.
import { cpSync, readdirSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dir, "..");
export const SITE = join(ROOT, "site");
export const DIST = join(ROOT, "dist");
const VENDORED = join(SITE, "core", "katex");

const scanner = new Bun.Transpiler({ loader: "js" });

export function siteSources(dir: string = SITE): string[] {
  if (dir === VENDORED) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const path = join(dir, d.name);
    if (d.isDirectory()) return siteSources(path);
    return d.name.endsWith(".ts") && !d.name.endsWith(".d.ts") ? [path] : [];
  });
}

// Bun's ESM output ends with one `export { ... };` clause; a classic script can't have it.
const TRAILING_EXPORTS = /\nexport \{[^}]*\};\s*$/;

/** The browser script for one site .ts file. */
export async function compile(source: string): Promise<string> {
  const name = relative(SITE, source);
  const result = await Bun.build({ entrypoints: [source], format: "esm", target: "browser", external: ["*"] });
  const [artifact] = result.outputs;
  if (!result.success || !artifact) throw new AggregateError(result.logs, `site/${name} did not compile`);
  const code = (await artifact.text()).replace(TRAILING_EXPORTS, "\n");
  const imports = scanner.scan(code).imports;
  if (imports.length) {
    throw new Error(`site/${name} imports a value from ${imports.map((i) => i.path).join(", ")}. `
      + "Browser files share values through globals; import only types (import type) from another site file.");
  }
  const body = code.replace(/^\/\/ .*\n/, "").trim();
  return body ? `"use strict";\n(() => {\n${body}\n})();\n` : "";
}

const SCRIPT_TS = /(<script\b[^>]*\bsrc="[^"]+)\.ts"/g;

export async function buildSite(): Promise<number> {
  rmSync(DIST, { recursive: true, force: true });
  cpSync(SITE, DIST, { recursive: true, filter: (p) => !p.endsWith(".ts") });
  const sources = siteSources();
  await Promise.all(sources.map(async (s) => {
    const js = await compile(s);
    if (js) await Bun.write(join(DIST, relative(SITE, s)).replace(/\.ts$/, ".js"), js);
  }));
  for (const page of new Bun.Glob("**/*.html").scanSync(DIST)) {
    const path = join(DIST, page);
    await Bun.write(path, (await Bun.file(path).text()).replace(SCRIPT_TS, '$1.js"'));
  }
  return sources.length;
}

if (import.meta.main) {
  const started = performance.now();
  const n = await buildSite();
  console.log(`built dist/ (${n} scripts) in ${Math.round(performance.now() - started)} ms`);
}
