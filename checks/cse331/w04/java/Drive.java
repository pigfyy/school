import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * The runs that week 4's steppers walk through, for Tracer (verify.mjs runs each under the debugger) and for the
 * call-by-call tables (verify.mjs compares their printed fields with the page).
 *
 *   java Drive gb PORT          starts Guestbook, sends each request on standard input ("POST / name=Ada&..."),
 *                               prints each status and length, and exits
 *   java Drive fastNext         a FastQueue: join ada, then next (the copy without line 66 is the one on the classpath)
 *   java Drive fasterNext       a FasterQueue: join ada, bob, eve, then next (the refill)
 *   java Drive calls CLASS      runs the calls on standard input ("join ada", "next", "size", "waiting"), printing the
 *                               result and the fields after each, as QueueHarness does
 *   java Drive alias            Lecture 11's aQueueMadeFromAListIsItsOwn, printing the client's list and the fields
 *                               after each statement
 */
public class Drive {
    public static void main(String[] args) throws Exception {
        switch (args[0]) {
            case "gb" -> gb(Integer.parseInt(args[1]));
            case "fastNext" -> { FastQueue q = new FastQueue(); q.join("ada"); try { q.next(); } catch (RuntimeException e) { System.out.println(e); } }
            case "fasterNext" -> { FasterQueue q = new FasterQueue(); q.join("ada"); q.join("bob"); q.join("eve"); System.out.println(q.next()); }
            case "alias" -> alias();
            default -> throw new IllegalArgumentException(args[0]);
        }
    }

    static void gb(int port) throws Exception {
        Guestbook.main(new String[0]);
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        for (String line; (line = in.readLine()) != null; ) {
            if (line.isBlank()) continue;
            String[] p = line.split(" ", 3);
            HttpURLConnection c = (HttpURLConnection) new URL("http://127.0.0.1:" + port + p[1]).openConnection();
            c.setRequestMethod(p[0]);
            if (p.length > 2) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                try (OutputStream o = c.getOutputStream()) { o.write(p[2].getBytes(StandardCharsets.UTF_8)); }
            }
            int status = c.getResponseCode();
            byte[] body = c.getInputStream().readAllBytes();
            System.out.println(status + " " + body.length);
        }
        System.exit(0);
    }

    static void alias() throws Exception {
        List<String> netids = new ArrayList<String>(List.of("ada"));
        System.out.println("netids=" + netids);
        FastQueue queue = new FastQueue(netids);
        System.out.println("netids=" + netids + "; " + QueueHarness.fields(queue));
        netids.add("eve");
        System.out.println("netids=" + netids + "; " + QueueHarness.fields(queue));
        try {
            System.out.println("waiting -> " + queue.waiting());
        } catch (RuntimeException e) {
            System.out.println("waiting -> !" + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
    }
}
