package numbers;

import mutableintset.MutableIntSet;
import mutableintset.MutableIntSetImpl;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * A Java server for the My Favorite Numbers webapp.
 * The set is shared across requests and lasts until the server stops.
 *
 * Requests:
 *   GET /              sends static/index.html
 *   GET /index.js      sends static/index.js
 *   GET /style.css     sends static/style.css
 *   POST /api/add      adds the integer in the form field "number"
 *   POST /api/remove   removes the integer in the form field "number"
 *   POST /api/contains checks the integer in the form field "number"
 *
 * API responses are JSON objects with a "status" field. Successful add
 * and remove responses have a "set" field containing the set as a string;
 * successful contains responses have a "contained" field containing a
 * message. Invalid numbers get status 400 and an error message.
 */
public class FavoriteNumbersApp {
    private final MutableIntSet myFavoriteNumbers = new MutableIntSetImpl();

    public static void main(String[] args) throws IOException {
        FavoriteNumbersApp app = new FavoriteNumbersApp();
        HttpServer server = HttpServer.create(new InetSocketAddress(7070), 0);
        server.createContext("/", app::handle);
        server.start();
        System.out.println("FavoriteNumbersApp running at http://localhost:7070/");
    }

    // The JDK server calls this once for each request.
    private void handle(HttpExchange exchange) throws IOException {
        String method = exchange.getRequestMethod();
        String path = exchange.getRequestURI().getPath();

        // GET requests fetch files; POST requests use the shared set.
        if (method.equals("GET") && (path.equals("/") || path.equals("/index.html"))) {
            send(exchange, 200, "text/html", Files.readAllBytes(Path.of("static/index.html")));
        } else if (method.equals("GET") && path.equals("/index.js")) {
            send(exchange, 200, "text/javascript", Files.readAllBytes(Path.of("static/index.js")));
        } else if (method.equals("GET") && path.equals("/style.css")) {
            send(exchange, 200, "text/css", Files.readAllBytes(Path.of("static/style.css")));
        } else if (path.equals("/api/add") || path.equals("/api/remove")
                || path.equals("/api/contains")) {
            if (!method.equals("POST")) {
                sendText(exchange, 405, "text/plain", "Method Not Allowed");
            } else if (path.equals("/api/add")) {
                handleAdd(exchange);
            } else if (path.equals("/api/remove")) {
                handleRemove(exchange);
            } else {
                handleContains(exchange);
            }
        } else if (path.equals("/") || path.equals("/index.html")
                || path.equals("/index.js") || path.equals("/style.css")) {
            sendText(exchange, 405, "text/plain", "Method Not Allowed");
        } else {
            sendText(exchange, 404, "text/plain", "Not Found");
        }
    }

    // ============================================================
    // Handlers
    // ============================================================

    private void handleAdd(HttpExchange exchange) throws IOException {
        Integer num = parseNumber(exchange);
        if (num == null) {
            return;
        }

        myFavoriteNumbers.add(num);
        sendJson(exchange, 200, Map.of("status", "SUCCESS", "set", myFavoriteNumbers.toString()));
    }

    private void handleRemove(HttpExchange exchange) throws IOException {
        Integer num = parseNumber(exchange);
        if (num == null) {
            return;
        }

        // SOL: need to call remove and return an error if the number was not in the set
        if (myFavoriteNumbers.remove(num)) {
            sendJson(exchange, 200, Map.of("status", "SUCCESS", "set", myFavoriteNumbers.toString()));
        } else {
            sendJson(exchange, 400, Map.of("status", "ERROR", "message", "Number not in the set!"));
        }
    }

    private void handleContains(HttpExchange exchange) throws IOException {
        Integer num = parseNumber(exchange);
        if (num == null) {
            return;
        }

        if (myFavoriteNumbers.contains(num)) {
            sendJson(exchange, 200, Map.of("status", "SUCCESS", "contained", "Contained!"));
        } else {
            sendJson(exchange, 200, Map.of("status", "SUCCESS", "contained", "Not contained!"));
        }
    }

    // ============================================================
    // Helpers
    // ============================================================

    // Returns the parsed integer or null if the integer could not be parsed.
    // Invalid user input gets an HTTP error response, not a stack trace.
    private Integer parseNumber(HttpExchange exchange) throws IOException {
        String body = new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
        Map<String, String> fields;
        try {
            fields = parseForm(body);
        } catch (IllegalArgumentException e) {
            sendJson(exchange, 400, Map.of("status", "ERROR", "message", "invalid form encoding"));
            return null;
        }
        String number = fields.get("number");

        if (number == null) {
            sendJson(exchange, 400, Map.of("status", "ERROR", "message", "number is required."));
            return null;
        }

        Integer num;
        try {
            num = Integer.parseInt(number);
        } catch (NumberFormatException e) {
            sendJson(exchange, 400, Map.of("status", "ERROR", "message", "number is not an integer"));
            return null;
        }

        return num;
    }

    // Same form encoding used by HTML forms and URLSearchParams.
    // Maps name=value pairs from the request body to their decoded values.
    private static Map<String, String> parseForm(String body) {
        Map<String, String> fields = new HashMap<>();
        for (String pair : body.split("&")) {
            String[] parts = pair.split("=", 2);
            String name = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
            String value = parts.length < 2 ? "" :
                    URLDecoder.decode(parts[1], StandardCharsets.UTF_8);
            fields.put(name, value);
        }
        return fields;
    }

    // Build JSON using strings, as in Lecture 12's guestbook.
    private static void sendJson(HttpExchange exchange, int status,
                                 Map<String, String> fields) throws IOException {
        List<String> entries = new ArrayList<>();
        for (Map.Entry<String, String> field : fields.entrySet()) {
            entries.add(jsonString(field.getKey()) + ":" + jsonString(field.getValue()));
        }
        sendText(exchange, status, "application/json", "{" + String.join(",", entries) + "}");
    }

    private static String jsonString(String value) {
        return "\"" + value.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n") + "\"";
    }

    private static void sendText(HttpExchange exchange, int status,
                                 String contentType, String text) throws IOException {
        send(exchange, status, contentType, text.getBytes(StandardCharsets.UTF_8));
    }

    // A response has a status, Content-Type header, and a body of bytes.
    private static void send(HttpExchange exchange, int status,
                             String contentType, byte[] body) throws IOException {
        exchange.getResponseHeaders().set("Content-Type", contentType + "; charset=utf-8");
        exchange.sendResponseHeaders(status, body.length);
        exchange.getResponseBody().write(body);
        exchange.close();
    }
}
