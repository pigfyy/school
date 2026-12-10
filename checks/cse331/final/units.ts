import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(import.meta.dir, "../../..");
export const PRACTICE = join(ROOT, "materials/cse331/final/practice");

export type UnitGroup = "new" | "cumulative";
export type Unit = { id: string; file: string; title: string; group: UnitGroup };
export const UNITS: Unit[] = [
  { id: "equalities", file: "equalities", title: "Equalities", group: "new" },
  { id: "generics", file: "generics", title: "Generics", group: "new" },
  { id: "patterns", file: "design-patterns", title: "Design patterns", group: "new" },
  { id: "web", file: "web", title: "Web apps", group: "new" },
  { id: "specs", file: "specifications", title: "Specifications", group: "cumulative" },
  { id: "subtyping", file: "subtyping", title: "Subtyping", group: "cumulative" },
  { id: "testing", file: "testing", title: "Testing", group: "cumulative" },
  { id: "hoare", file: "hoare-triples", title: "Hoare triples", group: "cumulative" },
  { id: "loops", file: "loop-checks", title: "Loop checks", group: "cumulative" },
  { id: "adts", file: "adts", title: "ADTs", group: "cumulative" },
];

export type KeyCell = { head: string; value: string };
export type Item = { label: string; heading: string; prompt: string; keys: KeyCell[]; summary: string; steps: string[] };
export type Part = { intro: string; items: Item[] };
export type Question = { n: number; title: string; parts: Part[]; items: Item[] };

const ITEM_LABEL = /<p><strong>([A-Za-z]{1,2})\.<\/strong>/g;
const stripTags = (s: string) => s.replace(/<[^>]*>/g, "");

export function parseUnit(unit: Unit): Question[] {
  let html = readFileSync(join(PRACTICE, `${unit.file}.html`), "utf8");
  html = html.slice(html.indexOf('<main class="col-md-9"'), html.indexOf("</main>"));
  html = stripPygments(html);
  const chunks = html.split(/<h2 id="[^"]*">/).slice(1);
  return chunks.map((chunk, qi) => {
    const title = chunk.slice(0, chunk.indexOf("</h2>")).trim();
    const body = chunk.slice(chunk.indexOf("</h2>") + 5);
    const details = [...body.matchAll(/<details>([\s\S]*?)<\/details>/g)];
    const items: Item[] = [];
    const parts: Part[] = [];
    let cursor = 0;
    for (const d of details) {
      const before = body.slice(cursor, d.index);
      const labels = [...before.matchAll(ITEM_LABEL)];
      if (!labels.length) throw new Error(`${unit.file} ${title}: no item label before an answer`);
      const lab = labels[labels.length - 1];
      const intro = before.slice(0, lab.index);
      if (intro.trim() || !parts.length) parts.push({ intro: cleanIntro(intro), items: [] });
      const item = parseItem(lab[1], before.slice(lab.index), d[1]);
      parts[parts.length - 1].items.push(item);
      items.push(item);
      cursor = d.index + d[0].length;
    }
    if (body.slice(cursor).replace(/<hr\/?>/g, "").trim()) throw new Error(`${unit.file} ${title}: text after the last answer`);
    return { n: qi + 1, title, parts, items };
  });
}

// Pygments writes a numbered listing as a two-cell table (numbers, code) under an optional file name, and a named
// unnumbered one as a span before its pre. Both become the site's listing markup, held aside while every other span
// (Pygments' token colors, the worksheet's row-text) goes.
function stripPygments(html: string) {
  const listings: string[] = [];
  const hold = (markup: string) => `\u0000${listings.push(markup) - 1}\u0000`;
  return html
    .replace(/<div class="highlight"><table class="highlighttable">([\s\S]*?)<\/table><\/div>/g, (_, table: string) => {
      const name = /<th class="filename"[^>]*>([\s\S]*?)<\/th>/.exec(table);
      const nums = stripTags(/<td class="linenos">[\s\S]*?<pre>([\s\S]*?)<\/pre>/.exec(table)![1]).split("\n").map((n) => n.trim());
      const code = stripTags(/<td class="code"><div><pre>(?:<span><\/span>)?<code>([\s\S]*?)<\/code><\/pre>/.exec(table)![1]);
      const lines = code.replace(/\n$/, "").split("\n");
      if (nums.length !== lines.length || nums.some((n, i) => n !== String(i + 1))) {
        throw new Error(`listing ${name ? stripTags(name[1]) : "(unnamed)"}: ${nums.length} line numbers for ${lines.length} lines`);
      }
      const rows = lines.map((l, i) => `<div class="ln"><span class="no">${nums[i]}</span><span class="src">${l}</span></div>`).join("");
      return hold(`${name ? `<p class="code-label">${stripTags(name[1])}</p>` : ""}<pre class="code listing">${rows}</pre>`);
    })
    .replace(/<div class="highlight"><span class="filename">([^<]*)<\/span><pre>(?:<span><\/span>)?<code>([\s\S]*?)<\/code><\/pre><\/div>/g,
      (_, name: string, code: string) => hold(`<p class="code-label">${name}</p><pre class="code" data-lang="text"><code>${stripTags(code)}</code></pre>`))
    .replace(/<span[^>]*>|<\/span>/g, "")
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => listings[Number(i)]);
}

// The worksheet's blank answer tables repeat the items below them, so they go. Answer keys (table.key) stay.
function cleanIntro(s: string) {
  return s.replace(/<table>[\s\S]*?<\/table>/g, "").replace(/\n{2,}/g, "\n").trim();
}

const BLANK_HEAD = /^<p><strong>(Blank \(\d+\))<\/strong><\/p>/;

function parseItem(label: string, prompt: string, answer: string): Item {
  const key = /<table class="key">([\s\S]*?)<\/table>/.exec(answer)!;
  const heads = [...key[1].matchAll(/<th>([\s\S]*?)<\/th>/g)].map((m) => m[1].trim());
  const values = [...key[1].matchAll(/<td><b>([\s\S]*?)<\/b><\/td>/g)].map((m) => m[1].trim());
  if (!heads.length || heads.length !== values.length) throw new Error(`item ${label}: key table has ${heads.length} heads, ${values.length} values`);
  const rest = answer.slice(key.index + key[0].length);
  const [summary, ...steps] = rest.split(/<hr\/>/).map((s: string) => s.trim()).filter(Boolean);
  const p = /^<p><strong>[A-Za-z]{1,2}\.<\/strong>\s*([\s\S]*?)<\/p>/.exec(prompt)!;
  let heading = p[1].trim();
  let body = prompt.slice(p[0].length).trim();
  const blank = heading ? null : BLANK_HEAD.exec(body);
  if (blank) { heading = blank[1]; body = body.slice(blank[0].length).trim(); }
  return { label, heading, prompt: body, keys: heads.map((h, i) => ({ head: h, value: values[i] })), summary, steps };
}
