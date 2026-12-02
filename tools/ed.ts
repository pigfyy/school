// Recent posts on a course's Ed board, read through the user's signed-in browser (agent-browser-win; see the
// authenticated-browser skill) with Ed's own API and the page's login token.
//   bun tools/ed.ts <course> [--days N]        e.g. bun tools/ed.ts cse331          (default: the last 14 days, plus pinned)
// Prints the posts, staff announcements first, and saves them to .scratch/ed/<course>.md.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { COURSES } from "../site/courses.ts";

const [courseId, ...rest] = process.argv.slice(2);
const days = rest[0] === "--days" ? Number(rest[1]) : 14;
const course = COURSES.courses.find((c) => c.id === courseId);
if (!course || !(days > 0)) {
  console.error(`usage: bun tools/ed.ts <${COURSES.courses.map((c) => c.id).join("|")}> [--days N]`);
  process.exit(2);
}

const root = join(import.meta.dir, "..");
const out = join(root, ".scratch", "ed");
mkdirSync(out, { recursive: true });
const now = new Date();
const stamp = (url: string) => `Fetched ${now.toISOString()} from ${url}\n\n`;

// The signed-in browser, in a tab of its own.
const ns = `auth-ed-${course.id}-${Math.random().toString(36).slice(2, 6)}`;
const browser = (...args: string[]) => {
  const r = Bun.spawnSync(["agent-browser-win", "--namespace", ns, ...args], { stdout: "pipe", stderr: "pipe" });
  return r.stdout.toString();
};
// agent-browser prints an eval's result as JSON, and a returned string comes back JSON-encoded a second time.
function evalJson<T>(js: string): T {
  const lines = browser("eval", js).trim().split("\n");
  let v: unknown = JSON.parse(lines[lines.length - 1]!);
  if (typeof v === "string") v = JSON.parse(v);
  return v as T;
}

type Post = { depth: number; role: string; text: string };
type Thread = { n: number; title: string; category: string; type: string; created: string; pinned: boolean; posts: Post[] };

const ed = `https://edstem.org/us/courses/${course.ed}/discussion`;
browser("open", ed);
await Bun.sleep(3000);
const since = new Date(now.getTime() - days * 86400_000).toISOString();
// One page script: list the course's threads newest first, then read each one in the window. Ed's API, not UW's server.
const script = `(async () => {
  const token = localStorage.getItem("authToken");
  if (!token) return JSON.stringify({ error: "not signed in" });
  const get = (path) => fetch("https://us.edstem.org/api/" + path, { headers: { "x-token": token } }).then((r) => r.json());
  const recent = [];
  for (let offset = 0; offset < 300; offset += 100) {
    const page = await get("courses/${course.ed}/threads?limit=100&sort=new&offset=" + offset);
    const ts = page.threads || [];
    for (const t of ts) if (t.created_at >= ${JSON.stringify(since)} || t.is_pinned) recent.push(t);
    if (!ts.length || ts[ts.length - 1].created_at < ${JSON.stringify(since)}) break;
  }
  const out = [];
  for (const t of recent.slice(0, 60)) {
    const j = await get("threads/" + t.id);
    const role = (id) => (j.users.find((u) => u.id === id) || {}).course_role || "anonymous";
    const flat = (xs, depth) => (xs || []).flatMap((c) => [{ depth, role: role(c.user_id), text: c.document }].concat(flat(c.comments, depth + 1)));
    out.push({ n: t.number, title: t.title, category: [t.category, t.subcategory].filter(Boolean).join(" / "), type: t.type,
      created: t.created_at, pinned: t.is_pinned,
      posts: [{ depth: 0, role: role(j.thread.user_id), text: j.thread.document }].concat(flat(j.thread.answers, 1), flat(j.thread.comments, 1)) });
  }
  return JSON.stringify(out);
})()`;
let threads: Thread[] | { error: string };
try {
  threads = evalJson<Thread[] | { error: string }>(script);
} catch (e) {
  threads = { error: `couldn't read Ed (${(e as Error).message})` };
}
browser("tab", "close");
browser("close");

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) + " …" : s).trim();
let digest: string;
if ("error" in threads) {
  digest = `! Ed: ${threads.error}. Sign in with the authenticated-browser skill (accounts.md has the Ed row), then run this again.\n`;
} else {
  // Staff announcements first, then everything else, each newest first.
  const staff = (t: Thread) => t.type === "announcement" || ["admin", "staff", "tutor"].includes(t.posts[0]?.role ?? "");
  const sorted = [...threads].sort((a, b) => Number(staff(b)) - Number(staff(a)) || b.created.localeCompare(a.created));
  digest = sorted.map((t) => {
    const head = `#${t.n} ${t.title}  [${t.category}${t.type === "announcement" ? ", announcement" : ""}${t.pinned ? ", pinned" : ""}] ${t.created.slice(0, 16)}`;
    const body = t.posts.map((p) => `${"  ".repeat(p.depth)}${p.depth ? "-> " : ""}[${p.role}] ${clip(p.text, p.depth ? 600 : 1500).replace(/\n+/g, `\n${"  ".repeat(p.depth)}   `)}`);
    return [head, ...body].join("\n");
  }).join("\n\n") + "\n";
  digest = `${threads.length} Ed threads from the last ${days} days (plus pinned), staff posts first:\n\n` + digest;
}
const edFile = join(out, `${course.id}.md`);
writeFileSync(edFile, stamp(ed) + digest);

console.log(`${course.name} on Ed, as of ${now.toString().slice(0, 21)}\n\n${digest}`);
console.log(`(Also saved to ${edFile})`);
