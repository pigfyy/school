import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;
import java.io.*;
import java.util.*;

/**
 * Runs a Java program under the debugger and prints, one JSON object per line, every bytecode step from the first
 * call of one method until it returns (or the program exits): its line, its method, the local variables it can see,
 * the fields of this, the static fields of the method's class, and the call stack. Ported from week 4's Tracer;
 * week 5's exception stepper also needs the frames below the top one and every throw.
 *
 *   java Tracer <class> <method> <java arguments...>     (standard input goes to the program; compile it with -g)
 *   java Tracer <class> over:<method> ...                one step per line, stepping over every call (for a method
 *                                                        whose JDK calls are too slow to single-step, like handle)
 *
 * Output: {"lines":[...]} (the method's lines that hold code), then {"line":N,"method":M,"vars":{...},"this":{...},
 * "statics":{...}} per step, then {"return":V} when the method returns, or {"threw":"Class: message"} when it ends by
 * an exception. Each step also has "frames": the frames of the program's own classes, top first, as
 * [method, line, n] (n is the frame's variable n, or null). Each throw in the program's own code prints
 * {"exception":"Class: message","line":N,"catch":C}, C the line of the catch that will take it, or null. A value is a number, a boolean, a string, null, {"len":n,"items":[...]} for an array, {"str":s} for a
 * JDK object (its toString()), or {"fields":{...}} for an object of the program's own classes. Steps inside the JDK are
 * skipped; steps in the program's own helpers count.
 */
public class Tracer {
    public static void main(String[] argv) throws Exception {
        String cls = argv[0], method = argv[1];
        boolean over = method.startsWith("over:");
        if (over) method = method.substring(5);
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
        EventRequestManager erm = vm.eventRequestManager();
        MethodEntryRequest entry = erm.createMethodEntryRequest();
        entry.addClassFilter(cls);
        entry.enable();
        MethodExitRequest exit = erm.createMethodExitRequest();
        exit.addClassFilter(cls);
        exit.enable();
        ExceptionRequest thrown = erm.createExceptionRequest(null, true, true);
        thrown.enable();

        PrintStream o = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        StepRequest step = null;
        ThreadReference traced = null;
        int depth = -1;
        String threw = null;
        boolean done = false;
        while (!done) {
            EventSet events = vm.eventQueue().remove();
            for (Event e : events) {
                if (e instanceof MethodEntryEvent me && step == null && me.method().name().equals(method)) {
                    traced = me.thread();
                    depth = traced.frameCount();
                    TreeSet<Integer> lines = new TreeSet<>();
                    for (Location l : me.method().allLineLocations()) lines.add(l.lineNumber());
                    o.println("{\"lines\":" + lines.toString().replace(" ", "") + "}");
                    step = erm.createStepRequest(traced, over ? StepRequest.STEP_LINE : StepRequest.STEP_MIN, over ? StepRequest.STEP_OVER : StepRequest.STEP_INTO);
                    for (String x : new String[] {"java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*"}) step.addClassExclusionFilter(x);
                    step.enable();
                    o.println(state(traced, traced.frame(0)));
                } else if (e instanceof StepEvent se && step != null && se.thread().frameCount() >= depth) {
                    o.println(state(se.thread(), se.thread().frame(0)));
                } else if (e instanceof ExceptionEvent xe && step != null && xe.thread().equals(traced) && threw == null
                        && ours(xe.location().declaringType())) {
                    Location c0 = xe.catchLocation();
                    o.println("{\"exception\":" + quote(describe(xe.exception())) + ",\"line\":" + xe.location().lineNumber()
                            + ",\"catch\":" + (c0 != null && ours(c0.declaringType()) ? String.valueOf(c0.lineNumber()) : "null") + "}");
                    if (c0 != null && c0.declaringType().name().equals(cls)) continue;
                    threw = describe(xe.exception());
                    // Caught outside the traced class: the method ends here. (This JDK posts no method exit event
                    // for a method that an exception unwinds.)
                    Location c = xe.catchLocation();
                    if (c == null || !c.declaringType().name().equals(cls)) {
                        o.println("{\"threw\":" + quote(threw) + "}");
                        done = true;
                    }
                } else if (e instanceof MethodExitEvent mx && step != null && mx.method().name().equals(method)
                        && mx.thread().frameCount() == depth) {
                    if (threw != null) o.println("{\"threw\":" + quote(threw) + "}");
                    else {
                        String ret;
                        try { ret = json(mx.thread(), mx.returnValue(), 0); } catch (Exception x) { ret = "null"; }
                        o.println("{\"return\":" + ret + "}");
                    }
                    step.disable();
                    erm.deleteEventRequest(step);
                    entry.disable();
                    exit.disable();
                    thrown.disable();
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
        b.append("},\"frames\":[");
        sep = "";
        for (StackFrame fr : t.frames()) {
            if (!ours(fr.location().declaringType())) continue;
            Value n = null;
            try { LocalVariable lv = fr.visibleVariableByName("n"); if (lv != null) n = fr.getValue(lv); } catch (AbsentInformationException x) { }
            b.append(sep).append("[").append(quote(fr.location().method().name())).append(',').append(fr.location().lineNumber()).append(',').append(n == null ? "null" : n.toString()).append("]");
            sep = ",";
        }
        return b.append("]}").toString();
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
                    Value s = obj.invokeMethod(t, ts, List.of(), ObjectReference.INVOKE_SINGLE_THREADED);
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
