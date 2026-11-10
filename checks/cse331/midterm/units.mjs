// Parses the course's saved practice pages (materials/cse331/midterm/practice/*.html) into questions, parts and items.
// build.mjs turns them into the site's page; verify.mjs checks the page's keys against them.
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const ROOT = join(import.meta.dir, "../../..");
export const PRACTICE = join(ROOT, "materials/cse331/midterm/practice");

export const UNITS = [
  { id: "hoare", file: "hoare-triples", title: "Hoare triples" },
  { id: "loops", file: "loop-checks", title: "Loop checks" },
  { id: "adts", file: "adts", title: "ADTs" },
  { id: "specs", file: "specifications", title: "Specifications" },
  { id: "testing", file: "testing", title: "Testing" },
  { id: "subtyping", file: "subtyping", title: "Subtyping" },
];

const ITEM_LABEL = /<p><strong>([A-Za-z]{1,2})\.<\/strong>/g;

export function parseUnit(unit) {
  let html = readFileSync(join(PRACTICE, `${unit.file}.html`), "utf8");
  html = html.slice(html.indexOf('<main class="col-md-9"'), html.indexOf("</main>"));
  html = html.replace(/<span[^>]*>|<\/span>/g, "");
  const chunks = html.split(/<h2 id="[^"]*">/).slice(1);
  return chunks.map((chunk, qi) => {
    const title = chunk.slice(0, chunk.indexOf("</h2>")).trim();
    const body = chunk.slice(chunk.indexOf("</h2>") + 5);
    const details = [...body.matchAll(/<details>([\s\S]*?)<\/details>/g)];
    const items = [];
    const parts = [];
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
    return { n: qi + 1, title, parts, items };
  });
}

// The worksheet's blank answer table repeats the items below it, so it goes.
function cleanIntro(s) {
  return s.replace(/<table>[\s\S]*?<\/table>/g, "").replace(/\n{2,}/g, "\n").trim();
}

function parseItem(label, prompt, answer) {
  const key = /<table class="key">([\s\S]*?)<\/table>/.exec(answer);
  const heads = [...key[1].matchAll(/<th>([\s\S]*?)<\/th>/g)].map((m) => m[1].trim());
  const values = [...key[1].matchAll(/<td><b>([\s\S]*?)<\/b><\/td>/g)].map((m) => m[1].trim());
  if (heads.length !== values.length) throw new Error(`item ${label}: key table has ${heads.length} heads, ${values.length} values`);
  const rest = answer.slice(key.index + key[0].length);
  const [summary, ...steps] = rest.split(/<hr\/>/).map((s) => s.trim()).filter(Boolean);
  const p = /^<p><strong>[A-Za-z]{1,2}\.<\/strong>\s*([\s\S]*?)<\/p>/.exec(prompt);
  return {
    label,
    heading: p[1].trim(),
    prompt: prompt.slice(p[0].length).trim(),
    keys: heads.map((h, i) => ({ head: h, value: values[i] })),
    summary,
    steps,
  };
}
