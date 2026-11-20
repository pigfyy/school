import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;
import java.io.*;
import java.util.*;

/**
 * Runs a Java program under the debugger and prints, one JSON object per line, the state each time a line of the
 * program's own classes starts, from the first call of one method until it returns (or the program exits): its line,
 * its method, the local variables it can see, the fields of this, the static fields of the method's class, the
 * program's own frames, and the files it watches. Ported from week 6's Tracer, which single-stepped every bytecode;
 * this one puts a breakpoint on every line of the program's own classes instead, so the JDK's code (a HashSet's)
 * runs at full speed. An exception caught inside the traced class prints {"caught":"Class: message","at":N} and
 * tracing goes on.
 *
 *   java Tracer <class> <method> <java arguments...>     (standard input goes to the program; compile it with -g)
 *   TRACE_FILES=book.txt,book.txt.tmp java Tracer ...     also read those files (relative to the working directory)
 *                                                        at every stop
 *
 * Output: {"lines":[...]} (the method's lines that hold code), then {"line":N,"method":M,"vars":{...},"this":{...},
 * "statics":{...},"stack":[[class,method,line],...],"files":{name: text or null}} per stop, then {"return":V} when
 * the method returns, or {"threw":"Class: message"} when it ends by an exception. A value is a number, a boolean, a
 * string, null, {"len":n,"items":[...]} for an array, {"str":s} for a JDK object (its toString()), or
 * {"fields":{...}} for an object of the program's own classes. A program that halts just ends the output.
 */
public class Tracer {
    static final String[] JDK = {"java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*"};
    static EventRequestManager erm;

    public static void main(String[] argv) throws Exception {
        String cls = argv[0], method = argv[1];
        List<String> cmd = new ArrayList<>(List.of(
                ProcessHandle.current().info().command().orElse("java"),
                "-agentlib:jdwp=transport=dt_socket,server=y,suspend=y,address=127.0.0.1:0"));
        cmd.addAll(Arrays.asList(argv).subList(2, argv.length));
        Process p = new ProcessBuilder(cmd).redirectInput(ProcessBuilder.Redirect.INHERIT)
                .redirectError(ProcessBuilder.Redirect.DISCARD).start();
        BufferedReader out = new BufferedReader(new InputStreamReader(p.getInputStream()));
        String banner = out.readLine();
        String port = banner.substring(banner.lastIndexOf(':') + 1).trim();
        Thread drain = new Thread(() -> { try { while (out.readLine() != null) { } } catch (IOException e) { } });
        drain.setDaemon(true);
        drain.start();

        AttachingConnector conn = Bootstrap.virtualMachineManager().attachingConnectors().stream()
                .filter(c -> c.name().equals("com.sun.jdi.SocketAttach")).findFirst().orElseThrow();
        Map<String, Connector.Argument> args = conn.defaultArguments();
        args.get("hostname").setValue("127.0.0.1");
        args.get("port").setValue(port);
        VirtualMachine vm = conn.attach(args);
        erm = vm.eventRequestManager();
        MethodEntryRequest entry = erm.createMethodEntryRequest();
        entry.addClassFilter(cls);
        entry.enable();
        MethodExitRequest exit = erm.createMethodExitRequest();
        exit.addClassFilter(cls);
        exit.enable();
        ExceptionRequest thrown = erm.createExceptionRequest(null, true, true);
        thrown.enable();
        ClassPrepareRequest prepare = erm.createClassPrepareRequest();
        for (String x : JDK) prepare.addClassExclusionFilter(x);
        prepare.enable();

        PrintStream o = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        boolean tracing = false;
        ThreadReference traced = null;
        int depth = -1;
        String threw = null;
        boolean done = false;
        while (!done) {
            EventSet events;
            try { events = vm.eventQueue().remove(); } catch (VMDisconnectedException x) { break; }
            for (Event e : events) {
                if (e instanceof ClassPrepareEvent cp) {
                    breakEveryLine(erm, cp.referenceType());
                } else if (e instanceof MethodEntryEvent me && !tracing && me.method().name().equals(method)) {
                    tracing = true;
                    traced = me.thread();
                    depth = traced.frameCount();
                    TreeSet<Integer> lines = new TreeSet<>();
                    for (Location l : me.method().allLineLocations()) lines.add(l.lineNumber());
                    o.println("{\"lines\":" + lines.toString().replace(" ", "") + "}");
                    entry.disable();
                } else if (e instanceof BreakpointEvent be && tracing && be.thread().equals(traced)) {
                    o.println(state(be.thread(), be.thread().frame(0)));
                } else if (e instanceof ExceptionEvent xe && tracing && xe.thread().equals(traced) && threw == null
                        && ours(xe.location().declaringType())) {
                    threw = describe(xe.exception());
                    Location c = xe.catchLocation();
                    if (c == null || !c.declaringType().name().equals(cls)) {
                        o.println("{\"threw\":" + quote(threw) + "}");
                        done = true;
                    } else {
                        o.println("{\"caught\":" + quote(threw) + ",\"at\":" + c.lineNumber() + "}");
                        threw = null;
                    }
                } else if (e instanceof MethodExitEvent mx && tracing && mx.method().name().equals(method)
                        && mx.thread().frameCount() == depth) {
                    String ret;
                    try { ret = json(mx.thread(), mx.returnValue(), 0); } catch (Exception x) { ret = "null"; }
                    o.println("{\"return\":" + ret + "}");
                    done = true;
                } else if (e instanceof VMDeathEvent || e instanceof VMDisconnectEvent) {
                    done = true;
                }
            }
            if (!done) events.resume();
        }
        try { vm.resume(); vm.dispose(); } catch (VMDisconnectedException e) { }
        p.waitFor();
    }

