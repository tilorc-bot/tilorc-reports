# How SymPy answers an assumptions query

[PR #95](https://github.com/tilorc-bot/sympy/pull/95) changes how SymPy
evaluates a predicate directly. The public `ask` function still decides when
to try SAT and linear real arithmetic.

Paths are relative to [`sympy/assumptions/`](https://github.com/tilorc-bot/sympy/tree/be44981dd70bf5ee37ff76ece42fa7748b931d3a/sympy/assumptions).
Each box shows the data available at that point. Each arrow names the
transformation and the file that implements it. The examples in blue
follow a single query through each diagram.

## 1. From a question to an answer

Take real symbols `x`, `y` and `z`. Does `x > z` follow from `x > y` and
`y > z`? Here `P` is the normalized proposition and `A` contains the assumptions
including the active context. As long as the answer is `None`, the next
method gets the same question. The purple boxes mark the input and output
of the transformation expanded in diagram 2.

```mermaid
---
config:
  flowchart:
    wrappingWidth: 290
    rankSpacing: 50
    nodeSpacing: 68
  themeCSS: |
    .file { background: #e5e7eb; color: #374151; font: 13px monospace; padding: 1px 4px; border-radius: 3px; white-space: nowrap; }
    .example { color: #315992; font: 14px monospace; }
---
flowchart TD
    I(["Proposition, assumptions, context<br/><span class='example'>x &gt; z given x &gt; y and y &gt; z</span>"])
    I -->|Normalize and combine<br/><span class='file'>ask.py</span>| P(["P, A and predicate arguments"])
    P -->|Extract local facts and encode known implications<br/><span class='file'>cnf.py</span> <span class='file'>ask_generated.py</span>| C(["P, A and encoded clauses"])
    C -->|Check relevant clauses when present<br/><span class='file'>ask.py</span>| K(["P, A and local facts<br/>No contradiction found"])
    C -->|Detect a contradiction<br/><span class='file'>ask.py</span>| X(["ValueError"])
    K -->|Apply single-fact implications<br/><span class='file'>ask.py · _ask_single_fact</span>| F(["P, A and a candidate answer<br/><span class='example'>None</span>"])
    F -->|Keep a definite answer<br/><span class='file'>ask.py</span>| B(["True or False"])
    F -->|If unknown, evaluate the predicate<br/>with rules and recursive handlers<br/><span class='file'>assume.py · _eval_ask</span>| D(["P, A and a direct answer<br/><span class='example'>None</span>"])
    D -->|Keep a definite answer<br/><span class='file'>ask.py</span>| E(["True or False"])
    D -->|If unknown, test propositional entailment<br/><span class='file'>satask.py · satask</span>| S(["P, A and a SAT answer<br/><span class='example'>None</span>"])
    S -->|Keep a definite answer<br/><span class='file'>ask.py</span>| G(["True or False"])
    S -->|If unknown, test linear real arithmetic<br/><span class='file'>lra_satask.py · lra_satask</span>| L(["True, False or None<br/><span class='example'>True by transitivity</span>"])
    classDef focus fill:#f1efff,stroke:#7562bd,color:#382f63
    classDef result fill:#e4f6ef,stroke:#288264,color:#114d39
    classDef error fill:#fff0e5,stroke:#b5612c,color:#733814
    class F,D focus
    class B,E,G,L result
    class X error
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

The second example asks whether `x*y` is finite given finite `x` and `y`.
The goal is a predicate applied to an expression. The prover represents
that predicate with a bit and keeps a record of facts for each expression.

```mermaid
---
config:
  flowchart:
    wrappingWidth: 290
    rankSpacing: 50
    nodeSpacing: 68
  themeCSS: |
    .file { background: #e5e7eb; color: #374151; font: 13px monospace; padding: 1px 4px; border-radius: 3px; white-space: nowrap; }
    .example { color: #315992; font: 14px monospace; }
---
flowchart TD
    F(["P, A and no answer yet<br/><span class='example'>finite(x*y) given finite x and y</span>"])
    F -->|Evaluate the applied predicate<br/><span class='file'>assume.py · Predicate.eval</span>| G(["Predicate, arguments and query context<br/><span class='example'>finite, (x*y,), A</span>"])
    G -->|Select the number or matrix prover<br/><span class='file'>rules/search.py · Query.decide</span>| B(["Target bit and expression<br/><span class='example'>finite bit, x*y</span>"])
    B -->|Read or reuse facts and select steps<br/><span class='file'>rules/reading.py</span> <span class='file'>rules/dispatch.py</span>| C(["Target bit, known facts and ordered steps<br/><span class='example'>Mul with factors x and y</span>"])
    C -->|Look up facts and implications<br/><span class='file'>rules/search.py · Prover.ask</span>| K(["Known answer<br/>True or False"])
    C -->|Mark an unresolved goal as tried<br/><span class='file'>rules/search.py · Prover.ask</span>| T(["Open goal and remaining steps"])
    T -->|Check a rule or count arguments<br/><span class='file'>rules/search.py · _try</span>| U(["Updated facts<br/><span class='example'>2 finite factors → finite product</span>"])
    T -->|Apply a handler<br/><span class='file'>handlers/*.py</span>| H(["Handler result<br/>True, False or None"])
    H -->|Learn a definite value<br/><span class='file'>rules/search.py</span>| U
    T -.->|Form a subquestion<br/><span class='file'>handlers/*.py</span>| R(["Subproposition and assumptions"])
    R -.->|Prove an applied subgoal<br/><span class='file'>ask.py · _ask_recursive</span><br/><span class='file'>rules/search.py · Query.prove</span>| G
    U -->|Read the target bit after each step<br/><span class='file'>rules/search.py · _try</span>| D(["P, A and a direct answer<br/><span class='example'>True</span>"])
    classDef focus fill:#f1efff,stroke:#7562bd,color:#382f63
    class F,D focus
```

This diagram follows the usual number and matrix predicate path. A predicate
can override `eval`. For some classes, a step can also read an `is_*`
property from `sympy/core/`, outside this package. A known answer returns
immediately. Otherwise the prover tries steps in order until the goal is decided.
If no step settles the goal, or an unresolved goal has already been tried,
the answer is `None`. Only public `ask` has the solver fallbacks in diagram 1.

The dashed arrows show recursion. When assumptions match, the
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
