public class Later {
    public static void main(String[] args) {
        Expr e = new Sub(new Var("x"), new Num(1));
        System.out.println(Chain.show(e));
    }
}
