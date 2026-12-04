public class Overload {
    static String show(Num n) {
        return String.valueOf(n.value);
    }

    static String show(Var v) {
        return v.name;
    }

    static String show(Add a) {
        return "(" + show(a.left) + " + " + show(a.right) + ")";
    }

    static String show(Mul m) {
        return "(" + show(m.left) + " * " + show(m.right) + ")";
    }
}
