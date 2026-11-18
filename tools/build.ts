// Compiles every site/**/*.ts into the .js beside it, the file each page's <script src> loads.
// bun run build           → every file
// bun run build <file.ts> → just those
// Each output is a classic script (a strict-mode IIFE), so pages still work from file:// and share values only through
// globals (window.WEEK, window.Grader, window.W5Sim, ...). A browser file may import types from another file, never values:
// a value import would put a second copy of that file into this one. A file that holds only types compiles to nothing.
import { existsSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

export const SITE = join(resolve(import.meta.dir, ".."), "site");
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

const outputOf = (source: string) => source.replace(/\.ts$/, ".js");

// Bun's ESM output ends with one `export { ... };` clause; a classic script can't have it.
const TRAILING_EXPORTS = /\nexport \{[^}]*\};\s*$/;

export async function buildFile(source: string): Promise<void> {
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
  const out = outputOf(source);
  const body = code.replace(/^\/\/ .*\n/, "").trim();
  if (!body) { rmSync(out, { force: true }); return; }
  await Bun.write(out, `// Built from ${name.split("/").at(-1)} by tools/build.ts. Edit the .ts file.\n"use strict";\n(() => {\n${body}\n})();\n`);
}

// A file's output depends only on that file, so a .js newer than its .ts is up to date.
export function isStale(source: string): boolean {
  const out = outputOf(source);
  return !existsSync(out) || statSync(out).mtimeMs < statSync(source).mtimeMs;
}

export const sourceOf = (output: string) => output.replace(/\.js$/, ".ts");

export async function buildSite(sources: string[] = siteSources()): Promise<number> {
  await Promise.all(sources.map(buildFile));
  return sources.length;
}

if (import.meta.main) {
  const args = process.argv.slice(2).map((a) => resolve(a));
  const started = performance.now();
  const n = await buildSite(args.length ? args : undefined);
  console.log(`built ${n} files in ${Math.round(performance.now() - started)} ms`);
}
