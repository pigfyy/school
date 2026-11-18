/* The sign-in page (login.html): sign in, or with ?invite=<token> create the account (or reset the password) that a
   one-time link from `bun tools/db.ts invite <name>` is for. */
import type { InviteRequest, LoginRequest } from "./core/api.ts";

// Only a path on this site: anything else (another origin, //host, odd characters) goes to the landing page.
const next = (() => {
  const raw = new URLSearchParams(location.search).get("next") || "";
  try {
    const u = new URL(raw, location.origin);
    // "//host" would leave the site, and URL() turns "/.//host" into exactly that.
    if (raw.startsWith("/") && u.origin === location.origin && !u.pathname.startsWith("//")) return u.pathname + u.search + u.hash;
  } catch { /* not a URL */ }
  return "./";
})();
const $ = (id: string) => document.getElementById(id)!;
const input = (id: string) => {
  const node = $(id);
  if (!(node instanceof HTMLInputElement)) throw new Error(`#${id} is not an input`);
  return node;
};
// The API answers with JSON objects; a field that's missing or not a string reads as "".
function stringField(body: unknown, key: string): string {
  if (typeof body !== "object" || body === null) return "";
  const value: unknown = Object.getOwnPropertyDescriptor(body, key)?.value;
  return typeof value === "string" ? value : "";
}
// ?invite=<token>: a one-time link from `bun tools/db.ts invite <name>`, where that person creates their account
// (or resets their password). It's a separate sign-up form so password managers offer to generate a password.
const invite = new URLSearchParams(location.search).get("invite");
const form = invite ? $("signup") : $("signin");
const error = form.querySelector(".feedback")!, button = form.querySelector("button")!;
if (invite) {
  $("signin").hidden = true;
  form.hidden = false;
  fetch(`/api/invite/${encodeURIComponent(invite)}`).then(async (res) => {
    const body: unknown = await res.json();
    if (res.ok) input("new-name").value = stringField(body, "name");
    else { error.textContent = stringField(body, "error"); button.disabled = true; }
  }).catch(() => { error.textContent = "Couldn't reach the site. Check your connection and reload."; });
}

async function post(path: string, body: LoginRequest | InviteRequest) {
  button.disabled = true;
  error.textContent = "";
  try {
    const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (res.ok) { location.replace(next); return; }
    error.textContent = [400, 401, 404].includes(res.status) ? stringField(await res.json(), "error") : "Signing in isn't working right now. Try again in a minute.";
  } catch {
    error.textContent = "Couldn't reach the site. Check your connection and try again.";
  }
  button.disabled = false;
}
form.addEventListener("submit", (e) => {
  e.preventDefault();
  if (!invite) return post("/api/login", { name: input("name").value, password: input("password").value }).then(() => input("password").select());
  if (input("new-password").value !== input("confirm-password").value) { error.textContent = "The two passwords don't match."; return; }
  post(`/api/invite/${encodeURIComponent(invite)}`, { password: input("new-password").value });
});
