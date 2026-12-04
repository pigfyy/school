public interface ExprVisitor<R> {
    R visitNum(Num n);

    R visitVar(Var v);

    R visitAdd(Add a);

    R visitMul(Mul m);
}