    // A breakpoint at the start of every line of one of the program's classes.
    static void breakEveryLine(EventRequestManager erm, ReferenceType type) {
        try {
            for (Location l : type.allLineLocations()) erm.createBreakpointRequest(l).enable();
        } catch (AbsentInformationException x) { }
    }

    // The exception's class and message, read from its fields: running code (getMessage) here would disturb the
    // events of the unwinding.
    static String describe(ObjectReference x) {
        String msg = "";
        Field f = x.referenceType().fieldByName("detailMessage");
        if (f != null && x.getValue(f) instanceof StringReference s) msg = s.value();
        return x.referenceType().name() + ": " + msg;
    }

    static String state(ThreadReference t, StackFrame f) throws Exception {
        Location loc = f.location();
        List<String> names = new ArrayList<>();
        Map<String, Value> vars = new LinkedHashMap<>();
        for (LocalVariable v : f.visibleVariables()) vars.put(v.name(), f.getValue(v));
        ObjectReference self = f.thisObject();
        ReferenceType type = loc.declaringType();
        Map<String, Value> statics = new LinkedHashMap<>();
        for (Field fd : type.fields()) if (fd.isStatic() && !fd.isSynthetic()) statics.put(fd.name(), type.getValue(fd));
        // Values are read before any toString() runs, since running code invalidates the frame.
        StringBuilder b = new StringBuilder("{\"line\":" + loc.lineNumber() + ",\"method\":\"" + loc.method().name() + "\",\"vars\":{");
        String sep = "";
        for (Map.Entry<String, Value> v : vars.entrySet()) { b.append(sep).append(quote(v.getKey())).append(':').append(json(t, v.getValue(), 0)); sep = ","; }
        b.append("},\"this\":").append(self == null ? "null" : json(t, self, 0)).append(",\"statics\":{");
        sep = "";
        for (Map.Entry<String, Value> v : statics.entrySet()) { b.append(sep).append(quote(v.getKey())).append(':').append(json(t, v.getValue(), 0)); sep = ","; }
        b.append("},\"stack\":[");
        sep = "";
        for (StackFrame sf : t.frames()) {
            Location l = sf.location();
            if (!ours(l.declaringType())) continue;
            b.append(sep).append('[').append(quote(l.declaringType().name())).append(',').append(quote(l.method().name())).append(',').append(l.lineNumber()).append(']');
            sep = ",";
        }
        b.append("]");
        String watched = System.getenv("TRACE_FILES");
        if (watched != null) {
            b.append(",\"files\":{");
            sep = "";
            for (String n : watched.split(",")) {
                File file = new File(n);
                String text = file.exists() ? new String(java.nio.file.Files.readAllBytes(file.toPath()), "UTF-8") : null;
                b.append(sep).append(quote(n)).append(':').append(text == null ? "null" : quote(text));
                sep = ",";
            }
            b.append("}");
        }
        return b.append("}").toString();
    }

