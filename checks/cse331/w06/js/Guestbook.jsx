// The guestbook's list as a React component, for reading beside
// app.js. React is not in the course's setup: running this takes a
// build step and the library's script, so no check runs it, and the
// notes show it as text. The names and calls are React's documented
// ones (react.dev, Describing the UI and Adding Interactivity).
// Posting is left out, to keep the listing to one idea.
import { useEffect, useState } from "react";

function Guestbook() {
  const [messages, setMessages] = useState([]);
  const [only, setOnly] = useState("");

  async function load() {
    const response = await fetch("/api/messages");
    setMessages(await response.json());
  }
  useEffect(() => { load(); }, []);

  const shown = messages.filter(
    (message) => message.startsWith(only));
  return (
    <div>
      Show only: <input value={only}
        onChange={(event) => setOnly(event.target.value)} />
      <ul>
        {shown.map((message, i) => <li key={i}>{message}</li>)}
      </ul>
    </div>
  );
}
