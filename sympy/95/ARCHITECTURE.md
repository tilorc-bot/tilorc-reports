# How SymPy answers an assumptions query

[PR #95](https://github.com/tilorc-bot/sympy/pull/95) changes how SymPy
evaluates a predicate directly. The public `ask` function still decides when
to try SAT and linear real arithmetic.

Paths are relative to [`sympy/assumptions/`](https://github.com/tilorc-bot/sympy/tree/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions).
Blue marks existing files, green marks new files and amber marks code outside this directory.

## 1. How public ask chooses an answer

Follow the **None** branches down the tree. Both `True` and `False` end the
query immediately. The second tree expands the **Direct evaluation** box.

```mermaid
flowchart TD
    A["ask.py · ask<br/>Normalize the query and assumptions"]
    A --> C["cnf.py + ask_generated.py<br/>Encode relevant facts and known implications"]
    C --> K{"Local clauses present<br/>and inconsistent?"}
    K -->|Yes| X(["Raise ValueError"])
    K -->|No| F["ask.py · _ask_single_fact<br/>Check direct implications"]
    F -->|True or False| B(["Return answer"])
    F -->|None| D["Direct evaluation · tree 2<br/>assume.py · _eval_ask<br/>Rules and handlers<br/>including _ask_recursive"]
    D -->|True or False| E(["Return answer"])
    D -->|None| S["satask.py · satask<br/>Propositional SAT via reasoning_engine.py"]
    S -->|True or False| G(["Return answer"])
    S -->|None| L["lra_satask.py · lra_satask<br/>SAT with linear real arithmetic"]
    L -->|True or False| H(["Return answer"])
    L -->|None or UnhandledInput| N(["Return None"])
    classDef existing fill:#eef6ff,stroke:#4776ac,color:#173456
    classDef focus fill:#e8e5ff,stroke:#6451ac,stroke-width:2px,color:#35276f
    class A,C,F,S,L existing
    class D focus
```

[The public fallback order](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/ask.py#L512-L556)
is the same on the base and the PR. The early consistency check uses
`satisfiable` when there are relevant local clauses. Later solvers can also
raise `ValueError` for inconsistent assumptions. Public `ask` catches `UnhandledInput` only around
the final call to `lra_satask` and returns `None` in that case.

### Which solver decides?

The table records the outermost `ask` call on both revisions. Let
`x, y, z = symbols("x y z", real=True)`, `t = symbols("t")` and
`a = (Q.even(t) | Q.prime(t)) & ~Q.prime(t)`. A dash means the call was skipped.

| Query | Single fact | Direct evaluation | satask | lra_satask | Answer |
|---|---|---|---|---|---|
| `ask(Q.even(t), Q.odd(t))` | False | — | — | — | False |
| `ask(Q.even(t), a)` | None | None | True | — | True |
| `ask(Q.odd(t), a)` | None | None | False | — | False |
| `ask(x > z, (x > y) & (y > z))` | None | None | None | True | True |
| `ask(x < z, (x > y) & (y > z))` | None | None | None | False | False |
| `ask(x > y, x > 0)` | None | None | None | None | None |

## 2. Inside direct evaluation on the PR

The usual public entry point is `AppliedPredicate._eval_ask`. A handler
can ask a smaller question through `_ask_recursive`. These two entry points
share the rule engine. Only the public caller has the fallback chain in tree 1.

```mermaid
flowchart TD
    D["Direct evaluation · tree 1<br/>assume.py · _eval_ask"]
    D --> P["assume.py · Predicate.eval"]
    P --> S["rules/search.py · Query.decide<br/>Evaluate a predicate on its arguments"]
    R["ask.py · _ask_recursive<br/>A handler asks a subquestion"]
    R --> Q["rules/search.py · Query.prove<br/>Evaluate a proposition"]
    Q -->|Applied predicate| S
    S --> F["rules/reading.py<br/>Read initial expression facts"]
    F --> J["rules/dispatch.py · steps_for<br/>Select steps for the expression class"]
    J --> A{"rules/search.py · Prover.ask<br/>Already decided by facts<br/>or implications?"}
    A -->|Yes| B(["Return True or False"])
    A -->|No| T["rules/search.py · Prover._try<br/>Try applicable steps in order"]
    T -->|Rule| U["rules/search.py<br/>Check premises or count arguments"]
    T -->|Handler| V["handlers/*.py<br/>Run a registered handler"]
    T -->|Property| W["Outside · sympy/core/<br/>Read an is_* property"]
    V -.->|May ask a subquestion| R
    classDef existing fill:#eef6ff,stroke:#4776ac,color:#173456
    classDef added fill:#e1f6ee,stroke:#248468,color:#104d3c
    classDef outside fill:#fff3dc,stroke:#b57821,color:#70440c
    classDef focus fill:#e8e5ff,stroke:#6451ac,stroke-width:2px,color:#35276f
    class P,R,V existing
    class S,Q,F,J,A,T,U added
    class W outside
    class D focus
```

The arrows show evaluation steps for number and matrix predicates. A
predicate can override `eval`. For each expression, the prover merges those facts with the query assumptions
and remembers attempted predicates to avoid circular searches. A successful
step supplies an answer. If the steps run out, the caller receives `None`.

The dashed arrow is recursion. When assumptions match, the
[active query](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/rules/search.py#L340-L367)
is reused. For example, [`handlers/calculus.py`](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/handlers/calculus.py#L22-L42)
can ask whether individual terms of a sum are finite. A subquestion that
returns `None` hands control back to that handler.

### What changed for a product?

```python
from sympy import Q, ask, symbols

x, y = symbols("x y")
ask(Q.finite(x*y), Q.finite(x) & Q.finite(y))
```

Both revisions return `True` during direct evaluation, so this example
never reaches either fallback. On the base, the
[product handler](https://github.com/tilorc-bot/sympy/blob/5a5360a0e55913935aaa93d9a3cbf4272b40b51f/sympy/assumptions/handlers/calculus.py#L116)
led to ten entries into `_ask_recursive` in the warm trace. On the PR the
[product rule](https://github.com/tilorc-bot/sympy/blob/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions/rules/numbers.py#L101)
lets the prover check that every factor is finite with zero such entries.

[How the rule tables are generated](RULE_GENERATION.md) ·
[Explore the call trees](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/dependencies#trace) ·
[Browse the file dependencies](https://sympy-95-benchmark.pebblysunflower5.chatgpt.site/dependencies#graph)
