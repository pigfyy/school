import com.sun.jdi.*;
import com.sun.jdi.connect.*;
import com.sun.jdi.event.*;
import com.sun.jdi.request.*;
import java.io.*;
import java.util.*;

/**
 * Runs a Java program under the debugger and prints, one JSON object per line, every bytecode step from the first
 * call of one method until it returns (or the program exits): its line and the local variables it can see.
 *
 *   java Tracer <class> <method> <java arguments...>     (standard input goes to the program; compile it with -g)
 *
 * Output: {"lines":[...]} (the method's lines that hold code), then {"line":N,"vars":{...}} per step, then
 * {"return":V} when the method returns. Steps inside the JDK are skipped; steps in the program's own helpers count.
 */
public class Tracer {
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
        EventRequestManager erm = vm.eventRequestManager();
        MethodEntryRequest entry = erm.createMethodEntryRequest();
        entry.addClassFilter(cls);
        entry.enable();
        MethodExitRequest exit = erm.createMethodExitRequest();
        exit.addClassFilter(cls);
        exit.enable();

        PrintStream o = new PrintStream(new FileOutputStream(FileDescriptor.out), true, "UTF-8");
        StepRequest step = null;
        int depth = -1;
        boolean done = false;
        while (!done) {
            EventSet events = vm.eventQueue().remove();
            for (Event e : events) {
                if (e instanceof MethodEntryEvent me && step == null && me.method().name().equals(method)) {
                    depth = me.thread().frameCount();
                    TreeSet<Integer> lines = new TreeSet<>();
                    for (Location l : me.method().allLineLocations()) lines.add(l.lineNumber());
                    o.println("{\"lines\":" + lines.toString().replace(" ", "") + "}");
                    step = erm.createStepRequest(me.thread(), StepRequest.STEP_MIN, StepRequest.STEP_INTO);
                    for (String x : new String[] {"java.*", "javax.*", "jdk.*", "sun.*", "com.sun.*"}) step.addClassExclusionFilter(x);
                    step.enable();
                    o.println(state(me.thread().frame(0)));
                } else if (e instanceof StepEvent se && step != null && se.thread().frameCount() >= depth) {
                    o.println(state(se.thread().frame(0)));
                } else if (e instanceof MethodExitEvent mx && step != null && mx.method().name().equals(method)
                        && mx.thread().frameCount() == depth) {
                    o.println("{\"return\":" + json(mx.returnValue()) + "}");
                    step.disable();
                    erm.deleteEventRequest(step);
                    entry.disable();
                    exit.disable();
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

    static String state(StackFrame f) throws AbsentInformationException {
        StringBuilder b = new StringBuilder("{\"line\":" + f.location().lineNumber() + ",\"method\":\"" + f.location().method().name() + "\",\"vars\":{");
        String sep = "";
        for (LocalVariable v : f.visibleVariables()) {
            b.append(sep).append('"').append(v.name()).append("\":").append(json(f.getValue(v)));
            sep = ",";
        }
        return b.append("}}").toString();
    }

    static String json(Value v) {
        if (v == null) return "null";
        if (v instanceof IntegerValue || v instanceof LongValue || v instanceof ShortValue || v instanceof ByteValue) return v.toString();
        if (v instanceof BooleanValue bv) return String.valueOf(bv.value());
        if (v instanceof DoubleValue dv) return Double.isFinite(dv.value()) ? String.valueOf(dv.value()) : "\"" + dv.value() + "\"";
        if (v instanceof StringReference s) return quote(s.value());
        if (v instanceof ArrayReference a) {
            StringJoiner j = new StringJoiner(",", "[", "]");
            for (Value x : a.getValues()) j.add(json(x));
            return j.toString();
        }
        if (v instanceof VoidValue) return "null";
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
