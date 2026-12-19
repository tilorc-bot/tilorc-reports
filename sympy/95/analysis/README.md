# SymPy assumptions dependency comparison

Use clean, importable checkouts of tilorc-bot/sympy at 5a5360a0e55913935aaa93d9a3cbf4272b40b51f (base) and be44981dd70bf5ee37ff76ece42fa7748b931d3a (PR #95). Run with Python 3.12 and mpmath (the published run used 1.4.1). This executes code from both trees. Use trusted checkouts only.

```sh
python analyze.py /path/to/base /path/to/pr95 > data.json
python build.py
```

Open dependencies.html locally. The template contains narrative and aggregate counts specific to these two commits. The page also provides a JSON download of the published run.

Each revision has a module map and a trace list. Import entries give the line, normalized Python statement and whether it is nested. Registration records give the decorator line, predicate and arguments. Each trace gives the query arguments, API, result string and ordered frame entries. A frame entry gives the module, qualified name, first source line and nearest recorded parent index (-1 for a root). Generator resumes count as entries. Traces are warm examples and can depend on Python version and cache history.
