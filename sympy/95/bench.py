"""PYTHONHASHSEED=0 PYTHONPATH=/path/to/checkout taskset -c 4 python bench.py master > samples.csv
Use pr for be44981, master for cbe4241. Python 3.12.14, mpmath 1.4.1."""
import sys, gc, csv, socket
from time import perf_counter_ns as now
from itertools import groupby
from contextlib import nullcontext
from sympy import *
from sympy.abc import x,y,z,n
from sympy.assumptions.ask import _ask_recursive
from sympy.core.parameters import _exp_is_pow
from sympy.core.cache import clear_cache
from sympy.matrices.expressions import MatrixSlice
rev=sys.argv[1]
assert rev in ('master','pr') and __debug__
X,Z=MatrixSymbol('X',2,2),MatrixSymbol('Z',2,2)
Y=MatrixSymbol('Y',2,3)
W=MatrixSymbol('X',4,4)
B=MatrixSlice(W,(1,3),(1,3))
C=MatrixSlice(W,(0,3),(1,3))
a=x*y*z
r=roots(y**4+y+1,y,multiple=True)[0]
# test, source line, expression, master, PR, run both exponent modes
cases=[
    ('test_symmetric', 89, '_ask_recursive(Q.symmetric(X * Z), Q.symmetric(X) & Q.symmetric(Z))', True, None, False),
    ('test_positive_definite', 156, '_ask_recursive(Q.positive_definite(Y.T * X * Y), Q.positive_definite(X) & Q.fullrank(Y))', True, False, False),
    ('test_positive_definite', 158, '_ask_recursive(Q.positive_definite(Y.T * X * Y), Q.positive_definite(X))', None, False, False),
    ('test_MatrixSlice', 227, '_ask_recursive(Q.invertible(B), Q.invertible(X))', True, None, False),
    ('test_MatrixSlice', 229, '_ask_recursive(Q.orthogonal(B), Q.orthogonal(X))', True, None, False),
    ('test_MatrixSlice', 232, '_ask_recursive(Q.symmetric(C), Q.symmetric(X))', None, False, False),
    ('test_MatrixSlice', 233, '_ask_recursive(Q.invertible(C), Q.invertible(X))', None, False, False),
    ('test_MatrixSlice', 234, '_ask_recursive(Q.diagonal(C), Q.diagonal(X))', None, False, False),
    ('test_MatrixSlice', 235, '_ask_recursive(Q.orthogonal(C), Q.orthogonal(X))', None, False, False),
    ('test_float_1', 107, '_ask_recursive(Q.composite(z))', None, False, False),
    ('test_bounded', 1108, '_ask_recursive(Q.finite(a), ~Q.finite(z) & Q.extended_nonzero(x) & Q.extended_nonzero(y) & Q.extended_nonzero(z))', None, False, False),
    ('test_bounded', 1143, '_ask_recursive(Q.finite(log(x)), ~Q.zero(x))', True, None, False),
    ('test_bounded', 1151, '_ask_recursive(Q.finite(sin(x)))', True, None, False),
    ('test_bounded', 1152, '_ask_recursive(Q.finite(sin(x)), ~Q.finite(x))', True, None, False),
    ('test_bounded', 1153, '_ask_recursive(Q.finite(cos(x)))', True, None, False),
    ('test_bounded', 1154, '_ask_recursive(Q.finite(cos(x)), ~Q.finite(x))', True, None, False),
    ('test_bounded', 1155, '_ask_recursive(Q.finite(2 * sin(x)))', True, None, False),
    ('test_bounded', 1156, '_ask_recursive(Q.finite(sin(x) ** 2))', True, None, False),
    ('test_bounded', 1157, '_ask_recursive(Q.finite(cos(x) ** 2))', True, None, False),
    ('test_bounded', 1158, '_ask_recursive(Q.finite(cos(x) + sin(x)))', True, None, False),
    ('test_complex', 1301, '_ask_recursive(Q.complex(x ** y), Q.complex(x) & Q.complex(y))', True, None, True),
    ('test_complex', 1304, '_ask_recursive(Q.complex(sin(x)))', True, None, True),
    ('test_complex', 1305, '_ask_recursive(Q.complex(sin(2 * x + 1)))', True, None, True),
    ('test_complex', 1306, '_ask_recursive(Q.complex(cos(x)))', True, None, True),
    ('test_complex', 1307, '_ask_recursive(Q.complex(cos(2 * x + 1)))', True, None, True),
    ('test_complex', 1310, '_ask_recursive(Q.complex(exp(x)))', True, None, True),
    ('test_complex', 1311, '_ask_recursive(Q.complex(exp(x)))', True, None, True),
    ('test_complex', 1314, '_ask_recursive(Q.complex(Abs(x)))', True, None, True),
    ('test_complex', 1315, '_ask_recursive(Q.complex(re(x)))', True, None, True),
    ('test_complex', 1316, '_ask_recursive(Q.complex(im(x)))', True, None, True),
    ('test_hermitian', 1532, '_ask_recursive(Q.hermitian(I * x), Q.hermitian(x))', False, None, False),
    ('test_hermitian', 1534, '_ask_recursive(Q.hermitian(I * x), Q.real(x))', False, None, False),
    ('test_hermitian', 1547, '_ask_recursive(Q.antihermitian(x), Q.real(x))', False, None, False),
    ('test_hermitian', 1559, '_ask_recursive(Q.antihermitian(x + I), Q.real(x))', False, None, False),
    ('test_hermitian', 1571, '_ask_recursive(Q.antihermitian(x + y), Q.antihermitian(x) & Q.real(y))', False, None, False),
    ('test_hermitian', 1581, '_ask_recursive(Q.antihermitian(x + y), Q.imaginary(x) & Q.real(y))', False, None, False),
    ('test_hermitian', 1586, '_ask_recursive(Q.antihermitian(I * x), Q.antihermitian(x))', False, None, False),
    ('test_hermitian', 1594, '_ask_recursive(Q.antihermitian(x + y + z), Q.real(x) & Q.imaginary(y) & Q.imaginary(z))', False, None, False),
    ('test_imaginary', 1608, '_ask_recursive(Q.imaginary(x + I), Q.real(x))', False, None, True),
    ('test_imaginary', 1609, '_ask_recursive(Q.imaginary(x + I), Q.imaginary(x))', True, None, True),
    ('test_imaginary', 1610, '_ask_recursive(Q.imaginary(x + y), Q.imaginary(x) & Q.imaginary(y))', True, None, True),
    ('test_imaginary', 1612, '_ask_recursive(Q.imaginary(x + y), Q.imaginary(x) & Q.real(y))', False, None, True),
    ('test_imaginary', 1618, '_ask_recursive(Q.imaginary(x + y + z), Q.real(x) & Q.imaginary(y) & Q.imaginary(z))', False, None, True),
    ('test_imaginary', 1621, '_ask_recursive(Q.imaginary(I * x), Q.real(x))', True, None, True),
    ('test_imaginary', 1624, '_ask_recursive(Q.imaginary(x * y), Q.imaginary(x) & Q.real(y))', True, None, True),
    ('test_imaginary', 1632, '_ask_recursive(Q.imaginary((2 * I) ** x), Q.imaginary(x))', False, None, True),
    ('test_imaginary', 1649, '_ask_recursive(Q.imaginary(x ** y), Q.negative(x) & Q.rational(y) & Q.integer(2 * y))', True, None, True),
    ('test_integer', 1693, '_ask_recursive(Q.integer(sqrt(2) * x), Q.integer(x))', False, None, False),
    ('test_nonzero', 1787, '_ask_recursive(Q.nonzero(Pow(5, 2 * I * n * pi)), Q.integer(n))', False, None, False),
    ('test_prime', 1946, '_ask_recursive(Q.prime(x ** y), Q.prime(x) & Q.eq(y, 1))', None, True, False),
    ('test_positive', 2001, '_ask_recursive(Q.positive(x ** y), Q.zero(x) & Q.negative(y))', None, False, True),
    ('test_real_functions', 2139, '_ask_recursive(Q.real(re(x)))', True, None, True),
    ('test_real_functions', 2140, '_ask_recursive(Q.real(im(x)))', True, None, True),
    ('test_algebraic', 2232, '_ask_recursive(Q.algebraic(x ** y), Q.algebraic(x) & Q.rational(y))', True, None, True),
    ('test_issue_7246', 2413, '_ask_recursive(Q.positive(acos(x)), Q.nonnegative(x + 1) & Q.nonpositive(x - 1))', True, None, False),
    ('test_issue_7246', 2417, '_ask_recursive(Q.positive(acot(x)), Q.real(x))', True, None, False),
    ('test_radical_root_evalf_prec', 2608, 'ask(Q.real(r))', None, False, False),
    ('test_radical_root_evalf_prec', 2609, 'ask(Q.positive(r))', None, False, False),
    ('test_radical_root_evalf_prec', 2610, 'ask(Q.negative(r))', None, False, False),
    ('test_radical_root_evalf_prec', 2611, 'ask(Q.imaginary(r))', None, False, False),
    ('test_radical_root_evalf_prec', 2612, 'ask(Q.nonzero(r))', None, False, False),
]
groups=[]
for name,rows in groupby(cases,key=lambda c:c[0]):
    rows=list(rows)
    for mode in ([True,False] if rows[0][-1] else [None]):
        group=[]
        for test,line,expr,old,new,both in rows:
            env=globals().copy()
            if test=='test_MatrixSlice':env['X']=W
            if test=='test_float_1':env['z']=1.0
            expected=old if rev=='master' else new
            exec(f'def check():\n    assert {expr} is {expected}',env)
            group.append((line,env['check']))
        groups.append((mode,group))
assert len(cases)==61 and sum(len(g) for _,g in groups)==84
def context(mode):
    return nullcontext() if mode is None else _exp_is_pow(mode)
def suite():
    for mode,group in groups:
        with context(mode):
            for _,check in group: check()
out=csv.writer(sys.stdout)
def sample(check,line,mode,cache,k):
    if cache=='cold':clear_cache()
    start=now()
    check()
    elapsed=now()-start
    out.writerow([socket.gethostname(),rev,line,{True:'pow',False:'exp',None:'default'}[mode],cache,k,elapsed])
suite()
gc.collect()
gc.disable()
for k in range(1,10):
    sample(suite,0,None,'cold',k)
    sample(suite,0,None,'warm',k)
sys.stdout.flush()
for mode,group in groups:
    with context(mode):
        for line,check in group:
            for k in range(1,10):sample(check,line,mode,'cold',k)
            check()
            for k in range(1,22):sample(check,line,mode,'warm',k)
    sys.stdout.flush()
    gc.collect()
