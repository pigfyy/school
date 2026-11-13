// The page's program before the change, with the filter added after
// post. The notes print lines 8 to 55; this site's copy fills lines 1
// to 7 with this comment. show puts the messages on the page; load
// and post ask the server and hand its answer to show; filter takes
// off the page every message that does not start with the box's text.


// Puts the messages on the page, one list item each, in place of
// whatever the list held before.
function show(messages) {
  const list = document.getElementById("messages");
  list.innerHTML = "";
  for (const message of messages) {
    const item = document.createElement("li");
    item.textContent = message;
    list.appendChild(item);
  }
}

// Asks the server for the messages, and shows them.
async function load() {
  const response = await fetch("/api/messages");
  const messages = await response.json();
  show(messages);
}

// Sends the name and message typed in, and shows what comes back.
async function post() {
  const fields = new URLSearchParams();
  fields.append("name", document.getElementById("name").value);
  fields.append("message", document.getElementById("message").value);
  const response = await fetch("/api/messages", {
    method: "POST",
    body: fields,
  });
  const messages = await response.json();
  show(messages);
  document.getElementById("message").value = "";
}

// Removes from the page every message that does not start with the
// text in the filter box. An empty box removes nothing.
function filter() {
  const only = document.getElementById("only").value;
  const list = document.getElementById("messages");
  for (const item of list.querySelectorAll("li")) {
    if (!item.textContent.startsWith(only)) {
      list.removeChild(item);
    }
  }
}

document.getElementById("post").onclick = post;
document.getElementById("only").oninput = filter;
load();
