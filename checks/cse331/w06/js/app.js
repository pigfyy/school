// The page's program, with a filter box: typing in the box shows
// only the messages that start with what is typed. The browser runs
// it once the page has loaded. It asks the server for the messages,
// keeps them in a variable, and draws the page from the variable;
// when the Post button is clicked, it sends the new message to the
// server and keeps the messages the server sends back.

// The messages the server last sent, oldest first. The list on the
// page shows exactly the messages that start with the text in the
// filter box, which is all of them when the box is empty. Only
// update assigns this variable, and update redraws the page, so the
// claim is true between one event and the next.
let messages = [];

// Draws the page from messages: one list item for each message
// that starts with the text in the filter box, in place of whatever
// the list held before.
function show() {
  const only = document.getElementById("only").value;
  const list = document.getElementById("messages");
  list.innerHTML = "";
  for (const message of messages) {
    if (message.startsWith(only)) {
      const item = document.createElement("li");
      item.textContent = message;
      list.appendChild(item);
    }
  }
}

// Replaces the messages with the list the server sent, and redraws
// the page from it.
function update(sent) {
  messages = sent;
  show();
}

// Asks the server for the messages, and keeps them.
async function load() {
  const response = await fetch("/api/messages");
  update(await response.json());
}

// Sends the name and message typed in, and keeps what comes back.
async function post() {
  const fields = new URLSearchParams();
  fields.append("name", document.getElementById("name").value);
  fields.append("message", document.getElementById("message").value);
  const response = await fetch("/api/messages", {
    method: "POST",
    body: fields,
  });
  update(await response.json());
  document.getElementById("message").value = "";
}

document.getElementById("post").onclick = post;
document.getElementById("only").oninput = show;
load();
