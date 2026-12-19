"""Run with PYTHONPATH pointing to one SymPy checkout and argv[1] pointing to upstream sympy/assumptions/tests."""
import ast, collections, csv, gc, sys
from pathlib import Path
from time import perf_counter_ns as clock
from sympy.core.cache import clear_cache
from sympy.core.parameters import global_parameters
assert __debug__
out=csv.writer(sys.stdout)
out.writerow(['file','test','line','mode','iteration','xfail','slow','kind','source','status','cold_ns','warm_ns'])
counts=collections.Counter()
def measure(line,kind,source,fn):
    mode=('pow' if global_parameters.exp_is_pow else 'exp') if twice else 'default'
    key=(file,test,line,mode)
    counts[key]+=1
    def one():
        start=clock()
        try:
            result=fn()
            ok=bool(result)
        except Exception as ex:
            elapsed=clock()-start
            return elapsed,'error '+type(ex).__name__
        return clock()-start,'pass' if ok else 'fail'
    cold=[]
    warm=[]
    states=set()
    for _ in range(5):
        clear_cache()
        t,state=one()
        cold.append(t)
        states.add(state)
    one()
    for _ in range(9):
        t,state=one()
        warm.append(t)
        states.add(state)
    out.writerow([*key,counts[key],int(xfail),int(slow),kind,source,'/'.join(sorted(states)),*(' '.join(map(str,v)) for v in (cold,warm))])
class Inject(ast.NodeTransformer):
    def wrap(self,n,expr,kind):
        call=ast.parse('measure95(0,"","",lambda: True)').body[0]
        call.value.args[:3]=[ast.Constant(x) for x in (n.lineno,kind,ast.unparse(n))]
        call.value.args[-1].body=expr
        return ast.copy_location(call,n)
    def visit_Assert(self,n):
        return self.wrap(n,n.test,'assert')
    def visit_Expr(self,n):
        if isinstance(n.value,ast.Call) and ast.unparse(n.value.func)=='raises':
            return self.wrap(n,n.value,'raises')
        return n
for src in sorted(Path(sys.argv[1]).glob('test_*.py')):
    file=src.stem
    tree=ast.parse(src.read_text())
    todo=[]
    for n in tree.body:
        if isinstance(n,ast.FunctionDef) and n.name.startswith('test_'):
            dec=[ast.unparse(d) for d in n.decorator_list]
            todo.append((n.name,'XFAIL' in dec,'slow' in dec,'_both_exp_pow' in dec))
            n.decorator_list=[d for d in n.decorator_list if ast.unparse(d) not in ('XFAIL','slow')]
    env={'__name__':file,'__file__':str(src),'measure95':measure}
    exec(compile(ast.fix_missing_locations(Inject().visit(tree)),str(src),'exec'),env)
    for test,xfail,slow,twice in todo:
        gc.collect()
        env[test]()
        sys.stdout.flush()
    print(file,sum(counts.values()),file=sys.stderr)
