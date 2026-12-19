"""Usage: python analyze.py /path/to/base /path/to/head > data.json
Run in a Python 3.12 environment with mpmath. Both trees need importable SymPy."""
import ast, collections, json, os, subprocess, sys
from pathlib import Path
from importlib.util import resolve_name

queries=[
 'Q.finite(x*y), Q.finite(x) & Q.finite(y)',
 'Q.finite(x+y), Q.finite(x) & Q.finite(y)',
 'Q.finite(log(x)), Q.finite(x) & ~Q.zero(x)',
 'Q.finite(sin(x))',
 'Q.finite(x**y), Q.finite(x) & Q.finite(y) & ~Q.zero(x)',
 'Q.imaginary(x*y), Q.imaginary(x) & Q.real(y)',
 'Q.real(x*y), Q.real(x) & Q.real(y)',
 'Q.positive(exp(x)), Q.real(x)',
 'Q.invertible(X[0:3,1:3]), Q.invertible(X)',
 'Q.symmetric(A*B), Q.symmetric(A) & Q.symmetric(B)',
 'Q.prime(x**y), Q.prime(x) & Q.eq(y,1)',
 'Q.integer(x+y), Q.integer(x) & Q.integer(y)',
 'Q.real(x), Q.positive(x)',
]
prefix='sympy.assumptions'
def short(k):
    if k==prefix:return '__init__'
    return k.removeprefix(prefix+'.') if k.startswith(prefix+'.') else k

def profile():
    from sympy import Q, ask, exp, log, sin, MatrixSymbol, symbols
    from sympy.assumptions.ask import _ask_recursive
    x,y=symbols('x y')
    X=MatrixSymbol('X',4,4)
    A=MatrixSymbol('A',2,2)
    B=MatrixSymbol('B',2,2)
    traces=[]
    for q in queries:
        args=eval('('+q+',)',globals(),locals())
        for name,fn in [('ask',ask),('_ask_recursive',_ask_recursive)]:
            fn(*args)
            calls=[]
            parents=[]
            def callback(frame,event,arg):
                if event not in ('call','return'):return
                m=frame.f_globals.get('__name__','')
                if not (m.startswith(prefix+'.') or m==prefix):return
                code=frame.f_code
                if code.co_name.startswith('<'):return
                if event=='call':
                    parent=parents[-1] if parents else -1
                    calls.append([short(m),code.co_qualname,code.co_firstlineno,parent])
                    parents.append(len(calls)-1)
                elif parents:parents.pop()
            sys.setprofile(callback)
            try: result=fn(*args)
            finally:sys.setprofile(None)
            traces.append([q,name,str(result),calls])
    print(json.dumps(traces))

def scan(root):
    root=Path(root).resolve()
    folder=root/'sympy/assumptions'
    paths={}
    for file in sorted(folder.rglob('*.py')):
        if 'tests' in file.parts:continue
        k='.'.join(file.relative_to(root).with_suffix('').parts).removesuffix('.__init__')
        paths[k]=file
    mods={}
    for k,file in paths.items():
        package=k if file.stem=='__init__' else k.rpartition('.')[0]
        text=file.read_text()
        tree=ast.parse(text)
        imports=collections.defaultdict(list)
        reg=[]
        body=set(tree.body)
        for n in ast.walk(tree):
            if isinstance(n,(ast.ImportFrom,ast.Import)):
                for a in n.names:
                    target=a.name
                    if isinstance(n,ast.ImportFrom):
                        target=resolve_name('.'*n.level+(n.module or ''),package)
                        if target+'.'+a.name in paths:target+='.'+a.name
                    if target in (k,'__future__'):continue
                    entry=[n.lineno,ast.unparse(n),n not in body]
                    if entry not in imports[short(target)]:imports[short(target)].append(entry)
            if isinstance(n,ast.FunctionDef):
                for dec in n.decorator_list:
                    if isinstance(dec,ast.Call) and isinstance(dec.func,ast.Attribute) and dec.func.attr in ('register','register_many'):
                        reg.append([dec.lineno,ast.unparse(dec.func.value),[ast.unparse(a) for a in dec.args]])
        mods[short(k)]={'path':str(file.relative_to(root)),'lines':len(text.splitlines()),'imports':imports,'reg':reg,'rec':sum(isinstance(n,ast.Call) and isinstance(n.func,ast.Name) and n.func.id=='_ask_recursive' for n in ast.walk(tree))}
    env=dict(os.environ,PYTHONPATH=str(root),PYTHONHASHSEED='0')
    traces=json.loads(subprocess.check_output([sys.executable,str(Path(__file__).resolve()),'--profile'],cwd=root,env=env))
    return dict(sha=subprocess.check_output(['git','rev-parse','HEAD'],cwd=root,text=True).strip(),mods=mods,traces=traces)
if __name__=='__main__':
    if sys.argv[1]=='--profile':profile()
    else: print(json.dumps([scan(r) for r in sys.argv[1:]],separators=(',',':')))
