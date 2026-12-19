# How SymPy answers an assumptions query

How does SymPy know that a product of finite numbers is finite?
[PR #95](https://github.com/tilorc-bot/sympy/pull/95) moves that reasoning
from a Python handler into a rule shared by all products.

Paths are relative to [`sympy/assumptions/`](https://github.com/tilorc-bot/sympy/tree/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions).
Blue marks existing files, green marks new files and amber marks code outside this directory.

## One query, two paths

```python
from sympy import Q, ask, symbols

x, y = symbols("x y")
ask(Q.finite(x*y), Q.finite(x) & Q.finite(y))
```

```mermaid
flowchart TD
    Q(["Is x · y finite?<br/>Given finite x and y"])
    Q --> A["ask.py<br/>ask"]
    A --> P["assume.py<br/>Predicate.eval"]
    P -->|Before · 5a5360a| H["handlers/calculus.py<br/>FinitePredicate on Mul"]
    H -->|Check factors and zero cases| R["ask.py<br/>_ask_recursive"]
    R -->|When facts alone fall short| Z["assume.py<br/>Predicate.eval"]
    Z -->|10 recursive entries| B(["True"])
    P -->|PR 95 · be44981| S["rules/search.py<br/>decide"]
    S -->|Look up facts for x · y| F["rules/reading.py<br/>Numbers.read"]
    F -->|Select steps for Mul| D["rules/dispatch.py<br/>steps_for"]
    D -->|Try the product rule| T["rules/search.py<br/>Prover._count"]
    T -->|Both finite · 0 recursive entries| B
    classDef existing fill:#eef6ff,stroke:#4776ac,color:#173456
    classDef added fill:#e1f6ee,stroke:#248468,color:#104d3c
    class A,P,H,R,Z existing
    class S,F,D,T added
```

The arrows show selected steps in evaluation order. The
[old handler](https://github.com/tilorc-bot/sympy/blob/5a5360a0e55913935aaa93d9a3cbf4272b40b51f/sympy/assumptions/handlers/calculus.py#L116)
led to ten entries into `_ask_recursive` in this warm trace. On the PR the
[product rule](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/rules/numbers.py#L101)
requires every factor to be finite. The prover checks those facts within the
same query, with zero entries into `_ask_recursive`.

[Explore the call trees for this and 12 other queries](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/dependencies#trace).

## How a query runs on the PR

Public `ask` checks the assumptions for consistency and tries a quick deduction.
If that leaves the question open, the usual predicate evaluation path enters
the rule engine. Handlers can also enter it directly through `_ask_recursive`.

```mermaid
flowchart TD
    A["ask.py<br/>ask"] --> C["cnf.py + ask_generated.py<br/>Encode assumptions and known facts"]
    C --> Q["ask.py<br/>Check consistency and try a single fact"]
    Q -->|Still open| P["assume.py<br/>Predicate.eval"]
    P -->|decide| S["rules/search.py<br/>Work backward from the goal"]
    R["ask.py<br/>_ask_recursive"] -->|prove| S
    S --> F["rules/reading.py<br/>Read assumptions and expression facts"]
    S --> D["rules/dispatch.py<br/>Choose steps for the expression class"]
    D --> T["rules/search.py<br/>Try premises and count matching arguments"]
    D --> H["handlers/*.py<br/>Run a registered Python handler"]
    D -.-> O["Outside · sympy/core/<br/>Existing is_* properties"]
    F --> V(["True, False or None"])
    T --> V
    H --> V
    O -.-> V
    V -->|Only public ask continues on None| SAT["satask.py<br/>Try propositional reasoning"]
    SAT -->|Still open| L["lra_satask.py<br/>Try linear real arithmetic"]
    classDef existing fill:#eef6ff,stroke:#4776ac,color:#173456
    classDef added fill:#e1f6ee,stroke:#248468,color:#104d3c
    classDef outside fill:#fff3dc,stroke:#b57821,color:#70440c
    class A,C,Q,P,R,H,SAT,L existing
    class S,F,D,T added
    class O outside
```

A definite answer ends the query at any stage. Inconsistent assumptions can
raise `ValueError`. A final `None` means the available methods could not decide.
The diagram shows the usual path for number and matrix predicates. A predicate
can override `eval`, and the dispatcher can choose different steps by class.
For example, [`handlers/calculus.py`](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/handlers/calculus.py)
still handles finiteness of sums and powers.

## Where the rules come from

A contributor edits the source rules and runs
[`bin/ask_update.py`](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/bin/ask_update.py#L142)
from the repository root. The generated Python files are checked in.
Ordinary queries read the tables without running the compiler.

```mermaid
flowchart TD
    N["rules/numbers.py<br/>Scalar rules"] --> C
    M["rules/matrices.py<br/>Matrix rules"] --> C
    U["Outside · bin/ask_update.py"] -->|Run generation| C["rules/compiler.py"]
    C -->|Write| NG["rules/numbers_generated.py"]
    C -->|Write| MG["rules/matrices_generated.py"]
    NG -->|Load at runtime| R["rules/reading.py"]
    MG -->|Load at runtime| R
    R -->|Facts and rules by kind| S["rules/search.py"]
    classDef added fill:#e1f6ee,stroke:#248468,color:#104d3c
    classDef outside fill:#fff3dc,stroke:#b57821,color:#70440c
    class N,M,C,NG,MG,R,S added
    class U outside
```

[Browse the file-by-file import graph](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/dependencies#graph)
to see exact import statements, including dependencies that stay the same
when evaluation changes.