    static boolean ours(ReferenceType r) {
        String n = r.name();
        return !(n.startsWith("java.") || n.startsWith("javax.") || n.startsWith("jdk.") || n.startsWith("sun.") || n.startsWith("com.sun."));
    }

    static String json(ThreadReference t, Value v, int depth) throws Exception {
        if (v == null) return "null";
        if (v instanceof IntegerValue || v instanceof LongValue || v instanceof ShortValue || v instanceof ByteValue) return v.toString();
        if (v instanceof BooleanValue bv) return String.valueOf(bv.value());
        if (v instanceof CharValue cv) return quote(String.valueOf(cv.value()));
        if (v instanceof DoubleValue dv) return Double.isFinite(dv.value()) ? String.valueOf(dv.value()) : "\"" + dv.value() + "\"";
        if (v instanceof StringReference s) return quote(s.value());
        if (v instanceof ArrayReference a) {
            StringJoiner j = new StringJoiner(",", "[", "]");
            if (a.length() <= 64) for (Value x : a.getValues()) j.add(json(t, x, depth + 1));
            return "{\"len\":" + a.length() + ",\"items\":" + (a.length() <= 64 ? j.toString() : "null") + "}";
        }
        if (v instanceof VoidValue) return "null";
        if (v instanceof ObjectReference obj) {
            if (ours(obj.referenceType()) && depth < 2) {
                StringBuilder b = new StringBuilder("{\"fields\":{");
                String sep = "";
                for (Field fd : obj.referenceType().allFields()) {
                    if (fd.isStatic() || fd.isSynthetic()) continue;
                    b.append(sep).append(quote(fd.name())).append(':').append(json(t, obj.getValue(fd), depth + 1));
                    sep = ",";
                }
                return b.append("}}").toString();
            }
            if (!ours(obj.referenceType())) {
                try {
                    Method ts = obj.referenceType().methodsByName("toString", "()Ljava/lang/String;").get(0);
                    // toString may call the program's own code (a HashSet's elements' hashCode): no stops inside it
                    List<BreakpointRequest> on = erm.breakpointRequests().stream().filter(EventRequest::isEnabled).toList();
                    on.forEach(EventRequest::disable);
                    Value s;
                    try { s = obj.invokeMethod(t, ts, List.of(), ObjectReference.INVOKE_SINGLE_THREADED); }
                    finally { on.forEach(EventRequest::enable); }
                    return "{\"str\":" + quote(s == null ? "null" : ((StringReference) s).value()) + "}";
                } catch (Exception e) { return "{\"str\":" + quote(obj.referenceType().name()) + "}"; }
            }
            return "{\"type\":" + quote(obj.referenceType().name()) + "}";
        }
        return quote(v.type().name());
    }

    static String quote(String s) {
        StringBuilder b = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            if (c == '"' || c == '\\') b.append('\\').append(c);
            else if (c < 0x20) b.append(String.format("\\u%04x", (int) c));
            else b.append(c);
        }
        return b.append('"').toString();
    }
}
